'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const expected=require('../docs/poe2/data/item-consumable-charge-observations-1.0.0.2.json').items;
const expectedCharms=Object.entries(expected).filter(([id])=>id.startsWith('charm:'));
assert.equal(expectedCharms.length,13);
const equip={"Amethyst Charm":40,"Antidote Charm":24,"Cleansing Charm":40,"Dousing Charm":32,"Golden Charm":50,"Grounding Charm":32,"Ruby Charm":5,"Sapphire Charm":5,"Silver Charm":10,"Staunching Charm":18,"Stone Charm":8,"Thawing Charm":12,"Topaz Charm":5};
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
    const art=detail.locator('[data-item-icon-links]');
    const link=art.getByRole('link',{name:name+' artwork on PoE2DB',exact:true});
    await link.waitFor();
    await art.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await link.count(),1);
    const href='https://poe2db.tw/us/'+name.replaceAll(' ','_');
    assert.equal(await link.getAttribute('href'),href);
    assert.equal(await detail.locator('a[href="'+href+'"]').count(),1);
    assert.equal(await art.locator('img').count(),0);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.deepEqual(await detail.locator('[data-item-charge-observation] dd').allTextContents(),
     [String(charges_max),String(charges_per_use)]);
    for(const label of ['While active','Trigger','Base duration']){
     assert.equal(await detail.locator('[data-reviewed-properties] dt').getByText(label,{exact:true}).count(),1);
    }
    const facts=detail.locator('[data-reviewed-properties]');
    await facts.getByRole('heading',{name:'1.0 item references',exact:true}).waitFor();
    const level=facts.locator('dt').getByText('Required level',{exact:true});
    assert.equal(await level.count(),1);
    assert.equal(await level.evaluate(el=>el.nextElementSibling.textContent),String(equip[name]));
    assert.equal(await detail.locator('dt').getByText(/^(Drop level)$/i).count(),0);
   }
   assert.deepEqual(attempts,[]);
   await p.goto(base+'#item='+encodeURIComponent('unique:headhunter:regular'));
   const unique=p.getByRole('region',{name:'Headhunter item details',exact:true});
   await unique.locator('[data-current-unique-patch] > summary').press('Enter');
   await unique.getByText(/^Corrupting Headhunter/).waitFor();
   assert.equal(await unique.getByText(/^A Divine Orb can apply the new, lower rolls to older copies\./).count(),1);
   assert.equal(await unique.locator('[data-item-card-reference]').count(),0);
   assert.ok(attempts.every(url=>url==='https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Headhunter.webp'));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'all 13 regular Charm links, exact equip levels and artwork credit, current charges and effects, no remote fetch, unchanged Headhunter');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
