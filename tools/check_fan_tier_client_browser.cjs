const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try {
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const shards=[];
  p.on('response',r=>{if(r.url().includes('/data/client-numerics/'))shards.push([r.url(),r.status()]);});
  for(const suffix of ['i','ii']){
   const id='p100-sup-sys1-fan-the-flames-'+suffix;
   await p.goto(base+'#'+id);
   const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await row.waitFor();
   const d=row.locator('details[data-client-build="1.0.0.2"]');
   await d.locator('summary').press('Enter');
   await d.getByText(/3.5-metre base radius in both the Attack and Spell versions/).waitFor();
   assert.match(await d.getByRole('link',{name:'English Fan the Flames skill description'}).getAttribute('href'),/1\.0\.0\.2\/Bundles2\/Folders\/data\/A1\/statdescriptions\.bundle\.bin$/);
   assert.equal(await row.locator('.gem-number-drawer').count(),0);
   assert.equal(await row.locator('details[data-client-build="0.5.5.10"]').count(), Number(suffix==='ii'));
  }
  assert.ok(shards.length && shards.every(([u,s])=>s===200 && /1\.0\.0\.2-[a-f0-9]\.[a-f0-9]{64}\.json$/.test(u)),JSON.stringify(shards));
  console.log('PASS',engine,width,'Fan the Flames I and II shared 3.5 m on exact attack/spell grants; separate archive, pinned source');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
