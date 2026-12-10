const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const archive='#page-archive.active';
const expectFilters=(page,version,source)=>page.waitForFunction(({version,source})=>document.querySelector('#page-archive.active #ver-archive')?.value===version&&document.querySelector('#page-archive.active #source-archive')?.value===source,{version,source});
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:840},reducedMotion:'reduce'});try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(8000);
   await p.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});
   await expectFilters(p,'LEGACY050','CHECKED');
   await p.goto(base+'#page=archive');await expectFilters(p,'ALL','ALL');
   await p.goBack();await expectFilters(p,'LEGACY050','CHECKED');
   await p.goForward();await expectFilters(p,'ALL','ALL');
   await p.goto(base+'#page=analytics');

   const analytics=p.locator('#page-analytics.active');
   const chart=analytics.locator('#chart-volatility');
   const scale=analytics.getByRole('status').filter({hasText:'Scale:'});
   const totals=analytics.locator('.patch-chart-counts');
   const all=analytics.getByRole('radio',{name:'All patches',exact:true});
   const earlier=analytics.getByRole('radio',{name:'Earlier patches',exact:true});
   const marker=chart.locator('text[onclick]').filter({hasText:/^0\.5\.5$/});
   const counts=await p.evaluate(()=>{
    const verdicts=['NEW','BUFF','REWORK','MIXED','NERF','REMOVED'];
    return Object.fromEntries(DATA.patches.filter(patch=>!patch.archive_only).map(({ver})=>[
     ver,verdicts.map(v=>DATA.entries.filter(row=>row.ver===ver&&row.verdict===v&&/^(?:Checked|Confirmed)/.test(row.source_status)).length)
    ]));
   });
   const verdicts=['NEW','BUFF','REWORK','MIXED','NERF','REMOVED'];
   const readTicks=async()=> (await chart.locator('text[text-anchor="end"]').allTextContents()).map(t=>Number(t.replaceAll(',','')));
   const sum=ns=>ns.reduce((a,n)=>a+n,0);
   const fmt=n=>new Intl.NumberFormat('en-US').format(n);
   const assertScope=async(versions)=>{
    const markerVersions=await chart.locator('text[onclick]').allTextContents();
    assert.deepEqual([...markerVersions].sort(),[...versions].sort(),'only one marker per displayed patch');
    const renderedCounts=await totals.locator('li').evaluateAll(rows=>rows.map(r=>({
     ver:r.querySelector('a').getAttribute('href').slice('#patch='.length),
     total:r.querySelector('strong').textContent,
     detail:r.querySelector('small').textContent
    })));
    assert.deepEqual(renderedCounts,markerVersions.map(ver=>({
     ver,total:fmt(sum(counts[ver]))+' checked',
     detail:verdicts.map((label,i)=>label+': '+fmt(counts[ver][i])).join(' · ')
    })),'accessible counts include precisely the six checked verdicts');
    const rectangles=await chart.locator('rect title').allTextContents();
    assert.deepEqual(rectangles,markerVersions.flatMap(ver=>verdicts.flatMap((label,i)=>counts[ver][i]?
     ['Patch '+ver+' — '+label+': '+counts[ver][i]+' entries (click to open page)']:[])),'chart segments match independent count of eligible patch rows');
   };
   const growth=await analytics.locator('#chart-growth').innerHTML();
   const allVersions=Object.keys(counts),earlierVersions=allVersions.filter(ver=>ver.startsWith('0.'));
   assert.equal(await all.isChecked(),true);
   assert.match(await scale.textContent(),/^All patches · Scale: 0 to [\d,]+ records[.]$/);
   await assertScope(allVersions);
   const allTicks=await readTicks();
   assert.ok(allTicks[0]>=Math.max(...allVersions.map(ver=>sum(counts[ver]))));
   assert.equal(allTicks[0]-allTicks[1],200);
   assert.equal(allTicks.at(-1),0);
   const entries=await p.evaluate(()=>history.length);
   await earlier.focus();await p.keyboard.press('Space');
   assert.equal(await earlier.isChecked(),true);
   assert.equal(await p.evaluate(()=>history.length),entries,'range filter is not a navigation');
   await assertScope(earlierVersions);
   const earlyTicks=await readTicks(), earlyMax=Math.max(...earlierVersions.map(ver=>sum(counts[ver])));
   assert.ok(earlyTicks[0]>=earlyMax&&earlyTicks[0]<allTicks[0]);
   assert.equal(earlyTicks.at(-1),0);
   assert.ok(earlyTicks[0]-earlyTicks[1]<200,'earlier patches must use a smaller readable axis');
   assert.match(await scale.textContent(),/^Earlier patches \(before 1[.]0\) · Scale: 0 to [\d,]+ records[.]$/);
   assert.equal(await analytics.locator('#chart-growth').innerHTML(),growth,'range changes only the patch coverage chart');
   await totals.locator('summary').press('Enter');
   const link=totals.getByRole('link',{name:'Open patch 0.5.0',exact:true});
   const size=await link.boundingBox();
   assert.ok(size&&size.width>=44&&size.height>=44,'exact count route is a practical touch target');
   await link.press('Enter');await p.waitForURL(base+'#patch=0.5.0');await expectFilters(p,'0.5.0','ALL');
   await p.goBack();await chart.waitFor();assert.equal(await earlier.isChecked(),true);
   assert.equal(await totals.evaluate(el=>el.open),true);
   const markerHistory=await p.evaluate(()=>history.length);
   await marker.click();await p.waitForURL(base+'#patch=0.5.5');
   await expectFilters(p,'0.5.5','ALL');
   assert.equal(await p.locator(archive+' .patch-header .ver-pill').first().textContent(),'0.5.5');
   assert.equal(await p.evaluate(()=>history.length),markerHistory,'new route after Back replaces the former forward entry');
   await p.goBack();await chart.waitFor();assert.equal(p.url(),base+'#page=analytics');
   assert.deepEqual(await readTicks(),earlyTicks);
   await p.goForward();await expectFilters(p,'0.5.5','ALL');
   assert.equal(p.url(),base+'#patch=0.5.5');
   await p.goBack();await chart.waitFor();
   await all.press('Space');assert.deepEqual(await readTicks(),allTicks);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
   console.log('PASS '+engine+' '+width+'px: canonical archive navigation, checked-only SVG/tabular counts, range rescaling, accessible patch links and Back/Forward.');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
