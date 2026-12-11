const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await page.goto(base+'#page=search-roadmap');
   const query=page.locator('#search-global');
   await query.fill('Legacy of a Worthy Foe');
   const renamed=page.locator('#container-global [data-eid="p100-gear-rune-eyes-of-the-runefather"]');
   await renamed.waitFor();
   // Results use content-visibility:auto; bring the exact result into view before checking its rendered text.
   await renamed.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>document.querySelector('#container-global [data-eid="p100-gear-rune-eyes-of-the-runefather"]')?.innerText.includes('Legacy of Eyes of the Runefather'));
   assert.match(await renamed.innerText(),/Legacy of Eyes of the Runefather/);
   await page.goto(base+'#p100-gear-rune-kingsguard');
   const kings=page.locator('[data-eid="p100-gear-rune-kingsguard"].highlight');
   await kings.waitFor();
   assert.match(await kings.innerText(),/existing items are unaffected/i);
   await page.goto(base+'#p100-gear-rune-the-blood-thorn');
   const thorn=page.locator('[data-eid="p100-gear-rune-the-blood-thorn"].highlight');
   await thorn.waitFor();
   assert.match(await thorn.innerText(),/10 to 17 Physical Damage/);
   assert.match(await thorn.innerText(),/Bonded Modifier/);
   assert.ok(await thorn.getByRole('link',{name:/patch note/}).count()>0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.close();
   console.log('PASS',width,'renamed rune search, separate Kingsguard rune and exact Blood Thorn notes');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
