'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
// Required Chromium still executes all three widths; cross-browser commands
// each own one explicit width, keeping every native assertion in a bounded run.
const requested=process.argv.slice(3);
assert.ok(requested.length===0||requested.length===1&&['320','390','1920'].includes(requested[0]),'expected one optional exact viewport: 320, 390 or 1920');
const widths=requested.length?[Number(requested[0])]:[320,390,1920];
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
 try{for(const width of widths){
  const images=[],details=[],pageErrors=[];let blocked=null;
  const historyErrors=()=>pageErrors.filter(e=>/Attempt to (?:use history[.](?:pushState|replaceState)[(][)] more than|store more data than allowed using history)/i.test(e.message));
  const assertNoHistoryError=()=>assert.deepEqual(historyErrors(),[],'native History quota error in main-card fixture');
  const freshPage=async()=>{
   const page=await browser.newPage({viewport:{width,height:790},hasTouch:width<600,reducedMotion:'reduce'});
   page.setDefaultTimeout(15000);
   page.on('pageerror',e=>pageErrors.push({url:page.url(),message:e.message}));
   await page.route('**/*',async route=>{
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
   return page;
  };
  let p=await freshPage();
  // A mounted lazy <img> may be visible before the engine selects its
  // resource (WebKit can reject an immediate decode as the source changes).
  // Require the exact loaded image on the current row, then real decoding.
  const loadedArt=async(selector,url,reservedSlot=null)=>{
   const loc=p.locator(selector),{width:w,height:h}=allowed.get(url);
   const expected={selector,url,w,h};
   if(reservedSlot){
    // Card artwork is mounted only after its reserved slot intersects the viewport.
    // Share the original image-visible wait budget with this native scroll setup.
    const deadline=Date.now()+15000;
    const remaining=()=>{const ms=deadline-Date.now();assert.ok(ms>0,'Main-card image visibility deadline exhausted: '+selector);return ms;};
    const slot=p.locator(reservedSlot);
    await slot.waitFor({state:'visible',timeout:remaining()});
    await slot.scrollIntoViewIfNeeded({timeout:remaining()});
    await loc.waitFor({timeout:remaining()});
    await loc.scrollIntoViewIfNeeded({timeout:remaining()});
   }else {await loc.waitFor();await loc.scrollIntoViewIfNeeded();}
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
  await p.goto(base);await p.locator('#page-overview.active').waitFor();
  assert.equal(images.length,0,'Home must not request card artwork');
  await p.goto(base+'#page=p100');const q=p.locator('#search-p100');
  await p.locator('#page-p100.active #ver-p100').waitFor();
  assert.equal(await p.locator('#ver-p100').inputValue(),'ALL','ordinary History includes both newer partial and older complete release notes');
  await q.fill('Perforate');
  const skill=p.locator('#page-p100.active [data-eid="p100-sk-new-perforate"]');
  const toggle=skill.getByRole('button',{name:'Details for Perforate',exact:true});
  await skill.scrollIntoViewIfNeeded();
  const thumb=skill.locator('.entry-main [data-entry-card-art] img');
  const skillURL=ledgerArt['p100-sk-new-perforate'][0];
  await loadedArt('#page-p100.active [data-eid="p100-sk-new-perforate"] .entry-main [data-entry-card-art] img',skillURL);
  assert.equal(await thumb.getAttribute('src'),ledgerArt['p100-sk-new-perforate'][0]);
  assert.equal(await thumb.getAttribute('alt'),'');
  assert.equal(await thumb.getAttribute('loading'),'lazy');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.equal(await skill.locator('[data-entry-art] img').count(),0);
  assert.ok(await thumb.evaluate(e=>e.getBoundingClientRect().width>0&&e.closest('.entry-main').contains(e)));
  await toggle.scrollIntoViewIfNeeded();
  assert.ok(await toggle.evaluate(el=>el===document.elementFromPoint(el.getBoundingClientRect().x+el.getBoundingClientRect().width/2,el.getBoundingClientRect().y+el.getBoundingClientRect().height/2)||el.contains(document.elementFromPoint(el.getBoundingClientRect().x+el.getBoundingClientRect().width/2,el.getBoundingClientRect().y+el.getBoundingClientRect().height/2))));
  await toggle.press('Enter');
  const large=skill.locator('[data-entry-art] img');
  await loadedArt('#page-p100.active [data-eid="p100-sk-new-perforate"] [data-entry-art] img',skillURL);
  assert.equal(await large.getAttribute('src'),await thumb.getAttribute('src'));
  assert.match(await skill.locator('[data-entry-art] figcaption').innerText(),/Artwork: Grinding Gear Games/);
  await p.goto(base+'#page=search-roadmap');
  await p.locator('#search-global').fill('Perforate');
  const global=p.locator('#page-search-roadmap.active [data-eid="p100-sk-new-perforate"]');
  await global.scrollIntoViewIfNeeded();
  const globalThumb=global.locator('.entry-main [data-entry-card-art] img');
  await loadedArt('#page-search-roadmap.active [data-eid="p100-sk-new-perforate"] .entry-main [data-entry-card-art] img',skillURL);
  assert.equal(await globalThumb.getAttribute('src'),ledgerArt['p100-sk-new-perforate'][0]);
  assert.equal(await global.getByRole('button',{name:'Details for Perforate',exact:true}).getAttribute('aria-expanded'),'false');
  // Verified exact named skill and support cards display art before Details.
  for(const [id,name] of [
   ['p100-sk-glacial-lance','Glacial Lance'],['p100-sk-rake','Rake'],
   ['p100-sk-falling-thunder','Falling Thunder'],['p100-sup-new-inner-rage','Inner Rage'],
   ['p100-sup-new-elemental-penetration','Elemental Penetration'],
  ]){
   await p.locator('#search-global').fill(name);
   const row='#page-search-roadmap.active [data-eid="'+id+'"]';
   const reservedSlot=row+' .entry-main [data-entry-card-art="'+id+'"]';
   await loadedArt(reservedSlot+' img',ledgerArt[id][0],reservedSlot);
   assert.equal(await p.locator(row).getByRole('button',{name:'Details for '+name,exact:true}).getAttribute('aria-expanded'),'false',id);
   assert.equal(await p.locator(row+' .entry-main [data-entry-card-art] img').getAttribute('referrerpolicy'),'no-referrer',id);
  }
  await p.goto(base+'#items');
  let itemSearch=p.getByRole('combobox',{name:'Search item catalogue'});
  // Test exact current named equip hints in the closed card at 200% and on a short phone,
  // without fetching any detail shard or borrowing base requirements.
  const hints=[
   ["The Rat Cage","Level 33 · 40 Dex","Requires level 33, 40 Dexterity"],
   ["Shyaba","Level 28 · 37 Str · 50 Dex","Requires level 28, 37 Strength, 50 Dexterity"],
   ["Quecholli","Level 38 · 68 Str","Requires level 38, 68 Strength"] ];
  if(width===320)await p.setViewportSize({width,height:568});
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  for(const [name,visible,spoken] of hints){
   await itemSearch.fill(name);
   const detailsButton=p.getByRole('button',{name:'Details for '+name,exact:true});
   await detailsButton.waitFor();
   const hint=detailsButton.locator('..').locator('[data-item-equip-hint]');
   await hint.waitFor();await hint.scrollIntoViewIfNeeded();
   assert.equal(await hint.locator('span[aria-hidden="true"]').innerText(),visible,name);
   assert.equal(await hint.locator('.item-equip-hint-sr').textContent(),spoken,name);
   assert.equal(await detailsButton.getAttribute('aria-expanded'),'false',name);
   assert.ok(await hint.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+' clipped equip hint');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' horizontal overflow');
   await detailsButton.scrollIntoViewIfNeeded();
   assert.ok(await detailsButton.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),name+' Details hidden behind a rail');
  }
  for(const name of ["Scout's Vest","Temple Maul","Deathrattle","Facebreaker","Mageblood","Silks of Veneration"]){
   await itemSearch.fill(name);
   const detailsButton=p.getByRole('button',{name:'Details for '+name,exact:true});await detailsButton.waitFor();
   assert.equal(await detailsButton.locator('..').locator('[data-item-equip-hint]').count(),0,name);
   assert.equal(await detailsButton.getAttribute('aria-expanded'),'false',name);
  }
  const versionFilter=p.getByRole('combobox',{name:'Version'});
  await versionFilter.selectOption('historic');
  await itemSearch.fill('Forbidden Gaze');
  const historical=p.getByRole('button',{name:'Details for Forbidden Gaze',exact:true});
  await historical.waitFor();assert.equal(await historical.locator('..').locator('[data-item-equip-hint]').count(),0);
  assert.equal(await historical.getAttribute('aria-expanded'),'false');
  await versionFilter.selectOption('current');
  await itemSearch.fill('Runeforged Warpick');
  const forged=p.getByRole('button',{name:'Details for Runeforged Warpick',exact:true});
  await forged.waitFor();assert.equal(await forged.locator('..').locator('[data-item-equip-hint]').count(),0);
  assert.equal(await forged.getAttribute('aria-expanded'),'false');
  assert.equal(details.length,0,'equip hints and exact negatives do not fetch detail shards');
  await p.evaluate(()=>document.documentElement.style.fontSize='');
  if(width===320)await p.setViewportSize({width,height:790});
  // Promoted exact current rows can reuse approved ledger icons without showing
  // a thumbnail on their archived names or ordinary underlying bases.
  for(const [id,name,eid,label] of [
   ['unique:blackflame:regular','Blackflame','p100-gear-unique-blackflame','GGG art'],
   ['unique:reverie:regular','Reverie','p100-gear-unique-reverie','PoE2DB art'],
  ]){
   assert.deepEqual(byId.get(id).thumbnail,{entry_id:eid},name);
   await itemSearch.fill(name);
   const detailButton=p.getByRole('button',{name:'Details for '+name,exact:true});
   await detailButton.waitFor();
   const slotSelector='#page-search-roadmap.active [data-item-card-art="'+id+'"]';
   await loadedArt(slotSelector+' img',ledgerArt[eid][0]);
   const slot=p.locator(slotSelector);
   assert.equal(await detailButton.getAttribute('aria-expanded'),'false',name);
   assert.equal(await slot.locator('img').getAttribute('referrerpolicy'),'no-referrer',name);
   assert.equal(await slot.locator('.card-art-badge').innerText(),label,name);
  }
  for(const [id,name] of [
   ['base:ancient-mail:regular','Ancient Mail'],
   ['base:ornate-ringmail:regular','Ornate Ringmail'],
   ['base:ascetic-garb:regular','Ascetic Garb'],
  ]){
   await itemSearch.fill(name);
   const detailButton=p.getByRole('button',{name:'Details for '+name,exact:true});
   await detailButton.waitFor();
   assert.equal(await detailButton.locator('..').locator('[data-item-card-art]').count(),0,id);
   assert.equal(byId.get(id).thumbnail,undefined,id);
  }
  await versionFilter.selectOption('historic');
  await itemSearch.fill('Husk of Dreams');
  const formerHusk=p.getByRole('button',{name:'Details for Husk of Dreams',exact:true});
  await formerHusk.waitFor();
  assert.equal(await formerHusk.locator('..').locator('[data-item-card-art]').count(),0);
  assert.equal(byId.get('unique:husk-of-dreams:regular').thumbnail,undefined);
  await versionFilter.selectOption('current');
  assert.equal(details.length,0,'exact named closed-card artwork needs no detail shard');
  // Exact #items card icons remain available before Details (no shard request).
  for(const [id,name] of [
   ['unique:seven-league-step:regular','Seven-League Step'],
   ['unique:the-honoured-dead:regular','The Honoured Dead'],
   ['unique:stalwart-ode:regular','Stalwart Ode'],
   ['unique:hinekora-s-will:regular',"Hinekora's Will"],
  ]){
   const exactArt=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:exactArt.image,width:exactArt.width,height:exactArt.height,badge:''});
   await itemSearch.fill(name);
   const detailButton=p.getByRole('button',{name:'Details for '+name,exact:true});
   await detailButton.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,exactArt.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',name);
   assert.equal(await detailButton.getAttribute('aria-expanded'),'false',name);
  }
  for(const [id,name,alias,baseId,legacyId] of [
   ['unique:blue-tongue:regular','Blue Tongue','Bluetongue','base:shortsword:regular','socketable:legacy-of-bluetongue:regular'],
   ['unique:ervig-s-ruin:regular',"Ervig's Ruin","Ervig's Cane",'base:druidic-staff:regular','socketable:legacy-of-ervig-s-cane:regular'],
  ]){
   const art=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
   for(const query of [name,alias]){
    await itemSearch.fill(query);
    const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
    await toggle.waitFor();
    assert.equal(await toggle.count(),1,id);
    const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
    await loadedArt(selector,art.image);
    assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
    assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   }
   assert.notEqual(byId.get(baseId).thumbnail.image,art.image,baseId);
   const legacy=byId.get(legacyId),legacyArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[legacyId];
   const legacyImage='https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp';
   assert.equal(legacy.historical_identity,undefined,legacyId);
   assert.deepEqual(legacy.thumbnail,{image:legacyImage,width:108,height:108,badge:'Shared art'},legacyId);
   assert.equal(legacyArt.image,legacyImage,legacyId);
   assert.notEqual(legacy.thumbnail.image,art.image,legacyId+' must not borrow named Unique artwork');
   const before=details.length;
   await itemSearch.fill(legacy.name);
   const legacyToggle=p.getByRole('button',{name:'Details for '+legacy.name,exact:true});
   await legacyToggle.waitFor();assert.equal(await legacyToggle.getAttribute('data-item-id'),legacyId);
   const legacySelector='#page-search-roadmap.active [data-item-card-art="'+legacyId+'"] img';
   await loadedArt(legacySelector,legacyImage);
   assert.equal(await p.locator(legacySelector).getAttribute('referrerpolicy'),'no-referrer',legacyId);
   assert.equal(await legacyToggle.getAttribute('aria-expanded'),'false',legacyId);
   assert.equal(details.length,before,legacyId+' detail fetched while closed');
  }
  for(const [id,name,oldId] of [
   ['unique:eshtera-s-path:regular',"Eshtera's Path",'unique:sekhema-s-resolve-cold:regular'],
   ['unique:safrin-s-resolve:regular',"Safrin's Resolve",'unique:sekhema-s-resolve-fire:regular'],
   ['unique:zaida-s-longevity:regular',"Zaida's Longevity",'unique:sekhema-s-resolve-lightning:regular'],
  ]){
   const art=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
   assert.equal(byId.get(id).historical_identity,undefined,id);
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:108,height:108,badge:''},id);
   assert.equal(byId.get(oldId).historical_identity,true,oldId);
   assert.equal(byId.get(oldId).thumbnail,undefined,oldId);
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  for(const [id,name] of [
   ['unique:ancestral-commander:regular','Ancestral Commander'],
   ['unique:conqueror-s-demand:regular',"Conqueror's Demand"],
   ['unique:grasp-of-undeath:regular','Grasp of Undeath'],
   ['unique:seske-s-spoon:regular',"Seske's Spoon"],
   ['unique:kalandra-s-touch:regular',"Kalandra's Touch"],
   ['unique:megalomaniac:regular','Megalomaniac'],
   ['unique:penance:regular','Penance'],
   ['unique:gatecrasher:regular','Gatecrasher'],
   ['unique:zalatl-s-ire:regular',"Zalatl's Ire"],
   ['unique:goldshaper:regular','Goldshaper'],
   ['unique:viper-s-pledge:regular',"Viper's Pledge"],
  ]){
   const art=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:''},id);
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  for(const [id,unique] of [
   ['base:piercing-crossbow:regular','unique:ancestral-commander:regular'],
   ['base:conscripted-instrument:regular','unique:penance:regular'],
   ['base:crone-knife:regular','unique:seske-s-spoon:regular'],
  ])assert.notEqual(byId.get(id).thumbnail.image,byId.get(unique).thumbnail.image,id);
  assert.notEqual(byId.get('base:galvanic-wand:regular').thumbnail.image,byId.get('unique:grasp-of-undeath:regular').thumbnail.image,'ordinary Galvanic Wand must not borrow named art');
  const seskeAugment='socketable:legacy-of-seske-s-spoon:regular';
  const seskeAugmentArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[seskeAugment];
  assert.deepEqual(byId.get(seskeAugment).thumbnail,{image:seskeAugmentArt.image,width:108,height:108,badge:'Shared art'});
  assert.notEqual(byId.get(seskeAugment).thumbnail.image,byId.get('unique:seske-s-spoon:regular').thumbnail.image,'Legacy Augment must not borrow named Unique artwork');
  for(const id of ['base:shrine-sceptre:regular','base:wyrm-quarterstaff:regular'])
   assert.equal(byId.get(id).thumbnail,undefined,id);
  // Exact new ordinary body-armour art uses the verified source card, not a Unique or forged variant.
  for(const [id,name] of [
   ["base:altar-robe:regular", "Altar Robe"],
   ["base:anchorite-garb:regular", "Anchorite Garb"],
   ["base:austere-garb:regular", "Austere Garb"],
   ["base:avian-robe:regular", "Avian Robe"],
   ["base:barbarian-plate:regular", "Barbarian Plate"],
   ["base:bearskin-mantle:regular", "Bearskin Mantle"],
   ["base:bone-raiment:regular", "Bone Raiment"],
   ["base:chain-vestments:regular", "Chain Vestments"],
   ["base:chieftain-cuirass:regular", "Chieftain Cuirass"],
   ["base:cleric-vestments:regular", "Cleric Vestments"],
   ["base:cloaked-mail:regular", "Cloaked Mail"],
   ["base:conjurer-mantle:regular", "Conjurer Mantle"],
   ["base:corsair-coat:regular", "Corsair Coat"],
   ["base:corsair-vest:regular", "Corsair Vest"],
   ["base:cursespeaker-s-robe:regular", "Cursespeaker's Robe"],
   ["base:dastard-armour:regular", "Dastard Armour"],
   ["base:death-mail:regular", "Death Mail"],
   ["base:death-mantle:regular", "Death Mantle"],
   ["base:evangelist-garb:regular", "Evangelist Garb"],
  ]){
   const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:212,height:316,badge:art.shared_with.length?'Shared art':''},id);
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  // Exact ordinary-art additions: isolate all current names from historical/forged/named siblings.
  const nextOrdinary=[["base:adorned-coat:regular", "Adorned Coat"], ["base:barbed-spear:regular", "Barbed Spear"], ["base:belted-coat:regular", "Belted Coat"], ["base:broad-spear:regular", "Broad Spear"], ["base:cavalry-bow:regular", "Cavalry Bow"], ["base:composite-bow:regular", "Composite Bow"], ["base:coursing-spear:regular", "Coursing Spear"], ["base:dualstring-bow:regular", "Dualstring Bow"], ["base:elementalist-robe:regular", "Elementalist Robe"], ["base:fierce-greathelm:regular", "Fierce Greathelm"], ["base:gemini-bow:regular", "Gemini Bow"], ["base:gold-circlet:regular", "Gold Circlet"], ["base:grand-spear:regular", "Grand Spear"], ["base:guardian-bow:regular", "Guardian Bow"], ["base:guardian-spear:regular", "Guardian Spear"], ["base:hardwood-spear:regular", "Hardwood Spear"], ["base:hunting-spear:regular", "Hunting Spear"], ["base:ironhead-spear:regular", "Ironhead Spear"], ["base:ironwood-shortbow:regular", "Ironwood Shortbow"], ["base:juggernaut-plate:regular", "Juggernaut Plate"], ["base:knight-armour:regular", "Knight Armour"], ["base:leatherbound-hood:regular", "Leatherbound Hood"], ["base:massive-spear:regular", "Massive Spear"], ["base:orichalcum-spear:regular", "Orichalcum Spear"], ["base:overclad-armour:regular", "Overclad Armour"], ["base:plumed-cap:regular", "Plumed Cap"], ["base:protector-bow:regular", "Protector Bow"], ["base:raider-plate:regular", "Raider Plate"], ["base:reckoner-jacket:regular", "Reckoner Jacket"], ["base:recurve-bow:regular", "Recurve Bow"], ["base:rider-bow:regular", "Rider Bow"], ["base:sacrificial-regalia:regular", "Sacrificial Regalia"], ["base:scholar-s-raiment:regular", "Scholar's Raiment"], ["base:scoundrel-jacket:regular", "Scoundrel Jacket"], ["base:shortbow:regular", "Shortbow"], ["base:shrouded-vest:regular", "Shrouded Vest"], ["base:snakewood-shortbow:regular", "Snakewood Shortbow"], ["base:spiked-spear:regular", "Spiked Spear"], ["base:stalking-spear:regular", "Stalking Spear"], ["base:steelhead-spear:regular", "Steelhead Spear"], ["base:umbral-garb:regular", "Umbral Garb"], ["base:vermeil-circlet:regular", "Vermeil Circlet"], ["base:viper-cap:regular", "Viper Cap"], ["base:warden-bow:regular", "Warden Bow"], ["base:warrior-greathelm:regular", "Warrior Greathelm"]];
  for(const [id,name] of nextOrdinary){
   const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  for(const id of ["unique:caged-mammoth:regular", "unique:echo-of-kalandra:regular", "unique:graveturn-bell:regular", "unique:hand-of-the-lords:regular", "unique:reach-of-night:regular", "unique:requiem:regular", "unique:silver-wolves-heirloom:regular", "unique:the-river:regular"])
   assert.equal(byId.get(id).thumbnail,undefined,id+' remains unmapped');
  const moreOrdinary=[["base:acrid-wand:regular","Acrid Wand"],["base:ancient-buckler:regular","Ancient Buckler"],["base:antler-focus:regular","Antler Focus"],["base:aromatic-sceptre:regular","Aromatic Sceptre"],["base:ashen-staff:regular","Ashen Staff"],["base:attuned-wand:regular","Attuned Wand"],["base:bone-wand:regular","Bone Wand"],["base:changeling-talisman:regular","Changeling Talisman"],["base:chiming-staff:regular","Chiming Staff"],["base:coiled-buckler:regular","Coiled Buckler"],["base:critical-wand:regular","Critical Wand"],["base:crumbling-maul:regular","Crumbling Maul"],["base:crystal-focus:regular","Crystal Focus"],["base:cultist-greathammer:regular","Cultist Greathammer"],["base:dark-staff:regular","Dark Staff"],["base:desert-buckler:regular","Desert Buckler"],["base:devotional-sceptre:regular","Devotional Sceptre"],["base:devouring-sceptre:regular","Devouring Sceptre"],["base:druidic-focus:regular","Druidic Focus"],["base:edged-buckler:regular","Edged Buckler"],["base:engraved-focus:regular","Engraved Focus"],["base:fanatic-greathammer:regular","Fanatic Greathammer"],["base:galvanic-wand:regular","Galvanic Wand"],["base:gelid-staff:regular","Gelid Staff"],["base:grasping-ring:regular","Grasping Ring"],["base:gutspike-buckler:regular","Gutspike Buckler"],["base:hallowed-sceptre:regular","Hallowed Sceptre"],["base:icicle-staff:regular","Icicle Staff"],["base:iron-buckler:regular","Iron Buckler"],["base:jingling-focus:regular","Jingling Focus"],["base:laminate-buckler:regular","Laminate Buckler"],["base:leaden-greathammer:regular","Leaden Greathammer"],["base:leather-buckler:regular","Leather Buckler"],["base:leyline-focus:regular","Leyline Focus"],["base:lupine-sceptre:regular","Lupine Sceptre"],["base:massive-greathammer:regular","Massive Greathammer"],["base:oak-buckler:regular","Oak Buckler"],["base:ochre-sceptre:regular","Ochre Sceptre"],["base:offering-wand:regular","Offering Wand"],["base:omen-sceptre:regular","Omen Sceptre"],["base:painted-buckler:regular","Painted Buckler"],["base:pearl-buckler:regular","Pearl Buckler"],["base:plated-buckler:regular","Plated Buckler"],["base:plumed-focus:regular","Plumed Focus"],["base:pointed-maul:regular","Pointed Maul"],["base:primordial-wand:regular","Primordial Wand"],["base:pyrophyte-staff:regular","Pyrophyte Staff"],["base:rattling-sceptre:regular","Rattling Sceptre"],["base:ravenous-staff:regular","Ravenous Staff"],["base:reaping-staff:regular","Reaping Staff"],["base:ridged-buckler:regular","Ridged Buckler"],["base:ringed-buckler:regular","Ringed Buckler"],["base:roaring-staff:regular","Roaring Staff"],["base:ruination-maul:regular","Ruination Maul"],["base:runed-focus:regular","Runed Focus"],["base:sacred-focus:regular","Sacred Focus"],["base:sacred-maul:regular","Sacred Maul"],["base:siphoning-wand:regular","Siphoning Wand"],["base:spiked-buckler:regular","Spiked Buckler"],["base:staghorn-focus:regular","Staghorn Focus"],["base:stoic-sceptre:regular","Stoic Sceptre"],["base:tasalian-focus:regular","Tasalian Focus"],["base:tawhoan-greatclub:regular","Tawhoan Greatclub"],["base:temple-maul:regular","Temple Maul"],["base:tonal-focus:regular","Tonal Focus"],["base:torture-wand:regular","Torture Wand"],["base:totemic-greatclub:regular","Totemic Greatclub"],["base:volatile-wand:regular","Volatile Wand"],["base:voltaic-staff:regular","Voltaic Staff"],["base:voodoo-focus:regular","Voodoo Focus"],["base:whorl-focus:regular","Whorl Focus"],["base:withered-wand:regular","Withered Wand"],["base:wooden-buckler:regular","Wooden Buckler"],["base:woven-focus:regular","Woven Focus"],["base:wrath-sceptre:regular","Wrath Sceptre"],["base:wreath-focus:regular","Wreath Focus"],["base:zealot-greathammer:regular","Zealot Greathammer"]];
  const sampleOrdinary=new Set(["base:galvanic-wand:regular","base:omen-sceptre:regular","base:ashen-staff:regular","base:temple-maul:regular","base:crystal-focus:regular","base:ancient-buckler:regular","base:changeling-talisman:regular","base:grasping-ring:regular"]);
  for(const [id,name] of moreOrdinary){
   const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   if(width!==390&&!sampleOrdinary.has(id))continue;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  const additionalBody=[["base:ancestral-mail:regular","Ancestral Mail"],["base:explorer-armour:regular","Explorer Armour"],["base:falconer-s-jacket:regular","Falconer's Jacket"],["base:feathered-raiment:regular","Feathered Raiment"],["base:feathered-robe:regular","Feathered Robe"],["base:flowing-raiment:regular","Flowing Raiment"],["base:full-plate:regular","Full Plate"],["base:fur-plate:regular","Fur Plate"],["base:grasping-mail:regular","Grasping Mail"],["base:hexer-s-robe:regular","Hexer's Robe"],["base:hunting-coat:regular","Hunting Coat"],["base:iron-cuirass:regular","Iron Cuirass"],["base:ironclad-vestments:regular","Ironclad Vestments"],["base:keth-raiment:regular","Keth Raiment"],["base:luxurious-robe:regular","Luxurious Robe"],["base:mail-vestments:regular","Mail Vestments"],["base:maji-platemail:regular","Maji Platemail"],["base:marabout-garb:regular","Marabout Garb"],["base:maraketh-cuirass:regular","Maraketh Cuirass"],["base:mystic-raiment:regular","Mystic Raiment"],["base:oiled-jacket:regular","Oiled Jacket"],["base:ornate-plate:regular","Ornate Plate"],["base:patchwork-vest:regular","Patchwork Vest"],["base:pathfinder-coat:regular","Pathfinder Coat"],["base:pelt-mantle:regular","Pelt Mantle"],["base:pilgrim-vestments:regular","Pilgrim Vestments"],["base:primal-markings:regular","Primal Markings"],["base:quilted-vest:regular","Quilted Vest"],["base:rambler-jacket:regular","Rambler Jacket"],["base:rhoahide-coat:regular","Rhoahide Coat"],["base:riding-coat:regular","Riding Coat"],["base:rogue-armour:regular","Rogue Armour"],["base:rugged-cuirass:regular","Rugged Cuirass"],["base:sacramental-robe:regular","Sacramental Robe"],["base:sacrificial-mantle:regular","Sacrificial Mantle"],["base:sandsworn-cuirass:regular","Sandsworn Cuirass"],["base:scale-mail:regular","Scale Mail"],["base:scalper-s-jacket:regular","Scalper's Jacket"],["base:scoundrel-armour:regular","Scoundrel Armour"],["base:scout-s-vest:regular","Scout's Vest"],["base:seastorm-mantle:regular","Seastorm Mantle"],["base:serpentscale-coat:regular","Serpentscale Coat"],["base:shaman-mantle:regular","Shaman Mantle"],["base:silk-robe:regular","Silk Robe"],["base:sleek-jacket:regular","Sleek Jacket"],["base:slipstrike-vest:regular","Slipstrike Vest"],["base:smuggler-coat:regular","Smuggler Coat"],["base:soldier-cuirass:regular","Soldier Cuirass"],["base:steel-plate:regular","Steel Plate"],["base:studded-vest:regular","Studded Vest"],["base:swiftstalker-coat:regular","Swiftstalker Coat"],["base:templar-vestments:regular","Templar Vestments"],["base:thane-mail:regular","Thane Mail"],["base:tideseer-mantle:regular","Tideseer Mantle"],["base:utzaal-cuirass:regular","Utzaal Cuirass"],["base:vaal-cuirass:regular","Vaal Cuirass"],["base:vagabond-armour:regular","Vagabond Armour"],["base:vile-robe:regular","Vile Robe"],["base:votive-raiment:regular","Votive Raiment"],["base:wanderer-armour:regular","Wanderer Armour"],["base:warlord-cuirass:regular","Warlord Cuirass"],["base:waxed-jacket:regular","Waxed Jacket"],["base:wayfarer-jacket:regular","Wayfarer Jacket"],["base:wolfskin-mantle:regular","Wolfskin Mantle"],["base:wyrmscale-coat:regular","Wyrmscale Coat"]];
  const bodySamples=new Set(["base:shaman-mantle:regular","base:grasping-mail:regular","base:ancestral-mail:regular","base:maji-platemail:regular"]);
  assert.equal(additionalBody.length,65);
  const additionalBodyStart=performance.now();let additionalBodyCompleted=0;
  try{
  for(const [id,name] of additionalBody){
   const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   if(width!==390&&!bodySamples.has(id))continue;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   additionalBodyCompleted++;
  }
  }finally{
   console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'body65',selected:width===390?additionalBody.length:bodySamples.size,completed:additionalBodyCompleted,elapsedMs:Math.round(performance.now()-additionalBodyStart)}));
  }
  assert.equal(additionalBodyCompleted,width===390?additionalBody.length:bodySamples.size);

  assert.notEqual(byId.get('base:shaman-mantle:regular').thumbnail.image,ledgerArt['p100-gear-unique-reverie'][0],'ordinary Shaman Mantle uses its own verified art');
  const additionalBoots=[["base:bladed-shoes:regular","Bladed Shoes"],["base:bound-boots:regular","Bound Boots"],["base:bound-leggings:regular","Bound Leggings"],["base:braced-sabatons:regular","Braced Sabatons"],["base:bronze-greaves:regular","Bronze Greaves"],["base:bulwark-greaves:regular","Bulwark Greaves"],["base:cavalry-boots:regular","Cavalry Boots"],["base:charmed-shoes:regular","Charmed Shoes"],["base:cinched-boots:regular","Cinched Boots"],["base:covered-sabatons:regular","Covered Sabatons"],["base:cryptic-leggings:regular","Cryptic Leggings"],["base:daggerfoot-shoes:regular","Daggerfoot Shoes"],["base:dragonscale-boots:regular","Dragonscale Boots"],["base:drakeskin-boots:regular","Drakeskin Boots"],["base:embossed-boots:regular","Embossed Boots"],["base:embroidered-boots:regular","Embroidered Boots"],["base:faithful-leggings:regular","Faithful Leggings"],["base:flared-boots:regular","Flared Boots"],["base:fortress-sabatons:regular","Fortress Sabatons"],["base:frayed-shoes:regular","Frayed Shoes"],["base:gilt-leggings:regular","Gilt Leggings"],["base:goldwork-sabatons:regular","Goldwork Sabatons"],["base:grand-cuisses:regular","Grand Cuisses"],["base:hunting-shoes:regular","Hunting Shoes"],["base:iron-greaves:regular","Iron Greaves"],["base:laced-boots:regular","Laced Boots"],["base:lionheart-greaves:regular","Lionheart Greaves"],["base:lizardscale-boots:regular","Lizardscale Boots"],["base:mail-sabatons:regular","Mail Sabatons"],["base:noble-sabatons:regular","Noble Sabatons"],["base:ornate-greaves:regular","Ornate Greaves"],["base:padded-leggings:regular","Padded Leggings"],["base:pelt-leggings:regular","Pelt Leggings"],["base:pious-leggings:regular","Pious Leggings"],["base:plated-greaves:regular","Plated Greaves"],["base:quickslip-shoes:regular","Quickslip Shoes"],["base:reefsteel-greaves:regular","Reefsteel Greaves"],["base:secured-leggings:regular","Secured Leggings"],["base:silverbuckled-shoes:regular","Silverbuckled Shoes"],["base:sleek-boots:regular","Sleek Boots"],["base:soldiering-sabatons:regular","Soldiering Sabatons"],["base:stacked-sabatons:regular","Stacked Sabatons"],["base:steelpoint-shoes:regular","Steelpoint Shoes"],["base:stone-greaves:regular","Stone Greaves"],["base:tasalian-greaves:regular","Tasalian Greaves"],["base:threaded-shoes:regular","Threaded Shoes"],["base:trimmed-greaves:regular","Trimmed Greaves"],["base:vaal-greaves:regular","Vaal Greaves"],["base:velour-shoes:regular","Velour Shoes"],["base:veteran-sabatons:regular","Veteran Sabatons"],["base:wanderer-shoes:regular","Wanderer Shoes"],["base:warlock-leggings:regular","Warlock Leggings"],["base:wayfarer-shoes:regular","Wayfarer Shoes"],["base:weaver-leggings:regular","Weaver Leggings"]];
  const bootSamples=new Set(["base:threaded-shoes:regular","base:embroidered-boots:regular","base:bladed-shoes:regular","base:grand-cuisses:regular"]);
  assert.equal(additionalBoots.length,54);
  const additionalBootsStart=performance.now();let additionalBootsCompleted=0;
  try{
  for(const [id,name] of additionalBoots){
   const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   if(width!==390&&!bootSamples.has(id))continue;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   additionalBootsCompleted++;
  }
  }finally{
   console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'boots54',selected:width===390?additionalBoots.length:bootSamples.size,completed:additionalBootsCompleted,elapsedMs:Math.round(performance.now()-additionalBootsStart)}));
  }
  assert.equal(additionalBootsCompleted,width===390?additionalBoots.length:bootSamples.size);

  const moreGlovesHelmets=[["base:ancestral-tiara:regular","Ancestral Tiara"],["base:avian-tiara:regular","Avian Tiara"],["base:bandit-mask:regular","Bandit Mask"],["base:beaded-circlet:regular","Beaded Circlet"],["base:bolstered-mitts:regular","Bolstered Mitts"],["base:bound-bracers:regular","Bound Bracers"],["base:brigand-mask:regular","Brigand Mask"],["base:brimmed-helm:regular","Brimmed Helm"],["base:buckled-wraps:regular","Buckled Wraps"],["base:cambric-wraps:regular","Cambric Wraps"],["base:chain-tiara:regular","Chain Tiara"],["base:champion-helm:regular","Champion Helm"],["base:closed-helm:regular","Closed Helm"],["base:commander-greathelm:regular","Commander Greathelm"],["base:corroded-greathelm:regular","Corroded Greathelm"],["base:corsair-cap:regular","Corsair Cap"],["base:cowled-helm:regular","Cowled Helm"],["base:cryptic-crown:regular","Cryptic Crown"],["base:cryptic-helm:regular","Cryptic Helm"],["base:cultist-crown:regular","Cultist Crown"],["base:desert-cap:regular","Desert Cap"],["base:desert-circlet:regular","Desert Circlet"],["base:detailed-mitts:regular","Detailed Mitts"],["base:divine-crown:regular","Divine Crown"],["base:domed-helm:regular","Domed Helm"],["base:druidic-crown:regular","Druidic Crown"],["base:elegant-mitts:regular","Elegant Mitts"],["base:elegant-wraps:regular","Elegant Wraps"],["base:elite-greathelm:regular","Elite Greathelm"],["base:embellished-gloves:regular","Embellished Gloves"],["base:engraved-helm:regular","Engraved Helm"],["base:face-mask:regular","Face Mask"],["base:faridun-mask:regular","Faridun Mask"],["base:feathered-tiara:regular","Feathered Tiara"],["base:felt-cap:regular","Felt Cap"],["base:fine-bracers:regular","Fine Bracers"],["base:firm-bracers:regular","Firm Bracers"],["base:forest-crown:regular","Forest Crown"],["base:freebooter-cap:regular","Freebooter Cap"],["base:gladiatorial-helm:regular","Gladiatorial Helm"],["base:gleaming-cuffs:regular","Gleaming Cuffs"],["base:goldcast-cuffs:regular","Goldcast Cuffs"],["base:grand-bracers:regular","Grand Bracers"],["base:grand-manchettes:regular","Grand Manchettes"],["base:grand-visage:regular","Grand Visage"],["base:grim-gloves:regular","Grim Gloves"],["base:grinning-mask:regular","Grinning Mask"],["base:guarded-helm:regular","Guarded Helm"],["base:heavy-crown:regular","Heavy Crown"],["base:heirloom-cuffs:regular","Heirloom Cuffs"],["base:hewn-mask:regular","Hewn Mask"],["base:homeguard-greathelm:regular","Homeguard Greathelm"],["base:hooded-mask:regular","Hooded Mask"],["base:horned-crown:regular","Horned Crown"],["base:hunter-hood:regular","Hunter Hood"],["base:hunting-bracers:regular","Hunting Bracers"],["base:imperial-greathelm:regular","Imperial Greathelm"],["base:intricate-gloves:regular","Intricate Gloves"],["base:iron-crown:regular","Iron Crown"],["base:jade-tiara:regular","Jade Tiara"],["base:jewelled-gloves:regular","Jewelled Gloves"],["base:kamasan-tiara:regular","Kamasan Tiara"],["base:knightly-mitts:regular","Knightly Mitts"],["base:lace-hood:regular","Lace Hood"],["base:linen-wraps:regular","Linen Wraps"],["base:mailed-crown:regular","Mailed Crown"],["base:martyr-crown:regular","Martyr Crown"],["base:masked-greathelm:regular","Masked Greathelm"],["base:massive-mitts:regular","Massive Mitts"],["base:mercenary-greathelm:regular","Mercenary Greathelm"],["base:moulded-mitts:regular","Moulded Mitts"],["base:narrow-hood:regular","Narrow Hood"],["base:oak-mask:regular","Oak Mask"],["base:ominous-gloves:regular","Ominous Gloves"],["base:opulent-gloves:regular","Opulent Gloves"],["base:ornate-mitts:regular","Ornate Mitts"],["base:paragon-greathelm:regular","Paragon Greathelm"],["base:plated-mitts:regular","Plated Mitts"],["base:polished-bracers:regular","Polished Bracers"],["base:riveted-mitts:regular","Riveted Mitts"],["base:rusted-greathelm:regular","Rusted Greathelm"],["base:saintly-crown:regular","Saintly Crown"],["base:sectioned-bracers:regular","Sectioned Bracers"],["base:secured-wraps:regular","Secured Wraps"],["base:shielded-helm:regular","Shielded Helm"],["base:skulking-mask:regular","Skulking Mask"],["base:skycrown-tiara:regular","Skycrown Tiara"],["base:soaring-mask:regular","Soaring Mask"],["base:soldier-greathelm:regular","Soldier Greathelm"],["base:soldier-helm:regular","Soldier Helm"],["base:solid-mask:regular","Solid Mask"],["base:sombre-gloves:regular","Sombre Gloves"],["base:sorcerous-tiara:regular","Sorcerous Tiara"],["base:spined-bracers:regular","Spined Bracers"],["base:spiral-wraps:regular","Spiral Wraps"],["base:spired-greathelm:regular","Spired Greathelm"],["base:spiritbone-crown:regular","Spiritbone Crown"],["base:stalking-bracers:regular","Stalking Bracers"],["base:stitched-gloves:regular","Stitched Gloves"],["base:swathed-cap:regular","Swathed Cap"],["base:swift-bracers:regular","Swift Bracers"],["base:tempered-mitts:regular","Tempered Mitts"],["base:trapper-hood:regular","Trapper Hood"],["base:tribal-mask:regular","Tribal Mask"],["base:vaal-gloves:regular","Vaal Gloves"],["base:vaal-mitts:regular","Vaal Mitts"],["base:vaal-wraps:regular","Vaal Wraps"],["base:veiled-mask:regular","Veiled Mask"],["base:visored-helm:regular","Visored Helm"],["base:warded-helm:regular","Warded Helm"],["base:warmonger-greathelm:regular","Warmonger Greathelm"],["base:wicker-tiara:regular","Wicker Tiara"],["base:wool-cap:regular","Wool Cap"],["base:woven-cap:regular","Woven Cap"],["base:wrapped-greathelm:regular","Wrapped Greathelm"],["base:zealot-crown:regular","Zealot Crown"]];
  const glovesHelmetSamples=new Set(["base:buckled-wraps:regular","base:heirloom-cuffs:regular","base:grand-manchettes:regular","base:spined-bracers:regular","base:jade-tiara:regular","base:ancestral-tiara:regular","base:skulking-mask:regular","base:hooded-mask:regular"]);
  assert.equal(moreGlovesHelmets.length,116);
  const moreGlovesHelmetsStart=performance.now();let moreGlovesHelmetsCompleted=0;
  try{
  for(const [id,name] of moreGlovesHelmets){
   const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:art.shared_with.length?'Shared art':''},id);
   if(width!==390&&!glovesHelmetSamples.has(id))continue;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   moreGlovesHelmetsCompleted++;
  }
  }finally{
   console.log('Main-card cohort',JSON.stringify({engine,width,cohort:'gloves41-helmets75',selected:width===390?moreGlovesHelmets.length:glovesHelmetSamples.size,completed:moreGlovesHelmetsCompleted,elapsedMs:Math.round(performance.now()-moreGlovesHelmetsStart)}));
  }
  assert.equal(moreGlovesHelmetsCompleted,width===390?moreGlovesHelmets.length:glovesHelmetSamples.size);

  if(width===390)assert.equal(additionalBodyCompleted+additionalBootsCompleted+moreGlovesHelmetsCompleted,235,'all 235 newly mapped armour cards decode and retain closed Details');
  // Exact current named Tablet/Relic/Gloves artwork; no variant inherits a thumbnail.
  for(const [id,name] of [["unique:clear-skies:regular","Clear Skies"],["unique:cruel-hegemony:regular","Cruel Hegemony"],["unique:dreamer-s-benediction:regular","Dreamer's Benediction"],["unique:freedom-of-faith:regular","Freedom of Faith"],["unique:mastered-domain:regular","Mastered Domain"],["unique:prism-of-belief:regular","Prism of Belief"],["unique:season-of-the-hunt:regular","Season of the Hunt"],["unique:the-burden-of-leadership:regular","The Burden of Leadership"],["unique:the-changing-seasons:regular","The Changing Seasons"],["unique:the-desperate-alliance:regular","The Desperate Alliance"],["unique:the-grand-project:regular","The Grand Project"],["unique:the-last-flame:regular","The Last Flame"],["unique:the-peacemaker-s-draught:regular","The Peacemaker's Draught"],["unique:unforeseen-consequences:regular","Unforeseen Consequences"],["unique:visions-of-paradise:regular","Visions of Paradise"],["unique:wraeclast-besieged:regular","Wraeclast Besieged"]]){
   const art=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:art.width,height:art.height,badge:''},id);
   await itemSearch.fill(name);
   const toggle=p.locator('[data-item-id="'+id+'"]');
   await toggle.waitFor();
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  for(const id of ['unique:the-master-s-reach:regular','unique:dreamer-s-benediction:runemastered','unique:caged-mammoth:regular','unique:caged-mammoth:runemastered'])assert.equal(byId.get(id).thumbnail,undefined,id+' scoped art hold');
  // Exact independently verified regular named weapon/shield icons.
  for(const [id,name,url,w,h,baseId] of [["unique:goldshaper:regular", "Goldshaper", "https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/Goldshaper.webp", 212, 316, "base:construct-hammer:regular"], ["unique:sable-edge:regular", "Sable Edge", "https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/ReachOfNight.webp", 212, 420, "base:covetous-blade:regular"], ["unique:viper-s-pledge:regular", "Viper's Pledge", "https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/TheRiver.webp", 108, 316, "base:bloodletting-dagger:regular"], ["unique:rise-of-the-phoenix:regular", "Rise of the Phoenix", "https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/RisenPhoenix.webp", 212, 316, "base:omen-crest-shield:regular"]]){
   assert.deepEqual(byId.get(id).thumbnail,{image:url,width:w,height:h,badge:''},id);
   assert.notEqual(byId.get(baseId).thumbnail?.image,url,baseId);
   await itemSearch.fill(name);
   const toggle=p.locator('[data-item-id="'+id+'"]');
   await toggle.waitFor();assert.equal(await toggle.count(),1,id);
   const selector='#page-search-roadmap.active [data-item-card-art="'+id+'"] img';
   await loadedArt(selector,url);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  for(const id of ['unique:viper-s-pledge:runeforged','unique:rise-of-the-phoenix:runemastered'])
   assert.equal(byId.get(id).thumbnail,undefined,id+' no standard art transfer');
  assert.equal(details.length,0,'new named thumbnails must not request item details');
  await itemSearch.fill('The Eternal Spark');
  const button=p.getByRole('button',{name:'Details for The Eternal Spark',exact:true});
  await button.scrollIntoViewIfNeeded();
  const main=button.locator('..'),itemThumb=main.locator('h3 [data-item-card-art] img');
  const record=byId.get('unique:the-eternal-spark:regular');
  await loadedArt('#page-search-roadmap.active [data-item-card-art="unique:the-eternal-spark:regular"] img',record.thumbnail.image);
  assert.equal(await itemThumb.getAttribute('src'),record.thumbnail.image);
  assert.equal(await itemThumb.locator('..').getAttribute('data-art-era'),'0.5.5 art');
  assert.equal(await button.getAttribute('aria-expanded'),'false');
  const heading=main.getByRole('heading',{name:'The Eternal Spark',exact:true});
  assert.equal(await heading.count(),1);
  assert.equal(await heading.getAttribute('aria-describedby'),'card-art-status-unique:the-eternal-spark:regular');
  assert.equal(await main.locator('.card-art-badge').innerText(),'0.5.5 art');
  assert.equal(await main.locator('[data-item-equip-hint] span[aria-hidden="true"]').innerText(),'Level 26 · 38 Int');
  assert.equal(await main.locator('[data-item-equip-hint] .item-equip-hint-sr').textContent(),'Requires level 26, 38 Intelligence');
  const readGeometry=async()=>itemThumb.evaluate(img=>{
   const slot=img.parentElement, label=slot.querySelector('.card-art-badge');
   const photo=img.getBoundingClientRect(), badge=label.getBoundingClientRect(), reserve=slot.getBoundingClientRect();
   return {size:Math.min(photo.width,photo.height),badgeTop:badge.top,photoBottom:photo.bottom,
    labelBottom:badge.bottom,reserveBottom:reserve.bottom,width:badge.width,labelWidth:label.scrollWidth};
  });
  for(const size of ['100%','200%']){
   await p.evaluate(size=>document.documentElement.style.fontSize=size,size);
   await itemThumb.scrollIntoViewIfNeeded();
   const geometry=await readGeometry();
   assert.ok(geometry.size>=44,'thumbnail must retain a full 44px square at '+width+' / '+size);
   assert.ok(geometry.badgeTop>=geometry.photoBottom-.5&&geometry.labelBottom<=geometry.reserveBottom+.5,
    'version label cannot consume or overlap the image or overflow its reserve');
   assert.ok(geometry.labelWidth<=geometry.width+1,'version label fits without horizontal clipping');
  }
  await p.evaluate(()=>document.documentElement.style.fontSize='');
  assert.equal(details.length,0,'opening and searching catalogue must not request detail shards');
  await button.press('Enter');
  const pane=p.getByRole('region',{name:'The Eternal Spark item details',exact:true});
  const full=pane.locator('.item-catalogue-art img');
  await loadedArt('#page-search-roadmap.active [id="item-panel-unique:the-eternal-spark:regular"] .item-catalogue-art img',record.thumbnail.image);
  assert.equal(await full.getAttribute('src'),record.thumbnail.image);
  assert.match(await pane.locator('.item-catalogue-art figcaption').innerText(),/0.5.5 artwork.*Grinding Gear Games/);
  assert.equal(details.length,1,'only opened item requested its own detail shard');
  if(width===390){
   const id='base:barbed-spear:regular',art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   await itemSearch.fill('Barbed Spear');
   const spear=p.getByRole('button',{name:'Details for Barbed Spear',exact:true}),before=details.length;
   await spear.waitFor();assert.equal(await spear.getAttribute('aria-expanded'),'false');
   assert.equal(details.length,before,'Barbed Spear closed card does not fetch detail');
   await spear.press('Enter');
   const figure=p.getByRole('region',{name:'Barbed Spear item details',exact:true}).locator('figure[data-catalogue-art]');
   await figure.waitFor();await figure.locator('img').evaluate(i=>i.decode());
   assert.equal(await figure.locator('img').getAttribute('src'),art.image);
   assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source);
   assert.match(await figure.locator('figcaption').innerText(),/Shared base artwork · Artwork: Grinding Gear Games/);
   assert.equal(details.length,before+1);
   assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'));
   await itemSearch.fill('Runeforged Barbed Spear');
   const forgedSpear=p.getByRole('button',{name:'Details for Runeforged Barbed Spear',exact:true});
   await forgedSpear.waitFor();
   const forgedId='base:barbed-spear:runeforged',forgedBefore=details.length;
   const exactImage='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/1HSpear07.webp';
   assert.deepEqual(byId.get(forgedId).thumbnail,{image:exactImage,width:108,height:420,badge:'Shared art'});
   assert.equal(await forgedSpear.getAttribute('data-item-id'),forgedId);
   assert.equal(await forgedSpear.getAttribute('aria-expanded'),'false');
   const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(forgedId)+'] img';
   await loadedArt(selector,exactImage);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(details.length,forgedBefore,'verified forged art does not prefetch a detail shard');
  }
  await itemSearch.fill('Crystal Focus');
  const ordinary=p.getByRole('button',{name:'Details for Crystal Focus',exact:true});
  await ordinary.waitFor();
  const ownArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json')['base:crystal-focus:regular'];
  const ownSelector='#page-search-roadmap.active [data-item-card-art="base:crystal-focus:regular"] img';
  await loadedArt(ownSelector,ownArt.image);
  assert.notEqual(ownArt.image,record.thumbnail.image,'ordinary sibling must not borrow named Unique art');
  assert.equal(await ordinary.locator('..').locator('[data-item-equip-hint]').count(),0,'ordinary sibling must not borrow named equip requirements');
  const newArmour={"Featherweight Boots": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex08.webp", "Rawhide Boots": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex01.webp", "Rough Greaves": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStr01.webp", "Straw Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt01.webp", "Adherent Leggings": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr01.webp", "Ancient Leggings": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr06.webp", "Apostle Leggings": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr02.webp", "Bangled Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt03.webp", "Blacksteel Sabatons": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStrDex04.webp", "Stocky Mitts": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStr01.webp", "Suede Bracers": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesDex01.webp", "Adherent Cuffs": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesIntStr04.webp", "Aged Cuffs": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesIntStr02.webp", "Ancient Cuffs": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesIntStr02.webp", "Ancient Gauntlets": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStrDex06.webp", "Barbed Bracers": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesDex05.webp", "Monument Greaves": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStr07.webp", "Leatherplate Boots": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex07.webp", "Studded Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt07.webp", "Elaborate Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt08.webp", "Flexile Sabatons": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStrDex05.webp", "Destroyer Mitts": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStr08.webp"};
  const newBeltsQuivers={"Wide Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt03.webp", "Long Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt04.webp", "Plate Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt05.webp", "Ornate Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt06.webp", "Mail Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt07.webp", "Double Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt08.webp", "Utility Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt10.webp", "Broadhead Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverBroadhead.webp", "Fire Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverFire.webp", "Sacral Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverSacral.webp", "Two-Point Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverTwoPoint.webp", "Blunt Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverBlunt.webp", "Primed Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverPrimed.webp", "Penetrating Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverPenetrating.webp", "Volant Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverVolant.webp", "Visceral Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverVisceral.webp", "Heavy Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp"};

  for(const id of ['unclassified:studded-boots:regular','base:blacksteel-gauntlets:regular','base:captain-gauntlets:regular','base:commander-gauntlets:regular','base:cultist-gauntlets:regular','base:doubled-gauntlets:regular','base:kalguuran-cuffs:regular','base:layered-gauntlets:regular','base:pauascale-gloves:regular','base:plate-gauntlets:regular','base:sirenscale-gloves:regular','base:tethering-bands:regular','base:bound-sandals:regular','base:feathered-sandals:regular','base:flax-sandals:regular','base:laced-sandals:regular','base:lattice-sandals:regular','base:luxurious-slippers:regular','base:sandsworn-sandals:regular','base:sekhema-sandals:regular','base:silk-slippers:regular','base:wrapped-sandals:regular'])
   assert.equal(byId.get(id).thumbnail,undefined,id+' remains unmapped');
  for(const [id,name] of [['unique:facebreaker:regular','Stocky Mitts'],['unique:seven-league-step:regular','Featherweight Boots'],['unique:northpaw:regular','Suede Bracers'],['unique:luminous-pace:regular','Straw Sandals']])
   assert.notEqual(byId.get(id).thumbnail.image,newArmour[name],id+' must not borrow ordinary artwork');
  const newAccessories={"Lesser Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife01.webp","Medium Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife02.webp","Greater Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife03.webp","Grand Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife04.webp","Giant Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife05.webp","Colossal Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife06.webp","Gargantuan Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife07.webp","Transcendent Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife08.webp","Ultimate Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife09.webp","Lesser Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana01.webp","Medium Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana02.webp","Greater Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana03.webp","Grand Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana04.webp","Giant Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana05.webp","Colossal Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana06.webp","Gargantuan Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana07.webp","Transcendent Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana08.webp","Crimson Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/CrimsonAmulet.webp","Azure Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/AzureAmulet.webp","Amber Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/AmberAmulet.webp","Jade Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/JadeAmulet.webp","Lapis Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/LapisAmulet.webp","Lunar Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/LunarAmulet.webp","Stellar Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/StellarAmulet.webp","Solar Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/SolarAmulet.webp","Gold Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/GoldAmulet.webp","Pearlescent Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/PearlescentAmulet.webp"};
  // This large independent inventory opens a different item each time. A
  // fresh real page every 20 journeys avoids accumulating a synthetic burst
  // of History writes across unrelated rows; actual History navigation has
  // its own native fixtures. Keep image/detail traffic cumulative.
  const inventoryNames=['Twig Focus','Descry Crest Shield','Engraved Crest Shield','Painted Crest Shield','Loaded Belt','Aged Tower Shield','Cultist Tower Shield','Metalworked Tower Shield','Fur-lined Targe','Ironwood Targe','Mercenary Targe','Ruby Ring','Lazuli Ring','Sapphire Ring','Topaz Ring','Amethyst Ring','Emerald Ring','Pearl Ring','Prismatic Ring','Gold Ring','Unset Ring','Thawing Charm','Staunching Charm','Antidote Charm','Dousing Charm','Grounding Charm','Stone Charm','Silver Charm','Ruby Charm','Sapphire Charm','Topaz Charm','Golden Charm',...(width===390?Object.keys(newArmour):['Rough Greaves','Stocky Mitts']),...(width===390?Object.keys(newAccessories):['Ultimate Life Flask','Gold Amulet']),...(width===390?Object.keys(newBeltsQuivers):['Wide Belt','Broadhead Quiver'])];
  assert.equal(inventoryNames.length,width===390?98:38);
  assert.equal(new Set(inventoryNames).size,inventoryNames.length);
  let inventoryCompleted=0,inventoryPages=0;
  for(const name of inventoryNames){
   if(inventoryCompleted%20===0){
    assertNoHistoryError();
    const before=details.length;
    await p.close();
    p=await freshPage();
    await p.goto(base+'#items');
    itemSearch=p.getByRole('combobox',{name:'Search item catalogue'});
    await itemSearch.waitFor();assert.equal(await itemSearch.inputValue(),'');
    assert.equal(details.length,before,'fresh catalogue must not fetch item details');
    inventoryPages++;
   }
   const charm=name.endsWith(' Charm');
   const flask=name.endsWith(' Flask');
   const id=(charm?'charm:':flask?'flask:':'base:')+name.toLowerCase().replaceAll(' ','-')+':regular';
   const row=byId.get(id),art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   const ruby=name==='Ruby Ring';
   const armour=Object.hasOwn(newArmour,name);
   const accessory=Object.hasOwn(newAccessories,name);
   const beltQuiver=Object.hasOwn(newBeltsQuivers,name);
   const knownArmourPeers={
    'Aged Cuffs':['base:ancient-cuffs:regular','base:heirloom-cuffs:regular'],
    'Ancient Cuffs':['base:aged-cuffs:regular','base:heirloom-cuffs:regular'],
    'Barbed Bracers':['base:spined-bracers:regular'],
    'Stocky Mitts':['base:grand-manchettes:regular'],
    'Adherent Leggings':['base:faithful-leggings:regular','base:padded-leggings:regular'],
    'Ancient Leggings':['base:pious-leggings:regular'],
    'Apostle Leggings':['base:bound-leggings:regular','base:secured-leggings:regular'],
    'Blacksteel Sabatons':['base:covered-sabatons:regular'],
    'Featherweight Boots':['base:embroidered-boots:regular'],
    'Rough Greaves':['base:grand-cuisses:regular'],
   };
   const heavyBeltPeers=['base:heavy-belt-flask-charge-generation:runemastered','base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered','base:heavy-belt-runic-ward-overflow:runemastered','base:heavy-belt-runic-ward-regeneration:runemastered'];
   const plainRing=charm||accessory||(beltQuiver&&name!=='Heavy Belt')||/ Ring$/.test(name)&&!name.includes('Breach')||armour&&!Object.hasOwn(knownArmourPeers,name);
   if(beltQuiver)assert.deepEqual(art,{height:name.endsWith(' Belt')?108:316,width:212,image:newBeltsQuivers[name],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:name==='Heavy Belt'?heavyBeltPeers:[]},id);
   if(accessory)assert.deepEqual(art,{height:flask?212:108,width:flask?105:108,image:newAccessories[name],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:[]},id);
   if(armour)assert.deepEqual(art,{height:212,width:212,image:newArmour[name],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',
    shared_with:knownArmourPeers[name]||[]},id);
   if(charm)assert.deepEqual(art,{height:108,width:108,image:'https://cdn.poe2db.tw/image/Art/2DItems/Charms/Basetypes/'+name.replaceAll(' ','')+'.webp',source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:[]});
   if(ruby)assert.deepEqual(art,{height:108,width:108,image:'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/RubyRing.webp',source:'https://poe2db.tw/us/Ruby_Ring',version:'1.0.0',shared_with:[]});
   if(name==='Amethyst Ring')assert.deepEqual(art,{height:108,width:108,image:'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/AmethystRing.webp',source:'https://poe2db.tw/us/Amethyst_Ring',version:'1.0.0',shared_with:[]});
   assert.deepEqual(row.thumbnail,{image:art.image,width:art.width,height:art.height,badge:plainRing?'':'Shared art'},id);
   const before=details.length;
   await itemSearch.fill(name);
   const toggle=p.locator('#item-catalogue-list').getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();assert.equal(await toggle.getAttribute('data-item-id'),id);
   await toggle.scrollIntoViewIfNeeded();
   const shared=toggle.locator('..').locator('[data-item-card-art] img');
   await loadedArt('#page-search-roadmap.active [data-item-card-art="'+id+'"] img',art.image);
   assert.equal(await shared.getAttribute('src'),art.image,id);
   assert.equal((await shared.locator('..').getAttribute('data-art-era'))||'',plainRing?'':'Shared art',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,before,id+' loaded details before Expand');
   const panel=p.locator('#item-catalogue-list').getByRole('region',{name:name+' item details',exact:true});
   try{
    await toggle.press('Enter');
    await panel.waitFor();assert.equal(await panel.getAttribute('id'),'item-panel-'+id);
   }catch(error){
    console.error('Main-card exact inventory Enter',JSON.stringify({engine,width,id,inventoryCompleted,inventoryPages,
     pageErrors,state:await p.evaluate(id=>{
      const button=[...document.querySelectorAll('button[data-item-id]')].find(x=>x.dataset.itemId===id);
      const region=document.getElementById('item-panel-'+id);
      return {href:location.href,history:history.state,depth:history.length,query:document.getElementById('search-global')?.value,
       button:button&&{expanded:button.getAttribute('aria-expanded'),focused:button===document.activeElement},
       region:region&&{hidden:region.hidden,role:region.getAttribute('role'),label:region.getAttribute('aria-label'),rects:region.getClientRects().length},
       pending:document.querySelector('[data-item-history-error]')?.innerText,focus:document.activeElement?.outerHTML?.slice(0,200)};
     },id)}));
    throw error;
   }
   const figure=panel.locator('figure[data-catalogue-art]');
   await figure.waitFor();await figure.locator('img').evaluate(i=>i.decode());
   assert.equal(await figure.locator('img').getAttribute('src'),art.image,id);
   assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source,id);
   assert.match(await figure.innerText(),plainRing?/Artwork: Grinding Gear Games/:/Shared base artwork.*Artwork: Grinding Gear Games/);
   assert.equal(details.length,before+1,id+' must request exactly one detail shard on Expand');
   assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id+' fetched the wrong detail shard');
   await itemSearch.fill('');
   inventoryCompleted++;
  }
  assertNoHistoryError();
  assert.equal(inventoryCompleted,inventoryNames.length);
  assert.equal(inventoryPages,Math.ceil(inventoryNames.length/20));
  console.log('Main-card fresh inventory coverage',JSON.stringify({engine,width,completed:inventoryCompleted,pages:inventoryPages}));
  // These three formerly unmapped bases now have exact 1.0.1 shared-art witnesses.
  // The dedicated 28-entry fixture verifies their expanded art and acquisition scope.
  const sharedAmuletIds=['base:bloodstone-amulet:regular','base:scarlet-pendant:regular',
   'base:veridical-chain-cold-skill-levels:runemastered','base:veridical-chain-increased-maximum-runic-ward:runemastered',
   'base:veridical-chain-maximum-cold-resistance:runemastered','base:veridical-chain:regular'];
  const sharedAmuletImage='https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp';
  const amuletArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
  for(const name of ['Bloodstone Amulet','Scarlet Pendant','Veridical Chain']){
   const id='base:'+name.toLowerCase().replaceAll(' ','-')+':regular',row=byId.get(id);
   assert.equal(row.historical_identity,undefined,id);
   assert.deepEqual(amuletArt[id],{height:108,image:sharedAmuletImage,shared_with:sharedAmuletIds.filter(peer=>peer!==id),
    source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.1',width:108},id);
   for(const peer of amuletArt[id].shared_with)assert.ok(amuletArt[peer].shared_with.includes(id),id+' reciprocal '+peer);
   assert.deepEqual(row.thumbnail,{image:sharedAmuletImage,width:108,height:108,badge:'Shared art'},id);
   const before=details.length;
   await itemSearch.fill(name);
   const control=p.locator('#item-catalogue-list').getByRole('button',{name:'Details for '+name,exact:true});
   await control.waitFor();assert.equal(await control.getAttribute('data-item-id'),id);
   await control.scrollIntoViewIfNeeded();
   await loadedArt('#page-search-roadmap.active [data-item-card-art="'+id+'"] img',sharedAmuletImage);
   assert.equal(await control.locator('..').locator('[data-item-card-art]').getAttribute('data-art-era'),'Shared art',id);
   assert.equal(await control.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,before,id+' closed art must not fetch detail');
  }
  // Prism exact current artwork and retained provenance, no ordinary/other Jewel transfer.
  const prismId='unique:prism-of-belief:regular',prismArt=require('../docs/poe2/data/item-catalogue-unique-art.json')[prismId];
  assert.equal(byId.get(prismId).historical_identity,undefined);
  assert.notEqual(byId.get('base:time-lost-diamond:regular').thumbnail?.image,prismArt.image);
  assert.notEqual(byId.get('unique:from-nothing:regular').thumbnail?.image,prismArt.image);
  assert.equal(byId.has('base:diamond:regular'),false);
  await itemSearch.fill('Prism of Belief');
  const prismToggle=p.locator('[data-item-id="'+prismId+'"]');
  await prismToggle.waitFor();assert.equal(await prismToggle.getAttribute('aria-expanded'),'false');
  await prismToggle.press('Enter');
  const prismPanel=p.getByRole('region',{name:'Prism of Belief item details',exact:true});
  await loadedArt('#page-search-roadmap.active [id="item-panel-'+prismId+'"] .item-catalogue-art img',prismArt.image);
  assert.equal(await prismPanel.locator('.item-catalogue-art figcaption').getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),prismArt.source);
  assert.match(await prismPanel.locator('.item-catalogue-art figcaption').innerText(),/Artwork matched to 1\.0\.1 item.*© Grinding Gear Games/);
  await prismToggle.press('Enter');
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  const known=byId.get('unique:adonia-s-ego:regular');
  blocked=known.thumbnail.image;
  await itemSearch.fill("Adonia's Ego");
  const adonia=p.getByRole('button',{name:"Details for Adonia's Ego",exact:true});
  await adonia.scrollIntoViewIfNeeded();
  const adoniaMain=adonia.locator('..');
  assert.equal(await adoniaMain.getByRole('heading',{name:"Adonia's Ego",exact:true}).count(),1);
  const broken=adoniaMain.locator('[data-item-card-art]');
  await broken.waitFor();await p.waitForFunction(()=>Boolean(document.querySelector('[data-item-card-art="unique:adonia-s-ego:regular"][data-card-art-unavailable]')));
  assert.equal(await broken.locator('img').count(),0);
  assert.equal(await adonia.getAttribute('aria-expanded'),'false');
  assert.ok(await adonia.isVisible());
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'no horizontal overflow at 200%');
  assert.ok(images.every(([,referer])=>referer===undefined),'art requests must not send referrer');
  assertNoHistoryError();
  console.log('PASS',engine,width,'exact visible collapsed thumbnails, retained detail art/credit, no detail fanout, ordinary negative, broken thumbnail fallback');
  await p.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
