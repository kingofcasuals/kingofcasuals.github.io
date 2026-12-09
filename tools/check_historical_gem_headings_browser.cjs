const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('/',process.argv[2]).href;
const p02='p020-sk-spark',p04='p040-sk-spark',p10='p100-sup-12-feeding-frenzy-ii';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:840}});
  page.setDefaultTimeout(10000);
  await page.goto(root+'#page=archive');
  const archive=page.locator('#page-archive.active');
  await archive.locator('#search-archive').fill('Spark');
  const open=async(id,version)=>{
   const row=page.locator('.page-view.active [data-eid="'+id+'"]');
   const rowButton=row.locator('.toggle-label');
   if(await rowButton.getAttribute('aria-expanded')==='false')await rowButton.click();
   const drawer=row.locator('details[data-gem-version="'+version+'"]');
   await drawer.locator('summary').click();
   await drawer.locator('table').waitFor();
   return drawer;
  };
  const header=(drawer)=>drawer.locator('thead th').allTextContents();
  const old=await open(p02,'0.2.0');
  assert.deepEqual(await header(old),['Property','Before 0.2.0*','In 0.2.0','Status / source']);
  await old.getByLabel('Published gem level').selectOption('20');
  assert.equal((await header(old))[2],'In 0.2.0');
  assert.match(await old.locator('tbody').innerText(),/14 projectiles\s+9 projectiles/);
  assert.match(await old.getByRole('link',{name:'Read source'}).getAttribute('href'),/3740562/);
  const newer=await open(p04,'0.4.0');
  assert.deepEqual(await header(newer),['Property','Before 0.4.0*','In 0.4.0','Status / source']);
  await newer.getByLabel('Published gem level').selectOption('20');
  assert.equal((await header(newer))[2],'In 0.4.0');
  assert.match(await newer.locator('tbody').innerText(),/182–273 damage\s+207–310 damage/);
  assert.match(await newer.getByRole('link',{name:'Read source'}).getAttribute('href'),/3883495/);
  for(const [id,v] of [[p02,'0.2.0'],[p04,'0.4.0']]){
   await page.goto(root+'#'+id);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
   assert.equal((await header(await open(id,v)))[2],'In '+v);
  }
  await page.goto(root+'#'+p10);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,p10);
  assert.deepEqual(await header(await open(p10,'1.0.0')),['Property','Previous*','This patch','Status / source']);
  console.log('PASS '+width+'px: two independent Spark patch tables from one search; level, sources, exact links, and unchanged 1.0 headers');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
