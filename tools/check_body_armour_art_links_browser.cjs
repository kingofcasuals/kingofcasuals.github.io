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
   if(el.matches('[data-entry-card-art],[data-item-card-art]'))return;
   return observe.call(this,el);
  };
 });
}
const rows=[
 ['Adorned Coat','adorned-coat','Adorned_Coat'],['Belted Coat','belted-coat','Belted_Coat'],
 ['Maji Platemail','maji-platemail','Maji_Platemail'],['Overclad Armour','overclad-armour','Overclad_Armour'],
 ['Reckoner Jacket','reckoner-jacket','Reckoner_Jacket'],["Scholar's Raiment",'scholar-s-raiment','Scholars_Raiment'],
 ['Umbral Garb','umbral-garb','Umbral_Garb']
];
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
    return p.art_id||p.nonunique_art||p.unique_art||rows.some(([,id])=>r.id==='base:'+id+':regular')?null:r;
   }));
   additions.push(...profiles.filter(Boolean));
  }
 }finally{await request.dispose();}
 assert.equal(additions.length,74);
 for(const width of [320,390,1920]){
 const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),offsite=[],errors=[];
 await isolateExpandedArtwork(page);
 page.setDefaultTimeout(12000);page.on('pageerror',x=>errors.push(x.message));
 await page.route('**/*',r=>{const url=r.request().url();if(url.startsWith(base))return r.continue();offsite.push(url);return r.abort()});
 const open=async(id,name)=>{await page.goto(base+'#item='+encodeURIComponent(id));const box=page.getByRole('region',{name:name+' item details',exact:true});await box.locator('.entry-rail-header').waitFor();await box.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});return box;};
 for(const [name,id,slug]of rows){
  const box=await open('base:'+id+':regular',name);
  const art=box.locator('.item-catalogue-art[data-body-armour-art-source]');
  const a=art.getByRole('link',{name:name+' stats and artwork on PoE2DB ↗',exact:true});await a.waitFor();
  const url='https://poe2db.tw/us/'+slug;
  assert.equal(await a.getAttribute('href'),url);
  assert.equal(await box.locator('a[href="'+url+'"]').count(),1);
  assert.equal(await art.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
  assert.equal(await box.locator('.item-catalogue-art img, .item-catalogue-art iframe').count(),0);
  assert.equal(await box.getByText(/No exact artwork verified|Item card reference/).count(),0);
  await a.focus();assert.equal(await a.evaluate(x=>x===document.activeElement),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS',e,width,id);
 }
 assert.deepEqual(offsite,[]);assert.deepEqual(errors,[]);
 const sample=new Set(['Ancient Mail','Ascetic Garb','Knight Armour','Ornate Ringmail','Wyrmscale Coat']);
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
  if(row.name==='Knight Armour')assert.match(await box.getByText('Base movement penalty',{exact:true}).locator('xpath=following-sibling::*[1][self::dd]').innerText(),/^4%(?:\s|$)/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,row.name);
 }
 assert.deepEqual(offsite,[]);assert.deepEqual(errors,[]);
 console.log('PASS',e,width,'body armour artwork credits',width===390?74:sample.size,'plus seven previous links; no extra artwork requests');
 // Existing link-only positives above must not make requests; newly promoted
 // exact image cards have a credited fallback when this fixture blocks artwork.
 const promoted=[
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
 ];
 for(const [id,name] of width===390?promoted:promoted.slice(0,1)){
  const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id];
  const box=await open(id,name),fallback=box.locator('.item-catalogue-art p');
  const link=fallback.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
  await link.waitFor();
  assert.equal(await link.getAttribute('href'),art.source,id);
  assert.equal(await fallback.textContent(),'Exact artwork could not load. Exact item on PoE2DB · Artwork: Grinding Gear Games',id);
  assert.equal(await fallback.locator('a').count(),1,id);
  assert.equal(await box.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0,id);
  assert.equal(await box.locator('[data-item-icon-links],[data-body-armour-art-source]').count(),0,id);
  assert.equal(await box.locator('a[href="'+art.source+'"]').count(),2,id+' stats and separately credited artwork');
  assert.equal(offsite.at(-1),art.image,id);
 }
 assert.deepEqual(offsite,(width===390?promoted:promoted.slice(0,1)).map(([id])=>require('../docs/poe2/data/item-catalogue-nonunique-art.json')[id].image));
 assert.deepEqual(errors,[]);
 for(const [id,name]of [['unique:husk-of-dreams:regular','Husk of Dreams'],['unique:loreweave:regular','Loreweave']]){
  const box=await open(id,name);assert.equal(await box.locator('[data-body-armour-art-source]').count(),0);
 }
 await page.close();
}}finally{await b.close();}})().catch(x=>{console.error(x);process.exitCode=1});
