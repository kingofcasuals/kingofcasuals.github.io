const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const expectFilters=(page,version,source)=>page.waitForFunction(({version,source})=>document.querySelector('#page-archive.active #ver-archive')?.value===version&&document.querySelector('#page-archive.active #source-archive')?.value===source,{version,source});
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [320,390,1280]){
  const context=await b.newContext({viewport:{width,height:840},reducedMotion:'reduce'});
  try{
   await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await context.newPage();p.setDefaultTimeout(10000);
   const version=p.locator('#page-archive.active #ver-archive');
   const legacy=version.locator('option[value="LEGACY050"]');
   const expectLegacyLabel=async()=>{
    assert.equal(await version.locator('option:checked').textContent(),'0.5.5 + 0.5.0 only');
    assert.equal(await legacy.evaluate(el=>el.hidden),true);
   };
   const expectDefaultLabel=async()=>{
    assert.equal(await version.locator('option:checked').textContent(),'All archived patches');
    assert.equal(await legacy.evaluate(el=>el.hidden&&!el.selected),true);
   };
   await p.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});await expectFilters(p,'LEGACY050','CHECKED');await expectLegacyLabel();
   await p.goto(base+'#page=archive');await expectFilters(p,'ALL','ALL');await expectDefaultLabel();
   await p.goBack();await expectFilters(p,'LEGACY050','CHECKED');await expectLegacyLabel();
   await p.goForward();await expectFilters(p,'ALL','ALL');await expectDefaultLabel();
   // Exact canonical Archive result to Classes: preserve the disclosure, filters,
   // ordered paging and genuine pointer/keyboard opener, not just the route.
   const archive=p.locator('#page-archive.active'),results=archive.locator('#container-archive');
   const archiveQuery=archive.locator('#search-archive'),trialId='p055-toc-1';
   const archiveRow=id=>results.locator('[data-eid="'+id+'"]');
   const archiveLink=id=>archiveRow(id).locator('a[data-entry-classes-link][href="#page=classes"]');
   const archiveState=()=>archive.evaluate(page=>({
    query:page.querySelector('#search-archive').value,version:page.querySelector('#ver-archive').value,
    category:page.querySelector('#cat-archive').value,source:page.querySelector('#source-archive').value,
    numeric:page.querySelector('#checked-gems-archive').checked,
    verdict:page.querySelector('[data-vgroup="archive"] [aria-pressed="true"]').dataset.v,
    ids:[...page.querySelectorAll('#container-archive .entry-row[data-eid]')].map(row=>row.dataset.eid),
    count:page.querySelector('#count-archive').innerText,pager:page.querySelector('.result-pager')?.innerText||null,
    offset:rowPages.archive.offset,key:rowPages.archive.key
   }));
   const archiveLinkPosition=link=>link.evaluate(e=>{
    const r=e.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
     .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return {focus:document.activeElement===e,visible:r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&
     r.top>=top&&r.bottom<=(window.visualViewport?.height||innerHeight),
     hit:e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),y:scrollY};
   });
   const restoreArchiveLink=async(id,snapshot,before,receipt)=>{
    await p.goBack();await archive.waitFor();
    const link=archiveLink(id),toggle=archiveRow(id).locator('.toggle-label');
    await p.waitForFunction(id=>{
     const row=[...document.querySelectorAll('#page-archive.active #container-archive .entry-row.open[data-eid]')].find(e=>e.dataset.eid===id);
     const a=row?.querySelector('a[data-entry-classes-link][href="#page=classes"]'),r=a?.getBoundingClientRect();
     return r&&document.activeElement===a&&r.width>0&&r.height>0&&a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },id);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(new URL(p.url()).hash,'#page=archive');assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.deepEqual(await archiveState(),snapshot);
    const after=await archiveLinkPosition(link);
    assert.ok(after.visible&&after.focus&&after.hit,JSON.stringify({width,id,before,after}));
    assert.ok(Math.abs(after.y-before.y)<=8,JSON.stringify({width,id,before,after}));
    const origin=await p.evaluate(()=>history.state?.entryClassesOrigin);
    assert.equal(origin.id,id);assert.equal(origin.documentId,receipt.documentId);assert.equal(origin.serial,receipt.serial);
    assert.equal(origin.from,'#page=archive');assert.equal(origin.to,'#page=classes');
   };
   let archiveTrips=0;
   const departure=async(id,keyboard)=>{
    const row=archiveRow(id),toggle=row.locator('.toggle-label'),link=archiveLink(id);
    await row.waitFor();await row.scrollIntoViewIfNeeded();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(await toggle.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
    if(keyboard)await toggle.press('Enter');else await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.equal(await toggle.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Hide ▴');
    await link.scrollIntoViewIfNeeded();
    if(keyboard)await link.focus();
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const before=await archiveLinkPosition(link),snapshot=await archiveState(),depth=await p.evaluate(()=>history.length);
    assert.ok(before.visible&&before.hit&&(!keyboard||before.focus),JSON.stringify({width,id,before}));
    assert.equal(new URL(p.url()).hash,'#page=archive');
    if(keyboard)await p.keyboard.press('Enter');else await link.click();
    await p.locator('#page-classes.active').waitFor();
    assert.equal(new URL(p.url()).hash,'#page=classes');
    const receipt=await p.evaluate(()=>history.state?.entryClassesArrival);
    assert.equal(receipt.id,id);assert.equal(receipt.from,'#page=archive');assert.equal(receipt.to,'#page=classes');
    assert.equal(await p.evaluate(()=>history.state?.entryClassesOrigin),undefined);
    // Previous/Forward originally left this canonical Archive at the tip.
    // A second deliberate departure after Back replaces its old forward entry.
    assert.equal(await p.evaluate(()=>history.length),depth+(archiveTrips++?0:1));
    await restoreArchiveLink(id,snapshot,before,receipt);
    await p.goForward();await p.locator('#page-classes.active').waitFor();
    assert.deepEqual(await p.evaluate(()=>history.state?.entryClassesArrival),receipt);
    await restoreArchiveLink(id,snapshot,before,receipt);
    assert.equal(await p.evaluate(()=>history.length),depth+(archiveTrips===1?1:0));
    return {receipt,snapshot};
   };
   assert.equal(await archive.locator('#count-archive').innerText(),'Showing 1–25 of 377 matches');
   const firstArchive=await departure(trialId,false);
   assert.equal(firstArchive.snapshot.offset,0);assert.equal(firstArchive.snapshot.query,'');
   assert.equal(await archiveRow(trialId).locator('.entry-detail .source-line a').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/4000864');
   // A new query retaining the same row must not rearm the old owner on Forward.
   await archiveQuery.fill('Trial of Chaos');await archiveRow(trialId).waitFor();
   const edited=await archiveState();assert.notEqual(edited.key,firstArchive.snapshot.key);assert.ok(edited.ids.includes(trialId));
   await p.goForward();await p.locator('#page-classes.active').waitFor();
   assert.equal(await p.evaluate(()=>activeEntryClassesArrival),null);
   await p.goBack();await archive.waitFor();await archiveRow(trialId).waitFor();
   assert.deepEqual(await archiveState(),edited);
   assert.equal(await archiveRow(trialId).locator('.toggle-label').getAttribute('aria-expanded'),'false');
   assert.equal(await archiveLink(trialId).evaluate(a=>document.activeElement===a),false);
   // The new intentional query can own a fresh trip; no query is stored in history.
   const queried=await departure(trialId,true);assert.equal(queried.snapshot.query,'Trial of Chaos');
   assert.notEqual(queried.receipt.serial,firstArchive.receipt.serial);
   assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(history.state)),/Trial of Chaos/i);
   // Even restoring the same query and reopening this same row cannot revive
   // an earlier receipt after a real intervening filter edit.
   await archiveQuery.fill('Trial of Chaos overhaul');
   assert.notEqual((await archiveState()).key,queried.snapshot.key);
   await archiveQuery.fill('Trial of Chaos');await archiveRow(trialId).waitFor();
   assert.deepEqual(await archiveState(),queried.snapshot);
   await archiveRow(trialId).locator('.toggle-label').press('Enter');
   assert.equal(await archiveRow(trialId).locator('.toggle-label').getAttribute('aria-expanded'),'true');
   await p.goForward();await p.locator('#page-classes.active').waitFor();
   assert.equal(await p.evaluate(()=>activeEntryClassesArrival),null);
   await p.goBack();await archive.waitFor();await archiveRow(trialId).waitFor();
   assert.deepEqual(await archiveState(),queried.snapshot);
   assert.equal(await archiveRow(trialId).locator('.toggle-label').getAttribute('aria-expanded'),'false');
   assert.equal(await archiveLink(trialId).evaluate(a=>document.activeElement===a),false);
   // A second-page exact historical identity and explicit version are retained.
   await archiveQuery.fill('');await version.selectOption('0.5.5');
   await results.locator('.result-pager').first().getByRole('button',{name:'Next →',exact:true}).press('Enter');
   const pageTwoId='p055-item-2-soul-core-of-opiloti';
   await archiveRow(pageTwoId).waitFor();assert.equal(await archive.locator('#count-archive').innerText(),'Showing 26–38 of 38 matches');
   const pageTwo=await departure(pageTwoId,true);assert.equal(pageTwo.snapshot.offset,25);assert.equal(pageTwo.snapshot.version,'0.5.5');
   // Exact old direct hash keeps its independent open-row path and never owns a canonical return.
   await p.goto(base+'#'+trialId);
   const direct=results.locator('[data-eid="'+trialId+'"].highlight');await direct.locator('.toggle-label').waitFor();
   assert.equal(await direct.locator('.toggle-label').getAttribute('aria-expanded'),'true');
   await archiveLink(trialId).press('Enter');await p.locator('#page-classes.active').waitFor();
   assert.equal(await p.evaluate(()=>history.state?.entryClassesArrival),undefined);
   await p.goBack();await direct.locator('.toggle-label').waitFor();
   assert.equal(new URL(p.url()).hash,'#'+trialId);
   assert.equal(await direct.locator('.toggle-label').getAttribute('aria-expanded'),'true');
   await p.goto(base+'#page=p050');await expectFilters(p,'LEGACY050','CHECKED');
   await archiveRow(trialId).locator('.toggle-label').press('Enter');
   await archiveLink(trialId).press('Enter');await p.locator('#page-classes.active').waitFor();
   assert.equal(await p.evaluate(()=>history.state?.entryClassesArrival),undefined);
   await p.goBack();await expectFilters(p,'LEGACY050','CHECKED');
   assert.equal(await archiveRow(trialId).locator('.toggle-label').getAttribute('aria-expanded'),'false');
   await p.goto(base+'#page=analytics');
   const view=p.locator('#page-analytics.active'), chart=view.locator('#chart-volatility');
   const tip=chart.locator('#patch-plot-tooltip');
   await chart.locator('.patch-plot-hit').first().waitFor();
   assert.equal(await view.getByText('See exact counts by patch',{exact:true}).count(),0);
   assert.equal(await view.getByRole('radio',{name:/All patches|Earlier patches/}).count(),0);
   assert.equal(await tip.isVisible(),false);
   const expected=await p.evaluate(()=>{
    const verdicts=['NEW','BUFF','REWORK','MIXED','NERF','REMOVED','LISTED'];
    return Object.fromEntries(DATA.patches.filter(q=>!q.archive_only).map(q=>[q.ver,Object.fromEntries(verdicts.map(v=>[v,DATA.entries.filter(e=>e.ver===q.ver&&e.verdict===v&&/^(Checked|Confirmed)/.test(e.source_status)).length]))]));
   });
   const totals=Object.values(expected).map(row=>Object.values(row).reduce((sum,n)=>sum+n,0));
   const maximum=Math.max(1,...totals);
   const cutoff=Math.max(40,Math.ceil(Math.max(0,...totals.filter(n=>n<200))/10)*10);
   const broken=maximum>=400&&cutoff<200;
   const step=maximum>=400?200*Math.max(1,Math.ceil(maximum/1600)):Math.max(10,Math.ceil(maximum/50)*10);
   const upper=Math.ceil(maximum/step)*step;
   const ticks=await chart.locator('[data-axis-tick]').evaluateAll(els=>els.map(el=>Number(el.dataset.axisTick)));
   assert.equal(ticks[0],upper);
   assert.equal(ticks.at(-1),0);
   assert.ok(ticks.every((n,i)=>i===0||ticks[i-1]>n));
   const tickRects=await chart.locator('[data-axis-tick]').evaluateAll(els=>els.map(el=>{
    const r=el.getBoundingClientRect();return {value:+el.dataset.axisTick,top:r.top,bottom:r.bottom,width:r.width,height:r.height};
   }));
   assert.ok(tickRects.every(r=>r.width>0&&r.height>0),JSON.stringify({engine,width,tickRects}));
   for(let i=1;i<tickRects.length;i++)assert.ok(tickRects[i].top>=tickRects[i-1].bottom-.5,
    'Adjacent y-axis labels must not overlap: '+JSON.stringify({engine,width,tickRects}));
   if(broken){
    const regularStep=Math.max(10,Math.ceil(cutoff/50)*10);
    const regularTicks=Array.from({length:Math.floor(cutoff/regularStep)+1},(_,i)=>i*regularStep)
      .filter(v=>v<cutoff&&(v===0||155*(cutoff-v)/cutoff>=24)).reverse();
    assert.deepEqual(ticks.filter(v=>v<=cutoff),[cutoff,...regularTicks]);
    if(cutoff===130)assert.deepEqual(ticks.filter(v=>v<=cutoff),[130,90,60,30,0]);

    assert.equal(await chart.locator('[data-axis-break="'+cutoff+'-200"]').count(),1);
    assert.ok(ticks.includes(200)&&ticks.includes(cutoff)&&!ticks.some(n=>n>cutoff&&n<200));
    assert.match(await view.locator('#patch-chart-scale').textContent(),new RegExp((cutoff+1)+'–199 are skipped'));
   }else{
    assert.equal(await chart.locator('[data-axis-break]').count(),0);
   }
   const versions=await chart.locator('.patch-plot-hit').evaluateAll(els=>els.map(el=>el.dataset.patchPlot));
   assert.deepEqual([...versions].sort(),Object.keys(expected).sort());
   const segments=await chart.locator('[data-segment-version]').evaluateAll(els=>els.map(e=>({ver:e.dataset.segmentVersion, verdict:e.dataset.verdict, value:+e.dataset.value, from:+e.dataset.from, to:+e.dataset.to})));
   for(const ver of versions){
    let from=0;
    for(const [verdict,n] of Object.entries(expected[ver])){
     const to=from+n,want=(broken?[[from,Math.min(to,cutoff)],[Math.max(from,200),to]]:[[from,to]]).filter(([low,high])=>high>low).map(([low,high])=>({ver,verdict,value:n,from:low,to:high}));
     assert.deepEqual(segments.filter(s=>s.ver===ver&&s.verdict===verdict),want);
     from=to;
    }
   }
   const hit=ver=>chart.locator('[data-patch-plot="'+ver+'"]');
   const growth=await view.locator('#chart-growth').innerHTML();
   const hitSlots=await chart.locator('.patch-plot-hit').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {ver:el.dataset.patchPlot,left:r.left,right:r.right};}));
   for(let i=1;i<hitSlots.length;i++)assert.ok(hitSlots[i].left>=hitSlots[i-1].right-.5,'Adjacent patch targets must not overlap: '+JSON.stringify(hitSlots));
   for(const ver of versions){
    await hit(ver).hover();
    await tip.waitFor();
    const sum=Object.values(expected[ver]).reduce((a,b)=>a+b,0).toLocaleString('en-US');
    assert.equal(await tip.locator('strong').textContent(),'Patch '+ver+' · '+sum+' checked');
    assert.deepEqual(await tip.locator('.patch-plot-counts span').allTextContents(),Object.entries(expected[ver]).map(([v,n])=>(v==='NEW'?(ver==='1.0.0'?'New in 1.0':'Introduced'):v==='REWORK'?'Reworks & fixes':v)+' '+n.toLocaleString('en-US')));
    const b=await hit(ver).boundingBox();assert.ok(b.width>=24&&b.height>=44,'Hit area is too small: '+JSON.stringify({engine,width,ver,b}));
    assert.ok(await hit(ver).evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),ver+' exact hit center must belong to its own patch');
   }
   const assertArchiveList=async ver=>{
    const results=p.locator('#page-archive.active #container-archive');
    await results.locator('.patch-block > .entry-list').first().waitFor({state:'attached'});
    const groups=await results.locator('.patch-block').evaluateAll(blocks=>blocks.map(block=>{
     const list=block.querySelector(':scope > .entry-list'),children=list?[...list.children]:[];
     return {version:block.querySelector('.patch-header .ver-pill')?.textContent,role:list?.getAttribute('role'),
      name:list?.getAttribute('aria-label'),rows:children.length,
      direct:children.every(row=>row.matches('.entry-row[data-eid][role="listitem"]'))};
    }));
    assert.ok(groups.length>0);
    for(const group of groups){
     assert.deepEqual([group.version,group.role,group.name,group.direct],[ver,'list','Patch '+ver+' changes',true]);
     assert.ok(group.rows>0&&group.rows<=25);
    }
   };
   const early=hit('0.5.1'), numbered=chart.locator('[data-segment-version="0.5.1"]');
   const h=await numbered.evaluateAll(e=>e.reduce((n,seg)=>n+seg.getBoundingClientRect().height,0));
   if(broken)assert.ok(h>=4,'Early patch height is no longer under one pixel');
   await early.focus();await tip.waitFor();assert.match(await tip.textContent(),/Patch 0.5.1/);
   await early.press('Enter');
   const open=tip.getByRole('link',{name:'Open patch notes →'});
   await open.waitFor();
   assert.equal(await open.evaluate(el=>el===document.activeElement),true);
   await open.press('Enter');await p.waitForURL(base+'#patch=0.5.1');await expectFilters(p,'0.5.1','ALL');
   await assertArchiveList('0.5.1');
   // The pointer is still at the last hovered bar. A stationary pointerenter
   // during Back must not hide the exact keyboard return link.
   await p.goBack();await chart.waitFor();await tip.waitFor();assert.match(await tip.textContent(),/Patch 0.5.1/);
   await p.waitForFunction(()=>{
    const link=document.querySelector('#page-analytics .patch-plot-open'),r=link?.getBoundingClientRect();
    const chrome=Math.max(0,...Array.from(document.querySelectorAll('.top-chrome,.mobile-bar'))
      .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return link?.hash==='#patch=0.5.1'&&document.activeElement===link&&r.top>=chrome-.5&&r.bottom<=innerHeight+.5&&
      link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
   assert.match(await tip.textContent(),/Patch 0.5.1/);
   await p.mouse.move(0,0);
   const pointer=await hit('1.0.0').evaluate(el=>{
    const r=el.getBoundingClientRect();
    for(const at of [.8,.7,.9,.5,.6,.3,.4,.2,.1]){
     const x=r.left+r.width/2,y=r.top+r.height*at;
     if(el.contains(document.elementFromPoint(x,y)))return {x,y};
    }
    return null;
   });
   assert.ok(pointer,'A different patch marker remains hittable');
   await p.mouse.move(pointer.x,pointer.y,{steps:5});
   // A restored keyboard-owned link must not change under pointer inspection.
   assert.match(await tip.textContent(),/Patch 0\.5\.1/);
   assert.equal(await open.evaluate(el=>el===document.activeElement),true);
   assert.equal(await open.getAttribute('href'),'#patch=0.5.1');
   await p.keyboard.press('Tab');
   assert.equal(await open.evaluate(el=>el===document.activeElement),false);
   await p.mouse.move(0,0);
   await hit('1.0.0').hover();
   await tip.locator('strong').filter({hasText:/Patch 1\.0\.0/}).waitFor();
   await p.mouse.move(0,0);
   await tip.locator('strong').filter({hasText:/Patch 0\.5\.1/}).waitFor();
   const markerHistory=await p.evaluate(()=>history.length);
   await hit('0.5.5').click();await tip.getByRole('link',{name:'Open patch notes →'}).click();
   await p.waitForURL(base+'#patch=0.5.5');await expectFilters(p,'0.5.5','ALL');
   await assertArchiveList('0.5.5');
   assert.equal(await p.evaluate(()=>history.length),markerHistory);
   await p.goBack();await chart.waitFor();assert.equal(p.url(),base+'#page=analytics');
   await p.goForward();await expectFilters(p,'0.5.5','ALL');
   await assertArchiveList('0.5.5');
   await p.goBack();await chart.waitFor();
   await p.mouse.move(0,0);
   const trigger=hit('0.5.5');await trigger.focus();await tip.waitFor();
   assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
   await trigger.press('Escape');await tip.waitFor({state:'hidden'});
   assert.equal(await view.locator('#chart-growth').innerHTML(),growth);
   // The added current partial patch is a distinct native keyboard target.
   const latest=hit('1.0.1');
   await p.mouse.move(0,0);
   await latest.focus();await tip.waitFor();
   assert.equal(await tip.locator('strong').textContent(),'Patch 1.0.1 · '+Object.values(expected['1.0.1']).reduce((a,b)=>a+b,0).toLocaleString('en-US')+' checked');
   await latest.press('Enter');
   await open.waitFor();assert.ok(await open.evaluate(el=>el===document.activeElement));
   assert.equal(await open.getAttribute('href'),'#patch=1.0.1');
   await open.press('Enter');await p.waitForURL(base+'#patch=1.0.1');
   const history=p.locator('#page-p100.active');
   await history.locator('[data-eid="p101-hf8-sevira-first-kill-level"]').waitFor();
   assert.equal(await history.locator('#ver-p100').inputValue(),'1.0.1');
   // Explicit partial version resets filters; 78 current rows span four pages.
   // Check every row and direct citation, including all original 19, in exact order.
   const hotfixId='https://pathofexile2.com/community/post/25208';
   const releaseId='https://pathofexile2.com/community/post/24252';
   const hotfixRows=[
    'p101-hf3-copied-chaining-projectiles','p101-hf3-shadow-illusion-tooltip','p101-hf3-infusion-counter',
    'p101-hf3-marksman-snipe','p101-hf3-enemy-impales','p101-hf3-mastered-domain-tablets',
    'p101-hf3-squire-weapons','p101-hf3-commander-full-queue','p101-hf3-runeforging-duplicate-skill',
    'p101-hf3-instance-crash','p101-hf3-castle-attacks','p101-hf3-pale-sovereign-affinities','p101-hf3-immortal-primates'
   ];
   const currentSources=Object.fromEntries([
    ...hotfixRows.map(id=>[id,hotfixId]),
    ['p101-hf10-enemy-veteran-elite-bonuses','https://pathofexile2.com/community/post/39171'],
    ['p101-hf9-execratus-poleaxe-revive','https://pathofexile2.com/community/post/36526'],
    ['p101-hf9-bloodbound-archer-siphoning-shot','https://pathofexile2.com/community/post/36526'],
    ['p101-hf9-minion-impale-extraction','https://pathofexile2.com/community/post/36526'],
    ['p101-hf9-instance-crash','https://pathofexile2.com/community/post/36526'],
    ['p101-hf8-sevira-first-kill-level','https://pathofexile2.com/community/post/35082'],
    ['p101-hf8-oriana-eldra-fight-damage','https://pathofexile2.com/community/post/35082'],
    ['p101-hf8-augment-stash-search','https://pathofexile2.com/community/post/35082'],
    ['p101-hf8-dreamers-wrath-controller-set','https://pathofexile2.com/community/post/35082'],
    ['p101-hf8-controller-gemcutting-popups','https://pathofexile2.com/community/post/35082'],
    ['p101-hf8-disabled-skills-weapon-sets','https://pathofexile2.com/community/post/35082'],
    ['p101-hf7-zalatl-s-ire-login-crash','https://pathofexile2.com/community/post/33665'],
    ['p101-hf6-ritual-couch-coop-reroll','https://pathofexile2.com/community/post/33477'],
    ['p101-hf5-secrets-of-the-ancients-restricted-room','https://pathofexile2.com/community/post/26966'],
    ['p101-hf4-commander-waystone-removal','https://pathofexile2.com/community/post/25389'],['p101-hf4-client-crashes','https://pathofexile2.com/community/post/25389'],
    ['p101-mech-runeforging-granted-skills',releaseId+'#:~:text=Fixed%20a%20bug%20where%20Runeforging%20an%20item'],
    ['p101-sup-new-toxic-residue',releaseId],['p101-sup-new-scattered-fragments',releaseId],
    ['p101-index-sk-fragmentation-rounds',releaseId],
    ['p101-index-sk-ice-shards',releaseId],
    ['p101-index-sk-rapid-shot',releaseId],
    ['p101-index-sk-galvanic-rounds',releaseId],
    ['p101-index-sk-armour-piercing-rounds',releaseId],
    ['p101-index-sk-shockburst-shards',releaseId],
    ['p101-index-sk-fire-trap',releaseId],
    ['p101-index-active-trap-limit',releaseId],
    ['p101-index-sk-cyclone',releaseId],
    ['p101-index-sk-herald-of-plague',releaseId],
    ['p101-index-sk-contagion',releaseId],
    ['p101-index-sk-concussive-trap',releaseId],
    ['p101-index-sk-contingency-plan',releaseId],
    ['p101-index-sk-cluster-trap',releaseId],
    ['p101-index-sk-freezing-trap',releaseId],
    ['p101-index-sk-poison-trap',releaseId],
    ['p101-index-sk-detonate',releaseId],
    ['p101-index-sk-cobra-lash',releaseId],
    ['p101-index-sk-blade-vortex',releaseId],
    ['p101-index-sk-shadow-extraction',releaseId],
    ['p101-index-sk-intimidate',releaseId],
    ['p101-index-sk-worldcutter',releaseId],
    ['p101-index-sk-sword-slash',releaseId],
    ['p101-index-sk-living-bomb',releaseId],
    ['p101-index-sup-streamlined-rounds',releaseId],
    ['p101-index-sup-multitrap',releaseId],
    ['p101-index-crossbow-passive-reload',releaseId],
    ['p101-index-molten-fissure-aftershocks',releaseId],
    ['p101-index-ancestral-boost-placement',releaseId],
    ['p101-index-trap-throw-cooldown',releaseId],
    ['p101-index-trap-rearm-sequence',releaseId],
    ['p101-index-buried-blades-limit',releaseId],
    ['p101-index-fix-swarm-support',releaseId],
    ['p101-index-fix-archon-stealth',releaseId],
    ['p101-index-fix-echo-boost',releaseId],
    ['p101-index-fix-incinerate',releaseId],
    ['p101-index-fix-maligaro-extraction',releaseId],
    ['p101-index-fix-viper-bite',releaseId],
    ['p101-index-fix-molten-fissure-cadence',releaseId],
    ['p101-index-fix-feral-shapeshift',releaseId],
    ['p101-index-fix-spell-totem',releaseId],
    ['p101-index-fix-accelerated-growth',releaseId],
    ['p101-index-fix-ice-fragments',releaseId],
    ['p101-index-fix-triggered-movement',releaseId],
    ['p101-index-fix-wolf-pack',releaseId],
    ['p101-index-fix-banner-descriptions',releaseId]
   ]);
   const ledger=history.locator('#container-p100'),query=history.locator('#search-p100'),category=history.locator('#cat-p100');
   const allRows=ledger.locator('.entry-row[data-eid]');
   const ids=()=>allRows.evaluateAll(es=>es.map(e=>e.dataset.eid));
   const currentOrder=[
    'p101-hf10-enemy-veteran-elite-bonuses',
    'p101-hf9-execratus-poleaxe-revive',
    'p101-hf9-bloodbound-archer-siphoning-shot',
    'p101-hf9-minion-impale-extraction',
    'p101-hf9-instance-crash',
    'p101-hf8-sevira-first-kill-level',
    'p101-hf8-oriana-eldra-fight-damage',
    'p101-hf8-augment-stash-search',
    'p101-hf8-dreamers-wrath-controller-set',
    'p101-hf8-controller-gemcutting-popups',
    'p101-hf8-disabled-skills-weapon-sets',
    'p101-hf7-zalatl-s-ire-login-crash',
    'p101-hf6-ritual-couch-coop-reroll',
    'p101-hf5-secrets-of-the-ancients-restricted-room','p101-hf4-commander-waystone-removal','p101-hf4-client-crashes',
    ...hotfixRows,'p101-mech-runeforging-granted-skills','p101-sup-new-toxic-residue','p101-sup-new-scattered-fragments',
    'p101-index-sk-fragmentation-rounds',
    'p101-index-sk-ice-shards',
    'p101-index-sk-rapid-shot',
    'p101-index-sk-galvanic-rounds',
    'p101-index-sk-armour-piercing-rounds',
    'p101-index-sk-shockburst-shards',
    'p101-index-sk-fire-trap',
    'p101-index-active-trap-limit',
    'p101-index-sk-cyclone',
    'p101-index-sk-herald-of-plague',
    'p101-index-sk-contagion',
    'p101-index-sk-concussive-trap',
    'p101-index-sk-contingency-plan',
    'p101-index-sk-cluster-trap',
    'p101-index-sk-freezing-trap',
    'p101-index-sk-poison-trap',
    'p101-index-sk-detonate',
    'p101-index-sk-cobra-lash',
    'p101-index-sk-blade-vortex',
    'p101-index-sk-shadow-extraction',
    'p101-index-sk-intimidate',
    'p101-index-sk-worldcutter',
    'p101-index-sk-sword-slash',
    'p101-index-sk-living-bomb',
    'p101-index-sup-streamlined-rounds',
    'p101-index-sup-multitrap',
    'p101-index-crossbow-passive-reload',
    'p101-index-molten-fissure-aftershocks',
    'p101-index-ancestral-boost-placement',
    'p101-index-trap-throw-cooldown',
    'p101-index-trap-rearm-sequence',
    'p101-index-buried-blades-limit',
    'p101-index-fix-swarm-support',
    'p101-index-fix-archon-stealth',
    'p101-index-fix-echo-boost',
    'p101-index-fix-incinerate',
    'p101-index-fix-maligaro-extraction',
    'p101-index-fix-viper-bite',
    'p101-index-fix-molten-fissure-cadence',
    'p101-index-fix-feral-shapeshift',
    'p101-index-fix-spell-totem',
    'p101-index-fix-accelerated-growth',
    'p101-index-fix-ice-fragments',
    'p101-index-fix-triggered-movement',
    'p101-index-fix-wolf-pack',
    'p101-index-fix-banner-descriptions'
   ];
   const exactMembership=async()=>{
    const readSources=()=>allRows.evaluateAll(rows=>rows.map(row=>[
     row.dataset.eid,[...row.querySelectorAll('.entry-detail .source-line a')].filter(link=>link.textContent.trim()==='Source for this change ↗').map(link=>[link.getAttribute('href'),link.target,link.rel])
    ]));
    const pager=ledger.locator('.result-pager').first();
    assert.deepEqual(await ids(),currentOrder.slice(0,25));
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 1–25 of 78 matches');
    assert.equal(await ledger.locator('.result-pager').count(),2);
    assert.equal(await pager.getByRole('button',{name:'← Previous',exact:true}).isDisabled(),true);
    const checkPatchRefs=async()=>{
     const actual=await allRows.evaluateAll(rows=>rows.map(row=>[row.dataset.eid,
      [...row.querySelectorAll('.entry-detail .entity-refs a')].filter(link=>link.getAttribute('href')==='https://pathofexile2.com/community/post/24252'||link.getAttribute('href')==='https://pathofexile2.com/en/community/post/11223'||link.textContent.trim()==='Find this change in the patch notes').map(link=>link.getAttribute('href'))]));
     for(const [id,hrefs] of actual){
      const heterogeneous=['p101-sup-new-toxic-residue','p101-sup-new-scattered-fragments'].includes(id);
      assert.deepEqual(hrefs,heterogeneous?['https://pathofexile2.com/community/post/24252','https://pathofexile2.com/en/community/post/11223']:[],id+' exact singleton reference or distinct patch URLs');
     }
     return actual.filter(([id])=>!['p101-sup-new-toxic-residue','p101-sup-new-scattered-fragments'].includes(id)).length;
    };
    const firstSources=await readSources(),firstDedup=await checkPatchRefs();
    await pager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
    assert.deepEqual(await ids(),currentOrder.slice(25,50));
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 26–50 of 78 matches');
    assert.equal(await pager.getByRole('button',{name:'Next →',exact:true}).isDisabled(),false);
    const secondSources=await readSources(),secondDedup=await checkPatchRefs();
    await pager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
    assert.deepEqual(await ids(),currentOrder.slice(50,75));
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 51–75 of 78 matches');
    assert.equal(await pager.getByRole('button',{name:'Next →',exact:true}).isDisabled(),false);
    const thirdSources=await readSources(),thirdDedup=await checkPatchRefs();
    await pager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
    assert.deepEqual(await ids(),currentOrder.slice(75));
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 76–78 of 78 matches');
    assert.equal(await pager.getByRole('button',{name:'Next →',exact:true}).isDisabled(),true);
    const fourthSources=await readSources(),fourthDedup=await checkPatchRefs();
    assert.equal(firstDedup+secondDedup+thirdDedup+fourthDedup,76);
    assert.deepEqual(Object.fromEntries([...firstSources,...secondSources,...thirdSources,...fourthSources]),Object.fromEntries(Object.entries(currentSources).map(([id,href])=>[id,[[href,'_blank','noopener']]])));
    await pager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
    assert.deepEqual(await ids(),currentOrder.slice(50,75));
    await pager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
    assert.deepEqual(await ids(),currentOrder.slice(25,50));
    await pager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
    assert.deepEqual(await ids(),currentOrder.slice(0,25));
   };
   assert.equal(await query.inputValue(),'');
   assert.equal(await category.inputValue(),'ALL');
   assert.equal(await history.locator('[data-vgroup="p100"] [data-v="ALL"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await ledger.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   await exactMembership();
   // Same exact current community endpoints appear in ordinary History, separate from GGG's approximate changes.
   const currentMana={
    'p101-index-sk-fragmentation-rounds':[42,47,'fragmentation_rounds'],
    'p101-index-sk-ice-shards':[6,9,'ice_shards'],
    'p101-index-sk-rapid-shot':[5,10,'rapid_shot'],
    'p101-index-sk-galvanic-rounds':[7,18,'galvanic_rounds'],
    'p101-index-sk-armour-piercing-rounds':[7,17,'armour_piercing_rounds']
   };
   const manaText=([value,previous])=>'Level 20 projectile Mana cost: '+value+' (was '+previous+').';
   const checkManaPage=async pageMana=>{
    assert.deepEqual(await ledger.locator('[data-current-patch-mana-101="main"]').evaluateAll(es=>es.map(e=>[e.closest('[data-eid]').dataset.eid,e.textContent])),pageMana.map(([id,values])=>[id,'Community data · '+manaText(values)]));
    assert.deepEqual(await ledger.locator('[data-current-patch-mana-101="detail"]').evaluateAll(es=>es.map(e=>[e.closest('[data-eid]').dataset.eid,e.querySelector('strong').textContent,e.querySelector('a').textContent,e.querySelector('a').getAttribute('href'),e.querySelector('a').target,e.querySelector('a').rel])),pageMana.map(([id,values])=>[id,manaText(values),'1.0.1 community game data ↗','https://vaal.tools/skills/'+values[2]+'/','_blank','noopener noreferrer']));
    for(const [id,values] of pageMana){
     const manaRow=ledger.locator('[data-eid="'+id+'"]'),toggle=manaRow.locator('.toggle-label');
     await manaRow.scrollIntoViewIfNeeded();await toggle.focus();
     await p.waitForFunction(({id,copy})=>{
      const row=document.querySelector('#page-p100.active #container-p100 [data-eid="'+id+'"]');
      return row?.querySelector('.toggle-label')===document.activeElement&&row.querySelector('[data-current-patch-mana-101="main"]')?.innerText===copy;
     },{id,copy:'Community data · '+manaText(values)});
     assert.ok(await manaRow.locator('[data-current-patch-mana-101="main"]').isVisible());
     assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    }
   };
   const manaPage1=Object.entries(currentMana).filter(([id])=>currentOrder.slice(0,25).includes(id));
   const manaPage2=Object.entries(currentMana).filter(([id])=>currentOrder.slice(25,50).includes(id));
   assert.deepEqual(manaPage1.map(([id])=>id),[]);
   assert.deepEqual(manaPage2.map(([id])=>id),['p101-index-sk-fragmentation-rounds','p101-index-sk-ice-shards','p101-index-sk-rapid-shot','p101-index-sk-galvanic-rounds','p101-index-sk-armour-piercing-rounds']);
   await checkManaPage(manaPage1);
   const manaPager=ledger.locator('.result-pager').first();
   await manaPager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   assert.deepEqual(await ids(),currentOrder.slice(25,50));
   assert.equal(await history.locator('#count-p100').innerText(),'Showing 26–50 of 78 matches');
   await checkManaPage(manaPage2);
   // One opened History detail witnesses the separate community and official source links.
   const manaRow=ledger.locator('[data-eid="p101-index-sk-galvanic-rounds"]'),manaToggle=manaRow.locator('.toggle-label');
   await manaToggle.press('Enter');
   const manaDetail=manaRow.locator('[data-current-patch-mana-101="detail"]');
   const community=manaDetail.getByRole('link',{name:'1.0.1 community game data ↗',exact:true});
   await community.waitFor({state:'visible'});
   assert.equal(await manaDetail.locator('strong').innerText(),manaText(currentMana['p101-index-sk-galvanic-rounds']));
   assert.equal(await community.getAttribute('href'),'https://vaal.tools/skills/galvanic_rounds/');
   const official=manaRow.locator('.entry-detail .source-line a').filter({hasText:'Source for this change ↗'});
   await official.waitFor({state:'visible'});assert.equal(await official.getAttribute('href'),releaseId);
   await manaToggle.press('Enter');
   assert.equal(await manaToggle.getAttribute('aria-expanded'),'false');
   await manaPager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   assert.deepEqual(await ids(),currentOrder.slice(0,25));
   assert.equal(await history.locator('#count-p100').innerText(),'Showing 1–25 of 78 matches');
   // All closed cards' exact direct citations were checked across all four pages above.
   for(const [text,id,cat,copy] of [
    ["Enemy Veteran and Elite troop bonuses","p101-hf10-enemy-veteran-elite-bonuses","Endgame & League",/Enemy Veteran troops now have 5% more Damage and Life; Elite troops have 10% more\. The client still shows 50% and 100% respectively, and displayed Enemy Power still excludes these bonuses/],
    ["Execratus Poleaxe troop revive","p101-hf9-execratus-poleaxe-revive","Endgame & League",new RegExp("The Execratus Poleaxe troop now has an 80% chance to revive if slain in battle \\(was 100%\\)\\. GGG announced more changes to this troop and Conquerors balance in an upcoming patch\\.")],
    ["Bloodbound Archer Siphoning Shot","p101-hf9-bloodbound-archer-siphoning-shot","Endgame & League",new RegExp("A single Bloodbound Archer can no longer apply Siphoning Shot to all aligned enemy units in a battle\\.")],
    ["Minion impale extraction","p101-hf9-minion-impale-extraction","Monsters & QoL",new RegExp("Fixed a bug where the owner could fail to extract impales applied by minions if those minions died\\.")],
    ["Hotfix 9 instance crash","p101-hf9-instance-crash","Monsters & QoL",new RegExp("GGG fixed one instance crash\\.")],
    ["Sevira, Sovereign of Silas level","p101-hf8-sevira-first-kill-level","Monsters & QoL",new RegExp("Sevira’s level now correctly increases by 1 after your first kill\\.")],
    ["Oriana and Eldra fight damage","p101-hf8-oriana-eldra-fight-damage","Monsters & QoL",new RegExp("GGG adjusted the damage in the Oriana, the Fractured and Eldra, Warlord of Rathmire fights\\.")],
    ["Augment Stash Tab search","p101-hf8-augment-stash-search","Monsters & QoL",new RegExp("The stash search bar works on items in the Augment Stash Tab again\\.")],
    ["Dreamer's Wrath controller weapon set","p101-hf8-dreamers-wrath-controller-set","Skills",new RegExp("On a controller, you can now assign Dreamer’s Wrath to a specific weapon set\\.")],
    ["Controller gemcutting skill gem popups","p101-hf8-controller-gemcutting-popups","Monsters & QoL",new RegExp("Skill gem popups in the gemcutting interface no longer appear partially offscreen when playing with a controller\\.")],
    ["Disabled skills in all weapon sets","p101-hf8-disabled-skills-weapon-sets","Monsters & QoL",new RegExp("GGG fixed an issue where disabling certain skills in all weapon sets left no option in the Skills panel to re\\-enable them, permanently losing access\\.")],
    ['Zalatl’s Ire','p101-hf7-zalatl-s-ire-login-crash','Monsters & QoL',/could crash the game on login for characters with a corrupted Zalatl’s Ire/],
    ['Ritual reward rerolls in couch co-op','p101-hf6-ritual-couch-coop-reroll','Endgame & League',/doesn’t own the instance reroll Ritual rewards in couch co-op/],
    ['Mastered Domain Tablets','p101-hf3-mastered-domain-tablets','Endgame & League',/should no longer drop already identified/],
    ['Conqueror’s Demand','p101-hf3-pale-sovereign-affinities','Unique Items',/not counting weapon mod affinities/],
    ['Secrets of the Ancients','p101-hf5-secrets-of-the-ancients-restricted-room','Endgame & League',/extra Restricted Room placement.*temporarily disabled/],
    ['Commander Waystone removal','p101-hf4-commander-waystone-removal','Endgame & League',/remove the Waystone assigned to it/],
    ['two client crashes','p101-hf4-client-crashes','Monsters & QoL',/two client crashes/],
    ['Shadow Illusion tooltip','p101-hf3-shadow-illusion-tooltip','Skills',/wording fix, not a gameplay change/]
   ]){
    await category.selectOption(cat);
    await query.fill(text);
    const row=ledger.locator('[data-eid="'+id+'"]'),toggle=row.locator('.toggle-label');
    if(id==='p101-hf4-client-crashes'||id==='p101-hf3-shadow-illusion-tooltip'){await row.waitFor();await row.scrollIntoViewIfNeeded();}
    await toggle.waitFor();
    assert.deepEqual(await ids(),[id]);
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 1–1 of 1 matches');
    const fixLabel={'p101-hf4-client-crashes':'Bug fix','p101-hf3-shadow-illusion-tooltip':'Tooltip fix'}[id];
    if(fixLabel){
     const badge=row.locator('.entry-main .badge.b-REWORK');
     const revealFixBadge=async()=>{
      await row.waitFor();await row.scrollIntoViewIfNeeded();await toggle.waitFor();await toggle.focus();
      await p.waitForFunction(({id,label})=>{
       const card=document.querySelector('#page-p100.active #container-p100 [data-eid="'+id+'"]');
       const button=card?.querySelector('.toggle-label'),badge=card?.querySelector('.entry-main .badge.b-REWORK');
       // The shared badge CSS renders uppercase; retain both semantic and painted text.
       return button===document.activeElement&&badge?.textContent===label&&badge.innerText===label.toUpperCase()&&getComputedStyle(badge).textTransform==='uppercase';
      },{id,label:fixLabel});
      assert.equal(await badge.textContent(),fixLabel);assert.equal(await badge.innerText(),fixLabel.toUpperCase());
     };
     await revealFixBadge();
     const chip=history.getByRole('button',{name:'Reworks & fixes',exact:true});
     await chip.click();
     assert.equal(await chip.getAttribute('aria-pressed'),'true');
     await revealFixBadge();
     assert.deepEqual(await ids(),[id]);
     assert.equal(await history.locator('#count-p100').innerText(),'Showing 1–1 of 1 matches');
     assert.equal(await badge.textContent(),fixLabel);assert.equal(await badge.innerText(),fixLabel.toUpperCase());
     const all=history.locator('[data-vgroup="p100"] [data-v="ALL"]');
     await all.click();assert.equal(await all.getAttribute('aria-pressed'),'true');
     await revealFixBadge();assert.equal(await badge.textContent(),fixLabel);assert.equal(await badge.innerText(),fixLabel.toUpperCase());
     assert.deepEqual(await ids(),[id]);
    }
    await toggle.press('Enter');
    const cite=row.locator('.entry-detail .source-line a').filter({hasText:'Source for this change ↗'});
    await cite.waitFor({state:'visible'});
    assert.equal(await cite.count(),1);
    assert.equal(await cite.getAttribute('href'),currentSources[id]);
    if(fixLabel){
     const expected={"p101-hf4-client-crashes":"GGG fixed two client crashes.","p101-hf3-shadow-illusion-tooltip":"GGG corrected the tooltip of Shadow Illusion granted by Gloomform. This is a wording fix, not a gameplay change."}[id];
     assert.equal(await row.locator('.entry-main .e-delta').innerText(),expected);
     assert.equal((await row.innerText()).split(expected).length-1,1);
     assert.doesNotMatch(await row.locator('.entry-detail').innerText(),copy);
     assert.equal(await row.locator('.entry-detail .watchlist-save').count(),1);
     assert.equal(await row.locator('.entry-detail [data-entry-classes-link]').getAttribute('href'),'#page=classes');
     assert.equal(await row.locator('.entry-detail [data-entry-analytics-link]').getAttribute('href'),'#page=analytics');
    }else assert.match(await row.locator('.entry-detail').innerText(),copy);
    await toggle.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(await history.locator('#ver-p100').inputValue(),'1.0.1');
   }
   await query.fill('');await category.selectOption('ALL');await exactMembership();
   assert.equal(new URL(p.url()).hash,'#patch=1.0.1');
   const beforeBack=await p.evaluate(()=>({hash:location.hash,historyLength:history.length,state:history.state,owner:document.activeElement?.id,tag:document.activeElement?.tagName,dataset:document.documentElement.dataset.analyticsPatchReturn}));
   try{
    await p.goBack();await chart.waitFor();await tip.waitFor();
    await p.waitForFunction(()=>document.activeElement?.matches('#page-analytics.active .patch-plot-open')&&document.activeElement.hash==='#patch=1.0.1');
   }catch(err){
    const afterBack=await p.evaluate(()=>({hash:location.hash,historyLength:history.length,state:history.state,owner:document.activeElement?.outerHTML?.slice(0,400),activePage:document.querySelector('.page-view.active')?.id,popup:document.querySelector('#patch-plot-tooltip')?.innerText,href:document.querySelector('.patch-plot-open')?.hash,dataset:document.documentElement.dataset.analyticsPatchReturn,documentTime:performance.timeOrigin}));
    console.error('Analytics exact partial-patch Back focus evidence',JSON.stringify({engine,width,beforeBack,afterBack}));
    throw err;
   }
   assert.ok(await open.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}));
   await open.press('Escape');await tip.waitFor({state:'hidden'});
   assert.equal(await view.locator('#chart-growth').innerHTML(),growth);
   const bounds=await p.evaluate(()=>({content:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
   assert.equal(bounds.content,bounds.viewport,'Archive chart never overflows the scrollbar-adjusted viewport');
   await p.goto('about:blank'); // Cold page: a same-document return intentionally keeps its selected version.
   await p.goto(base+'#page=p100');
   {
   const complete=p.locator('#page-p100.active');
   const browse=complete.locator('#container-p100'),versions=complete.locator('#ver-p100'),source=complete.locator('#source-p100'),query=complete.locator('#search-p100');
   const rows=browse.locator('.entry-row'),visibleIds=()=>rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.eid));
   const restricted='p101-hf5-secrets-of-the-ancients-restricted-room',perforate='p100-sk-new-perforate';
   await browse.locator('.patch-header .ver-pill').first().waitFor();
   assert.equal(await versions.inputValue(),'ALL');
   assert.equal(await source.inputValue(),'CHECKED');
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   const firstPage=await visibleIds();
   assert.equal(firstPage.length,25);
   assert.ok(firstPage.every(id=>id.startsWith('p101-')));
   assert.deepEqual(firstPage,currentOrder.slice(0,25));
   const defaultPager=browse.locator('.result-pager').first();
   await defaultPager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   const secondPage=await visibleIds();
   assert.equal(secondPage.length,25);
   assert.deepEqual(secondPage.slice(11,15),['p101-index-sk-armour-piercing-rounds','p101-index-sk-shockburst-shards','p101-index-sk-fire-trap','p101-index-active-trap-limit']);
   assert.deepEqual(secondPage,currentOrder.slice(25,50));
   assert.ok(secondPage.every(id=>id.startsWith('p101-')));
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   await defaultPager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   const thirdPage=await visibleIds();
   assert.equal(thirdPage.length,25);
   const oldThirdTail=thirdPage.slice(11);
   const expectedOldThirdTail=["p101-index-trap-throw-cooldown","p101-index-trap-rearm-sequence","p101-index-buried-blades-limit","p101-index-fix-swarm-support","p101-index-fix-archon-stealth","p101-index-fix-echo-boost","p101-index-fix-incinerate","p101-index-fix-maligaro-extraction","p101-index-fix-viper-bite","p101-index-fix-molten-fissure-cadence","p101-index-fix-feral-shapeshift","p101-index-fix-spell-totem","p101-index-fix-accelerated-growth","p101-index-fix-ice-fragments","p101-index-fix-triggered-movement"];
   assert.deepEqual(thirdPage,currentOrder.slice(50,75));
   assert.ok(thirdPage.every(id=>id.startsWith('p101-')));
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   await defaultPager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   const fourthPage=await visibleIds();
   assert.equal(fourthPage.length,25);
   assert.deepEqual(fourthPage.slice(0,3),currentOrder.slice(75));
   assert.deepEqual(oldThirdTail.concat(fourthPage.slice(0,1)),expectedOldThirdTail);
   assert.ok(fourthPage.slice(3).every(id=>id.startsWith('p100-')));
   assert.deepEqual(fourthPage.slice(3,11),["p100-gear-rune-bristleboar","p100-gear-rune-the-unleashed","p100-gear-rune-wanderlust","p100-gear-rune-hoghunt","p100-gear-rune-edyrns-tusks","p100-gear-rune-the-blood-thorn","p100-gear-rune-elevore","p100-gear-rune-spiteful-floret"]);
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.1','1.0.0']);
   await defaultPager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   assert.deepEqual(await visibleIds(),thirdPage);
   await defaultPager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   assert.deepEqual(await visibleIds(),secondPage);
   await defaultPager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   assert.deepEqual(await visibleIds(),firstPage);
   await query.fill('Restricted Room');
   await browse.locator('[data-eid="'+restricted+'"]').waitFor();
   assert.deepEqual(await visibleIds(),[restricted]);
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   await query.fill('Perforate');
   await browse.locator('[data-eid="'+perforate+'"]').waitFor();
   assert.deepEqual(await visibleIds(),[perforate]);
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.0']);
   await versions.selectOption('1.0.0');
   await query.fill('Restricted Room');
   const reset=browse.getByRole('button',{name:'Reset',exact:true});
   await reset.waitFor();
   assert.equal(await rows.count(),0);
   // A deliberate historical scope and exact query survive leaving and returning.
   await p.goto(base+'#page=overview');await p.locator('#page-overview.active').waitFor();
   await p.goBack();await reset.waitFor();
   assert.equal(await versions.inputValue(),'1.0.0');
   assert.equal(await source.inputValue(),'CHECKED');
   assert.equal(await query.inputValue(),'Restricted Room');
   assert.equal(await rows.count(),0);
   await p.goto(base+'#page=overview');await p.locator('#page-overview.active').waitFor();
   await p.goto(base+'#page=p100');await reset.waitFor();
   assert.equal(await versions.inputValue(),'1.0.0');
   assert.equal(await source.inputValue(),'CHECKED');
   assert.equal(await query.inputValue(),'Restricted Room');
   await reset.press('Enter');
   await p.waitForFunction(()=>document.activeElement?.id==='search-p100');
   assert.equal(await versions.inputValue(),'ALL');
   assert.equal(await source.inputValue(),'ALL');
   assert.equal(await query.inputValue(),'');
   await query.fill('Restricted Room');await browse.locator('[data-eid="'+restricted+'"]').waitFor();
   assert.deepEqual(await visibleIds(),[restricted]);
   await versions.selectOption('1.0.1');await query.fill('Perforate');await reset.waitFor();
   assert.equal(await rows.count(),0);
   await complete.locator('.toolbar-row').getByRole('button',{name:'Reset',exact:true}).press('Enter');
   assert.equal(await versions.inputValue(),'ALL');
   assert.equal(await source.inputValue(),'ALL');
   assert.equal(await query.inputValue(),'');
   await query.fill('Perforate');await browse.locator('[data-eid="'+perforate+'"]').waitFor();
   assert.deepEqual(await visibleIds(),[perforate]);
   // Cold explicit routes still own their exact versions, not the ordinary default.
   for(const [version,id,excluded] of [['1.0.0',perforate,'p101-'],['1.0.1',restricted,'p100-']]){
    await p.goto('about:blank');await p.goto(base+'#patch='+version);
    await browse.locator('.patch-header .ver-pill').first().waitFor();
    assert.equal(await versions.inputValue(),version);
    assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),[version]);
    assert.equal(await browse.locator('.entry-row[data-eid^="'+excluded+'"]').count(),0);
    await query.fill(version==='1.0.0'?'Perforate':'Restricted Room');
    await browse.locator('[data-eid="'+id+'"]').waitFor();
    assert.deepEqual(await visibleIds(),[id]);
   }
   }
   console.log('PASS '+engine+' '+width+'px: one broken axis, exact visual segments and counts, pointer, keyboard and archive history.');
  }finally{await context.close();}
 }
 if(engine==='chromium'){
  const touch=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  try{
   await touch.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await touch.newPage();await p.goto(base+'#page=analytics');
   const chart=p.locator('#chart-volatility'), h=chart.locator('[data-patch-plot="0.5.1"]');
   await h.tap();assert.equal(await h.getAttribute('aria-pressed'),'true');
   const link=chart.getByRole('link',{name:'Open patch notes →'});await link.waitFor();
   assert.match(await chart.locator('.patch-plot-popup').textContent(),/Patch 0.5.1/);
   await link.tap();await expectFilters(p,'0.5.1','ALL');assert.equal(p.url(),base+'#patch=0.5.1');
   console.log('PASS touch: tap a bar to read counts, then open its patch.');
  }finally{await touch.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
