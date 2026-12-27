'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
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
   const item=await open('unique:riptide:regular');
   const profile=item.locator('[data-current-weapon-tooltip="1.0.0b"]');
   const hold=profile.locator('[data-item-riptide-equip-level-hold]');
   await hold.waitFor();
   assert.equal(await hold.count(),1);
   assert.deepEqual(await profile.locator('[data-item-weapon-equip] :is(dt,dd)').allTextContents(),
    ['Strength required','29','Dexterity required','71','Intelligence required','50']);
   assert.match(await hold.innerText(),/^Required level unclear\. Check the required level on the item before buying\. Level 51:.*Vaal.*Mobalytics.*Level 65:.*PoE2DB/s);
   assert.match(await hold.innerText(),/1\.0\.0b game data, 51 is the base drop level; neither the base nor the Unique lists a required equip level\./);
   assert.deepEqual(await hold.locator('a').evaluateAll(links=>links.map(a=>a.href)),[
    'https://vaal.tools/uniques/riptide/','https://mobalytics.gg/poe-2/database/weapons/riptide','https://poe2db.tw/us/Riptide']);
   const granted=profile.locator('[data-item-weapon-granted] li');
   assert.equal(await granted.count(),1);
   assert.equal(await granted.evaluate(node=>node.firstChild.textContent),"Tasalio's Charge");
   const displayed=granted.locator('[data-item-reported-grant-level="tasalio_s_charge"]');
   assert.equal(await displayed.count(),1);
   assert.match(await displayed.innerText(),/^Reported skill level: 15\. The item data does not give a fixed skill level\./);
   assert.deepEqual(await displayed.locator('a').evaluateAll(links=>links.map(a=>a.href)),[
    'https://poe2db.tw/us/Riptide','https://mobalytics.gg/poe-2/database/weapons/riptide']);
   assert.equal(await item.locator('[data-item-reported-grant-level]').count(),1);
   assert.match(await profile.locator('[data-item-weapon-native]').innerText(),/Adds \(118–138\) to \(212–242\) Cold Damage/);
   assert.match(await profile.locator('[data-item-weapon-implicit]').innerText(),/Ancestrally Boosted, no more than once every 6 seconds/);
   assert.equal(await item.locator('[data-item-before-comparison],[data-item-historical-ranges]').count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const ordinary=await open('base:seaglass-spear:regular');
   await ordinary.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await ordinary.locator('[data-item-riptide-equip-level-hold],[data-current-weapon-tooltip]').count(),0);
   const neighbor=await open('unique:spire-of-ire:regular');
   await neighbor.locator('[data-item-weapon-equip]').waitFor();
   assert.equal(await neighbor.locator('[data-item-riptide-equip-level-hold]').count(),0);
   assert.equal(await neighbor.locator('[data-item-weapon-equip] dd').first().innerText(),'61');
   await page.close();
   console.log('PASS',engine,width,'Riptide level evidence split, same attributes, native and ordinary/neighbor controls');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
