'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ["brutus-lead-sprinkler","brutus_lead_sprinkler","Molten Shower","molten_shower","Molten_Shower","Triggered effect",
  /4 projectiles.*1 m radius.*80% of its Physical damage to Fire.*0\.25-second base cooldown/,/3 uses|6 uses|5% chance|Level/],
 ["mj-lner","mj_lner","Thundergod's Wrath","thundergod_s_wrath","Thundergods_Wrath","Triggered effect",
  /active, melee attack hits.*Only Lightning spells.*full Energy.*spends all its Energy.*10 Energy per 0\.1 seconds/,/3 Energy|Intelligence|Strength|Level/],
 ["ervig-s-ruin","ervig_s_cane","Fungal Terrain","fungal_terrain","Fungal_Terrain","Item cast",
  /8 seconds.*enemy contact.*Physical damage over time.*80% less damage.*other than you.*0\.5 seconds/,/No cost|Mana|5–8|15–24|Level/],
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
    if(key==='brutus-lead-sprinkler')assert.match(await pane.locator('[data-item-weapon-native]').innerText(),/Hits with this Weapon have 5% chance to Trigger Molten Shower per 25 Strength/);
    if(key==='ervig-s-ruin')assert.equal(await box.getByRole('link',{name:'Crushing Earth ↗',exact:true}).count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key);
   }
   for(const key of ['serle-s-grit','dusk-vigil','hysseg-s-claw']){
    const pane=await open(key);
    await pane.locator('[data-current-item-reference]').waitFor();
    assert.equal(await pane.locator('[data-item-exact-linked-skill]').count(),0,key);
   }
   await page.close();
   console.log('PASS',engine,width,'Brutus, Mjölner, Ervig exact skill roles + neighbor exclusions');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
