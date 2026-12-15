'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const expected=require('../docs/poe2/data/item-consumable-charge-observations-1.0.0.2.json').items;
const expectedCharms=Object.entries(expected).filter(([id])=>id.startsWith('charm:'));
assert.equal(expectedCharms.length,13);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const attempts=[];
   await p.route('**/*',r=>{
     if(r.request().url().startsWith(base))return r.continue();
     attempts.push(r.request().url());
     return r.abort();
   });
   for(const [id,{name,charges_max,charges_per_use}] of expectedCharms){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const detail=p.getByRole('region',{name:name+' item details',exact:true});
    const link=detail.locator('[data-item-card-reference]');
    await link.waitFor();
    assert.equal(await link.count(),1);
    assert.equal(await link.innerText(),'View '+name+' on PoE2DB ↗');
    assert.equal(await link.getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.deepEqual(await detail.locator('[data-item-charge-observation] dd').allTextContents(),
     [String(charges_max),String(charges_per_use)]);
    for(const label of ['While active','Trigger','Base duration']){
     assert.equal(await detail.locator('[data-reviewed-properties] dt').getByText(label,{exact:true}).count(),1);
    }
    assert.equal(await detail.locator('dt').getByText(/^(Required level|Level requirement|Drop level)$/i).count(),0);
   }
   assert.deepEqual(attempts,[]);
   await p.goto(base+'#item='+encodeURIComponent('unique:headhunter:regular'));
   const unique=p.getByRole('region',{name:'Headhunter item details',exact:true});
   await unique.getByText(/^1\.0 patch notes: .*Corrupting Headhunter/).waitFor();
   assert.equal(await unique.getByText(/^A Divine Orb can apply the new, lower rolls to older copies\./).count(),1);
   assert.equal(await unique.locator('[data-item-card-reference]').count(),0);
   assert.ok(attempts.every(url=>url==='https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Headhunter.webp'));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'all 13 regular Charm links, current charges/properties, no equip claim or remote fetch, unchanged Headhunter');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
