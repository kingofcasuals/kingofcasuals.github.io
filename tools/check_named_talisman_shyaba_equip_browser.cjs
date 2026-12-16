'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-talisman-shyaba-equip3.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const [id,proof] of Object.entries(rows)){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const box=page.locator('[data-named-talisman-shyaba-equip]');await box.waitFor({timeout:20000});
   const text=await box.locator('.item-detail-requirements').innerText();
   const expected='Equip requirements: level '+proof.equip.level+(proof.equip.strength?", "+proof.equip.strength+" Strength":"")+(proof.equip.dexterity?", "+proof.equip.dexterity+" Dexterity":"")+(proof.equip.intelligence?", "+proof.equip.intelligence+" Intelligence":"");
   assert.equal(text.split(' · ')[0],expected,id);
   assert.doesNotMatch(text,/Base requirements:/); if (id.includes("shyaba")) assert.match(text,/Bare base requirement: 52 Strength before the item’s modifiers/);
   assert.equal(await box.getByRole('link',{name:/Named weapon requirements/}).getAttribute('href'),proof.source);
   assert.equal(await box.getByRole('link',{name:/Second requirements source/}).count(),proof.corroboration?1:0);
   if(proof.corroboration)assert.equal(await box.getByRole('link',{name:/Second requirements source/}).getAttribute('href'),proof.corroboration);
   assert.equal(await page.locator('[data-named-armour-equip]').count(),0);
   console.log('PASS',e,width,id);
  } finally {await page.close();}
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
