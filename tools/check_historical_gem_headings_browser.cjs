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
  const projectileSource=old.getByRole('link',{name:/Projectile counts at gem levels 1 and 20/});
  assert.equal(await projectileSource.getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Spark%20now%20fires');
  const qualitySource=old.getByRole('link',{name:/published 0–30% increased Projectile Speed/});
  const qualityURL='https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Quality%20now%20provides%200%2D30%25%20increased%20Projectile%20Speed';
  assert.equal(await qualitySource.getAttribute('href'),qualityURL);
  const qualityHeader=old.getByRole('rowheader',{name:/Projectile Speed from quality.*breakpoints not stated/});
  assert.equal(await qualityHeader.count(),1);
  const qualityCells=await qualityHeader.locator('..').getByRole('cell').allTextContents();
  assert.deepEqual(qualityCells.slice(0,2),['Not established','0–30% increased']);
  assert.match(qualityCells[2],/notes-020-spark-quality/);
  const newer=await open(p04,'0.4.0');
  assert.deepEqual(await header(newer),['Property','Before 0.4.0*','In 0.4.0','Status / source']);
  await newer.getByLabel('Published gem level').selectOption('20');
  assert.equal((await header(newer))[2],'In 0.4.0');
  assert.match(await newer.locator('tbody').innerText(),/182–273 damage\s+207–310 damage/);
  assert.match(await newer.getByRole('link',{name:'Read source'}).getAttribute('href'),/3883495/);
  assert.equal(await newer.locator('a[href="'+qualityURL+'"]').count(),0);
  assert.equal(await newer.getByRole('rowheader',{name:/Projectile Speed from quality/}).count(),0);
  for(const [id,v] of [[p02,'0.2.0'],[p04,'0.4.0']]){
   await page.goto(root+'#'+id);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
   assert.equal((await header(await open(id,v)))[2],'In '+v);
  }
  const perfectId='p020-sk-perfect-strike';
  await page.goto(root+'#'+perfectId);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,perfectId);
  const perfect=await open(perfectId,'0.2.0');
  const ignite=perfect.getByRole('rowheader',{name:/Ignite Chance from quality.*breakpoints not stated/});
  assert.equal(await ignite.count(),1);
  assert.deepEqual((await ignite.locator('..').getByRole('cell').allTextContents()).slice(0,2),['Not established','0–20% more']);
  assert.match(await perfect.locator('tbody').innerText(),/Attack Speed/);
  assert.equal(await perfect.getByLabel('Published gem level').count(),0);
  assert.equal(await perfect.locator('a[href="https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Quality%20now%20provides%200%2D20%25%20more%20Ignite%20Chance"]').count(),1);
  const frostId='p030-sk-frost-bomb';
  await page.goto(root+'#'+frostId);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,frostId);
  const frost=await open(frostId,'0.3.0');
  const cap=frost.getByRole('rowheader',{name:/Maximum Elemental Exposure.*not the starting Exposure/});
  assert.equal(await cap.count(),1);
  assert.deepEqual((await cap.locator('..').getByRole('cell').allTextContents()).slice(0,2),['Not established','50%']);
  await frost.getByLabel('Published gem level').selectOption('20');
  assert.equal(await cap.count(),1);
  const exposureLinks=frost.locator('a[href="https://www.pathofexile.com/forum/view-thread/3826682#:~:text=It%20initially%20applies%2020%25%20Elemental%20Exposure"]');
  assert.equal(await exposureLinks.count(),2);
  assert.match(await exposureLinks.nth(0).getAttribute('aria-label'),/50% maximum.*quality modifier separately/);
  assert.match(await exposureLinks.nth(1).getAttribute('aria-label'),/starts at 20%.*2 percentage points per pulse/);
  for(const [name,expected,key] of [
   [/Initial Elemental Exposure/, '20%', 'exposure-pulse-030'],
   [/Elemental Exposure added per pulse/, '2 percentage points added', 'exposure-pulse-030'],
   [/Damage used as the basis for Chill.*not hit damage/, '300% more', 'notes-030-frost-bomb-chill-basis']
  ]){
   const rows=frost.getByRole('rowheader',{name}).locator('..');
   assert.equal(await rows.count(),1);
   const cells=await rows.getByRole('cell').allTextContents();
   assert.deepEqual(cells.slice(0,2),['Not established',expected]);
   assert.match(cells[2],new RegExp(key));
  }
  const rapidId='p030-sk-rapid-shot';
  await page.goto(root+'#'+rapidId);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,rapidId);
  const rapid=await open(rapidId,'0.3.0');
  const removed=rapid.getByRole('rowheader',{name:/Reload Speed penalty/}).locator('..');
  assert.deepEqual((await removed.getByRole('cell').allTextContents()).slice(0,2),['50% less','Removed']);
  assert.match(await rapid.innerText(),/10 seconds/);
  const blessingId='p050-sk-time-of-need';
  await page.goto(root+'#'+blessingId);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,blessingId);
  const blessing=await open(blessingId,'0.5.0');
  const blessingLevels=blessing.getByLabel('Published gem level');
  assert.deepEqual(await blessingLevels.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['all','8','20']);
  for(const [level,prior,next] of [['8','11.3 seconds','9.3 seconds'],['20','10.1 seconds','8.1 seconds']]){
   await blessingLevels.selectOption(level);
   const blessingRow=blessing.getByRole('rowheader',{name:/Time between Blessings/}).locator('..');
   assert.equal(await blessingRow.count(),1);
   assert.deepEqual((await blessingRow.getByRole('cell').allTextContents()).slice(0,2),[prior,next]);
  }
  assert.match(await blessing.innerText(),/not current 1\.0 values or a complete gem profile/i);
  assert.match(await blessing.getByRole('link',{name:'Read source'}).first().getAttribute('href'),/3932540/);
  await page.goto(root+'#'+p10);await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,p10);
  assert.deepEqual(await header(await open(p10,'1.0.0')),['Property','Previous*','This patch','Status / source']);
  console.log('PASS '+width+'px: two independent Spark patch tables from one search; level, sources, exact links, and unchanged 1.0 headers');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
