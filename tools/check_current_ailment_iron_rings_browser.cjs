'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rows=require('../docs/poe2/data/item-named-ring-native-full4.json').rows;
const base=process.argv[2];
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const p=await b.newPage({viewport:{width:320,height:900},reducedMotion:'reduce'});
 p.setDefaultTimeout(100000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const width of [320,390,1920]){
  await p.setViewportSize({width,height:900});
  for(const slug of ['venopuncture','icefang-s-orbit']){
   const id='unique:'+slug+':regular',r=rows[id],v=slug==='venopuncture';
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit',timeout:100000});
   const x=p.getByRole('region',{name:r.name+' item details',exact:true}),n=x.locator('[data-named-ring-native]');
   await n.waitFor();
   assert.equal(await n.locator('.item-detail-requirements').textContent(),'Equip requirements: level 36');
   assert.deepEqual(await n.locator('ul').first().locator('li').allTextContents(),r.implicit);
   assert.deepEqual(await n.locator('ul').last().locator('li').allTextContents(),r.explicit);
   assert.deepEqual(await n.locator('a').evaluateAll(a=>a.map(a=>a.href)),[r.source,r.corroboration,r.equipProof.source]);
   assert.equal(await x.locator('a[href="'+r.source+'"]').count(),1);
   assert.match(await x.locator('[data-item-official-changes]').innerText(),v?/Existing copies are unaffected/i:/A Divine Orb can update existing copies to the new poison magnitude/i);
   const old=x.locator('[data-item-before-comparison]');
   assert.equal(await old.getAttribute('open'),null);
   await old.locator('summary').press('Enter');
   assert.match(await old.innerText(),v?/Bleeding on hit chance[\s\S]*10–20%/i:/Poison chance on hit[\s\S]*10–20%/i);
   assert.doesNotMatch(await n.innerText(),/10–20% chance|Unpoisoned|Unbleeding/i);
   assert.equal(await x.locator('[data-reviewed-properties],[data-unique-verified-facts]').count(),0);
   console.log('PASS',e,width,slug,'exact current native and folded old');
  }
  await p.goto(base+'#item=base%3Airon-ring%3Aregular',{waitUntil:'commit',timeout:100000});
  const o=p.getByRole('region',{name:'Iron Ring item details',exact:true});
  await o.locator('[data-item-historical-ranges]').waitFor();
  assert.match(await o.locator('[data-item-historical-ranges]').textContent(),/1 to 4 Physical Damage to Attacks/i);
  assert.equal(await o.locator('[data-named-ring-native]').count(),0);
  assert.doesNotMatch(await o.innerText(),/Bleeding Enemies|Poisoned targets|Equip requirements: level 36/);
  console.log('PASS',e,width,'ordinary Iron Ring no named effects');
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
