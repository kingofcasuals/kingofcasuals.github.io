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
   if(broken){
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
   await p.goBack();await chart.waitFor();await tip.waitFor();
   await p.waitForFunction(()=>document.activeElement?.matches('#page-analytics.active .patch-plot-open')&&document.activeElement.hash==='#patch=1.0.1');
   assert.ok(await open.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}));
   await open.press('Escape');await tip.waitFor({state:'hidden'});
   assert.equal(await view.locator('#chart-growth').innerHTML(),growth);
   const bounds=await p.evaluate(()=>({content:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
   assert.equal(bounds.content,bounds.viewport,'Archive chart never overflows the scrollbar-adjusted viewport');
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
