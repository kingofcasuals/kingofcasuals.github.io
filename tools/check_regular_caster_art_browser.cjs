'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const authoredArt=require('../docs/poe2/entry-art.json');
async function approvedThumbnails(){
 const r=await fetch(new URL('data/item-catalogue/index.json',base));assert.ok(r.ok);
 const index=await r.json();
 return new Set(index.items.flatMap(({thumbnail:t})=>t?.image?[t.image]:t?.entry_id&&authoredArt[t.entry_id]?[authoredArt[t.entry_id][0]]:[]));
}
const thumbnailRequest=(r,allowed)=>r.resourceType()==='image'&&r.headers().referer===undefined&&allowed.has(r.url());
const rows=[
 ['Wand','Acrid Attuned Bone Critical Galvanic Offering Primordial Siphoning Torture Volatile Withered'],
 ['Staff','Ashen Chiming Dark Gelid Icicle Pyrophyte Ravenous Reaping Roaring Voltaic'],
].flatMap(([slot,group])=>group.split(' ').map(prefix=>prefix+' '+slot));
const mapped=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const promoted=new Map(rows.map(n=>{const id='base:'+n.toLowerCase().replaceAll(' ','-')+':regular';return [id,mapped[id]];}));
assert.equal(promoted.size,21);assert.ok([...promoted.values()].every(Boolean));
const promotedImages=new Map([...promoted.values()].map(a=>[a.image,a]));
const inline=new Map([
 ['Frigid Wand','OneHandWeapons/Wands/Basetypes/Wand10'],
 ['Searing Wand','OneHandWeapons/Wands/Basetypes/Wand10b'],
 ['Dueling Wand','OneHandWeapons/Wands/Basetypes/Wand13'],
 ['Druidic Staff','TwoHandWeapons/Staves/Basetypes/Staff04'],
 ['Rending Staff','TwoHandWeapons/Staves/Basetypes/Staff07'],
 ['Paralysing Staff','TwoHandWeapons/Staves/Basetypes/Staff11'],
 ['Sanctified Staff','TwoHandWeapons/Staves/Basetypes/Staff12'],
].map(([name,stem])=>[name,'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/'+stem+'.webp']));
const knownInline=new Set(inline.values());
(async()=>{
 const allowed=await approvedThumbnails();
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const offsite=[],errors=[],inlineRequests=new Set();
  let delayDetail=null;
  const detailGate=id=>{
   let release;
   const held=new Promise(resolve=>{release=resolve;});
   const stem=id.replaceAll(':','--');
   const matches=u=>{
    const path=new URL(u).pathname.split('/').pop();
    return path.startsWith(stem+'.')&&/\.[a-f0-9]{64}\.json$/.test(path);
   };
   const requested=page.waitForRequest(r=>r.url().startsWith(base)&&matches(r.url()),{timeout:12000});
   requested.catch(()=>{}); // preserve the exact rejection for assertPending
   delayDetail={matches,held};
   return {requested,release:()=>{delayDetail=null;release();}};
  };
  async function assertPending(panel,gate){
   try{
    await Promise.all([gate.requested,panel.getByText('Loading item details…',{exact:true}).waitFor({state:'visible'})]);
    const status=panel.locator('.item-catalogue-art > .starter-note');
    assert.equal(await status.count(),1);
    assert.equal(await status.textContent(),'');
    assert.equal(await panel.getByText('No exact artwork verified for this item.',{exact:true}).count(),0);
    assert.equal(await panel.locator('.item-catalogue-art img, .item-catalogue-art iframe').count(),0);
   }finally{gate.release();}
  }
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(base)){
    const gate=delayDetail;
    if(gate?.matches(url))return gate.held.then(()=>r.continue());
    return r.continue();
   }
   if(!thumbnailRequest(r.request(),allowed)&&!(knownInline.has(url)&&r.request().resourceType()==='image'&&r.request().headers().referer===undefined))offsite.push(url);
   const art=promotedImages.get(url);
   if(art&&thumbnailRequest(r.request(),allowed))return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
   if(knownInline.has(url)){inlineRequests.add(url);return r.fulfill({status:200,contentType:'image/svg+xml',
    body:'<svg xmlns="http://www.w3.org/2000/svg" width="108" height="316"><rect width="108" height="316" fill="#555"/></svg>'});}
   return r.abort();
  });
  async function exactDecodedArt(proof){
   // Playwright evaluates waitForFunction predicates synchronously. Returning
   // a Promise that resolves false can be mistaken for readiness. Return the
   // actual ready image node synchronously, then decode that exact handle.
   const deadline=performance.now()+12000;
   let ready,failed=false;
   async function withinDeadline(promise,phase){
    let timer;
    const remaining=deadline-performance.now();
    const timeout=()=>Error('Exact caster artwork exceeded 12000ms: '+phase);
    if(remaining<=0){Promise.resolve(promise).catch(()=>{});throw timeout();}
    try{
     const value=await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(timeout()),remaining);})]);
     if(performance.now()>deadline)throw timeout();
     return value;
    }finally{clearTimeout(timer);}
   }
   try{
    ready=await page.waitForFunction(({selector,url,w,h})=>{
     const im=document.querySelector(selector),absolute=new URL(url,document.baseURI).href;
     return im?.isConnected&&im.getAttribute('src')===url&&im.currentSrc===absolute&&im.complete&&im.naturalWidth===w&&im.naturalHeight===h?im:false;
    },proof,{timeout:Math.max(1,deadline-performance.now())});
    await withinDeadline(ready.evaluate(async (im,{selector,url,w,h})=>{
     const absolute=new URL(url,document.baseURI).href;
     const same=i=>i?.isConnected&&document.querySelector(selector)===i&&i.getAttribute('src')===url&&i.currentSrc===absolute&&i.complete&&i.naturalWidth===w&&i.naturalHeight===h;
     const state=i=>({sameNode:document.querySelector(selector)===i,connected:i?.isConnected,src:i?.getAttribute('src'),currentSrc:i?.currentSrc,complete:i?.complete,w:i?.naturalWidth,h:i?.naturalHeight,loading:i?.loading,visibility:document.visibilityState,hash:location.hash});
     if(!same(im))throw Error('Exact caster artwork changed before frame: '+JSON.stringify(state(im)));
     await new Promise(requestAnimationFrame);
     if(!same(im))throw Error('Exact caster artwork changed after frame: '+JSON.stringify(state(im)));
     const before=state(im);
     try{await im.decode();}
     catch(error){
      throw Error('Exact caster native decode rejected: '+JSON.stringify({name:error.name,message:error.message,before,after:state(im)}));
     }
     if(!same(im))throw Error('Exact caster artwork changed during decode: '+JSON.stringify({before,after:state(im)}));
    },proof),'same-node frame/decode');
   }catch(error){
    failed=true;
    console.error('Caster art readiness/decode',engine,width,proof,error.message);
    throw error;
   }finally{
    if(ready){
     try{await withinDeadline(ready.dispose(),'handle disposal');}
     catch(error){if(!failed)throw error;console.error('Caster art handle cleanup',engine,width,proof,error.message);}
    }
   }
  }
  async function open(name,itemId){
   if(engine==='webkit')await page.goto('about:blank');
   const id=itemId||'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
   await page.goto(base+'#item='+encodeURIComponent(id));
   return page.getByRole('region',{name:name+' item details',exact:true});
  }
  for(const name of width===390?rows:['Withered Wand','Torture Wand','Ashen Staff','Ravenous Staff']){
   const id='base:'+name.toLowerCase().replaceAll(' ','-')+':regular',art=promoted.get(id);
   const gate=name===(width===390?rows[0]:'Withered Wand')?detailGate(id):null;
   const panel=await open(name),head=panel.locator('[data-reviewed-properties] h4');
   if(gate)await assertPending(panel,gate);
   const a=head.getByRole('link',{name:'PoE2DB ↗',exact:true});await a.waitFor();
   const href='https://poe2db.tw/us/'+name.replaceAll(' ','_');
   assert.equal(await a.getAttribute('href'),href);
   assert.equal(await head.locator('a[href="'+href+'"]').count(),1);
   const fig=panel.locator('figure[data-catalogue-art]'),img=fig.locator('img');
   await fig.waitFor();await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
   assert.equal(await img.getAttribute('src'),art.image);
   assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(await fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),href);
   assert.equal(await panel.locator('a[href="'+href+'"]').count(),2);
   assert.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
   assert.equal(await panel.locator('[data-item-icon-links]').count(),0);
   assert.equal(await panel.locator('img,iframe').count(),1);
   assert.equal(await panel.getByText(/No exact artwork verified|Item card reference/).filter({visible:true}).count(),0,name);
   assert.ok(await panel.getByText('Granted skill',{exact:true}).count());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   // Direct-item Details may scroll its large picture ahead of the background
   // card's lazy IntersectionObserver. Check the actual closed card in view.
   const toggle=page.locator('[data-item-id='+JSON.stringify(id)+']');
   assert.equal(await toggle.count(),1,id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'true',id);
   await toggle.press('Enter');
   await page.locator('[data-item-id='+JSON.stringify(id)+'][aria-expanded="false"]').waitFor();
   const slot=page.locator('[data-item-card-art='+JSON.stringify(id)+']');
   assert.equal(await slot.count(),1,id);
   await slot.scrollIntoViewIfNeeded();
   const thumb=slot.locator('img');await thumb.waitFor({state:'visible'});
   const thumbProof={selector:'[data-item-card-art='+JSON.stringify(id)+'] img',url:art.image,w:art.width,h:art.height};
   await exactDecodedArt(thumbProof);
   assert.equal(await thumb.getAttribute('src'),art.image,id);
   assert.equal(await thumb.getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await thumb.evaluate(i=>i.naturalWidth+'x'+i.naturalHeight),art.width+'x'+art.height,id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  const coinGate=detailGate('coin:prospero-s-coin:regular');
  const old=await open("Prospero's Coin",'coin:prospero-s-coin:regular');
  await assertPending(old,coinGate);
  // Wait for the real item and its final artwork state, not the transient placeholder.
  await old.locator('dl').first().waitFor({state:'visible'});
  const heldArt=old.locator('.item-catalogue-art[hidden]');
  await heldArt.waitFor({state:'attached'});
  assert.equal(await heldArt.getByText('No exact artwork verified for this item.',{exact:true}).isVisible(),false);
  assert.equal(await old.locator('[data-item-icon-links], .item-catalogue-art img, .item-catalogue-art iframe').count(),0);
  assert.equal(await page.locator('[data-item-card-art="coin:prospero-s-coin:regular"]').count(),0);
  assert.deepEqual(offsite,[]);
  if(width===390){
   const id='base:acrid-wand:regular',art=promoted.get(id);
   // Fresh BrowserContext within this same native browser: no earlier successful
   // decode or same-document image-cache entry can satisfy the negative test.
   const failedPage=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   failedPage.setDefaultTimeout(12000);
   failedPage.on('pageerror',e=>errors.push(e.message));
   const aborts=[],failures=[],witnesses=[];
   let releaseAbort;
   const holdAbort=new Promise(resolve=>{releaseAbort=resolve;});
   const exact=r=>r.url()===art.image&&thumbnailRequest(r,allowed);
   failedPage.on('requestfailed',r=>{if(exact(r))failures.push(r);});
   try{
    await failedPage.route('**/*',async route=>{
     const req=route.request(),url=req.url();
     if(url.startsWith(base))return route.continue();
     if(exact(req)){
      aborts.push(req);
      const witness=failedPage.waitForEvent('requestfailed',{predicate:r=>r===req,timeout:12000});
      witness.catch(()=>{}); // exact failure remains required after the consumer fallbacks
      witnesses.push(witness);
      // Keep each real request pending until both consumers have attached.
      await holdAbort;
      return route.abort('failed');
     }
     if(!thumbnailRequest(req,allowed)&&!(knownInline.has(url)&&req.resourceType()==='image'&&req.headers().referer===undefined))offsite.push(url);
     return route.abort();
    });
    const requested=failedPage.waitForRequest(exact,{timeout:12000});
    const terminal=failedPage.waitForEvent('requestfailed',{predicate:exact,timeout:12000});
    requested.catch(()=>{});terminal.catch(()=>{});
    await failedPage.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const broken=failedPage.getByRole('region',{name:'Acrid Wand item details',exact:true});
    const img=broken.locator('figure[data-catalogue-art] img');
    const thumbSlot=failedPage.locator('[data-item-card-art='+JSON.stringify(id)+']');
    await img.waitFor({state:'attached'});
    assert.equal(await img.getAttribute('src'),art.image);
    assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer');
    await thumbSlot.scrollIntoViewIfNeeded();
    const thumb=thumbSlot.locator('img');
    await thumb.waitFor({state:'attached'});
    assert.equal(await thumb.getAttribute('src'),art.image);
    assert.equal(await thumb.getAttribute('referrerpolicy'),'no-referrer');
    const sent=await requested;
    assert.equal(sent.url(),art.image);assert.equal(sent.resourceType(),'image');
    assert.equal(sent.headers().referer,undefined);
    assert.equal(await img.evaluate(i=>i.complete),false);
    releaseAbort();
    const failed=await terminal;
    assert.equal(failed.url(),art.image);assert.ok(failed.failure()?.errorText);
    const failure=broken.locator('.item-catalogue-art > .starter-note').filter({hasText:/^Exact artwork could not load\./});
    await failure.waitFor({state:'visible'});
    assert.equal(await failure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source);
    assert.match(await failure.innerText(),/Artwork: Grinding Gear Games/);
    assert.equal(await broken.locator('.item-catalogue-art img').count(),0);
    assert.equal(await broken.getByText('No exact artwork verified for this item.',{exact:true}).count(),0);
    await thumbSlot.locator('img').waitFor({state:'detached'});
    assert.equal(await thumbSlot.getAttribute('data-card-art-unavailable'),'');
    // Native engines may coalesce the two real image consumers or issue
    // distinct requests. Every actual request must have its own terminal failure.
    assert.ok(aborts.length>=1&&aborts.length<=2,JSON.stringify(aborts.map(r=>r.url())));
    assert.equal(new Set(aborts).size,aborts.length);
    assert.equal(witnesses.length,aborts.length);
    const ended=await Promise.all(witnesses);
    assert.equal(new Set(ended).size,aborts.length);
    assert.deepEqual(new Set(ended),new Set(aborts));
    assert.deepEqual(new Set(failures),new Set(aborts));
    assert.equal(failures.length,aborts.length);
    for(const req of ended){
     assert.ok(exact(req));
     assert.ok(req.failure()?.errorText);
    }
    assert.ok(aborts.includes(sent));assert.ok(ended.includes(failed));
    assert.deepEqual(offsite,[]);
   }finally{
    releaseAbort();
    await failedPage.close();
   }
  }
  if(width===390){
   for(const [name,href] of inline){
    const panel=await open(name),figure=panel.locator('.item-catalogue-art :is([data-entry-art],[data-catalogue-art])');
    const img=figure.locator('img');
    await img.waitFor();
    await img.scrollIntoViewIfNeeded();
    // Inline entry art is also lazy for ledger-backed rows. All seven routes
    // above return the same controlled 108×316 SVG, not the authored size.
    const inlineID='base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
    const inlineProof={selector:'#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+inlineID)+'] .item-catalogue-art :is([data-entry-art],[data-catalogue-art]) img',url:href,w:108,h:316};
    await exactDecodedArt(inlineProof);
    assert.equal(await img.getAttribute('src'),href);
    assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    assert.equal(await figure.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
    assert.equal(await panel.locator('[data-item-icon-links]').count(),0);
   }
   assert.deepEqual([...inlineRequests].sort(),[...knownInline].sort());
   assert.deepEqual(offsite,[]);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS',engine,width,'caster artwork references, quiet current coin, existing inline');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
