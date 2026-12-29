'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {pins,held,schema}=require('./current_accessory_art_28_native_manifest.json');
const mapped=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const props=require('../docs/poe2/data/item-properties-1.0.json');
const ledgerArt=require('../docs/poe2/entry-art.json');
(async()=>{
 assert.equal(schema,1);assert.equal(Object.keys(pins).length,28);assert.equal(held.length,28);
 const index=await(await fetch(new URL('data/item-catalogue/index.json',base))).json(),byId=new Map(index.items.map(r=>[r.id,r]));
 const allowed=new Map();
 for(const v of Object.values(ledgerArt))allowed.set(v[0],{width:v[1],height:v[2]});
 for(const row of index.items)if(row.thumbnail?.image)allowed.set(row.thumbnail.image,row.thumbnail);
 for(const id of held){assert.equal(mapped[id],undefined,id);assert.equal(byId.get(id).thumbnail,undefined,id);}
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await browser.newPage({viewport:{width,height:790},hasTouch:width<600,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  const images=[],details=[],unapproved=[],pageErrors=[];
  p.on('pageerror',e=>pageErrors.push(e.message));
  await p.route('**/*',async route=>{
   const req=route.request(),url=req.url();
   if(url.startsWith(base)){
    if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(url))details.push(url);
    return route.continue();
   }
   if(allowed.has(url)&&req.resourceType()==='image'){
    images.push([url,req.headers().referer]);const {width:w,height:h}=allowed.get(url);
    return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#dcae61"/></svg>'});
   }
   if(req.resourceType()==='image')unapproved.push(url);return route.abort();
  });
  const loadedArt=async(selector,url)=>{
   const loc=p.locator(selector),{width:w,height:h}=allowed.get(url);
   const expected={selector,url,w,h};
   await loc.waitFor();await loc.scrollIntoViewIfNeeded();
   try{
    await p.waitForFunction(async ({selector,url,w,h})=>{
     const image=document.querySelector(selector);
     const ready=im=>im?.isConnected&&im.getAttribute('src')===url&&im.currentSrc===new URL(url,document.baseURI).href&&im.complete&&im.naturalWidth===w&&im.naturalHeight===h;
     if(!ready(image))return false;
     await new Promise(requestAnimationFrame);
     return ready(image)&&document.querySelector(selector)===image;
    },expected,{timeout:15000});
    await loc.evaluate(async(im,{url,w,h})=>{
     await im.decode();
     if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||im.naturalWidth!==w||im.naturalHeight!==h)
      throw Error('Exact loaded image changed during decode');
    },expected);
   }catch(error){
    console.error('Main-card image readiness/decode',engine,width,expected,
     await p.evaluate(selector=>{const im=document.querySelector(selector);return im&&{connected:im.isConnected,src:im.getAttribute('src'),currentSrc:im.currentSrc,complete:im.complete,w:im.naturalWidth,h:im.naturalHeight}},selector),images);
    throw error;
   }
  };


  const status=p.locator('#page-search-roadmap.active [data-item-status]');
  const query=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
  const version=p.getByRole('combobox',{name:'Version',exact:true});
  const cold=async()=>{
   await p.goto('about:blank');await p.goto(base+'#items');
   await status.filter({hasText:/^(?:Showing 1–25 of )?[1-9]\d* matching items\.$/}).waitFor();
   await p.locator('#page-search-roadmap.active [data-item-list] button[data-item-id]').first().waitFor({state:'attached'});
   await version.selectOption('current');
  };
  let closed=0,expanded=0;
  for(const [id,pin] of Object.entries(pins)){
   if(closed%20===0){const before=details.length;await cold();assert.equal(details.length,before);}
   const {art,name,slot,qualifier}=pin,row=byId.get(id),label=name+(qualifier?' ('+qualifier+')':'');
   assert.deepEqual(mapped[id],art,id);
   for(const peer of art.shared_with)assert.ok(mapped[peer].image===art.image&&mapped[peer].shared_with.includes(id),id);
   assert.deepEqual([row.name,row.kind,row.slot,row.variant,row.archive_variant_qualifier??null],[name,'base',slot,'regular',qualifier],id);
   assert.equal(row.historical_identity,undefined,id);assert.equal(row.reviewed_properties,true,id);
   assert.deepEqual(row.thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   const before=details.length;await query.fill(label);
   const toggle=p.getByRole('button',{name:'Details for '+label,exact:true});await toggle.waitFor();assert.equal(await toggle.getAttribute('data-item-id'),id);
   const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(id)+'] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal((await p.locator(selector).locator('..').getAttribute('data-art-era'))||'',art.shared_with.length?'Shared art':'',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);assert.equal(details.length,before,id+' closed no detail fanout');closed++;
  }
  if(width===390)for(const [id,pin] of Object.entries(pins)){
   if(expanded%12===0){const before=details.length;await cold();assert.equal(details.length,before);}
   const {art,name,qualifier,...rest}=pin,label=name+(qualifier?' ('+qualifier+')':''),before=details.length;
   await query.fill(label);const toggle=p.getByRole('button',{name:'Details for '+label,exact:true});await toggle.waitFor();assert.equal(await toggle.getAttribute('data-item-id'),id);await toggle.press('Enter');
   const panel=p.getByRole('region',{name:label+' item details',exact:true}),fig=panel.locator('figure[data-catalogue-art]');await fig.waitFor();
   await loadedArt('#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+id)+'] figure[data-catalogue-art] img',art.image);
   assert.equal(await fig.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source,id);
   assert.equal(await fig.locator('figcaption').innerText(),'Artwork matched to 1.0.1 item · Artwork: Grinding Gear Games · Exact item on PoE2DB',id);
   if(pin.scope!=='current_implicit'){
    const historical=panel.locator('[data-item-historical-ranges]');await historical.waitFor();
    assert.equal(await historical.locator('summary').innerText(),'Older built-in modifiers (0.5.5.10)',id);
    assert.match(await historical.textContent(),/These records don’t establish 1\.0 stats or availability\./,id);
    assert.equal(await panel.locator('[data-item-current-implicits]').count(),0,id);
   }
   const route=(props[id]||[]).find(([label])=>label==='How to get it'),acquisition=panel.locator('[data-item-acquisition]');
   assert.equal(await acquisition.count(),route?1:0,id);
   if(route){assert.equal(await acquisition.innerText(),route[1]+' PoE2DB ↗',id);assert.equal(await acquisition.getByRole('link').getAttribute('href'),route[2],id);}
   if(pin.availability_status==='unique_only_plain_not_drop'){
    assert.equal(route,undefined,id+' no source-qualified ordinary drop route');
    assert.equal(await acquisition.count(),0,id+' no fabricated plain drop');
   }else if(pin.availability_status==='not_seen_in_game'){
    assert.equal(id,'base:biostatic-ring:regular');
    assert.deepEqual(route,['How to get it','Genesis Tree: Grow a Signet Wombgift with the Biostatic Ring option under Prime Appendages for a chance at this base.','https://poe2db.tw/us/The_Genesis_Tree#:~:text=chance%20to%20be%20Biostatic%20Rings']);
    assert.equal(pin.availability_record,'Biostatic Ring Not seen in game. Last checked 2026-12-14 10:27 CET. 52 +1% to all maximum Resistances Act 4, Arastas (lvl 52)');
    assert.equal(pin.availability_source,'https://vaal.tools/items/classes/ring/');
   }else assert.equal(pin.availability_status,'current_named_no_explicit_restriction_not_proof_of_drop',id);
   assert.equal(details.length,before+1,id+' only exact opened detail');assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   const detail=await(await fetch(details.at(-1))).json(),{art:expectedArt,...proof}=pin;
   assert.deepEqual(detail.current_accessory_base_art_101,proof,id);
   const {shared_with,...exactArt}=expectedArt;
   assert.deepEqual(detail.nonunique_art,{...exactArt,...(shared_with.length?{shared_art:true}:{})},id);
   const plain=panel.locator('[data-item-plain-base-availability]');
   const names={
    'base:scarlet-pendant:regular':'Reins of the Lord',
    'base:veridical-chain:regular':'Eventide Petals',
    'base:two-stone-ring-fire-and-cold-resistance:regular':"Berek's Grip or Berek's Respite"
   };
   if(Object.hasOwn(names,id)){
    await plain.waitFor();
    assert.equal(await plain.innerText(),'Vaal Tools lists this base only as '+names[id]+', not as a regular drop. Vaal 1.0.1 item data ↗',id);
    assert.equal(await plain.getByRole('link',{name:'Vaal 1.0.1 item data ↗',exact:true}).getAttribute('href'),pin.availability_source,id);
   }else assert.equal(await plain.count(),0,id+' no unsupported named acquisition transfer');
   await query.fill('');expanded++;
  }
  assert.equal(closed,28);assert.equal(expanded,width===390?28:0);
  assert.ok(images.length>0&&images.every(([,ref])=>ref===undefined));
  assert.deepEqual(unapproved,[],'no unapproved external artwork requests');assert.deepEqual(pageErrors,[]);
  console.log('Exact ordinary accessory 1.0.1 artwork',JSON.stringify({engine,width,closed,expanded,held:28}));
  await p.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
