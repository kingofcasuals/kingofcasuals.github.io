const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium'; const driver=require(process.env.PLAYWRIGHT_MODULE)[engine];
const base=process.argv[2], h='history-patch-100c-12865';
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(engine==='chromium'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:{})});try{
 for(const [width,height] of [[320,850],[568,320],[1920,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(60000);try{
   for(const [orig,page] of [['','overview'],['#page=tips','tips']]){
    await p.goto(base+orig,{waitUntil:'commit'});
    const l=p.locator('#page-'+page+' [data-patch-100c-link]');
    await l.press('Enter');
    await p.waitForFunction(h=>document.activeElement?.id===h,h);
    a.equal(new URL(p.url()).hash,'#'+h);
    a.equal(await p.locator('#page-p100.active').count(),1);
    const target=p.locator('#'+h);
    const r=await target.boundingBox();a.ok(r&&r.y>0&&r.y+r.height<=height);
    await p.keyboard.press('Tab');
    a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/12865');
    a.ok(await p.evaluate(()=>{const a=document.activeElement,r=a.getBoundingClientRect(),sticky=Math.max(0,...Array.from(document.querySelectorAll('.top-chrome,.mobile-bar')).filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return r.top>=sticky-.5&&r.bottom<=innerHeight+.5&&a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'official source must be fully visible below sticky navigation');
    await p.goBack();
    await p.waitForFunction(id=>document.activeElement?.matches('#page-'+id+' [data-patch-100c-link]'),page);
    a.equal(new URL(p.url()).hash,orig);
    await p.goForward();await p.waitForFunction(h=>document.activeElement?.id===h,h);
   }
   await p.goto(base+'#'+h,{waitUntil:'commit'});await p.waitForFunction(h=>document.activeElement?.id===h,h);
   a.match(await p.locator('#'+h).locator('xpath=ancestor::section').innerText(),/keep their original build labels/);
   await p.goto(base,{waitUntil:'commit'}); a.match(await p.locator('#home-live-patch').innerText(),/1\.0\.0c Hotfix 5.*Civil Contentment.*can’t go below 1,800/);
   const hf='history-hotfix-100c-15409',opener=p.locator('#page-overview [data-patch-100c-hotfix-link]');
   await opener.press('Enter');
   await p.waitForFunction(h=>document.activeElement?.id===h,hf);
   a.equal(new URL(p.url()).hash,'#'+hf);
   await p.keyboard.press('Tab');
   a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/15409');
   const hotfix=p.locator('section[aria-labelledby="'+hf+'"]');
   a.match(await hotfix.innerText(),/Civil Contentment[\s\S]*invaded[\s\S]*no longer respawn[\s\S]*can’t go below 1,800/);
   const four='history-hotfix-100c-15301',previous=p.locator('section[aria-labelledby="'+four+'"]');
   a.match(await previous.innerText(),/Cradle of Blood[\s\S]*once per second[\s\S]*Cyclone/);
   a.equal(await previous.locator('a[href="https://pathofexile2.com/community/post/15301"]').count(),1);
   a.doesNotMatch(await hotfix.innerText(),/Restart the game to get the client changes/);
   const three='history-hotfix-100c-13854',earlier=p.locator('section[aria-labelledby="'+three+'"]');
   a.match(await earlier.innerText(),/consoles and lower-end PCs[\s\S]*instance crash[\s\S]*Restart the game to get the client changes/);
   a.equal(await earlier.locator('a[href="https://pathofexile2.com/community/post/13854"]').count(),1);
   a.equal(await hotfix.locator('a[href="https://pathofexile2.com/community/post/12865"],a[href="https://pathofexile2.com/community/post/13080"]').count(),0);
   await p.goBack();await p.waitForFunction(()=>document.activeElement?.hasAttribute('data-patch-100c-hotfix-link'));
   await p.goForward();await p.waitForFunction(h=>document.activeElement?.id===h,hf);
   await p.goto(base+'#'+four,{waitUntil:'commit'});
   await p.waitForFunction(h=>document.activeElement?.id===h,four);
   await p.keyboard.press('Tab');
   a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/15301');
   const two='history-hotfix-100c-13417';
   await p.goto(base+'#'+two,{waitUntil:'commit'});
   await p.waitForFunction(h=>document.activeElement?.id===h,two);
   await p.keyboard.press('Tab');
   a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/13417');
   a.match(await p.locator('section[aria-labelledby="'+two+'"]').innerText(),/Melting Maelstrom[\s\S]*Vermin Lord[\s\S]*two instance crashes/);
   const old='history-hotfix-100c-13080';
   await p.goto(base+'#'+old,{waitUntil:'commit'});
   await p.waitForFunction(h=>document.activeElement?.id===h,old);
   await p.keyboard.press('Tab');
   a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/13080');
   const original=p.locator('section[aria-labelledby="'+old+'"]');
   a.match(await original.innerText(),/instance crash introduced in 1\.0\.0c/);
   a.match(await original.innerText(),/no changes to item stats or skills/);
   a.equal(await original.locator('a[href="https://pathofexile2.com/community/post/12865"],a[href="https://pathofexile2.com/community/post/13417"]').count(),0);
   await p.goto(base+'#page=tips',{waitUntil:'commit'});
   const tipFive=p.locator('#page-tips.active #tip-100c-hotfix-5');await tipFive.waitFor();
   a.match(await tipFive.innerText(),/Civil Contentment.*map boss.*Citadel bosses won’t respawn.*minimum of 1,800/);
   a.equal(await tipFive.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/15409');
   const tip=p.locator('#page-tips.active #tip-100c-hotfix-3');await tip.waitFor();
   a.match(await tip.innerText(),/console or a lower-end PC.*Restart the game/);
   a.equal(await tip.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/13854');
   await p.goto(base,{waitUntil:'commit'});await p.locator('#home-live-patch').waitFor();
   a.equal(await p.locator('#hero-patch-action').getAttribute('href'),'#patch=1.0.0');
   console.log('PASS',engine,width,'Home/Tips exact date-safe patch route, keyboard Back/Forward, cold link and historical baseline');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
