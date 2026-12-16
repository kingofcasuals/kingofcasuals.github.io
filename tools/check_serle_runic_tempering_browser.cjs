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
   const card=await open('unique:serle-s-grit:regular');
   const ref=card.locator('[data-current-item-reference]');
   const context=ref.locator('[data-item-serle-runic-tempering]');
   await context.waitFor();
   assert.equal(await context.count(),1);
   assert.match(await context.innerText(),/build up to 4 Runic Plates.*while you have plates, you take 10% less damage from hits.*1\.9 m of the attacker.*once every 0\.4 seconds.*one plate after every 5 backlashes.*5-second base cooldown/i);
   assert.equal(await context.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Runic_Tempering');
   const skill=ref.getByRole('link',{name:'Runic Tempering ↗',exact:true});
   assert.equal(await skill.getAttribute('href'),'https://vaal.tools/skills/runic_tempering/');
   assert.equal(await skill.locator('xpath=../following-sibling::dd[1]').innerText(),'Item cast');
   const native=card.locator('[data-current-weapon-tooltip="1.0.0b"]');
   assert.equal(await native.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/serle_s_grit/');
   assert.equal(await native.getByText('(40–50) to (80–100) added Physical Thorns damage per Runic Plate',{exact:true}).count(),1);
   assert.doesNotMatch(await context.innerText(),/level|mana|0\.5\.5|per plate/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const rune=await open('socketable:legacy-of-serle-s-grit:regular');
   await rune.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await rune.locator('[data-item-serle-runic-tempering]').count(),0);
   assert.equal(await rune.getByRole('link',{name:'Runic Tempering ↗',exact:true}).count(),0);
   await page.close();
   console.log('PASS',engine,width,'Serle’s Grit: scoped item cast, plate mechanics, separate per-plate item roll and Legacy Rune');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
