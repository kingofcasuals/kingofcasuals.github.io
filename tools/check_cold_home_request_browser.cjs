const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=new URL('/',process.argv[2]).href;
const home=/\/views\/overview\.[0-9a-f]{64}\.html$/;
const exact='p100-sup-12-feeding-frenzy-ii';
const reg='[data-eid="'+exact+'"] details[data-gem-id="'+exact+'"]';
const ready='#page-overview.active #home-patch-status .release-date';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {resolve,promise};};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 async function run(width,test){
  const c=await b.newContext({viewport:{width,height:850}});
  await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(8000);
  const requests=[],errors=[];
  p.on('request',r=>{if(r.url().startsWith(base))requests.push(new URL(r.url()).pathname)});
  p.on('pageerror',e=>errors.push(e.message));
  try{await test(p,requests);assert.deepEqual(errors,[]);}
  finally{await c.close();}
 }
 try{
 for(const width of [390,1280]){
  await run(width,async(p,requests)=>{
   if(width===390){
    const ledger=deferred(),view=deferred(),release=deferred();
    await p.route('**/assets/ledger.*.js',async r=>{ledger.resolve();await release.promise;try{await r.continue()}catch{};});
    await p.route(url=>home.test(url.pathname),async r=>{view.resolve();await r.continue();});
    try{
     await p.goto(base,{waitUntil:'commit'});
     await ledger.promise;
     await Promise.race([view.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('Home must request independently of blocked ledger')),5000))]);
     assert.equal(requests.filter(x=>home.test(x)).length,1);
    }finally{release.resolve();}
    await p.locator(ready).waitFor();
    assert.equal(requests.filter(x=>home.test(x)).length,1);
   }else{
    await p.goto(base,{waitUntil:'domcontentloaded'});await p.locator(ready).waitFor();
    const starts=await p.evaluate(()=>{const rs=performance.getEntriesByType('resource'),ledger=rs.find(r=>r.name.includes('/assets/ledger.')),view=rs.find(r=>r.name.includes('/views/overview.'));return [ledger.responseEnd,view.startTime];});
    assert.ok(starts[1]>=starts[0],'desktop should not issue an early request');
   }
   console.log('PASS '+width+'px: actual startup gate (Home fetch overlaps ledger only on phones)');
  });
  await run(width,async(p,requests)=>{
   const requested=deferred(),release=deferred();
   await p.route(url=>home.test(url.pathname),async r=>{
    requested.resolve();await release.promise;try{await r.continue()}catch{}
   });
   try{
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await requested.promise;
    await p.locator('#guide-view-message').filter({hasText:/Loading Overview/}).waitFor();
    assert.equal(await p.locator('#home-build-query').count(),0,'no partial/preview Home');
    assert.equal(requests.filter(x=>home.test(x)).length,1,'early response reused; current async state awaits it');
   }finally{release.resolve();}
   await p.locator(ready).waitFor();
   const link=p.locator('#home-skill-synergy');
   const handle=await link.elementHandle();
   assert.ok(handle);await p.evaluate(()=>new Promise(requestAnimationFrame));
   assert.ok(await handle.evaluate(el=>el.isConnected),'Home never re-mounts after boot');
   assert.equal(await link.getAttribute('href'),'#skill-synergy');
   await link.focus();await p.keyboard.press('Enter');
   await p.locator('#skill-synergy-picker[open]').waitFor();
   await p.goBack();
   await p.waitForFunction(()=>document.activeElement?.id==='home-skill-synergy');
   assert.equal(requests.filter(x=>home.test(x)).length,1,'Back reuses Home too');
   const form=p.locator('#home-build-query');await form.fill('Feeding Frenzy II');await form.press('Enter');
   await p.waitForFunction(()=>document.activeElement?.id==='search-p100');
   await p.locator('[data-eid="'+exact+'"]').waitFor();
   await p.goBack();await p.waitForFunction(()=>document.activeElement?.id==='home-build-query');
   assert.equal(await form.inputValue(),'Feeding Frenzy II');
   console.log('PASS '+width+'px: delayed Home, one request, link stays connected, picker keyboard and two Back-focus paths');
  });
  await run(width,async(p,requests)=>{
   let first=true;await p.route(url=>home.test(url.pathname),r=>{if(first){first=false;return r.fulfill({status:503,body:'fixture'})}return r.continue();});
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const retry=p.getByRole('button',{name:'Retry view'});await retry.waitFor();
   assert.equal(await p.locator('#home-build-query').count(),0);
   await retry.focus();await p.keyboard.press('Enter');await p.locator(ready).waitFor();
   assert.equal(requests.filter(x=>home.test(x)).length,2,'failed early request then exactly one retry');
   console.log('PASS '+width+'px: early 503 falls back to keyboard Retry, then normal Home');
  });
 }
 await run(390,async(p,requests)=>{
   const request=deferred(),release=deferred();
   await p.route(url=>home.test(url.pathname),async r=>{request.resolve();await release.promise;try{await r.continue()}catch{};});
   try{
    await p.goto(base,{waitUntil:'domcontentloaded'});await request.promise;
    await p.locator('#guide-view-message').filter({hasText:/Loading Overview/}).waitFor();
    await p.locator('#btnNextPage').click();await p.locator('#page-analytics.active').waitFor();
   }finally{release.resolve();}
   await p.evaluate(()=>new Promise(requestAnimationFrame));
   assert.equal(await p.locator('#page-overview.active').count(),0,'aborted early Home cannot mount over next route');
   await p.locator('#btnPrevPage').click();await p.locator(ready).waitFor();
   assert.equal(requests.filter(x=>home.test(x)).length,2,'revisiting after cancellation uses only one fresh request');
   console.log('PASS 390px: stale early Home aborted, later navigation survives, Home Retry path works');
 });
 await run(390,async(p,requests)=>{
  let first=true;
  await p.route(url=>home.test(url.pathname),async r=>{
   if(first){
    first=false;
    const correct=await r.fetch(),body=await correct.text();
    return r.fulfill({status:200,contentType:'text/html',body:body+'<!-- harmless mismatch fixture -->'});
   }
   return r.continue();
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  const retry=p.getByRole('button',{name:'Retry view'});await retry.waitFor();
  assert.equal(await p.locator('#page-overview').count(),0,'mismatching early view must not mount');
  await retry.click();await p.locator(ready).waitFor();
  assert.equal(requests.filter(x=>home.test(x)).length,2);
  console.log('PASS 390px: early-byte digest mismatch rejected; Retry verified correct bytes.');
 });
 await run(390,async(p,requests)=>{
  await p.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});
  const watch=p.locator('#build-watchlist');
  await watch.locator('#watchlist-input').fill('Feeding Frenzy');
  await watch.getByRole('button',{name:'Add to watchlist'}).click();
  const topic=watch.locator('#watchlist-topics').getByRole('button',{name:/Feeding Frenzy/});
  await topic.waitFor();
  await p.goto(base+'#'+exact,{waitUntil:'domcontentloaded'});
  await p.locator(reg+' summary').click();const rows=p.locator(reg+' table tbody tr');
  await rows.first().waitFor();assert.equal(await rows.count(),2);
  assert.equal(requests.filter(x=>home.test(x)).length,0,'non-Home hashes do not start a Home request');
  await p.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await topic.waitFor();
  await p.reload();await topic.waitFor();
  assert.equal(requests.filter(x=>home.test(x)).length,0);
  console.log('PASS 390px: cold saved watchlist and exact gem, two numeric rows, no Home fetch for non-Home hashes');
 });
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
