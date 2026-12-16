'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  for(const gem of ['Ruby','Emerald','Sapphire','Diamond']){
   const id='base:time-lost-'+gem.toLowerCase()+':regular';
   await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=page.getByRole('region',{name:'Time-Lost '+gem+' item details',exact:true});
   const facts=pane.locator('[data-reviewed-properties]');
   const row=facts.getByText('Radius mechanic',{exact:true}).locator('+ dd');
   await row.waitFor();
   assert.equal(await row.evaluate(el=>el.firstChild.textContent.trim()),'Its rolled modifiers can affect Passive Skills near the allocated Jewel Socket.');
   assert.equal(await row.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Time-Lost_'+gem);
   assert.doesNotMatch(await pane.innerText(),/Radius: Small|Radius: Large|\b1000\b|\b700\b|How to get it|Can drop|required level/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.goto(url+'#item='+encodeURIComponent('crafting:ancient-potent-liquid-melancholy:regular'));
  const craft=page.getByRole('region',{name:/Ancient Potent Liquid Melancholy.*item details/});
  await craft.getByText(/Upgrades a Time-Lost Jewel’s radius to Large/).first().waitFor();
  assert.match(await craft.innerText(),/25% reduced effect of Small Passive Skills in radius/);
  await page.close(); console.log('PASS',engine,width,'four exact Time-Lost identities and native radius scope; default size/units held; Large crafting separate');
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
