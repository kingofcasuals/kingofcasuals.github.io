'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[e],base=new URL('/',process.argv[2]).href, width=Number(process.argv[3])||390;
const rows=require('../docs/poe2/data/item-current-ring-native21.json').rows;
const migrated={
 'unique:vigilant-view:regular':{
  effects:['Enemies have an Accuracy Penalty against you based on Distance','Maximum Chance to Evade is 50%'],
  links:['https://vaal.tools/uniques/vigilant_view/','https://mobalytics.gg/poe-2/database/rings/vigilant-view','https://poe2db.tw/us/Vigilant_View#:~:text=IncreasedAccuracy'],level:26,
 },
 'unique:venopuncture:regular':{
  effects:['Adds (5–7) to (9–13) Physical Damage to Attacks','+20–30 to Strength','15–25% increased Magnitude of Bleeding you inflict'],
  builtIn:['Adds 1 to 4 Physical Damage to Attacks'],
  links:['https://vaal.tools/uniques/venopuncture/','https://poe2k.com/db/uniques/venopuncture','https://poe2db.tw/us/Venopuncture#:~:text=ChilledWhileBleeding'],level:36,
 },
 'unique:death-rush:regular':{
  effects:['Leech 5% of Physical Attack Damage as Life','You gain Onslaught for 4 seconds on Kill'],
  links:['https://vaal.tools/uniques/death_rush/','https://poe2k.com/db/uniques/death-rush'],level:26,
 },
 'unique:seed-of-cataclysm:regular':{
  effects:['5% reduced Critical Spell Damage Bonus per Critical Hit you’ve dealt with Spells Recently','15–30% chance for Spell Damage with Critical Hits to be Lucky'],
  links:['https://vaal.tools/uniques/seed_of_cataclysm/','https://poe2k.com/db/uniques/seed-of-cataclysm'],level:null,
 },
};
const namedSocketHistory={
 'unique:eshtera-s-path:regular':['eshteras-path',null,'cold'],
 'unique:safrin-s-resolve:regular':['safrins-resolve','Safrins_Resolve','fire'],
 'unique:zaida-s-longevity:regular':['zaidas-longevity','Zaidas_Longevity','lightning'],
};
const movedSockets={
 'unique:eshtera-s-path:regular':['Sapphire','https://vaal.tools/uniques/eshtera_s_path/','https://exilenexus.com/poe2/uniques/eshteras-path'],
 'unique:safrin-s-resolve:regular':['Ruby','https://vaal.tools/uniques/safrin_s_resolve/','https://exilenexus.com/poe2/uniques/safrins-resolve'],
 'unique:zaida-s-longevity:regular':['Emerald','https://vaal.tools/uniques/zaida_s_longevity/','https://poe2db.tw/us/Equipment#:~:text=Zaida%27s%20Longevity%20Ring'],
};
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const [id,row] of Object.entries(rows)){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  await p.route('**/*',x=>x.request().url().startsWith(base)?x.continue():x.abort());
  await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
  const body=p.getByRole('region',{name:row.name+' item details',exact:true});
  const review=body.locator('[data-reviewed-properties]');
  const native=migrated[id];
  if(native){
   // These exact legacy facts have moved out of the redundant summary into the verified named profile.
   assert.equal(row.rows.length,native.effects.length+(native.builtIn?.length||0),id+' every previous fact covered');
   if(native.builtIn)assert.deepEqual(row.rows.filter(x=>x.role==='implicit').map(x=>x.native),native.builtIn,id+' preserves implicit classification');
   const typed=body.locator('[data-named-ring-native]');await typed.waitFor({timeout:24000});
   assert.equal(await review.count(),0,id+' redundant summary stays removed');
   const explicit=typed.getByRole('heading',{name:'Unique modifiers',exact:true}).locator('+ ul');
   for(const text of native.effects)assert.equal(await explicit.getByText(text,{exact:true}).count(),1,id+': '+text);
   if(native.builtIn)assert.deepEqual(await typed.locator('ul').first().locator('li').allTextContents(),native.builtIn,id+' exact built-in separate from explicit stats');
   assert.deepEqual(await typed.locator('a').evaluateAll(links=>links.map(a=>a.href)),native.links,id+' exact named sources');
   const equip=typed.locator('.item-detail-requirements');
   if(native.level===null)assert.equal(await equip.count(),0,id+' unresolved level stays hidden');
   else assert.equal(await equip.textContent(),'Equip requirements: level '+native.level);
  }else if(movedSockets[id]){
   const [jewel,primary,corroboration]=movedSockets[id];
   assert.deepEqual(row.rows.map(x=>x.row.slice(0,2)),[['Compatible Jewels',jewel+' Jewels only']]);
   const socket=body.locator('[data-current-named-ring-socket]');
   await socket.waitFor({timeout:24000});
   assert.equal(await socket.getByText('1 Jewel Socket · '+jewel+' Jewels only',{exact:true}).count(),1,id);
   const hrefs=locator=>locator.evaluateAll(links=>links.map(a=>a.getAttribute('href')));
   assert.deepEqual(await hrefs(socket.locator(':scope > p.item-detail-source a')),[primary,corroboration],id+' exact socket-only sources');
   const namedArt=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
   const art=body.locator('.item-catalogue-art');
   const fallback=art.locator('p');
   // This fixture blocks network artwork; exact source and credit remain readable.
   await fallback.getByRole('link',{name:'PoE2DB',exact:true}).waitFor();
   assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),namedArt.source,id);
   assert.equal(await fallback.textContent(),'Artwork · PoE2DB · © Grinding Gear Games',id);
   assert.equal(await fallback.locator('a').count(),1,id);
   assert.equal(await art.locator('img').count(),0,id);
   assert.equal(await body.locator('[data-item-icon-links]').count(),0,id);
   const [named,requirement,element]=namedSocketHistory[id];
   const stats=socket.locator(':scope > [data-current-socket-ring-native]');
   assert.deepEqual(await hrefs(stats.locator('a')),[
    ...(requirement?['https://poe2db.tw/us/'+requirement+'#:~:text=ItemFoundRarityIncrease']:[]),
    'https://poe2k.com/db/uniques/'+named,
   ],id+' separately attributed current stats and equip');
   const history=socket.locator(':scope > [data-socket-ring-history]');
   assert.equal(await history.count(),1);
   assert.equal(await history.getAttribute('open'),null,id+' history starts collapsed');
   assert.deepEqual(await hrefs(history.locator('a')),[
    'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Sekhema%27s%20Resolve%20Unique%20Rings',
    '#item='+encodeURIComponent('unique:sekhema-s-resolve-'+element+':regular'),
   ],id+' exact official rename source and predecessor');
   assert.equal(await review.getByText('Compatible Jewels',{exact:true}).count(),0,id+' redundant socket summary stays removed');
  }else{
   await review.waitFor({timeout:24000});
   for(const {row:[label,val,href]} of row.rows){
   const dt=review.locator('dt').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')});
   if(await dt.count()){
    assert.equal(await dt.count(),1,label);const dd=dt.locator('xpath=following-sibling::dd[1]');
    assert.equal((await dd.innerText()).split('PoE2DB')[0].trim(),val,id+': '+label);assert.equal(await dd.getByRole('link').getAttribute('href'),href);
   }else{
    assert.equal(await review.getByText(label+': '+val,{exact:true}).count(),1,id+': '+label);
    assert.ok(await review.locator('a[href="'+href+'"]').count(),id+' exact current link');
   }
  }
  }
  if(id==='unique:eshtera-s-path:regular'){
   const stats=body.locator('[data-current-socket-ring-native]');
   assert.equal(await stats.locator('[data-socket-ring-equip-hold]').innerText(),'Tooltips show level 40. The level needed to equip this ring is unconfirmed.');
   assert.equal(await stats.locator('.item-detail-requirements').count(),0,'displayed level is not a verified equip gate');
  }else if(movedSockets[id]){
   const stats=body.locator('[data-current-socket-ring-native]');
   assert.match(await stats.locator('.item-detail-requirements').innerText(),/^Equip requirements: level 40/);
   assert.equal(await stats.locator('[data-socket-ring-equip-hold]').count(),0);
  }
  if(id==='unique:blackflame:regular')assert.match(await body.innerText(),/Fire damage enemies take from hits/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS',e,width,id);
 }finally{await p.close();}
}}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
