const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850}});
   page.setDefaultTimeout(8000);
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await page.goto(base+'#page=search-roadmap');
   const search=page.locator('#page-search-roadmap.active');
   const query=search.locator('#search-global');
   await query.fill('Legacy of a Worthy Foe');
   const renamed=search.locator('#container-global [data-eid="p100-gear-rune-eyes-of-the-runefather"]');
   const title=renamed.locator('.entry-main .e-ent').filter({hasText:/^Legacy of Eyes of the Runefather/});
   await title.waitFor({state:'attached'});
   // A content-visibility:auto row can have a box while its offscreen text is skipped.
   await title.scrollIntoViewIfNeeded();
   await title.waitFor({state:'visible'});
   assert.equal(await title.evaluate(el=>el.firstChild.textContent),'Legacy of Eyes of the Runefather');
   await page.waitForFunction(()=>document.querySelector(
     '#page-search-roadmap.active #container-global [data-eid="p100-gear-rune-eyes-of-the-runefather"] .entry-main .e-ent'
   )?.innerText.startsWith('Legacy of Eyes of the Runefather'));
   assert.match(await title.innerText(),/^Legacy of Eyes of the Runefather/);
   assert.equal(await query.inputValue(),'Legacy of a Worthy Foe');
   await page.goto(base+'#p100-gear-rune-kingsguard');
   const kings=page.locator('.page-view.active [data-eid="p100-gear-rune-kingsguard"].highlight');
   await kings.scrollIntoViewIfNeeded();
   await kings.getByText(/existing items are unaffected/i).first().waitFor();
   assert.match(await kings.innerText(),/existing items are unaffected/i);
   await page.goto(base+'#p100-gear-rune-the-blood-thorn');
   const thorn=page.locator('.page-view.active [data-eid="p100-gear-rune-the-blood-thorn"].highlight');
   await thorn.scrollIntoViewIfNeeded();
   await thorn.getByText(/10 to 17 Physical Damage/).first().waitFor();
   assert.match(await thorn.innerText(),/10 to 17 Physical Damage/);
   assert.match(await thorn.innerText(),/Bonded Modifier/);
   assert.ok(await thorn.getByRole('link',{name:/patch note/}).count()>0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.close();
   console.log('PASS',width,'renamed rune search, separate Kingsguard rune and exact Blood Thorn notes');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
