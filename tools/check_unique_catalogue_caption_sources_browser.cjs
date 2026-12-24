const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
if(!process.argv[2])throw Error('Usage: node tools/check_unique_catalogue_caption_sources_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href, U=require('../docs/poe2/data/item-catalogue-unique-art.json');
// This suite measures Details art in isolation. A visible main-card thumbnail
// can fetch the very same URL first; the separate main-card suite tests that path.
async function isolateExpandedArtwork(context){
 await context.addInitScript(()=>{
  // Keep the real card layout and reserved footprint, but isolate the
  // expanded image's request lifecycle from the independent thumbnail.
  const observe=IntersectionObserver.prototype.observe;
  IntersectionObserver.prototype.observe=function(el){
   if(el.matches('[data-entry-card-art],[data-item-card-art],[data-standard-item-image-reference][data-standard-parent-id]'))return;
   return observe.call(this,el);
  };
 });
}
const official=Object.entries(U).filter(([,x])=>x.edition==='announcement').map(([id])=>id);
const gallery=['unique:ashcaller:regular','unique:belmund-s-bane:regular'];
const repaired={
 'unique:belmund-s-bane:regular':'Belmunds_Bane',
 'unique:belmund-s-bandolier:regular':'Belmunds_Bandolier',
 'unique:daresso-s-defiance:regular':'Daressos_Defiance',
 'unique:solerai-s-radiance:regular':'Solerais_Radiance',
};
const controls={
 'unique:molten-tenet:regular':'0.5.5 artwork (as Infernoclasp)',
 'unique:fidelio:regular':'1.0 teaser artwork',
 'unique:hiltless:regular':'1.0 showcase artwork',
 'unique:death-s-hand:regular':'Artwork',
};
a.equal(official.length,15);
a.equal(U['unique:death-s-hand:regular'].source,'https://poe2db.tw/us/Deaths_Hand','canonical 1.0 Clasped Sceptre link');
const ids=[...new Set([...official,...gallery,...Object.keys(repaired),...Object.keys(controls)])];
const byImage=new Map(ids.map(id=>[U[id].image,U[id]]));
const px=(before,after,name)=>a.ok(Math.abs(before-after)<1,name+' changed '+(after-before)+'px');
(async()=>{const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});try{
 for(const width of [390,1920]){
  const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await isolateExpandedArtwork(ctx);
   const page=await ctx.newPage();page.setDefaultTimeout(10000);
   let gate=null, corrupt=null;
   let corruptHits=0;
   await ctx.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(base))return route.continue();
    if(!byImage.has(url))return route.abort();
    if(gate&&gate.url===url){gate.seen();await gate.release;}
    if(corrupt===url){
     corruptHits++;
     return route.fulfill({contentType:'image/svg+xml',headers:{'cache-control':'no-store'},body:'invalid image bytes'});
    }
    const rec=byImage.get(url);
    return route.fulfill({status:200,contentType:'image/svg+xml',headers:{'cache-control':'no-store'},body:`<svg xmlns="http://www.w3.org/2000/svg" width="${rec.width}" height="${rec.height}"><rect width="100%" height="100%"/></svg>`});
   });
   const open=async id=>{
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const panel=page.locator('[id="item-panel-'+id+'"][role="region"]');
    await panel.locator('.item-catalogue-art figure').waitFor({state:'attached'});
    const details=panel.locator('.entry-detail-inner > [aria-live="polite"]');
    a.doesNotMatch(await details.innerText(),/Loading item details/);
    return panel;
   };
   const dimensions=panel=>panel.evaluate(el=>{
    const found=s=>el.querySelector(s).getBoundingClientRect();
    const art=found('.item-catalogue-art'), pic=found('.item-catalogue-art img'), details=found('.entry-detail-inner > [aria-live="polite"]');
    return [pic.width,pic.height,art.height,details.top-art.top];
   });
   const checkCaption=async(id,caption)=>{
    const rec=U[id], text=await caption.innerText();
    const namedLink=caption.getByRole('link',{name:'PoE2DB',exact:true});
    a.equal(await namedLink.getAttribute('href'),repaired[id]?'https://poe2db.tw/us/'+repaired[id]:rec.source,id);
    a.match(text,/© Grinding Gear Games/);
    const source=caption.getByRole('link',{name:'Open GGG announcement image ↗',exact:true});
    a.equal(await source.count(),official.includes(id)?1:0,id);
    if(official.includes(id)){
     a.match(text,/1\.0 announcement artwork/);
     a.equal(await source.getAttribute('href'),rec.image,id);
     a.ok(await source.isVisible());
    }
    if(gallery.includes(id))a.match(text,/PoE2DB gallery artwork \(1\.0 client match not verified\)/);
    if(controls[id])a.ok(text.startsWith(controls[id]+' · '),id+' retained edition/credit');
   };
   for(const id of ids){
    const rec=U[id], reserve=official.includes(id)||gallery.includes(id);
    let seen,release,signal,unblock;
    if(reserve){
     signal=new Promise(r=>{seen=r;});release=new Promise(r=>{unblock=r;});
     gate={url:rec.image,seen,release,unblock};
    }
    try{
     const panel=await open(id);
     const slot=panel.locator('.item-catalogue-art'), figure=slot.locator('figure'),image=figure.locator('img');
     let before;
     if(reserve){
      await slot.getByText('Loading artwork…',{exact:true}).waitFor();
      await Promise.race([signal,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('No exact pending image request for '+id)),9000);timer.unref();})]);
      a.equal(await figure.isVisible(),false,id+' no pending caption focus');
      a.equal(await slot.locator('[data-catalogue-art-caption] a:focus').count(),0);
      before=await dimensions(panel);
      a.ok(before.every(v=>v>0),id+' has reserved footprint');
      unblock();
     }
     await figure.waitFor();
     await image.evaluate(i=>i.decode());
     a.equal(await image.getAttribute('src'),rec.image,id);
     a.deepEqual(await image.evaluate(i=>[i.naturalWidth,i.naturalHeight]),[rec.width,rec.height],id);
     if(before){
      const after=await dimensions(panel);
      before.forEach((v,i)=>px(v,after[i],id+' art dimension '+i));
     }
     await checkCaption(id,figure.locator('figcaption'));
    }finally{if(gate){gate.unblock();gate=null;}}
   }
   for(const id of ['unique:abyssus:regular',...gallery]){
    const fresh=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
    try{
     await isolateExpandedArtwork(fresh);
     const p=await fresh.newPage();p.setDefaultTimeout(10000);
     let hit=0;
     await fresh.route('**/*',r=>{
      if(r.request().url().startsWith(base))return r.continue();
      if(r.request().url()===U[id].image){hit++;return r.fulfill({contentType:'image/svg+xml',headers:{'cache-control':'no-store'},body:'broken image bytes'});}
      return r.abort();
     });
     // Cold navigation and image delivery have separate bounded checks. Start the
     // visible decode-warning assertion only after the one injected response exists.
     const panel=p.locator('[id="item-panel-'+id+'"][role="region"]'), slot=panel.locator('.item-catalogue-art'),message=slot.locator('.starter-note');
     const [broken]=await Promise.all([
      p.waitForResponse(r=>r.url()===U[id].image&&r.ok(),{timeout:30000}),
      (async()=>{
       await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded',timeout:30000});
       await slot.scrollIntoViewIfNeeded();
      })(),
     ]);
     a.equal(broken.url(),U[id].image,id);
     await message.getByText('Exact artwork could not load.',{exact:true}).waitFor();
     a.equal(hit,1);a.equal(await slot.locator('figure').count(),0);
     a.equal(await slot.getAttribute('data-catalogue-art-pending'),null);
     await checkCaption(id,message);
     const focus=official.includes(id)?message.getByRole('link',{name:'Open GGG announcement image ↗',exact:true}):message.getByRole('link',{name:'PoE2DB',exact:true});
     await focus.focus();a.ok(await focus.evaluate(el=>document.activeElement===el));
     const [scope,witness]={
      'unique:abyssus:regular':['[data-current-armour-next]','Every Rage also grants 1 Life gained per enemy killed'],
      'unique:ashcaller:regular':['[data-current-weapon-tooltip]','Gain 50% of Damage as Extra Fire Damage'],
      'unique:belmund-s-bane:regular':['[data-current-weapon-tooltip]','Weapon Hits Impale five times'],
     }[id];
     const details=panel.locator(scope);
     a.equal(await details.count(),1,id+' one current details section after art failure');
     await details.getByText(witness,{exact:true}).waitFor({state:'visible'});
    }finally{await fresh.close();}
   }
   console.log('PASS',engine,width,official.length,'official credits, 2 qualified gallery captions, 4 exact repaired destinations, 17 stable deferred layouts, 3 forced decode/focus paths, and unchanged historical/teaser/showcase/held controls.');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
