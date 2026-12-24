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
  await p.goto(base);await p.locator('#page-overview.active').waitFor();
  assert.equal(images.length,0,'Home must not request card artwork');
  await p.goto(base+'#page=p100');const q=p.locator('#search-p100');
  await p.locator('#page-p100.active #ver-p100').waitFor();
  assert.equal(await p.locator('#ver-p100').inputValue(),'1.0.0','default list must remain the latest complete patch when the newest patch is only partially indexed');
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
   await loadedArt(row+' .entry-main [data-entry-card-art] img',ledgerArt[id][0]);
   assert.equal(await p.locator(row).getByRole('button',{name:'Details for '+name,exact:true}).getAttribute('aria-expanded'),'false',id);
   assert.equal(await p.locator(row+' .entry-main [data-entry-card-art] img').getAttribute('referrerpolicy'),'no-referrer',id);
  }
  await p.goto(base+'#items');
  const itemSearch=p.getByRole('textbox',{name:'Search item catalogue'});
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
   ['base:shaman-mantle:regular','Shaman Mantle'],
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
   assert.equal(byId.get(legacyId).thumbnail,undefined,legacyId);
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
  for(const id of ['base:galvanic-wand:regular','base:time-lost-diamond:regular','socketable:legacy-of-seske-s-spoon:regular'])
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
   assert.deepEqual(byId.get(id).thumbnail,{image:art.image,width:212,height:316,badge:''},id);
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
  for(const id of ["unique:caged-mammoth:regular", "unique:echo-of-kalandra:regular", "unique:graveturn-bell:regular", "unique:hand-of-the-lords:regular", "unique:reach-of-night:regular", "unique:requiem:regular", "unique:silver-wolves-heirloom:regular", "unique:the-river:regular", "base:grasping-mail:regular"])
   assert.equal(byId.get(id).thumbnail,undefined,id+' remains unmapped');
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
   assert.equal(byId.get('base:barbed-spear:runeforged').thumbnail,undefined);
   assert.equal(await forgedSpear.locator('..').locator('[data-item-card-art]').count(),0);
  }
  await itemSearch.fill('Crystal Focus');
  const ordinary=p.getByRole('button',{name:'Details for Crystal Focus',exact:true});
  await ordinary.waitFor();assert.equal(await ordinary.locator('..').locator('[data-item-card-art]').count(),0,'ordinary sibling must not borrow named Unique art');
  assert.equal(await ordinary.locator('..').locator('[data-item-equip-hint]').count(),0,'ordinary sibling must not borrow named equip requirements');
  const newArmour={"Featherweight Boots": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex08.webp", "Rawhide Boots": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex01.webp", "Rough Greaves": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStr01.webp", "Straw Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt01.webp", "Adherent Leggings": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr01.webp", "Ancient Leggings": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr06.webp", "Apostle Leggings": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr02.webp", "Bangled Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt03.webp", "Blacksteel Sabatons": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStrDex04.webp", "Stocky Mitts": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStr01.webp", "Suede Bracers": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesDex01.webp", "Adherent Cuffs": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesIntStr04.webp", "Aged Cuffs": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesIntStr02.webp", "Ancient Cuffs": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesIntStr02.webp", "Ancient Gauntlets": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStrDex06.webp", "Barbed Bracers": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesDex05.webp", "Monument Greaves": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStr07.webp", "Leatherplate Boots": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex07.webp", "Studded Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt07.webp", "Elaborate Sandals": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt08.webp", "Flexile Sabatons": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStrDex05.webp", "Destroyer Mitts": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStr08.webp"};
  const newBeltsQuivers={"Wide Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt03.webp", "Long Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt04.webp", "Plate Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt05.webp", "Ornate Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt06.webp", "Mail Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt07.webp", "Double Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt08.webp", "Utility Belt": "https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt10.webp", "Broadhead Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverBroadhead.webp", "Fire Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverFire.webp", "Sacral Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverSacral.webp", "Two-Point Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverTwoPoint.webp", "Blunt Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverBlunt.webp", "Primed Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverPrimed.webp", "Penetrating Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverPenetrating.webp", "Volant Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverVolant.webp", "Visceral Quiver": "https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverVisceral.webp"};

  for(const id of ['unclassified:studded-boots:regular','base:threaded-shoes:regular','base:forking-belt:regular','base:invoking-belt:regular','base:sinew-belt:regular','base:stalking-belt:regular','base:heavy-belt:regular','base:heavy-belt-flask-charge-generation:runemastered','base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered','base:heavy-belt-runic-ward-overflow:runemastered','base:heavy-belt-runic-ward-regeneration:runemastered'])
   assert.equal(byId.get(id).thumbnail,undefined,id+' remains unmapped');
  for(const [id,name] of [['unique:facebreaker:regular','Stocky Mitts'],['unique:seven-league-step:regular','Featherweight Boots'],['unique:northpaw:regular','Suede Bracers'],['unique:luminous-pace:regular','Straw Sandals']])
   assert.notEqual(byId.get(id).thumbnail.image,newArmour[name],id+' must not borrow ordinary artwork');
  const newAccessories={"Lesser Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife01.webp","Medium Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife02.webp","Greater Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife03.webp","Grand Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife04.webp","Giant Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife05.webp","Colossal Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife06.webp","Gargantuan Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife07.webp","Transcendent Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife08.webp","Ultimate Life Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskLife09.webp","Lesser Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana01.webp","Medium Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana02.webp","Greater Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana03.webp","Grand Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana04.webp","Giant Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana05.webp","Colossal Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana06.webp","Gargantuan Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana07.webp","Transcendent Mana Flask":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana08.webp","Crimson Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/CrimsonAmulet.webp","Azure Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/AzureAmulet.webp","Amber Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/AmberAmulet.webp","Jade Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/JadeAmulet.webp","Lapis Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/LapisAmulet.webp","Lunar Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/LunarAmulet.webp","Stellar Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/StellarAmulet.webp","Solar Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/SolarAmulet.webp","Gold Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/GoldAmulet.webp","Pearlescent Amulet":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/PearlescentAmulet.webp"};
  for(const name of ['Twig Focus','Descry Crest Shield','Engraved Crest Shield','Painted Crest Shield','Loaded Belt','Aged Tower Shield','Cultist Tower Shield','Metalworked Tower Shield','Fur-lined Targe','Ironwood Targe','Mercenary Targe','Ruby Ring','Lazuli Ring','Sapphire Ring','Topaz Ring','Amethyst Ring','Emerald Ring','Pearl Ring','Prismatic Ring','Gold Ring','Unset Ring','Thawing Charm','Staunching Charm','Antidote Charm','Dousing Charm','Grounding Charm','Stone Charm','Silver Charm','Ruby Charm','Sapphire Charm','Topaz Charm','Golden Charm',...(width===390?Object.keys(newArmour):['Rough Greaves','Stocky Mitts']),...(width===390?Object.keys(newAccessories):['Ultimate Life Flask','Gold Amulet']),...(width===390?Object.keys(newBeltsQuivers):['Wide Belt','Broadhead Quiver'])]){
   const charm=name.endsWith(' Charm');
   const flask=name.endsWith(' Flask');
   const id=(charm?'charm:':flask?'flask:':'base:')+name.toLowerCase().replaceAll(' ','-')+':regular';
   const row=byId.get(id),art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
   const ruby=name==='Ruby Ring';
   const armour=Object.hasOwn(newArmour,name);
   const accessory=Object.hasOwn(newAccessories,name);
   const beltQuiver=Object.hasOwn(newBeltsQuivers,name);
   const plainRing=charm||accessory||beltQuiver||/ Ring$/.test(name)&&!name.includes('Breach')||armour&&!['Aged Cuffs','Ancient Cuffs'].includes(name);
   if(beltQuiver)assert.deepEqual(art,{height:name.endsWith(' Belt')?108:316,width:212,image:newBeltsQuivers[name],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:[]},id);
   if(accessory)assert.deepEqual(art,{height:flask?212:108,width:flask?105:108,image:newAccessories[name],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:[]},id);
   if(armour)assert.deepEqual(art,{height:212,width:212,image:newArmour[name],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',
    shared_with:name==='Aged Cuffs'?['base:ancient-cuffs:regular']:name==='Ancient Cuffs'?['base:aged-cuffs:regular']:[]},id);
   if(charm)assert.deepEqual(art,{height:108,width:108,image:'https://cdn.poe2db.tw/image/Art/2DItems/Charms/Basetypes/'+name.replaceAll(' ','')+'.webp',source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:[]});
   if(ruby)assert.deepEqual(art,{height:108,width:108,image:'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/RubyRing.webp',source:'https://poe2db.tw/us/Ruby_Ring',version:'1.0.0',shared_with:[]});
   if(name==='Amethyst Ring')assert.deepEqual(art,{height:108,width:108,image:'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/AmethystRing.webp',source:'https://poe2db.tw/us/Amethyst_Ring',version:'1.0.0',shared_with:[]});
   assert.deepEqual(row.thumbnail,{image:art.image,width:art.width,height:art.height,badge:plainRing?'':'Shared art'},id);
   const before=details.length;
   await itemSearch.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.scrollIntoViewIfNeeded();
   const shared=toggle.locator('..').locator('[data-item-card-art] img');
   await loadedArt('#page-search-roadmap.active [data-item-card-art="'+id+'"] img',art.image);
   assert.equal(await shared.getAttribute('src'),art.image,id);
   assert.equal((await shared.locator('..').getAttribute('data-art-era'))||'',plainRing?'':'Shared art',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,before,id+' loaded details before Expand');
   await toggle.press('Enter');
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   const figure=panel.locator('figure[data-catalogue-art]');
   await figure.waitFor();await figure.locator('img').evaluate(i=>i.decode());
   assert.equal(await figure.locator('img').getAttribute('src'),art.image,id);
   assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source,id);
   assert.match(await figure.innerText(),plainRing?/Artwork: Grinding Gear Games/:/Shared base artwork.*Artwork: Grinding Gear Games/);
   assert.equal(details.length,before+1,id+' must request exactly one detail shard on Expand');
   assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id+' fetched the wrong detail shard');
   await itemSearch.fill('');
  }
  for(const held of ['Amethyst Charm','Cleansing Charm','Ultimate Mana Flask','Anemic Flask','Bloodstone Amulet','Scarlet Pendant','Veridical Chain']){
   const id=(held.endsWith(' Charm')?'charm:':held.endsWith(' Flask')?'flask:':'base:')+held.toLowerCase().replaceAll(' ','-')+':regular';
   assert.equal(byId.get(id).thumbnail,undefined);
   await itemSearch.fill(held);
   const control=p.getByRole('button',{name:'Details for '+held,exact:true});
   await control.waitFor();assert.equal(await control.locator('..').locator('[data-item-card-art]').count(),0,id);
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
  console.log('PASS',engine,width,'exact visible collapsed thumbnails, retained detail art/credit, no detail fanout, ordinary negative, broken thumbnail fallback');
  await p.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
