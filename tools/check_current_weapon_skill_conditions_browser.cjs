'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ["double-vision","double_vision","Gemini Surge","gemini_surge","Gemini_Surge","Triggered effect · Triggers when you Reload.",
  /Non-melee projectile attacks with this crossbow.*end of their flight.*1\.6 m radius.*Cold and Fire Surges.*explosion’s Physical damage/,/15 seconds|10 Surges|Level/],
 ["viper-s-pledge","viper_s_pledge","Blood Sacrifice","blood_sacrifice","Blood_Sacrifice","Item cast · At level 10, Blood Sacrifice costs 25% of maximum Life to grant Blood Sacrament. · Levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. 1.0.0c grant source ↗ · Level 10 tooltip ↗",
  /Cast Blood Sacrifice to give up some of your Life and gain Blood Sacrament\. While it’s active,.*attack hits always inflict Bleeding.*Presence gain Corrupted Blood.*1 second longer per 100 Life sacrificed/,/8 seconds|40–130%|Level/],
 ["svalinn","svalinn","Cast on Block","cast_on_block","Cast_on_Block","Triggered effect · Gains 25 Energy on Block and triggers socketed Spells at full Energy.",
  /10 per 0\.1 seconds.*base cast time.*every socketed spell.*empties the Energy pool/,/Lightning only|Level/],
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
    if(key==='double-vision'){
     assert.equal(await pane.locator('[data-item-weapon-granted]').count(),0);
     assert.match(await pane.locator('[data-item-weapon-native]').innerText(),/On reload, alternate between gaining 2–6 Cold Surges and 2–6 Fire Surges/);
    }
    if(key==='viper-s-pledge'){
     assert.equal(await box.locator('[data-viper-blood-sacrifice-range]').getByRole('link',{name:'1.0.0c grant source ↗'}).getAttribute('href'),'https://vaal.tools/uniques/viper_s_pledge/');
     assert.equal(await box.locator('[data-viper-blood-sacrifice-range]').getByRole('link',{name:'Level 10 tooltip ↗'}).getAttribute('href'),'https://poe2db.tw/us/Vipers_Pledge');
     assert.doesNotMatch(await pane.locator('[data-current-weapon-tooltip]').innerText(),/Blood Sacrifice \(level 10\)/i);
     assert.match(await pane.locator('[data-item-weapon-granted]').innerText(),/Blood Sacrifice \(levels 1–20 in item data\)/);
    }
    if(key==='svalinn')assert.equal(await box.getByRole('link',{name:'Raise Shield ↗',exact:true}).count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key);
   }
   const sable=await open('sable-edge');
   const sableReference=sable.locator('[data-current-item-reference]');
   const feasting=sableReference.locator('[data-item-exact-linked-skill="feasting_blade"]');
   await feasting.waitFor();
   assert.equal(await sable.locator('[data-item-exact-linked-skill]').count(),1);
   assert.match(await feasting.innerText(),/Life Leech builds Blood Tithe instead of healing you.*10 seconds of Blood Harvest.*Boosting your Strike skills/);
   assert.equal(await feasting.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Blood_Harvest');
   assert.equal(await sableReference.getByRole('link',{name:'Feasting Blade ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/feasting_blade/');
   for(const key of ['spire-of-ire','ashcaller']){
    const pane=await open(key);
    await pane.locator('[data-current-item-reference]').waitFor();
    assert.equal(await pane.locator('[data-item-exact-linked-skill]').count(),0,key);
   }
   for(const [id,claim,ordinaryStat] of [['base:bloodletting-dagger:regular',/Blood Sacrifice|Blood Sacrament/,/Ambushing hits with this weapon apply Corrupted Blood equal to 21–37% of damage dealt/i],['base:covetous-blade:regular',/Feasting Blade|Blood Tithe/,/Leeches 15–20% of Physical damage as Life/i]]){
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const ordinary=page.locator('[id="item-panel-'+id+'"]');
    await ordinary.getByText(ordinaryStat).first().waitFor({state:'visible'});
    assert.doesNotMatch(await ordinary.innerText(),claim,id);
    assert.equal(await ordinary.locator('[data-viper-blood-sacrifice-range],[data-item-exact-linked-skill]').count(),0,id);
   }
   await page.close();
   console.log('PASS',engine,width,'Double Vision, Viper’s Pledge, Svalinn, Sable Edge exact current skill conditions + controls');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
