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
   const pane=await open('unique:deathrattle:regular');
   const details=pane.locator('[data-current-unique-profile]');
   const note=details.locator('[data-item-deathrattle-spell-conflict]');
   await note.waitFor();
   assert.match(await note.textContent(),/tooltip says 13–16% more.*raw 1\.0\.0b item text says 20–40% increased/);
   assert.deepEqual(await note.locator('a').evaluateAll(links=>links.map(a=>a.href)),[
    'https://vaal.tools/uniques/deathrattle/','https://poe2db.tw/us/Deathrattle#:~:text=more%20Spell%20Damage']);
   assert.deepEqual(await details.locator('li').allTextContents(),[
    '+(10–20) to maximum Energy Shield','+(5–10) to Intelligence',
    '20% chance for Energy Shield Recharge to start when you Kill an Enemy']);
   assert.equal(await pane.locator('[data-named-focus-level-held]').count(),1);
   assert.doesNotMatch(await details.innerText(),/Requires level 1|Equip requirements: level 1|54 Int|220 Verisium/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const baseFocus=await open('base:twig-focus:regular');
   await baseFocus.locator('[aria-live="polite"] a').first().waitFor({state:'attached'});
   assert.equal(await baseFocus.locator('[data-item-deathrattle-spell-conflict]').count(),0);
   const neighbor=await open('unique:the-eternal-spark:regular');
   await neighbor.locator('[data-current-unique-profile]').waitFor();
   assert.equal(await neighbor.locator('[data-item-deathrattle-spell-conflict]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'Deathrattle raw/display conflict, three unaffected stats, held level and base/other Focus controls');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
