'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const proof=require('../docs/poe2/data/item-serpents-egg-hatch.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const id of [proof.id,'unique:igniferis:regular','unique:revered-resin:regular']){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.locator('[role=region][id^="item-panel-"]');
    await pane.locator('[data-reviewed-properties],[data-named-amulet-native]').first().waitFor({timeout:24000});
    const block=pane.locator('[data-serpent-hatch]');
    if(id===proof.id){
     await block.waitFor({timeout:24000});
     assert.equal(await block.getByRole('heading').innerText(),'Hatched modifier');
     assert.deepEqual(await block.locator('li').allTextContents(),proof.types.map(x=>'+1–2 to Level of all '+x+' Spell Skills'));
     assert.deepEqual(await block.locator('a').evaluateAll(els=>els.map(a=>a.href)),proof.sources);
     const detail=await pane.textContent();
     assert.match(detail,/1,000 monsters/i);assert.match(detail,/Existing copies cannot hatch/i);
     assert.doesNotMatch(detail,/Required level\s*35|Equip requirements:\s*level 35/i);
    }else assert.equal(await block.count(),0);
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
