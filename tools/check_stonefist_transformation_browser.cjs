'use strict';
const assert=require('node:assert/strict'),name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#passive-node=39595',{waitUntil:'commit'});
   const viewer=p.locator('#passive-export-viewer [data-export-detail]');
   await viewer.getByRole('heading',{name:'Way of the Stonefist',exact:true}).waitFor();
   const note=viewer.locator('[data-stonefist-base-stats]');
   await note.waitFor();
   const text=await note.innerText();
   assert.match(text,/separate from the tree preview.*transformed gloves/i);
   assert.match(text,/\+3 Evasion Rating and \+1 maximum Energy Shield per 2 player levels/);
   assert.equal(await note.locator('a[href="https://poe2db.tw/Fists_of_Stone"]').count(),1);
   assert.equal(await note.locator('a[href="https://pathofmuffins.com/items/fists-of-stone"]').count(),1);
   assert.match(await viewer.innerText(),/Ignore Attribute Requirements to equip Gloves/);
   await p.goto(base+'#passive-node=52295',{waitUntil:'commit'});
   await p.waitForFunction(()=>!!document.querySelector('#passive-export-viewer [data-export-detail] h3')&&document.querySelector('#passive-export-viewer [data-export-detail] h3').innerText!=='Way of the Stonefist');
   assert.equal(await viewer.locator('[data-stonefist-base-stats]').count(),0);
   await p.goto(base+'#page=classes',{waitUntil:'commit'});
   const martial=p.locator('#asc-historical-martial-artist .asc-preview-stats');
   await martial.locator('summary').press('Enter');
   await martial.getByText('Preview node stats loaded.',{exact:true}).waitFor();
   const named=martial.locator('dt[data-preview-node-id="AscendancyMonk1Notable8"] + dd');
   assert.equal(await named.locator('[data-stonefist-base-stats]').innerText(),text);
   assert.equal(await martial.locator('[data-stonefist-base-stats]').count(),1);
   const catalogue=await (await p.request.get(base+'data/item-catalogue/index.json')).json();
   assert.ok(!catalogue.items.some(x=>x.kind==='base'&&x.name==='Fists of Stone'));
   console.log('PASS',name,width,'exact Martial Artist roster/preview, neighboring node and no ordinary gear record');
  }finally{await p.close();}
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
