const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const q=id=>page.locator('#'+id), hit=q('results').locator('[data-node-id="44343"]');
  await page.goto(new URL('passive-map/',process.argv[2]).href);
  await q('planner-class').selectOption({label:'Shadow'});
  await q('planner-apply').click();
  const find=async id=>{
   await q('query').fill(id);
   await q('search').locator('button').click();
   await q('results').locator('[data-node-id="'+id+'"]').click();
  };
  await find('52980');await q('planner-allocate').click();
  await find('44343');
  assert.match(await hit.innerText(),/\+5 to any Attribute/);
  await q('query').fill('unsent edit');
  for(const attribute of ['Strength','Dexterity','Intelligence','any Attribute']){
   await q('planner-allocate').click();
   assert.ok((await hit.innerText()).includes('+5 to '+attribute),attribute);
   assert.equal(await q('query').inputValue(),'unsent edit');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'planner-allocate');
  }
  await q('query').fill('Strength');
  await q('search').locator('button').click();
  await q('results').getByRole('button',{name:'Next results'}).click();
  const count=await q('results').locator('h3').innerText();
  assert.match(count,/Showing 11–20/);
  await q('planner-allocate').click();
  assert.match(await q('results').locator('h3').innerText(),/Showing 11–20/);
  assert.equal(await q('query').inputValue(),'Strength');
  await page.close();
  console.log('PASS',width,'Attribute Search updates without resubmit, preserves input, page and action focus');
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
