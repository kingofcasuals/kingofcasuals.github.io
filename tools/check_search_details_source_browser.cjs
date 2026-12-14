'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const examples=[
 ['sg-54597f30b9898a9e','From the 1.0 game files'],
 ['p020-sup-break-posture','Patch 0.2.0']
];
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:width===320?568:width===390?844:1080},reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(base)&&!['image','media','font'].includes(route.request().resourceType())?route.continue():route.abort());
   page.setDefaultTimeout(9000);
   await page.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const q=page.locator('#search-global');
   const results=page.locator('#container-global');
   await results.locator('.entry-row').first().waitFor();
   await q.fill('Break Posture');
   for(const [id,source] of examples){
    const row=results.locator('[data-eid="'+id+'"]');
    const toggle=row.getByRole('button',{name:'Details for Break Posture, '+source,exact:true});
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('aria-controls'),'entry-details-global-'+id);
    await toggle.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    if(id.startsWith('sg-'))await row.getByText('Supported Attack hits Daze enemies when they fully break the enemy’s Armour.',{exact:false}).first().waitFor();
    await page.goBack({waitUntil:'commit'});
    await row.locator('.toggle-label[aria-expanded="false"]').waitFor();
    assert.equal(await q.inputValue(),'Break Posture');
    await page.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
    assert.equal(await toggle.evaluate(e=>e.matches(':focus-visible')),true);
   }
   await page.close();
   console.log(engine+' '+width+': distinct current and historical gem controls, keyboard Back and focus passed');
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
