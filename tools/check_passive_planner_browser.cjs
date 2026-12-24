const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('passive-map/',process.argv[2]).href;
const engineName=process.env.GUIDE_BROWSER||'chromium';
const launch=process.env.GUIDE_BROWSER_EXECUTABLE?{executablePath:process.env.GUIDE_BROWSER_EXECUTABLE}:{};
async function run(engine){
 const b=await engine.launch(launch);try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:900}});p.setDefaultTimeout(8000);const errors=[],req=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>req.push(r.url()));
 let plannerResponse,markPlannerRequest,currentAttempts=0;
 const firstPlannerResponse=new Promise(resolve=>plannerResponse=resolve);
 const plannerRequestHeld=new Promise(resolve=>markPlannerRequest=resolve);
 await p.route('**/planner-graph.*.json',async route=>{
  if(++currentAttempts===1){markPlannerRequest();await firstPlannerResponse;return route.fulfill({status:503,body:'try again'});}
  return route.continue();
 });
 await p.goto(base);
 await p.locator('#query').waitFor();
 assert.equal(req.filter(u=>/passive-map\/tree\./.test(u)).length,1);
 const search=async id=>{await p.locator('#query').fill(String(id));await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');await p.locator('#node h2').waitFor()};
 await search(60287);assert.equal(await p.locator('details[data-preview-option-count]').count(),1);
 await p.locator('#planner-launch-status[role="status"]').filter({hasText:/^Loading your planner…$/}).waitFor();
 let timer;
 try{
  await Promise.race([plannerRequestHeld,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('No planner graph request was routed while loading')),8000);})]);
 }finally{clearTimeout(timer);}
 assert.equal(currentAttempts,1,'one planner graph request is held during loading');
 assert.equal(await p.getByRole('button',{name:/Open passive map|Open planner controls/}).count(),0);
 plannerResponse();
 await p.getByText('The planner didn’t load. You can still look around the map.').waitFor();
 await search(56651);
 await p.getByRole('button',{name:'Retry planner controls'}).press('Enter');
 await p.locator('#planner-class').waitFor();
 assert.equal(currentAttempts,2);
  await p.locator('#planner-class').selectOption('2');
 await p.locator('#planner-ascendancy').selectOption('Ranger1');
 const legend=p.locator('#planner-legend');
 assert(await legend.isHidden());
 await p.locator('#planner-apply').press('Enter');
 await legend.waitFor();
 assert.equal(await legend.innerText(),'◉ Allocated · gold path');
 assert.equal(await legend.evaluate(e=>getComputedStyle(e).color),'rgb(255, 213, 114)');
 assert.equal(await legend.evaluate(e=>Boolean(e.closest('[aria-hidden="true"]'))),false);
 await p.getByText('Starting points are free. Pick a passive connected to this starting point.').waitFor();
 await p.locator('#node').getByText('No stats are listed for this passive.',{exact:true}).waitFor();
 assert(await p.locator('#planner-allocate').isDisabled());
 await search(56651);
 assert.equal(await p.locator('#planner-base-budget').count(),0);
 await search(35234);await p.getByText(/Connect this passive/).waitFor();
 await search(56651);
 assert(await p.locator('#planner-summary').innerText().then(t=>!t.includes('Projectile Damage')));
 await p.locator('#planner-allocate').press('Enter');
 assert.equal(await p.locator('#planner-summary details[data-key=picked]').getAttribute('open'),null);
 await p.locator('#planner-summary details[data-key=picked] summary').click();
 await p.locator('#planner-summary').getByText('Projectile Damage',{exact:true}).first().waitFor();
 await search(35234);await p.locator('#planner-allocate').click();
 await p.getByText('20% increased Projectile Damage',{exact:true}).waitFor();
 await search(56651);await p.getByText(/Remove the passives farther along this path first/).waitFor();assert(await p.locator('#planner-refund').isDisabled());
 await search(3987);await p.locator('#planner-allocate').click();await p.locator('#planner-summary').getByText(/1 \/ 8 · 1\.0 planning budget/).waitFor();
 await p.locator('#planner-inspect').press('Enter');assert(!await p.locator('#planner-summary').isVisible());
 await p.locator('#enable-planner').press('Enter');
 for(const id of [56651,35234]){
  const restoredPick=p.locator('#planner-summary [data-planner-focus="node:'+id+'"]');
  await restoredPick.waitFor({state:'visible'});
  assert.equal(await restoredPick.getAttribute('aria-label'),'Highlight Projectile Damage (node '+id+') on map');
  assert.match(await restoredPick.locator('xpath=ancestor::li[1]').innerText(),/10% increased Projectile Damage/);
 }
 await search(35234);await p.locator('#planner-refund').click();await search(56651);await p.locator('#planner-refund').click();
 const firstSlots=[
  ['1','4739','Spell and Minion Damage','Minions deal 10% increased Damage',true],
  ['7','4739','Spell Damage','10% increased Spell Damage',false],
  ['3','59779','Armour and Evasion','+8 to Evasion Rating',true],
  ['4','10364','Attack Damage','10% increased Attack Damage',true],
  ['6','3936','Melee Damage','10% increased Melee Damage',true],
  ['8','13828','Evasion','+16 to Evasion Rating',false],
  ['9','59779','Armour and Evasion','+8 to Evasion Rating',true],
  ['10','10364','Attack Damage','10% increased Attack Damage',true],
  ['11','13855','Armour and Energy Shield','+5 to maximum Energy Shield',false],
  ['2','13828','Evasion','+16 to Evasion Rating',false]
 ];
 for(const [classId,id,name,stat,overridden] of firstSlots){
  await p.locator('#planner-choose').click();await p.locator('#planner-class').selectOption(classId);
  if(classId!=='1'){
   await p.getByText('Changing class clears all allocated passives and Attribute choices.',{exact:true}).waitFor();
   assert.equal(await p.locator('#planner-summary .planner-pick').count(),1,'do not clear before applying');
  }
  await p.locator('#planner-apply').click();
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),0,'applying different class clears the plan');
  const button=p.locator('#node').getByRole('button',{name,exact:true});
  assert(await button.count(),'start shows projected connected-node name');
  await search(id);
  assert.equal(await p.locator('#node h2').textContent(),name);
  assert.equal(await p.locator('#node').getByText('Class-specific effect at this position.').count(),Number(overridden));
  await p.locator('#node').getByText(stat,{exact:true}).waitFor();
  if(overridden)assert.equal(await p.locator('#node').getByRole('link',{name:'See this passive in the 1.0.1 text viewer'}).count(),0,'do not link to the wrong base effect');
  if(classId==='1'){
   await p.locator('#query').fill('Spell and Minion Damage');await p.locator('#query').press('Enter');
   assert(await p.locator('#results button').first().innerText().then(t=>t.startsWith(name)));
   await search('17973');
   assert.equal(await p.locator('#node h2').textContent(),'Class passive · Effect not listed');
   assert(await p.locator('#planner-allocate').isDisabled());
   assert.match(await p.locator('#planner-action-status').innerText(),/Connect this passive/);
   await search(id);
  }
  if(classId==='7')assert.equal(await p.locator('#node').getByText('Minions deal 10% increased Damage',{exact:true}).count(),0);
  await p.locator('#planner-allocate').click();
  const picked=p.locator('#planner-summary .planner-pick');
  await picked.getByText(stat,{exact:true}).waitFor();
  assert.equal(await picked.getByRole('button',{name:'Highlight '+name+' on map'}).count(),1);
 }
 for(const [classId,ascendancyId,id,stat] of [
  ['1','Witch2','8415','Skills gain a Base Life Cost equal to Base Mana Cost'],
  ['6','Warrior3','9988','Can only use a Normal Body Armour']
 ]){
  await p.locator('#planner-choose').click();await p.locator('#planner-class').selectOption(classId);
  await p.locator('#planner-ascendancy').selectOption(ascendancyId);
  await p.locator('#planner-apply').click();
  await search(id);
  await p.locator('#planner-action-status').getByText(/0 Ascendancy points/).waitFor();
  await p.locator('#planner-allocate').click();
  await p.locator('#planner-summary .planner-pick').getByText(stat,{exact:true}).waitFor();
  assert.match(await p.locator('#planner-summary .planner-facts').innerText(),/Ascendancy points\s+0/);
  if(ascendancyId==='Witch2'){
   await search('3165');await p.locator('#planner-allocate').click();
   await p.locator('#planner-summary .planner-facts').getByText('1 / 8 · 1.0 planning budget',{exact:true}).waitFor();
   await search(id);assert(await p.locator('#planner-refund').isDisabled());
   await search('3165');await p.locator('#planner-refund').click();
  }
  await search(id);await p.locator('#planner-refund').click();
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);
 }
 console.log('PASS',engine.name(),width,'all ten class starts; exact projected effects, disconnected pending passive, switching and two free Ascendancy entries');
 assert.equal(errors.length,0,errors.join('\n'));
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 console.log('PASS',engine.name(),width,'automatic startup, 503 retry, official options, starts, budgets, disconnected, alloc/refund, sidebar, inspect');
 await p.close();
 }}finally{await b.close();}
}
async function touch(){
 const b=await pw.chromium.launch(launch);
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const l=s=>p.locator(s);
  await p.goto(base);
  await l('#planner-class').waitFor();
  await l('#planner-class').selectOption('2');await l('#planner-apply').tap();
  await l('#query').fill('56651');await l('#query').press('Enter');await l('#results button').first().tap();
  assert.equal(await l('#planner-summary .planner-pick').count(),0,'touch search should not allocate');
  const shade=await l('#map').evaluate(canvas=>{
    const {width,height}=canvas;const c=canvas.getContext('2d');
    return Array.from(c.getImageData(width/2-13,height/2-13,26,26).data).filter((v,i,d)=>i%4===0&&v===255&&d[i+1]===207&&d[i+2]===104).length;
  });
  await l('#map').scrollIntoViewIfNeeded();const box=await l('#map').boundingBox();
  await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  assert.equal(await l('#node h2').textContent(),'Projectile Damage');
  assert.equal(await l('#map').getAttribute('data-mode'),'allocate');
  await l('#planner-summary details[data-key=picked] summary').click();
  await l('#planner-summary').getByText('Projectile Damage',{exact:true}).first().waitFor();
  await p.waitForFunction(()=>{const c=document.querySelector('#map'),ctx=c.getContext('2d'), d=ctx.getImageData(c.width/2-13,c.height/2-13,26,26).data; for(let i=0;i<d.length;i+=4){if(d[i]===255&&d[i+1]===207&&d[i+2]===104)return true;}return false;});
  // An allocated circular ring reaches each diagonal near radius 11;
  // an inscribed square/diamond leaves these four areas empty.
  await p.waitForFunction(()=>{
    const c=document.querySelector('#map'),ctx=c.getContext('2d'),cx=Math.floor(c.width/2),cy=Math.floor(c.height/2);
    return [[-8,-8],[-8,8],[8,-8],[8,8]].every(([x,y])=>{
      const d=ctx.getImageData(cx+x-1,cy+y-1,3,3).data;
      for(let i=0;i<d.length;i+=4)if(d[i]===255&&d[i+1]===207&&d[i+2]===104)return true;
      return false;
    });
  });
  assert.equal(shade,0);
  console.log('PASS Chromium touch emulation search inspects, active stationary tap allocates, gold circular ring canvas pixels visible');
 }finally{await b.close();}
}
(async()=>{await run(pw[engineName]);if(engineName==='chromium')await touch()})().catch(e=>{console.error(e);process.exitCode=1});
