'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try{
  for(const width of [320,390,1363]){
   const p=await browser.newPage({viewport:{width,height:width<=390?660:936},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#tip-ps5-dual-couch',{waitUntil:'domcontentloaded'});
   const tip=p.locator('#page-tips.active #tip-ps5-dual-couch');
   await tip.waitFor();
   assert.equal(await tip.count(),1);
   assert.match(await tip.innerText(),/two separate accounts on one console again/);
   assert.equal(await tip.evaluate(e=>e===document.activeElement&&e.closest('details')===null),true);
   await p.keyboard.press('Tab');
   const official=tip.getByRole('link',{name:/GGG/});
   assert.equal(await official.evaluate(e=>e===document.activeElement),true);
   assert.equal(await official.getAttribute('href'),'https://pathofexile2.com/en/community/post/12865#:~:text=Reenabled%20the%20ability');
   const history=p.locator('#page-tips.active [data-patch-100c-link]');
   const current=p.locator('#page-p100 #history-patch-100c-12865');
   const hit=link=>link.evaluate(e=>{
    const sticky=[...document.querySelectorAll('.mobile-bar,.top-chrome')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
    const top=Math.max(0,...sticky.map(n=>n.getBoundingClientRect().bottom));
    const usable=[...e.getClientRects()].some(r=>{
     const y=(Math.max(r.top,top)+Math.min(r.bottom,visualViewport.height))/2;
     return r.bottom>top&&r.top<visualViewport.height&&e.contains(document.elementFromPoint(r.x+r.width/2,y));
    });
    return {active:e===document.activeElement,hit:usable,y:scrollY};
   });
   assert.deepEqual(await hit(official).then(({active,hit})=>({active,hit})),{active:true,hit:true});
   await p.keyboard.press('Tab');
   await p.waitForFunction(()=>document.activeElement?.matches('#page-tips.active [data-patch-100c-link]'));
   const before=await hit(history);
   assert.ok(before.active&&before.hit,JSON.stringify(before));
   await p.keyboard.press('Enter');
   const section=p.locator('#page-p100.active section[aria-labelledby=history-patch-100c-12865]');
   await section.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='history-patch-100c-12865');
   assert.equal((await hit(current)).hit,true);
   assert.match(await section.innerText(),/two separate accounts on one console again/);
   assert.match(await section.innerText(),/Talk to Doryani in your hideout or type \/recheck_achievements in chat/);
   assert.doesNotMatch(await section.innerText(),/once the fix is live/i);
   await p.goBack({waitUntil:'commit'});
   await tip.waitFor();
   assert.equal(new URL(p.url()).hash,'#tip-ps5-dual-couch');
   assert.match(await tip.innerText(),/on one console again/);
   await p.waitForFunction(()=>document.activeElement?.matches('#page-tips.active [data-patch-100c-link]'));
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const after=await hit(history);
   assert.ok(after.active&&after.hit&&Math.abs(after.y-before.y)<=1,JSON.stringify({before,after}));
   const past=p.locator('#page-tips.active a[href*="news/1758#:~:text=Dual"]');
   assert.equal(await past.count(),1);
   assert.match(await past.evaluate(e=>e.closest('span').textContent),/At launch on PS5/);
   await p.goto(base+'#history-known-sevira-reaper',{waitUntil:'domcontentloaded'});
   const old=p.locator('#page-p100.active #history-known-sevira-reaper');
   await old.waitFor();
   const oldLink=old.locator('#history-known-sevira-current');
   assert.equal(await oldLink.getAttribute('href'),'#history-patch-100c-12865');
   await p.waitForFunction(()=>document.activeElement?.id==='history-known-sevira-reaper');
   await p.keyboard.press('Tab');
   await p.waitForFunction(()=>document.activeElement?.id==='history-known-sevira-current');
   await p.keyboard.press('Enter');
   await p.waitForFunction(()=>document.activeElement?.id==='history-patch-100c-12865');
   assert.match(await section.innerText(),/recheck_achievements/);
   await p.goBack({waitUntil:'commit'});
   await p.waitForFunction(()=>document.activeElement?.id==='history-known-sevira-current');
   assert.equal(new URL(p.url()).hash,'#history-known-sevira-reaper');
   assert.equal((await hit(oldLink)).hit,true);
   const homeQuery=p.locator('#page-overview.active #home-build-query');
   const searchQuery=p.locator('#page-search-roadmap.active #search-global');
   const result=p.locator('#page-search-roadmap.active [data-history-known-issue] a');
   for(const [query,id,advice] of [
    ['PS5 couch co-op','history-100c-ps5-coop',/two separate accounts/],
    ['Sevira','history-100c-sevira',/recheck_achievements/],
    ['The Reaper','history-100c-sevira',/Doryani/],
    ['Demon Magus','history-100c-demon-magus',/Raging Spirits and Spirits of Solerai/],
    ['Raging Spirits','history-100c-demon-magus',/Raging Spirits and Spirits of Solerai/]
   ]){
    await p.goto(base);
    await homeQuery.fill(query);
    await homeQuery.press('Enter');
    await result.waitFor();
    assert.match(await result.innerText(),/^Fixed in 1\.0\.0c:/);
    assert.equal(await result.getAttribute('href'),'#'+id);
    await result.press('Enter');
    const answer=p.locator('#page-p100.active #'+id);
    await answer.waitFor();
    await p.waitForFunction(id=>document.activeElement?.id===id,id);
    assert.match(await answer.innerText(),advice);
    assert.equal((await hit(answer.locator('strong'))).hit,true);
    assert.equal(new URL(await answer.getByRole('link',{name:/GGG/}).getAttribute('href')).pathname.includes('/community/post/12865'),true);
    await p.goBack({waitUntil:'commit'});
    await result.waitFor();
    assert.equal(await searchQuery.inputValue(),query);
    await p.waitForFunction(()=>document.activeElement?.id==='search-global');
   }
   for(const [query,hash] of [['Upcoming changes','#history-upcoming-11223'],['Flotsam','#history-known-flotsam'],['Logbooks','#history-known-logbooks']]){
    await searchQuery.fill(query);
    await result.waitFor();
    assert.equal(await result.getAttribute('href'),hash);
    assert.doesNotMatch(await result.innerText(),/^Fixed/);
   }
   for(const [query,hash] of [['1.0.0 Demon Magus','#history-known-demon-magus'],['1.0.0c Demon Magus','#history-100c-demon-magus']]){
    await searchQuery.fill(query);
    await result.waitFor();
    assert.equal(await result.getAttribute('href'),hash);
    await result.press('Enter');
    await p.waitForFunction(id=>document.activeElement?.id===id,hash.slice(1));
    await p.goBack({waitUntil:'commit'});
    await result.waitFor();
    assert.equal(await searchQuery.inputValue(),query);
   }
   await searchQuery.fill('0.5.5 Demon Magus'); assert.equal(await result.count(),0);
   const fresh=await browser.newPage({viewport:{width,height:width<=390?660:936},reducedMotion:'reduce'});
   await fresh.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await fresh.goto(base+'#history-known-demon-magus');
   const oldMagus=fresh.locator('#page-p100.active #history-known-demon-magus');
   await oldMagus.waitFor();
   assert.match(await oldMagus.innerText(),/At launch/);
   assert.equal(await oldMagus.getByRole('link').getAttribute('href'),'#history-100c-demon-magus');
   await fresh.close();
   await p.close();
   console.log('PASS',engine,width,'cold PS5 bookmark, keyboard source, exact current and historical routes');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
