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
   await p.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});await expectFilters(p,'LEGACY050','CHECKED');
   await p.goto(base+'#page=archive');await expectFilters(p,'ALL','ALL');
   await p.goBack();await expectFilters(p,'LEGACY050','CHECKED');
   await p.goForward();await expectFilters(p,'ALL','ALL');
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
    assert.deepEqual(await tip.locator('.patch-plot-counts span').allTextContents(),Object.entries(expected[ver]).map(([v,n])=>(v==='NEW'?(ver==='1.0.0'?'New in 1.0':'Introduced'):v)+' '+n.toLocaleString('en-US')));
    const b=await hit(ver).boundingBox();assert.ok(b.width>=24&&b.height>=44,'Hit area is too small: '+JSON.stringify({engine,width,ver,b}));
    assert.ok(await hit(ver).evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),ver+' exact hit center must belong to its own patch');
   }
   const early=hit('0.5.1'), numbered=chart.locator('[data-segment-version="0.5.1"]');
   const h=await numbered.evaluateAll(e=>e.reduce((n,seg)=>n+seg.getBoundingClientRect().height,0));
   if(broken)assert.ok(h>=4,'Early patch height is no longer under one pixel');
   await early.focus();await tip.waitFor();assert.match(await tip.textContent(),/Patch 0.5.1/);
   await early.press('Enter');
   const open=tip.getByRole('link',{name:'Open patch notes →'});
   await open.waitFor();
   assert.equal(await open.evaluate(el=>el===document.activeElement),true);
   await open.press('Enter');await p.waitForURL(base+'#patch=0.5.1');await expectFilters(p,'0.5.1','ALL');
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
   assert.equal(await p.evaluate(()=>history.length),markerHistory);
   await p.goBack();await chart.waitFor();assert.equal(p.url(),base+'#page=analytics');
   await p.goForward();await expectFilters(p,'0.5.5','ALL');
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
   await history.locator('[data-eid="p101-sup-new-toxic-residue"]').waitFor();
   assert.equal(await history.locator('#ver-p100').inputValue(),'1.0.1');
   // Explicit partial version resets filters; with 19 rows and ROW_LIMIT=25
   // all current records fit on one page, not merely the first result subset.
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
    ['p101-hf5-secrets-of-the-ancients-restricted-room','https://pathofexile2.com/community/post/26966'],
    ['p101-hf4-commander-waystone-removal','https://pathofexile2.com/community/post/25389'],['p101-hf4-client-crashes','https://pathofexile2.com/community/post/25389'],
    ['p101-mech-runeforging-granted-skills',releaseId+'#:~:text=Fixed%20a%20bug%20where%20Runeforging%20an%20item'],
    ['p101-sup-new-toxic-residue',releaseId],['p101-sup-new-scattered-fragments',releaseId]
   ]);
   const ledger=history.locator('#container-p100'),query=history.locator('#search-p100'),category=history.locator('#cat-p100');
   const allRows=ledger.locator('.entry-row[data-eid]');
   const ids=()=>allRows.evaluateAll(es=>es.map(e=>e.dataset.eid));
   const exactMembership=async()=>{
    assert.deepEqual((await ids()).sort(),Object.keys(currentSources).sort());
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 1–19 of 19 matches');
    assert.equal(await ledger.locator('.result-pager').count(),0);
   };
   assert.equal(await query.inputValue(),'');
   assert.equal(await category.inputValue(),'ALL');
   assert.equal(await history.locator('[data-vgroup="p100"] [data-v="ALL"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await ledger.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   await exactMembership();
   // Even closed cards must contain their exact direct citation, not only a
   // link in the separate special History section.
   const renderedSources=await allRows.evaluateAll(rows=>rows.map(row=>[
    row.dataset.eid,[...row.querySelectorAll('.entry-detail .source-line a')].filter(link=>link.textContent.trim()==='Source for this change ↗').map(link=>[link.getAttribute('href'),link.target,link.rel])
   ]));
   assert.deepEqual(Object.fromEntries(renderedSources),Object.fromEntries(Object.entries(currentSources).map(([id,href])=>[id,[[href,'_blank','noopener']]])));
   for(const [text,id,cat,copy] of [
    ['Mastered Domain Tablets','p101-hf3-mastered-domain-tablets','Endgame & League',/should no longer drop already identified/],
    ['Conqueror’s Demand','p101-hf3-pale-sovereign-affinities','Unique Items',/not counting weapon mod affinities/],
    ['Secrets of the Ancients','p101-hf5-secrets-of-the-ancients-restricted-room','Endgame & League',/extra Restricted Room placement.*temporarily disabled/],
    ['Commander Waystone removal','p101-hf4-commander-waystone-removal','Endgame & League',/remove the Waystone assigned to it/],
    ['two client crashes','p101-hf4-client-crashes','Monsters & QoL',/two client crashes/]
   ]){
    await category.selectOption(cat);
    await query.fill(text);
    const row=ledger.locator('[data-eid="'+id+'"]'),toggle=row.locator('.toggle-label');
    await toggle.waitFor();
    assert.deepEqual(await ids(),[id]);
    assert.equal(await history.locator('#count-p100').innerText(),'Showing 1–1 of 1 matches');
    await toggle.press('Enter');
    const cite=row.locator('.entry-detail .source-line a').filter({hasText:'Source for this change ↗'});
    await cite.waitFor({state:'visible'});
    assert.equal(await cite.count(),1);
    assert.equal(await cite.getAttribute('href'),currentSources[id]);
    assert.match(await row.locator('.entry-detail').innerText(),copy);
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
   assert.deepEqual(await browse.locator('.patch-header .ver-pill').allTextContents(),['1.0.1','1.0.0']);
   const firstPage=await visibleIds();
   assert.equal(firstPage.length,25);
   assert.ok(firstPage.slice(0,19).every(id=>id.startsWith('p101-')));
   assert.ok(firstPage.slice(19).every(id=>id.startsWith('p100-')));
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
