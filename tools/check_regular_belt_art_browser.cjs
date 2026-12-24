'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const authoredArt=require('../docs/poe2/entry-art.json');
async function approvedThumbnails(){
 const r=await fetch(new URL('data/item-catalogue/index.json',base));assert.ok(r.ok);
 const index=await r.json();
 return new Set(index.items.flatMap(({thumbnail:t})=>t?.image?[t.image]:t?.entry_id&&authoredArt[t.entry_id]?[authoredArt[t.entry_id][0]]:[]));
}
const thumbnailRequest=(r,allowed)=>r.resourceType()==='image'&&r.headers().referer===undefined&&allowed.has(r.url());
const missing='Double Forking Heavy Invoking Loaded Long Mail Ornate Plate Sinew Stalking Utility Wide'.split(' ');
const witnesses=['Forking','Heavy','Loaded'];
const newArt={"Wide Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt03.webp", "Long Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt04.webp", "Plate Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt05.webp", "Ornate Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt06.webp", "Mail Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt07.webp", "Double Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt08.webp", "Utility Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt10.webp", "Heavy Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp"};
Object.assign(newArt,{"Forking Belt":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/ForkingBelt.webp","Invoking Belt":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/InvokingBelt.webp","Sinew Belt":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/SinewBelt.webp","Stalking Belt":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/StalkingBelt.webp"});
const exactNewImages=new Set(Object.values(newArt));
const variants=['flask-charge-generation','life-flask-recovery-to-runic-ward','runic-ward-overflow','runic-ward-regeneration'];
const exactArtwork='Artwork: Grinding Gear Games';
(async()=>{
 const allowed=await approvedThumbnails();
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const attempts=[],inlineRequests=new Set();
   await p.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base))return r.continue();
    const explicit=(exactNewImages.has(url)||/^https:\/\/cdn\.poe2db\.tw\/image\/Art\/2DItems\/Belts\/Basetypes\/Belt(?:01|02|11)\.webp$/.test(url))&&r.request().resourceType()==='image'&&r.request().headers().referer===undefined;
    if(explicit)inlineRequests.add(url);
    if(!explicit&&!thumbnailRequest(r.request(),allowed))attempts.push(url);
    return r.abort();
   });
   async function open(id){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const detail=p.locator('[id="item-panel-'+id+'"]');
    await detail.locator('[data-item-base-observation], [data-reviewed-properties], .item-catalogue-art a').first().waitFor();
    return detail;
   }
   for(const short of width===390?missing:witnesses){
    const name=short+' Belt';
    const detail=await open('base:'+short.toLowerCase()+'-belt:regular');
    if(short==='Loaded'){
     const link=detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     await link.waitFor();
     assert.equal(await link.getAttribute('href'),'https://poe2db.tw/us/Loaded_Belt');
     assert.equal(await link.getAttribute('target'),'_blank');
     assert.equal(await detail.locator('a[href="https://poe2db.tw/us/Loaded_Belt"]').count(),1);
     assert.match(await detail.locator('.item-catalogue-art').innerText(),/Shared base artwork.*Artwork: Grinding Gear Games/s);
     assert.equal(await p.locator('[data-item-card-art="base:loaded-belt:regular"]').count(),1);
     continue;
    }
    if(Object.hasOwn(newArt,name)){
     await detail.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/).waitFor();
     const href='https://poe2db.tw/us/'+short+'_Belt';
     const link=detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     assert.equal(await link.getAttribute('href'),href);
     assert.equal(await link.getAttribute('target'),'_blank');
     assert.equal(await detail.locator('a[href="'+href+'"]').count(),1,name+' duplicate exact destination');
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0);
     assert.equal(await detail.locator('img').count(),0,'failed expanded art is removed');
     const card=p.locator('[data-item-card-art='+JSON.stringify('base:'+short.toLowerCase()+'-belt:regular')+']');
     // The closed thumb was requested and intentionally aborted in this fixture.
     // Main-card fixture independently verifies the actual complete thumbnail.
     assert.ok(allowed.has(newArt[name]),name+' missing exact thumbnail in catalogue index');
     assert.ok(inlineRequests.has(newArt[name]),name+' missing exact image request');
     continue;
    }
    const credited=detail.locator('[data-item-icon-links]');
    const link=credited.getByRole('link',{name:name+' artwork on PoE2DB',exact:true});
    await credited.getByText(exactArtwork,{exact:true}).waitFor();
    const href='https://poe2db.tw/us/'+short+'_Belt';
    assert.equal(await link.getAttribute('href'),href);
    assert.equal(await detail.locator('a[href="'+href+'"]').count(),1,name+' duplicate exact destination');
    assert.equal(await detail.locator('img').count(),0);
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify('base:'+short.toLowerCase()+'-belt:regular')+']').count(),0,name);
    assert.equal(await link.getAttribute('target'),'_blank');
   }
   if(width===390){
    for(const variant of variants){
     const detail=await open('base:heavy-belt-'+variant+':runemastered');
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0);
     await detail.getByText(/Exact artwork could not load.*Artwork matched to 1.0.1 item.*Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Runemastered_Heavy_Belt',variant);
     assert.equal(await detail.locator('a[href="https://poe2db.tw/us/Runemastered_Heavy_Belt"]').count(),1,variant);
     assert.equal(await p.locator('[data-item-card-art='+JSON.stringify('base:heavy-belt-'+variant+':runemastered')+']').count(),1,variant);
     assert.equal(await detail.locator('a[href="https://poe2db.tw/us/Heavy_Belt"]').count(),0);
    }
    assert.deepEqual(attempts,[]);
    for(const short of ['fine','linen','rawhide']){
     const detail=await open('base:'+short+'-belt:regular');
     await detail.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0);
    }
    assert.equal(inlineRequests.size,15);
    for(const url of exactNewImages)assert.ok(inlineRequests.has(url),url);
    assert.deepEqual(attempts,[]);
   }else assert.deepEqual(attempts,[]);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,width===390?'13 exact regular Belt credits, twelve mapped art fallback witnesses, no unapproved remote fetches, four exact current Runemastered artwork fallbacks and three existing inline URLs unchanged':'3 exact Belt credited link witnesses, no unapproved remote fetches');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
