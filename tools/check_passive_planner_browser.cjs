const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('passive-map/',process.argv[2]).href;
const engineName=process.env.GUIDE_BROWSER||'chromium';
const launch=process.env.GUIDE_BROWSER_EXECUTABLE?{executablePath:process.env.GUIDE_BROWSER_EXECUTABLE}:{};
async function run(engine){
 const b=await engine.launch(launch);try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:900}});p.setDefaultTimeout(8000);const errors=[],req=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>req.push(r.url()));
 await p.goto(base);
 assert(!req.some(u=>/tree\.|planner-/.test(u)),'assets must be lazy on entry');
 await p.getByRole('button',{name:'Open passive map'}).click();
 await p.locator('#query').waitFor();
 assert(req.some(u=>/tree\./.test(u))&&!req.some(u=>/planner-/.test(u)),'read-only map must not load planner assets');
 const search=async id=>{await p.locator('#query').fill(String(id));await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');await p.locator('#node h2').waitFor()};
 await search(60287);assert.equal(await p.locator('details[data-preview-option-count]').count(),1);
 await p.route('**/planner-graph.*.json',async route=>{if(req.filter(u=>u.includes('planner-graph.')).length===1)await route.fulfill({status:503,body:'try again'});else await route.continue();});
 await p.locator('#enable-planner').press('Enter');
 await p.getByText('The planner rules could not load. Inspect mode still works.').waitFor();
 await search(56651);
 await p.locator('#enable-planner').press('Enter');
 await p.locator('#planner-class').selectOption('2');
 await p.locator('#planner-ascendancy').selectOption('Ranger1');
 await p.locator('#planner-apply').press('Enter');
 await p.getByText('A starting point is an anchor, not a passive you spend a point on.').waitFor();
 assert(await p.locator('#planner-allocate').isDisabled());
 await search(56651);
 await p.getByText(/Enter the earned points/).waitFor();
 await p.locator('#planner-base-budget').fill('2');await p.locator('#planner-asc-budget').fill('1');await p.locator('#planner-apply').press('Enter');
 await search(35234);await p.getByText(/Connect this passive/).waitFor();
 await search(56651);
 assert(await p.locator('#planner-summary').innerText().then(t=>!t.includes('Projectile Damage')));
 await p.locator('#planner-allocate').press('Enter');
 await p.locator('#planner-summary').getByText('Projectile Damage',{exact:true}).first().waitFor();
 await search(35234);await p.locator('#planner-allocate').click();
 await p.getByText('Combine matching stats',{exact:true}).click();
 await p.getByText('20% increased Projectile Damage',{exact:true}).waitFor();
 await search(56651);await p.getByText(/Refund the dependent passives/).waitFor();assert(await p.locator('#planner-refund').isDisabled());
 await search(3987);await p.locator('#planner-allocate').click();await p.locator('#planner-summary').getByText(/1 \/ 1/).waitFor();
 await p.locator('#planner-base-budget').fill('0');await p.locator('#planner-apply').press('Enter');await p.getByText('This pool would exceed your planning budget.').waitFor();assert(await p.locator('#planner-summary').getByText('Projectile Damage',{exact:true}).first().count());
 await p.locator('#planner-inspect').press('Enter');assert(!await p.locator('#planner-summary').isVisible());
 await p.locator('#enable-planner').press('Enter');assert(await p.locator('#planner-summary').getByText('Projectile Damage',{exact:true}).first().isVisible());
 assert.equal(await p.locator('#planner-base-budget').inputValue(),'2');
 await search(35234);await p.locator('#planner-refund').click();await search(56651);await p.locator('#planner-refund').click();
 assert.equal(errors.length,0,errors.join('\n'));
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 console.log('PASS',engine.name(),width,'lazy, 503 retry, official options, starts, budgets, disconnected, alloc/refund, sidebar, inspect');
 await p.close();
 }}finally{await b.close();}
}
async function touch(){
 const b=await pw.chromium.launch(launch);
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const l=s=>p.locator(s);
  await p.goto(base);
  await l('#load').tap();await l('#enable-planner').tap();
  await l('#planner-class').selectOption('2');await l('#planner-base-budget').fill('2');await l('#planner-apply').tap();
  await l('#query').fill('56651');await l('#query').press('Enter');await l('#results button').first().tap();
  const shade=await l('#map').evaluate(canvas=>{
    const {width,height}=canvas;const c=canvas.getContext('2d');
    return Array.from(c.getImageData(width/2-13,height/2-13,26,26).data).filter((v,i,d)=>i%4===0&&v===145&&d[i+1]===239&&d[i+2]===228).length;
  });
  await l('#map').scrollIntoViewIfNeeded();const box=await l('#map').boundingBox();
  await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  assert.equal(await l('#node h2').textContent(),'Projectile Damage');
  assert(!await l('#planner-summary').innerText().then(s=>s.includes('Projectile Damage')));
  await l('#planner-allocate').tap();await l('#planner-summary').getByText('Projectile Damage',{exact:true}).first().waitFor();
  await p.waitForFunction(()=>{const c=document.querySelector('#map'),ctx=c.getContext('2d'), d=ctx.getImageData(c.width/2-13,c.height/2-13,26,26).data; for(let i=0;i<d.length;i+=4){if(d[i]===145&&d[i+1]===239&&d[i+2]===228)return true;}return false;});
  assert.equal(shade,0);
  console.log('PASS Chromium touch emulation only inspects selected map passive, explicit touch Allocate, teal diamond canvas pixels visible');
 }finally{await b.close();}
}
(async()=>{await run(pw[engineName]);if(engineName==='chromium')await touch()})().catch(e=>{console.error(e);process.exitCode=1});
