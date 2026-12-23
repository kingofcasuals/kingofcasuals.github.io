'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['penance','penance','Load Graven Stakes','graven_stakes','Graven_Stakes',
  /5 bolts per clip.*cannot be manually reloaded.*pierce Normal and Magic enemies.*1 Impale per Power of the target.*final target or the ground.*after 2 seconds/,/mana|crit|Pierces Rare/i,/Enemies killed with this Weapon explode/],
 ['windripper','windripper','Perfect Squall','perfect_squall','Perfect_Squall',
  /with Perfect Timing.*large squall.*impact or after 3 seconds.*5 smaller squalls.*touches a Whirlwind.*other skills.*consumes it.*additional, stronger/,/31–60%|Mana|level/i,/Greatbow/],
 ['fairgraves-curse','fairgraves_curse','Phantasmal Arrow','phantasmal_arrow','Phantasmal_Arrow',
  /lands and explodes after 1[.]5 seconds.*explosion Ignites an enemy.*Ignites nearby enemies.*arrow converts 20%.*explosion converts 100% of its own Physical damage to Fire/,/75–100%|Mana|level/i,/200–300%/],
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
   for(const [key,item,skill,slug,db,pattern,exclude,keep] of cases){
    const pane=await open('unique:'+key+':regular');
    const profile=pane.locator('[data-current-weapon-tooltip="1.0.0b"],[data-current-projected-tooltip="1.0.0b"]');
    const note=profile.locator('[data-item-manual-weapon-skill="'+slug+'"]');
    await note.waitFor();
    assert.equal(await note.count(),1);
    assert.match(await note.innerText(),pattern);
    assert.doesNotMatch(await note.innerText(),exclude);
    assert.deepEqual(await note.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/skills/'+slug+'/','https://poe2db.tw/us/'+db]);
    assert.equal(await profile.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+item+'/');
    const grants=profile.locator('[data-item-weapon-granted]');
    if(key==='windripper'){
     const reported=grants.locator('li:has(> [data-item-reported-grant-level="perfect_squall"])');
     assert.equal(await reported.count(),1,key);
     assert.equal(await reported.evaluate(li=>li.firstChild.textContent),skill,key);
     assert.match(await reported.innerText(),/Reported skill level: 14\./,key);
    }else assert.equal(await grants.getByText(skill,{exact:true}).count(),1,key);
    const range=profile.locator('[data-item-projected-grant-range="graven_stakes"]');
    if(key==='penance'){
     assert.equal(await range.count(),1);
     assert.match(await range.innerText(),/levels 1–20 in the 1\.0\.0c item data.*isn’t confirmed/);
     assert.equal(await range.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/penance/');
    }else assert.equal(await profile.locator('[data-item-projected-grant-range]').count(),0);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill]').count(),0);
    assert.match(await pane.innerText(),keep);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const key of ['double-vision','nightfall','the-last-lament']){
    const pane=await open('unique:'+key+':regular');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-manual-weapon-skill=graven_stakes],[data-item-manual-weapon-skill=perfect_squall],[data-item-manual-weapon-skill=phantasmal_arrow]').count(),0);
   }
   const ordinary=await open('base:conscripted-instrument:regular');
   await ordinary.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await ordinary.locator('[data-item-projected-grant-range]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/Load Graven Stakes/);
   await page.close();
   console.log('PASS',engine,width,'three exact projectile grant mechanisms and no cross-item leaks');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
