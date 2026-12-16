'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 const records=[
  ['Breach','Adds an Otherworldly Breach to a Map.'],['Expedition','Adds a Kalguuran Expedition to a Map.'],
  ['Delirium','Adds a Mirror of Delirium to a Map.'],['Ritual','Adds Ritual Altars to a Map.'],
  ['Irradiated','Adds Irradiated to a Map.'],['Overseer','Empowers the Map Boss of a Map.'],
  ['Abyss','Adds Abysses to a Map.'],['Temple','Adds Vaal Beacons to a Map.'],
 ];
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [prefix,expected] of records){
   const id='base:'+prefix.toLowerCase()+'-tablet:regular';
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=p.getByRole('region',{name:prefix+' Tablet item details',exact:true});
   const facts=pane.locator('[data-reviewed-properties]');await facts.waitFor();
   assert.deepEqual(await facts.locator('dt').allTextContents(),['Built-in map effect','Base uses']);
   assert.deepEqual(await facts.locator('dd').evaluateAll(rows=>rows.map(dd=>[dd.firstChild.textContent.trim(),dd.querySelector('a').href])),
    [[expected,'https://poe2db.tw/us/'+prefix+'_Tablet'],['10','https://poe2db.tw/us/'+prefix+'_Tablet']]);
   assert.doesNotMatch(await pane.innerText(),/10 Maps|Guaranteed|Drops from|Equip requirements/i);
  }
  const old=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  assert.ok(old);
  await p.close();console.log('PASS',engine,width,'eight exact Tablet effects and base uses, no map count or acquisition claim');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
