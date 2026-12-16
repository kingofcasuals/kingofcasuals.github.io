'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
(async()=>{
 const browser=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [name,count] of [['mageblood',14],['darkness-enthroned',5],['byrnabas',2]]){
   const page=await browser.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
   try {
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent('unique:'+name+':regular'),{waitUntil:'commit'});
    const current=page.locator('[data-current-named-belt-variants]'), summary=current.locator('summary');
    await current.waitFor({timeout:20000});
    assert.ok(await current.evaluate(el=>{
     const older=el.parentElement.querySelector(':scope > [data-item-historical-source-block]');
     return older && (el.compareDocumentPosition(older)&Node.DOCUMENT_POSITION_FOLLOWING);
    }),name+' current variants above the archive');
    assert.equal(await current.getAttribute('open'),null);
    if(name==='byrnabas'){
     await page.locator('[data-byrnabas-variant-jump]').press('Enter');
     assert.ok(await summary.evaluate(el=>el===document.activeElement));
    }else await summary.press('Enter');
    assert.notEqual(await current.getAttribute('open'),null);
    assert.equal(await current.locator('dt').count(),count);
    console.log('PASS',e,width,name);
   } finally {await page.close();}
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
