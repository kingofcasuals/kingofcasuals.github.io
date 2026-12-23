'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ["enezun-s-charge","enezun_s_charge","Volatile Dead","volatile_dead","Volatile_Dead","Base skill",
  /uses a corpse.*seeks enemies and Ignites within 1[.]5 m.*explodes after 5 seconds.*2[.]2 m/,/quality|always destroys|Level/i],
 ["cursecarver","cursecarver","Decompose","decompose","Decompose","Base skill",
  /consumes a corpse.*lasts 4 seconds at base.*Necrotic Poison.*as if it dealt Chaos damage equal to 10%.*maximum Life.*Detonator skills.*separate Fire blast/,/Level|on kill|Loss of Life/i],
 ["grasp-of-undeath","grasp_of_undeath","Raise Husk","raise_husk","Raise_Husk","Triggered effect · Triggers when the specified Spell’s Life removal kills a minion.",
  /leaves Poisoned Ground when it dies.*base duration is 20 seconds.*loses 6% of maximum Life per second.*Life loss accelerates/,/Recover|Level|every minion death/i],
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
    const skillRole=skill.locator('xpath=../following-sibling::dd[1]');
    const range=skillRole.locator('[data-named-caster-grant-range]');
    if(key==='enezun-s-charge'||key==='cursecarver'){
     assert.equal(await skillRole.evaluate(e=>e.firstChild.textContent),role);
     assert.equal(await range.count(),1);
     assert.equal(await range.getAttribute('data-named-caster-grant-range'),slug);
     assert.equal((await range.textContent()).trim(),'· 1.0.0c item data lists skill levels 1–20, not character level requirements. Which levels you can find isn’t confirmed. 1.0.0c grant source ↗');
     assert.equal(await range.getByRole('link',{name:'1.0.0c grant source ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+source+'/');
    }else{
     assert.equal(await range.count(),0,key);
     assert.equal(await skillRole.innerText(),role,key);
    }
    if(key==='enezun-s-charge')assert.match(await pane.locator('[data-item-weapon-native]').innerText(),/25% chance to not destroy Corpses/);
    if(key==='cursecarver')assert.match(await pane.locator('[data-item-weapon-native]').innerText(),/Lose 10 Life per enemy killed/);
    if(key==='grasp-of-undeath')assert.equal(await pane.locator('[data-item-weapon-granted]').getByText('Mana Drain',{exact:true}).count(),1);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-exact-linked-skill]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key);
   }
   for(const key of ['corpsewade','ashcaller']){
    const pane=await open(key);
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-exact-linked-skill=volatile_dead],[data-item-exact-linked-skill=decompose],[data-item-exact-linked-skill=raise_husk]').count(),0,key);
   }
   await page.goto(base+'#item='+encodeURIComponent('base:volatile-wand:regular'),{waitUntil:'domcontentloaded'});
   const regular=page.locator('[id="item-panel-base:volatile-wand:regular"]');
   await regular.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await regular.locator('[data-item-exact-linked-skill]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'death-related Wand skills, inherited/trigger roles, ordinary and same-skill Boots negatives');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
