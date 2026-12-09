const assert=require('node:assert/strict');
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright').chromium;
if(!process.argv[2])throw Error('Usage: node tools/check_gem_level_scope_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href, arc='p100-checked-arc', contagion='p100-rev1208-contagion';
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:850}});
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const page=await ctx.newPage();page.setDefaultTimeout(9000);
  async function drawerFor(id){
   await page.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
   const row=page.locator('[data-eid="'+id+'"].highlight');await row.waitFor();
   const drawer=row.locator('[data-gem-id="'+id+'"]');
   await drawer.locator('summary').click();
   await drawer.locator('tbody tr').first().waitFor();
   return drawer;
  }
  const arcDrawer=await drawerFor(arc),arcRows=arcDrawer.locator('tbody tr');
  const level=arcDrawer.getByLabel('Published gem level'),condition=arcDrawer.getByLabel('Condition');
  assert.deepEqual(await level.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['all','5','20']);
  assert.equal(await arcRows.count(),3);
  for(const [picked,previous,current] of [['5','2–39 damage','3–59 damage'],['20','20–386 damage','31–585 damage']]){
   await level.selectOption(picked);
   assert.equal(await arcRows.count(),2,'explicit level and unstated infusion only');
   const ranged=arcRows.filter({hasText:/Lightning damage/});
   assert.match(await ranged.locator('th').textContent(),new RegExp('Gem level '+picked));
   assert.deepEqual((await ranged.locator('td').allTextContents()).slice(0,2),[previous,current]);
   assert.match(await ranged.locator('td').nth(2).textContent(),/^Higher range/);
   const infused=arcRows.filter({hasText:'When Lightning Infused'});
   assert.match(await infused.locator('th').textContent(),/Level not specified by source.*When Lightning Infused/);
   assert.doesNotMatch(await infused.locator('th').textContent(),/Gem level [0-9]|all levels/i);
   assert.deepEqual((await infused.locator('td').allTextContents()).slice(0,2),['200% more','100% more']);
   assert.match(await infused.locator('td').nth(2).textContent(),/^Lower value/);
  }
  await condition.selectOption('condition:When Lightning Infused');
  assert.equal(await level.inputValue(),'20','condition does not reset selected level');
  assert.equal(await arcRows.count(),1);
  assert.match(await arcRows.first().textContent(),/Level not specified by source/);
  await level.selectOption('5');
  assert.equal(await condition.inputValue(),'condition:When Lightning Infused','level does not reset condition');
  assert.equal(await arcRows.count(),1);
  await condition.selectOption('all');
  assert.equal(await arcRows.count(),2);
  assert.ok(await arcDrawer.getByRole('link',{name:'Read source'}).count()>0);

  const contDrawer=await drawerFor(contagion);
  await contDrawer.getByLabel('Published gem level').selectOption('20');
  const contRows=contDrawer.locator('tbody tr');
  assert.equal(await contRows.count(),1);
  assert.match(await contRows.first().locator('th').textContent(),/Gem level 20/);
  const cells=await contRows.first().locator('td').allTextContents();
  assert.deepEqual(cells.slice(0,2),['Not established','47 damage/s']);
  assert.match(cells[2],/Newly disclosed \/ no prior value/);
  assert.doesNotMatch(cells.join('|'),/increased|decreased|buff|nerf|[+−-]47/i);
  assert.equal(await contDrawer.getByLabel('Condition').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS '+width+'px: named level ranges, unstated infusion and independent condition, current-only Contagion');
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
