'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
// Isolate this expanded-art suite; the separate main-card suite covers thumbnails.
async function isolateExpandedArtwork(page){
 await page.addInitScript(()=>{
  // Keep the real card layout and reserved footprint, but isolate the
  // expanded image's request lifecycle from the independent thumbnail.
  const observe=IntersectionObserver.prototype.observe;
  IntersectionObserver.prototype.observe=function(el){
   if(el.matches('[data-entry-card-art],[data-item-card-art],[data-standard-item-image-reference][data-standard-parent-id]'))return;
   return observe.call(this,el);
  };
 });
}
const held=['base:ancient-mail:regular','base:ascetic-garb:regular','base:ornate-ringmail:regular'];
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
try{
 const request=await pw.request.newContext();
 const catalogue=await (await request.get(base+'data/item-catalogue/index.json')).json();
 const current=catalogue.items.filter(r=>r.kind==='base'&&r.slot==='Body armour'&&r.variant==='regular'&&
  !r.historical_identity&&!r.renamed_to&&!r.withdrawn_filter_notice&&!r.filter_statuses?.includes('removed'));
 assert.equal(current.length,131,'complete regular current family');
 const additions=[];
 try{
  for(let i=0;i<current.length;i+=4){
   const profiles=await Promise.all(current.slice(i,i+4).map(async r=>{
    const p=await (await request.get(base+r.detail.url)).json();
    return p.art_id||p.nonunique_art||p.unique_art?null:r;
   }));
   additions.push(...profiles.filter(Boolean));
  }
 }finally{await request.dispose();}
 assert.equal(additions.length,3);
 assert.deepEqual(additions.map(r=>r.id).sort(),held);
 for(const width of [320,390,1920]){
 const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),offsite=[],errors=[];
 await isolateExpandedArtwork(page);
 page.setDefaultTimeout(12000);page.on('pageerror',x=>errors.push(x.message));
 await page.route('**/*',r=>{const url=r.request().url();if(url.startsWith(base))return r.continue();offsite.push(url);return r.abort()});
 const open=async(id,name)=>{await page.goto(base+'#item='+encodeURIComponent(id));const box=page.getByRole('region',{name:name+' item details',exact:true});await box.locator('.entry-rail-header').waitFor();await box.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});return box;};
 const sample=new Set(['Ancient Mail','Ascetic Garb','Ornate Ringmail']);
 for(const row of width===390?additions:additions.filter(r=>sample.has(r.name))){
  const box=await open(row.id,row.name);
  const credit=box.locator('[data-item-icon-links], .item-catalogue-art[data-body-armour-art-source]');
  const href='https://poe2db.tw/us/'+row.name.replaceAll("'",'').replaceAll(' ','_');
  const label=row.name==='Knight Armour'?'artwork':row.name==='Ascetic Garb'?'stats and artwork for both variants':
   ['Ancient Mail','Ornate Ringmail'].includes(row.name)?'stats and shared artwork':'stats and artwork';
  const link=credit.getByRole('link',{name:row.name+' '+label+' on PoE2DB ↗',exact:true});
  await link.waitFor();
  assert.equal(await link.getAttribute('href'),href,row.name);
  assert.equal(await box.locator('a[href="'+href+'"]').count(),1,row.name);
  assert.equal(await credit.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1,row.name);
  assert.equal(await box.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0,row.name);
  assert.equal(await box.getByText(/No exact artwork verified|Item card reference/).filter({visible:true}).count(),0,row.name);
  if(row.name==='Ascetic Garb'){
   for(const value of ['176 Evasion · 57 Energy Shield','197 Evasion · 63 Energy Shield'])assert.equal(await box.getByText(value,{exact:true}).count(),1);
  }

  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,row.name);
 }
 assert.deepEqual(offsite,[]);assert.deepEqual(errors,[]);
 console.log('PASS',e,width,'three exact held ordinary body armour artwork credits, no artwork requests');
 // Existing link-only positives above must not make requests; newly promoted
 // exact image cards have a credited fallback when this fixture blocks artwork.
 const promoted=[
  ["base:adorned-coat:regular", "Adorned Coat"],
  ["base:belted-coat:regular", "Belted Coat"],
  ["base:elementalist-robe:regular", "Elementalist Robe"],
  ["base:juggernaut-plate:regular", "Juggernaut Plate"],
  ["base:knight-armour:regular", "Knight Armour"],
  ["base:overclad-armour:regular", "Overclad Armour"],
  ["base:raider-plate:regular", "Raider Plate"],
  ["base:reckoner-jacket:regular", "Reckoner Jacket"],
  ["base:sacrificial-regalia:regular", "Sacrificial Regalia"],
  ["base:scholar-s-raiment:regular", "Scholar's Raiment"],
  ["base:scoundrel-jacket:regular", "Scoundrel Jacket"],
  ["base:shrouded-vest:regular", "Shrouded Vest"],
  ["base:umbral-garb:regular", "Umbral Garb"],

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
  ["base:ancestral-mail:regular", "Ancestral Mail"],
  ["base:explorer-armour:regular", "Explorer Armour"],
  ["base:falconer-s-jacket:regular", "Falconer's Jacket"],
  ["base:feathered-raiment:regular", "Feathered Raiment"],
  ["base:feathered-robe:regular", "Feathered Robe"],
  ["base:flowing-raiment:regular", "Flowing Raiment"],
  ["base:full-plate:regular", "Full Plate"],
  ["base:fur-plate:regular", "Fur Plate"],
  ["base:grasping-mail:regular", "Grasping Mail"],
  ["base:hexer-s-robe:regular", "Hexer's Robe"],
  ["base:hunting-coat:regular", "Hunting Coat"],
  ["base:iron-cuirass:regular", "Iron Cuirass"],
  ["base:ironclad-vestments:regular", "Ironclad Vestments"],
  ["base:keth-raiment:regular", "Keth Raiment"],
  ["base:luxurious-robe:regular", "Luxurious Robe"],
  ["base:mail-vestments:regular", "Mail Vestments"],
  ["base:maji-platemail:regular", "Maji Platemail"],
  ["base:marabout-garb:regular", "Marabout Garb"],
  ["base:maraketh-cuirass:regular", "Maraketh Cuirass"],
  ["base:mystic-raiment:regular", "Mystic Raiment"],
  ["base:oiled-jacket:regular", "Oiled Jacket"],
  ["base:ornate-plate:regular", "Ornate Plate"],
  ["base:patchwork-vest:regular", "Patchwork Vest"],
  ["base:pathfinder-coat:regular", "Pathfinder Coat"],
  ["base:pelt-mantle:regular", "Pelt Mantle"],
  ["base:pilgrim-vestments:regular", "Pilgrim Vestments"],
  ["base:primal-markings:regular", "Primal Markings"],
  ["base:quilted-vest:regular", "Quilted Vest"],
  ["base:rambler-jacket:regular", "Rambler Jacket"],
  ["base:rhoahide-coat:regular", "Rhoahide Coat"],
  ["base:riding-coat:regular", "Riding Coat"],
  ["base:rogue-armour:regular", "Rogue Armour"],
  ["base:rugged-cuirass:regular", "Rugged Cuirass"],
  ["base:sacramental-robe:regular", "Sacramental Robe"],
  ["base:sacrificial-mantle:regular", "Sacrificial Mantle"],
  ["base:sandsworn-cuirass:regular", "Sandsworn Cuirass"],
  ["base:scale-mail:regular", "Scale Mail"],
  ["base:scalper-s-jacket:regular", "Scalper's Jacket"],
  ["base:scoundrel-armour:regular", "Scoundrel Armour"],
  ["base:scout-s-vest:regular", "Scout's Vest"],
  ["base:seastorm-mantle:regular", "Seastorm Mantle"],
  ["base:serpentscale-coat:regular", "Serpentscale Coat"],
  ["base:shaman-mantle:regular", "Shaman Mantle"],
  ["base:silk-robe:regular", "Silk Robe"],
  ["base:sleek-jacket:regular", "Sleek Jacket"],
  ["base:slipstrike-vest:regular", "Slipstrike Vest"],
  ["base:smuggler-coat:regular", "Smuggler Coat"],
  ["base:soldier-cuirass:regular", "Soldier Cuirass"],
  ["base:steel-plate:regular", "Steel Plate"],
  ["base:studded-vest:regular", "Studded Vest"],
  ["base:swiftstalker-coat:regular", "Swiftstalker Coat"],
  ["base:templar-vestments:regular", "Templar Vestments"],
  ["base:thane-mail:regular", "Thane Mail"],
  ["base:tideseer-mantle:regular", "Tideseer Mantle"],
  ["base:utzaal-cuirass:regular", "Utzaal Cuirass"],
  ["base:vaal-cuirass:regular", "Vaal Cuirass"],
  ["base:vagabond-armour:regular", "Vagabond Armour"],
  ["base:vile-robe:regular", "Vile Robe"],
  ["base:votive-raiment:regular", "Votive Raiment"],
  ["base:wanderer-armour:regular", "Wanderer Armour"],
  ["base:warlord-cuirass:regular", "Warlord Cuirass"],
  ["base:waxed-jacket:regular", "Waxed Jacket"],
  ["base:wayfarer-jacket:regular", "Wayfarer Jacket"],
  ["base:wolfskin-mantle:regular", "Wolfskin Mantle"],
  ["base:wyrmscale-coat:regular", "Wyrmscale Coat"],
 ];
 const sourceOnly=new Set(["base:adorned-coat:regular", "base:belted-coat:regular", "base:knight-armour:regular", "base:overclad-armour:regular", "base:reckoner-jacket:regular", "base:scholar-s-raiment:regular", "base:umbral-garb:regular", "base:maji-platemail:regular"]);
 assert.equal(promoted.length,97);
 const samplePromoted=promoted.filter(([id])=>sourceOnly.has(id)||id==="base:altar-robe:regular"||id==="base:wyrmscale-coat:regular");
 const checkedPromoted=width===390?promoted:samplePromoted;
 for(const [id,name] of checkedPromoted){
  const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
  const box=await open(id,name),fallback=box.locator('.item-catalogue-art p');
  const link=fallback.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
  await link.waitFor();
  assert.equal(await link.getAttribute('href'),art.source,id);
  assert.equal(await fallback.textContent(),'Exact artwork could not load. '+(art.shared_with.length?'Shared base artwork · ':'')+'Exact item on PoE2DB · Artwork: Grinding Gear Games',id);
  assert.equal(await fallback.locator('a').count(),1,id);
  assert.equal(await box.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0,id);
  assert.equal(await box.locator('[data-item-icon-links],[data-body-armour-art-source]').count(),0,id);
  assert.equal(await box.locator('a[href="'+art.source+'"]').count(),sourceOnly.has(id)?1:2,id+' exact credited source scope');
  if(id==='base:knight-armour:regular')assert.match(await box.getByText('Base movement penalty',{exact:true}).locator('xpath=following-sibling::*[1][self::dd]').innerText(),/^4%(?:\s|$)/);
  assert.equal(offsite.at(-1),art.image,id);
 }
 assert.deepEqual(offsite,checkedPromoted.map(([id])=>require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id].image));
 assert.deepEqual(errors,[]);
 for(const [id,name]of [['unique:husk-of-dreams:regular','Husk of Dreams'],['unique:loreweave:regular','Loreweave']]){
  const box=await open(id,name);assert.equal(await box.locator('[data-body-armour-art-source]').count(),0);
 }
 await page.close();
}}finally{await b.close();}})().catch(x=>{console.error(x);process.exitCode=1});
