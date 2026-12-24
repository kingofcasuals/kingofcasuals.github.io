// Validate the actual published-configured 1.0 planning budget, not a final-client claim.
const a=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:850}});
  p.setDefaultTimeout(8000);
  await p.goto(new URL('passive-map/',process.argv[2]).href);
  const q=id=>p.locator('#'+id), fact=(name)=>q('planner-summary').locator('.planner-facts div').filter({hasText:name});
  await q('planner-class').selectOption('1');await q('planner-ascendancy').selectOption('Witch2');
  a.equal(await q('planner-base-budget').count(),0);a.equal(await q('planner-asc-budget').count(),0);
  await q('planner-apply').click();
  a.equal(await p.locator('#node h2').textContent(),'Witch starting point');
  a.match(await fact('Base points').innerText(),/0 used/);
  a.doesNotMatch(await fact('Base points').innerText(),/cap|unverified/);
  a.doesNotMatch(await p.locator('body').innerText(),/game maximum is unverified|base-point maximum/);
  a.match(await fact('Ascendancy points').innerText(),/0 \/ 8 · 1\.0 planning budget/);
  a.ok(!(await q('planner-allocate').isEnabled()));
  const show=async id=>{await q('query').fill(String(id));await q('query').press('Enter');await p.locator('#results button').first().press('Enter');};
  await show(4739);
  a.equal(await p.locator('#node h2').textContent(),'Spell and Minion Damage');
  a.ok(await q('planner-allocate').isEnabled());
  await q('planner-allocate').click();
  a.match(await fact('Base points').innerText(),/1 used/);
  await q('planner-asc-start').click();a.equal(await p.locator('#node h2').textContent(),'Blood Mage starting point');
  a.ok(!(await q('planner-allocate').isEnabled()));
  await show(8415);
  await q('planner-allocate').click();a.match(await fact('Ascendancy points').innerText(),/0 \/ 8 · 1\.0 planning budget/);
  for(const [i,id] of [3165,30071,27667,30117,26383,47442,56162,50192].entries()){
   await show(id);await q('planner-allocate').click();
   a.match(await fact('Ascendancy points').innerText(),new RegExp((i+1)+' / 8 · 1\\.0 planning budget'));
  }
  a.match(await fact('Ascendancy points').innerText(),/0 left/);
  await show(62388);a.ok(!(await q('planner-allocate').isEnabled()));
  a.equal(await q('planner-action-status').innerText(),'You don’t have enough points left for this pick.');
  await q('planner-class-start').click();a.equal(await p.locator('#node h2').textContent(),'Witch starting point');
  a.match(await fact('Base points').innerText(),/1 used/);
  console.log('PASS '+width+' real class start, automatic 8-point earlier 1.0 Ascendancy planning budget, ninth blocked, class override, paid allocation & zero-cost gate');
  await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
