const assert=require('node:assert/strict');
const e=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const btype=require(process.env.PLAYWRIGHT_MODULE||'playwright')[e];
const h='history-upcoming-11223';
(async()=>{
 const b=await btype.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:width===320?568:900},reducedMotion:'reduce'});
 p.setDefaultTimeout(7000);
 const err=[];p.on('pageerror',x=>err.push(x.message));
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const history=p.locator('#page-p100.active');
 const section=history.locator('section[aria-labelledby='+h+']');
 const focus=async id=>p.waitForFunction(id=>{
    const n=document.getElementById(id),r=n?.getBoundingClientRect();
    const y=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    return document.activeElement===n&&r.top>=y-1&&r.bottom<=innerHeight;
 },id);
 for(const [path,page] of [['','overview'],['#page=tips','tips']]){
   await p.goto(base+path);
   const origin=p.locator('#page-'+page+'.active');
   if(page==='overview'){
    await origin.locator('#hero-patch-action').waitFor();
    const order=await origin.evaluate(panel=>{
     const priority=panel.querySelector('.home-entry-grid'),notice=priority.querySelector('[aria-labelledby="home-101-notice-title"]'),tools=panel.querySelector('.home-quick-tools'),event=panel.querySelector('.home-event-art-grid'),launch=panel.querySelector('[aria-labelledby="home-change-title"]'),earlier=panel.querySelector('[aria-labelledby="home-101-earlier-title"]'),upcoming=panel.querySelector('[aria-labelledby="home-upcoming-title"]');
     const patch=panel.querySelector('#home-101-notice-link'),play=panel.querySelector('a[href="#home-playstyle-paths"]');
     const box=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,font:s.fontFamily,size:s.fontSize,line:s.lineHeight};};
     return {priorityFirst:notice&&priority.nextElementSibling===tools&&tools.nextElementSibling===event&&event.nextElementSibling===earlier&&earlier.nextElementSibling===launch&&launch.nextElementSibling===upcoming, patch:box(patch),play:box(play),search:box(panel.querySelector('#home-build-search')),live:box(panel.querySelector('#home-live-patch')),view:innerHeight,realViewport:visualViewport?.height,dpr:devicePixelRatio,scrollY};
    });
    assert.ok(order.priorityFirst,'Keep current Home choices and quick tools ahead of earlier launch information');
    if(width===320){
     assert.ok(order.patch.bottom<=order.view&&order.play.bottom<=order.view,'Keep both main Home buttons on screen at 320 × 568: '+JSON.stringify(order));
     assert.ok(order.patch.h>=44&&order.play.h>=44,'Keep both main Home buttons at least 44px tall');
     assert.ok(order.patch.bottom<=order.live.y,'Keep the main current patch button before the old hotfix summary');
    }
   }
   await origin.locator('a[href="#'+h+'"]').press('Enter');
   await focus(h);
   assert.match(await section.innerText(),/UPCOMING · LIVE STATUS NOT CONFIRMED/);
   assert.match(await section.innerText(),/in stages over the coming days/);
   assert.match(await section.innerText(),/“tomorrow” for restoring two-account couch co-op on PS5 and fixing credit for The Reaper challenge after defeating Sevira, Sovereign of Silas\. GGG didn’t give that timing for the other changes\./);
   assert.equal(await section.locator('a[href^="https:"]').getAttribute('href'),'https://pathofexile2.com/news/11223');
   await section.getByRole('link',{name:'Read the earlier 1.0.0b Hotfix 3 notes'}).press('Enter');
   await focus('hotfix-100b-3-title');
   assert.equal(await history.locator('#hotfix-100b-3 a').getAttribute('href'),'https://pathofexile2.com/community/post/10735');
   await p.goBack();
   await p.waitForFunction(()=>document.activeElement?.matches('#page-p100 section[aria-labelledby="history-upcoming-11223"] a[href="#hotfix-100b-3-title"]'));
   await p.goBack(); await origin.waitFor();
   await p.waitForFunction(page=>document.activeElement?.matches('#page-'+page+' section[aria-labelledby="'+(page==='overview'?'home':'tips')+'-upcoming-title"] a[href="#history-upcoming-11223"]'),page);
 }
 await p.goto(base+'#page=media');
 const card=p.locator('#page-media.active #media-couch-coop');
 const previous=card.locator('a[href="#history-100c-ps5-coop"]');
 await previous.waitFor();
 assert.match(await card.locator('.media-desc').innerText(),/^PS5: Two-account couch co-op is back \(1\.0\.0c\)\. Read the PS5 fix → Original two-account co-op preview\.$/);
 assert.equal(await card.locator('a[href="#history-upcoming-11223"]').count(),0);
 assert.equal(await card.locator('a.media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=izk8UgMAtaQ');
 assert.equal(await card.locator('.media-foot-links a').getAttribute('href'),'#page=tips');
 assert.match(await card.locator('.media-credit').innerText(),/Grinding Gear Games · Official YouTube/);
 await previous.press('Enter');await focus('history-100c-ps5-coop');
 const currentFix=history.locator('#history-100c-ps5-coop');
 assert.equal(new URL(p.url()).hash,'#history-100c-ps5-coop');
 assert.match(await currentFix.innerText(),/two separate accounts on one console again/);
 await p.keyboard.press('Tab');
 const official=currentFix.getByRole('link',{name:/GGG’s patch note/});
 await official.waitFor();
 assert.equal(await official.getAttribute('href'),'https://pathofexile2.com/en/community/post/12865#:~:text=Reenabled%20the%20ability');
 assert.ok(await official.evaluate(el=>document.activeElement===el),'Next Tab lands on the official patch note link');
 assert.ok(await official.evaluate(el=>{const rs=[...el.getClientRects()].filter(r=>r.width&&r.height);return rs.length>0&&rs.every(r=>el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));}),
  'Official patch note link is not obscured by sticky navigation');
 await p.goBack();
 await previous.waitFor();
 await p.waitForFunction(()=>document.activeElement?.matches('#media-couch-coop a[href="#history-100c-ps5-coop"]'));
 await p.goto(base+'#page=search-roadmap');
 const search=p.locator('#page-search-roadmap.active'),input=search.locator('#search-global');
 const note=search.locator('[data-history-known-issue] a');
 for(const name of ['Upcoming changes','Path of Exile 2 Full Release - What We Are Working On']){
    await input.fill(name); await note.waitFor();
    assert.match(await note.innerText(),/^Announced, not confirmed live:/);
    assert.equal(await note.getAttribute('href'),'#'+h);
    await note.press('Enter'); await focus(h);
    await p.goBack(); await note.waitFor();
    assert.equal(await input.inputValue(),name);
 }
 for(const name of ['0.5.5 Upcoming changes','Upcoming changes II','PS4 couch co-op']){
    await input.fill(name); assert.equal(await note.count(),0);
 }
 await p.goto(base+'#history-known-sevira-reaper'); await focus('history-known-sevira-reaper');
 assert.match(await history.locator('#history-known-sevira-reaper').innerText(),/1\.0\.0c includes the fix/);
 const issuePanel=history.locator('section[aria-labelledby=history-known-issues-11087]');
 const originalIssues=issuePanel.locator(':scope > ul[data-known-issues-original] > li');
 assert.equal(await originalIssues.count(),5);
 assert.deepEqual(await originalIssues.evaluateAll(es=>es.map(e=>e.id)),['history-known-sevira-reaper','history-known-flotsam','history-known-logbooks','history-known-demon-magus','history-known-natural-order']);
 assert.match(await originalIssues.nth(1).innerText(),/GGG reported unreachable areas/);
 assert.match(await originalIssues.nth(2).innerText(),/GGG reported rare disconnected sections/);
 assert.match(await originalIssues.nth(4).innerText(),/Still listed on Dec 31\./);
 assert.equal(await issuePanel.locator('#history-known-sevira-current').getAttribute('href'),'#history-patch-100c-12865');
 assert.equal(await issuePanel.locator('#history-known-demon-magus a').getAttribute('href'),'#history-100c-demon-magus');
 assert.equal(await issuePanel.locator(':scope > h4 > time').getAttribute('datetime'),'2026-12-31T04:05:01.538Z');
 assert.equal(await issuePanel.locator(':scope > h4').innerText(),'GGG’s list checked Dec 31 UTC');
 const currentIssues=issuePanel.locator(':scope > ul[data-known-issues-current] > li');
 assert.equal(await currentIssues.count(),5);
 assert.deepEqual(await currentIssues.evaluateAll(es=>es.map(e=>e.innerText)),["Simulacrum: Reported unable to portal back to hideout.", "The Natural Order: Some Act 5 Unique Beasts cannot be tamed by characters with The Natural Order.", "Endgame map: Some nodes can very rarely be disconnected and inaccessible.", "Hive Colony: Tul and Esh can become immune to damage and fail to switch phases.", "Gamepad skill sets: Disabling both weapon sets for a skill can leave no way to re-enable it. Hotfix 8 fixed a similar issue for certain skills; GGG still lists the issue."]);
 assert.equal(await issuePanel.locator(':scope > p').filter({hasText:'Flotsam and Logbooks are absent'}).innerText(),'Flotsam and Logbooks are absent from the Dec 31 list; no specific later fix is listed here. GGG says an issue being left off its list does not mean it has stopped investigating it.');
 assert.deepEqual(await issuePanel.locator(':scope > p.release-notes a').evaluateAll(es=>es.map(e=>[e.href,e.target,e.rel])),[['https://pathofexile2.com/community/post/11087','_blank','noopener noreferrer']]);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(err,[]);
 console.log('PASS',e,width,'Home/Tips keyboard and Back; exact official source, staged/partial timing, current hotfix, three Search aliases and negatives');
 await p.close();
 }}finally{await b.close()}
})().catch(x=>{console.error(x);process.exitCode=1});
