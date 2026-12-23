'use strict';
const assert=require('node:assert/strict');
const data=[
 ['molten-tenet','Molten Tenet','Plate Belt','Molten_Tenet','molten-tenet','IncreasedPhysicalDamageReductionRating',24,'+140–180 to Armour',
  ['+10–20 to Strength','+25–50% to Fire Resistance','Gain 10% of Physical Damage as Extra Fire Damage','25–50% of Armour also applies to Fire Damage','Enemies in your Presence gain 10% of their Physical Damage as Extra Fire Damage','10% of Fire Damage prevented is Recouped as Life']],
 ['birthright-buckle','Birthright Buckle','Wide Belt','Birthright_Buckle','birthright-buckle','BeltFlaskChargesGained',14,'20–30% increased Flask Charges gained',
  ['+100–150 to Armour','10–15% reduced Flask Charges used','20–30% increased Flask Charges gained','Life Flasks used while on Low Life apply Recovery Instantly','Mana Flasks used while on Low Mana apply Recovery Instantly']],
 ['goregirdle','Goregirdle','Plate Belt','Goregirdle','goregirdle','IncreasedPhysicalDamageReductionRating',24,'+140–180 to Armour',
  ['+20–30 to Strength','10–20 Life Regeneration per second','Defend with 200% of Armour','Maximum Physical Damage Reduction is 50%']],
 ['shavronne-s-satchel',"Shavronne's Satchel",'Fine Belt','Shavronnes_Satchel','shavronnes-satchel','FlaskChargeGeneration',null,'Flasks gain 0.25–0.33 charges per second',
  ['20–30% reduced Flask Life Recovery rate','+20–30 to Intelligence','20–30% increased Flask Charges gained','Life Recovery from Flasks also applies to Energy Shield']],
];
const fixtures=Object.fromEntries(data.map(x=>['unique:'+x[0]+':regular',x]));
const official='https://pathofexile2.com/community/post/683/comment/1453#:~:text=';
async function assertNamedBeltProfile(pane,id){
 const [slug,name,base,db,alt,family,equip,implicit,native]=fixtures[id];
 const p=pane.locator('[data-current-projected-tooltip="1.0.0b"][data-current-named-belt-profile]');
 await p.waitFor();
 assert.equal(await p.locator('p').first().innerText(),'1.0.0b · '+base+' · Vaal item data ↗',id);
 assert.deepEqual(await p.locator('[data-item-weapon-implicit] li').allTextContents(),['Has 1–2 Charm Slots',implicit],id);
 assert.deepEqual(await p.locator('[data-item-weapon-native] li').allTextContents(),native,id);
 assert.deepEqual(await p.locator('a').evaluateAll(a=>a.map(x=>[x.textContent,x.href])),[
  ['Vaal item data ↗','https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/'],
  ['Second named stats source ↗','https://poe2k.com/db/uniques/'+alt],
  ['Normal base reference ↗','https://poe2db.tw/us/'+base.replace(' ','_')],
  [equip?'Equip requirement source ↗':'Effective modifier level source ↗','https://poe2db.tw/us/'+db+'#:~:text='+family],
  ...(id==='unique:shavronne-s-satchel:regular'?[
   ['Vaal named tooltip ↗','https://vaal.tools/uniques/shavronne_s_satchel/'],
   ['Mobalytics named tooltip ↗','https://mobalytics.gg/poe-2/database/belts/shavronnes-satchel'],
  ]:[]),
  ['Compare on PoE2DB ↗','https://poe2db.tw/us/'+db],
 ],id);
 const eq=p.locator('[data-item-weapon-equip]'), held=p.locator('[data-named-belt-equip-hold]');
 if(equip){
  assert.deepEqual(await eq.locator('dt,dd').allTextContents(),['Required level',String(equip)],id);
  assert.equal(await held.count(),0,id);
 }else{
  assert.equal(await eq.count(),0,id);
  assert.equal(await held.evaluate(el=>el.firstChild.textContent.trim()),'Named tooltips show Level 62. The ordinary Fine Belt drops at level 61. The raw data doesn’t confirm the equip level.',id);
  assert.deepEqual(await held.getByRole('link').evaluateAll(as=>as.map(a=>[a.textContent,a.href])),[
   ['Vaal named tooltip ↗','https://vaal.tools/uniques/shavronne_s_satchel/'],
   ['Mobalytics named tooltip ↗','https://mobalytics.gg/poe-2/database/belts/shavronnes-satchel'],
  ],id);
 }
 assert.doesNotMatch(await p.innerText(),/1–3 Charm Slots|No longer drops|Always take 50% less|recovers 20–30% less Life|0\.17 charges|Infernoclasp/i,id);
 assert.equal(await pane.locator('[data-unique-verified-facts],[data-reviewed-properties] dt,[data-reviewed-properties] li').count(),0,id);
 const archive=pane.locator('details[data-accessory-earlier-patch]');
 assert.equal(await archive.getAttribute('open'),null,id);
 assert.match(await archive.textContent(),/pre-1\.0 belt implicit range was 1–3 Charm Slots.*not the slots on every older copy/i,id);
 assert.deepEqual(await archive.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
  official+'Implicit%20Modifiers%20on%20Belts',...(equip?[]:[official+'The%20Fine%20Belt%20Implicit%20Modifier']),
 ],id);
 if(!equip)assert.match(await archive.textContent(),/changed from 0\.17 Flask Charges per second to 0\.25–0\.33 per second/);
 const scoped=pane.locator('[data-current-accessory-base]');
 if(slug==='birthright-buckle')assert.match(await scoped.innerText(),/35% of maximum Life or less.*35% of maximum Mana or less/);
 if(slug==='goregirdle')assert.match(await scoped.innerText(),/twice your Armour.*separate 50% cap/);
 if(slug==='shavronne-s-satchel')assert.match(await scoped.innerText(),/still applies to Life.*also applies to Energy Shield.*does not make Mana Flasks recover Energy Shield/);
 if(slug==='molten-tenet'){
  assert.match(await pane.innerText(),/obtainable again as Molten Tenet[\s\S]*Existing Infernoclasp copies do not receive the rework[\s\S]*Listed in 0\.5\.5 as Infernoclasp/);
  assert.equal(await pane.locator('[data-item-historical-source-block] a[href="https://exiledb.com/uniques/infernoclasp"]').count(),1);
 }
 return p;
}
module.exports={fixtures,assertNamedBeltProfile};
