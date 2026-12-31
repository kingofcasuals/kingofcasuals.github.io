const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const expected = [
 ['1.0.0 Hotfix 3 ↗','https://pathofexile2.com/community/post/2591','2026-12-12T04:40:00Z','Dec 11, 10:40 p.m. Central',7,8],
 ['1.0.0 Hotfix 2 ↗','https://pathofexile2.com/community/post/2301','2026-12-12T00:40:00Z','Dec 11, 6:40 p.m. Central',6,2],
 ['1.0.0 Hotfix ↗','https://pathofexile2.com/community/post/1956','2026-12-11T21:10:00Z','Dec 11, 3:10 p.m. Central',4,2]
];
const overflow = p => p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
async function sources(section) {
 const rows = section.locator(':scope > div, :scope > ol > li');
 assert.equal(await rows.count(), expected.length+6);
 const ninth=rows.first();
 assert.equal(await ninth.getByRole('link',{name:'1.0.0 Hotfix 9 ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/7232');
 assert.match(await ninth.innerText(),/Returning projectiles copied by Blazing Vortex or Tornado Shot’s tornadoes dealt no damage/);
 assert.match(await ninth.innerText(),/Fragmentation Rounds\s+no longer triggers extra explosions when it consumes Freeze/);
 assert.match(await ninth.innerText(),/two area crashes/);
 assert.equal(await ninth.locator('time').count(),0,'A deployment time is not inferred');
 const newestHotfix=rows.nth(1);
 const source=newestHotfix.getByRole('link',{name:'1.0.0 Hotfix 8 ↗',exact:true});
 assert.ok(await source.isVisible());
 assert.equal(await source.getAttribute('href'),'https://pathofexile2.com/community/post/6360');
 assert.equal(await newestHotfix.locator('time').count(),0,'No deployment or publication clock is implied without an official timestamp');
 const latest=(await newestHotfix.innerText()).replace(/\s+/g,' ');
 assert.match(latest,/Fixed an area crash when equipping Pale Sovereign’s Demand, a Unique Diamond/);
 assert.match(latest,/(?:, and|Fixed) one other area crash\./);
 assert.doesNotMatch(latest,/Prospero|Lightning Slam|client crash|restart|deployed|[0-9]+%/i,'Hotfix 8 is two instance crash fixes only');
 const home=(await section.getAttribute('data-home-hotfix-rows'))!==null;
 assert.equal(await newestHotfix.getAttribute('id'),home?'home-hotfix-8':'history-hotfix-8');
 if(!home)assert.deepEqual((await newestHotfix.locator('ul > li').allTextContents()).map(x=>x.trim()),[
  'Fixed an area crash when equipping Pale Sovereign’s Demand, a Unique Diamond.',
  'Fixed one other area crash.'
 ]);
 const current=rows.nth(2);
 assert.equal(await current.getByRole('link',{name:'1.0.0 Hotfix 7 ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/4505');
 for(const pattern of [/Gemling Mage’s Lightning Slam deals 75% less damage/,/some higher-tier modifiers on Prospero’s Coins.*appear/i,/one crash on players’ devices/i,/two area crashes/i]) assert.match(await current.innerText(),pattern);
 const newest=rows.nth(3);
 assert.equal(await newest.getByRole('link',{name:'1.0.0 Hotfix 6 ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/4349');
 assert.equal(await newest.locator('time').getAttribute('datetime'),'2026-12-13T01:10:00.000Z');
 assert.equal(await newest.locator('time').innerText(),'Dec 12, 7:10 p.m. Central');
 assert.match(await newest.innerText(),/Launch log:\s*Dec 12, 7:10 p\.m\. Central/);
 const hotfix6=await newest.innerText();
 for(const pattern of [/Ailith.*Breach Hive walls/,/Vandros.*Atlas/i,/Epic Games (Store|login)/i,/three area crashes/,/Restart the game to get these fixes/])assert.match(hotfix6,pattern);
 const day2=rows.nth(4);
 const day2Link=day2.getByRole('link',{name:'1.0.0 Hotfix 5 ↗',exact:true});
 assert.equal(await day2Link.getAttribute('href'),'https://pathofexile2.com/community/post/2941');
 assert.equal(await day2.locator('time').getAttribute('datetime'),'2026-12-12T20:07:59.107Z');
 assert.equal(await day2.locator('time').innerText(),'Dec 12, 2:07 p.m. Central');
 assert.match(await day2.innerText(),/dodge.roll.*Lumerius.*Act 6 boss/i);
 assert.doesNotMatch(await day2.innerText(),/Hotfix 4|1\.0\.0\.\d/);
 const update=rows.nth(5);
 const announcement=update.getByRole('link',{name:'1.0.0 Hotfix 4 ↗',exact:true});
 assert.equal(await announcement.getAttribute('href'),'https://pathofexile2.com/community/post/2895');
 assert.equal(await update.locator('time').getAttribute('datetime'),'2026-12-12T08:03:10.253Z');
 assert.equal(await update.locator('time').innerText(),'Dec 12, 2:03 a.m. Central');
 assert.doesNotMatch(await update.innerText(),/Hotfix 5|1\.0\.0\.\d/);
 for (const [index,[label,href,datetime,date,crashes,clients]] of expected.entries()) {
  const row = rows.nth(index+6);
  const link = row.getByRole('link',{name:label,exact:true});
  assert.ok(await link.isVisible(), label);
  assert.equal(await link.getAttribute('href'), href);
  assert.equal(await row.locator('time').getAttribute('datetime'), datetime);
  assert.equal(await row.locator('time').innerText(), date);
  assert.match(await row.innerText(), new RegExp('[Ff]ixed '+crashes+' area crashes and '+clients+' crashes on players’ devices'));
 }
}
(async () => {
 const b = await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of [320,390,430,1440,1920]) {
   const context = await b.newContext({viewport:{width,height:width===1920?1080:850},reducedMotion:'reduce'});
   await context.route('**/*', r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p = await context.newPage();
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const home=p.locator('#page-overview.active');
   const measure=async()=>home.evaluate(async root=>{
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height,hit:e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};};
    const priority=root.querySelector('.home-entry-grid'),tools=root.querySelector('.home-quick-tools'),old=root.querySelector('.home-early-launch'),older=root.querySelector('[aria-labelledby="home-101-earlier-title"]'),upcoming=root.querySelector('[aria-labelledby="home-upcoming-title"]'),event=root.querySelector('.home-event-art-grid');
    const groups=[priority,tools,event,older,old,upcoming,root.querySelector('.home-clock-strip')];
    const targets=['#home-101-notice-link','#home-build-watchlist','#home-skill-synergy','#home-returning-player','.home-guide-planner .btn'].map(s=>box(root.querySelector(s)));
    const rects=groups.map(box),currentEventHeadings=['#home-castle-event-title','#home-war-atlas-title'].map(s=>box(root.querySelector(s)));
    return {currentEventHeadings,ordered:groups.slice(1).every((n,i)=>groups[i].compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING),rects,targets,viewport:[innerWidth,innerHeight],scroll:scrollY,overflow:document.documentElement.scrollWidth>innerWidth+1};
   });
   await home.locator('#home-101-notice-link').waitFor();
   const checkLayout=async()=>{
    const m=await measure();
    assert.ok(m.ordered&&!m.overflow&&m.rects.every(r=>r.w>0&&r.h>0&&r.left>=-1&&r.right<=m.viewport[0]+1)&&m.rects.slice(1).every((r,i)=>r.top>=m.rects[i].bottom-1),JSON.stringify(m));
    assert.ok(m.targets.every(r=>r.w>=44&&r.h>=44&&r.left>=-1&&r.right<=m.viewport[0]+1),JSON.stringify(m));
    return m;
   };
   if(width===320||width===390){
    const before=await p.evaluate(()=>document.documentElement.style.fontSize);
    for(const scale of [100,200]){
     await p.evaluate(scale=>{document.documentElement.style.fontSize=scale+'%'},scale);
     await checkLayout();
    }
    await p.evaluate(before=>{document.documentElement.style.fontSize=before},before);
   }
   if(width===1440){
    await p.setViewportSize({width:1363,height:936});
    const m=await checkLayout();
    assert.equal(m.scroll,0,JSON.stringify(m));
    assert.ok(m.targets.every(r=>r.top>=0&&r.bottom<=936&&r.hit),JSON.stringify(m));
    assert.ok(m.currentEventHeadings.every(r=>r.top>=0&&r.bottom<=936&&r.hit)&&m.rects[2].top<m.rects[4].top,JSON.stringify(m));
    await p.setViewportSize({width,height:850});
   }
   const banner = p.locator('#page-overview.active #home-launch-stability');
   await banner.waitFor();
   const earlier=banner.locator('[data-home-earlier-hotfixes]');
   const summary=earlier.getByText('Earlier launch hotfixes',{exact:true});
   const list=earlier.locator('[data-home-hotfix-rows]');
   assert.equal(await earlier.getAttribute('open'),null);
   assert.equal(await list.isVisible(),false);
   assert.ok(await p.locator('#home-live-patch').isVisible());
   assert.ok(await banner.getByRole('link',{name:/Hotfix details in 1\.x patch history/}).isVisible());
   await summary.locator('xpath=..').press('Enter');
   assert.notEqual(await earlier.getAttribute('open'),null);
   assert.ok(await list.isVisible());
   const copy = (await banner.innerText()).replace(/\s+/g,' ');
   assert.match(copy,/^Earlier launch hotfixes/);
   assert.match(copy,/stray Conquerors New Recruit notifications in Standard and Early Access/);
   assert.match(copy,/unusable third Weapon Set appearing when locking weapons/);
   assert.match(copy,/Earthquake Aftershocks deal damage again.*turn off Ravenous Swarm/);
   assert.doesNotMatch(copy,/Orb of Storms?|1\.0\.0\.2/);
   await sources(list);
   assert.equal(await banner.getByRole('link',{name:/Official launch updates/}).getAttribute('href'),'https://pathofexile2.com/news/1758');
   assert.ok(await overflow(p));
   const historyLink = banner.getByRole('link',{name:/Hotfix details in 1\.x patch history/});
   assert.equal(await historyLink.getAttribute('href'),'#page=p100');
   await historyLink.press('Enter');
   const view = p.locator('#page-p100.active');
   const hotfixes = view.getByRole('region',{name:'1.0.0 hotfixes',exact:true});
   await hotfixes.waitFor();
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.equal(await hotfixes.getAttribute('id'),'launch-hotfixes');
   await sources(hotfixes);
   const h9=hotfixes.locator('#history-hotfix-9');
   assert.equal(await h9.locator('ul > li').count(),3);
   assert.match(await h9.innerText(),/later restart patch/);
   assert.equal(await h9.getByRole('link',{name:'Fragmentation Rounds',exact:true}).getAttribute('href'),'#p100-sk-6-fragmentation-rounds');
   assert.equal(await hotfixes.locator('#history-hotfix-7 ul > li').count(),4);
   assert.equal(await hotfixes.locator('#history-hotfix-6 ul > li').count(),4);
   const notices=view.getByRole('region',{name:'Other launch updates',exact:true});
   const xbox=notices.locator('#history-dec12-xbox-portal-fix');
   assert.match(await xbox.innerText(),/Restart the game on Xbox.*unnumbered launch fix/);
   assert.equal(await xbox.getByRole('link',{name:'Xbox portal fix ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1758#:~:text=equipped%20MTX%20portals');
   assert.equal(await xbox.locator('time').getAttribute('datetime'),'2026-12-12T21:18:40.121Z');
   const darkness=notices.locator('#launch-darkness-display');
   assert.match(await darkness.innerText(),/Reported at launch:.*maximum Darkness may display too low.*actual maximum/);
   assert.equal(await darkness.locator('time').getAttribute('datetime'),'2026-12-12T22:20:48.887Z');
   assert.equal(await darkness.getByRole('link',{name:'Official launch log ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1758#:~:text=increases%20to%20maximum%20Darkness');
   assert.equal(await hotfixes.locator('#history-dec12-xbox-portal-fix,#launch-darkness-display').count(),0);

   const release=hotfixes.locator('#history-dec12-launch-fix');
   const fixes=await release.locator('ul > li').allTextContents();
   assert.equal(fixes.length,7);
   for(const [i,x] of [/Lumerius’s phase 2/,/Shroud temporarily cannot kill enemies with Hits or inflict damaging ailments/,/unallocate Manifold Master/,/Hulking Form no longer increases campaign character bonuses/,/War Spoils empty in Kinfolk Bestiary/,/Spectral Fire from Fairgraves’ Curse can no longer Ignite/,/one crash on players’ devices/].entries())assert.match(fixes[i],x);
   const day2Fixes=await hotfixes.locator('#history-dec12-day2-launch-fix ul > li').allTextContents();
   assert.equal(day2Fixes.length,2);
   assert.match(day2Fixes[1],/temporarily recovered 1 Life for every 0\.2 Life Recovery per second from Regeneration, every 4 seconds/);
   const third = await hotfixes.locator('ol > li').nth(6).innerText();
   assert.match(third,/Earthquake Aftershocks deal damage again.*Ravenous Swarm.*move away/);
   assert.match(third,/Party members.*during preparation.*Commander spoils.*Atlas auto-navigation.*Ogham Prison.*range/);
   assert.doesNotMatch(third,/Orb of Storms?|1\.0\.0\.2/);
   const changed = hotfixes.locator('ol > li').nth(7);
   const second = await changed.innerText();
   assert.match(second,/stray Conquerors New Recruit notifications in Standard and Early Access/);
   assert.match(second,/unusable third Weapon Set.*display bug, not the extra Weapon Set granted by Master at Arms’ Manifold Master/);
   assert.equal(await hotfixes.locator('[data-eid],[data-amendment-entry]').count(),0);
   assert.ok(await overflow(p));
   await p.goBack({waitUntil:'commit'});
   await banner.waitFor();
   const amendmentLink = p.locator('#home-latest-amendments');
   assert.equal(await amendmentLink.getAttribute('href'),'#updates=1.0.0');
   await amendmentLink.press('Enter');
   const amendments = view.locator('#patch-note-revisions details[id="note-revisions-1.0.0"][open]');
   await amendments.waitFor();
   assert.equal(new URL(p.url()).hash,'#updates=1.0.0');
   assert.ok(await amendments.locator('[data-amendment-entry]').count()>0);
   assert.equal(await amendments.getByRole('link',{name:/1\.0\.0 Hotfix/}).count(),0);
   assert.equal(await amendments.locator('#launch-hotfixes').count(),0);
   assert.equal(await view.locator('#home-launch-stability').count(),0);
   const cold = await context.newPage();
   await cold.goto(base+'#page=p100',{waitUntil:'domcontentloaded'});
   await cold.locator('#page-p100.active #launch-hotfixes').waitFor();
   await sources(cold.locator('#launch-hotfixes'));
   for(const [id,action] of [
    ['p100-sk-sys3-earthquake',/Aftershocks.*try Earthquake again/],
    ['p100-rev1210-ravenous-swarm',/too far from a swarm could turn the skill off/],
    ['p100-lg-1',/leave a Conqueror mission during preparation.*Commander spoils.*Atlas auto-navigation/]
   ]){
    await cold.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const fix=cold.locator('.page-view.active .entry-row.open[data-eid="'+id+'"] [data-hotfix-3]');
    await fix.waitFor();
    assert.match(await fix.innerText(),action);
    assert.equal(await fix.getByRole('link',{name:expected[0][0]}).getAttribute('href'),expected[0][1]);
    assert.ok(await overflow(cold));
   }
   for(const [id,phrase] of [
    ['p100-sk-new-shroud',/Shroud temporarily cannot kill enemies with Hits or inflict damaging ailments/],
    ['p100-rev1210-fairgraves-curse',/Spectral Fire from this bow can no longer Ignite/]
   ]){
    await cold.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const fix=cold.locator('.page-view.active .entry-row.open[data-eid="'+id+'"] .launch-fix:has(a[href="https://pathofexile2.com/community/post/2895"])');
    await fix.waitFor();
    assert.match(await fix.innerText(),phrase);
    assert.equal(await fix.getByRole('link',{name:'1.0.0 Hotfix 4 ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/2895');
   }
   await cold.goto(base+'#p100-gear-unique-igniferis',{waitUntil:'domcontentloaded'});
   const igniferis=cold.locator('.page-view.active .entry-row.open[data-eid="p100-gear-unique-igniferis"] .launch-fix');
   await igniferis.waitFor();
   assert.match(await igniferis.innerText(),/Every 4 seconds, recover 1 Life for every 0\.2 Life Recovery/);
   const guidance=igniferis.locator('xpath=..').locator('.plain-take');
   assert.match(await guidance.innerText(),/The restored recovery rate applies to your copy\./);
   assert.equal(await igniferis.evaluate(note=>Boolean(note.compareDocumentPosition(note.parentElement.querySelector('.plain-take'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
   assert.equal(await igniferis.getByRole('link',{name:/1\.0\.0 Hotfix 5/}).getAttribute('href'),'https://pathofexile2.com/community/post/2941#:~:text=Igniferis%20now%20once%20again');
   await cold.goto(base+'#p100-sk-6-fragmentation-rounds',{waitUntil:'domcontentloaded'});
   const frag=cold.locator('.page-view.active .entry-row.open[data-eid="p100-sk-6-fragmentation-rounds"]');
   const fragFix=frag.locator('[data-hotfix-9]');
   await fragFix.waitFor();
   assert.match(await fragFix.innerText(),/Fixed extra explosions when Fragmentation Rounds consumes Freeze/);
   assert.equal(await fragFix.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/7232');
   assert.doesNotMatch(await fragFix.innerText(),/mana|damage multiplier/i);
   await cold.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const search=cold.locator('#search-global');await search.waitFor();
   await cold.locator('#source-global').selectOption('ALL_NUMBERS');
   await search.fill('Tornado Shot');
   const shot=cold.locator('article[data-eid="sg-daa0f95c4f696aea"],.entry-row[data-eid="sg-daa0f95c4f696aea"]').first();
   await shot.locator('.toggle-label').press('Enter');
   const shotFix=shot.locator('[data-hotfix-9]');
   await shotFix.waitFor();
   assert.match(await shotFix.innerText(),/Returning projectiles copied by Tornado Shot’s tornadoes dealt no damage in this hotfix/);
   assert.equal(await shotFix.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/7232');
   assert.equal(await shot.locator('[data-client-build="27351993"]').count(),1);
   await cold.goto(base+'#p100-checked-orb-of-storms',{waitUntil:'domcontentloaded'});
   const orb = cold.locator('.page-view.active .entry-row.open[data-eid="p100-checked-orb-of-storms"]');
   await orb.waitFor();
   assert.equal(await orb.locator('.launch-fix').count(),0);
   assert.equal(await p.locator('#tip-refer-a-friend').count(),0,'referral information is not in patch history');
   await cold.goto(base+'#page=tips',{waitUntil:'domcontentloaded'});
   const tips=cold.locator('#page-tips.active');
   const start=tips.locator('summary').filter({hasText:'New player? First session'});
   await start.press('Enter');
   assert.equal(await tips.locator('#tip-refer-a-friend').count(),0,'referral promotions are separate from Tips');
   await start.press('Space');assert.equal(await start.locator('xpath=..').getAttribute('open'),null);
   const returning=tips.locator('#tips-returning-player > summary');
   assert.equal(await returning.locator('xpath=..').getAttribute('open'),null);
   await returning.press('Enter');
   const refund=tips.locator('.starter-card').filter({has:cold.getByRole('heading',{name:'Check your free passive refund first',exact:true})});
   assert.equal(await refund.count(),1);
   assert.equal(await refund.isVisible(),true);
   assert.equal(await refund.locator('p').first().innerText(),'On an existing character, use the free passive tree refund from the 1.0 overhaul before spending gold to rebuild. This isn’t a standing offer for every respec.');
   assert.equal(await refund.getByRole('link',{name:'GGG: free passive refund ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=existing%20characters%20have%20been%20granted%20a%20free%20Passive%20Tree%20refund');
   const multi=refund.locator('#tip-ascendancy-reselection');
   assert.match(await multi.innerText(),/^If your returning character used a multi-choice Ascendancy node, reselect its choice in 1\.0\. The options now appear in a list instead of a circle\./);
   assert.equal(await multi.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Existing%20multi%2Dchoice%20nodes%20on%20Ascendancy%20Classes');
   const resetChecks=[
    ['tip-100c-greatsword-reset','1.0.0c · Greatsword: If you had the affected Greatsword wheel connection, your passive tree was reset. GGG: Greatsword reset ↗','https://pathofexile2.com/community/post/12865/comment/16738#:~:text=Greatsword%20Notable%20Passive%20wheel'],
    ['tip-100c-path-seeker','1.0.0c · Pathfinder: If you had Path Seeker allocated, choose your starting point again. GGG: Path Seeker fix ↗','https://pathofexile2.com/community/post/12865/comment/16738#:~:text=Path%20Seeker%20Passive%20Skill'],
    ['tip-101-shaper-reallocation','1.0.1 · Stormweaver: If you had Shaper of Storms or Shaper of Winter allocated, spend one or more Ascendancy points again. Those two passives are now one node. GGG: Shaper change ↗','https://pathofexile2.com/community/post/24252#:~:text=The%20Shaper%20of%20Storms%20and%20Shaper%20of%20Winter']
   ];
   for(const [id,text,href] of resetChecks){
    const row=refund.locator('#'+id);assert.equal(await row.count(),1,id);assert.equal(await row.isVisible(),true,id);
    assert.equal((await row.innerText()).replace(/\s+/g,' '),text,id);
    const source=row.getByRole('link');assert.equal(await source.getAttribute('href'),href,id);
    assert.deepEqual(await source.evaluate(el=>[el.target,el.rel]),['_blank','noopener noreferrer'],id);
   }
   assert.ok(await cold.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'returning passive checks must not overflow');
   const plan=tips.locator('#launch-plan');
   const planSummary=plan.locator(':scope > summary');
   await planSummary.waitFor();
   if(await plan.getAttribute('open')===null) await planSummary.press('Enter');
   const shortSession=plan.locator('details').filter({has: cold.getByText('Got 30 minutes? Got two hours?',{exact:true})});
   const shortSummary=shortSession.locator(':scope > summary');
   if(await shortSession.getAttribute('open')===null) await shortSummary.press('Enter');
   assert.notEqual(await plan.getAttribute('open'),null);
   assert.notEqual(await shortSession.getAttribute('open'),null);
   const currentPs5=tips.locator('#tip-ps5-dual-couch');
   assert.match(await currentPs5.innerText(),/two separate accounts on one console again/);
   assert.equal(await currentPs5.getByRole('link',{name:/GGG/}).getAttribute('href'),
    'https://pathofexile2.com/en/community/post/12865#:~:text=Reenabled%20the%20ability');
   const ps5=shortSession.locator('span').filter({has:cold.locator('a[href*="news/1758#:~:text=Dual"]')});
   await ps5.waitFor();
   assert.match(await ps5.innerText(),/^At launch on PS5: GGG temporarily disabled two-account couch co-op\./);
   assert.equal(await ps5.getByRole('link').getAttribute('href'),
    'https://pathofexile2.com/news/1758#:~:text=Dual%20couch%20co%2Dop%20on%20PS5');
   assert.match(await ps5.locator('..').innerText(),/announced for 1\.0 on PC and consoles\. Where it’s available/);
   assert.ok(await overflow(cold));
   await cold.goto(base+'#item='+encodeURIComponent('coin:prospero-s-coin:regular'),{waitUntil:'domcontentloaded'});
   const coin=cold.getByRole('region',{name:"Prospero's Coin item details"});
   await coin.getByText(/Hotfix 7: Some higher-tier modifiers.*can now appear/).waitFor();
   assert.match(await coin.innerText(),/Hotfix 7: Some higher-tier modifiers.*can now appear/);
   assert.match(await coin.innerText(),/did not list the affected modifiers or their roll ranges/);
   assert.equal(await coin.locator('a[href="https://pathofexile2.com/community/post/4505#:~:text=some%20higher%20tier%20modifiers"]').count(),1);
   assert.ok(await overflow(cold));
   await cold.goto(base+'#page=media',{waitUntil:'domcontentloaded'});
   const media=cold.locator('#page-media.active');
   const referral=media.locator('#tip-refer-a-friend');
   await referral.waitFor();await referral.scrollIntoViewIfNeeded();
   assert.equal(await referral.count(),1);assert.equal(await cold.locator('#tip-refer-a-friend').count(),1);
   assert.equal(await referral.locator('p').first().innerText(),'GGG’s Dec 11, 2026 referral announcement.');
   assert.deepEqual(await media.locator(':scope > article#tip-refer-a-friend').evaluateAll(es=>es.map(el=>({
    afterSoundtrack:el.previousElementSibling?.getAttribute('aria-labelledby')==='media-soundtrack-title',
    rails:el.parentElement.querySelectorAll('.media-strip').length,outsideRail:!el.closest('.media-strip')
   }))),[{afterSoundtrack:true,rails:3,outsideRail:true}]);
   assert.equal(await referral.getByRole('heading',{name:'Refer a Friend',exact:true}).count(),1);
   const rules=(await referral.innerText()).replace(/\s+/g,' ');
   assert.match(rules,/level 10 in any league.*character created after Dec 11 \(PST\)/);
   assert.match(rules,/Enter their referral code.*Descry Helmet Attachment.*already past level 10, level up once/);
   assert.match(rules,/Share your unique link.*Twilight Order Cloak.*1 referred friend qualifies at level 10.*at 3.*at 5.*keep referring after 5/);
   assert.deepEqual(await referral.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),[
    'https://pathofexile2.com/news/2204','https://pathofexile2.com/my-account/refer-a-friend'
   ]);
   assert.deepEqual(await referral.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),[['_blank','noopener noreferrer'],['_blank','noopener noreferrer']]);
   assert.equal(await referral.locator('form,input,picture,img,video,iframe').count(),0);
   assert.equal(await cold.locator('a[href*="/referral/"]').count(),0);
   assert.ok(await overflow(cold));
   await context.close();
   console.log('PASS',engine,width,'Home links and separate hotfix dates/counts, History direct route, phantom-set scope, distinct amendments, no overflow');
  }
 } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
