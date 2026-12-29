'use strict';
const A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const kind=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
// Model exactly one wrapped label at 200%, independently of installed font metrics.
async function wrappedScope(group,height){
 const parent=group.page();
 const button=group.locator('button[value="filters"]');
 const previous=await button.evaluate(n=>({html:n.innerHTML,style:n.getAttribute('style')}));
 try{
  await button.evaluate(n=>{
   const text=n.textContent.trim(),split=text.lastIndexOf(' ');
   n.replaceChildren(text.slice(0,split),document.createElement('br'),text.slice(split));
   n.style.whiteSpace='nowrap';
  });
  await parent.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const result=await group.evaluate(e=>{
   const buttons=[...e.querySelectorAll('button')],range=document.createRange();
   const lines=new Set([...buttons[2].childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).flatMap(n=>{
    range.selectNodeContents(n);
    return [...range.getClientRects()].map(r=>r.top);
   })).size;
   return {lines,rects:[...buttons,document.getElementById('search-global')].map(n=>{
    const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,h:r.height,
     hit:n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
   })};
  });
  A.equal(result.lines,2,JSON.stringify(result));
  A.ok(result.rects.every(r=>r.bottom<=height&&r.h>=43&&r.hit),JSON.stringify(result));
  A.ok(result.rects.slice(0,3).every(r=>r.top===result.rects[0].top&&r.bottom===result.rects[0].bottom),JSON.stringify(result));
 }finally{
  await button.evaluate((n,{html,style})=>{
   n.innerHTML=html;
   if(style===null)n.removeAttribute('style');else n.setAttribute('style',style);
  },previous);
 }
}
async function run(engine,exe){const b=await pw[engine].launch({executablePath:exe});try{for(const [width,height,landscape] of [[320,568,false],[390,568,false],[667,375,true],[844,390,true],[1920,900,false]]){const pairs=[];for(const old of [false]){const p=await b.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:engine!=='firefox'&&width<1000,reducedMotion:'reduce'});p.setDefaultTimeout(18000);await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});const v=p.locator('#page-search-roadmap.active'),group=v.getByRole('group',{name:'Search scope'}),field=v.getByRole('combobox',{name:'Search patch changes'});await field.waitFor();const dims=[];for(const zoom of [100,200]){await p.evaluate(z=>document.documentElement.style.fontSize=z+'%',zoom);const a=await group.evaluate(e=>[...e.querySelectorAll('button'),document.getElementById('search-global')].map(n=>{let r=n.getBoundingClientRect();return [r.top,r.bottom,r.height,n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))]}));A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(landscape&&!old){A.ok(a.every(([,bottom,h,hit])=>bottom<=height&&h>=43&&hit),JSON.stringify(a));A.ok(a.slice(0,3).every(r=>r[0]===a[0][0]));}dims.push(a.map(x=>x.slice(0,3).map(Math.round)));}if(!old&&landscape&&width===667)await wrappedScope(group,height);pairs.push(dims);if(!old&&landscape){const item=group.getByRole('button',{name:'Item catalogue'});const patch=group.getByRole('button',{name:'Patch changes'});await item.tap();await p.waitForURL('**/#items');await p.waitForFunction(()=>document.querySelector('[data-item-scope] [value=items]').getAttribute('aria-pressed')==='true');await p.goBack();await field.waitFor();await p.waitForFunction(()=>document.querySelector('[data-item-scope] [value=patch]').getAttribute('aria-pressed')==='true');await field.fill('0.3.0 Arc');const r=v.locator('#container-global [data-eid="p030-sk-arc"] .toggle-label');await r.press('Enter');const drawer=v.locator('#container-global [data-eid="p030-sk-arc"] details[data-gem-version="0.3.0"]');await drawer.waitFor();await p.goBack();await p.waitForFunction(()=>document.activeElement?.closest('[data-eid="p030-sk-arc"]')&&document.activeElement.classList.contains('toggle-label'));A.equal(await field.inputValue(),'0.3.0 Arc');}await p.close();}console.log('PASS',engine,width,height,JSON.stringify(pairs));}}finally{await b.close()}}
run(kind,process.env.GUIDE_BROWSER_EXECUTABLE).catch(e=>{console.error(e);process.exitCode=1});
