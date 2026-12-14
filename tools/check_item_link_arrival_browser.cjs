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

  // A former name, a precise variant and a grouped patch must round-trip to
  // the item we actually selected, even if more than one item shares the note.
  await page.goto(base+'#items');
  const search=page.getByRole('textbox',{name:'Search item catalogue',exact:true});
  for(const [term,key,target] of [
   ['Sword Spear','base:bladed-spear:regular','p100-checked-bladed-spear'],
   ['Wyrm Quarterstaff','base:aeonic-quarterstaff:regular','p100-gear-weapon-wyrm-quarterstaff'],
   ['Oak Greathammer','base:oak-greathammer:runemastered','p100-gear-weapon-runemastered-oak-greathammer'],
   ['Celestial Alloy','crafting:celestial-alloy:regular','p100-gear-weapon-celestial-alloy'],
   ['Benevolence','unique:benevolence:regular','p100-uni-2-keepers-oblation'],
   ['Corona Amulet','base:corona-amulet:regular','p100-gear-base-genesis-tree-amulets'],
   ['Crisis Fragment','fragment:faded-crisis-fragment:regular','p100-end-3']
  ]){
   await search.fill(term);
   const origin=page.locator('[data-patch-origin="'+key+'"]');
   assert.equal(await origin.getAttribute('href'),'#'+target);
   await origin.press('Enter');
   await page.waitForFunction(id=>location.hash==='#'+id&&
     document.activeElement?.closest('#page-p100.active [data-eid].highlight')?.dataset.eid===id,target);
   await page.goBack();
   await page.waitForFunction(id=>location.hash==='#items'&&document.activeElement?.dataset.patchOrigin===id,key);
   assert.equal(await search.inputValue(),term);
  }
  console.log('PASS',engine,'item aliases, variants, shared patch entries and exact Back links');

  // Native keyboard round-trip from the former-name card and empty-link recovery.
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:844});
   const former = '#item=' + encodeURIComponent('base:wyrm-quarterstaff:regular');
   const currentId = 'base:aeonic-quarterstaff:regular';
   const current = '#item=' + encodeURIComponent(currentId);
   await page.goto(base + former);
   const formerId = 'base:wyrm-quarterstaff:regular';
   const selector = `[id="item-panel-${formerId}"] a[data-item-rename-link][href="${current}"]`;
   const from = page.locator(selector);
   await from.waitFor();
   await from.scrollIntoViewIfNeeded();
   await from.focus();
   const snap = (link) => link.evaluate(el => {
    const range=document.createRange();range.selectNodeContents(el);
    const boxes=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
    const top=Math.min(...boxes.map(r=>r.top));
    const chrome=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
      .filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
    const visible=boxes.some(r=>r.top>=chrome&&r.bottom<=innerHeight&&
      el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
    return {y:scrollY,top,visible,focused:el===document.activeElement};
   });
   assert.equal(await from.innerText(),'Aeonic Quarterstaff item details');
   const before = await snap(from);
   assert.ok(before.focused&&before.visible);
   await from.evaluate(el=>el.addEventListener('click',event=>{
    if(event.isTrusted)window.lookupDepartureY=scrollY;
   },{capture:true,once:true}));
   await page.keyboard.press('Enter');
   await page.waitForURL(base + current);
   const exact = page.locator(`button[data-item-id="${currentId}"][aria-expanded="true"]`);
   await exact.waitFor();

   await page.goBack();
   await page.waitForURL(base + former);
   await page.waitForFunction(s => document.activeElement===document.querySelector(s), selector);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const after = await snap(from);
   const {saved,departureY}=await page.evaluate(()=>({saved:history.state.itemPatchOrigin,departureY:window.lookupDepartureY}));
   assert.ok(Number.isFinite(departureY),'trusted activation captured');
   assert.deepEqual(saved,{id:formerId,hash:current,y:departureY});
   assert.ok(after.focused&&after.visible,'Back restores the same visible, unobscured text link');
   // Firefox at 1280px recomputed the verified anchor with a fractional 0.083px difference.
   // Separate visual, scroll and document-space checks reject a one-pixel regression.
   if(engine==='firefox'&&width===1280){
    assert.ok(Math.abs(after.y-before.y)<0.1,'Firefox subpixel scroll only');
    assert.ok(Math.abs(after.top-before.top)<0.1,'Firefox subpixel label shift only');
    assert.ok(Math.abs((after.top+after.y)-(before.top+before.y))<0.02,'same document-space anchor');
   }else{
    assert.equal(after.y,before.y,'exact saved scroll restored');
    assert.equal(after.top,before.top,'exact anchor visible at its previous height');
   }
   await page.goForward();
   await page.waitForURL(base + current);
   await exact.waitFor();

   await page.goto(base + '#item=');
   await page.locator('[data-item-status]').getByText(/Item link not found/).waitFor();
   assert.equal(await page.locator('[data-item-id][aria-expanded="true"]').count(), 0);
   console.log('PASS',engine,width,'former-name link focus and exact scroll on Back, Forward, empty link');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
