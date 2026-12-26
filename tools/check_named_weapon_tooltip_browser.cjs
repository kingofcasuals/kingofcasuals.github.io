'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const profiles=require('../docs/poe2/data/item-current-weapon-tooltips.json').profiles;
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const samples=(process.env.GUIDE_TEST_WEAPONS||'aegis-aurora,ako-s-answer,death-s-harp,font-of-power,the-sentry,winter-s-bite').split(',');
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const slug of samples){
  const id='unique:'+slug+':regular',data=profiles[id];assert.ok(data,id);
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const err=[];p.on('pageerror',e=>err.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.getByRole('region',{name:data.name+' item details',exact:true});
   const shell=pane.locator('[data-current-weapon-tooltip="1.0.0b"]');await shell.waitFor({timeout:22000});
   assert.equal(await shell.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),data.primary_source);
   if(slug==='winter-s-bite'){
    const corroboration=pane.locator('[data-unique-roll-source][data-weapon-legacy-corroboration]');
    assert.equal(await corroboration.innerText(),'Matching 1.0 rolls · PoE2DB ↗');
    assert.equal(await corroboration.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Winter%27s%20Bite');
    const hold=shell.locator('[data-starter-weapon-level-hold]');
    assert.equal(await hold.count(),1,id);
    assert.match(await hold.innerText(),/Equip level unknown\. Level 1 is the base’s drop level\./);
    assert.equal(await hold.getByRole('link',{name:'Exact item and base data ↗',exact:true}).getAttribute('href'),data.primary_source+'#:~:text=2121');
    assert.equal(await shell.locator('[data-item-weapon-equip]').count(),0,id);
   }else assert.equal(await shell.locator('[data-item-weapon-equip] dd').first().innerText(),String(data.equip.level));
   const harp=slug==='death-s-harp';
   assert.deepEqual(await shell.locator('[data-item-weapon-native] li').allTextContents(),
    harp?[...data.native,'Projectile Attacks with this weapon advance Death’s Chords']:data.native,id);
   const chords=shell.locator('[data-deaths-harp-chords]');
   assert.equal(await chords.count(),harp?1:0,id);
   if(harp)assert.deepEqual(await chords.locator('li').allTextContents(),[
    'Hits inflict Bleeding.','Hits Impale.','Hits always Critically Hit.','Leech 100% of Hit damage as Life.',
    'Arrows Pierce all targets.','Gain 2 Reaper’s Touch.','Gain all six earlier Chord effects.'
   ],id);
   assert.deepEqual(await shell.locator('[data-item-weapon-implicit] li').allTextContents(),data.implicits);
   assert.deepEqual(await shell.locator('[data-item-weapon-granted] li').allTextContents(),data.grants.filter(x=>!data.existing_grant_names.includes(x)));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(err,[]);
   console.log('PASS',engine,width,id);
  }finally{await p.close();}
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
