'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium', base=new URL('/',process.argv[2]).href;
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rows=require('../docs/poe2/data/item-current-jewels-belts9.json').rows;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920])for(const [id,r] of Object.entries(rows)){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const card=p.getByRole('region',{name:r.name+' item details',exact:true});
   for(const q of r.rows){
    const [label,value,url]=q.row;
    const ddLabel=card.getByText(label,{exact:true});
    const li=card.getByText(label+': '+value,{exact:true});
    await ddLabel.or(li).first().waitFor({timeout:18000});assert.equal(await ddLabel.count()+await li.count(),1,label);
    if(await li.count()){
     assert.equal(await li.locator('xpath=ancestor::section[1]/h4/a').getAttribute('href'),url);
    }else{
     const dd=ddLabel.locator('xpath=following-sibling::dd[1]');
     assert.ok((await dd.innerText()).includes(value),id+' '+value);
     assert.equal(await dd.locator('a').last().getAttribute('href'),url);
    }
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id);
   console.log('PASS',engine,width,id);
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
