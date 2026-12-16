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
   const card=await open('unique:screamcatcher:regular');
   const ref=card.locator('[data-current-item-reference]');
   const context=ref.locator('[data-item-screamcatcher-eternal-screams]');
   await context.waitFor();
   assert.equal(await context.count(),1);
   assert.match(await context.innerText(),/Your Pin triggers the spell.*Physical damage every 0\.5 seconds until that Pin ends.*up to 2 additional Impales.*15% base critical hit chance/);
   assert.equal(await context.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Eternal_Screams');
   assert.equal(await ref.getByRole('link',{name:'Eternal Screams ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/eternal_screams/');
   assert.equal(await ref.getByRole('link',{name:'Unleash ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/unleash_2/');
   const current=card.locator('[data-current-projected-tooltip="1.0.0b"]');
   assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/screamcatcher/');
   assert.equal(await current.getByText('Trigger Eternal Screams when you Pin a target',{exact:true}).count(),1);
   assert.doesNotMatch(await context.innerText(),/level|guarantee|0\.5\.5|451|676/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const neighbor=await open('unique:dusk-vigil:regular');
   await neighbor.locator('[data-current-item-reference]').getByRole('link',{name:'Ember Fusillade ↗',exact:true}).waitFor();
   assert.equal(await neighbor.locator('[data-item-screamcatcher-eternal-screams]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'Screamcatcher Pin hit/Impale/crit, current sources, separate Unleash and Dusk Vigil');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
