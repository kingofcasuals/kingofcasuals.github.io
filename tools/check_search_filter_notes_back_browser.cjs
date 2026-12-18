'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const sizes=process.argv[3]?[+process.argv[3]]:[320,1920];
const opener='#page-search-roadmap.active a[href="#item-filter-1-0"]';
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of sizes){
   const page=await browser.newPage({viewport:{width,height:width===320?568:900},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   try{
    await page.goto(base+'#page=search-roadmap');
    const query=page.locator('#search-global'),link=page.locator(opener);
    const history=page.locator('#page-p100.active #item-filter-1-0');
    const checkReturn=async()=>{
     await link.waitFor();await page.waitForFunction(sel=>document.activeElement.matches(sel),opener);
     assert.equal(await query.inputValue(),'Arc');
     await page.waitForFunction(sel=>{
      const el=document.querySelector(sel);
      return [...el.getClientRects()].some(r=>el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
     },opener);
    };
    await query.fill('Arc');await link.press('Enter');await history.waitFor();
    assert.equal(new URL(page.url()).hash,'#item-filter-1-0');
    assert.match(await history.locator('summary').innerText(),/^1\.0 loot filter: item names and classes/);
    assert.match(await history.innerText(),/not loot rules or an item stat table/);
    assert.equal(await history.getByRole('link',{name:/Source: GGG/}).getAttribute('href'),'https://pathofexile2.com/news/1420');
    await page.goBack();await checkReturn();
    await page.keyboard.press('Tab');
    const next=await page.evaluateHandle(()=>document.activeElement);
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,180)));
    assert.ok(await next.evaluate(el=>el===document.activeElement&&!el.matches('#page-search-roadmap.active a[href="#item-filter-1-0"]')));
    await next.dispose();
    await page.goForward();await history.waitFor();
    assert.equal(new URL(page.url()).hash,'#item-filter-1-0');
    await page.goBack();await checkReturn();
    await link.click();await history.waitFor();await page.goBack();await link.waitFor();
    assert.equal(await query.inputValue(),'Arc');
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,180)));
    assert.equal(await link.evaluate(el=>el===document.activeElement),false);
    console.log('PASS',engine,width,'exact keyboard opener, query, Forward, moved-focus and pointer control');
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
