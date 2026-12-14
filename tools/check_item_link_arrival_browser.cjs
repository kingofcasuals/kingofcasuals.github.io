'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const id='base:ornate-buckler:regular',hash='#item='+encodeURIComponent(id);
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  let gate;
  await page.route('**/*',async route=>{
   const url=route.request().url();
   if(!url.startsWith(base))return route.abort();
   if(gate&&url.startsWith(base+'data/item-catalogue/index.'))await gate;
   return route.continue();
  });
  // Distinguish an app-driven reveal from the browser's own history restoration.
  await page.addInitScript(id=>{
   window.itemReveals=0;
   const native=Element.prototype.scrollIntoView;
   Element.prototype.scrollIntoView=function(...args){
    if(this.dataset?.itemId===id)window.itemReveals++;
    return native.apply(this,args);
   };
  },id);
  const opener=page.getByRole('button',{name:'Details for Ornate Buckler',exact:true});
  const panel=page.getByRole('region',{name:'Ornate Buckler item details',exact:true});
  const ready=async()=>{
   await panel.locator('[data-reviewed-properties]').getByText('Block Chance',{exact:true}).waitFor();
   assert.equal(new URL(page.url()).hash,hash);
   assert.equal(await opener.getAttribute('data-item-id'),id);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  const checkReveal=async()=>{
   await ready();
   // No locator press, tap, or test-driven scroll on the destination.
   const result=await opener.evaluate(btn=>{
    const heading=document.getElementById(btn.getAttribute('aria-controls')).querySelector('.entry-rail-header h3');
    const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(
     n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    const seen=n=>{
     const r=n.getBoundingClientRect();
     return r.top>=edge-.5&&r.bottom<=innerHeight+.5&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    };
    return [btn===document.activeElement,seen(btn),seen(heading),heading.textContent];
   });
   assert.deepEqual(result,[true,true,true,'Ornate Buckler item details']);
  };
  await page.goto(base+hash);
  await checkReveal();
  await page.keyboard.press('Tab');
  assert.ok(await panel.getByRole('button',{name:'Close item details'}).evaluate(n=>n===document.activeElement));
  await page.reload();await ready();
  assert.equal(await page.evaluate(()=>window.itemReveals),0,'do not reinterpret Reload as a new item link');

  await page.goto(base+'#filter-records');
  const query=page.getByRole('textbox',{name:'Search item filter records'});
  await query.fill('Ornate Buckler');
  const link=page.locator('[data-filter-records] a[href="'+hash+'"]');
  await link.press('Enter');
  await checkReveal();
  const reveals=await page.evaluate(()=>window.itemReveals);
  await page.goBack();
  await page.waitForFunction(h=>location.hash==='#filter-records'&&document.activeElement?.getAttribute('href')===h,hash);
  assert.equal(await query.inputValue(),'Ornate Buckler');
  await page.goForward();await ready();
  assert.equal(await page.evaluate(()=>window.itemReveals),reveals,'Forward does not replay the link activation');

  await page.goBack();
  await page.waitForFunction(h=>location.hash==='#filter-records'&&document.activeElement?.getAttribute('href')===h,hash);
  await link.evaluate(el=>el.click());await ready();
  assert.equal(await page.evaluate(()=>window.itemReveals),reveals,'a scripted click did not request focus');

  // Same URL and item, but the reader acted while the index was loading.
  for(const key of ['ArrowRight','Home']){
   await page.goto('about:blank');
   let release;
   gate=new Promise(r=>{release=r;});
   try{
    const pending=page.waitForRequest(r=>r.url().startsWith(base+'data/item-catalogue/index.'));
    await page.goto(base+hash,{waitUntil:'domcontentloaded'});await pending;
    const search=page.getByRole('textbox',{name:'Search item catalogue'});
    if(key==='ArrowRight')await search.press(key);
    else await page.keyboard.press(key); // Intent without a change of active control.
    release();await ready();
    assert.equal(await page.evaluate(()=>window.itemReveals),0,'delayed results stole the viewport');
    if(key==='ArrowRight')assert.ok(await search.evaluate(el=>el===document.activeElement));
    assert.equal(await opener.evaluate(el=>el===document.activeElement),false);
   }finally{release();gate=null;}
  }
  await page.goto('about:blank');await page.goto(base+'#item=base%3Anot-an-item%3Aregular');
  await page.locator('[data-item-status]').getByText(/Item link not found/).waitFor();
  assert.equal(await page.locator('[data-item-id][aria-expanded=true]').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset?.itemId),undefined);
  console.log('PASS',engine,'cold no-art item, exact filter target and Back, reload/forward, deferred focus ownership, invalid ID');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
