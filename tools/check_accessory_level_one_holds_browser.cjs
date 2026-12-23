'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium', base=new URL('/',process.argv[2]).href;
const rings=[
 ['unique:kalandra-s-touch:regular',"Kalandra's Touch",'kalandras-touch','Kalandras_Touch',
  ['Effect: Reflects the opposite ring.'],[['Current documented copy state','Mirrored','https://www.poebuilds.cc/poe2/build/yct_OimNa_g']]],
 ['unique:grip-of-kulemak:regular','Grip of Kulemak','grip-of-kulemak','Grip_of_Kulemak',
  ['Abyssal Wasting (built-in): Inflict Abyssal Wasting on Hit','Presence Area of Effect: 20–30% reduced','Light Radius: 20–30% reduced'],[
   ['Abyssal Wasting (base effect)','Reduces the target’s Life Regeneration Rate by 50% for 6 seconds.','https://vaal.tools/mechanics/abyssal_wasting/'],
   ['Custom Desecrated modifiers','0–4, depending on the copy.','https://mobalytics.gg/poe-2/database/rings/grip-of-kulemak-3'],
  ]],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [id,name,slug,db,want,observations] of rings){
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const card=page.getByRole('region',{name:name+' item details',exact:true});
   const review=card.locator('[data-reviewed-properties]');
   await review.waitFor({timeout:16000});
   assert.deepEqual(await review.locator('li').allTextContents(),want,id);
   assert.equal(await review.locator('h4 .entity-link').getAttribute('href'),'https://poe2db.tw/us/'+db,id);
   const scoped=card.locator('[data-current-named-ring-copies]');
   await scoped.waitFor();
   assert.deepEqual(await scoped.locator('dt').evaluateAll(terms=>terms.map(term=>{
    const detail=term.nextElementSibling;
    return [term.textContent,detail.firstChild.textContent.trim(),detail.querySelector('a').href];
   })),observations,id);
   assert.doesNotMatch(await card.innerText(),/Required level|no (?:level|equip) requirement/i,id);
   const sources=await card.locator('a').evaluateAll(xs=>xs.map(a=>a.href));
   assert.ok(sources.includes('https://exiledb.com/uniques/'+slug),id+' historical origin retained');
   assert.ok(sources.includes('https://pathofmuffins.com/uniques/'+slug),id+' historical corroboration retained');
   assert.match(await card.innerText(),/Older source \(0\.5\.5\)\./,id);
   if(slug==='grip-of-kulemak'){
    assert.equal(await card.locator('[data-item-acquisition] a').getAttribute('href'),
     'https://poe2db.tw/us/Grip_of_Kulemak#:~:text=Drops%20from%20Vessel%20of%20Kulemak');
   }
   console.log('PASS',engine,width,id);
  }}finally{await page.close();}
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
