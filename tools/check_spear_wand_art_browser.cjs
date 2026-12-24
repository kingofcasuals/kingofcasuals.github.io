const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const art=require('../docs/poe2/entry-art.json');
const base=new URL('/',process.argv[2]).href;
const real=process.argv.includes('--real-cdn');
const ids=['winged-spear','runeforged-winged-spear','soaring-spear','war-spear','runeforged-war-spear','swift-spear','flying-spear','seaglass-spear','akoyan-spear','helix-spear','dueling-wand'].map(n=>'p100-gear-weapon-'+n);
(async()=>{
 const opts={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE};
 if(real&&process.env.HTTPS_PROXY)opts.proxy={server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'};
 const b=await chromium.launch(opts);
 try{for(const width of [320,1280]){
  const c=await b.newContext({viewport:{width,height:850},ignoreHTTPSErrors:real});
  try{
   const requests=[],modules=[],unexpected=[],errors=[];
   const assets=new Map(Object.values(art).map(entry=>[entry[0],entry]));
   await c.route('**/*',route=>{
    const req=route.request(),url=req.url();
    if(url.startsWith(base)){
     if(new URL(url).pathname.includes('/assets/entry-art.'))modules.push(url);
     return route.continue();
    }
    if(assets.has(url)&&req.resourceType()==='image'){
     requests.push([url,req.headers().referer]);
     if(real)return route.continue();
     const [,w,h]=assets.get(url);
     return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%"/></svg>'});
    }
    if(/poecdn|cdn\.poe2db/.test(url))unexpected.push(url);
    return route.abort();
   });
   for(const id of ids){
    const [url,w,h,provenance]=art[id], p=await c.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    const count=requests.length, shardCount=modules.length;
    await p.goto(base); await p.locator('#page-overview.active').waitFor();
   assert.equal(await p.locator('[data-entry-card-art] img').count(),0);
    assert.equal(await p.locator('[data-entry-art] img').count(),0);
    assert.equal(requests.length,count); assert.equal(modules.length,shardCount);
    await p.goto(base+'#page=p100'); await p.locator('#page-p100.active').waitFor();
    assert.equal(await p.locator('[data-entry-art] img').count(),0);
    const name=decodeURIComponent(new URL(provenance.card).pathname.split('/').pop()).replaceAll('_',' ');
    await p.locator('#search-p100').fill(name);
    const row=p.locator('[data-eid="'+id+'"]'), detail=row.getByRole('button',{name:'Details for '+name,exact:true});
    await detail.waitFor();await row.scrollIntoViewIfNeeded();
    const thumb=row.locator('[data-entry-card-art="'+id+'"] img');
    await thumb.waitFor();
    const lazyProof={selector:'[data-eid="'+id+'"] [data-entry-card-art="'+id+'"] img',url:url,w:w,h:h,real:real};
    await p.waitForFunction(async ({selector,url,w,h,real})=>{
     const im=document.querySelector(selector);
     const ready=i=>i?.isConnected&&i.getAttribute('src')===url&&i.currentSrc===new URL(url,document.baseURI).href&&i.complete&&(real?(i.naturalWidth>0&&i.naturalHeight>0):(i.naturalWidth===w&&i.naturalHeight===h));
     if(!ready(im))return false;
     await new Promise(requestAnimationFrame);
     return ready(im)&&document.querySelector(selector)===im;
    },lazyProof,{timeout:30000});
    await thumb.evaluate(async (im,{url,w,h,real})=>{
     await im.decode();
     if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||!(real?(im.naturalWidth>0&&im.naturalHeight>0):(im.naturalWidth===w&&im.naturalHeight===h)))
      throw Error('Exact closed artwork changed during decode');
    },lazyProof);
    assert.equal(await thumb.getAttribute('src'),url);
    assert.equal(await thumb.getAttribute('alt'),'');
    assert.equal(await thumb.getAttribute('referrerpolicy'),'no-referrer');
    assert.equal(await row.locator('[data-entry-art] img').count(),0);
    await detail.press('Enter');
    const img=row.locator('[data-entry-art] img');
    await img.scrollIntoViewIfNeeded(); await img.evaluate(n=>n.decode());
    assert.equal(await img.getAttribute('src'),url);
    assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer');
    assert.deepEqual(await img.evaluate(n=>[n.naturalWidth,n.naturalHeight]),[w,h]);
    assert.ok(requests.slice(count).some(([src,referer])=>src===url&&referer===undefined));
    assert.ok(requests.slice(count).every(([,referer])=>referer===undefined));
    assert.ok(modules.length>shardCount);
    const caption=row.locator('[data-entry-art] figcaption');
    assert.match(await caption.innerText(),/Artwork: Grinding Gear Games/);
    assert.equal(await caption.getByRole('link',{name:/PoE2DB/}).getAttribute('href'),provenance.card);
    assert.match(await row.locator('.database-version-note').innerText(),/stats may not match this patch/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.close();
   }
   assert.deepEqual(unexpected,[]); assert.deepEqual(errors,[]);
   console.log(width+': '+ids.length+' exact weapon disclosures, collapsed thumbnails and no Home art traffic ('+(real?'real CDN':'controlled transport')+')');
  }finally{await c.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
