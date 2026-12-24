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
  const itemSearch=p.getByRole('textbox',{name:'Search item catalogue'});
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
   ["base:warmonger-bow:regular","Warmonger Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow08.webp",212,420,["base:zealot-bow:regular"]],
   ["base:zealot-bow:regular","Zealot Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow08.webp",212,420,["base:warmonger-bow:regular"]],
   ["base:makeshift-crossbow:regular","Makeshift Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow01.webp",212,420,[]],
   ["base:cumbrous-crossbow:regular","Cumbrous Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow11.webp",212,420,[]],
   ["base:dedalian-crossbow:regular","Dedalian Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow12.webp",212,420,[]],
   ["base:esoteric-crossbow:regular","Esoteric Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow13.webp",212,420,["base:extravagant-crossbow:regular"]],
   ["base:dark-blade:regular","Dark Blade","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword15.webp",212,316,[]],
   ["base:falchion:regular","Falchion","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword13.webp",212,316,[]],
   ["base:messer:regular","Messer","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword09.webp",212,316,["base:cutlass:regular"]],
   ["base:reaching-quarterstaff:regular","Reaching Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:regular","base:long-quarterstaff:runeforged","base:striking-quarterstaff:regular"]],
   ["base:wrapped-quarterstaff:regular","Wrapped Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp",108,420,["base:anima-quarterstaff:regular","base:graceful-quarterstaff:regular"]],
   ["base:snakewood-greathammer:regular","Snakewood Greathammer","Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace02.webp",212,420,["base:ironwood-greathammer:regular","base:oak-greathammer:regular","base:oak-greathammer:runeforged","base:oak-greathammer:runemastered"]],
   ["base:alpha-talisman:regular","Alpha Talisman","Offhand/Talismans/PrimalTalisman.webp",212,212,["base:primal-talisman:regular"]],
   ["base:primal-talisman:regular","Primal Talisman","Offhand/Talismans/PrimalTalisman.webp",212,212,["base:alpha-talisman:regular"]],
   ["base:ashbark-talisman:regular","Ashbark Talisman","Offhand/Talismans/CinderbarkTalisman.webp",212,212,["base:cinderbark-talisman:regular"]],
   ["base:cinderbark-talisman:regular","Cinderbark Talisman","Offhand/Talismans/CinderbarkTalisman.webp",212,212,["base:ashbark-talisman:regular"]],
   ["base:familial-talisman:regular","Familial Talisman","Offhand/Talismans/FamilialTalisman.webp",212,212,["base:fang-talisman:regular"]],
   ["base:fang-talisman:regular","Fang Talisman","Offhand/Talismans/FamilialTalisman.webp",212,212,["base:familial-talisman:regular"]],
   ["base:frenzied-talisman:regular","Frenzied Talisman","Offhand/Talismans/FrenziedTalisman.webp",212,212,["base:fungal-talisman:regular"]],
   ["base:fungal-talisman:regular","Fungal Talisman","Offhand/Talismans/FrenziedTalisman.webp",212,212,["base:frenzied-talisman:regular"]],
   ["base:jade-talisman:regular","Jade Talisman","Offhand/Talismans/LumberingTalisman.webp",212,212,["base:lumbering-talisman:regular"]],
   ["base:lumbering-talisman:regular","Lumbering Talisman","Offhand/Talismans/LumberingTalisman.webp",212,212,["base:jade-talisman:regular"]],
   ["base:maji-talisman:regular","Maji Talisman","Offhand/Talismans/RabidTalisman.webp",212,212,["base:rabid-talisman:regular"]],
   ["base:rabid-talisman:regular","Rabid Talisman","Offhand/Talismans/RabidTalisman.webp",212,212,["base:maji-talisman:regular"]],
   ["base:nettle-talisman:regular","Nettle Talisman","Offhand/Talismans/NettleTalisman.webp",212,212,["base:spiny-talisman:regular"]],
   ["base:spiny-talisman:regular","Spiny Talisman","Offhand/Talismans/NettleTalisman.webp",212,212,["base:nettle-talisman:regular"]],
   ["base:vicious-talisman:regular","Vicious Talisman","Offhand/Talismans/ViciousTalisman.webp",212,212,["base:wildwood-talisman:regular"]],
   ["base:wildwood-talisman:regular","Wildwood Talisman","Offhand/Talismans/ViciousTalisman.webp",212,212,["base:vicious-talisman:regular"]],
   ["base:cultist-bow:regular","Cultist Bow","Weapons/TwoHandWeapons/Bows/Basetypes/Bow07.webp",212,420,["base:fanatic-bow:regular"]],
   ["base:extravagant-crossbow:regular","Extravagant Crossbow","Weapons/TwoHandWeapons/Crossbows/2HCrossbow13.webp",212,420,["base:esoteric-crossbow:regular"]],
   ["base:cutlass:regular","Cutlass","Weapons/OneHandWeapons/OneHandSwords/Basetypes/1HSword09.webp",212,316,["base:messer:regular"]],
   ["base:long-quarterstaff:regular","Long Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:runeforged","base:reaching-quarterstaff:regular","base:striking-quarterstaff:regular"]],
   ["base:long-quarterstaff:runeforged","Runeforged Long Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:regular","base:reaching-quarterstaff:regular","base:striking-quarterstaff:regular"]],
   ["base:striking-quarterstaff:regular","Striking Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff02.webp",108,420,["base:long-quarterstaff:regular","base:long-quarterstaff:runeforged","base:reaching-quarterstaff:regular"]],
   ["base:anima-quarterstaff:regular","Anima Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp",108,420,["base:graceful-quarterstaff:regular","base:wrapped-quarterstaff:regular"]],
   ["base:graceful-quarterstaff:regular","Graceful Quarterstaff","Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp",108,420,["base:anima-quarterstaff:regular","base:wrapped-quarterstaff:regular"]],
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
  for(const id of ['base:greatbow:regular','base:warbow:regular','base:shrine-sceptre:regular','base:wyrm-quarterstaff:regular','base:wrapped-quarterstaff:runeforged','base:long-quarterstaff:runemastered']){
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
   // Current regular Wrapped artwork must not bleed into an unmapped forged copy.
   const held='base:wrapped-quarterstaff:runeforged';
   await itemSearch.fill('Runeforged Wrapped Quarterstaff');
   const control=p.getByRole('button',{name:'Details for Runeforged Wrapped Quarterstaff',exact:true});
   await control.waitFor();
   assert.equal(await control.getAttribute('data-item-id'),held);
   assert.equal(await control.locator('..').locator('[data-item-card-art]').count(),0);
  }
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
  const currentSocketableArtIds=new Set(currentSocketableArtRows.map(r=>r[0]));
  assert.equal(currentSocketableArtIds.size,26);
  socketableArtRows.push(...currentSocketableArtRows);
  const oldSocketableSeeds=Object.entries(require('../docs/poe2/data/item-catalogue-1.0.0.json').items)
   .filter(([,r])=>r.kind==='socketable'&&['historical_socketable_only','identity_evidence','renamed_to','withdrawn_filter_notice'].some(k=>r[k]));
  assert.equal(oldSocketableSeeds.length,233);
  const socketableArtMap=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
  assert.equal(oldSocketableSeeds.filter(([id])=>currentSocketableArtIds.has(id)).length,26);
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
   assert.deepEqual(socketableArtMap[id],{image,source,width:108,height:108,version,shared_with:[]},id);
   const row=byId.get(id);
   assert.equal(row.kind,'socketable',id);assert.equal(row.variant,'regular',id);
   assert.equal(row.name,name,id);assert.equal(row.historical_identity,undefined,id);
   assert.deepEqual(row.thumbnail,{image,width:108,height:108,badge:''},id);
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   assert.equal(await toggle.getAttribute('data-item-id'),id);
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,socketBefore,id+' loaded details before Expand');
  }
  // These older exact source siblings share asset families, never the current identity.
  const heldSocketables=[
   ['socketable:ancient-rune-of-splinters:regular','Ancient Rune of Splinters'],
   ['socketable:ancient-rune-of-dueling:regular','Ancient Rune of Dueling'],
   ['socketable:ancient-rune-of-the-titan:regular','Ancient Rune of the Titan'],
   ['socketable:jiquani-s-thesis:regular',"Jiquani's Thesis"],
  ];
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
   assert.equal(await figure.locator('figcaption').innerText(),(version==='1.0.1'?'Artwork matched to 1.0.1 item · ':'')+'Artwork: Grinding Gear Games · Exact item on PoE2DB',id);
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
  console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'socketable45',selected:45,completed:45}));
  // Twelve independently linked exact Aldur's Legacies use the same game asset,
  // including the pre-existing Runeseeker. The shared-art badge is reciprocal.
  const legacyRows=[["socketable:legacy-of-aegis-aurora:regular", "Legacy of Aegis Aurora", "https://poe2db.tw/us/Legacy_of_Aegis_Aurora"], ["socketable:legacy-of-bluetongue:regular", "Legacy of Bluetongue", "https://poe2db.tw/us/Legacy_of_Bluetongue"], ["socketable:legacy-of-ervig-s-cane:regular", "Legacy of Ervig's Cane", "https://poe2db.tw/us/Legacy_of_Ervigs_Cane"], ["socketable:legacy-of-gatecrasher:regular", "Legacy of Gatecrasher", "https://poe2db.tw/us/Legacy_of_Gatecrasher"], ["socketable:legacy-of-greentusk:regular", "Legacy of Greentusk", "https://poe2db.tw/us/Legacy_of_Greentusk"], ["socketable:legacy-of-horns-of-brynden:regular", "Legacy of Horns of Brynden", "https://poe2db.tw/us/Legacy_of_Horns_of_Brynden"], ["socketable:legacy-of-redbeak:regular", "Legacy of Redbeak", "https://poe2db.tw/us/Legacy_of_Redbeak"], ["socketable:legacy-of-runeseeker-s-call:regular", "Legacy of Runeseeker's Call", "https://poe2db.tw/us/Legacy_of_Runeseekers_Call"], ["socketable:legacy-of-seske-s-spoon:regular", "Legacy of Seske's Spoon", "https://poe2db.tw/us/Legacy_of_Seskes_Spoon"], ["socketable:legacy-of-shiversting:regular", "Legacy of Shiversting", "https://poe2db.tw/us/Legacy_of_Shiversting"], ["socketable:legacy-of-the-fallen-formation:regular", "Legacy of The Fallen Formation", "https://poe2db.tw/us/Legacy_of_The_Fallen_Formation"], ["socketable:legacy-of-winter-s-bite:regular", "Legacy of Winter's Bite", "https://poe2db.tw/us/Legacy_of_Winters_Bite"]];
  const legacyImage="https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp";
  const legacyIds=legacyRows.map(([id])=>id).sort();
  assert.equal(legacyIds.length,12);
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
  // A historical namesake and the named Unique cannot inherit an Augment icon.
  const historicalLegacy='socketable:legacy-of-adonia-s-ego:regular';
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
   assert.deepEqual(await resultToggle.evaluate(el=>[el.hidden,el.inert]),[false,false]);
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
    const itemSearch=pagesTest.getByRole('textbox',{name:'Search item catalogue',exact:true});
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
