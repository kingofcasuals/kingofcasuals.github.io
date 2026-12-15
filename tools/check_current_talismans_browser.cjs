'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const reviewed=require('../docs/poe2/data/item-properties-1.0.json'), seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const ordinary=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.slot==='Talisman'&&r.variant==='regular');
const added=ordinary.filter(([id])=>reviewed[id]?.[0]?.[0]==='Base physical damage');
assert.equal(ordinary.length,22);
assert.equal(added.length,18);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const offsite=[];
   await p.route('**/*',r=>{
    if(r.request().url().startsWith(base))return r.continue();
    offsite.push(r.request().url());return r.abort();
   });
   await p.goto(base+'#items');
   const search=p.getByRole('textbox',{name:'Search item catalogue',exact:true});
   const alpha=p.getByRole('button',{name:'Details for Alpha Talisman',exact:true});
   for(const query of ['talisman Alpha','talismans Alpha','Alpha Talisman']){
    await search.fill(query);
    await alpha.waitFor();
    assert.equal(await alpha.getAttribute('data-item-id'),'base:alpha-talisman:regular');
   }
   await alpha.press('Enter');
   await p.getByRole('region',{name:'Alpha Talisman item details',exact:true}).locator('[data-reviewed-properties]').waitFor();
   for(const [id,record] of added){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const detail=p.getByRole('region',{name:record.name+' item details',exact:true});
    const stats=detail.locator('[data-reviewed-properties]');
    const exact=stats.getByRole('link',{name:'PoE2DB ↗',exact:true});
    await exact.waitFor();
    assert.equal(await exact.count(),1);
    assert.equal(await exact.getAttribute('href'),reviewed[id][0][2]);
    assert.equal(await exact.getAttribute('target'),'_blank');
    assert.deepEqual(await stats.locator('dl dt, dl dd').allTextContents(),reviewed[id].flatMap(x=>x.slice(0,2)));
    assert.equal(await detail.locator('dt').getByText(/^(Required level|Drop level)$/i).count(),0);
   }
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent('unclassified:howling-talisman:regular'));
   const removed=p.getByRole('region',{name:'Howling Talisman item details',exact:true});
   await removed.getByText(/filter notice lists this name as removed/).waitFor();
   assert.equal(await removed.locator('[data-reviewed-properties]').count(),0);
   assert.equal(await removed.getByRole('link',{name:'PoE2DB ↗',exact:true}).count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'18 current regular Talisman profiles, singular/plural search, direct source links, no equipment-level claim or remote images, removed control');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
