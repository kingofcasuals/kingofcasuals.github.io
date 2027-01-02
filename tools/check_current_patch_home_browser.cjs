'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]);
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)};
if(engine==='chromium'){
 options.args=['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25'];
 if(process.env.USE_DEV_SHM==='1')options.ignoreDefaultArgs=['--disable-dev-shm-usage'];
}
if(engine==='firefox')options.firefoxUserPrefs={'font.minimum-size.x-western':25};
const routes=[
 ['.home-start-header #home-latest-patch-notes','#history-hotfix-101-39171','https://pathofexile2.com/community/post/39171',/^Latest notes:\s*1\.0\.1 Hotfix 10$/i],
 ['#home-101-hotfix9-link','#history-hotfix-101-36526','https://pathofexile2.com/community/post/36526',/Read Hotfix 9/],
 ['#home-101-hotfix8-link','#history-hotfix-101-35082','https://pathofexile2.com/community/post/35082',/Read Hotfix 8/],
 ['#home-101-hotfix7-link','#history-hotfix-101-33665','https://pathofexile2.com/community/post/33665',/Read Hotfix 7/],
 ['#home-101-hotfix6-link','#history-hotfix-101-33477','https://pathofexile2.com/community/post/33477',/Read Hotfix 6/],
 ['#home-101-hotfix5-link','#history-hotfix-101-26966','https://pathofexile2.com/community/post/26966',/Read Hotfix 5/],
 ['#home-101-hotfix4-link','#history-hotfix-101-25389','https://pathofexile2.com/community/post/25389',/Read Hotfix 4/],
 ['#home-101-hotfix3-link','#history-hotfix-101-25208','https://pathofexile2.com/community/post/25208',/Read Hotfix 3/],
 ['#home-101-hotfix2-link','#history-hotfix-101-24659','https://pathofexile2.com/community/post/24659',/Read Hotfix 2/],
 ['#home-101-hotfix-link','#history-hotfix-101-24401','https://pathofexile2.com/community/post/24401',/Read the hotfix/],
 ['section[aria-labelledby="home-101-earlier-title"] > p [data-patch-100c-link]','#history-patch-100c-12865','https://pathofexile2.com/community/post/12865',/1\.0\.0c and earlier data/i],
 ['#home-live-patch [data-patch-100c-hotfix-link]','#history-hotfix-100c-15409','https://pathofexile2.com/community/post/15409',/1\.0\.0c Hotfix 5/i],
 ['#home-101-notice-link','#history-patch-101-24252','https://pathofexile2.com/community/post/24252',/Read the 1\.0\.1 update/]
];
const paint=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const visible=loc=>loc.evaluate(n=>{
 const vv=window.visualViewport,top=vv?.offsetTop||0,right=vv?.width||innerWidth,bottom=top+(vv?.height||innerHeight);
 const rs=[...n.getClientRects()].filter(r=>r.width>0&&r.height>0);
 // Focus scroll offsets and DOMRect edges can differ by a fractional CSS pixel.
 // Permit at most one CSS pixel at the viewport edge; every real rect center must still hit the link.
 const edgeTolerance=1;
 return rs.length>0&&rs.every(r=>r.top>=top-edgeTolerance&&r.bottom<=bottom+edgeTolerance&&r.left>=-edgeTolerance&&r.right<=right+edgeTolerance&&n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
});
(async()=>{
 const b=await browserType.launch(options);
 try{
  for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[1920,900]]){
   const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
   p.setDefaultTimeout(12000);
   try{
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    if(engine==='webkit')await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='200%';},{once:true}));
    await p.bringToFront();
    await p.goto(base.href,{waitUntil:'commit'});
    const home=p.locator('#page-overview.active');
    await home.locator('#home-build-query').waitFor();
    await paint(p);
    const primary=home.locator(routes[0][0]);
    assert.equal(await p.evaluate(()=>scrollY),0);
    assert(await visible(primary),'current patch direct link on first screen, not only visible in DOM');
    assert.equal(await home.locator('a[href="#history-hotfix-101-39171"]').count(),1,'one prominent current Hotfix 10 route');
    assert.equal(await home.locator('a[href="#history-hotfix-101-36526"]').count(),1,'one earlier Hotfix 9 route');
    assert.equal(await home.locator('a[href="#history-hotfix-101-35082"]').count(),1,'one earlier Hotfix 8 route');
    assert.equal(await home.locator('#home-101-hotfix8-link').count(),1);
    assert.equal(await home.locator('a[href="#history-hotfix-101-33665"]').count(),1,'one earlier Hotfix 7 route');
    assert.equal(await home.locator('#home-101-hotfix7-link').count(),1,'Hotfix 7 remains separately available');
    assert.equal(await home.locator('a[href="#history-hotfix-101-33477"]').count(),1,'one earlier Hotfix 6 route');
    assert.equal(await home.locator('#home-101-hotfix6-link').count(),1,'Hotfix 6 remains separately available');
    assert.equal(await home.locator('a[href="#history-hotfix-101-26966"]').count(),1,'one earlier Hotfix 5 route');
    assert.equal(await home.locator('#home-101-hotfix5-link').count(),1,'Hotfix 5 remains separately available');
    assert.equal(await home.locator('[data-patch-100c-link]').count(),1);
    assert.equal(await home.locator('[data-patch-100c-hotfix-link]').count(),1);
    assert.equal(await home.locator('#hero-patch-action').getAttribute('href'),'#patch=1.0.0','indexed browse route stays separate');
    assert.equal(await home.locator('#hero-patch-action').innerText(),'Browse 1.0.0 launch changes →','the launch index is not the current patch');
    assert.equal(await home.locator('#home-change-title').innerText(),'What changed at launch?');
    assert.equal(await home.locator('#home-101-notice-title').innerText(),'What changed in 1.0.1?');
    const currentPanel=home.locator('section[aria-labelledby="home-101-notice-title"]');
    assert.match(await currentPanel.innerText(),/Dec 23 notes: Lower crossbow Mana costs; default active traps 5 → 7; some ring\/amulet rolls improve\./);
    assert.match(await currentPanel.innerText(),/Jan 1 Hotfix 10:.*Enemy Veteran and Elite troops are weaker; their displayed bonuses are still too high/);
    const earlierPanel=home.locator('section[aria-labelledby="home-101-earlier-title"]');
    const earlierGroup=earlierPanel.locator(':scope > #home-earlier-101-hotfixes'),earlierSummary=earlierGroup.locator(':scope > summary');
    assert.equal(await earlierGroup.count(),1);assert.equal(await earlierSummary.count(),1);
    assert.equal(await earlierSummary.innerText(),'Earlier 1.0.1 hotfixes');
    assert.equal(await earlierGroup.evaluate(d=>d.open),false,'earlier hotfixes default closed');
    assert.deepEqual(await earlierGroup.locator(':scope > p > a').evaluateAll(es=>es.map(e=>[e.id,e.getAttribute('href')])),
     routes.slice(1,10).map(([selector,hash])=>[selector.slice(1),hash]));
    for(const [selector] of routes.slice(1,10))assert.equal(await home.locator(selector).isVisible(),false);
    const oldData=earlierPanel.locator(':scope > p [data-patch-100c-link]');
    assert.equal(await oldData.count(),1);assert.ok(await oldData.isVisible());
    await earlierSummary.press('Tab');
    await p.waitForFunction(()=>document.activeElement?.matches('#page-overview.active section[aria-labelledby="home-101-earlier-title"] > p [data-patch-100c-link]'));
    await paint(p);assert.ok(await visible(oldData),'closed earlier hotfixes skip all nine hidden links');
    await p.keyboard.press('Shift+Tab');
    await p.waitForFunction(()=>document.activeElement?.matches('#home-earlier-101-hotfixes > summary'));
    await paint(p);assert.ok(await visible(earlierSummary),'native earlier-hotfix summary focused and visible');
    assert.ok(await earlierSummary.evaluate(s=>s.getBoundingClientRect().height>=44));
    await p.keyboard.press('Enter');assert.equal(await earlierGroup.evaluate(d=>d.open),true);
    for(const [selector] of routes.slice(1,10))assert.ok(await home.locator(selector).isVisible());
    assert.match(await earlierPanel.innerText(),/Dec 30 Hotfix 9:.*Troop nerfs, minion impale and crash fixes/);
    assert.match(await earlierPanel.innerText(),/Dec 29 Hotfix 8:.*Boss, stash-search and skill\/weapon-set fixes/);
    assert.match(await earlierPanel.innerText(),/Dec 28 Hotfix 7:.*Fixed a login crash affecting characters with a corrupted Zalatl’s Ire/);
    assert.match(await earlierPanel.innerText(),/Dec 28 Hotfix 6:.*Only the instance owner can reroll Ritual rewards in couch co-op/);
    assert.match(await earlierPanel.innerText(),/Dec 24 Hotfix 5:.*Secrets of the Ancients’ extra Restricted Room placement is temporarily disabled/);
    assert.match(await earlierPanel.innerText(),/Pale Sovereign’s Demand \(Conqueror’s Demand\) stats now work in every weapon set/);
    const rollout=home.locator('section[aria-labelledby="home-upcoming-title"]');
    assert.equal(await rollout.locator('a[href="#history-upcoming-11223"]').count(),1);
    assert.equal(await rollout.locator('#home-upcoming-title').innerText(),'Earlier 1.0 rollout plans');
    assert.equal(await rollout.locator('p').innerText(),'See GGG’s earlier rollout plans and what was later addressed in 1.0.0c.');
    assert.equal(await home.locator('#home-build-watchlist').getAttribute('href'),'#watchlist');
    assert.equal(await home.locator('#home-skill-synergy').getAttribute('href'),'#skill-synergy');
    assert.equal(await home.locator('#home-returning-player').getAttribute('href'),'#returning-player-tips');
    assert.equal(await home.locator('.home-guide-planner a').getAttribute('href'),'https://www.poe-vault.com/poe2/tools/build-planner');
    const localPlanner=home.locator('.home-entry-actions a[href="./passive-map/"]'),externalPlanner=home.locator('.home-guide-planner a');
    assert.equal(await localPlanner.count(),1);assert.equal(await externalPlanner.count(),1);
    assert.equal(await localPlanner.innerText(),'Plan passives →');
    assert.equal(await localPlanner.getAttribute('href'),'./passive-map/');
    assert.equal(await localPlanner.getAttribute('target'),null);
    assert.ok(await localPlanner.isVisible());
    assert.equal(await home.locator('.home-guide-planner strong').innerText(),'Full build planner');
    assert.equal(await home.locator('.home-guide-planner small').innerText(),'PoE Vault · external site');
    assert.equal(await externalPlanner.innerText(),'Open on PoE Vault ↗');
    assert.equal(await externalPlanner.getAttribute('target'),'_blank');
    assert.equal(await externalPlanner.getAttribute('rel'),'noopener noreferrer');
    assert.ok(await externalPlanner.isVisible());
    assert.ok(await home.evaluate(root=>Boolean(root.querySelector('.home-entry-actions a[href="./passive-map/"]').compareDocumentPosition(root.querySelector('.home-guide-planner a'))&Node.DOCUMENT_POSITION_FOLLOWING)));
    assert.equal(await home.locator('#home-latest-amendments').getAttribute('href'),'#updates=1.0.0');
    assert.ok(await home.locator('#home-latest-amendments').evaluate(el=>{
     const previous=el.hidden;el.hidden=true;
     const hidden=getComputedStyle(el).display==='none';el.hidden=previous;
     return hidden;
    }),'a hidden amendments action stays hidden after being relocated');
    assert.match(await home.locator('.home-early-launch').innerText(),/Dec 11, 2026 · Original 1.0 launch/);
    assert(await home.evaluate(root=>{
     const list=['#home-build-search','#home-play-title','#home-101-notice-title','#home-101-notice-link','.home-quick-tools','#home-build-watchlist','#home-skill-synergy','#home-returning-player','.home-guide-planner','#home-castle-event-title','#home-war-atlas-title','#home-101-earlier-title','#home-change-title','#hero-patch-action','#home-live-patch','#home-latest-amendments','#home-upcoming-title','.home-clock-strip'].map(s=>root.querySelector(s));
     return list.slice(1).every((node,i)=>list[i].compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING)
      &&document.documentElement.scrollWidth===document.documentElement.clientWidth;
    }));
    for(const [selector,hash,source,label]of routes){
     const link=home.locator(selector);
     assert.match(await link.innerText(),label);
     assert.equal(await link.getAttribute('href'),hash);
     await link.focus();
     await paint(p);
     assert(await visible(link),`trusted keyboard opener ${selector} is in view at ${width}x${height}: ${JSON.stringify(await link.evaluate(e=>({rects:[...e.getClientRects()].map(r=>[r.left,r.top,r.right,r.bottom,document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.outerHTML.slice(0,90)]),height:innerHeight,focused:document.activeElement===e,scroll:scrollY})))}`);
     await p.keyboard.press('Enter');
     const anchor=p.locator('#page-p100.active '+hash);
     await anchor.waitFor();
     await p.waitForFunction(sel=>document.activeElement?.matches(sel),hash);
     await paint(p);
     assert.equal(new URL(p.url()).hash,hash);
     assert(await visible(anchor),'exact History heading not behind sticky controls');
     if(hash==='#history-hotfix-100c-15409')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-100c-15409"] .release-eyebrow').innerText(),'LAST 1.0.0c HOTFIX');
     if(hash==='#history-hotfix-101-39171')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-39171"] .release-eyebrow').innerText(),'LATEST HOTFIX');
     if(hash==='#history-hotfix-101-36526')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-36526"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-35082')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-35082"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-33665')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-33665"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-33477')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-33477"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-26966')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-26966"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-25389')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-25389"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-25208')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-25208"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-24659')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-24659"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     if(hash==='#history-hotfix-101-24401')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-24401"] .release-eyebrow').innerText(),'PREVIOUS HOTFIX');
     await p.keyboard.press('Tab');
     const official=p.locator('#page-p100.active section[aria-labelledby="'+hash.slice(1)+'"] a[href="'+source+'"]');
     assert(await official.evaluate(node=>node===document.activeElement));
     await p.goBack({waitUntil:'commit'});
     await home.waitFor();
     await p.waitForFunction(sel=>document.activeElement?.matches(sel),selector);
     await paint(p);
     assert(await visible(link),'Back restores the same visible link');
     if(routes.slice(1,10).some(([old])=>old===selector))
      assert.equal(await earlierGroup.evaluate(d=>d.open),true,'paired Back preserves the old-hotfix disclosure');
     if(hash==='#history-hotfix-101-24401'){
      // An explicit close followed by native Forward does not erase the paired return.
      await earlierSummary.press('Enter');assert.equal(await earlierGroup.evaluate(d=>d.open),false);
      assert.equal(await link.isVisible(),false);
      await p.goForward({waitUntil:'commit'});await anchor.waitFor();
      assert.equal(new URL(p.url()).hash,hash);assert(await visible(anchor),'native Forward retains exact older target');
      await p.goBack({waitUntil:'commit'});await home.waitFor();
      await p.waitForFunction(sel=>document.activeElement?.matches(sel),selector);await paint(p);
      assert.equal(await earlierGroup.evaluate(d=>d.open),true);
      assert(await visible(link),'paired Back reopens only the exact Home earlier-hotfix group');
     }
    }
    if(width===1920&&height===900){
     // A separate pointer visit does not replay a prior keyboard return receipt.
     for(const [selector,hash] of [[routes[0][0],routes[0][1]],['#home-101-notice-link','#history-patch-101-24252']]){
      const link=home.locator(selector);
      await link.scrollIntoViewIfNeeded();await link.click();
      await p.locator('#page-p100.active '+hash).waitFor();
      assert.equal(new URL(p.url()).hash,hash);
      assert.equal(await p.evaluate(()=>history.state?.rolloutArrival??null),null);
      await p.goBack({waitUntil:'commit'});await home.waitFor();await paint(p);
      assert(await visible(link),'pointer Back leaves the prominent opener visible');
     }
     // Reproduce the actual old-Hotfix link being in the viewport but covered by
     // the sticky social ribbon. Setup positions it; one real Tab must reveal it.
     const old=home.locator('#home-live-patch [data-patch-100c-hotfix-link]');
     await home.locator('#hero-patch-action').focus();
     const covered=await old.evaluate(a=>{
      const sticky=document.querySelector('.top-chrome'),edge=sticky.getBoundingClientRect().bottom;
      window.scrollTo({top:scrollY+a.getBoundingClientRect().top-Math.max(2,edge/4),behavior:'instant'});
      const r=a.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return {top:r.top,bottom:r.bottom,edge,covered:sticky.contains(hit)&&!a.contains(hit)};
     });
     assert(covered.top>=0&&covered.bottom<=height&&covered.covered,JSON.stringify(covered));
     await p.keyboard.press('Tab');
     await p.waitForFunction(()=>document.activeElement?.matches('#home-live-patch [data-patch-100c-hotfix-link]'));
     await paint(p);assert(await visible(old),'native Tab reveals the exact previously covered Home Hotfix link');
     const clearY=await p.evaluate(()=>scrollY);
     await p.keyboard.press('Enter');
     const oldHeading=p.locator('#page-p100.active #history-hotfix-100c-15409');
     await oldHeading.waitFor();await p.waitForFunction(()=>document.activeElement===document.getElementById('history-hotfix-100c-15409'));
     await p.goBack({waitUntil:'commit'});await home.waitFor();
     await p.waitForFunction(()=>document.activeElement?.matches('#home-live-patch [data-patch-100c-hotfix-link]'));
     await paint(p);assert(await visible(old),'Back reveals the same clear Home Hotfix opener');
     assert.ok(Math.abs((await p.evaluate(()=>scrollY))-clearY)<=1,'already-clear saved Home scroll is preserved');
    }
    await p.goto(base.href+'#history-hotfix-101-39171',{waitUntil:'commit'});
    const hf10=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-39171"]');await hf10.waitFor();
    assert.equal(await hf10.locator('a').count(),1);assert.equal(await hf10.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/39171');
    assert.equal(await hf10.locator('.release-date').innerText(),'Posted Jan 1');assert.equal(await hf10.locator('time').count(),0);
    assert.deepEqual(await hf10.locator('[data-hotfix10-entry]').allTextContents(),["Enemy Veteran and Elite troop bonuses: Enemy Veteran troops now have 5% more Damage and Life; Elite troops have 10% more. The client still shows 50% and 100% respectively, and displayed Enemy Power still excludes these bonuses. GGG says this omission made equal-sized armies lose more often than expected."]);
    assert.equal(await hf10.locator('[data-hotfix10-entry]').getAttribute('data-hotfix10-entry'),'p101-hf10-enemy-veteran-elite-bonuses');
    assert.equal(await hf10.evaluate(el=>el.nextElementSibling?.id),'history-earlier-101-hotfixes');
    await p.goto(base.href+'#history-hotfix-101-36526',{waitUntil:'commit'});
    const hf9=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-36526"]');await hf9.waitFor();
    assert.equal(await hf9.locator('a').count(),1);
    assert.equal(await hf9.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/36526');
    assert.deepEqual(await hf9.locator('[data-hotfix9-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix9Entry)),["p101-hf9-execratus-poleaxe-revive","p101-hf9-bloodbound-archer-siphoning-shot","p101-hf9-minion-impale-extraction","p101-hf9-instance-crash"]);
    assert.deepEqual(await hf9.locator('[data-hotfix9-entry]').allTextContents(),["Execratus Poleaxe troop revive: The Execratus Poleaxe troop now has an 80% chance to revive if slain in battle (was 100%). GGG announced more changes to this troop and Conquerors balance in an upcoming patch.","Bloodbound Archer Siphoning Shot: A single Bloodbound Archer can no longer apply Siphoning Shot to all aligned enemy units in a battle.","Minion impale extraction: Fixed a bug where the owner could fail to extract impales applied by minions if those minions died.","Hotfix 9 instance crash: GGG fixed one instance crash."]);
    assert.equal(await hf9.locator('.release-date').innerText(),'Posted Dec 30');
    assert.equal(await hf9.locator('time').count(),0,'no inferred exact post or deployment time');
    assert.deepEqual(await hf9.evaluate(el=>{
     const group=el.parentElement;
     return [group?.tagName,group?.id,[...group.querySelectorAll(':scope > section')].map(section=>section.getAttribute('aria-labelledby')),group.nextElementSibling?.getAttribute('aria-labelledby')];
    }),['DETAILS','history-earlier-101-hotfixes',['history-hotfix-101-36526','history-hotfix-101-35082','history-hotfix-101-33665','history-hotfix-101-33477','history-hotfix-101-26966','history-hotfix-101-25389','history-hotfix-101-25208','history-hotfix-101-24659','history-hotfix-101-24401'],'history-patch-101-24252']);
    await p.goto(base.href+'#history-hotfix-101-35082',{waitUntil:'commit'});
    const hf8=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-35082"]');await hf8.waitFor();
    assert.equal(await hf8.locator('a').count(),1);
    assert.equal(await hf8.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/35082');
    assert.deepEqual(await hf8.locator('[data-hotfix8-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix8Entry)),["p101-hf8-sevira-first-kill-level","p101-hf8-oriana-eldra-fight-damage","p101-hf8-augment-stash-search","p101-hf8-dreamers-wrath-controller-set","p101-hf8-controller-gemcutting-popups","p101-hf8-disabled-skills-weapon-sets"]);
    assert.deepEqual(await hf8.locator('[data-hotfix8-entry]').allTextContents(),["Sevira, Sovereign of Silas level: Sevira’s level now correctly increases by 1 after your first kill.", "Oriana and Eldra fight damage: GGG adjusted the damage in the Oriana, the Fractured and Eldra, Warlord of Rathmire fights.", "Augment Stash Tab search: The stash search bar works on items in the Augment Stash Tab again.", "Dreamer's Wrath controller weapon set: On a controller, you can now assign Dreamer’s Wrath to a specific weapon set.", "Controller gemcutting skill gem popups: Skill gem popups in the gemcutting interface no longer appear partially offscreen when playing with a controller.", "Disabled skills in all weapon sets: GGG fixed an issue where disabling certain skills in all weapon sets left no option in the Skills panel to re-enable them, permanently losing access."]);
    assert.equal(await hf8.locator('.release-date').innerText(),'Posted Dec 29');
    assert.equal(await hf8.locator('time').count(),0,'no inferred exact post or deployment time');
    assert.equal(await hf8.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-33665');
    await p.goto(base.href+'#history-hotfix-101-33665',{waitUntil:'commit'});
    const hf7=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-33665"]');await hf7.waitFor();
    assert.equal(await hf7.locator('a').count(),1);
    assert.equal(await hf7.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/33665');
    assert.deepEqual(await hf7.locator('[data-hotfix7-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix7Entry)),['p101-hf7-zalatl-s-ire-login-crash']);
    assert.equal(await hf7.locator('.release-date').innerText(),'Posted Dec 28');
    assert.equal(await hf7.locator('time').count(),0,'no inferred exact post or deployment time');
    assert.match(await hf7.innerText(),/Fixed a login crash affecting characters with a corrupted Zalatl’s Ire/);
    assert.equal(await hf7.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-33477');
    await p.goto(base.href+'#history-hotfix-101-33477',{waitUntil:'commit'});
    const hf6=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-33477"]');await hf6.waitFor();
    assert.equal(await hf6.locator('a').count(),1);
    assert.equal(await hf6.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/33477');
    assert.deepEqual(await hf6.locator('[data-hotfix6-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix6Entry)),['p101-hf6-ritual-couch-coop-reroll']);
    assert.equal(await hf6.locator('.release-date').innerText(),'Posted Dec 28');
    assert.equal(await hf6.locator('time').count(),0,'no inferred exact post or deployment time');
    assert.match(await hf6.innerText(),/Fixed a bug that let the player who doesn’t own the instance reroll Ritual rewards in couch co-op/);
    assert.equal(await hf6.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-26966');
    await p.goto(base.href+'#history-hotfix-101-26966',{waitUntil:'commit'});
    const hf5=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-26966"]');await hf5.waitFor();
    assert.equal(await hf5.locator('a').count(),1);
    assert.equal(await hf5.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/26966');
    assert.deepEqual(await hf5.locator('[data-hotfix5-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix5Entry)),['p101-hf5-secrets-of-the-ancients-restricted-room']);
    assert.match(await hf5.innerText(),/new extra Restricted Room placement from Terraforming Research Rooms gained by defeating the Architect is temporarily disabled/);
    assert.match(await hf5.innerText(),/GGG says it will return later/);
    assert.doesNotMatch(await hf5.innerText(),/Notable is disabled|Notable temporarily disabled/i);
    assert.equal(await hf5.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-25389');
    await p.goto(base.href+'#history-hotfix-101-25389',{waitUntil:'commit'});
    const hf4=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-25389"]');await hf4.waitFor();
    assert.equal(await hf4.locator('a').count(),1);
    assert.equal(await hf4.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/25389');
    assert.deepEqual(await hf4.locator('[data-hotfix4-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix4Entry)),['p101-hf4-commander-waystone-removal','p101-hf4-client-crashes']);
    assert.match(await hf4.innerText(),/Commander cannot run a map.*remove the Waystone/s);
    assert.match(await hf4.innerText(),/two client crashes/);
    assert.equal(await hf4.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-25208');
    await p.goto(base.href+'#history-hotfix-101-25208',{waitUntil:'commit'});
    const hf3=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-25208"]');await hf3.waitFor();
    assert.equal(await hf3.locator('a').count(),1);
    assert.equal(await hf3.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
    assert.deepEqual(await hf3.locator('[data-hotfix3-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix3Entry)),["p101-hf3-copied-chaining-projectiles", "p101-hf3-shadow-illusion-tooltip", "p101-hf3-infusion-counter", "p101-hf3-marksman-snipe", "p101-hf3-enemy-impales", "p101-hf3-mastered-domain-tablets", "p101-hf3-squire-weapons", "p101-hf3-commander-full-queue", "p101-hf3-runeforging-duplicate-skill", "p101-hf3-instance-crash", "p101-hf3-castle-attacks", "p101-hf3-pale-sovereign-affinities", "p101-hf3-immortal-primates"]);
    assert.equal(await hf3.locator('[data-hotfix3-entry="p101-hf3-marksman-snipe"]').textContent(),"Maraketh Marksman Snipe: GGG fixed Snipe’s tornado shotgunning (overlapping hits on the same enemy).");
    assert.match(await hf3.innerText(),/Restart your game client/);
    assert.match(await hf3.innerText(),/weapon mod affinities/);
    assert.match(await hf3.innerText(),/Lythara, Morwyn, the Queen in the Mists and Vasya/);
    assert.equal(await hf3.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-24659');
    await p.goto(base.href+'#history-hotfix-101-24659',{waitUntil:'commit'});
    const hf2=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-24659"]');await hf2.waitFor();
    assert.match(await hf2.innerText(),/fixed one client crash and one instance crash/);
    assert.equal(await hf2.locator('time').getAttribute('datetime'),'2026-12-23T23:13:36Z');
    assert.equal(await hf2.locator('a').count(),1);
    assert.equal(await hf2.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/24659');
    assert.equal(await hf2.evaluate(el=>el.nextElementSibling?.getAttribute('aria-labelledby')),'history-hotfix-101-24401');
    assert.equal(await p.locator('#page-p100.active .release-eyebrow').filter({hasText:'LATEST HOTFIX'}).count(),1);
    await p.goto(base.href+'#history-hotfix-101-24401',{waitUntil:'commit'});
    const hf=p.locator('#page-p100.active section[aria-labelledby="history-hotfix-101-24401"]');await hf.waitFor();
    assert.match(await hf.innerText(),/Pale Sovereign’s stats were not applying in all weapon sets/);
    assert.equal(await hf.locator('time').getAttribute('datetime'),'2026-12-23T21:54:46Z');
    assert.equal(await hf.locator('a[href="#item=unique%3Aconqueror-s-demand%3Aregular"]').count(),1);
    await p.goto(base.href+'#history-patch-101-24252',{waitUntil:'commit'});
    const release=p.locator('#page-p100.active section[aria-labelledby="history-patch-101-24252"]');
    await release.waitFor();
    const headings=['history-101-skill-changes','history-101-supports','history-101-combat','history-101-skill-fixes','history-101-passives','history-101-ascendancies','history-101-uniques','history-101-items'];
    for(const id of headings){
     const disclosure=release.locator('#'+id);
     assert.equal(await disclosure.count(),1,id);
     await disclosure.locator(':scope > summary').press('Enter');
     assert.equal(await disclosure.evaluate(n=>n.open),true,id);
     const layout=await p.evaluate(id=>{
      const root=document.documentElement,ok=root.scrollWidth<=innerWidth;
      if(ok)return {ok};
      const measure=el=>{if(!el)return null;const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {
       tag:el.tagName,id:el.id||null,classes:String(el.className).slice(0,180),rect:[r.left,r.top,r.right,r.bottom,r.width,r.height],
       client:[el.clientWidth,el.clientHeight],scroll:[el.scrollWidth,el.scrollHeight],font:c.fontSize,family:c.fontFamily,
       whiteSpace:c.whiteSpace,wrap:c.flexWrap,overflowWrap:c.overflowWrap,minInlineSize:c.minInlineSize,position:c.position};};
      const view=document.querySelector('#page-p100.active'),disclosure=view?.querySelector('#'+id),
       card=view?.querySelector('.cheat-card.c-rework'),heading=card?.querySelector(':scope > h3'),
       badge=heading?.querySelector(':scope > .badge.b-REWORK');
      const offenders=[];
      // The current open disclosure and the changed highlight are reported
      // explicitly; the wider scan is failure-only and bounded.
      for(const el of [...(view?.querySelectorAll('*')||[])].slice(0,3000)){
       if(offenders.length>=20)break;
       const r=el.getBoundingClientRect();if(r.width&&r.height&&(r.left< -1||r.right>innerWidth||el.scrollWidth>el.clientWidth+1))offenders.push(measure(el));
      }
      return {ok,id,hash:location.hash,root:[root.clientWidth,root.scrollWidth],viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],
       active:measure(document.activeElement),disclosure:measure(disclosure),body:measure(disclosure?.querySelector(':scope > .roll-body')),
       card:measure(card),heading:measure(heading),badge:measure(badge),offenders};
     },id);
     if(!layout.ok)console.error('HISTORY_DISCLOSURE_REFLOW',JSON.stringify(layout));
     assert.ok(layout.ok,id+' page width');
    }
    assert.match(await release.locator('#history-101-skill-changes #p101-sk-rapid-shot').innerText(),/approximately 50%/);
    const manaSection=release.locator('#history-101-skill-changes');
    const manaHeading=manaSection.locator('#history-101-crossbow-mana-title');
    const manaComparison=manaSection.locator('ul[aria-labelledby="history-101-crossbow-mana-title"]');
    assert.equal(await manaHeading.count(),1);assert.equal(await manaHeading.innerText(),'Crossbow Mana cost comparison');
    assert.equal(await manaHeading.isVisible(),true);assert.equal(await manaComparison.count(),1);
    const manaExpected=[["p101-sk-fragmentation-rounds","Fragmentation Rounds: Mana cost reduced by approximately 10%."],["p101-sk-ice-shards","Ice Shards: Mana cost reduced by approximately 33%."],["p101-sk-rapid-shot","Rapid Shot: Mana cost reduced by approximately 50%."],["p101-sk-galvanic-rounds","Galvanic Rounds: Mana cost reduced by approximately 62%."],["p101-sk-armour-piercing-rounds","Armour Piercing Rounds: Mana cost reduced by approximately 59%."],["p101-sk-shockburst-shards","Shockburst Shards: Mana cost reduced by approximately 20%."]];
    assert.deepEqual(await manaComparison.locator(':scope > li').evaluateAll(rows=>rows.map(n=>[n.id,n.innerText.trim()])),manaExpected);
    for(const [id] of manaExpected){
     assert.equal(await release.locator('#'+id).count(),1);
     assert.equal(await manaComparison.locator('#'+id).isVisible(),true);
    }
    assert.equal(await manaComparison.locator('a,button,input,select,[tabindex]').count(),0);
    const otherSkills=manaSection.locator(':scope > .roll-body > ul').nth(1);
    assert.equal(await manaSection.locator(':scope > .roll-body > ul').count(),2);
    assert.equal(await otherSkills.locator(':scope > li').first().getAttribute('id'),'p101-sk-cyclone');
    const manaSource=release.locator(':scope > p > a[href="https://pathofexile2.com/community/post/24252"]');
    assert.equal(await manaSource.count(),1);assert.equal(await manaSource.getAttribute('target'),'_blank');
    assert.equal(await manaSource.getAttribute('rel'),'noopener noreferrer');
    for(const [id,copy] of [
     ['p101-sk-contingency-plan','Contingency Plan: Additional traps thrown +1 → +2.'],
     ['p101-sk-freezing-trap','Freezing Trap: Creates an additional Ice Fragment per additional Impale extracted by the hit.']
    ]){
     const row=release.locator('#history-101-skill-changes #'+id);
     assert.equal(await row.innerText(),copy,id);
     assert.equal(await row.locator(':scope > span').count(),0,id+' no redundant paraphrase');
    }
    assert.match(await release.locator('#history-101-supports').innerText(),/Toxic Residue and Scattered Fragments/);
    assert.match(await release.locator('#history-101-combat').innerText(),/Default active limit 5 → 7/);
    const feral=release.locator('#p101-fix-feral-shapeshift');
    assert.equal(await feral.count(),1);
    assert.match(await feral.innerText(),/Feral weapon damage now counts with a non-martial offhand/);
    assert.match(await feral.innerText(),/GGG removed the separate fix for losing Shapeshift form from the notes; that fix isn’t confirmed/);
    assert.doesNotMatch(await feral.innerText(),/Shapeshift form no longer lost/);
    assert.match(await release.locator('#history-101-ascendancies').innerText(),/re-allocate at least one Ascendancy point/);
    assert.match(await release.locator('#history-101-uniques').innerText(),/tooltip may incorrectly show a one-second cooldown/);
    const coin=release.locator('#history-101-uniques details').filter({hasText:'Prospero’s Coin: 69 changed options and existing copies'});
    await coin.locator(':scope > summary').press('Enter');
    assert.equal(await coin.locator('table tbody tr').count(),69);
    assert.match(await coin.locator('tr').filter({hasText:/Chayula['’]s Gift/}).innerText(),/5–10%/);
    assert.match(await coin.locator('tr').filter({hasText:'Hulking Form'}).innerText(),/Automatically updates existing coins/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'coin table does not expand viewport');
    assert.match(await release.locator('#history-101-items').innerText(),/187 → 340 Evasion/);
    const gearSection=release.locator('#history-101-items');
    assert.equal(await gearSection.evaluate(n=>n.open),true);
    const ringRolls=gearSection.locator(':scope > .roll-body > h5 + p').first();
    const example="These are rolled modifiers, not the built-in effects of ring bases. GGG says a Divine Orb can update existing items to the new 1.0.1 ranges. For an eligible old ring, a Searing roll at 10% increased Fire Damage could become 12–14%. A Cauterising roll at 28% could become 24–28%, so you might lose damage. Check your other numerical rolls too, because a Divine Orb rerolls them.";
    await ringRolls.scrollIntoViewIfNeeded();
    await p.waitForFunction(copy=>{
     const n=document.querySelector('#page-p100.active #history-101-items[open] > .roll-body > h5 + p'),r=n?.getBoundingClientRect();
     return n?.innerText===copy&&r?.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;
    },example);
    assert.equal(await ringRolls.innerText(),example);
    const ringRanges=gearSection.locator(':scope > .roll-body > ul').first();
    assert.deepEqual(await ringRanges.locator(':scope > li').evaluateAll(rows=>rows.map(n=>n.innerText.trim())),[
     'Fire damage: Searing 8–12% → 12–14%; Sizzling 13–17% → 15–18%; Blistering 18–22% → 19–23%; Cauterising 23–28% → 24–28%.',
     'Cold damage: Bitter 8–12% → 12–14%; Biting 13–17% → 15–18%; Alpine 18–22% → 19–23%; Snowy 23–28% → 24–28%.',
     'Lightning damage: Charged 8–12% → 12–14%; Hissing 13–17% → 15–18%; Bolting 18–22% → 19–23%; Coursing 23–28% → 24–28%.',
     'Chaos damage: Impure 8–12% → 12–14%; Tainted 13–17% → 15–18%; Clouded 18–22% → 19–23%; Darkened 23–28% → 24–28%.'
    ]);
    const amuletRanges=gearSection.locator(':scope > .roll-body > ul').nth(1);
    assert.deepEqual(await amuletRanges.locator(':scope > li').evaluateAll(rows=>rows.map(n=>n.innerText.trim())),[
     "Apprentice's: 9–14% → 14–18%.","Adept's: 15–20% → 19–23%.","Scholar's: 21–26% → 24–28%.",
     "Professor's: 27–32% → 29–34%.","Occultist's: 33–38% → 35–41%.","Incanter's: 39–45% → 42–48%."
    ]);
    assert.equal(await gearSection.locator('input,select,button').count(),0,'worked example adds no controls');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'worked roll example does not expand viewport');
    assert.equal(await p.locator('#history-patch-100c-12865').count(),1);
    console.log(engine,width,height,'first-screen patch + exact History + disclosures + trusted Back passed');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
