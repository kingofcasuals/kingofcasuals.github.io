'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-jewel-roll-examples2.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [id,proof] of [...Object.entries(rows),['unique:undying-hate:regular',null],['unique:controlled-metamorphosis:regular',null]]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.locator('[role=region][id^="item-panel-"]');
    await pane.locator('[data-reviewed-properties]').waitFor({timeout:24000});
    const box=pane.locator('[data-named-jewel-examples]');
    if(proof){
     await box.waitFor({timeout:24000});
     assert.equal(await box.getByRole('heading').innerText(),proof.title);
     assert.deepEqual(await box.locator('li').allTextContents(),proof.examples);
     assert.deepEqual(await box.locator('a').evaluateAll(els=>els.map(a=>a.href)),[proof.source,proof.corroboration]);
     assert.doesNotMatch(await pane.textContent(),/Required level\s*20|Equip requirements:\s*level 20/i);
    }else{
     assert.equal(await box.count(),0);
     const text=await pane.textContent();assert.match(text,id.includes('undying')?/Amanamu[^\n]*Ulaman/:/Very Small[^\n]*Massive/);
    }
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
