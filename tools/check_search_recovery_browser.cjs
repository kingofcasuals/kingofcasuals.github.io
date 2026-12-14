'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;

async function visible(target){
 const box=await target.evaluate(el=>{
  const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
  return {top:r.top,bottom:r.bottom,x,y,height:innerHeight,header,hit:el.contains(document.elementFromPoint(x,y))};
 });
 assert.ok(box.hit&&box.top>=box.header-.5&&box.bottom<=box.height+.5,JSON.stringify(box));
 return box;
}
async function tabToClear(p,clear){
 for(let i=0;i<18&&!await clear.evaluate(e=>e===document.activeElement);i++)await p.keyboard.press('Tab');
 assert.ok(await clear.evaluate(e=>e===document.activeElement));
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
   const phone=width<500;
   const p=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const ledger='**/assets/ledger.*.js';
   let release;
   const gate=new Promise(done=>{release=done;});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.route(ledger,async r=>{await gate;await r.continue();},{times:1});
   const pending=p.waitForRequest(ledger);
   await p.goto(base+'#page=search-roadmap',{waitUntil:'commit'});
   await pending;
   const count=p.locator('#count-global'),query=p.locator('#search-global');
   assert.doesNotMatch(await p.locator('body').innerText(),/\b0 matches\b/);
   release();
   await p.waitForFunction(()=>document.getElementById('count-global')?.textContent.startsWith('Showing 1'));
   assert.equal(await count.count(),1);
   assert.equal(await count.getAttribute('aria-live'),'polite');
   await visible(count);
   const scope=p.locator('#source-global');
   await scope.selectOption('NUMERIC');
   assert.match(await count.innerText(),/of [1-9]\d* matches/);
   await visible(count);
   const reset=p.locator('#page-search-roadmap .toolbar-row > button[data-global-patch-only]');
   const before=(await visible(query)).top;
   await query.focus();await p.keyboard.insertText('Infernoclasp');
   await p.waitForFunction(()=>document.getElementById('count-global').textContent==='0 matches');
   assert.equal(await p.evaluate(()=>scrollY),0);
   assert.equal(await query.evaluate(e=>document.activeElement===e),true);
   assert.ok(Math.abs((await visible(query)).top-before)<2);
   const clear=p.getByRole('button',{name:'Clear filters',exact:true});
   const message=await visible(count),target=await visible(clear);
   await visible(reset);
   if(phone)await p.touchscreen.tap(target.x,target.y);
   else {
    await tabToClear(p,clear);
    await p.keyboard.press('Enter');
   }
   await p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]').waitFor();
   assert.equal(await query.inputValue(),'Infernoclasp');
   assert.equal(await scope.inputValue(),'ALL');
   assert.ok(await query.evaluate(e=>e===document.activeElement));
   assert.equal(await clear.count(),0);
   if(!phone)assert.equal(await count.evaluate(e=>e.parentElement.dataset.vgroup),'global');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'count',message.top,message.bottom,'Clear filters',target.top,target.bottom);
   // A breakpoint move must not turn the next keyboard Enter into a no-op.
   const sizes=width===390?[[844,390],[390,844]]:width===320?[[1920,1080]]:[[320,568]];
   for(const [w,h] of sizes){
    await scope.selectOption('NUMERIC');
    await query.focus();
    await tabToClear(p,clear);
    const button=await clear.elementHandle(),y=await p.evaluate(()=>scrollY);
    await p.setViewportSize({width:w,height:h});
    await p.waitForFunction(phone=>!!document.querySelector('.toolbar-row > #container-global')===phone,w<=680);
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.ok(await button.evaluate(e=>e===document.activeElement),'same Clear filters focused at '+w);
    const box=await visible(clear);
    const moved=await p.evaluate(()=>scrollY)-y;
    if(box.top+moved>=box.header&&box.bottom+moved<=h)assert.ok(Math.abs(moved)<2,'no unnecessary scroll');
    await p.keyboard.press('Enter');
    await p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]').waitFor();
    assert.equal(await query.inputValue(),'Infernoclasp');
    assert.equal(await scope.inputValue(),'ALL');
    assert.ok(await query.evaluate(e=>e===document.activeElement));
    console.log('PASS',engine,w,h,'same button, Enter, query, focus; scroll delta',moved);
   }
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
