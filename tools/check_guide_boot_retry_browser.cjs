'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const ledger=/\/assets\/ledger\.[a-f0-9]{64}\.js$/;

(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const {width,hash,target,kind} of [
   {width:390,hash:'',target:'.page-view.active #home-build-query',kind:'temporary'},
   {width:390,hash:'#page=search-roadmap',target:'.page-view.active #search-global',kind:'temporary'},
   {width:1920,hash:'#item=unique%3Aheadhunter%3Aregular',target:'[aria-label="Headhunter item details"]',kind:'stale'}
  ]){
   const phone=width<500;
   const page=await browser.newPage({viewport:{width,height:phone?844:1080},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   page.setDefaultTimeout(11000);
   const errors=[],bootRequests=[],documentRequests=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{
    if(ledger.test(r.url()))bootRequests.push(r.url());
    if(r.isNavigationRequest())documentRequests.push(r.url());
   });
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   // A 200 with different bytes is still rejected by the page's existing integrity pin.
   // Firefox may re-request a failed speculative script during the same navigation.
   // Keep that request failed too; only the explicit same-URL retry recovers it.
   const broken=r=>r.fulfill(kind==='stale'
    ?{status:200,contentType:'application/javascript',body:'window.staleLedgerExecuted=true;'}
    :{status:503,contentType:'text/plain',body:'Temporarily unavailable'});
   await page.route(ledger,broken);
   const url=base+hash;
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const retry=page.getByRole('button',{name:'Try again',exact:true});
   await retry.waitFor();
   assert.equal(await page.locator('#guide-view-message[role=status]').innerText(),'The archive didn’t load.');
   assert.ok(await retry.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return document.activeElement===el&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   assert.ok(await page.locator('#mobile-pages-toggle').evaluate(el=>el.inert));
   assert.ok(await page.locator('.pager-bar').evaluate(el=>el.inert));
   assert.equal(await page.locator(target).count(),0);
   assert.equal(await page.evaluate(()=>window.staleLedgerExecuted),undefined);
   assert.deepEqual(errors,[]);
   const failedReads=bootRequests.length;
   assert.ok(failedReads>=1&&failedReads<=2,'no app retry loop or fallback to unmatched assets');
   assert.equal(page.url(),url);
   await page.unroute(ledger,broken);
   const nav=page.waitForEvent('domcontentloaded');
   if(phone)await retry.tap();else await retry.press('Enter');
   await nav;
   await page.locator(target).waitFor();
   assert.equal(page.url(),url,'reload retains exact route');
   assert.equal(documentRequests.length,2);
   assert.equal(documentRequests[0],documentRequests[1]);
   assert.equal(bootRequests.length,failedReads+1);
   assert.deepEqual([...new Set(bootRequests)],[bootRequests[0]],'same integrity-pinned path after the action');
   assert.equal(await retry.count(),0,'normal running page does not show boot recovery');
   assert.equal(await page.locator('.pager-bar').evaluate(el=>el.inert),false);
   if(hash==='#page=search-roadmap'){
    await page.locator('#search-global').fill('Ice Nova');
    await page.locator('#container-global [data-eid="sg-504428b12bf3ba1a"]').waitFor();
   }else if(hash){
    const panel=page.locator(target),current=panel.locator('[data-current-unique-profile]');
    await current.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    await current.getByText('Gain the monster’s modifiers for 60 seconds',{exact:true}).waitFor();
    const patch=panel.locator('[data-current-unique-patch]');
    const summary=patch.locator(':scope > summary');
    assert.equal(await summary.innerText(),'Patch changes · 1.0');
    assert.equal(await patch.getAttribute('open'),null);
    await summary.press('Enter');
    assert.ok(await summary.evaluate(el=>document.activeElement===el));
    const corruption=patch.getByText(/^Corrupting Headhunter can grant an enchantment that swaps one specific stolen modifier for another\./);
    await corruption.waitFor();
    assert.equal(await corruption.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),
     'https://pathofexile2.com/community/post/683#:~:text=Rebalanced%20Unique%20item%3A%20Headhunter');
    await patch.getByText('A Divine Orb can apply the new, lower rolls to older copies.',{exact:true}).waitFor();
    assert.equal(page.url(),url,'opening patch details stays on the recovered route');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',engine,width,hash||'Home',kind,'visible Retry, pinned same-URL startup, no page errors');
   await page.close();
  }
  await require("./root_view_native_acceptance.cjs")(browser,engine,base);
  await require("./current_gem_generation_native_acceptance.cjs")(browser,engine,base);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
