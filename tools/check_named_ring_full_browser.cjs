'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-ring-native-full4.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const [id,proof] of [...Object.entries(rows),['unique:blackflame:regular',null]]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const panel=page.locator('[role=region][id^="item-panel-"]');await panel.waitFor({timeout:24000});
   const box=panel.locator('[data-named-ring-native]');
   if(!proof){
    await panel.locator('[data-reviewed-properties]').waitFor({timeout:24000});
    assert.equal(await box.count(),0);continue;
   }
   await box.waitFor({timeout:24000});
   if(proof.equipHold){
    assert.equal(await box.locator('.item-detail-requirements').count(),0);
    assert.doesNotMatch(await panel.innerText(),/\b(?:equip|base) requirements?:|\brequired level\b|\brequires: level\b/i);
   }else assert.equal(await box.locator('.item-detail-requirements').textContent(),'Equip requirements: level '+proof.level);
   assert.deepEqual(await box.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers']);
   assert.deepEqual(await box.locator('ul').nth(0).locator('li').allTextContents(),proof.implicit);
   assert.deepEqual(await box.locator('ul').nth(1).locator('li').allTextContents(),proof.explicit);
   assert.deepEqual(await box.locator('a').evaluateAll(links=>links.map(a=>a.href)),[proof.source,proof.corroboration,...(proof.equipProof?[proof.equipProof.source]:[])]);
   assert.equal(await panel.locator('[data-reviewed-properties],[data-unique-verified-facts]').count(),0);
   if(!['unique:icefang-s-orbit:regular','unique:venopuncture:regular'].includes(id))
    assert.equal(await panel.locator('[data-item-patch-change]').count(),0);
   if(id==='unique:seed-of-cataclysm:regular'){
    const comparison=panel.locator('[data-item-before-comparison]');
    assert.equal(await comparison.count(),1);
    assert.match(await comparison.textContent(),/30[^0-9]+50/);
    assert.ok(await comparison.locator('a[href^="https://pathofexile2.com/community/post/683"]').count());
   }
   console.log('PASS',e,width,id);
  } finally {await page.close();}
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
