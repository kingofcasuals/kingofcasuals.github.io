const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_gem_count_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
const coverage=Object.values(require('../docs/poe2/numeric-manifest.json')['1.0.0'].records);
const length=coverage.length,complete=coverage.filter(v=>v==='complete').length;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850}});
  await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(9000);
  const requests=[];p.on('request',r=>{if(r.url().includes('/data/'))requests.push(r.url());});
  await p.goto(base+'#patch=1.0.0',{waitUntil:'domcontentloaded'});
  const page=p.locator('#page-p100.active');await page.waitFor();
  const status=page.locator('#checked-gems-status-p100');
  const checkbox=page.locator('#checked-gems-p100');
  const rows=page.locator('#container-p100 [data-eid]');
  const search=page.locator('#search-p100');
  const csv=page.locator('#export-checked-p100');
  assert.equal(await status.isVisible(),false);
  await checkbox.check();
  const total='Patch 1.0.0: '+length+(length===1?' gem':' gems')+' with numbers from patch notes ('+(length-complete)+' partial, '+complete+' complete) in this patch.';
  const verified=' A record may show just one number, such as a tier, a cost or an older value.';
  assert.equal(await status.textContent(),total+verified+' Open Details, then the patch-note numbers.');
  assert.equal(await rows.count(),Math.min(length,25));
  assert.ok(await csv.isEnabled());
  await search.fill('Feeding Frenzy II');
  assert.equal(await status.textContent(),total+verified+' Current filters: 1 matching gem.'+' Open Details, then the patch-note numbers.');
  assert.deepEqual(await rows.evaluateAll(els=>els.map(e=>e.dataset.eid)),['p100-sup-12-feeding-frenzy-ii']);
  assert.ok(await csv.isEnabled());
  await search.fill('zzzzz-search-no-gem-zzzz');
  assert.equal(await status.textContent(),total+verified+' Current filters: 0 matching gems.'+' Clear a filter to see other gems.');
  assert.equal(await rows.count(),0);
  assert.ok(await csv.isDisabled());
  await search.fill('');
  await page.getByRole('combobox',{name:'Patch category',exact:true}).selectOption('Support Gems');
  const supports=require('../docs/poe2/ledger.json').entries.filter(e=>e.ver==='1.0.0'&&e.cat==='Support Gems'&&
   Object.hasOwn(require('../docs/poe2/numeric-manifest.json')['1.0.0'].records,e.id));
  assert.equal(await status.textContent(),total+verified+' Current filters: '+supports.length+(supports.length===1?' matching gem.':' matching gems.')+' Open Details, then the patch-note numbers.');
  assert.equal(await rows.count(),Math.min(supports.length,25));
  await checkbox.uncheck();
  assert.equal(await status.isVisible(),false);
  assert.deepEqual(requests,[],'counts should never load numeric profiles');
  console.log('PASS '+width+'px: distinct patch totals and 1/0 live filter matches; preserves category and CSV gating without loading gems');
  await c.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
