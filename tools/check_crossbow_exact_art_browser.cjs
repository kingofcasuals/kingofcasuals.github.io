'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const corrected=['Cumbrous Crossbow','Dedalian Crossbow','Esoteric Crossbow'];
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const old=['Engraved Crossbow','Painted Crossbow','Varnished Crossbow'];
const image='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/2HCrossbow04.webp';
const href=n=>'https://poe2db.tw/us/'+n.replaceAll(' ','_');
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
   approved.set(image,{width:108,height:316});
   await p.route('**/*',r=>{
    const req=r.request(),u=req.url();
    if(u.startsWith(base))return r.continue();
    const art=approved.get(u);
    if(req.resourceType()!=='image'||!art||req.headers().referer!==undefined){
     off.push(u);return r.abort();
    }
    return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
   });
  const open=async name=>{if(e==='webkit')await p.goto('about:blank');
   await p.goto(base+'#item='+encodeURIComponent('base:'+name.toLowerCase().replaceAll(' ','-')+':regular'));
   return p.getByRole('region',{name:name+' item details',exact:true});
  };
  for(const name of [...corrected,'Makeshift Crossbow']){
   const card=await open(name),id='base:'+name.toLowerCase().replaceAll(' ','-')+':regular',art=exactArt[id];
   const fig=card.locator('figure[data-catalogue-art]'),img=fig.locator('img');
   await fig.waitFor();await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
   A.equal(await card.locator('a[href="'+href(name)+'"]').count(),1,name);
   A.equal(await fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),href(name),name);
   A.equal(await img.getAttribute('src'),art.image,name);
   A.equal(await img.getAttribute('referrerpolicy'),'no-referrer',name);
   A.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
   A.equal(await card.locator('[data-item-icon-links],[data-reviewed-base-art]').count(),0,name);
   A.equal(await card.locator('img,iframe').count(),1,name);
   // Detail art and the viewport-lazy main-card thumbnail are different slots.
   // Bring the exact main-card slot into view before demanding its image.
   const thumbSelector='[data-item-card-art='+JSON.stringify(id)+']';
   const thumb=p.locator(thumbSelector),thumbImage=thumb.locator('img');
   try{
    await thumb.waitFor({state:'attached'});
    A.equal(await thumb.count(),1,name+' exact main-card thumbnail');
    await thumb.scrollIntoViewIfNeeded();
    A.equal(await p.locator('[data-item-card-art='+JSON.stringify(id)+'] img').getAttribute('src'),art.image,name);
    // Keep the single native decode; on rejection distinguish this actual image
    // from a replacement subsequently found by the existing locator diagnostic.
    const decodeDiagnosticPrefix='FAILED crossbow exact decoding element ';
    const decodeDiagnostic=message=>{
     if(message.text().startsWith(decodeDiagnosticPrefix))console.error(message.text());
    };
    p.on('console',decodeDiagnostic);
    try{
     await thumbImage.evaluate(async(i,{selector,prefix})=>{
      const originalSlot=i.closest(selector),events=[];
      const state=n=>n?{connected:n.isConnected,src:n.getAttribute('src'),currentSrc:n.currentSrc,complete:n.complete,natural:[n.naturalWidth,n.naturalHeight],loading:n.loading,decoding:n.decoding}:null;
      const before={hash:location.hash,image:state(i),sameSlot:originalSlot===document.querySelector(selector),at:performance.now()};
      const observed=event=>{if(events.length<8)events.push({type:event.type,trusted:event.isTrusted,exact:event.target===i,at:performance.now(),image:state(i)});};
      i.addEventListener('load',observed);i.addEventListener('error',observed);
      try{await i.decode();}
      catch(error){
       try{
        const currentSlot=document.querySelector(selector),currentImage=currentSlot?.querySelector('img');
        const geometry=n=>{
         if(!n)return null;
         const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
         return {rect:r.toJSON(),centerHit:!!hit&&n.contains(hit),hit:hit?{tag:hit.tagName,id:hit.id,classes:[...hit.classList].slice(0,8),role:hit.getAttribute('role'),itemSlot:hit.closest('[data-item-card-art]')?.dataset.itemCardArt}:null};
        };
        console.error(prefix+JSON.stringify({error:{name:error.name,message:error.message},before,events,
         after:{hash:location.hash,at:performance.now(),scrollX,scrollY,sameImage:i===currentImage,sameSlot:originalSlot===currentSlot,
          originalImage:state(i),currentImage:state(currentImage),originalSlotConnected:originalSlot?.isConnected,
          originalImageGeometry:geometry(i),originalSlotGeometry:geometry(originalSlot),currentImageGeometry:geometry(currentImage),currentSlotGeometry:geometry(currentSlot)}}));
       }catch{}
       throw error;
      }finally{i.removeEventListener('load',observed);i.removeEventListener('error',observed);}
     },{selector:thumbSelector,prefix:decodeDiagnosticPrefix});
    }finally{p.off('console',decodeDiagnostic);}
    A.equal(await thumbImage.getAttribute('referrerpolicy'),'no-referrer',name);
    const witness=await thumbImage.evaluate(i=>{
     const r=i.getBoundingClientRect(),v=visualViewport,top=v?.offsetTop||0,left=v?.offsetLeft||0;
     return {loaded:i.complete&&i.naturalWidth>0&&i.naturalHeight>0,natural:[i.naturalWidth,i.naturalHeight],visible:r.width>0&&r.height>0&&r.bottom>top&&r.right>left&&r.top<top+(v?.height||innerHeight)&&r.left<left+(v?.width||innerWidth)};
    });
    A.ok(witness.loaded&&witness.visible,JSON.stringify({name,witness}));
    A.deepEqual(witness.natural,[art.width,art.height],name+' decoded main-card dimensions');
   }catch(error){
    try{
     console.error('FAILED crossbow main-card art',JSON.stringify(await p.evaluate(({selector,id})=>{
      const s=document.querySelector(selector),i=s?.querySelector('img'),r=s?.getBoundingClientRect(),v=visualViewport;
      return {hash:location.hash,history:history.length,query:document.querySelector('#search-global')?.value,version:document.querySelector('[data-item-results] select')?.value,
       status:document.querySelector('[data-item-status]')?.textContent,rows:[...document.querySelectorAll('[data-item-list] button[data-item-id]')].map(n=>n.dataset.itemId),
       currentDetail:[...document.querySelectorAll('[data-item-list] [role=region]')].map(n=>n.getAttribute('aria-label')).filter(Boolean),expected:id,scrollY,
       viewport:{width:v?.width||innerWidth,height:v?.height||innerHeight,top:v?.offsetTop||0,left:v?.offsetLeft||0},
       slot:s?{connected:s.isConnected,rect:r?.toJSON(),unavailable:s.hasAttribute('data-card-art-unavailable'),image:i?.getAttribute('src'),complete:i?.complete,natural:[i?.naturalWidth,i?.naturalHeight],centerHit:r?!!s.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)):false}:null};
     },{selector:thumbSelector,id})));
    }catch{}
    throw error;
   }
   if(name==='Dedalian Crossbow')A.match(await card.innerText(),/Aimed Shot/);
   if(name==='Makeshift Crossbow')A.match(await card.innerText(),/6–11/);
  }
  A.deepEqual(off,[]);
  for(const name of old){
   const card=await open(name),fig=card.locator('.item-catalogue-art [data-catalogue-art]');
   await fig.waitFor();
   A.equal(await fig.locator('img').getAttribute('src'),image,name);
   A.equal(await fig.locator('img').getAttribute('referrerpolicy'),'no-referrer',name);
   A.equal(await fig.getByRole('link').getAttribute('href'),href(name),name);
   A.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
  }
  A.deepEqual(off,[]);
  await p.close();
  console.log('PASS',e,width,'three corrected crossbow art links, one existing link, three valid original images, unchanged stats');
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
