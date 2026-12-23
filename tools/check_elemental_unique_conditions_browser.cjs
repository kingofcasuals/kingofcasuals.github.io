'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['oro-s-sacrifice','oro_s_sacrifice','Infernal Step','infernal_step','Infernal_Step',
  /grants 1 Sacrificial Flame, then deals 400 Fire damage to you per Flame.*teleports and strikes twice.*3 strikes per Flame.*15% more damage per Flame/,/maximum|Frenzy|resistance|0 Mana/i,/No Physical Damage/],
 ['shiversting','shiversting','Arctic Cyclone','arctic_cyclone','Arctic_Cyclone',
  /takes on an Elemental Ground Surface.*applies that surface’s debuff.*Starting in Blood or Sand Stance.*blood waves or sand disks for 6 seconds.*main spin converts 50%/,/Dual Wield|Mana|330%|Level/i,/Cannot be Frozen/],
 ['the-flame-of-hope','the_flame_of_hope','Blazing Vortex','blazing_vortex','Blazing_Vortex',
  /Fire damage over time and Hinders.*copies arrows, thrown spears, and crossbow bolts.*copied by another Vortex.*up to 6 m.*up to 15 seconds.*end sooner after copying/,/3–7 copies|Mana|level|Ignite damage/i,/Ignites you inflict deal Damage/,
 ],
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
    assert.equal(await profile.locator('[data-item-weapon-granted]').getByText(skill,{exact:true}).count(),1);
    const range=profile.locator('[data-item-projected-grant-range="arctic_cyclone"]');
    if(key==='shiversting'){
     assert.equal(await range.count(),1);
     assert.match(await range.innerText(),/levels 1–20 in the 1\.0\.0c item data.*isn’t confirmed/);
     assert.equal(await range.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/shiversting/');
    }else assert.equal(await profile.locator('[data-item-projected-grant-range]').count(),0);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill]').count(),0);
    assert.match(await pane.innerText(),keep);
    const reported=profile.locator('[data-item-reported-weapon-skill-level]');
    const expected={
     'oro-s-sacrifice':[13,['https://poe2db.tw/us/Oros_Sacrifice','https://mobalytics.gg/poe-2/database/weapons/oros-sacrifice'],'current-weapon-tooltip'],
     shiversting:[2,['https://mobalytics.gg/poe-2/database/weapons/shiversting','https://exile.codex-wiki.com/uniques/shiversting/'],'current-projected-tooltip'],
     'the-flame-of-hope':[12,['https://poe2db.tw/us/The_Flame_of_Hope','https://mobalytics.gg/poe-2/database/weapons/the-flame-of-hope'],'current-projected-tooltip'],
    }[key];
    if(expected){
     assert.equal(await reported.count(),1);
     assert.equal(await reported.getAttribute('data-item-reported-weapon-skill-level'),slug);
     assert.equal(await profile.getAttribute('data-'+expected[2]),'1.0.0b');
     assert.ok((await reported.innerText()).startsWith('Reported skill level: '+expected[0]+' · '));
     assert.deepEqual(await reported.locator('a').evaluateAll(as=>as.map(a=>a.href)),expected[1]);
    }else{assert.equal(await reported.count(),0);}
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-reported-weapon-skill-level]').count(),0);

    if(key==='the-flame-of-hope'){
     const patch=profile.locator('[data-item-patch-announcement="1.0.0c"]');
     assert.equal(await patch.count(),1);
     assert.match(await patch.innerText(),/Blazing Vortex cannot copy Returning Projectiles/);
     assert.equal(await patch.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const key of ['double-vision','nightfall','the-last-lament']){
    const pane=await open('unique:'+key+':regular');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-manual-weapon-skill=infernal_step],[data-item-manual-weapon-skill=arctic_cyclone],[data-item-manual-weapon-skill=blazing_vortex]').count(),0);
   }
   const wind=await open('unique:windripper:regular');
   await wind.locator('[data-item-manual-weapon-skill=perfect_squall]').waitFor();
   assert.equal(await wind.locator('[data-item-reported-weapon-skill-level=blazing_vortex]').count(),0);
   for(const key of ['bastard-sword','twilight-longsword','tribal-bow']){
    const pane=await open('base:'+key+':regular');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-reported-weapon-skill-level]').count(),0);
    assert.equal(await pane.locator('[data-item-projected-grant-range]').count(),0);
    assert.doesNotMatch(await pane.innerText(),/Arctic Cyclone|Infernal Step|Blazing Vortex/);
   }
   await page.close();
   console.log('PASS',engine,width,'three exact elemental skill conditions, separate native and older items');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
