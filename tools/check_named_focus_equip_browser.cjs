'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-focus-equip4.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const [id,proof] of Object.entries(rows)){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   if(proof.equipHold){
    const box=page.locator('[data-named-focus-level-held]');await box.waitFor({timeout:20000});
    const panel=page.locator('[role=region][id^="item-panel-"]');
    assert.doesNotMatch(await panel.innerText(),/\b(?:equip|base) requirements?:|\brequired level\b|\brequires: level\b|\bUnique equip level\b/i);
    assert.match(await box.innerText(),/Base defence before modifiers: 12 Energy Shield/);
    assert.match(await box.innerText(),/20% chance for Energy Shield Recharge to start when you Kill an Enemy/);
    assert.equal(await box.getByRole('link',{name:/Named Focus reference/}).getAttribute('href'),proof.source);
    console.log('PASS',e,width,id,'unsupported-level-withheld');continue;
   }
   const box=page.locator('[data-named-focus-equip]');await box.waitFor({timeout:20000});
   const text=await box.locator('.item-detail-requirements').innerText();
   const expected='Equip requirements: level '+proof.equip.level+(proof.equip.intelligence?', '+proof.equip.intelligence+' Intelligence':'');
   assert.equal(text.split(' · ')[0],expected,id);
   assert.match(text,/Base defence before modifiers/);
   assert.equal(await box.getByRole('link',{name:/Named Focus requirements/}).getAttribute('href'),proof.source);
   assert.equal(await box.getByRole('link',{name:/Second requirements source/}).count(),proof.corroboration?1:0);
   if(proof.corroboration)assert.equal(await box.getByRole('link',{name:/Second requirements source/}).getAttribute('href'),proof.corroboration);
   assert.equal(await page.locator('[data-named-armour-equip]').count(),0);
   console.log('PASS',e,width,id);
  } finally {await page.close();}
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
