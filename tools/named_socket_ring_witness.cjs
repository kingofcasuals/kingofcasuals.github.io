'use strict';
const assert=require('node:assert/strict');
const cases={
 'unique:eshtera-s-path:regular':["Eshtera's Path",'Sapphire','Fire and Cold','Lightning','eshtera_s_path','eshteras-path','Eshteras_Path','Cold',false,'https://exilenexus.com/poe2/uniques/eshteras-path'],
 'unique:safrin-s-resolve:regular':["Safrin's Resolve",'Ruby','Cold and Lightning','Fire','safrin_s_resolve','safrins-resolve','Safrins_Resolve','Fire',true,'https://exilenexus.com/poe2/uniques/safrins-resolve'],
 'unique:zaida-s-longevity:regular':["Zaida's Longevity",'Emerald','Fire and Lightning','Cold','zaida_s_longevity','zaidas-longevity','Zaidas_Longevity','Lightning',true,'https://poe2db.tw/us/Equipment#:~:text=Zaida%27s%20Longevity%20Ring'],
};
async function assertSocketRingProfile(pane,id){
 const [name,jewel,pair,trigger,vaal,slug,db,ancestor,equip,second]=cases[id];
 const current=pane.locator('[data-current-named-ring-socket]'), stats=current.locator('[data-current-socket-ring-native]');
 await stats.waitFor();assert.equal(await current.count(),1,id);
 assert.equal(await current.getByRole('heading',{name:'Jewel socket',exact:true}).count(),1,id);
 assert.equal(await current.locator('p').first().innerText(),'1 Jewel Socket · '+jewel+' Jewels only',id);
 assert.equal(await stats.getByRole('heading',{name:'Current item stats',exact:true}).count(),1,id);
 assert.equal(await stats.locator('p').first().innerText(),'1.0.0b · Ring',id);
 assert.deepEqual(await stats.locator('[data-socket-ring-modifiers] li').allTextContents(),[
  '+5–10% to '+pair+' Resistances per equipped item with a '+trigger+' Resistance modifier',
  '10–20% increased Rarity of Items found','+10–20 to all Attributes',
 ],id);
 const exact='https://vaal.tools/uniques/'+vaal+'/';
 assert.deepEqual(await current.locator(':scope > p a').evaluateAll(a=>a.map(x=>x.href)),[exact,second],id);
 assert.equal(await pane.locator('a[href="'+exact+'"]').count(),1,id+' no duplicate named links');
 assert.equal(await stats.getByRole('link',{name:'Second named stats source ↗'}).getAttribute('href'),'https://poe2k.com/db/uniques/'+slug,id);
 const hold=stats.locator('[data-socket-ring-equip-hold]'),gate=stats.locator('.item-detail-requirements');
 if(equip){
  assert.equal(await gate.evaluate(x=>x.firstChild.textContent.trim()),'Equip requirements: level 40 ·',id);
  assert.equal(await gate.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+db+'#:~:text=ItemFoundRarityIncrease',id);
  assert.equal(await hold.count(),0,id);
 }else{
  assert.equal(await hold.innerText(),'The named tooltips display level 40. The effective equip requirement is not independently verified.',id);
  assert.equal(await gate.count(),0,id);
 }
 const review=pane.locator('[data-reviewed-properties]');
 assert.equal(await review.locator('li,dt').count(),0,id);
 assert.equal(await review.evaluate(el=>el.previousElementSibling?.hasAttribute('data-current-named-ring-socket')),true,id);
 const acquire=review.locator('[data-item-acquisition]');
 assert.equal(await acquire.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+db+'#:~:text=Dropped%20by',id);
 assert.match(await acquire.innerText(),/Trial of the Sekhemas: Can drop from Zarokh, the Temporal with The Burden of Leadership applied\./,id);
 assert.doesNotMatch(await stats.innerText(),/unaffected by Area Penalties|1\.0 patch notes|chance to drop|Jewels only|level 1\b/i,id);
 const past=current.locator('[data-socket-ring-history]');
 const legacy="Sekhema's Resolve "+ancestor;
 assert.equal(await past.getAttribute('open'),null,id);
 assert.equal(await past.locator('summary').innerText(),'Earlier version: '+legacy,id);
 assert.deepEqual(await past.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),[
  'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Sekhema%27s%20Resolve%20Unique%20Rings',
  '#item='+encodeURIComponent('unique:sekhema-s-resolve-'+ancestor.toLowerCase()+':regular'),
 ],id);
 assert.match(await past.locator('p').textContent(),/Existing copies did not get that change/);
 return current;
}
module.exports={cases,assertSocketRingProfile};
