'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const ledgerArt=require('../docs/poe2/entry-art.json');
(async()=>{
 const index=await (await fetch(new URL('data/item-catalogue/index.json',base))).json();
 const byId=new Map(index.items.map(row=>[row.id,row]));
 const allowed=new Map();
 for(const v of Object.values(ledgerArt))allowed.set(v[0],{width:v[1],height:v[2]});
 for(const row of index.items){
  const art=row.thumbnail;
  if(art?.image)allowed.set(art.image,art);
 }
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await browser.newPage({viewport:{width,height:790},hasTouch:width<600,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  const historyErrors=[],pageErrors=[];
  p.on('pageerror',error=>{pageErrors.push({name:error.name,message:error.message});if(pageErrors.length>24)pageErrors.shift();});
  const installHistoryProbe=()=>{
   const trace=[];window.__utilityHistoryCalls=trace;window.__utilityHistoryCount=0;
   for(const method of ['replaceState','pushState']){
    const original=history[method];
    history[method]=function(...args){
     const record={method,before:location.hash,target:typeof args[2]==='string'?args[2]:null,at:performance.now()};
     window.__utilityHistoryCount++;
     try{
      if(window.__utilityForcedHistoryFailure&&method==='replaceState'&&args[2]==='#items'&&(location.hash==='#item=socketable%3Ajiquani-s-thesis%3Aregular'||window.__utilityForcedHistoryFailure==='pages'&&location.hash==='#items=2'))
       throw new DOMException(window.__utilityForcedHistoryFailure==='unrelated'?'Blocked URL security test':'Attempt to use history.replaceState() more than 100 times per 10 seconds','SecurityError');
      return Reflect.apply(original,this,args);
     }catch(error){record.error={name:error.name,message:error.message};throw error;}
     finally{record.after=location.hash;trace.push(record);if(trace.length>32)trace.shift();}
    };
   }
  };
  await p.addInitScript(installHistoryProbe);
  const images=[],details=[];let blocked=null;
  await p.route('**/*',async route=>{
   const url=route.request().url();
   if(url.startsWith(base)){
    if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(url))details.push(url);
    return route.continue();
   }
   if(allowed.has(url)&&route.request().resourceType()==='image'){
    images.push([url,route.request().headers().referer]);
    if(url===blocked)return route.abort('failed');
    const {width:w,height:h}=allowed.get(url);
    return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#dcae61"/></svg>'});
   }
   return route.abort();
  });
  // A mounted lazy <img> may be visible before the engine selects its
  // resource (WebKit can reject an immediate decode as the source changes).
  // Require the exact loaded image on the current row, then real decoding.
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
  await p.goto(base+'#items');
  const initialStatus=p.locator('#page-search-roadmap.active [data-item-status]');
  await initialStatus.filter({hasText:/^(?:Showing 1–25 of )?[1-9]\d* matching items\.$/}).waitFor();
  await p.locator('#page-search-roadmap.active [data-item-list] button[data-item-id]').first().waitFor({state:'attached'});
  assert.equal(new URL(p.url()).hash,'#items');
  const itemSearch=p.getByRole('combobox',{name:'Search item catalogue'});
  const versionFilter=p.getByRole('combobox',{name:'Version'});
  await versionFilter.selectOption('current');
  assert.equal(details.length,0,'closed catalogue initial load must not fetch details');
  const weaponArtExpected=[
   ["base:kalguuran-forgehammer:regular","Kalguuran Forgehammer","Weapons/OneHandWeapons/OneHandMaces/Basetypes/1HMace01.webp",212,316,["base:wooden-club:regular"]],
   ["base:wooden-club:regular","Wooden Club","Weapons/OneHandWeapons/OneHandMaces/Basetypes/1HMace01.webp",212,316,["base:kalguuran-forgehammer:regular"]],
   ["base:lumen-mace:regular","Lumen Mace","Weapons/OneHandWeapons/OneHandMaces/Basetypes/1HMace11.webp",212,316,[]],
   ["base:execratus-hammer:regular","Execratus Hammer","Weapons/OneHandWeapons/OneHandMaces/Basetypes/1HMace12.webp",212,316,[]],
   ["base:torment-club:regular","Torment Club","Weapons/OneHandWeapons/OneHandMaces/Basetypes/1HMace13.webp",212,316,[]],
   ["base:fanatic-bow:regular","Fanatic Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow07.webp",212,420,["base:cultist-bow:regular"]],
   ["base:warmonger-bow:regular","Warmonger Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow08.webp",212,420,["base:zealot-bow:regular","base:zealot-bow:runeforged"]],
   ["base:zealot-bow:regular","Zealot Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow08.webp",212,420,["base:warmonger-bow:regular","base:zealot-bow:runeforged"]],
   ["base:makeshift-crossbow:regular","Makeshift Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow01.webp",212,420,["base:makeshift-crossbow:runeforged"]],
   ["base:cumbrous-crossbow:regular","Cumbrous Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow11.webp",212,420,[]],
   ["base:dedalian-crossbow:regular","Dedalian Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow12.webp",212,420,[]],
   ["base:esoteric-crossbow:regular","Esoteric Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow13.webp",212,420,["base:extravagant-crossbow:regular"]],
   ["base:dark-blade:regular","Dark Blade","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword15.webp",212,316,[]],
   ["base:falchion:regular","Falchion","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword13.webp",212,316,[]],
   ["base:messer:regular","Messer","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword09.webp",212,316,["base:cutlass:regular"]],
   ["base:reaching-quarterstaff:regular","Reaching Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:regular","base:long-quarterstaff:runeforged","base:long-quarterstaff:runemastered","base:striking-quarterstaff:regular"]],
   ["base:wrapped-quarterstaff:regular","Wrapped Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp",108,420,["base:anima-quarterstaff:regular","base:graceful-quarterstaff:regular","base:wrapped-quarterstaff:runeforged"]],
   ["base:snakewood-greathammer:regular","Snakewood Greathammer","Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace02.webp",212,420,["base:ironwood-greathammer:regular","base:oak-greathammer:regular","base:oak-greathammer:runeforged","base:oak-greathammer:runemastered"]],
   ["base:alpha-talisman:regular","Alpha Talisman","Offhand/Talismans/PrimalTalisman.webp",212,212,["base:primal-talisman:regular"]],
   ["base:primal-talisman:regular","Primal Talisman","Offhand/Talismans/PrimalTalisman.webp",212,212,["base:alpha-talisman:regular"]],
   ["base:ashbark-talisman:regular","Ashbark Talisman","Offhand/Talismans/CinderbarkTalisman.webp",212,212,["base:cinderbark-talisman:regular"]],
   ["base:cinderbark-talisman:regular","Cinderbark Talisman","Offhand/Talismans/CinderbarkTalisman.webp",212,212,["base:ashbark-talisman:regular"]],
   ["base:familial-talisman:regular","Familial Talisman","Offhand/Talismans/FamilialTalisman.webp",212,212,["base:familial-talisman:runeforged","base:familial-talisman:runemastered","base:fang-talisman:regular"]],
   ["base:fang-talisman:regular","Fang Talisman","Offhand/Talismans/FamilialTalisman.webp",212,212,["base:familial-talisman:regular","base:familial-talisman:runeforged","base:familial-talisman:runemastered"]],
   ["base:frenzied-talisman:regular","Frenzied Talisman","Offhand/Talismans/FrenziedTalisman.webp",212,212,["base:fungal-talisman:regular"]],
   ["base:fungal-talisman:regular","Fungal Talisman","Offhand/Talismans/FrenziedTalisman.webp",212,212,["base:frenzied-talisman:regular"]],
   ["base:jade-talisman:regular","Jade Talisman","Offhand/Talismans/LumberingTalisman.webp",212,212,["base:lumbering-talisman:regular"]],
   ["base:lumbering-talisman:regular","Lumbering Talisman","Offhand/Talismans/LumberingTalisman.webp",212,212,["base:jade-talisman:regular"]],
   ["base:maji-talisman:regular","Maji Talisman","Offhand/Talismans/RabidTalisman.webp",212,212,["base:rabid-talisman:regular"]],
   ["base:rabid-talisman:regular","Rabid Talisman","Offhand/Talismans/RabidTalisman.webp",212,212,["base:maji-talisman:regular"]],
   ["base:nettle-talisman:regular","Nettle Talisman","Offhand/Talismans/NettleTalisman.webp",212,212,["base:nettle-talisman:runeforged","base:nettle-talisman:runemastered","base:spiny-talisman:regular"]],
   ["base:spiny-talisman:regular","Spiny Talisman","Offhand/Talismans/NettleTalisman.webp",212,212,["base:nettle-talisman:regular","base:nettle-talisman:runeforged","base:nettle-talisman:runemastered"]],
   ["base:vicious-talisman:regular","Vicious Talisman","Offhand/Talismans/ViciousTalisman.webp",212,212,["base:vicious-talisman:runeforged","base:wildwood-talisman:regular"]],
   ["base:wildwood-talisman:regular","Wildwood Talisman","Offhand/Talismans/ViciousTalisman.webp",212,212,["base:vicious-talisman:regular","base:vicious-talisman:runeforged"]],
   ["base:cultist-bow:regular","Cultist Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow07.webp",212,420,["base:fanatic-bow:regular"]],
   ["base:extravagant-crossbow:regular","Extravagant Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow13.webp",212,420,["base:esoteric-crossbow:regular"]],
   ["base:cutlass:regular","Cutlass","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword09.webp",212,316,["base:messer:regular"]],
   ["base:long-quarterstaff:regular","Long Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:runeforged","base:long-quarterstaff:runemastered","base:reaching-quarterstaff:regular","base:striking-quarterstaff:regular"]],
   ["base:long-quarterstaff:runeforged","Runeforged Long Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:regular","base:long-quarterstaff:runemastered","base:reaching-quarterstaff:regular","base:striking-quarterstaff:regular"]],
   ["base:striking-quarterstaff:regular","Striking Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:regular","base:long-quarterstaff:runeforged","base:long-quarterstaff:runemastered","base:reaching-quarterstaff:regular"]],
   ["base:anima-quarterstaff:regular","Anima Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp",108,420,["base:graceful-quarterstaff:regular","base:wrapped-quarterstaff:regular","base:wrapped-quarterstaff:runeforged"]],
   ["base:graceful-quarterstaff:regular","Graceful Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp",108,420,["base:anima-quarterstaff:regular","base:wrapped-quarterstaff:regular","base:wrapped-quarterstaff:runeforged"]],
   ["base:ironwood-greathammer:regular","Ironwood Greathammer","Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace02.webp",212,420,["base:oak-greathammer:regular","base:oak-greathammer:runeforged","base:oak-greathammer:runemastered","base:snakewood-greathammer:regular"]],
   ["base:oak-greathammer:regular","Oak Greathammer","Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace02.webp",212,420,["base:ironwood-greathammer:regular","base:oak-greathammer:runeforged","base:oak-greathammer:runemastered","base:snakewood-greathammer:regular"]],
   ["base:oak-greathammer:runeforged","Runeforged Oak Greathammer","Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace02.webp",212,420,["base:ironwood-greathammer:regular","base:oak-greathammer:regular","base:oak-greathammer:runemastered","base:snakewood-greathammer:regular"]],
   ["base:oak-greathammer:runemastered","Runemastered Oak Greathammer","Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace02.webp",212,420,["base:ironwood-greathammer:regular","base:oak-greathammer:regular","base:oak-greathammer:runeforged","base:snakewood-greathammer:regular"]],
   ["base:pious-quarterstaff:regular","Pious Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff11.webp",108,420,[]],
  ];
  const weaponNewIds=new Set(["base:kalguuran-forgehammer:regular","base:wooden-club:regular","base:lumen-mace:regular","base:execratus-hammer:regular","base:torment-club:regular","base:fanatic-bow:regular","base:warmonger-bow:regular","base:zealot-bow:regular","base:makeshift-crossbow:regular","base:cumbrous-crossbow:regular","base:dedalian-crossbow:regular","base:esoteric-crossbow:regular","base:dark-blade:regular","base:falchion:regular","base:messer:regular","base:reaching-quarterstaff:regular","base:wrapped-quarterstaff:regular","base:snakewood-greathammer:regular","base:alpha-talisman:regular","base:primal-talisman:regular","base:ashbark-talisman:regular","base:cinderbark-talisman:regular","base:familial-talisman:regular","base:fang-talisman:regular","base:frenzied-talisman:regular","base:fungal-talisman:regular","base:jade-talisman:regular","base:lumbering-talisman:regular","base:maji-talisman:regular","base:rabid-talisman:regular","base:nettle-talisman:regular","base:spiny-talisman:regular","base:vicious-talisman:regular","base:wildwood-talisman:regular"]);
  const correctedWeaponIds=new Set(['base:anima-quarterstaff:regular','base:graceful-quarterstaff:regular','base:pious-quarterstaff:regular']);
  const weaponSamples=new Set(["base:wooden-club:regular","base:fanatic-bow:regular","base:makeshift-crossbow:regular","base:dark-blade:regular","base:wrapped-quarterstaff:regular","base:snakewood-greathammer:regular","base:alpha-talisman:regular","base:anima-quarterstaff:regular","base:graceful-quarterstaff:regular","base:pious-quarterstaff:regular"]);
  assert.equal(weaponArtExpected.length,47);assert.equal(weaponNewIds.size,34);
  const weaponExpectedById=new Map(weaponArtExpected.map(([id,name,stem,width,height,shared_with])=>[id,{name,art:{image:'https://cdn.poe2db.tw/image/Art/2DItems/'+stem,width,height,source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with}}]));
  const actualWeaponArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
  const weaponClosedBefore=details.length,weaponClosedStarted=performance.now();
  let weaponNewCompleted=0,weaponCorrectionCompleted=0;
  try{
   for(const [id,{name,art}] of weaponExpectedById){
    assert.deepEqual(actualWeaponArt[id],art,id+' exact authored source metadata');
    const badge=art.shared_with.length?'Shared art':'';
    assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge},id+' exact compiled thumbnail');
    if(width!==390?!weaponSamples.has(id):!weaponNewIds.has(id)&&!correctedWeaponIds.has(id))continue;
    await itemSearch.fill(name);
    const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('data-item-id'),id,name);
    const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(id)+'] img';
    await loadedArt(selector,art.image);
    const img=p.locator(selector);
    assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer',id);
    assert.equal((await img.locator('..').getAttribute('data-art-era'))||'',badge,id);
    assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
    assert.equal(details.length,weaponClosedBefore,id+' closed card must not fetch detail');
    if(weaponNewIds.has(id))weaponNewCompleted++;else weaponCorrectionCompleted++;
   }
  }finally{
   console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'weapons34-plus3-quarterstaff-checks',selectedNew:width===390?34:7,completedNew:weaponNewCompleted,completedCorrection:weaponCorrectionCompleted,elapsedMs:Math.round(performance.now()-weaponClosedStarted)}));
  }
  assert.equal(weaponNewCompleted,width===390?34:7);
  assert.equal(weaponCorrectionCompleted,3);
  for(const id of ['base:greatbow:regular','base:warbow:regular','base:shrine-sceptre:regular','base:wyrm-quarterstaff:regular','base:ornate-buckler:regular']){
   assert.equal(byId.get(id).thumbnail,undefined,id+' remains exact held or separate unmapped variant');
  }
  assert.equal(details.length,weaponClosedBefore,'new weapon closed-card cohort has no detail fanout');
  if(width===390){
   for(const id of ['base:anima-quarterstaff:regular','base:pious-quarterstaff:regular','base:graceful-quarterstaff:regular','base:wrapped-quarterstaff:regular']){
    const {name,art}=weaponExpectedById.get(id),before=details.length;
    await itemSearch.fill(name);
    const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('data-item-id'),id);
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(details.length,before,id+' no detail prefetch');
    await toggle.press('Enter');
    const region=p.getByRole('region',{name:name+' item details',exact:true});
    const fig=region.locator('figure[data-catalogue-art]');
    const selector='#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+id)+'] figure[data-catalogue-art] img';
    await fig.waitFor();await loadedArt(selector,art.image);
    const img=fig.locator('img');
    assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer',id);
    const credit=await fig.locator('figcaption').innerText();
    assert.match(credit,/Artwork: Grinding Gear Games/);
    assert.equal(credit.includes('Shared base artwork'),art.shared_with.length>0,id);
    assert.equal(await fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source,id);
    assert.equal(details.length,before+1,id+' exact detail request');
    assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   }
   // Current ordinary Wrapped art does not authorize a different copy; the exact forged source is separately verified below.
  }
  // Independently witnessed exact 1.0.0.4/1.0.1 forged items (never name-inferred).
  const forgedArtExpected=[["base:barbed-spear:runeforged","Runeforged Barbed Spear","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/1HSpear07.webp","https://poe2db.tw/us/Runeforged_Barbed_Spear",108,420,["base:barbed-spear:regular","base:spiked-spear:regular"]],["base:bombard-crossbow:runeforged","Runeforged Bombard Crossbow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/2HCrossbow07.webp","https://poe2db.tw/us/Runeforged_Bombard_Crossbow",212,420,["base:bombard-crossbow:regular","base:siege-crossbow:regular"]],["base:changeling-talisman:runeforged","Runeforged Changeling Talisman","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/ChangelingTalisman.webp","https://poe2db.tw/us/Runeforged_Changeling_Talisman",212,212,["base:changeling-talisman:regular"]],["base:composite-bow:runeforged","Runeforged Composite Bow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow05.webp","https://poe2db.tw/us/Runeforged_Composite_Bow",212,420,["base:cavalry-bow:regular","base:composite-bow:regular","base:rider-bow:regular"]],["base:crude-bow:runeforged","Runeforged Crude Bow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow01.webp","https://poe2db.tw/us/Runeforged_Crude_Bow",212,420,["base:crude-bow:regular"]],["base:dualstring-bow:runeforged","Runeforged Dualstring Bow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow06.webp","https://poe2db.tw/us/Runeforged_Dualstring_Bow",212,420,["base:dualstring-bow:regular","base:gemini-bow:regular"]],["base:familial-talisman:runeforged","Runeforged Familial Talisman","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/FamilialTalisman.webp","https://poe2db.tw/us/Runeforged_Familial_Talisman",212,212,["base:familial-talisman:regular","base:familial-talisman:runemastered","base:fang-talisman:regular"]],["base:familial-talisman:runemastered","Runemastered Familial Talisman","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/FamilialTalisman.webp","https://poe2db.tw/us/Runemastered_Familial_Talisman",212,212,["base:familial-talisman:regular","base:familial-talisman:runeforged","base:fang-talisman:regular"]],["base:gothic-quarterstaff:runeforged","Runeforged Gothic Quarterstaff","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Warstaff03.webp","https://poe2db.tw/us/Runeforged_Gothic_Quarterstaff",108,420,["base:barbarous-quarterstaff:regular","base:gothic-quarterstaff:regular","base:gothic-quarterstaff:runemastered","base:sinister-quarterstaff:regular"]],["base:gothic-quarterstaff:runemastered","Runemastered Gothic Quarterstaff","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Warstaff03.webp","https://poe2db.tw/us/Runemastered_Gothic_Quarterstaff",108,420,["base:barbarous-quarterstaff:regular","base:gothic-quarterstaff:regular","base:gothic-quarterstaff:runeforged","base:sinister-quarterstaff:regular"]],["base:long-quarterstaff:runemastered","Runemastered Long Quarterstaff","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp","https://poe2db.tw/us/Runemastered_Long_Quarterstaff",108,420,["base:long-quarterstaff:regular","base:long-quarterstaff:runeforged","base:reaching-quarterstaff:regular","base:striking-quarterstaff:regular"]],["base:makeshift-crossbow:runeforged","Runeforged Makeshift Crossbow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/2HCrossbow01.webp","https://poe2db.tw/us/Runeforged_Makeshift_Crossbow",212,420,["base:makeshift-crossbow:regular"]],["base:nettle-talisman:runeforged","Runeforged Nettle Talisman","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/NettleTalisman.webp","https://poe2db.tw/us/Runeforged_Nettle_Talisman",212,212,["base:nettle-talisman:regular","base:nettle-talisman:runemastered","base:spiny-talisman:regular"]],["base:nettle-talisman:runemastered","Runemastered Nettle Talisman","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/NettleTalisman.webp","https://poe2db.tw/us/Runemastered_Nettle_Talisman",212,212,["base:nettle-talisman:regular","base:nettle-talisman:runeforged","base:spiny-talisman:regular"]],["base:recurve-bow:runeforged","Runeforged Recurve Bow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow04.webp","https://poe2db.tw/us/Runeforged_Recurve_Bow",212,420,["base:recurve-bow:regular"]],["base:soaring-targe:runeforged","Runeforged Soaring Targe","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Shield06.webp","https://poe2db.tw/us/Runeforged_Soaring_Targe",212,316,["base:feathered-targe:regular","base:soaring-targe:regular"]],["base:sturdy-crossbow:runeforged","Runeforged Sturdy Crossbow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/2HCrossbow03.webp","https://poe2db.tw/us/Runeforged_Sturdy_Crossbow",212,420,["base:robust-crossbow:regular","base:stout-crossbow:regular","base:sturdy-crossbow:regular"]],["base:tense-crossbow:runeforged","Runeforged Tense Crossbow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/2HCrossbow02.webp","https://poe2db.tw/us/Runeforged_Tense_Crossbow",212,420,["base:flexed-crossbow:regular","base:tense-crossbow:runemastered"]],["base:tense-crossbow:runemastered","Runemastered Tense Crossbow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/2HCrossbow02.webp","https://poe2db.tw/us/Runemastered_Tense_Crossbow",212,420,["base:flexed-crossbow:regular","base:tense-crossbow:runeforged"]],["base:vicious-talisman:runeforged","Runeforged Vicious Talisman","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/ViciousTalisman.webp","https://poe2db.tw/us/Runeforged_Vicious_Talisman",212,212,["base:vicious-talisman:regular","base:wildwood-talisman:regular"]],["base:warden-bow:runeforged","Runeforged Warden Bow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow03.webp","https://poe2db.tw/us/Runeforged_Warden_Bow",212,420,["base:guardian-bow:regular","base:protector-bow:regular","base:warden-bow:regular"]],["base:wrapped-quarterstaff:runeforged","Runeforged Wrapped Quarterstaff","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp","https://poe2db.tw/us/Runeforged_Wrapped_Quarterstaff",108,420,["base:anima-quarterstaff:regular","base:graceful-quarterstaff:regular","base:wrapped-quarterstaff:regular"]],["base:zealot-bow:runeforged","Runeforged Zealot Bow","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow08.webp","https://poe2db.tw/us/Runeforged_Zealot_Bow",212,420,["base:warmonger-bow:regular","base:zealot-bow:regular"]]];
  assert.equal(forgedArtExpected.length,23);
  const forgedSamples=new Set(['base:barbed-spear:runeforged','base:familial-talisman:runemastered','base:gothic-quarterstaff:runemastered','base:crude-bow:runeforged']);
  const forgedExpanded=new Set(['base:wrapped-quarterstaff:runeforged','base:long-quarterstaff:runemastered','base:tense-crossbow:runeforged','base:familial-talisman:runemastered']);
  const forgedBefore=details.length;
  for(const [id,name,image,source,w,h,shared_with] of forgedArtExpected){
   const art={image,source,width:w,height:h,version:'1.0.0',shared_with};
   assert.deepEqual(actualWeaponArt[id],art,id+' exact separately witnessed forged source');
   assert.deepEqual(byId.get(id).thumbnail,{image,width:w,height:h,badge:'Shared art'},id);
   if(width!==390&&!forgedSamples.has(id))continue;
   await itemSearch.fill(name);
   const button=p.getByRole('button',{name:'Details for '+name,exact:true});
   await button.waitFor();assert.equal(await button.getAttribute('data-item-id'),id);
   assert.equal(await button.getAttribute('aria-expanded'),'false');
   const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(id)+'] img';
   await loadedArt(selector,image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await p.locator(selector).locator('..').getAttribute('data-art-era'),'Shared art',id);
   assert.equal(details.length,forgedBefore,id+' closed forged card must not fetch details');
  }
  if(width===390){
   for(const [id,name,image,source] of forgedArtExpected.filter(x=>forgedExpanded.has(x[0]))){
    await itemSearch.fill(name);
    const button=p.getByRole('button',{name:'Details for '+name,exact:true});
    await button.waitFor();assert.equal(await button.getAttribute('data-item-id'),id);
    const before=details.length;await button.press('Enter');
    const region=p.getByRole('region',{name:name+' item details',exact:true}),fig=region.locator('figure[data-catalogue-art]');
    await fig.waitFor();await loadedArt('#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+id)+'] figure[data-catalogue-art] img',image);
    assert.equal(await fig.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
    assert.equal(await fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),source,id);
    assert.match(await fig.locator('figcaption').innerText(),/Shared base artwork · Artwork: Grinding Gear Games/);
    assert.equal(details.length,before+1,id+' exact forged detail');
    assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   }
  }
  const forgedNonweaponExpected=[["base:exquisite-vest:runeforged","Exquisite Vest","Body armour","runeforged",null,{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDex13.webp","source":"https://poe2db.tw/us/Runeforged_Exquisite_Vest","version":"1.0.1","width":212,"height":316,"shared_with":[]}],["base:heavy-belt-flask-charge-generation:runemastered","Heavy Belt","Belt","runemastered","Flask Charge Generation",{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","base:heavy-belt-runic-ward-overflow:runemastered","base:heavy-belt-runic-ward-regeneration:runemastered","base:heavy-belt:regular"]}],["base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","Heavy Belt","Belt","runemastered","Life Flask Recovery to Runic Ward",{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-flask-charge-generation:runemastered","base:heavy-belt-runic-ward-overflow:runemastered","base:heavy-belt-runic-ward-regeneration:runemastered","base:heavy-belt:regular"]}],["base:heavy-belt-runic-ward-overflow:runemastered","Heavy Belt","Belt","runemastered","Runic Ward Overflow",{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-flask-charge-generation:runemastered","base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","base:heavy-belt-runic-ward-regeneration:runemastered","base:heavy-belt:regular"]}],["base:heavy-belt-runic-ward-regeneration:runemastered","Heavy Belt","Belt","runemastered","Runic Ward Regeneration",{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-flask-charge-generation:runemastered","base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","base:heavy-belt-runic-ward-overflow:runemastered","base:heavy-belt:regular"]}],["base:veridical-chain-cold-skill-levels:runemastered","Veridical Chain","Amulet","runemastered","Cold Skill Levels",{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"],"source":"https://poe2db.tw/us/Runemastered_Veridical_Chain","version":"1.0.1","width":108}],["base:veridical-chain-increased-maximum-runic-ward:runemastered","Veridical Chain","Amulet","runemastered","Increased Maximum Runic Ward",{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"],"source":"https://poe2db.tw/us/Runemastered_Veridical_Chain","version":"1.0.1","width":108}],["base:veridical-chain-maximum-cold-resistance:runemastered","Veridical Chain","Amulet","runemastered","Maximum Cold Resistance",{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain:regular"],"source":"https://poe2db.tw/us/Runemastered_Veridical_Chain","version":"1.0.1","width":108}]];
  const exactBefore=details.length;
  for(const [id,name,slot,variant,qualifier,art] of forgedNonweaponExpected){
   assert.deepEqual(actualWeaponArt[id],art,id);
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   if(width!==390)continue;
   const label=(variant==='runeforged'?'Runeforged ':'Runemastered ')+name+(qualifier?' ('+qualifier+')':'');
   await itemSearch.fill(label);
   const button=p.getByRole('button',{name:'Details for '+label,exact:true});
   await button.waitFor();assert.equal(await button.getAttribute('data-item-id'),id);
   assert.equal(await button.getAttribute('aria-expanded'),'false');
   const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(id)+'] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal((await p.locator(selector).locator('..').getAttribute('data-art-era'))||'',art.shared_with.length?'Shared art':'',id);
   assert.equal(details.length,exactBefore,id+' closed exact forged variant must not fetch details');
  }
  if(width===390){
   for(const [id,name,slot,variant,qualifier,art] of forgedNonweaponExpected.filter(r=>['base:exquisite-vest:runeforged','base:heavy-belt-flask-charge-generation:runemastered','base:veridical-chain-cold-skill-levels:runemastered'].includes(r[0]))){
    const label=(variant==='runeforged'?'Runeforged ':'Runemastered ')+name+(qualifier?' ('+qualifier+')':'');
    await itemSearch.fill(label);
    const button=p.getByRole('button',{name:'Details for '+label,exact:true});
    await button.waitFor();
    const before=details.length;await button.press('Enter');
    const fig=p.getByRole('region',{name:label+' item details',exact:true}).locator('figure[data-catalogue-art]');
    await fig.waitFor();
    await loadedArt('#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+id)+'] figure[data-catalogue-art] img',art.image);
    assert.equal(await fig.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
    assert.equal(await fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source,id);
    assert.match(await fig.locator('figcaption').innerText(),/Artwork matched to 1.0.1 item · Artwork: Grinding Gear Games/);
    assert.equal(details.length,before+1,id+' only exact expanded details');
   }
  }
  // Regular Exquisite's art is a separate 1.0 ledger mapping, not the new forged ID.
  assert.deepEqual(byId.get('base:exquisite-vest:regular').thumbnail,{entry_id:'p100-gear-base-exquisite-vest'});
  const regularExquisite=ledgerArt['p100-gear-base-exquisite-vest'];
  assert.deepEqual(regularExquisite.slice(0,3),[actualWeaponArt['base:exquisite-vest:runeforged'].image,212,316]);
  assert.equal(regularExquisite[3].card,'https://poe2db.tw/us/Exquisite_Vest');
  assert.equal(regularExquisite[3].patch,'1.0.0');
  const regularChain=actualWeaponArt['base:veridical-chain:regular'];
  assert.equal(regularChain.source,'https://poe2db.tw/us/Veridical_Chain');
  assert.deepEqual(byId.get('base:veridical-chain:regular').thumbnail,{image:regularChain.image,width:108,height:108,badge:'Shared art'});
  for(const id of ['unique:eventide-petals:runemastered','unique:waistgate:runemastered'])
   assert.equal(byId.get(id).thumbnail,undefined,id+' cannot borrow exact forged base artwork');
  await itemSearch.fill('');
  // Each utility item has an independently verified exact current source and image.
  const utilityArt={
 "base:abyss-tablet:regular": [
  "Abyss Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletAbyss.webp",
  "https://poe2db.tw/us/Abyss_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:breach-tablet:regular": [
  "Breach Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletBreach.webp",
  "https://poe2db.tw/us/Breach_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:delirium-tablet:regular": [
  "Delirium Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletDelirium.webp",
  "https://poe2db.tw/us/Delirium_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:enriched-bloodstone-amulet:regular": [
  "Enriched Bloodstone Amulet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet2.webp",
  "https://poe2db.tw/us/Enriched_Bloodstone_Amulet",
  "1.0.1",
  108,
  108,
  []
 ],
 "base:enriched-crimson-amulet:regular": [
  "Enriched Crimson Amulet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet1.webp",
  "https://poe2db.tw/us/Enriched_Crimson_Amulet",
  "1.0.1",
  108,
  108,
  []
 ],
 "base:expedition-tablet:regular": [
  "Expedition Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletExpedition.webp",
  "https://poe2db.tw/us/Expedition_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:irradiated-tablet:regular": [
  "Irradiated Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletGeneric.webp",
  "https://poe2db.tw/us/Irradiated_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:overseer-tablet:regular": [
  "Overseer Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletBoss.webp",
  "https://poe2db.tw/us/Overseer_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:ritual-tablet:regular": [
  "Ritual Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletRitual.webp",
  "https://poe2db.tw/us/Ritual_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:temple-tablet:regular": [
  "Temple Tablet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletIncursion.webp",
  "https://poe2db.tw/us/Temple_Tablet",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:time-lost-diamond:regular": [
  "Time-Lost Diamond",
  "https://cdn.poe2db.tw/image/Art/2DItems/Jewels/TimelostDiamondJewel.webp",
  "https://poe2db.tw/us/Time-Lost_Diamond",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:time-lost-emerald:regular": [
  "Time-Lost Emerald",
  "https://cdn.poe2db.tw/image/Art/2DItems/Jewels/SpecialEmeraldJewel.webp",
  "https://poe2db.tw/us/Time-Lost_Emerald",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:time-lost-ruby:regular": [
  "Time-Lost Ruby",
  "https://cdn.poe2db.tw/image/Art/2DItems/Jewels/SpecialRubyJewel.webp",
  "https://poe2db.tw/us/Time-Lost_Ruby",
  "1.0.0",
  108,
  108,
  []
 ],
 "base:time-lost-sapphire:regular": [
  "Time-Lost Sapphire",
  "https://cdn.poe2db.tw/image/Art/2DItems/Jewels/SpecialSapphireJewel.webp",
  "https://poe2db.tw/us/Time-Lost_Sapphire",
  "1.0.0",
  108,
  108,
  []
 ],
 "charm:amethyst-charm:regular": [
  "Amethyst Charm",
  "https://cdn.poe2db.tw/image/Art/2DItems/Charms/Basetypes/AmethystCharm.webp",
  "https://poe2db.tw/us/Amethyst_Charm",
  "1.0.0",
  108,
  108,
  [
   "charm:cleansing-charm:regular"
  ]
 ],
 "charm:cleansing-charm:regular": [
  "Cleansing Charm",
  "https://cdn.poe2db.tw/image/Art/2DItems/Charms/Basetypes/AmethystCharm.webp",
  "https://poe2db.tw/us/Cleansing_Charm",
  "1.0.0",
  108,
  108,
  [
   "charm:amethyst-charm:regular"
  ]
 ],
 "crafting:bloodbound-essence:regular": [
  "Bloodbound Essence",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/BloodboundEssence.webp",
  "https://poe2db.tw/us/Bloodbound_Essence",
  "1.0.1",
  108,
  108,
  []
 ],
 "crafting:essence-of-the-sanguar:regular": [
  "Essence of the Sanguar",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/SanguarEssence.webp",
  "https://poe2db.tw/us/Essence_of_the_Sanguar",
  "1.0.1",
  108,
  108,
  []
 ],
 "currency:auric-gold:regular": [
  "Auric Gold",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/RefinedVermilionGold.webp",
  "https://poe2db.tw/us/Auric_Gold",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:azmeri-reliquary-key:regular": [
  "Azmeri Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyAzmeri.webp",
  "https://poe2db.tw/us/Azmeri_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:bloodvial-of-sevira:regular": [
  "Bloodvial of Sevira",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/VampireBossBloodVial1.webp",
  "https://poe2db.tw/us/Bloodvial_of_Sevira",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:eternal-gold:regular": [
  "Eternal Gold",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/PerfectVermilionGold.webp",
  "https://poe2db.tw/us/Eternal_Gold",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:incurable-hide:regular": [
  "Incurable Hide",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/RefinedScarletHide.webp",
  "https://poe2db.tw/us/Incurable_Hide",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:mark-of-silas:regular": [
  "Mark of Silas",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/BloodmoonCurrencyItem.webp",
  "https://poe2db.tw/us/Mark_of_Silas",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:masterwork-rune:regular": [
  "Masterwork Rune",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/UpgradeRune.webp",
  "https://poe2db.tw/us/Masterwork_Rune",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:olroth-s-reliquary-key:regular": [
  "Olroth's Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyExpedition.webp",
  "https://poe2db.tw/us/Olroths_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:raw-bloodstone:regular": [
  "Raw Bloodstone",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/RawBloodstone.webp",
  "https://poe2db.tw/us/Raw_Bloodstone",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:ritualistic-reliquary-key:regular": [
  "Ritualistic Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyRitual.webp",
  "https://poe2db.tw/us/Ritualistic_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:sanguine-iron:regular": [
  "Sanguine Iron",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/RefinedCrimsonIron.webp",
  "https://poe2db.tw/us/Sanguine_Iron",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:sovereign-iron:regular": [
  "Sovereign Iron",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/PerfectCrimsonIron.webp",
  "https://poe2db.tw/us/Sovereign_Iron",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:tangmazu-s-reliquary-key:regular": [
  "Tangmazu's Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyDelirium.webp",
  "https://poe2db.tw/us/Tangmazus_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:the-arbiter-s-reliquary-key:regular": [
  "The Arbiter's Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyPinnacle.webp",
  "https://poe2db.tw/us/The_Arbiters_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:the-trialmaster-s-reliquary-key:regular": [
  "The Trialmaster's Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyUltimatum.webp",
  "https://poe2db.tw/us/The_Trialmasters_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:twilight-reliquary-key:regular": [
  "Twilight Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyWorld.webp",
  "https://poe2db.tw/us/Twilight_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:undying-hide:regular": [
  "Undying Hide",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/PerfectScarletHide.webp",
  "https://poe2db.tw/us/Undying_Hide",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:xesht-s-reliquary-key:regular": [
  "Xesht's Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeyBreach.webp",
  "https://poe2db.tw/us/Xeshts_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "currency:zarokh-s-reliquary-key:regular": [
  "Zarokh's Reliquary Key",
  "https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeySanctum1.webp",
  "https://poe2db.tw/us/Zarokhs_Reliquary_Key",
  "1.0.0",
  108,
  108,
  []
 ],
 "flask:anemic-flask:regular": [
  "Anemic Flask",
  "https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana09.webp",
  "https://poe2db.tw/us/Anemic_Flask",
  "1.0.0",
  105,
  212,
  [
   "flask:ultimate-mana-flask:regular"
  ]
 ],
 "flask:ultimate-mana-flask:regular": [
  "Ultimate Mana Flask",
  "https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana09.webp",
  "https://poe2db.tw/us/Ultimate_Mana_Flask",
  "1.0.0",
  105,
  212,
  [
   "flask:anemic-flask:regular"
  ]
 ],
 "fragment:sevira-s-first-signet:regular": [
  "Sevira's First Signet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/SevirasFirstSignet.webp",
  "https://poe2db.tw/us/Seviras_First_Signet",
  "1.0.0",
  108,
  108,
  []
 ],
 "fragment:sevira-s-second-signet:regular": [
  "Sevira's Second Signet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/SevirasSecondSignet.webp",
  "https://poe2db.tw/us/Seviras_Second_Signet",
  "1.0.0",
  108,
  108,
  []
 ],
 "fragment:sevira-s-third-signet:regular": [
  "Sevira's Third Signet",
  "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/SevirasThirdSignet.webp",
  "https://poe2db.tw/us/Seviras_Third_Signet",
  "1.0.0",
  108,
  108,
  []
 ]
};
  const utilitySample=new Set(['base:abyss-tablet:regular','base:enriched-crimson-amulet:regular','base:time-lost-diamond:regular','charm:amethyst-charm:regular','crafting:bloodbound-essence:regular','currency:auric-gold:regular','currency:azmeri-reliquary-key:regular','flask:anemic-flask:regular','fragment:sevira-s-first-signet:regular']);
  for(const [id,[name,image,source,version,w,h,peers]] of Object.entries(utilityArt)){
   const authored=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(authored,{height:h,width:w,image,source,version,shared_with:peers},id);
   assert.deepEqual(byId.get(id).thumbnail,{image,width:w,height:h,badge:peers.length?'Shared art':''},id);
   for(const peer of peers)assert.ok(utilityArt[peer][6].includes(id)&&utilityArt[peer][1]===image,id);
   if(width!==390&&!utilitySample.has(id))continue;
   const before=details.length;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,before,id+' must not request a detail before opening');
   // Expanded checks for each family, both shared pairs and every 1.0.1 identity.
   if(utilitySample.has(id)||peers.length||version==='1.0.1'){
    await toggle.press('Enter');
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const figure=panel.locator('figure[data-catalogue-art]');
    await figure.waitFor();
    await figure.locator('img').evaluate(async im=>{await im.decode();if(!im.complete||!im.naturalWidth)throw Error('Missing exact detail image')});
    assert.equal(await figure.locator('img').getAttribute('src'),image,id);
    assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
    assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),source,id);
    const caption=await figure.locator('figcaption').innerText();
    assert.match(caption,/Artwork: Grinding Gear Games/);
    assert.equal(caption.includes('Shared base artwork'),peers.length>0,id);
    assert.equal(caption.includes('Artwork matched to 1.0.1 item'),version==='1.0.1',id);
    assert.equal(details.length,before+1,id);
    assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   }
   await itemSearch.fill('');
  }
  // Five independently matched reward-specific Zarokh keys, not generic Sanctum1.
  const zarokhRows=[
   ['against-the-darkness','Against the Darkness','Against_the_Darkness',2],
   ['sandstorm-visage','Sandstorm Visage','Sandstorm_Visage',3],
   ['blessed-bonds','Blessed Bonds','Blessed_Bonds',4],
   ['sekhema-s-resolve',"Sekhema's Resolve",'Sekhemas_Resolve',5],
   ['temporalis','Temporalis','Temporalis',6],
  ];
  const zarokhMap=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
  assert.deepEqual(byId.get('currency:zarokh-s-reliquary-key:regular').thumbnail,{image:'https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeySanctum1.webp',width:108,height:108,badge:''});
  for(const [slug,suffix,sourceSlug,n] of zarokhRows){
   const id='currency:zarokh-s-reliquary-key-'+slug+':regular',name="Zarokh's Reliquary Key: "+suffix;
   const image='https://cdn.poe2db.tw/image/Art/2DItems/Maps/TwilightOrderReliquaryKeySanctum'+n+'.webp';
   const source='https://poe2db.tw/us/Zarokhs_Reliquary_Key%3A_'+sourceSlug;
   const row=byId.get(id);
   assert.equal(row.kind,'currency',id);assert.equal(row.slot,'Vault Key',id);assert.equal(row.variant,'regular',id);
   assert.equal(row.name,name,id);assert.equal(row.historical_identity,undefined,id);
   assert.deepEqual(zarokhMap[id],{image,source,width:108,height:108,version:'1.0.0',shared_with:[]},id);
   assert.deepEqual(row.thumbnail,{image,width:108,height:108,badge:''},id);
   const before=details.length;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();assert.equal(await toggle.getAttribute('data-item-id'),id);
   const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(id)+'] img';
   await loadedArt(selector,image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,before,id+' closed key must not fetch details');
   if(width===390||n===2){
    await toggle.press('Enter');
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const fig=panel.locator('figure[data-catalogue-art]');
    await fig.waitFor();await loadedArt('#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+id)+'] figure[data-catalogue-art] img',image);
    assert.equal(await fig.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
    const link=fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    assert.equal(await link.getAttribute('href'),source,id);
    assert.equal(await link.getAttribute('target'),'_blank',id);
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
    assert.equal(await fig.locator('figcaption').innerText(),'Artwork: Grinding Gear Games · Exact item on PoE2DB',id);
    assert.equal(await panel.locator('a[href='+JSON.stringify(source)+']').count(),1,id);
    const use=panel.getByText('Map Device use',{exact:true}).locator('xpath=following-sibling::dd[1]');
    assert.match(await use.innerText(),/^Opens the Reliquary Vault when used in the Map Device\./,id);
    assert.equal(await use.getByRole('link').getAttribute('href'),'https://ninthskygames.com/en/poe2/currency/vault-keys/zarokhs-reliquary-key-'+(slug==='sekhema-s-resolve'?'sekhemas-resolve':slug),id);
    assert.equal(details.length,before+1,id);
    assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   }
   await itemSearch.fill('');
  }
  // These temporary limb modifiers have only a generic TempleMap visual, not limb art.
  const heldLimbRows=[...byId.values()].filter(row=>row.kind==='limb'&&['Transcendent Arm','Transcendent Leg'].includes(row.slot));
  assert.equal(heldLimbRows.length,12);
  for(const row of heldLimbRows){
   assert.equal(zarokhMap[row.id],undefined,row.id);
   assert.equal(row.thumbnail,undefined,row.id);
  }
  // Exact newly mapped regular socketables: art-only, 18 original-current plus Bat's
  // separately pinned 1.0.1 item. Check every closed card at every native viewport.
  const socketableArtRows=[["socketable:jiquani-s-soul-core-of-automation:regular", "Jiquani's Soul Core of Automation", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreTotems.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Automation", "1.0.0"], ["socketable:jiquani-s-soul-core-of-malediction:regular", "Jiquani's Soul Core of Malediction", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreCurses.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Malediction", "1.0.0"], ["socketable:jiquani-s-soul-core-of-targeting:regular", "Jiquani's Soul Core of Targeting", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreMarks.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Targeting", "1.0.0"], ["socketable:jiquani-s-soul-core-of-rallying:regular", "Jiquani's Soul Core of Rallying", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreWarcries.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Rallying", "1.0.0"], ["socketable:jiquani-s-soul-core-of-radiance:regular", "Jiquani's Soul Core of Radiance", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreHeralds.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Radiance", "1.0.0"], ["socketable:jiquani-s-soul-core-of-severing:regular", "Jiquani's Soul Core of Severing", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreStrikes.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Severing", "1.0.0"], ["socketable:jiquani-s-soul-core-of-rippling:regular", "Jiquani's Soul Core of Rippling", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreNovas.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Rippling", "1.0.0"], ["socketable:jiquani-s-soul-core-of-quaking:regular", "Jiquani's Soul Core of Quaking", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreSlams.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Quaking", "1.0.0"], ["socketable:jiquani-s-soul-core-of-munitions:regular", "Jiquani's Soul Core of Munitions", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreGrenades.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Munitions", "1.0.0"], ["socketable:jiquani-s-soul-core-of-snares:regular", "Jiquani's Soul Core of Snares", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreHazards.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Snares", "1.0.0"], ["socketable:jiquani-s-soul-core-of-abundance:regular", "Jiquani's Soul Core of Abundance", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCorePlants.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Abundance", "1.0.0"], ["socketable:jiquani-s-soul-core-of-squalls:regular", "Jiquani's Soul Core of Squalls", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreWind.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Squalls", "1.0.0"], ["socketable:jiquani-s-soul-core-of-thundering:regular", "Jiquani's Soul Core of Thundering", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/RareSoulCoreStorms.webp", "https://poe2db.tw/us/Jiquanis_Soul_Core_of_Thundering", "1.0.0"], ["socketable:ancient-rune-of-extraction:regular", "Ancient Rune of Extraction", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune1.webp", "https://poe2db.tw/us/Ancient_Rune_of_Extraction", "1.0.0"], ["socketable:ancient-rune-of-blades:regular", "Ancient Rune of Blades", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune2.webp", "https://poe2db.tw/us/Ancient_Rune_of_Blades", "1.0.0"], ["socketable:ancient-rune-of-mechanism:regular", "Ancient Rune of Mechanism", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune3.webp", "https://poe2db.tw/us/Ancient_Rune_of_Mechanism", "1.0.0"], ["socketable:warding-rune-of-bodyguards:regular", "Warding Rune of Bodyguards", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard23.webp", "https://poe2db.tw/us/Warding_Rune_of_Bodyguards", "1.0.0"], ["socketable:fox-idol:regular", "Fox Idol", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableFox.webp", "https://poe2db.tw/us/Fox_Idol", "1.0.0"], ["socketable:bat-idol:regular", "Bat Idol", "https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofBat.webp", "https://poe2db.tw/us/Bat_Idol", "1.0.1"]];
  const currentSocketableArtRows=[["socketable:adept-rune:regular","Adept Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRune.webp","https://poe2db.tw/us/Adept_Rune","1.0.1"],["socketable:bear-idol:regular","Bear Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBear.webp","https://poe2db.tw/us/Bear_Idol","1.0.1"],["socketable:boar-idol:regular","Boar Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBoar.webp","https://poe2db.tw/us/Boar_Idol","1.0.1"],["socketable:cat-idol:regular","Cat Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableCat.webp","https://poe2db.tw/us/Cat_Idol","1.0.1"],["socketable:hawk-idol:regular","Hawk Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableHawk.webp","https://poe2db.tw/us/Hawk_Idol","1.0.1"],["socketable:idol-of-alira:regular","Idol of Alira","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdoloAlira.webp","https://poe2db.tw/us/Idol_of_Alira","1.0.1"],["socketable:idol-of-eeshta:regular","Idol of Eeshta","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOwlSpecial.webp","https://poe2db.tw/us/Idol_of_Eeshta","1.0.1"],["socketable:idol-of-egrin:regular","Idol of Egrin","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableCatSpecial.webp","https://poe2db.tw/us/Idol_of_Egrin","1.0.1"],["socketable:idol-of-eramir:regular","Idol of Eramir","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofEramir.webp","https://poe2db.tw/us/Idol_of_Eramir","1.0.1"],["socketable:idol-of-greust:regular","Idol of Greust","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofGreust.webp","https://poe2db.tw/us/Idol_of_Greust","1.0.1"],["socketable:idol-of-grold:regular","Idol of Grold","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBearSpecial.webp","https://poe2db.tw/us/Idol_of_Grold","1.0.1"],["socketable:idol-of-kraityn:regular","Idol of Kraityn","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdoloKraityn.webp","https://poe2db.tw/us/Idol_of_Kraityn","1.0.1"],["socketable:idol-of-oak:regular","Idol of Oak","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofOak.webp","https://poe2db.tw/us/Idol_of_Oak","1.0.1"],["socketable:idol-of-ralakesh:regular","Idol of Ralakesh","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableMonkeySpecial.webp","https://poe2db.tw/us/Idol_of_Ralakesh","1.0.1"],["socketable:idol-of-silk:regular","Idol of Silk","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofSilk.webp","https://poe2db.tw/us/Idol_of_Silk","1.0.1"],["socketable:idol-of-sirrius:regular","Idol of Sirrius","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableWolfSpecial.webp","https://poe2db.tw/us/Idol_of_Sirrius","1.0.1"],["socketable:idol-of-the-martyr:regular","Idol of the Martyr","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol2.webp","https://poe2db.tw/us/Idol_of_the_Martyr","1.0.1"],["socketable:idol-of-the-pharisee:regular","Idol of the Pharisee","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol3.webp","https://poe2db.tw/us/Idol_of_the_Pharisee","1.0.1"],["socketable:idol-of-the-sycophant:regular","Idol of the Sycophant","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol1.webp","https://poe2db.tw/us/Idol_of_the_Sycophant","1.0.1"],["socketable:owl-idol:regular","Owl Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOwl.webp","https://poe2db.tw/us/Owl_Idol","1.0.1"],["socketable:ox-idol:regular","Ox Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOx.webp","https://poe2db.tw/us/Ox_Idol","1.0.1"],["socketable:panther-idol:regular","Panther Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketablePanther.webp","https://poe2db.tw/us/Panther_Idol","1.0.1"],["socketable:primate-idol:regular","Primate Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableMonkey.webp","https://poe2db.tw/us/Primate_Idol","1.0.1"],["socketable:snake-idol:regular","Snake Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableSnake.webp","https://poe2db.tw/us/Snake_Idol","1.0.1"],["socketable:stoat-idol:regular","Stoat Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableStoat.webp","https://poe2db.tw/us/Stoat_Idol","1.0.1"],["socketable:wolf-idol:regular","Wolf Idol","https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableWolf.webp","https://poe2db.tw/us/Wolf_Idol","1.0.1"]];
  currentSocketableArtRows.push(...[["socketable:carved-cunning:regular","Carved Cunning","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualAmbushPredators.webp","https://poe2db.tw/us/Carved_Cunning","1.0.1"],["socketable:carved-majesty:regular","Carved Majesty","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualMajesticBeasts.webp","https://poe2db.tw/us/Carved_Majesty","1.0.1"],["socketable:carved-mischief:regular","Carved Mischief","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualMischievousCreatures.webp","https://poe2db.tw/us/Carved_Mischief","1.0.1"],["socketable:carved-tenacity:regular","Carved Tenacity","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualTenaciousBeasts.webp","https://poe2db.tw/us/Carved_Tenacity","1.0.1"]]);
  currentSocketableArtRows.push(...[["socketable:greater-adept-rune:regular","Greater Adept Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRuneTier3.webp","https://poe2db.tw/us/Greater_Adept_Rune","1.0.1"],["socketable:greater-body-rune:regular","Greater Body Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRuneTier2.webp","https://poe2db.tw/us/Greater_Body_Rune","1.0.1"],["socketable:greater-charging-rune:regular","Greater Charging Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationGreater.webp","https://poe2db.tw/us/Greater_Charging_Rune","1.0.1"],["socketable:greater-desert-rune:regular","Greater Desert Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/FireRuneTier2.webp","https://poe2db.tw/us/Greater_Desert_Rune","1.0.1"],["socketable:greater-glacial-rune:regular","Greater Glacial Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ColdRuneTier2.webp","https://poe2db.tw/us/Greater_Glacial_Rune","1.0.1"],["socketable:greater-inspiration-rune:regular","Greater Inspiration Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRecoveryRuneTier2.webp","https://poe2db.tw/us/Greater_Inspiration_Rune","1.0.1"],["socketable:greater-iron-rune:regular","Greater Iron Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/EnhanceRuneTier2.webp","https://poe2db.tw/us/Greater_Iron_Rune","1.0.1"],["socketable:greater-mind-rune:regular","Greater Mind Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRuneTier2.webp","https://poe2db.tw/us/Greater_Mind_Rune","1.0.1"],["socketable:greater-rebirth-rune:regular","Greater Rebirth Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRecoveryRuneTier2.webp","https://poe2db.tw/us/Greater_Rebirth_Rune","1.0.1"],["socketable:greater-resolve-rune:regular","Greater Resolve Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/IntRuneTier3.webp","https://poe2db.tw/us/Greater_Resolve_Rune","1.0.1"],["socketable:greater-robust-rune:regular","Greater Robust Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StrengthRuneTier3.webp","https://poe2db.tw/us/Greater_Robust_Rune","1.0.1"],["socketable:greater-rune-of-alacrity:regular","Greater Rune of Alacrity","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial3.webp","https://poe2db.tw/us/Greater_Rune_of_Alacrity","1.0.1"],["socketable:greater-rune-of-leadership:regular","Greater Rune of Leadership","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial1.webp","https://poe2db.tw/us/Greater_Rune_of_Leadership","1.0.1"],["socketable:greater-rune-of-nobility:regular","Greater Rune of Nobility","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial4.webp","https://poe2db.tw/us/Greater_Rune_of_Nobility","1.0.1"],["socketable:greater-rune-of-tithing:regular","Greater Rune of Tithing","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial2.webp","https://poe2db.tw/us/Greater_Rune_of_Tithing","1.0.1"],["socketable:greater-stone-rune:regular","Greater Stone Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StunRuneTier2.webp","https://poe2db.tw/us/Greater_Stone_Rune","1.0.1"],["socketable:greater-storm-rune:regular","Greater Storm Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneTier2.webp","https://poe2db.tw/us/Greater_Storm_Rune","1.0.1"],["socketable:greater-tempered-rune:regular","Greater Tempered Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PhyDmgRuneTier3.webp","https://poe2db.tw/us/Greater_Tempered_Rune","1.0.1"],["socketable:greater-ward-rune:regular","Greater Ward Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardGreater.webp","https://poe2db.tw/us/Greater_Ward_Rune","1.0.1"],["socketable:rune-of-accumulation:regular","Rune of Accumulation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune6.webp","https://poe2db.tw/us/Rune_of_Accumulation","1.0.1"],["socketable:rune-of-confrontation:regular","Rune of Confrontation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune13.webp","https://poe2db.tw/us/Rune_of_Confrontation","1.0.1"],["socketable:rune-of-consistency:regular","Rune of Consistency","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune10.webp","https://poe2db.tw/us/Rune_of_Consistency","1.0.1"],["socketable:rune-of-culmination:regular","Rune of Culmination","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune4.webp","https://poe2db.tw/us/Rune_of_Culmination","1.0.1"],["socketable:rune-of-foundations:regular","Rune of Foundations","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune7.webp","https://poe2db.tw/us/Rune_of_Foundations","1.0.1"]]);
  currentSocketableArtRows.push(...[["socketable:citaqualotl-s-soul-core-of-foulness:regular","Citaqualotl's Soul Core of Foulness","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreChaos2.webp","https://poe2db.tw/us/Citaqualotls_Soul_Core_of_Foulness","1.0.1"],["socketable:citaqualotl-s-thesis:regular","Citaqualotl's Thesis","https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreSacrifice.webp","https://poe2db.tw/us/Citaqualotls_Thesis","1.0.1"],["socketable:guatelitzi-s-soul-core-of-endurance:regular","Guatelitzi's Soul Core of Endurance","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreEnduranceCharge.webp","https://poe2db.tw/us/Guatelitzis_Soul_Core_of_Endurance","1.0.1"],["socketable:guatelitzi-s-thesis:regular","Guatelitzi's Thesis","https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreBlood.webp","https://poe2db.tw/us/Guatelitzis_Thesis","1.0.1"],["socketable:hayoxi-s-soul-core-of-heatproofing:regular","Hayoxi's Soul Core of Heatproofing","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreIce.webp","https://poe2db.tw/us/Hayoxis_Soul_Core_of_Heatproofing","1.0.1"],["socketable:jiquani-s-thesis:regular","Jiquani's Thesis","https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreSoul.webp","https://poe2db.tw/us/Jiquanis_Thesis","1.0.1"],["socketable:opiloti-s-soul-core-of-assault:regular","Opiloti's Soul Core of Assault","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreFrenzyCharge.webp","https://poe2db.tw/us/Opilotis_Soul_Core_of_Assault","1.0.1"],["socketable:quipolatl-s-soul-core-of-flow:regular","Quipolatl's Soul Core of Flow","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreTimeCooldown.webp","https://poe2db.tw/us/Quipolatls_Soul_Core_of_Flow","1.0.1"],["socketable:quipolatl-s-thesis:regular","Quipolatl's Thesis","https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreScience.webp","https://poe2db.tw/us/Quipolatls_Thesis","1.0.1"],["socketable:soul-core-of-azcapa:regular","Soul Core of Azcapa","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/GreaterSoulCoreWealthRarity.webp","https://poe2db.tw/us/Soul_Core_of_Azcapa","1.0.1"],["socketable:tacati-s-soul-core-of-affliction:regular","Tacati's Soul Core of Affliction","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreChaos1.webp","https://poe2db.tw/us/Tacatis_Soul_Core_of_Affliction","1.0.1"],["socketable:topotante-s-soul-core-of-dampening:regular","Topotante's Soul Core of Dampening","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreFire.webp","https://poe2db.tw/us/Topotantes_Soul_Core_of_Dampening","1.0.1"],["socketable:tzamoto-s-soul-core-of-ferocity:regular","Tzamoto's Soul Core of Ferocity","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreRage.webp","https://poe2db.tw/us/Tzamotos_Soul_Core_of_Ferocity","1.0.1"],["socketable:xipocado-s-soul-core-of-dominion:regular","Xipocado's Soul Core of Dominion","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreMinion.webp","https://poe2db.tw/us/Xipocados_Soul_Core_of_Dominion","1.0.1"],["socketable:xopec-s-soul-core-of-power:regular","Xopec's Soul Core of Power","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCorePowerCharge.webp","https://poe2db.tw/us/Xopecs_Soul_Core_of_Power","1.0.1"]]);
  const newRuneArtRows=[["socketable:ancient-rune-of-animosity:regular","Ancient Rune of Animosity","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune11.webp","https://poe2db.tw/us/Ancient_Rune_of_Animosity","1.0.1"],["socketable:ancient-rune-of-control:regular","Ancient Rune of Control","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune6.webp","https://poe2db.tw/us/Ancient_Rune_of_Control","1.0.1"],["socketable:ancient-rune-of-decay:regular","Ancient Rune of Decay","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune8.webp","https://poe2db.tw/us/Ancient_Rune_of_Decay","1.0.1"],["socketable:ancient-rune-of-detonation:regular","Ancient Rune of Detonation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune12.webp","https://poe2db.tw/us/Ancient_Rune_of_Detonation","1.0.1"],["socketable:ancient-rune-of-discovery:regular","Ancient Rune of Discovery","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune7.webp","https://poe2db.tw/us/Ancient_Rune_of_Discovery","1.0.1"],["socketable:ancient-rune-of-prowess:regular","Ancient Rune of Prowess","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune5.webp","https://poe2db.tw/us/Ancient_Rune_of_Prowess","1.0.1"],["socketable:ancient-rune-of-retaliation:regular","Ancient Rune of Retaliation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune13.webp","https://poe2db.tw/us/Ancient_Rune_of_Retaliation","1.0.1"],["socketable:ancient-rune-of-shattering:regular","Ancient Rune of Shattering","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune4.webp","https://poe2db.tw/us/Ancient_Rune_of_Shattering","1.0.1"],["socketable:ancient-rune-of-the-horde:regular","Ancient Rune of the Horde","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune10.webp","https://poe2db.tw/us/Ancient_Rune_of_the_Horde","1.0.1"],["socketable:ancient-rune-of-witchcraft:regular","Ancient Rune of Witchcraft","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune9.webp","https://poe2db.tw/us/Ancient_Rune_of_Witchcraft","1.0.1"],["socketable:betrayal-of-aldur:regular","Betrayal of Aldur","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneChaos.webp","https://poe2db.tw/us/Betrayal_of_Aldur","1.0.1"],["socketable:breath-of-aldur:regular","Breath of Aldur","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneCold.webp","https://poe2db.tw/us/Breath_of_Aldur","1.0.1"],["socketable:charging-rune:regular","Charging Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationNormal.webp","https://poe2db.tw/us/Charging_Rune","1.0.1"],["socketable:countess-seske-s-rune-of-archery:regular","Countess Seske's Rune of Archery","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune14.webp","https://poe2db.tw/us/Countess_Seskes_Rune_of_Archery","1.0.1"],["socketable:courtesan-mannan-s-rune-of-cruelty:regular","Courtesan Mannan's Rune of Cruelty","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune11.webp","https://poe2db.tw/us/Courtesan_Mannans_Rune_of_Cruelty","1.0.1"],["socketable:craiceann-s-rune-of-recovery:regular","Craiceann's Rune of Recovery","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune10.webp","https://poe2db.tw/us/Craiceanns_Rune_of_Recovery","1.0.1"],["socketable:craiceann-s-rune-of-warding:regular","Craiceann's Rune of Warding","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune6.webp","https://poe2db.tw/us/Craiceanns_Rune_of_Warding","1.0.1"],["socketable:emergent-instinct:regular","Emergent Instinct","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionWarAncientAugment.webp","https://poe2db.tw/us/Emergent_Instinct","1.0.1"],["socketable:emergent-possibility:regular","Emergent Possibility","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionScienceAncientAugment.webp","https://poe2db.tw/us/Emergent_Possibility","1.0.1"],["socketable:emergent-protection:regular","Emergent Protection","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionValorAncientAugment.webp","https://poe2db.tw/us/Emergent_Protection","1.0.1"],["socketable:emergent-vigour:regular","Emergent Vigour","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionReligionAncientAugment.webp","https://poe2db.tw/us/Emergent_Vigour","1.0.1"],["socketable:farrul-s-rune-of-grace:regular","Farrul's Rune of Grace","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune4.webp","https://poe2db.tw/us/Farruls_Rune_of_Grace","1.0.1"],["socketable:farrul-s-rune-of-the-chase:regular","Farrul's Rune of the Chase","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune5.webp","https://poe2db.tw/us/Farruls_Rune_of_the_Chase","1.0.1"],["socketable:farrul-s-rune-of-the-hunt:regular","Farrul's Rune of the Hunt","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune9.webp","https://poe2db.tw/us/Farruls_Rune_of_the_Hunt","1.0.1"],["socketable:fenumus-rune-of-agony:regular","Fenumus' Rune of Agony","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune3.webp","https://poe2db.tw/us/Fenumus_Rune_of_Agony","1.0.1"],["socketable:fenumus-rune-of-draining:regular","Fenumus' Rune of Draining","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune16.webp","https://poe2db.tw/us/Fenumus_Rune_of_Draining","1.0.1"],["socketable:fenumus-rune-of-spinning:regular","Fenumus' Rune of Spinning","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune13.webp","https://poe2db.tw/us/Fenumus_Rune_of_Spinning","1.0.1"],["socketable:hedgewitch-assandra-s-rune-of-wisdom:regular","Hedgewitch Assandra's Rune of Wisdom","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune1.webp","https://poe2db.tw/us/Hedgewitch_Assandras_Rune_of_Wisdom","1.0.1"],["socketable:ire-of-aldur:regular","Ire of Aldur","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneLightning.webp","https://poe2db.tw/us/Ire_of_Aldur","1.0.1"],["socketable:katla-s-gloom:regular","Katla's Gloom","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneChaos.webp","https://poe2db.tw/us/Katlas_Gloom","1.0.1"],["socketable:kolr-s-hunt:regular","Kolr's Hunt","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneDex.webp","https://poe2db.tw/us/Kolrs_Hunt","1.0.1"],["socketable:lady-hestra-s-rune-of-winter:regular","Lady Hestra's Rune of Winter","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune18.webp","https://poe2db.tw/us/Lady_Hestras_Rune_of_Winter","1.0.1"],["socketable:legacy-of-adonia-s-ego:regular","Legacy of Adonia's Ego","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Adonias_Ego","1.0.1"],["socketable:legacy-of-alkem-eira:regular","Legacy of Alkem Eira","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Alkem_Eira","1.0.1"],["socketable:legacy-of-amor-mandragora:regular","Legacy of Amor Mandragora","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Amor_Mandragora","1.0.1"],["socketable:legacy-of-ashrend:regular","Legacy of Ashrend","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Ashrend","1.0.1"],["socketable:legacy-of-blackbraid:regular","Legacy of Blackbraid","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Blackbraid","1.0.1"],["socketable:legacy-of-brain-rattler:regular","Legacy of Brain Rattler","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Brain_Rattler","1.0.1"],["socketable:legacy-of-bramblejack:regular","Legacy of Bramblejack","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Bramblejack","1.0.1"],["socketable:legacy-of-briarpatch:regular","Legacy of Briarpatch","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Briarpatch","1.0.1"],["socketable:legacy-of-briskwrap:regular","Legacy of Briskwrap","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Briskwrap","1.0.1"],["socketable:legacy-of-brynhand-s-mark:regular","Legacy of Brynhand's Mark","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Brynhands_Mark","1.0.1"],["socketable:legacy-of-bushwhack:regular","Legacy of Bushwhack","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Bushwhack","1.0.1"],["socketable:legacy-of-candlemaker:regular","Legacy of Candlemaker","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Candlemaker","1.0.1"],["socketable:legacy-of-chernobog-s-pillar:regular","Legacy of Chernobog's Pillar","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Chernobogs_Pillar","1.0.1"],["socketable:legacy-of-crown-of-thorns:regular","Legacy of Crown of Thorns","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Crown_of_Thorns","1.0.1"],["socketable:legacy-of-cursecarver:regular","Legacy of Cursecarver","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Cursecarver","1.0.1"],["socketable:legacy-of-deathblow:regular","Legacy of Deathblow","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Deathblow","1.0.1"],["socketable:legacy-of-deidbell:regular","Legacy of Deidbell","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Deidbell","1.0.1"],["socketable:legacy-of-dionadair:regular","Legacy of Dionadair","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Dionadair","1.0.1"],["socketable:legacy-of-duality:regular","Legacy of Duality","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Duality","1.0.1"],["socketable:legacy-of-dunkelhalt:regular","Legacy of Dunkelhalt","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Dunkelhalt","1.0.1"],["socketable:legacy-of-dusk-vigil:regular","Legacy of Dusk Vigil","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Dusk_Vigil","1.0.1"],["socketable:legacy-of-erian-s-cobble:regular","Legacy of Erian's Cobble","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Erians_Cobble","1.0.1"],["socketable:legacy-of-ezomyte-peak:regular","Legacy of Ezomyte Peak","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Ezomyte_Peak","1.0.1"],["socketable:legacy-of-facebreaker:regular","Legacy of Facebreaker","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Facebreaker","1.0.1"],["socketable:legacy-of-foxshade:regular","Legacy of Foxshade","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Foxshade","1.0.1"],["socketable:legacy-of-greymake:regular","Legacy of Greymake","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Greymake","1.0.1"],["socketable:legacy-of-hrimnor-s-hymn:regular","Legacy of Hrimnor's Hymn","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Hrimnors_Hymn","1.0.1"],["socketable:legacy-of-ironbound:regular","Legacy of Ironbound","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Ironbound","1.0.1"],["socketable:legacy-of-keeper-of-the-arc:regular","Legacy of Keeper of the Arc","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Keeper_of_the_Arc","1.0.1"],["socketable:legacy-of-legionstride:regular","Legacy of Legionstride","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Legionstride","1.0.1"],["socketable:legacy-of-mj-lner:regular","Legacy of Mjölner","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Mj%C3%B6lner","1.0.1"],["socketable:legacy-of-northpaw:regular","Legacy of Northpaw","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Northpaw","1.0.1"],["socketable:legacy-of-oaksworn:regular","Legacy of Oaksworn","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Oaksworn","1.0.1"],["socketable:legacy-of-obern-s-bastion:regular","Legacy of Obern's Bastion","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Oberns_Bastion","1.0.1"],["socketable:legacy-of-olrovasara:regular","Legacy of Olrovasara","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Olrovasara","1.0.1"],["socketable:legacy-of-quill-rain:regular","Legacy of Quill Rain","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Quill_Rain","1.0.1"],["socketable:legacy-of-rondel-de-ezo:regular","Legacy of Rondel de Ezo","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Rondel_de_Ezo","1.0.1"],["socketable:legacy-of-serle-s-grit:regular","Legacy of Serle's Grit","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Serles_Grit","1.0.1"],["socketable:legacy-of-starkonja-s-head:regular","Legacy of Starkonja's Head","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Starkonjas_Head","1.0.1"],["socketable:legacy-of-svalinn:regular","Legacy of Svalinn","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Svalinn","1.0.1"],["socketable:legacy-of-the-knight-errant:regular","Legacy of The Knight-errant","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_The_Knight-errant","1.0.1"],["socketable:legacy-of-the-sentry:regular","Legacy of The Sentry","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_The_Sentry","1.0.1"],["socketable:legacy-of-the-vile-knight:regular","Legacy of The Vile Knight","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_The_Vile_Knight","1.0.1"],["socketable:legacy-of-trampletoe:regular","Legacy of Trampletoe","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Trampletoe","1.0.1"],["socketable:legacy-of-trenchtimbre:regular","Legacy of Trenchtimbre","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Trenchtimbre","1.0.1"],["socketable:legacy-of-twisted-empyrean:regular","Legacy of Twisted Empyrean","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Twisted_Empyrean","1.0.1"],["socketable:legacy-of-wings-of-caelyn:regular","Legacy of Wings of Caelyn","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Wings_of_Caelyn","1.0.1"],["socketable:legacy-of-wulfsbane:regular","Legacy of Wulfsbane","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","https://poe2db.tw/us/Legacy_of_Wulfsbane","1.0.1"],["socketable:lesser-adept-rune:regular","Lesser Adept Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRuneTier1.webp","https://poe2db.tw/us/Lesser_Adept_Rune","1.0.1"],["socketable:lesser-body-rune:regular","Lesser Body Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRuneTier1.webp","https://poe2db.tw/us/Lesser_Body_Rune","1.0.1"],["socketable:lesser-charging-rune:regular","Lesser Charging Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationLesser.webp","https://poe2db.tw/us/Lesser_Charging_Rune","1.0.1"],["socketable:lesser-desert-rune:regular","Lesser Desert Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/FireRuneTier1.webp","https://poe2db.tw/us/Lesser_Desert_Rune","1.0.1"],["socketable:lesser-glacial-rune:regular","Lesser Glacial Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ColdRuneTier1.webp","https://poe2db.tw/us/Lesser_Glacial_Rune","1.0.1"],["socketable:lesser-inspiration-rune:regular","Lesser Inspiration Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRecoveryRuneTier1.webp","https://poe2db.tw/us/Lesser_Inspiration_Rune","1.0.1"],["socketable:lesser-iron-rune:regular","Lesser Iron Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/EnhanceRuneTier1.webp","https://poe2db.tw/us/Lesser_Iron_Rune","1.0.1"],["socketable:lesser-mind-rune:regular","Lesser Mind Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRuneTier1.webp","https://poe2db.tw/us/Lesser_Mind_Rune","1.0.1"],["socketable:lesser-rebirth-rune:regular","Lesser Rebirth Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRecoveryRuneTier1.webp","https://poe2db.tw/us/Lesser_Rebirth_Rune","1.0.1"],["socketable:lesser-resolve-rune:regular","Lesser Resolve Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/IntRuneTier1.webp","https://poe2db.tw/us/Lesser_Resolve_Rune","1.0.1"],["socketable:lesser-robust-rune:regular","Lesser Robust Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StrengthRuneTier1.webp","https://poe2db.tw/us/Lesser_Robust_Rune","1.0.1"],["socketable:lesser-stone-rune:regular","Lesser Stone Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StunRuneTier1.webp","https://poe2db.tw/us/Lesser_Stone_Rune","1.0.1"],["socketable:lesser-storm-rune:regular","Lesser Storm Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneTier1.webp","https://poe2db.tw/us/Lesser_Storm_Rune","1.0.1"],["socketable:lesser-tempered-rune:regular","Lesser Tempered Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PhyDmgRuneTier1.webp","https://poe2db.tw/us/Lesser_Tempered_Rune","1.0.1"],["socketable:lesser-ward-rune:regular","Lesser Ward Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardLesser.webp","https://poe2db.tw/us/Lesser_Ward_Rune","1.0.1"],["socketable:medved-s-tending:regular","Medved's Tending","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneCold.webp","https://poe2db.tw/us/Medveds_Tending","1.0.1"],["socketable:passion-of-aldur:regular","Passion of Aldur","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneFire.webp","https://poe2db.tw/us/Passion_of_Aldur","1.0.1"],["socketable:perfect-adept-rune:regular","Perfect Adept Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneDexterity.webp","https://poe2db.tw/us/Perfect_Adept_Rune","1.0.1"],["socketable:perfect-body-rune:regular","Perfect Body Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneLife.webp","https://poe2db.tw/us/Perfect_Body_Rune","1.0.1"],["socketable:perfect-charging-rune:regular","Perfect Charging Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationPerfect.webp","https://poe2db.tw/us/Perfect_Charging_Rune","1.0.1"],["socketable:perfect-desert-rune:regular","Perfect Desert Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneFire.webp","https://poe2db.tw/us/Perfect_Desert_Rune","1.0.1"],["socketable:perfect-glacial-rune:regular","Perfect Glacial Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneCold.webp","https://poe2db.tw/us/Perfect_Glacial_Rune","1.0.1"],["socketable:perfect-inspiration-rune:regular","Perfect Inspiration Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneManaRecovery.webp","https://poe2db.tw/us/Perfect_Inspiration_Rune","1.0.1"],["socketable:perfect-iron-rune:regular","Perfect Iron Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneEnhance.webp","https://poe2db.tw/us/Perfect_Iron_Rune","1.0.1"],["socketable:perfect-mind-rune:regular","Perfect Mind Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneMana.webp","https://poe2db.tw/us/Perfect_Mind_Rune","1.0.1"],["socketable:perfect-rebirth-rune:regular","Perfect Rebirth Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneLifeRecovery.webp","https://poe2db.tw/us/Perfect_Rebirth_Rune","1.0.1"],["socketable:perfect-resolve-rune:regular","Perfect Resolve Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneIntelligence.webp","https://poe2db.tw/us/Perfect_Resolve_Rune","1.0.1"],["socketable:perfect-robust-rune:regular","Perfect Robust Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneStrength.webp","https://poe2db.tw/us/Perfect_Robust_Rune","1.0.1"],["socketable:perfect-stone-rune:regular","Perfect Stone Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneStun.webp","https://poe2db.tw/us/Perfect_Stone_Rune","1.0.1"],["socketable:perfect-storm-rune:regular","Perfect Storm Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneLightning.webp","https://poe2db.tw/us/Perfect_Storm_Rune","1.0.1"],["socketable:perfect-ward-rune:regular","Perfect Ward Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardPerfect.webp","https://poe2db.tw/us/Perfect_Ward_Rune","1.0.1"],["socketable:resolve-rune:regular","Resolve Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/IntRune.webp","https://poe2db.tw/us/Resolve_Rune","1.0.1"],["socketable:robust-rune:regular","Robust Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StrengthRune.webp","https://poe2db.tw/us/Robust_Rune","1.0.1"],["socketable:rune-of-reach:regular","Rune of Reach","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune11.webp","https://poe2db.tw/us/Rune_of_Reach","1.0.1"],["socketable:rune-of-renown:regular","Rune of Renown","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune5.webp","https://poe2db.tw/us/Rune_of_Renown","1.0.1"],["socketable:rune-of-the-blossom:regular","Rune of the Blossom","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune9.webp","https://poe2db.tw/us/Rune_of_the_Blossom","1.0.1"],["socketable:rune-of-the-hunt:regular","Rune of the Hunt","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune2.webp","https://poe2db.tw/us/Rune_of_the_Hunt","1.0.1"],["socketable:rune-of-the-prism:regular","Rune of the Prism","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune8.webp","https://poe2db.tw/us/Rune_of_the_Prism","1.0.1"],["socketable:rune-of-vital-flame:regular","Rune of Vital Flame","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune12.webp","https://poe2db.tw/us/Rune_of_Vital_Flame","1.0.1"],["socketable:rune-of-vitality:regular","Rune of Vitality","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune1.webp","https://poe2db.tw/us/Rune_of_Vitality","1.0.1"],["socketable:saqawal-s-rune-of-erosion:regular","Saqawal's Rune of Erosion","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune8.webp","https://poe2db.tw/us/Saqawals_Rune_of_Erosion","1.0.1"],["socketable:saqawal-s-rune-of-memory:regular","Saqawal's Rune of Memory","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune7.webp","https://poe2db.tw/us/Saqawals_Rune_of_Memory","1.0.1"],["socketable:serle-s-triumph:regular","Serle's Triumph","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRune2.webp","https://poe2db.tw/us/Serles_Triumph","1.0.1"],["socketable:tempered-rune:regular","Tempered Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PhyDmgRune.webp","https://poe2db.tw/us/Tempered_Rune","1.0.1"],["socketable:thane-girt-s-rune-of-wildness:regular","Thane Girt's Rune of Wildness","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune15.webp","https://poe2db.tw/us/Thane_Girts_Rune_of_Wildness","1.0.1"],["socketable:thane-grannell-s-rune-of-mastery:regular","Thane Grannell's Rune of Mastery","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune12.webp","https://poe2db.tw/us/Thane_Grannells_Rune_of_Mastery","1.0.1"],["socketable:thane-leld-s-rune-of-spring:regular","Thane Leld's Rune of Spring","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune19.webp","https://poe2db.tw/us/Thane_Lelds_Rune_of_Spring","1.0.1"],["socketable:thane-myrk-s-rune-of-summer:regular","Thane Myrk's Rune of Summer","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune17.webp","https://poe2db.tw/us/Thane_Myrks_Rune_of_Summer","1.0.1"],["socketable:the-greatwolf-s-rune-of-claws:regular","The Greatwolf's Rune of Claws","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune20.webp","https://poe2db.tw/us/The_Greatwolfs_Rune_of_Claws","1.0.1"],["socketable:the-greatwolf-s-rune-of-willpower:regular","The Greatwolf's Rune of Willpower","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune21.webp","https://poe2db.tw/us/The_Greatwolfs_Rune_of_Willpower","1.0.1"],["socketable:uhtred-s-sidereus:regular","Uhtred's Sidereus","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneTime.webp","https://poe2db.tw/us/Uhtreds_Sidereus","1.0.1"],["socketable:vorana-s-carnage:regular","Vorana's Carnage","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRunePhysical.webp","https://poe2db.tw/us/Voranas_Carnage","1.0.1"],["socketable:ward-rune:regular","Ward Rune","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardNormal.webp","https://poe2db.tw/us/Ward_Rune","1.0.1"],["socketable:warding-rune-of-annihilation:regular","Warding Rune of Annihilation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard16.webp","https://poe2db.tw/us/Warding_Rune_of_Annihilation","1.0.1"],["socketable:warding-rune-of-armature:regular","Warding Rune of Armature","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard18.webp","https://poe2db.tw/us/Warding_Rune_of_Armature","1.0.1"],["socketable:warding-rune-of-courage:regular","Warding Rune of Courage","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard9.webp","https://poe2db.tw/us/Warding_Rune_of_Courage","1.0.1"],["socketable:warding-rune-of-desperation:regular","Warding Rune of Desperation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard4.webp","https://poe2db.tw/us/Warding_Rune_of_Desperation","1.0.1"],["socketable:warding-rune-of-disintegration:regular","Warding Rune of Disintegration","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard3.webp","https://poe2db.tw/us/Warding_Rune_of_Disintegration","1.0.1"],["socketable:warding-rune-of-glancing:regular","Warding Rune of Glancing","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard13.webp","https://poe2db.tw/us/Warding_Rune_of_Glancing","1.0.1"],["socketable:warding-rune-of-heart:regular","Warding Rune of Heart","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard14.webp","https://poe2db.tw/us/Warding_Rune_of_Heart","1.0.1"],["socketable:warding-rune-of-hollowing:regular","Warding Rune of Hollowing","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard24.webp","https://poe2db.tw/us/Warding_Rune_of_Hollowing","1.0.1"],["socketable:warding-rune-of-nourishment:regular","Warding Rune of Nourishment","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard15.webp","https://poe2db.tw/us/Warding_Rune_of_Nourishment","1.0.1"],["socketable:warding-rune-of-obsession:regular","Warding Rune of Obsession","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard19.webp","https://poe2db.tw/us/Warding_Rune_of_Obsession","1.0.1"],["socketable:warding-rune-of-protection:regular","Warding Rune of Protection","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard2.webp","https://poe2db.tw/us/Warding_Rune_of_Protection","1.0.1"],["socketable:warding-rune-of-reinforcement:regular","Warding Rune of Reinforcement","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard1.webp","https://poe2db.tw/us/Warding_Rune_of_Reinforcement","1.0.1"],["socketable:warding-rune-of-salvaging:regular","Warding Rune of Salvaging","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard21.webp","https://poe2db.tw/us/Warding_Rune_of_Salvaging","1.0.1"],["socketable:warding-rune-of-stability:regular","Warding Rune of Stability","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard10.webp","https://poe2db.tw/us/Warding_Rune_of_Stability","1.0.1"],["socketable:warding-rune-of-symbiosis:regular","Warding Rune of Symbiosis","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard8.webp","https://poe2db.tw/us/Warding_Rune_of_Symbiosis","1.0.1"]];
  const newRuneArtIds=new Set(newRuneArtRows.map(r=>r[0]));
  const exactLegacyPeerIds=["socketable:legacy-of-adonia-s-ego:regular","socketable:legacy-of-aegis-aurora:regular","socketable:legacy-of-alkem-eira:regular","socketable:legacy-of-amor-mandragora:regular","socketable:legacy-of-ashrend:regular","socketable:legacy-of-blackbraid:regular","socketable:legacy-of-bluetongue:regular","socketable:legacy-of-brain-rattler:regular","socketable:legacy-of-bramblejack:regular","socketable:legacy-of-briarpatch:regular","socketable:legacy-of-briskwrap:regular","socketable:legacy-of-brynhand-s-mark:regular","socketable:legacy-of-bushwhack:regular","socketable:legacy-of-candlemaker:regular","socketable:legacy-of-chernobog-s-pillar:regular","socketable:legacy-of-crown-of-thorns:regular","socketable:legacy-of-cursecarver:regular","socketable:legacy-of-deathblow:regular","socketable:legacy-of-deidbell:regular","socketable:legacy-of-dionadair:regular","socketable:legacy-of-duality:regular","socketable:legacy-of-dunkelhalt:regular","socketable:legacy-of-dusk-vigil:regular","socketable:legacy-of-erian-s-cobble:regular","socketable:legacy-of-ervig-s-cane:regular","socketable:legacy-of-ezomyte-peak:regular","socketable:legacy-of-facebreaker:regular","socketable:legacy-of-foxshade:regular","socketable:legacy-of-gatecrasher:regular","socketable:legacy-of-greentusk:regular","socketable:legacy-of-greymake:regular","socketable:legacy-of-horns-of-brynden:regular","socketable:legacy-of-hrimnor-s-hymn:regular","socketable:legacy-of-ironbound:regular","socketable:legacy-of-keeper-of-the-arc:regular","socketable:legacy-of-legionstride:regular","socketable:legacy-of-mj-lner:regular","socketable:legacy-of-northpaw:regular","socketable:legacy-of-oaksworn:regular","socketable:legacy-of-obern-s-bastion:regular","socketable:legacy-of-olrovasara:regular","socketable:legacy-of-quill-rain:regular","socketable:legacy-of-redbeak:regular","socketable:legacy-of-rondel-de-ezo:regular","socketable:legacy-of-runeseeker-s-call:regular","socketable:legacy-of-serle-s-grit:regular","socketable:legacy-of-seske-s-spoon:regular","socketable:legacy-of-shiversting:regular","socketable:legacy-of-starkonja-s-head:regular","socketable:legacy-of-svalinn:regular","socketable:legacy-of-the-fallen-formation:regular","socketable:legacy-of-the-knight-errant:regular","socketable:legacy-of-the-sentry:regular","socketable:legacy-of-the-vile-knight:regular","socketable:legacy-of-trampletoe:regular","socketable:legacy-of-trenchtimbre:regular","socketable:legacy-of-twisted-empyrean:regular","socketable:legacy-of-wings-of-caelyn:regular","socketable:legacy-of-winter-s-bite:regular","socketable:legacy-of-wulfsbane:regular"];
  const newLegacyRuneIds=new Set(["socketable:legacy-of-adonia-s-ego:regular","socketable:legacy-of-alkem-eira:regular","socketable:legacy-of-amor-mandragora:regular","socketable:legacy-of-ashrend:regular","socketable:legacy-of-blackbraid:regular","socketable:legacy-of-brain-rattler:regular","socketable:legacy-of-bramblejack:regular","socketable:legacy-of-briarpatch:regular","socketable:legacy-of-briskwrap:regular","socketable:legacy-of-brynhand-s-mark:regular","socketable:legacy-of-bushwhack:regular","socketable:legacy-of-candlemaker:regular","socketable:legacy-of-chernobog-s-pillar:regular","socketable:legacy-of-crown-of-thorns:regular","socketable:legacy-of-cursecarver:regular","socketable:legacy-of-deathblow:regular","socketable:legacy-of-deidbell:regular","socketable:legacy-of-dionadair:regular","socketable:legacy-of-duality:regular","socketable:legacy-of-dunkelhalt:regular","socketable:legacy-of-dusk-vigil:regular","socketable:legacy-of-erian-s-cobble:regular","socketable:legacy-of-ezomyte-peak:regular","socketable:legacy-of-facebreaker:regular","socketable:legacy-of-foxshade:regular","socketable:legacy-of-greymake:regular","socketable:legacy-of-hrimnor-s-hymn:regular","socketable:legacy-of-ironbound:regular","socketable:legacy-of-keeper-of-the-arc:regular","socketable:legacy-of-legionstride:regular","socketable:legacy-of-mj-lner:regular","socketable:legacy-of-northpaw:regular","socketable:legacy-of-oaksworn:regular","socketable:legacy-of-obern-s-bastion:regular","socketable:legacy-of-olrovasara:regular","socketable:legacy-of-quill-rain:regular","socketable:legacy-of-rondel-de-ezo:regular","socketable:legacy-of-serle-s-grit:regular","socketable:legacy-of-starkonja-s-head:regular","socketable:legacy-of-svalinn:regular","socketable:legacy-of-the-knight-errant:regular","socketable:legacy-of-the-sentry:regular","socketable:legacy-of-the-vile-knight:regular","socketable:legacy-of-trampletoe:regular","socketable:legacy-of-trenchtimbre:regular","socketable:legacy-of-twisted-empyrean:regular","socketable:legacy-of-wings-of-caelyn:regular","socketable:legacy-of-wulfsbane:regular"]);
  const newAncientSoulRows=[["socketable:ancient-rune-of-dueling:regular","Ancient Rune of Dueling","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune2.webp","https://poe2db.tw/us/Ancient_Rune_of_Dueling","1.0.1"],["socketable:ancient-rune-of-splinters:regular","Ancient Rune of Splinters","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune1.webp","https://poe2db.tw/us/Ancient_Rune_of_Splinters","1.0.1"],["socketable:ancient-rune-of-the-titan:regular","Ancient Rune of the Titan","https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune3.webp","https://poe2db.tw/us/Ancient_Rune_of_the_Titan","1.0.1"],["socketable:zalatl-s-soul-core-of-insulation:regular","Zalatl's Soul Core of Insulation","https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreLightning.webp","https://poe2db.tw/us/Zalatls_Soul_Core_of_Insulation","1.0.1"]];
  const ancientExactPeers={"socketable:ancient-rune-of-dueling:regular":["socketable:ancient-rune-of-blades:regular"],"socketable:ancient-rune-of-splinters:regular":["socketable:ancient-rune-of-extraction:regular"],"socketable:ancient-rune-of-the-titan:regular":["socketable:ancient-rune-of-mechanism:regular"],"socketable:ancient-rune-of-blades:regular":["socketable:ancient-rune-of-dueling:regular"],"socketable:ancient-rune-of-extraction:regular":["socketable:ancient-rune-of-splinters:regular"],"socketable:ancient-rune-of-mechanism:regular":["socketable:ancient-rune-of-the-titan:regular"]};
  currentSocketableArtRows.push(...newAncientSoulRows);
  const currentSocketableArtIds=new Set([...currentSocketableArtRows,...newRuneArtRows].map(r=>r[0]));
  assert.equal(currentSocketableArtIds.size,221);
  socketableArtRows.push(...currentSocketableArtRows);
  const oldSocketableSeeds=Object.entries(require('../docs/poe2/data/item-catalogue-1.0.0.json').items)
   .filter(([,r])=>r.kind==='socketable'&&['historical_socketable_only','identity_evidence','renamed_to','withdrawn_filter_notice'].some(k=>r[k]));
  assert.equal(oldSocketableSeeds.length,233);
  const socketableArtMap=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
  assert.equal(oldSocketableSeeds.filter(([id])=>currentSocketableArtIds.has(id)).length,221);
  assert.equal(oldSocketableSeeds.filter(([id])=>!currentSocketableArtIds.has(id)).length,12);
  for(const [id] of oldSocketableSeeds.filter(([id])=>!currentSocketableArtIds.has(id))){
   assert.equal(socketableArtMap[id],undefined,id+' historical art must not enter current map');
   assert.equal(byId.get(id).thumbnail,undefined,id+' historical socketable must remain blank');
  }
  // The art inventory contains independent exact item journeys. Keep their
  // network/closed/detail assertions but bound a real document's native History
  // write budget; the final rapid transition and explicit fault arm stay same-doc.
  const coldCatalogue=async()=>{
   historyErrors.push(await p.evaluate(()=>({count:window.__utilityHistoryCount,tail:window.__utilityHistoryCalls?.filter(x=>x.error)})));
   await p.goto('about:blank');await p.goto(base+'#items');
   await initialStatus.filter({hasText:/^(?:Showing 1–25 of )?[1-9]\d* matching items\.$/}).waitFor();
   await p.locator('#page-search-roadmap.active [data-item-list] button[data-item-id]').first().waitFor({state:'attached'});
  };
  await coldCatalogue();
  const socketBefore=details.length;
  await versionFilter.selectOption('current');
  for(const [id,name,image,source,version] of socketableArtRows){
   const shared_with=ancientExactPeers[id]||[];
   assert.deepEqual(socketableArtMap[id],{image,source,width:108,height:108,version,shared_with},id);
   for(const peer of shared_with)assert.deepEqual(socketableArtMap[peer].shared_with,[id],id);
   const row=byId.get(id);
   assert.equal(row.kind,'socketable',id);assert.equal(row.variant,'regular',id);
   if(["socketable:citaqualotl-s-soul-core-of-foulness:regular","socketable:citaqualotl-s-thesis:regular","socketable:guatelitzi-s-soul-core-of-endurance:regular","socketable:guatelitzi-s-thesis:regular","socketable:hayoxi-s-soul-core-of-heatproofing:regular","socketable:jiquani-s-thesis:regular","socketable:opiloti-s-soul-core-of-assault:regular","socketable:quipolatl-s-soul-core-of-flow:regular","socketable:quipolatl-s-thesis:regular","socketable:soul-core-of-azcapa:regular","socketable:tacati-s-soul-core-of-affliction:regular","socketable:topotante-s-soul-core-of-dampening:regular","socketable:tzamoto-s-soul-core-of-ferocity:regular","socketable:xipocado-s-soul-core-of-dominion:regular","socketable:xopec-s-soul-core-of-power:regular"].includes(id))assert.equal(row.slot,'Soul Core',id);
   assert.equal(row.name,name,id);assert.equal(row.historical_identity,undefined,id);
   if(ancientExactPeers[id])assert.equal(row.slot,'Rune',id);
   if(id==='socketable:zalatl-s-soul-core-of-insulation:regular')assert.equal(row.slot,'Soul Core',id);
   assert.deepEqual(row.thumbnail,{image,width:108,height:108,badge:shared_with.length?'Shared art':''},id);
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   assert.equal(await toggle.getAttribute('data-item-id'),id);
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal((await p.locator(selector).locator('..').getAttribute('data-art-era'))||'',shared_with.length?'Shared art':'',id);
   assert.equal(details.length,socketBefore,id+' loaded details before Expand');
  }
  // These older exact source siblings share asset families, never the current identity.
  const heldSocketables=[["socketable:body-rune:regular","Body Rune"],["socketable:desert-rune:regular","Desert Rune"],["socketable:glacial-rune:regular","Glacial Rune"],["socketable:inspiration-rune:regular","Inspiration Rune"],["socketable:iron-rune:regular","Iron Rune"],["socketable:mind-rune:regular","Mind Rune"],["socketable:perfect-vision-rune:regular","Perfect Vision Rune"],["socketable:rabbit-idol:regular","Rabbit Idol"],["socketable:rebirth-rune:regular","Rebirth Rune"],["socketable:stag-idol:regular","Stag Idol"],["socketable:stone-rune:regular","Stone Rune"],["socketable:storm-rune:regular","Storm Rune"]];
  await versionFilter.selectOption('all');
  for(const [id,name] of heldSocketables){
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});await toggle.waitFor();
   assert.equal(await toggle.getAttribute('data-item-id'),id);
   assert.equal(await toggle.locator('..').locator('[data-item-card-art]').count(),0,id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  assert.equal(details.length,socketBefore,'closed historical socketables must not fetch details');
  await versionFilter.selectOption('current');await itemSearch.fill('');
  // Exercise expanded source/credit on all 19 at 390 and 1.0.1 Bat + Fox controls
  // at the other viewports. The three older Rune names remain separately historical.
  let expandedSocketableCount=0;
  for(const [id,name,image,source,version] of socketableArtRows.filter(r=>width===390||r[0]==='socketable:bat-idol:regular'||r[0]==='socketable:fox-idol:regular')){
   if(expandedSocketableCount++%15===0)await coldCatalogue();
   const before=details.length;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});await toggle.waitFor();
   await toggle.press('Enter');
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   const figure=panel.locator('figure[data-catalogue-art]');await figure.waitFor();
   await figure.locator('img').evaluate(i=>i.decode());
   assert.equal(await figure.locator('img').getAttribute('src'),image,id);
   assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),source,id);
   assert.equal(await figure.locator('figcaption').innerText(),(version==='1.0.1'?'Artwork matched to 1.0.1 item · ':ancientExactPeers[id]?'Shared base artwork · ':'')+'Artwork: Grinding Gear Games · Exact item on PoE2DB',id);
   const pairFacts={
    'socketable:ancient-rune-of-dueling:regular':['30% increased Parried Debuff Magnitude','20% reduced Movement Speed Penalty while Readied.'],
    'socketable:ancient-rune-of-blades:regular':['20% reduced Movement Speed Penalty while Readied.','30% increased Parried Debuff Magnitude'],
    'socketable:ancient-rune-of-splinters:regular':['Bow Attacks have +50% Surpassing chance to fire an additional Projectile','30% Surpassing chance to extract an additional Impale.'],
    'socketable:ancient-rune-of-extraction:regular':['30% Surpassing chance to extract an additional Impale.','Bow Attacks have +50% Surpassing chance to fire an additional Projectile'],
    'socketable:ancient-rune-of-the-titan:regular':['10% Surpassing chance for Slam Skills you use yourself to cause an Aftershock','15% Surpassing chance to Rearm.'],
    'socketable:ancient-rune-of-mechanism:regular':['15% Surpassing chance to Rearm.','10% Surpassing chance for Slam Skills you use yourself to cause an Aftershock']
   };
   if(pairFacts[id]){
    const reviewed=panel.locator('[data-reviewed-properties]');await reviewed.waitFor();
    const text=await reviewed.innerText();assert.ok(text.includes(pairFacts[id][0]),id+' own exact stats retained');
    assert.ok(!text.includes(pairFacts[id][1]),id+' shared art cannot transfer peer stats');
   }
   if(currentSocketableArtIds.has(id)){
    const historical=panel.locator('[data-item-historical-ranges]');
    await historical.waitFor();
    assert.equal(await historical.locator('summary').innerText(),'Older socket effects (0.5.5.10)',id);
    assert.match(await historical.textContent(),/These records don’t establish 1\.0 stats or availability\./,id);
   }
   assert.equal(details.length,before+1,id+' only opened exact detail');
   assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   await itemSearch.fill('');
  }
  if(width===390){
   await coldCatalogue();
   await versionFilter.selectOption('all');
   for(const [id,name] of heldSocketables){
    await itemSearch.fill(name);
    const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});await toggle.waitFor();
    await toggle.press('Enter');
    const panel=p.getByRole('region',{name:name+' item details',exact:true}),history=panel.locator('[data-item-historical-ranges]');
    await history.waitFor();assert.equal(await history.locator('summary').innerText(),'Older socket effects (0.5.5.10)',id);
    assert.equal(await panel.locator('figure[data-catalogue-art]').count(),0,id);
    assert.equal(await toggle.locator('..').locator('[data-item-card-art]').count(),0,id);
    await itemSearch.fill('');
   }
   // Diagnostics only: observe the real current-version → next-query
   // transition, without adding a wait or changing the search action order.
   await p.evaluate(()=>{
    const page=document.querySelector('#page-search-roadmap.active');
    const search=page?.querySelector('#search-global'), version=page?.querySelector('select[aria-label="Version"]')||[...page?.querySelectorAll('select')||[]].find(el=>['current','historic','all'].every(v=>[...el.options].some(o=>o.value===v)));
    const events=[];window.__utilityLegacyTrace=events;
    const capture=phase=>event=>{
     if(event.target!==search&&event.target!==version)return;
     events.push({phase,type:event.type,trusted:event.isTrusted,at:performance.now(),target:event.target===search?'search':'version',input:search?.value,version:version?.value,hash:location.hash});
     if(events.length>24)events.shift();
    };
    for(const type of ['input','change']){
     document.addEventListener(type,capture('capture'),true);
     document.addEventListener(type,capture('bubble'));
    }
   });
   await versionFilter.selectOption('current');
  }
  console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'socketable92',selected:92,completed:92}));
  // Twelve independently linked exact Aldur's Legacies use the same game asset,
  // including the pre-existing Runeseeker. The shared-art badge is reciprocal.
  const legacyRows=[["socketable:legacy-of-aegis-aurora:regular", "Legacy of Aegis Aurora", "https://poe2db.tw/us/Legacy_of_Aegis_Aurora"], ["socketable:legacy-of-bluetongue:regular", "Legacy of Bluetongue", "https://poe2db.tw/us/Legacy_of_Bluetongue"], ["socketable:legacy-of-ervig-s-cane:regular", "Legacy of Ervig's Cane", "https://poe2db.tw/us/Legacy_of_Ervigs_Cane"], ["socketable:legacy-of-gatecrasher:regular", "Legacy of Gatecrasher", "https://poe2db.tw/us/Legacy_of_Gatecrasher"], ["socketable:legacy-of-greentusk:regular", "Legacy of Greentusk", "https://poe2db.tw/us/Legacy_of_Greentusk"], ["socketable:legacy-of-horns-of-brynden:regular", "Legacy of Horns of Brynden", "https://poe2db.tw/us/Legacy_of_Horns_of_Brynden"], ["socketable:legacy-of-redbeak:regular", "Legacy of Redbeak", "https://poe2db.tw/us/Legacy_of_Redbeak"], ["socketable:legacy-of-runeseeker-s-call:regular", "Legacy of Runeseeker's Call", "https://poe2db.tw/us/Legacy_of_Runeseekers_Call"], ["socketable:legacy-of-seske-s-spoon:regular", "Legacy of Seske's Spoon", "https://poe2db.tw/us/Legacy_of_Seskes_Spoon"], ["socketable:legacy-of-shiversting:regular", "Legacy of Shiversting", "https://poe2db.tw/us/Legacy_of_Shiversting"], ["socketable:legacy-of-the-fallen-formation:regular", "Legacy of The Fallen Formation", "https://poe2db.tw/us/Legacy_of_The_Fallen_Formation"], ["socketable:legacy-of-winter-s-bite:regular", "Legacy of Winter's Bite", "https://poe2db.tw/us/Legacy_of_Winters_Bite"]];
  const legacyImage="https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp";
  const oldLegacyIds=legacyRows.map(([id])=>id).sort();
  assert.equal(oldLegacyIds.length,12);
  const legacyIds=[...oldLegacyIds,...newLegacyRuneIds].sort();
  assert.deepEqual(legacyIds,exactLegacyPeerIds);
  assert.equal(legacyIds.length,60);
  assert.deepEqual(Object.keys(socketableArtMap).filter(id=>socketableArtMap[id].image===legacyImage).sort(),legacyIds);
  const legacySamples=new Set(['socketable:legacy-of-aegis-aurora:regular','socketable:legacy-of-horns-of-brynden:regular','socketable:legacy-of-runeseeker-s-call:regular']);
  const legacyBefore=details.length;
  let legacyCompleted=0;
  for(const [id,name,source] of legacyRows){
   assert.deepEqual(socketableArtMap[id],{image:legacyImage,source,width:108,height:108,version:'1.0.0',shared_with:legacyIds.filter(k=>k!==id)},id);
   const row=byId.get(id);
   assert.equal(row.name,name,id);assert.equal(row.kind,'socketable',id);assert.equal(row.slot,id==='socketable:legacy-of-runeseeker-s-call:regular'?'Rune':'Augment',id);assert.equal(row.variant,'regular',id);assert.equal(row.historical_identity,undefined,id);
   assert.deepEqual(row.thumbnail,{image:legacyImage,width:108,height:108,badge:'Shared art'},id);
   if(width!==390&&!legacySamples.has(id))continue;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   try{await toggle.waitFor();}catch(error){
    const diagnostic=await Promise.race([p.evaluate(()=>{
     const page=document.querySelector('#page-search-roadmap.active'), list=page?.querySelector('[data-item-list]');
     const version=page&&[...page.querySelectorAll('select')].find(el=>['current','historic','all'].every(v=>[...el.options].some(o=>o.value===v)));
     let effective;
     try{effective=typeof lookupSearchState==='function'?lookupSearchState():null;}catch(e){effective=String(e);}
     return {hash:location.hash,historyState:history.state,effective,input:page?.querySelector('#search-global')?.value,version:version?.value,status:page?.querySelector('[data-item-status]')?.textContent,rows:[...list?.querySelectorAll('button[data-item-id]')||[]].slice(0,25).map(el=>({id:el.dataset.itemId,name:el.getAttribute('aria-label'),visible:!!el.getClientRects().length})),listVisible:!!list?.getClientRects().length,active:document.activeElement?.outerHTML?.slice(0,400),trace:window.__utilityLegacyTrace,historyCalls:window.__utilityHistoryCalls,historyCount:window.__utilityHistoryCount};
    }).catch(e=>({error:String(e)})),new Promise(resolve=>setTimeout(()=>resolve({error:'diagnostic unavailable after 1000ms'}),1000))]);
    console.error('UTILITY_LEGACY_QUERY_DIAG',JSON.stringify({engine,width,id,name,diagnostic,historyErrors,pageErrors}));
    throw error;
   }
   assert.equal(await toggle.getAttribute('data-item-id'),id);
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,legacyImage);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,legacyBefore,id+' detail fetched while closed');
   legacyCompleted++;
  }
  assert.equal(legacyCompleted,width===390?12:3);
  for(const [id,name,source] of legacyRows.filter(r=>legacySamples.has(r[0]))){
   const before=details.length;await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});await toggle.waitFor();await toggle.press('Enter');
   const panel=p.getByRole('region',{name:name+' item details',exact:true}),figure=panel.locator('figure[data-catalogue-art]');await figure.waitFor();
   await figure.locator('img').evaluate(i=>i.decode());
   assert.equal(await figure.locator('img').getAttribute('src'),legacyImage,id);
   assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),source,id);
   assert.match(await figure.locator('figcaption').innerText(),/Shared base artwork.*Artwork: Grinding Gear Games/s,id);
   assert.equal(details.length,before+1,id);
   assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   await itemSearch.fill('');
  }
  // Current Legacy of Adonia's Ego is independently verified above; a distinct historical-only Rune and the named Unique cannot inherit this icon.
  const historicalLegacy='socketable:perfect-vision-rune:regular';
  assert.equal(byId.get(historicalLegacy).historical_identity,true);
  assert.equal(socketableArtMap[historicalLegacy],undefined);
  assert.equal(byId.get(historicalLegacy).thumbnail,undefined);
  const uniqueLegacy=byId.get('unique:runeseeker-s-call:regular');
  assert.notEqual(uniqueLegacy.thumbnail?.image,legacyImage);
  console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'legacy12',completed:legacyCompleted}));

  // Force the exact History API rejection on a real same-document input
  // transition. The normal rapid path above remains independently required.
  if(width===390){
   await coldCatalogue();
   await versionFilter.selectOption('all');
   await itemSearch.fill("Jiquani's Thesis");
   const thesis=p.getByRole('button',{name:"Details for Jiquani's Thesis",exact:true});
   await thesis.waitFor();await thesis.press('Enter');
   await p.getByRole('region',{name:"Jiquani's Thesis item details",exact:true}).locator('[data-item-historical-ranges]').waitFor();
   const oldHash=new URL(p.url()).hash,oldDepth=await p.evaluate(()=>history.length);
   assert.equal(oldHash,'#item=socketable%3Ajiquani-s-thesis%3Aregular');
   const unrelated=await p.evaluate(()=>{
    window.__utilityForcedHistoryFailure='unrelated';
    try{changeItemCatalogue({scope:'items',q:'unrelated',page:1,replace:true,open:true,version:'current'});return null;}
    catch(error){return {name:error.name,message:error.message};}
    finally{window.__utilityForcedHistoryFailure=false;}
   });
   assert.deepEqual(unrelated,{name:'SecurityError',message:'Blocked URL security test'});
   assert.equal(await p.locator('[data-item-history-error]').count(),0);
   assert.equal(new URL(p.url()).hash,oldHash);
   await p.evaluate(()=>{window.__utilityForcedHistoryFailure=true;});
   await versionFilter.selectOption('current');await itemSearch.fill('Legacy of Aegis Aurora');
   const notice=p.locator('[data-item-history-error]');
   await notice.getByRole('alert').waitFor();
   assert.match(await notice.getByRole('alert').innerText(),/Couldn’t update your search. Try again./);
   assert.equal(new URL(p.url()).hash,oldHash);
   assert.equal(await p.evaluate(()=>history.length),oldDepth);
   assert.equal(await itemSearch.inputValue(),'Legacy of Aegis Aurora');
   assert.equal(await versionFilter.inputValue(),'current');
   const resultWrapper=p.locator('#item-catalogue-list');
   const resultToggle=p.locator('[aria-controls="item-catalogue-list"]');
   const resultPager=p.locator('#page-search-roadmap.active .item-catalogue-pager');
   for(const control of [resultWrapper,resultToggle,resultPager])
    assert.deepEqual(await control.evaluate(el=>[el.hidden,el.inert]),[true,true]);
   assert.equal(await resultToggle.isVisible(),false);assert.equal(await resultWrapper.isVisible(),false);
   assert.equal(await p.locator('#page-search-roadmap.active [data-item-list]').isVisible(),false);
   assert.equal(await initialStatus.isVisible(),false);
   assert.equal(await p.locator('[data-item-id="socketable:jiquani-s-thesis:regular"]').count(),1);
   assert.equal(await p.evaluate(()=>window.__utilityHistoryCalls.filter(x=>x.error?.name==='SecurityError'&&x.error.message==='Attempt to use history.replaceState() more than 100 times per 10 seconds').length),1);
   // A further trusted query edit replaces the pending request without another native write.
   const writesBeforeEdit=await p.evaluate(()=>window.__utilityHistoryCount);
   await itemSearch.fill('Legacy of Bluetongue');
   await itemSearch.fill('Legacy of Aegis Aurora');
   assert.equal(await p.evaluate(()=>window.__utilityHistoryCount),writesBeforeEdit);
   assert.equal(new URL(p.url()).hash,oldHash);
   assert.equal(await notice.count(),1);
   await p.evaluate(()=>{window.__utilityForcedHistoryFailure=false;});
   await notice.getByRole('button',{name:'Retry item search',exact:true}).press('Enter');
   const legacy=p.getByRole('button',{name:'Details for Legacy of Aegis Aurora',exact:true});
   await legacy.waitFor();
   assert.equal(new URL(p.url()).hash,'#items');
   assert.equal(await p.evaluate(()=>history.length),oldDepth);
   assert.equal(await p.evaluate(()=>window.__utilityHistoryCount),writesBeforeEdit+1,'exactly one explicit native Retry write');
   assert.equal(await itemSearch.inputValue(),'Legacy of Aegis Aurora');
   assert.equal(await versionFilter.inputValue(),'current');
   assert.equal(await notice.count(),0);
   assert.deepEqual(await resultWrapper.evaluate(el=>[el.hidden,el.inert]),[false,false]);
   assert.deepEqual(await resultToggle.evaluate(el=>[el.hidden,el.inert,el.getAttribute('aria-expanded'),getComputedStyle(el).display]),[true,false,'true','none']);
   assert.equal(await resultPager.evaluate(el=>el.inert),false);
   assert.equal(await p.locator('#page-search-roadmap.active [data-item-list]').isVisible(),true);
   assert.equal(await initialStatus.isVisible(),true);
   assert.equal(await itemSearch.evaluate(el=>el===document.activeElement),true);
   assert.deepEqual(await p.evaluate(()=>[lookupSearchState().itemCatalogueQuery,lookupSearchState().itemCatalogueVersion]),['Legacy of Aegis Aurora','current']);
   await legacy.press('Enter');
   await p.getByRole('region',{name:'Legacy of Aegis Aurora item details',exact:true}).waitFor();
   await p.goBack();await legacy.waitFor();
   assert.equal(new URL(p.url()).hash,'#items');
   assert.equal(await itemSearch.inputValue(),'Legacy of Aegis Aurora');
   assert.equal(await versionFilter.inputValue(),'current');
   assert.equal(await legacy.getAttribute('aria-expanded'),'false');
   console.log('PASS',engine,width,'forced native History error truthful pending, exact Retry, keyboard focus and Back');
   // A fresh tab in the same native browser avoids the 50-entry session-history
   // cap reached by this long art-inventory journey. Keep an exact depth check,
   // real keyboard activation, one native push, and both traversal directions.
   const pagesTest=await browser.newPage({viewport:{width,height:790},hasTouch:true,reducedMotion:'reduce'});
   try{
    pagesTest.setDefaultTimeout(15000);
    await pagesTest.addInitScript(installHistoryProbe);
    await pagesTest.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await pagesTest.goto(base+'#items');
    const itemSearch=pagesTest.getByRole('combobox',{name:'Search item catalogue',exact:true});
    const versionFilter=pagesTest.getByRole('combobox',{name:'Version',exact:true});
    const notice=pagesTest.locator('[data-item-history-error]');
    await versionFilter.waitFor();assert.equal(await versionFilter.inputValue(),'current');
    const initialDepth=await pagesTest.evaluate(()=>history.length);
    await itemSearch.fill('Rune');
    await pagesTest.getByRole('button',{name:'Next results',exact:true}).click();
    await pagesTest.waitForURL(/#items=2$/);
    assert.equal(await itemSearch.inputValue(),'Rune');
    const pageTwoDepth=await pagesTest.evaluate(()=>history.length);
    assert.equal(pageTwoDepth,initialDepth+1,'exact page-two push in the fresh tab');
    const pushesBefore=await pagesTest.evaluate(()=>window.__utilityHistoryCalls.filter(x=>x.method==='pushState').length);
    await pagesTest.evaluate(()=>{window.__utilityForcedHistoryFailure='pages';});
    await itemSearch.fill('Legacy of Aegis Aurora');
    await notice.getByRole('alert').waitFor();
    assert.equal(new URL(pagesTest.url()).hash,'#items=2');
    assert.equal(await pagesTest.evaluate(()=>lookupSearchState().itemCatalogueQuery),'Rune');
    assert.equal(await pagesTest.evaluate(()=>history.length),pageTwoDepth);
    const pages=pagesTest.locator('#mobile-pages-toggle');
    await pages.evaluate(el=>el.focus({preventScroll:true}));
    await pagesTest.keyboard.press('Enter');
    await pagesTest.waitForFunction(()=>document.activeElement.dataset.page==='search-roadmap');
    for(let i=0;i<4;i++)await pagesTest.keyboard.press('Shift+Tab');
    assert.equal(await pagesTest.evaluate(()=>document.activeElement.dataset.page),'classes');
    await pagesTest.keyboard.press('Enter');
    await pagesTest.locator('#page-classes.active').waitFor();
    assert.equal(new URL(pagesTest.url()).hash,'#page=classes');
    const checkPush=async()=>{
     const pushes=await pagesTest.evaluate(()=>window.__utilityHistoryCalls.filter(x=>x.method==='pushState').map(({method,before,target,after,error})=>({method,before,target,after,error})));
     assert.equal(pushes.length,pushesBefore+1,'exactly one new native Pages push');
     assert.deepEqual(pushes.at(-1),{method:'pushState',before:'#items=2',target:'#page=classes',after:'#page=classes',error:undefined});
     assert.equal(await pagesTest.evaluate(()=>history.length),pageTwoDepth+1);
    };
    await checkPush();
    const checkBack=async()=>{
     await pagesTest.goBack({waitUntil:'commit'});
     await pagesTest.locator('#page-search-roadmap.active [data-item-list] button[data-item-id]').first().waitFor();
     assert.equal(new URL(pagesTest.url()).hash,'#items=2');
     assert.equal(await itemSearch.inputValue(),'Rune');
     assert.equal(await versionFilter.inputValue(),'current');
     assert.equal(await notice.count(),0);
     assert.equal(await pagesTest.evaluate(()=>history.state?.cataloguePagesReturn),undefined);
     await checkPush();
    };
    await checkBack();
    await pagesTest.goForward({waitUntil:'commit'});
    await pagesTest.locator('#page-classes.active').waitFor();
    assert.equal(new URL(pagesTest.url()).hash,'#page=classes');
    assert.equal(await notice.count(),0);
    await checkPush();
    await checkBack();
    await pagesTest.evaluate(()=>{window.__utilityForcedHistoryFailure=false;});
    console.log('PASS',engine,width,'pending mobile Pages navigation discards failed draft and Back/Forward/Back preserve committed query in fresh tab');
   }finally{await pagesTest.close();}
  }
  console.log('UTILITY_HISTORY_RECEIPT',JSON.stringify({engine,width,historyErrors,final:await p.evaluate(()=>({count:window.__utilityHistoryCount,errors:window.__utilityHistoryCalls.filter(x=>x.error)})),pageErrors}));
  assert.ok(images.every(([,referer])=>referer===undefined),'art requests must not send referrer');
  console.log('PASS',engine,width,'exact utility catalogue closed-card images, source credit and historical controls');
  await p.close();
 }}finally{await browser.close();}
})().catch(e=>{ console.error(e);process.exit(1); });
