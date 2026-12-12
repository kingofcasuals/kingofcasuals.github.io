const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(10000);
  const responses=[];
  const isShard=u=>u.includes('/data/client-numerics/');
  // Ignore unrelated remote art/video; the tested site and its real shards are never mocked.
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  p.on('response',r=>{if(isShard(r.url()))responses.push([r.url(),r.status()]);});
  async function row(id){
   await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
   const r=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await r.waitFor();
   return r;
  }
  async function open(r,build){
   const d=r.locator('details[data-client-build="'+build+'"]');
   await d.locator('summary').press('Enter');
   await d.locator('[data-client-content] ul li').first().waitFor();
   return d;
  }
  let r=await row('p100-rev1210-sin-s-lament');
  assert.equal(responses.length,0,'no client shard before disclosure');
  const sin=await open(r,'1.0.0.2');
  assert.match(await sin.innerText(),/40–60 added Cold Damage after forking.*Frozen enemy/s);
  assert.match(await sin.getByRole('link',{name:'English gem descriptions'}).getAttribute('href'),/1\.0\.0\.2\/Bundles2\/Folders\/data\/25\/statdescriptions\.bundle\.bin$/);
  r=await row('p100-sup-3');
  const current=await open(r,'1.0.0.2');
  const historical=await open(r,'0.5.5.10');
  assert.match(await current.innerText(),/extra Physical Damage.*50% less Elemental Damage/s);
  assert.match(await historical.innerText(),/not 1\.0 values.*25% more Physical damage; they deal no Chaos or Elemental damage/s);
  assert.match(await historical.getByRole('link',{name:'Numerical data'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skills\.json$/);
  r=await row('p100-sup-new-blood-reave');
  const stored=await open(r,'1.0.0.2');
  assert.match(await stored.innerText(),/120% is the multiplier stored.*not a flat resource cost or the amount your build pays/s);
  assert.match(await stored.getByRole('link',{name:'Per-level costs'}).getAttribute('href'),/32\/balance\.datc64\.bundle\.bin$/);
  assert.equal(await r.locator('.gem-number-drawer').count(),0,'stored multiplier must not enter official patch profile');
  const before=responses.length;
  r=await row('p100-sup-2-dreamer-s-toll');
  assert.equal(await r.locator('details[data-client-build="1.0.0.2"]').count(),1,'the exact linked Bell scope is separate and lazy');
  assert.equal(responses.length,before);
  assert.ok(responses.some(([url])=>url.includes('/0.5.5.10-'))&&responses.some(([url])=>url.includes('/1.0.0.2-')));
  assert.ok(responses.every(([url,status])=>/\.[a-f0-9]{64}\.json$/.test(url)&&status===200),JSON.stringify(responses));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS',engine,width,'current Sin’s Lament; split Brutality I; Blood Reave multiplier only; linked Dreamer’s Knell scope lazy; all immutable shards HTTP 200');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
