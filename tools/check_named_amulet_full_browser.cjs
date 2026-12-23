'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-amulet-native-full3.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const [id,proof] of [...Object.entries(rows),['unique:andvarius:regular',null]]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const panel=page.locator('[role=region][id^="item-panel-"]');await panel.waitFor({timeout:24000});
   const box=panel.locator('[data-named-amulet-native]');
   if(!proof){
    await panel.locator('[data-named-ring-native]').waitFor({timeout:24000});
    assert.equal(await box.count(),0);continue;
   }
   await box.waitFor({timeout:24000});
   if(proof.equipHold){
    assert.equal(await box.locator('.item-detail-requirements').count(),0);
    assert.doesNotMatch(await panel.innerText(),/\b(?:equip|base) requirements?:|\brequired level\b|\brequires: level\b/i);
   }else assert.equal(await box.locator('.item-detail-requirements').textContent(),'Equip requirements: level '+proof.level);
   assert.deepEqual(await box.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers',...(proof.grants?.length?['Granted skill']:[])]);
   assert.deepEqual(await box.locator('ul').nth(0).locator('li').allTextContents(),proof.implicit);
   assert.deepEqual(await box.locator('ul').nth(1).locator('li').allTextContents(),proof.explicit);
   assert.deepEqual(await box.locator(':scope > .item-detail-source a').evaluateAll(xs=>xs.map(x=>x.href)),
    [proof.source,proof.corroboration,...(proof.equipWitness?[proof.equipWitness.source]:[])],id);
   const older=box.locator('[data-named-amulet-instill-history]');
   assert.equal(await older.count(),proof.instillHistory?1:0,id);
   if(proof.instillHistory)assert.equal(await older.locator('a').getAttribute('href'),proof.instillHistory.source,id);
   const lunaris=box.locator('[data-blessing-of-lunaris-timing]'),hasLunaris=id==='unique:the-everlasting-gaze:regular';
   assert.equal(await lunaris.count(),hasLunaris?1:0,id);
   const lunarisRange=box.locator('[data-gaze-lunaris-range]');
   assert.equal(await lunarisRange.count(),hasLunaris?1:0,id);
   if(hasLunaris){
    assert.match(await lunarisRange.innerText(),/Blessing of Lunaris: item data lists levels 1–20; the levels you can actually obtain are not confirmed/);
    assert.match(await lunaris.innerText(),/10-second buff.*20-second base cooldown.*2\.5-second base cooldown/s);
    assert.deepEqual(await lunaris.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),
     ['https://vaal.tools/skills/blessing_of_lunaris/','https://poe2db.tw/us/Blessing_of_Lunaris']);
   }
   if(proof.grants?.length)assert.deepEqual(await box.locator('ul').nth(2).locator('li').allTextContents(),proof.grants);
   assert.equal(await panel.locator('[data-unique-verified-facts],[data-item-patch-change]').count(),0);
   const remaining=panel.locator('[data-reviewed-properties]');
   const acquisition={
    'unique:the-pandemonius:regular':['Can drop from Xesht, We That Are One, the Breach boss.','The_Pandemonius'],
    'unique:xoph-s-blood:regular':['Can drop from Xesht, We That Are One, the Breach boss.','Xophs_Blood'],
    'unique:strugglescream:regular':['Delirium: Can drop from Kosis, The Revelation.','Strugglescream'],
   }[id];
   if(acquisition){
    assert.equal(await remaining.count(),1);
    const row=remaining.locator('[data-item-acquisition]');
    assert.equal(await row.count(),1);
    assert.equal(await row.evaluate(x=>x.firstChild.textContent.trim()),acquisition[0]);
    assert.equal(await row.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+acquisition[1]+'#:~:text=Dropped%20by');
    assert.deepEqual(await remaining.getByRole('heading').allTextContents(),['How to get it']);
    assert.equal(await remaining.locator('dt,dd,li').count(),0,id+' reviewed stats must not be duplicated');
   }else assert.equal(await remaining.count(),0);
   if(id==='unique:revered-resin:regular'||id==='unique:rondel-of-fragility:regular'){
    const comparison=panel.locator('[data-item-before-comparison]');
    assert.equal(await comparison.count(),1);
    const original=await comparison.textContent();
    assert.match(original,id.includes('revered')?/0\.17[^0-9]+0\.25/:/Old sign is negative|all elemental resistances/i);
    assert.ok(await comparison.locator('a[href^="https://pathofexile2.com/community/post/683"]').count());
   }
   console.log('PASS',e,width,id);
  } finally {await page.close();}
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
