'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['benevolence','benevolence','Tear Through Reality','tear_through_reality','Tear_Through_Reality',
  /normally dashes.*hits them.*In Ready Stance.*Ignites enemies like a hit.*tear itself does not hit.*4-second base cooldown/,/all attacks|Mana|Level/i],
 ['riptide','riptide',"Tasalio's Charge",'tasalio_s_charge','Tasalios_Charge',
  /cannot Freeze on the lunge.*already Frozen enemy.*consume its Freeze.*within 3 m.*Cold explosion.*2[.]3 m base radius.*cannot be Ancestrally Boosted/,/Required level|Mana|Level 15/i],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const open=async id=>{
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    return page.locator('[id="item-panel-'+id+'"]');
   };
   for(const [key,item,skill,slug,db,pattern,excluded] of cases){
    const pane=await open('unique:'+key+':regular');
    const profile=pane.locator('[data-current-weapon-tooltip="1.0.0b"],[data-current-projected-tooltip="1.0.0b"]');
    const note=profile.locator('[data-item-manual-weapon-skill="'+slug+'"]');
    await note.waitFor();
    assert.equal(await note.count(),1);
    assert.match(await note.innerText(),pattern);
    assert.doesNotMatch(await note.innerText(),excluded);
    assert.deepEqual(await note.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/skills/'+slug+'/','https://poe2db.tw/us/'+db]);
    assert.equal(await profile.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+item+'/');
    const grant=profile.locator('[data-item-weapon-granted] li');
    assert.deepEqual(await grant.evaluateAll(nodes=>nodes.map(node=>node.firstChild.textContent)),[skill]);
    const report=grant.locator('[data-item-reported-grant-level]');
    if(key==='riptide'){
     assert.equal(await report.count(),1);
     assert.equal(await report.getAttribute('data-item-reported-grant-level'),'tasalio_s_charge');
     assert.match(await report.innerText(),/^Reported skill level: 15\. The raw item record does not give this skill a fixed level\./);
     assert.deepEqual(await report.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
      'https://poe2db.tw/us/Riptide','https://mobalytics.gg/poe-2/database/weapons/riptide']);
    }else assert.equal(await report.count(),0);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill]').count(),0);
    if(key==='riptide'){
     assert.match(await profile.locator('[data-item-weapon-implicit]').innerText(),/Strikes are Ancestrally Boosted, no more than once every 6 seconds/);
     assert.equal(await profile.locator('[data-item-riptide-equip-level-hold]').count(),1);
    }
    if(key==='benevolence')assert.match(await pane.locator('[data-current-item-reference]').innerText(),/Only while dual wielding Swords/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const sable=await open('unique:sable-edge:regular');
   const ref=sable.locator('[data-current-item-reference]');
   const hunger=ref.locator('[data-item-exact-linked-skill="feasting_blade"]');
   await hunger.waitFor();
   assert.match(await hunger.innerText(),/While Feasting Blade is active.*instead of healing.*spends the Tithe for 10 seconds.*Blood-Soaked.*Vampirically Boosting your Strike skills/);
   assert.doesNotMatch(await hunger.innerText(),/9900|8000|1%|all attacks/);
   assert.equal(await hunger.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Blood_Harvest');
   assert.equal(await ref.getByRole('link',{name:'Feasting Blade ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/feasting_blade/');
   assert.match(await ref.locator('dd').first().innerText(),/Persistent item skill/);
   const regular=await open('base:seaglass-spear:regular');
   await regular.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await regular.locator('[data-item-manual-weapon-skill],[data-item-exact-linked-skill]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'three exact conditional weapon payoffs and separate raw/native/baseline');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
