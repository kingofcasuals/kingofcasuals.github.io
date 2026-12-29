'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const reviewed=require('../docs/poe2/data/item-properties-1.0.json'), seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const ordinary=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.slot==='Talisman'&&r.variant==='regular');
const expectedArtIds=["base:alpha-talisman:regular", "base:ashbark-talisman:regular", "base:changeling-talisman:regular", "base:cinderbark-talisman:regular", "base:familial-talisman:regular", "base:fang-talisman:regular", "base:frenzied-talisman:regular", "base:fungal-talisman:regular", "base:jade-talisman:regular", "base:lumbering-talisman:regular", "base:maji-talisman:regular", "base:nettle-talisman:regular", "base:primal-talisman:regular", "base:rabid-talisman:regular", "base:spiny-talisman:regular", "base:thunder-talisman:regular", "base:vicious-talisman:regular", "base:wildwood-talisman:regular"];
const added=ordinary.filter(([id])=>reviewed[id]?.[0]?.[0]==='Base physical damage');
assert.equal(ordinary.length,22);
assert.equal(added.length,18);
assert.deepEqual(added.map(([id])=>id).sort(),expectedArtIds);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const offsite=[];
   const index=await p.request.get(new URL('data/item-catalogue/index.json',base).href);
   assert.ok(index.ok(),'compiled thumbnail index should load');
   const authored=require('../docs/poe2/entry-art.json');
   const approved=new Map();
   for(const {thumbnail:t} of (await index.json()).items){
    const art=t?.entry_id?authored[t.entry_id]:null;
    if(t?.image)approved.set(t.image,[t.width,t.height]);
    else if(art)approved.set(art[0],[art[1],art[2]]);
   }
   await p.route('**/*',r=>{
    const req=r.request(),url=req.url();
    if(url.startsWith(base))return r.continue();
    const dimensions=approved.get(url);
    if(req.resourceType()!=='image'||!dimensions||req.headers().referer!==undefined){
     offsite.push(url);return r.abort();
    }
    const [w,h]=dimensions;
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%"/></svg>'});
   });
   await p.goto(base+'#items');
   const search=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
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
    const art=exactArt[id];assert.ok(art,id+' exact current mapping');
    const figure=detail.locator('figure[data-catalogue-art]');
    const exact=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    await exact.waitFor();
    assert.equal(await exact.count(),1);
    assert.equal(await exact.getAttribute('href'),reviewed[id][0][2]);
    assert.equal(await exact.getAttribute('target'),'_blank');
    assert.equal(await detail.locator('a[href="'+reviewed[id][0][2]+'"]').count(),2);
     await figure.locator('img').evaluate(i=>i.decode());
     assert.equal(await figure.locator('img').getAttribute('src'),art.image);
     assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer');
     const credit=await figure.locator('figcaption').innerText();
     assert.match(credit,/Artwork: Grinding Gear Games/);
     assert.equal(/Shared base artwork/.test(credit),art.shared_with.length>0,id);
     assert.equal(await stats.locator('a[href="'+art.source+'"]').count(),1);
     assert.equal(await stats.locator('[data-item-icon-links]').count(),0);
     assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(id)+']').count(),1);
    assert.equal(await detail.getByText('No exact artwork verified for this item.',{exact:true}).isVisible(),false);
    assert.equal(await detail.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),1);
    if(id==='base:thunder-talisman:regular'){
     assert.deepEqual(art.shared_with,['base:voltfang-talisman:regular']);
     assert.equal(art.image,'https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/VoltfangTalisman.webp');
     assert.equal(await p.locator('[data-item-card-art="base:thunder-talisman:regular"] img').getAttribute('src'),art.image);
    }
    await exact.focus();
    assert.equal(await exact.evaluate(link=>link===document.activeElement),true);

    assert.deepEqual(await stats.locator('dl dt, dl dd').allTextContents(),reviewed[id].flatMap(x=>x.slice(0,2)));
    assert.equal(await detail.locator('dt').getByText(/^(Required level|Drop level)$/i).count(),0);
   }
   assert.deepEqual(offsite,[]);
   for(const [id,record] of ordinary.filter(([id])=>!expectedArtIds.includes(id))){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const detail=p.getByRole('region',{name:record.name+' item details',exact:true});
    await detail.locator('[data-reviewed-properties]').waitFor();
    assert.equal(await detail.getByRole('link',{name:/stats and artwork on PoE2DB/}).count(),0);
   }

   await p.goto(base+'#item='+encodeURIComponent('unclassified:howling-talisman:regular'));
   const removed=p.getByRole('region',{name:'Howling Talisman item details',exact:true});
   await removed.getByText(/^Name removed from the 1\.0 loot filter\./).waitFor();
   assert.equal(await removed.locator('[data-reviewed-properties],figure[data-catalogue-art]').count(),0);
   assert.equal(await p.locator('[data-item-card-art="unclassified:howling-talisman:regular"]').count(),0);
   assert.equal(await removed.getByRole('link',{name:'PoE2DB ↗',exact:true}).count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(offsite,[]);
   console.log('PASS',engine,width,'18 current regular Talismans and one exact artwork link/credit each; existing/removed controls and no unapproved remote images');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
