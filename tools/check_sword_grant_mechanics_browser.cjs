'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['agnar','agnar','Fangs of Agnar','fangs_of_agnar','Fangs_of_Agnar',
  /two swings.*walls of Ice Crystals.*swings convert 50%.*finishing slam has a 5 m impact radius.*destroys Ice Crystals.*converts 70% of its own Physical/,/Bleeding|100%|Runemastered/],
 ['makoto','makoto','Level 15 Perfect Draw','perfect_draw','Perfect_Draw',
  /up to 2[.]5 seconds.*block hits.*Parried on attackers.*Perfect Timing.*slash.*Missing the timing.*8-second base cooldown/,/0[.]3 second|life cost|Chaos conversion/i],
 ['elysium','elysium','Siege of Sands','siege_of_sands','Siege_of_Sands',
  /one Sand Mirage per stage uses Sand Dash.*Hits from either attack.*Wind Blades.*stored 250% more damage/,/[5-9]–[5-9] Stages|Parry|Runemastered/],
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
   for(const [key,item,skill,slug,db,pattern,exclude] of cases){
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
    assert.equal(await profile.locator('[data-item-weapon-granted]').getByText(key==='agnar'?'Level 3 Fangs of Agnar':skill,{exact:true}).count(),1);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill],[data-named-forge-outcomes] [data-item-manual-weapon-skill]').count(),0);
    if(key==='agnar'){
      assert.equal(await pane.locator('[data-named-forge-outcomes]').count(),1);
      assert.match(await pane.locator('[data-named-forge-outcomes]').textContent(),/Fangs of Agnar inflicts Bleeding/);
    }
    if(key==='elysium'){
     assert.match(await pane.locator('[data-current-item-reference]').innerText(),/Only while dual wielding Swords/);
     const observed=profile.locator('[data-item-sword-grant-proof]');
     assert.match(await observed.innerText(),/Example item tooltips show level 8/);
     assert.deepEqual(await observed.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
      'https://mobalytics.gg/poe-2/database/weapons/elysium','https://poe2db.tw/us/Elysium','https://poe2k.com/db/uniques/elysium']);
     assert.equal(await observed.getByRole('link',{name:'PoE2k level 16 example ↗'}).count(),1);
     assert.doesNotMatch(await profile.locator('[data-item-weapon-granted]').innerText(),/Level 8 Siege of Sands/);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const baseSword=await open('base:cursed-blade:regular');
   await baseSword.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await baseSword.locator('[data-item-manual-weapon-skill]').count(),0);
   const sickle=await open('base:sickle-sword:regular');
   await sickle.getByText(/25% increased melee Strike range with this weapon/i).first().waitFor({state:'visible'});
   assert.doesNotMatch(await sickle.innerText(),/Siege of Sands|level 16 example/);
   assert.equal(await sickle.locator('[data-item-sword-grant-proof]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'three exact Sword grants, existing levels, forged-copy and ordinary separation');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
