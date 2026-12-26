'use strict';
const A=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const corrected=['Messer','Falchion','Dark Blade'];
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const stem='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Basetypes/';
const keep={'Kopis':stem+'1HSword11.webp','Machete':stem+'1HSword07.webp','Slaughter Blade':stem+'1HSword07.webp'};
const nameUrl=n=>'https://poe2db.tw/us/'+n.replaceAll(' ','_');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),off=[];
  p.setDefaultTimeout(10000);
   const catalogue=await p.request.get(new URL('data/item-catalogue/index.json',base).href);
   A.ok(catalogue.ok(),'compiled thumbnail index should load');
   const authored=require('../docs/poe2/entry-art.json');
   const approved=new Map();
   for(const {thumbnail:t} of (await catalogue.json()).items){
    const a=t?.entry_id?authored[t.entry_id]:null;
    if(t?.image)approved.set(t.image,t);
    else if(a)approved.set(a[0],{width:a[1],height:a[2]});
   }
   for(const url of Object.values(keep))approved.set(url,{width:212,height:316});
   await p.route('**/*',r=>{
    const req=r.request(),u=req.url();
    if(u.startsWith(base))return r.continue();
    const art=approved.get(u);
    if(req.resourceType()!=='image'||!art||req.headers().referer!==undefined){
     off.push(u);return r.abort();
    }
    return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
   });
  async function exactDecodedArt(proof){
   // Playwright evaluates waitForFunction predicates synchronously. Returning
   // a Promise that resolves false can be mistaken for readiness. Return the
   // actual ready image node synchronously, then decode that exact handle.
   const deadline=performance.now()+10000;
   let ready,failed=false;
   async function withinDeadline(promise,phase){
    let timer;
    const remaining=deadline-performance.now();
    const timeout=()=>Error('Exact sword artwork exceeded 10000ms: '+phase);
    if(remaining<=0){Promise.resolve(promise).catch(()=>{});throw timeout();}
    try{
     const value=await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(timeout()),remaining);})]);
     if(performance.now()>deadline)throw timeout();
     return value;
    }finally{clearTimeout(timer);}
   }
   try{
    ready=await p.waitForFunction(({selector,toggleSelector,url,w,h})=>{
     const im=document.querySelector(selector),absolute=new URL(url,document.baseURI).href;
     return document.querySelector(toggleSelector)?.getAttribute('aria-expanded')==='false'&&im?.isConnected&&im.getAttribute('src')===url&&im.currentSrc===absolute&&im.complete&&im.naturalWidth===w&&im.naturalHeight===h?im:false;
    },proof,{timeout:Math.max(1,deadline-performance.now())});
    await withinDeadline(ready.evaluate(async (im,{selector,toggleSelector,url,w,h})=>{
     const absolute=new URL(url,document.baseURI).href;
     const same=i=>document.querySelector(toggleSelector)?.getAttribute('aria-expanded')==='false'&&i?.isConnected&&document.querySelector(selector)===i&&i.getAttribute('src')===url&&i.currentSrc===absolute&&i.complete&&i.naturalWidth===w&&i.naturalHeight===h;
     const state=i=>({closed:document.querySelector(toggleSelector)?.getAttribute('aria-expanded')==='false',sameNode:document.querySelector(selector)===i,connected:i?.isConnected,src:i?.getAttribute('src'),currentSrc:i?.currentSrc,complete:i?.complete,w:i?.naturalWidth,h:i?.naturalHeight,loading:i?.loading,visibility:document.visibilityState,hash:location.hash});
     if(!same(im))throw Error('Exact sword artwork changed before frame: '+JSON.stringify(state(im)));
     await new Promise(requestAnimationFrame);
     if(!same(im))throw Error('Exact sword artwork changed after frame: '+JSON.stringify(state(im)));
     const before=state(im);
     try{await im.decode();}
     catch(error){
      throw Error('Exact sword native decode rejected: '+JSON.stringify({name:error.name,message:error.message,before,after:state(im)}));
     }
     if(!same(im))throw Error('Exact sword artwork changed during decode: '+JSON.stringify({before,after:state(im)}));
    },proof),'same-node frame/decode');
   }catch(error){
    failed=true;
    console.error('Sword art readiness/decode',e,width,proof,error.message);
    throw error;
   }finally{
    if(ready){
     try{await withinDeadline(ready.dispose(),'handle disposal');}
     catch(error){if(!failed)throw error;console.error('Sword art handle cleanup',e,width,proof,error.message);}
    }
   }
  }
  const open=async name=>{if(e==='webkit')await p.goto('about:blank');
   await p.goto(base+'#item='+encodeURIComponent('base:'+name.toLowerCase().replaceAll(' ','-')+':regular'));
   return p.getByRole('region',{name:name+' item details',exact:true});};
  for(const name of corrected){
   const card=await open(name),id='base:'+name.toLowerCase().replaceAll(' ','-')+':regular',art=exactArt[id];
   const fig=card.locator('figure[data-catalogue-art]'),img=fig.locator('img');
   await fig.waitFor();await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
   const link=fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
   A.equal(await link.getAttribute('href'),nameUrl(name),name);
   A.equal(await card.locator('a[href="'+nameUrl(name)+'"]').count(),1,name);
   A.equal(await img.getAttribute('src'),art.image,name);
   A.equal(await img.getAttribute('referrerpolicy'),'no-referrer',name);
   A.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
   A.equal(await card.locator('[data-item-icon-links]').count(),0,name);
   A.equal(await card.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),1,name);
   // Direct-item Details may scroll its large picture ahead of the background
   // card's lazy IntersectionObserver. Check the actual closed card in view.
   const toggle=p.locator('[data-item-id='+JSON.stringify(id)+']');
   A.equal(await toggle.count(),1,id);
   A.equal(await toggle.getAttribute('aria-expanded'),'true',id);
   await toggle.press('Enter');
   await p.locator('[data-item-id='+JSON.stringify(id)+'][aria-expanded="false"]').waitFor();
   const slot=p.locator('[data-item-card-art='+JSON.stringify(id)+']');
   A.equal(await slot.count(),1,id);
   await slot.scrollIntoViewIfNeeded();
   const thumb=slot.locator('img');await thumb.waitFor({state:'visible'});
   const thumbProof={toggleSelector:'[data-item-id='+JSON.stringify(id)+']',selector:'[data-item-card-art='+JSON.stringify(id)+'] img',url:art.image,w:art.width,h:art.height};
   await exactDecodedArt(thumbProof);
   A.equal(await thumb.getAttribute('src'),art.image,id);
   A.equal(await thumb.getAttribute('referrerpolicy'),'no-referrer',id);
   A.equal(await thumb.evaluate(i=>i.naturalWidth+'x'+i.naturalHeight),art.width+'x'+art.height,id);
   A.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  A.deepEqual(off,[]);
  for(const [name,url] of Object.entries(keep)){
   const card=await open(name),fig=card.locator('.item-catalogue-art [data-catalogue-art]');
   await fig.waitFor();
   A.equal(await fig.locator('img').getAttribute('src'),url,name);
   A.equal(await fig.locator('img').getAttribute('referrerpolicy'),'no-referrer',name);
   A.equal(await fig.getByRole('link').getAttribute('href'),nameUrl(name),name);
   A.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
  }
  A.deepEqual(off,[]);
  await p.close();
  console.log('PASS',e,width,'three corrected sword links, original exact Kopis and paired shared artwork');
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
