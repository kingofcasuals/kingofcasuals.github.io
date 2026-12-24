const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900}});
  const q=id=>p.locator('#'+id), picked=q('planner-summary').locator('[data-key="picked"]');
  await p.goto(new URL('passive-map/',process.argv[2]).href);
  await q('planner-class').selectOption({label:'Shadow'});
  await q('planner-apply').press('Enter');
  for(const id of ['52980','44343','55276','13411']){
   await q('query').fill(id);
   await q('query').press('Enter');
   await q('results').locator('[data-node-id="'+id+'"]').press('Enter');
   await q('planner-allocate').press('Enter');
  }
  await picked.locator('summary').press('Enter');
  assert.equal(await picked.locator('.planner-pick').count(),4);
  assert.equal(await picked.getByRole('button',{name:'Highlight Evasion and Energy Shield on map',exact:true}).count(),1);
  assert.equal(await picked.getByRole('button',{name:'Highlight Attribute · Strength on map',exact:true}).count(),0);
  for(const id of ['44343','55276','13411']){
   const btn=picked.getByRole('button',{name:'Highlight Attribute · Strength (node '+id+') on map',exact:true});
   assert.equal(await btn.count(),1);
   assert.equal(await btn.getAttribute('data-planner-focus'),'node:'+id);
   assert.ok((await btn.locator('..').innerText()).includes('Attribute · Strength (node '+id+')'));
   await btn.press('Enter');
   assert.equal(await q('node').locator('a[href*="#passive-node-101="]').getAttribute('href'),'../#passive-node-101='+id);
   assert.ok(await q('node').locator('h2').evaluate(el=>el===document.activeElement));
  }
  await p.close();
  console.log('PASS',width,'unique accessible names, visible IDs only on duplicates, exact keyboard targets and heading focus');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
