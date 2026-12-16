'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-ring-jewel-sockets3.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [id,proof] of [...Object.entries(rows),...['cold','fire','lightning'].map(x=>['unique:sekhema-s-resolve-'+x+':regular',null])]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.locator('[role=region][id^="item-panel-"]');
    const block=pane.locator('[data-current-named-ring-socket]');
    if(proof){
     await block.waitFor({timeout:24000});
     assert.equal(await block.getByRole('heading').innerText(),'Jewel socket');
     assert.equal(await block.locator('p').first().innerText(),'1 Jewel Socket · '+proof.jewel+' Jewels only');
     assert.deepEqual(await block.locator('a').evaluateAll(els=>els.map(a=>a.href)),[proof.source,proof.corroboration]);
     const reviewed=pane.locator('[data-reviewed-properties]');
     const body=await reviewed.textContent();
     assert.match(body,/Zarokh/);assert.match(body,/Required level/);assert.doesNotMatch(body,/Compatible Jewels/);
    }else{
     await pane.getByRole('heading',{name:/Sekhema.?s Resolve/i}).first().waitFor({timeout:24000});
     assert.equal(await block.count(),0);
    }
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
