'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const width=Number(process.argv[3])||1920;
const coldBaseline=process.env.GUIDE_EXPECT_MOMENTUM_OFFSCREEN==='1';
const selector='#chart-ascendancy svg a';
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  const p=await b.newPage({viewport:{width,height:width<400?844:1080},reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(selector=>{
   const raw=window.scrollBy.bind(window);
   window.momentumCorrections=[];
   window.scrollBy=(...args)=>{
    const row=document.activeElement;
    if(row?.matches(selector)){
     const box=row.getBoundingClientRect(),top=window.globalSearchViewportTop(),bottom=window.visualViewport?.height||innerHeight;
     window.momentumCorrections.push({keyboard:row.matches(':focus-visible'),clipped:box.top<top||box.bottom>bottom});
    }
    return raw(...args);
   };
  },selector);
  await p.goto(base+'#page=analytics',{waitUntil:'domcontentloaded'});
  const summary=p.locator('#momentum-lab > summary'),rows=p.locator(selector);
  await summary.waitFor();await summary.focus();await p.keyboard.press('Enter');
  assert.equal(await p.locator('#momentum-lab').getAttribute('open'),'');
  const links=await rows.evaluateAll(nodes=>nodes.map(row=>[row.getAttribute('aria-label'),row.getAttribute('href')]));
  assert.equal(links.length,22);
  assert.ok(links.some(([label,href])=>label==='Acolyte of Chayula patch history; score 97 out of 100'&&href==='#cls-monk'));
  async function snapshot(){
   await frames(p);
   return p.evaluate(selector=>{
    const row=document.activeElement;
    if(!row?.matches(selector))return null;
    const box=row.getBoundingClientRect(),top=window.globalSearchViewportTop(),bottom=window.visualViewport?.height||innerHeight;
    return {label:row.getAttribute('aria-label'),href:row.getAttribute('href'),visible:box.top>=top-.6&&box.bottom<=bottom+.6};
   },selector);
  }
  const visited=[];
  for(let i=0;i<100&&visited.length<links.length;i++){
   await p.keyboard.press('Tab');const record=await snapshot();if(record)visited.push(record);
  }
  assert.deepEqual(visited.map(({label,href})=>[label,href]),links,'real Tab traverses every unmodified class destination');
  const clipped=visited.filter(x=>!x.visible);
  if(coldBaseline){
   assert.equal(engine,'firefox');assert.ok(width>=1280);
   assert.ok(clipped.some(x=>x.label.startsWith('Acolyte of Chayula'))&&clipped.length>15,JSON.stringify(clipped));
   console.log('BASELINE',engine,width,clipped.length,'offscreen of',links.length);return;
  }
  assert.deepEqual(clipped,[],'every focused row is visible after native focus settles');
  const back=[];
  for(let i=1;i<links.length;i++){
   await p.keyboard.press('Shift+Tab');const record=await snapshot();assert.ok(record?.visible);
   back.push([record.label,record.href]);
  }
  assert.deepEqual(back,links.slice(0,-1).reverse());
  const calls=await p.evaluate(()=>window.momentumCorrections.slice());
  assert.ok(calls.every(x=>x.keyboard&&x.clipped),'never scroll a row already revealed by native focus');
  if(engine==='firefox'&&width>=1280)assert.ok(calls.length,'exercises the Firefox correction');
  const point=await rows.nth(1).locator('rect').last().evaluate(el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];});
  await p.locator('#chart-ascendancy').evaluate(chart=>{
   window.momentumCorrections.length=0;
   chart.addEventListener('click',e=>{window.momentumPointer={trusted:e.isTrusted,detail:e.detail};e.preventDefault();},{once:true,capture:true});
  });
  await p.mouse.click(...point);await frames(p);
  assert.deepEqual(await p.evaluate(()=>window.momentumPointer),{trusted:true,detail:1});
  assert.deepEqual(await p.evaluate(()=>window.momentumCorrections),[]);
  console.log('PASS',engine,width,links.length,'visible native forward/reverse Tabs, guarded corrections and trusted pointer control');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
