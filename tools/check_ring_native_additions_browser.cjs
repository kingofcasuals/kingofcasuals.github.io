'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[e],base=new URL('/',process.argv[2]).href, width=Number(process.argv[3])||390;
const rows=require('../docs/poe2/data/item-current-ring-native21.json').rows;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const [id,row] of Object.entries(rows)){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  await p.route('**/*',x=>x.request().url().startsWith(base)?x.continue():x.abort());
  await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
  const body=p.getByRole('region',{name:row.name+' item details',exact:true});
  const review=body.locator('[data-reviewed-properties]');await review.waitFor({timeout:24000});
  for(const {row:[label,val,href]} of row.rows){
   const dt=review.locator('dt').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')});
   if(await dt.count()){
    assert.equal(await dt.count(),1,label);const dd=dt.locator('xpath=following-sibling::dd[1]');
    assert.equal((await dd.innerText()).split('PoE2DB')[0].trim(),val,id+': '+label);assert.equal(await dd.getByRole('link').getAttribute('href'),href);
   }else{
    assert.equal(await review.getByText(label+': '+val,{exact:true}).count(),1,id+': '+label);
    assert.ok(await review.locator('a[href="'+href+'"]').count(),id+' exact current link');
   }
  }
  if(id==='unique:eshtera-s-path:regular'){
   assert.match(await body.innerText(),/current Sapphire-jewel variant[\s\S]*40/);
   assert.ok(await body.locator('a[href="https://vaal.tools/uniques/eshtera_s_path/"]').count());
  }
  if(id==='unique:blackflame:regular')assert.match(await body.innerText(),/Fire damage enemies take from hits/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS',e,width,id);
 }finally{await p.close();}
}}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
