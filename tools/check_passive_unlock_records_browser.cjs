const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900}});
  const q=id=>p.locator('#'+id),requirements=q('planner-unlock-records');
  await p.goto(new URL('passive-map/',process.argv[2]).href);
  await q('planner-class').selectOption({label:'Shadow'});
  await q('planner-apply').click();
  const show=async id=>{
   await q('query').fill(id);await q('search').locator('button').click();
   await q('results').locator('[data-node-id="'+id+'"]').click();
  };
  await show('10451');
  assert.deepEqual(await requirements.locator('li').allTextContents(),['Passive: Oath of the Brotherhood (node 20677)']);
  assert.ok(await q('planner-allocate').isDisabled());
  assert.ok(await q('planner-preview-route').isHidden());
  await show('10636');
  assert.deepEqual(await requirements.locator('li').allTextContents(),['Ascendancy: Oracle','Passive: The Unseen Path (node 5571)']);
  assert.match(await requirements.innerText(),/does not evaluate these requirements/);
  assert.ok(await q('planner-allocate').isDisabled());
  assert.ok(await q('planner-preview-route').isHidden());
  await q('planner-inspect').click();
  await show('10451');assert.ok(await requirements.isVisible());
  await show('20677');assert.equal(await requirements.count(),0);
  await p.close();
  console.log('PASS',width,'pinned unlock records displayed, no unsupported spend/route, inspect works and no stale records');
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
