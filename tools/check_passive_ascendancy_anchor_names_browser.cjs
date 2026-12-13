const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900}});
  await p.goto(new URL('passive-map/',process.argv[2]).href);
  p.setDefaultTimeout(4500);
  const q=id=>p.locator('#'+id);
  const search=async value=>{await q('query').fill(value);await q('search').locator('button').click();};
  const check=async (id,label,term)=>{
   await search(term);
   const result=q('results').locator('[data-node-id="'+id+'"]');
   assert.equal((await result.innerText()).split('\n')[0],label);
   await result.click();
   assert.equal(await q('node').locator('h2').innerText(),label);
  };
  await q('planner-class').selectOption({label:'Ranger'});await q('planner-apply').click();
  for(const [id,label,alias] of [['23710','Lich starting point','Necromancer'],['33812','Warbringer starting point','Brute']]){
   await check(id,label,id);await check(id,label,alias);await check(id,label,label);
   assert.match(await q('planner-action-status').innerText(),/Starting points are free\. Pick a passive connected to this starting point\./);
   assert.ok(await q('planner-allocate').isDisabled());
   assert.ok(await q('planner-preview-route').isHidden());
  }
  await q('zoom-in').click();await q('zoom-in').click();
  await q('map').scrollIntoViewIfNeeded();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const r=await q('map').boundingBox();
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
  await q('planner-node-hover').getByText('Warbringer starting point',{exact:true}).waitFor();
  await q('planner-choose').click();await q('planner-class').selectOption({label:'Witch'});
  await q('planner-ascendancy').selectOption({label:'Lich'});await q('planner-apply').click();
  await q('planner-asc-start').click();
  assert.equal(await q('node').locator('h2').innerText(),'Lich starting point');
  assert.ok(await q('planner-allocate').isDisabled());
  await check('10889','Tree connector','10889');
  await q('planner-inspect').click();
  await check('23710','Lich starting point','Necromancer');
  console.log('PASS canonical known Ascendancy anchors in Search/Details/hover; raw aliases and IDs retained; active root and unused node unchanged; no spend/route');
 }finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
