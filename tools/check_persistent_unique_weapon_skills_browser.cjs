'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ["spiteful-floret","spiteful_floret","Sanguine Revelry","sanguine_revelry","Sanguine_Revelry","Persistent item skill",
  /hitting a Bleeding enemy.*once every 2 seconds.*Killing a Bleeding enemy can also.*last 8 seconds.*Rage and recover Life based on your current Rage/,/guaranteed|5–9|1–1\.5%|Level/],
 ["sylvan-s-effigy","sylvan_s_effigy","Azmerian Wolf","azmerian_wolf","Azmerian_Wolf","Persistent item skill",
  /Command your Azmerian Wolf.*Eternal Hunt.*7 spirit wolves.*8 seconds.*Maim.*15-second base cooldown/,/Mana|1000%|Level/],
 ["periphery","periphery","Azmerian Swarms","azmerian_swarms","Azmerian_Swarms","Persistent item skill",
  /killing an enemy with an Elemental Ailment.*affected Rare or Unique enemy has a 10% chance.*10 seconds.*base limit of 8.*1 Faerie Fire on hit/,/Spirit cost|12–30%|Level/],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const open=async key=>{
    const id='unique:'+key+':regular';
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    return page.locator('[id="item-panel-'+id+'"]');
   };
   for(const [key,source,name,slug,db,role,expected,excluded] of cases){
    const pane=await open(key);
    const box=pane.locator('[data-current-item-reference]');
    const detail=box.locator('[data-item-exact-linked-skill="'+slug+'"]');
    await detail.waitFor();
    assert.equal(await pane.locator('[data-item-exact-linked-skill]').count(),1,key);
    assert.match(await detail.innerText(),expected,key); assert.doesNotMatch(await detail.innerText(),excluded,key);
    assert.equal(await detail.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+db);
    assert.equal(await box.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+source+'/');
    const skill=box.getByRole('link',{name:name+' ↗',exact:true});
    assert.equal(await skill.getAttribute('href'),'https://vaal.tools/skills/'+slug+'/');
    assert.equal(await skill.locator('xpath=../following-sibling::dd[1]').innerText(),role);
    if(key==='sylvan-s-effigy')assert.equal(await box.getByRole('link',{name:'Discipline ↗',exact:true}).count(),1);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-exact-linked-skill]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key);
   }
   for(const key of ['hysseg-s-claw','the-watcher-in-the-dark','ashcaller']){
    const pane=await open(key);
    await pane.locator('[data-current-item-reference]').waitFor();
    assert.equal(await pane.locator('[data-item-exact-linked-skill]').count(),0,key);
   }
   await page.close();
   console.log('PASS',engine,width,'three source-backed persistent weapon grants, old/current and neighbor exclusions');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
