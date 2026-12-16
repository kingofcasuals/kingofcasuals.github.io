'use strict';
const assert=require('node:assert/strict'), key=process.env.GUIDE_BROWSER||'chromium';
const { [key]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const p=await b.newPage({viewport:{width,height:width<400?730:1080}});
 p.setDefaultTimeout(15000);
 await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const index=await (await p.request.get(origin+'data/item-catalogue/index.json')).json();
 const detail=async id=>{
   const item=index.items.find(row=>row.id===id);assert.ok(item,id);
   await p.goto(origin+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   return p.getByRole('region',{name:item.name+' item details',exact:true});
 };
 for(const [key,shrine,purity] of [['Heart','Meteoric','Fire'],['Eye','Freezing','Ice'],['Mind','Tempest','Lightning']]){
  const item=await detail('unique:guiding-palm-of-the-'+key.toLowerCase()+':regular'), t=item.locator('[data-current-weapon-tooltip]');
  const line=t.locator('[data-item-weapon-native]').getByText('Grants effect of Guided '+shrine+' Shrine',{exact:true});
  await line.waitFor();
  assert.equal(await line.count(),1);
  assert.doesNotMatch(await t.locator('[data-item-weapon-native]').innerText(),new RegExp('(^|\\n)Guided '+shrine+' Shrine'));
  const link=t.locator('[data-item-palm-shrine-proof]');
  assert.equal(await link.locator('a[href="https://poe2db.tw/us/Guiding_Palm_of_the_'+key+'"]').count(),1);
  assert.equal(await link.locator('a[href="https://mobalytics.gg/poe-2/database/weapons/guiding-palm-of-the-'+key.toLowerCase()+'"]').count(),1);
  assert.match(await item.locator('[data-current-item-reference]').innerText(),new RegExp('Purity of '+purity));
  assert.doesNotMatch(await item.locator('[data-current-item-reference]').innerText(),/Shrine effect|Grants effect of Guided/);
 }
 const control=await detail('unique:palm-of-the-dreamer:regular');
 await control.locator('[data-current-weapon-tooltip]').waitFor();
 assert.match(await control.innerText(),/Dreaming Gloom Shrine/);
 assert.equal(await control.locator('[data-item-palm-shrine-proof]').count(),0);
 console.log('PASS',width,'three current shrine effects, exact citations and separate Purity skills; Dreamer unchanged');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
