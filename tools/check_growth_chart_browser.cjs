const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
if(!browserType||!process.argv[2])throw Error('Usage: node tools/check_growth_chart_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
(async()=>{
 const browser=await browserType.launch({executablePath});
 try{for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.goto(base+'#page=analytics',{waitUntil:'domcontentloaded'});
  const chart=page.locator('#page-analytics.active #chart-growth svg');
  await chart.waitFor();
  const readChart=()=>chart.evaluate(svg=>({
   ticks:[...svg.querySelectorAll('text')].filter(t=>/^\d+\.\d+\.\d+$/.test(t.textContent)).map(t=>[t.textContent,Number(t.getAttribute('x'))]),
   runs:[...svg.querySelectorAll('polyline')].map(el=>({color:el.getAttribute('stroke'),points:el.getAttribute('points').trim().split(/\s+/).map(p=>p.split(',').map(Number))})),
   markers:[...svg.querySelectorAll('circle')].map(el=>({color:el.getAttribute('fill'),x:Number(el.getAttribute('cx')),y:Number(el.getAttribute('cy')),name:el.textContent})),
   markup:svg.innerHTML,plotNote:svg.closest('.chart-card').querySelector('.chart-note').textContent,
   viewport:[innerWidth,document.documentElement.scrollWidth]
  }));
  const fresh=await readChart();
  assert.doesNotMatch(fresh.markup,/(?:NaN|Infinity|undefined)/);
  assert.deepEqual(fresh.ticks.map(([v])=>v),['0.1.0','0.1.1','0.2.0','0.3.0','0.4.0','0.5.0','0.5.1','0.5.5','1.0.0']);
  assert.equal(fresh.plotNote,'From Early Access 0.1.0 to launch 1.0.0. A gap means we haven’t verified a count for that patch, not that it dropped to zero.');
  assert.equal(fresh.markers.length,27);
  assert.equal(fresh.runs.length,3);
  assert.ok(fresh.runs.every(run=>run.points.length===9));
  const tickX=v=>fresh.ticks.find(([ver])=>ver===v)[1];
  const target=fresh.markers.filter(m=>m.x===tickX('0.5.1'));
  assert.deepEqual(target.map(m=>m.name),['0.5.1 — Ascendancies: 22','0.5.1 — Classes: 8','0.5.1 — Acts: 4']);
  for(const m of target){
   assert.ok(Number.isFinite(m.y)&&m.y>=22&&m.y<=198);
   assert.equal(m.y,fresh.markers.find(q=>q.x===tickX('0.5.0')&&q.color===m.color).y);
   assert.equal(m.y,fresh.markers.find(q=>q.x===tickX('0.5.5')&&q.color===m.color).y);
  }
  await page.evaluate(()=>{
   const patch=DATA.patches.find(p=>p.ver==='0.5.1');
   delete patch.classes; delete patch.acts; delete patch.ascendancies;
   renderStaticCharts();
  });
  const missing=await readChart();
  assert.doesNotMatch(missing.markup,/(?:NaN|Infinity|undefined)/);
  assert.deepEqual(missing.ticks,fresh.ticks);
  assert.equal(missing.markers.length,24);
  const gapX=tickX('0.5.1');
  assert.ok(missing.markers.every(m=>Number.isFinite(m.x)&&Number.isFinite(m.y)&&m.y>=22&&m.y<=198&&m.x!==gapX&&!/0\.5\.1/.test(m.name)));
  for(const color of new Set(missing.markers.map(m=>m.color))){
   const plotted=missing.markers.filter(m=>m.color===color);
   const segments=missing.runs.filter(run=>run.color===color);
   assert.deepEqual(segments.map(s=>s.points.length),[6,2]);
   assert.ok(segments[0].points.every(p=>p[0]<gapX));
   assert.ok(segments[1].points.every(p=>p[0]>gapX));
   assert.deepEqual(segments.flatMap(s=>s.points),plotted.map(m=>[m.x,m.y]));
  }
  assert.ok(fresh.viewport[1]<=fresh.viewport[0]+1);
  console.log('PASS '+engine+' '+width+'px: 0.5.1 verified dots and valid curves; synthetic missing data breaks all affected lines safely');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
