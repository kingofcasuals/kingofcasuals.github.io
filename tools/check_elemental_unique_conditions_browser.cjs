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
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill]').count(),0);
    assert.match(await pane.innerText(),keep);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const key of ['double-vision','nightfall','the-last-lament']){
    const pane=await open('unique:'+key+':regular');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-manual-weapon-skill=infernal_step],[data-item-manual-weapon-skill=arctic_cyclone],[data-item-manual-weapon-skill=blazing_vortex]').count(),0);
   }
   await page.close();
   console.log('PASS',engine,width,'three exact elemental skill conditions, separate native and older items');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
