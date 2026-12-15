'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const missing='Double Forking Heavy Invoking Loaded Long Mail Ornate Plate Sinew Stalking Utility Wide'.split(' ');
const witnesses=['Forking','Heavy','Loaded'];
const variants=['flask-charge-generation','life-flask-recovery-to-runic-ward','runic-ward-overflow','runic-ward-regeneration'];
const exactArtwork='Artwork: Grinding Gear Games';
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const attempts=[];
   await p.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base))return r.continue();
    attempts.push(url);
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
    const credited=detail.locator('[data-item-icon-links]');
    const link=credited.getByRole('link',{name:name+' artwork on PoE2DB',exact:true});
    await credited.getByText(exactArtwork,{exact:true}).waitFor();
    const href='https://poe2db.tw/us/'+short+'_Belt';
    assert.equal(await link.getAttribute('href'),href);
    assert.equal(await detail.locator('a[href="'+href+'"]').count(),1,name+' duplicate exact destination');
    assert.equal(await detail.locator('img').count(),0);
    assert.equal(await link.getAttribute('target'),'_blank');
    if(short==='Loaded')assert.equal(await link.getAttribute('data-item-card-reference'),'');
   }
   if(width===390){
    for(const variant of variants){
     const detail=await open('base:heavy-belt-'+variant+':runemastered');
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0);
     assert.equal(await detail.locator('a[href="https://poe2db.tw/us/Heavy_Belt"]').count(),0);
    }
    assert.deepEqual(attempts,[]);
    for(const short of ['fine','linen','rawhide']){
     const detail=await open('base:'+short+'-belt:regular');
     await detail.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0);
    }
    assert.equal(attempts.length,3);
    assert.ok(attempts.every(url=>/^https:\/\/cdn\.poe2db\.tw\/image\/Art\/2DItems\/Belts\/Basetypes\/Belt(?:01|02|11)\.webp$/.test(url)));
   }else assert.deepEqual(attempts,[]);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,width===390?'13 exact regular Belt credits, zero new remote fetches, four variants excluded and three existing inline requests unchanged':'3 exact Belt credited link witnesses, zero remote fetches');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
