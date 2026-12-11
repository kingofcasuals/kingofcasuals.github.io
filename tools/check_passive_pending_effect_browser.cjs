const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:900},hasTouch:width===390}),p=await c.newPage(),q=id=>p.locator('#'+id);
  await p.goto(new URL('/passive-map/',process.argv[2]).href);
  await q('planner-class').selectOption({label:'Shadow'});await q('planner-apply').click();
  async function show(id){
   await q('query').fill(id);await q('query').press('Enter');await q('results').locator('button').first().press('Enter');
  }
  await show('42857');await q('node').getByText(/Spend one point here/).waitFor();
  a.ok(await q('planner-allocate').isDisabled());
  await show('10364');await q('planner-allocate').press('Enter');
  await show('42857');a.ok(await q('planner-allocate').isEnabled());
  await q('map').scrollIntoViewIfNeeded();await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const r=await q('map').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  if(width===390)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  const stats=q('planner-summary'),totals=stats.locator('[data-key="totals"]');
  await stats.getByText('2 used',{exact:true}).waitFor();
  a.equal(await totals.getByText('10% increased Attack Damage',{exact:true}).count(),1);
  a.equal(await totals.locator('li').count(),1);
  await stats.getByText('Chosen nodes (2)',{exact:true}).press('Enter');
  await stats.getByText('Effect not listed. One point spent; not added to totals.',{exact:true}).waitFor();
  await q('planner-refund').press('Enter');await stats.getByText('1 used',{exact:true}).waitFor();
  await c.close();console.log('PASS',width,'connected missing effect allocates once, spends one point, never invents stats, refunds');
 }
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
