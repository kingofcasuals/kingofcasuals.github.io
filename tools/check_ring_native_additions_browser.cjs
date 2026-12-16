'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[e],base=new URL('/',process.argv[2]).href, width=Number(process.argv[3])||390;
const rows=require('../docs/poe2/data/item-current-ring-native21.json').rows;
const migrated={
 'unique:death-rush:regular':{
  effects:['Leech 5% of Physical Attack Damage as Life','You gain Onslaught for 4 seconds on Kill'],
  links:['https://vaal.tools/uniques/death_rush/','https://poe2k.com/db/uniques/death-rush'],level:26,
 },
 'unique:seed-of-cataclysm:regular':{
  effects:['5% reduced Critical Spell Damage Bonus per Critical Hit you’ve dealt with Spells Recently','15–30% chance for Spell Damage with Critical Hits to be Lucky'],
  links:['https://vaal.tools/uniques/seed_of_cataclysm/','https://poe2k.com/db/uniques/seed-of-cataclysm'],level:null,
 },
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
   assert.equal(row.rows.length,native.effects.length,id+' every previous fact covered');
   const typed=body.locator('[data-named-ring-native]');await typed.waitFor({timeout:24000});
   assert.equal(await review.count(),0,id+' redundant summary stays removed');
   const explicit=typed.getByRole('heading',{name:'Unique modifiers',exact:true}).locator('+ ul');
   for(const text of native.effects)assert.equal(await explicit.getByText(text,{exact:true}).count(),1,id+': '+text);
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
   assert.deepEqual(await socket.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[primary,corroboration],id);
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
   assert.match(await body.innerText(),/current Sapphire-jewel variant[\s\S]*40/);
   assert.ok(await body.locator('a[href="https://vaal.tools/uniques/eshtera_s_path/"]').count());
  }
  if(id==='unique:blackflame:regular')assert.match(await body.innerText(),/Fire damage enemies take from hits/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS',e,width,id);
 }finally{await p.close();}
}}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
