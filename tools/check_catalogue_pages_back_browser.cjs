'use strict';
const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine], base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const options={executablePath,...(engine==='chromium'&&process.env.USE_DEV_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:null)};
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const state=p=>p.evaluate(()=>{
 const focus=document.activeElement,r=focus.getBoundingClientRect();
 return {hash:location.hash,query:document.querySelector('#search-global').value,y:scrollY,
  id:focus.id,gear:focus.dataset.itemId,site:focus.dataset.page,
  hit:r.top>=0&&r.bottom<=innerHeight&&focus.contains(document.elementFromPoint(r.x+r.width/2,r.top+r.height/2))};
});
const goto=async(p,hash)=>{await p.goto(base+hash,{waitUntil:'commit'});await p.locator('#page-search-roadmap.active #search-global').waitFor();};
(async()=>{const browser=await driver.launch(options);try{
 for(const [width,height]of [[320,568],[390,844],[568,320],[1920,900]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await goto(p,'#page=search-roadmap');
   const active=p.locator('#page-search-roadmap.active'), main=active.locator(':scope > .sec-head').first();
   const heading=main.getByRole('heading',{name:'Find a skill, item or change',exact:true});
   await heading.waitFor();
   assert.equal(await main.locator('.emp-mini-stamp').count(),0);
   assert.equal(await active.locator('.emp-mini-stamp').getByText('EMP1241 TRACKER',{exact:true}).count(),1);
   await p.evaluate(()=>document.documentElement.style.fontSize='200%');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
   const q=p.locator('#search-global');
   await q.fill('Arc');
   const pager=p.locator('#container-global .result-pager').first();
   await pager.getByRole('button',{name:'Next results →',exact:true}).press('Enter');
   await p.waitForFunction(()=>document.activeElement?.matches('.result-pager[aria-label*="Page 2"]'));
   assert.equal(await q.inputValue(),'Arc');
   assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
   await pager.getByRole('button',{name:'← Previous results',exact:true}).press('Enter');
   await p.waitForFunction(()=>document.activeElement?.matches('.result-pager[aria-label*="Page 1"]'));
   await q.fill('Foxsh');
   await p.locator('[data-item-scope] button[value=items]').press('Enter');
   await p.waitForFunction(()=>document.querySelector('[data-item-scope] button[value=items]')?.getAttribute('aria-pressed')==='true');
   await heading.waitFor();
   const result=p.locator('[data-item-id="unique:foxshade:regular"]');
   await result.press('Enter');
   await p.waitForURL(/#item=/);
   await p.locator('[data-item-results]').getByText('Foxshade item details',{exact:true}).waitFor();
   await p.goBack({waitUntil:'commit'});
   await result.waitFor();
   await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:foxshade:regular');
   await frames(p);
   assert.equal((await state(p)).query,'Foxsh');
   // A typed catalogue draft can coexist with ordinary History-entry state.
   await q.fill('Foxshade');
   await result.waitFor();
   assert.equal(await q.inputValue(),'Foxshade');
   // Establish the typed draft separately from the prior ordinary 'Foxsh' entry.
   await p.waitForFunction(()=>{
    const entry=window.navigation?.currentEntry;
    if(entry)return entry.getState()?.lookupInput?.state.itemCatalogueQuery==='Foxshade';
    const marker=history.state?.lookupInputKey;
    return marker ? JSON.parse(sessionStorage.getItem(marker.key)||'{}').itemCatalogueQuery==='Foxshade'
     : history.state?.itemCatalogueQuery==='Foxshade';
   });
   const pages=p.locator('#mobile-pages-toggle');
   const mobile=await pages.isVisible();
   for(const [destination,steps]of [['classes',4],['p100',3]]){
    const trigger=mobile?pages:p.locator('nav.page-tabs-bar a[data-page="'+destination+'"]');
    // Actual keyboard events, with initial focus placed without disturbing the catalogue viewport.
    await trigger.evaluate(n=>n.focus({preventScroll:true}));
    const origin=await state(p);
    if(mobile){
     await p.keyboard.press('Enter');
     await p.waitForFunction(()=>document.activeElement.dataset.page==='search-roadmap');
     for(let i=0;i<steps;i++)await p.keyboard.press('Shift+Tab');
     assert.equal((await state(p)).site,destination);
    }
    await p.keyboard.press('Enter');
    await p.locator('#page-'+destination+'.active').waitFor();
    await p.goBack({waitUntil:'commit'});
    await result.waitFor();
    if(mobile)await p.waitForFunction(()=>document.activeElement.id==='mobile-pages-toggle');
    await frames(p);
    const back=await state(p);
    assert.equal(back.hash,'#items');assert.equal(back.query,'Foxshade');
    if(mobile){assert(back.hit);assert.equal(back.y,origin.y);assert.equal(await pages.getAttribute('aria-expanded'),'false');}
    else assert.notEqual(back.id,'mobile-pages-toggle');
   }
   if(mobile){
    await pages.click();await p.locator('#sidebar button[data-page=classes]').click();
    await p.locator('#page-classes.active').waitFor();
    await p.goBack({waitUntil:'commit'});
    await result.waitFor();await frames(p);
    assert.notEqual((await state(p)).id,'mobile-pages-toggle','no forced Pages focus after pointer navigation');
    assert.equal(await q.inputValue(),'Foxshade');
   }
   console.log(engine,width,height,'result labels, catalogue detail Back, two site routes and pointer negative passed');
  }finally{await p.close();}
 }
 // A distinct fresh mobile page: the actual lazy Classes view takes longer
 // than the former optional 1500ms receipt timer, but less than the existing
 // route deadline. No second browser launch, no retry or changed old journey.
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 let release,started,startedAt=null,delayMs=null,requests=0,earlyRequests=0,armed=false;
 const held=new Promise(resolve=>{release=resolve;});
 const received=new Promise(resolve=>{started=resolve;});
 const isClassesView=url=>{
  const u=new URL(url),b=new URL(base);
  return u.origin===b.origin&&u.search===''&&u.hash===''&&u.pathname.startsWith('/views/')&&/^classes[.][a-f0-9]{64}[.]html$/.test(u.pathname.slice(7));
 };
 try{
  // Observe only the application-owned receipt at native Back, before its
  // hashchange handler consumes it. No history/focus/scroll mutation here.
  await p.addInitScript(()=>{
   window.__cataloguePagesDelayedWitness=null;
   window.addEventListener('popstate',event=>{
    if(!event.isTrusted||location.hash!=='#items')return;
    const m=event.state?.cataloguePagesReturn;
    window.__cataloguePagesDelayedWitness=m?{
     from:m.from==='#items',to:m.to==='#page=classes',documentMatches:m.documentTime===performance.timeOrigin,
     query:m.query==='Foxshade',serial:Number.isSafeInteger(m.serial)&&m.serial>0,
     y:Number.isFinite(m.y)?m.y:null,
     entryMatches:m.entryKey===null||m.entryKey===window.navigation?.currentEntry?.key
    }:null;
   },{capture:true});
  });
  await p.route('**/*',async route=>{
   const url=route.request().url();
   if(!url.startsWith(base))return route.abort();
   if(!isClassesView(url))return route.continue();
   if(!armed){earlyRequests++;return route.continue();}
   requests++;
   if(requests===1){startedAt=performance.now();started();}
   await held;
   if(delayMs===null)delayMs=performance.now()-startedAt;
   return route.continue();
  });
  await goto(p,'#page=search-roadmap');
  const q=p.locator('#search-global'),pages=p.locator('#mobile-pages-toggle');
  await q.fill('Foxsh');
  await p.locator('[data-item-scope] button[value=items]').press('Enter');
  await p.waitForURL(base+'#items');
  await q.fill('Foxshade');
  const result=p.locator('[data-item-id="unique:foxshade:regular"]');
  await result.waitFor();
  await p.waitForFunction(()=>{
   const entry=window.navigation?.currentEntry;
   if(entry)return entry.getState()?.lookupInput?.state.itemCatalogueQuery==='Foxshade';
   const marker=history.state?.lookupInputKey;
   return marker ? JSON.parse(sessionStorage.getItem(marker.key)||'{}').itemCatalogueQuery==='Foxshade'
    : history.state?.itemCatalogueQuery==='Foxshade';
  });
  assert.equal(await p.locator('#page-classes').count(),0,'Classes must be a genuinely unmounted destination');
  assert.equal(earlyRequests,0,'no early Classes view request');
  assert.equal(await pages.isVisible(),true);
  // Natural keyboard traversal from the current item search to the visible
  // Pages control; no forced focus/scroll or locator.press on the destination.
  for(let i=0;i<40&&!await pages.evaluate(e=>document.activeElement===e);i++)await p.keyboard.press('Shift+Tab');
  const origin=await state(p);
  assert.equal(origin.id,'mobile-pages-toggle');assert(origin.hit);assert.equal(origin.hash,'#items');assert.equal(origin.query,'Foxshade');
  await p.keyboard.press('Enter');
  await p.waitForFunction(()=>document.activeElement.dataset.page==='search-roadmap');
  for(let i=0;i<4;i++)await p.keyboard.press('Shift+Tab');
  const choice=await state(p);
  assert.equal(choice.site,'classes');assert(choice.hit);
  // Register the exact same-origin GET witness before native keyboard Enter.
  const request=p.waitForRequest(r=>isClassesView(r.url())&&r.method()==='GET');
  armed=true;
  await p.keyboard.press('Enter');
  await request;
  let waitTimer;
  try{await Promise.race([received,new Promise((_,reject)=>{waitTimer=setTimeout(()=>reject(new Error('Classes view request not intercepted')),30000);})]);}
  finally{clearTimeout(waitTimer);}
  assert.equal(requests,1);
  assert.equal(await p.locator('#page-classes').count(),0);
  assert.equal(new URL(p.url()).hash,'#items');
  await p.locator('#page-search-roadmap.active').waitFor();
  // This is the single deliberate test-controlled transport hold. Measure
  // actual elapsed time from interception and release at a 1700ms target;
  // scheduling cannot make the required >1500ms witness pass prematurely.
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,1700-(performance.now()-startedAt))));
  release();
  await p.locator('#page-classes.active').waitFor();
  assert.equal(requests,1);assert.equal(earlyRequests,0);
  assert(Number.isFinite(delayMs)&&delayMs>=1600&&delayMs<10000,'actual controlled delayed view: '+delayMs);
  await p.goBack({waitUntil:'commit'});
  await result.waitFor();
  await p.waitForFunction(()=>document.activeElement.id==='mobile-pages-toggle');
  await frames(p);
  const back=await state(p);
  const witness=await p.evaluate(()=>window.__cataloguePagesDelayedWitness);
  assert.deepEqual(witness,{from:true,to:true,documentMatches:true,query:true,serial:true,y:origin.y,entryMatches:true});
  assert.equal(back.hash,'#items');assert.equal(back.query,'Foxshade');assert.equal(back.id,'mobile-pages-toggle');
  assert(back.hit);assert.equal(back.y,origin.y);assert.equal(await pages.getAttribute('aria-expanded'),'false');
  assert.equal(await p.evaluate(()=>Object.hasOwn(history.state||{},'cataloguePagesReturn')),false,'native return consumes exact receipt');
  assert.equal(requests,1);
  console.log(engine,390,844,'delayed native catalogue Pages Back passed',Math.round(delayMs),'ms');
 }finally{release();await p.close();}
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
