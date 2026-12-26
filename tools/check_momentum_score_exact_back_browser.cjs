'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[667,375],[960,480],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900&&e!=='firefox',reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  await p.goto(home+'#page=analytics');
  const lab=p.locator('#momentum-lab'),chart=p.locator('#chart-ascendancy');
  await lab.locator('summary').first().press('Enter');await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  await chart.locator('a').first().waitFor();
  const nerf=lab.locator('#sl-nerf'),setNerf=lab.getByRole('button',{name:'Set nerf weight to −24',exact:true});
  const otherWeights=()=>lab.locator('input[type="range"]:not(#sl-nerf)').evaluateAll(xs=>xs.map(x=>x.value));
  const snapshotChart=()=>chart.evaluate(x=>x.innerHTML);
  for(const start of [-16,-30]){
   if(start===-30)await nerf.press('Home');
   assert.equal(await nerf.inputValue(),String(start));
   const rest=await otherWeights(),beforeChart=await snapshotChart();
   await setNerf.press('Enter');
   assert.equal(await nerf.inputValue(),'-24');
   assert.equal(await lab.locator('#val-nerf').innerText(),'-24');
   assert.match(await lab.locator('#liveFormulaReadout').innerText(),/NERF -24/);
   assert.deepEqual(await otherWeights(),rest);
   assert.notEqual(await snapshotChart(),beforeChart);
  }
  await lab.getByRole('button',{name:'Reset to defaults',exact:true}).press('Enter');
  const exists=()=>p.evaluate(()=>Object.hasOwn(history.state||{},'momentumClassOrigin'));
  const owns=x=>x.evaluate(n=>n===document.activeElement);
  const read=()=>p.evaluate(()=>{
   const n=document.activeElement,r=n.getBoundingClientRect();
   return {id:n.getAttribute('aria-label'),y:scrollY,hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
      open:document.querySelector('#momentum-lab').open};});
  const settled=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const returnPath=async hash=>{
   await p.locator('#page-classes.active').waitFor();assert.equal(new URL(p.url()).hash,hash);
   await p.goBack({waitUntil:'commit'});await p.locator('#page-analytics.active').waitFor();await settled();
  };
  // Independently computed from the exact recorded timelines and default weights.
  assert.deepEqual(await chart.locator("a[data-momentum-ascendancy]").evaluateAll(as=>as.map(a=>[a.dataset.momentumAscendancy,Number(a.getAttribute("aria-label").match(/score (\d+) out of 100/)[1])])),[["Blood Mage",100],["Infernalist",100],["Acolyte of Chayula",97],["Titan",89],["Warbringer",88],["Ritualist",85],["Shaman",85],["Smith of Kitava",82],["Chronomancer",81],["Disciple of Varashta",74],["Oracle",74],["Gemling Legionnaire",72],["Stormweaver",68],["Tactician",64],["Deadeye",61],["Pathfinder",61],["Amazon",59],["Invoker",55],["Spirit Walker",53],["Lich",26],["Martial Artist",26],["Witchhunter",21]]);
  for(const [name,score] of [['Stormweaver',68],['Chronomancer',81],['Disciple of Varashta',74]])
   assert.equal(await chart.locator('a[data-momentum-ascendancy='+JSON.stringify(name)+']').getAttribute('aria-label'),name+' patch history; score '+score+' out of 100');
  for(const [name,next] of [["Stormweaver","Tactician"],["Chronomancer","Disciple of Varashta"],["Acolyte of Chayula","Titan"]]){
   const link=chart.locator('a[aria-label^="'+name+' patch history;"]');
   await lab.getByRole('button',{name:'Set nerf weight to −24'}).focus();
   for(let i=0;i<27&&!await owns(link);i++)await p.keyboard.press('Tab');
   assert.equal(await owns(link),true,name);await settled();
   const before=await read(),href=await link.getAttribute('href');assert.equal(before.hit,true,name);
   await p.keyboard.press('Enter');await returnPath(href);
   const after=await read();
   assert.equal(after.id,before.id,name);assert.equal(after.hit,true,name);assert.equal(after.open,true,name);
   assert.ok(Math.abs(before.y-after.y)<=1.5,JSON.stringify({name,before,after}));
   await p.keyboard.press('Tab');assert.ok((await read()).id?.startsWith(next+' patch history;'),name);
  }
  if(width!==960)for(const kind of ['pointer','class-group']){
   const link=chart.locator('a[aria-label^="Stormweaver patch history;"]');
   await link.focus();await p.keyboard.press('Enter');await returnPath('#cls-sorceress');
   assert.equal(await owns(link),true);assert.equal(await exists(),true);
   let destination='#cls-sorceress';
   if(kind==='pointer'){const bar=link.locator('rect').first();if(width<900)await bar.tap();else await bar.click();}
   else{const plain=p.locator('#momentum-changes-list a[data-momentum-change="Stormweaver"]');
    destination='#asc-history-cls-sorceress-Stormweaver';
    await plain.locator('xpath=ancestor::details').locator('summary').press('Enter');await plain.press('Enter');}
   await returnPath(destination);assert.equal(await exists(),false,kind);assert.equal(await owns(link),false,kind);
  }
  await p.close();console.log('PASS',e,width,'exact score Back with shared destinations; keyboard successor preserved');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
