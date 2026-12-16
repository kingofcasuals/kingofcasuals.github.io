'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const positives=[
 ['unique:agnar:regular','Vampiric_Longsword','two_hand_sword_runemastered_vampiric_longsword_',3565,4,'8–12% of Physical Damage as Life'],
 ['unique:duality:regular','Warding_Quarterstaff','warstaff_runemastered_warding_quarterstaff_',3657,3,'+30–50 to maximum Runic Ward']
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const read=async id=>{
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const drawer=page.locator('[id="item-panel-'+id+'"]');
   await drawer.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   return drawer;
  };
  for(const [id,recipe,slug,first,count,shared] of positives){
   const d=await read(id);
   const fold=d.locator('details[data-named-forge-outcomes]');
   await fold.waitFor();
   assert.equal(await fold.count(),1);
   assert.equal(await fold.getAttribute('open'),null);
   const summary=fold.locator('summary');
   assert.equal(await summary.innerText(),'Runemastered outcomes · 1.0');
   await summary.press('Enter');
   assert.equal(await fold.getAttribute('open'),'');
   const scope=await fold.innerText();
   assert.ok(scope.includes(shared),scope);
   assert.match(scope,/not stats on the original weapon/);
   assert.doesNotMatch(scope,/Requires|drops|guaranteed|51–85|47–78/);
   assert.equal(await fold.getByRole('link',{name:'Recipe records ↗'}).getAttribute('href'),'https://poe2db.tw/us/Runemastered_'+recipe);
   assert.deepEqual(await fold.locator('ol a').evaluateAll(links=>links.map(a=>a.href)),Array.from({length:count},(_,i)=>'https://vaal.tools/items/'+slug+(first+i)+'/'));
   if(count===4){
    for(const claim of ['base damage is Cold','contributes to its Bleeding Magnitude','25–35% more Damage against Frozen enemies','shared Life Leech as its built-in modifier'])assert.ok(scope.includes(claim),scope);
   }else assert.doesNotMatch(scope,/Sand Disks|Fangs of Agnar/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  for(const id of ['base:vampiric-longsword:regular','base:wrapped-quarterstaff:regular','base:long-quarterstaff:runemastered','unique:tidebreaker:regular']){
   const d=await read(id);
   assert.equal(await d.locator('[data-named-forge-outcomes]').count(),0,id);
  }
  await page.close();
  console.log('PASS',engine,width,'named recipes one foldout each, seven exact links, common/variant implicits, four negatives');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
