'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const watchActive=locator=>locator.evaluate(el=>{
 const r=el.getBoundingClientRect();
 return el===document.activeElement&&r.top>=-1&&r.bottom<=innerHeight+1&&
  el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
});
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [320,390,1440]){
  const touch=width<600,ctx=await b.newContext({viewport:{width,height:820},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
  let pause=null;
  try{
   await ctx.route('**/*',async r=>{
    if(!r.request().url().startsWith(base))return r.abort();
    if(pause&&r.request().url().includes('/views/p100.')){
     const gate=pause;pause=null;gate.enter();
     await gate.resume;
    }
    return r.continue();
   });
   await ctx.addInitScript(()=>{
    window.__homePatchFocusCalls=[];
    const focus=HTMLElement.prototype.focus;
    HTMLElement.prototype.focus=function(...args){
     if(this.id==='hero-patch-action'||this.matches('#page-p100 > .sec-head:first-child h2'))
      window.__homePatchFocusCalls.push(this.id||'patch heading');
     return focus.apply(this,args);
    };
   });
   const p=await ctx.newPage(),active=(page,selector)=>page.waitForFunction(sel=>document.activeElement.matches(sel),selector);
   p.setDefaultTimeout(12000);
   const home=p.locator('#page-overview.active'),cta=p.locator('#hero-patch-action'),patch=p.locator('#page-p100.active'),heading=patch.locator('.sec-head h2').first();
   const patchHeading='#page-p100.active > .sec-head:first-child h2';
   await p.goto(base,{waitUntil:'domcontentloaded'});await cta.waitFor();
   const destination=await cta.getAttribute('href');assert.match(destination,/^#patch=1\./);
   assert.equal(await cta.evaluate(el=>el.tagName),'A');
   await cta.focus();
   await cta.evaluate(el=>{const r=el.getBoundingClientRect();window.scrollTo({top:Math.max(110,scrollY+(r.top+r.bottom-innerHeight)/2),behavior:'instant'});});
   assert.ok(await watchActive(cta));
   const previousY=await p.evaluate(()=>scrollY),historySize=await p.evaluate(()=>history.length);
   assert.ok(previousY>=100,'exercise restoration to a nonzero prior position');
   await cta.press('Enter');
   await p.waitForURL(base+destination);await active(p,patchHeading);
   assert.ok(await watchActive(heading),'keyboard destination is in view and not under the sticky bar');
   assert.equal(await p.locator('#ver-p100').inputValue(),destination.slice('#patch='.length));
   assert.equal(await p.evaluate(()=>history.length),historySize+1);
   const tip=p.locator('#skill-synergy-picker');
   const summary=tip.locator(':scope > summary');
   if(await tip.getAttribute('open')===null)await summary.press('Enter');
   assert.notEqual(await tip.getAttribute('open'),null);
   await p.locator('#search-p100').fill('Feeding Frenzy');
   await p.locator('#container-p100 [data-eid]').first().waitFor({state:'attached'});
   await p.goBack();await home.waitFor();await active(p,'#hero-patch-action');
   await p.waitForFunction(y=>Math.abs(window.scrollY-y)<=2,previousY);
   assert.ok(await watchActive(cta),'Back restores the original visible CTA, not just the page');
   await p.goForward();await patch.waitFor();await active(p,patchHeading);
   assert.ok(await watchActive(heading));
   assert.notEqual(await tip.getAttribute('open'),null,'Forward preserves open patch disclosure');
   assert.equal(await p.locator('#search-p100').inputValue(),'Feeding Frenzy','Forward preserves live filter state');
   assert.equal(await p.evaluate(()=>history.length),historySize+1);
   await p.goBack();await active(p,'#hero-patch-action');
   // The surviving Home marker is not authorized to restore focus for a
   // subsequent pointer visit to the identical URL.
   await p.evaluate(()=>{window.__homePatchFocusCalls.length=0});
   if(touch)await cta.tap();else await cta.click();
   await patch.waitFor();
   assert.equal(await heading.evaluate(el=>el===document.activeElement),false,'pointer activation doesn’t move focus to the heading');
   await p.goBack();await home.waitFor();
   assert.deepEqual(await p.evaluate(()=>window.__homePatchFocusCalls),[],
    'pointer Back leaves focus restoration to the browser, not the stale keyboard marker');
   await p.close();

   const cold=await ctx.newPage();
   await cold.goto(base+destination,{waitUntil:'domcontentloaded'});
   await cold.locator('#page-p100.active').waitFor();
   assert.equal(await cold.locator(patchHeading).evaluate(el=>el===document.activeElement),false,'direct URL preserves native startup focus');
   await cold.close();

   const delayed=await ctx.newPage();
   await delayed.goto(base,{waitUntil:'domcontentloaded'});await delayed.locator('#hero-patch-action').waitFor();
   let enter,resume;const entered=new Promise(resolve=>{enter=resolve;});
   const pending=new Promise(resolve=>{resume=resolve;});
   pause={enter,resume:pending};
   await delayed.locator('#hero-patch-action').press('Enter');
   await entered;
   try{await delayed.locator('#home-build-query').focus();}
   finally{resume();}
   await delayed.locator('#page-p100.active').waitFor();
   assert.equal(await delayed.locator(patchHeading).evaluate(el=>el===document.activeElement),false,'leaving the CTA while the new view loads cancels the handoff');
   await delayed.close();
   console.log('PASS',engine,width,'keyboard heading, Back focus/position, Forward disclosure/query, pointer + cold + delayed-focus negatives');
  }finally{await ctx.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
