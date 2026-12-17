'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine],base=new URL('/',process.argv[2]).href;
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)};
if(engine==='chromium')options.args=['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25'];
if(engine==='firefox')options.firefoxUserPrefs={'font.minimum-size.x-western':25};
const target='#history-patch-100c-12865';
const disclosure='#page-p100.active #release-100b-details';
const opener=disclosure+' a[href="'+target+'"]';
const status=(page)=>page.evaluate(async selector=>{
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const node=document.querySelector(selector),state=history.state;
 const r=node?.getBoundingClientRect();
 const f=document.activeElement, scope=document.querySelector('#page-p100.active');
 const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
 const top=Math.max(visualViewport?.offsetTop||0,...sticky.map(n=>n.getBoundingClientRect().bottom));
 const bottom=(visualViewport?.offsetTop||0)+(visualViewport?.height||innerHeight);
 const fragments=[...(node?.getClientRects()||[])].filter(x=>x.width&&x.height);
 const visible=fragments.length>0&&fragments.every(x=>x.top>=top-.5&&x.bottom<=bottom+.5&&node.contains(document.elementFromPoint(x.x+x.width/2,x.y+x.height/2)));
 const controls=[...(scope?.querySelectorAll('a[href],button,summary,input,select,textarea,[tabindex]')||[])];
 const activeToken=f&&scope?.contains(f)?[controls.indexOf(f),f.tagName,f.id,f.getAttribute('href'),f.textContent.trim()]:null;
 return {hash:location.hash,y:scrollY,top:r?.top,visible,activeToken,focus:document.activeElement===node,open:node?.closest('details')?.open,owner:state?.rolloutOrigin?.to??null,paired:state?.rolloutArrival?.to??null};
},opener);
const active=(page,sel)=>page.waitForFunction(s=>document.activeElement?.matches(s),sel);
async function checkDestination(page){await page.waitForURL('**/'+target);await page.locator('#page-p100.active '+target).waitFor();await active(page,'#page-p100.active '+target);}
(async()=>{const b=await driver.launch(options);try{
 for(const [width,height] of [[320,568],[568,320],[1920,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  try{
   p.setDefaultTimeout(15000);
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   if(engine==='webkit')await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
   await p.bringToFront();
   await p.goto(base+target);
   await p.locator('#page-p100.active '+target).waitFor();
   assert.equal((await status(p)).paired,null,'cold destination owns no Back');
   await p.goto(base+'#page=p100');
   const summary=p.locator(disclosure+' > summary');
   await summary.waitFor();
   if(!await summary.evaluate(s=>s.parentElement.open))await summary.press('Enter');
   await p.locator(opener).focus();
   await p.keyboard.press('Tab');
   const baselineNext=(await status(p)).activeToken;
   assert(baselineNext,'identify the next real tab stop before navigation');
   await p.locator(opener).focus();
   const original=await status(p);
   assert(original.focus&&original.open&&original.visible&&original.y>0,JSON.stringify(original));
   await p.keyboard.press('Enter');
   await checkDestination(p);
   assert.equal((await status(p)).paired,target);
   for(let repeat=0;repeat<2;repeat++){
    await p.goBack({waitUntil:'commit'}); await p.waitForURL('**/#page=p100'); await active(p,opener);
    const restored=await status(p);
    assert(restored.focus&&restored.open&&restored.visible&&restored.owner===target,JSON.stringify(restored));
    assert(Math.abs(restored.y-original.y)<=1&&Math.abs(restored.top-original.top)<=1,'same reading position');
    if(!repeat){await p.goForward({waitUntil:'commit'});await checkDestination(p);}
   }
   await p.keyboard.press('Tab');
   assert.deepEqual((await status(p)).activeToken,baselineNext,'Tab reaches the exact same next control');
   await p.goto(base+'#page=p100');
   if(!await summary.evaluate(s=>s.parentElement.open))await summary.press('Enter');
   await p.locator(opener).click();await p.waitForURL('**/'+target); await p.locator('#page-p100.active '+target).waitFor();
   assert.equal((await status(p)).paired,null,'plain pointer does not create a keyboard arrival');
   await p.goBack({waitUntil:'commit'});await p.waitForURL('**/#page=p100');await p.locator(opener).waitFor();
   assert.equal((await status(p)).paired,null,'native pointer Back does not revive a keyboard arrival');
   console.log(engine,width,height,'History copy-rule exact keyboard Back/Forward, open section, reading position, Tab, cold/pointer controls passed');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
