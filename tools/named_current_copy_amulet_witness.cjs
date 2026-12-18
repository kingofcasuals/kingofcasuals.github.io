'use strict';
const assert=require('node:assert/strict');
const fixtures={
 'unique:carnage-heart:regular':['Carnage Heart','Amber Amulet','carnage_heart','carnage-heart','Carnage_Heart','Strength',8,'+10–15 to Strength',
  ['20% reduced maximum Life','+10–20 to all Attributes','+10–20% to all Elemental Resistances','Leech 25% of Physical Attack Damage as Life','50% increased Damage while Leeching'],[],
  'Carnage%20Heart',['Increased amount of Life leeched','Damage while leeching'],['100–200%','25–50%']],
 'unique:hinekora-s-sight:regular':["Hinekora's Sight",'Stellar Amulet','hinekora_s_sight','hinekoras-sight','Hinekoras_Sight','AllAttributes',24,'+5–7 to all Attributes',
  ['+500–1,000 to Accuracy Rating','+500–1,000 to Evasion Rating','Cannot be Blinded','Inevitable Attack Critical Hits'],[],
  'Hinekora%27s%20Sight',['Accuracy rating','Evasion rating'],['300–600 rating','300–600 rating']],
 'unique:surefooted-sigil:regular':['Surefooted Sigil','Jade Amulet','surefooted_sigil','surefooted-sigil','Surefooted_Sigil','Dexterity',8,'+10–15 to Dexterity',
  ['+40–60 to maximum Life','+10–15 to Dexterity','+1 metre to Dodge Roll distance','50% increased Evasion Rating if you’ve Dodge Rolled Recently','Skills which leap into the air grant Agility when you land'],[],
  'Surefooted%20Sigil',['Dexterity'],['5–15 points']],
 'unique:ligurium-talisman:regular':['Ligurium Talisman','Lapis Amulet','ligurium_talisman','ligurium-talisman','Ligurium_Talisman','LifeRegeneration',35,'+10–15 to Intelligence',
  ['+30–40 to maximum Energy Shield','+30–35 to Spirit','+20–30 to Intelligence','Life Regeneration is applied to Energy Shield instead'],['Self Sacrifice']],
};
async function assertCurrentCopyAmulet(pane,id){
 const [name,base,slug,alt,db,family,gate,built,effects,grants,old,oldLabels,oldValues]=fixtures[id];
 const stats=pane.locator('[data-named-amulet-native]');await stats.waitFor({timeout:18000});
 assert.equal(await stats.locator('p').first().innerText(),base,id);
 assert.equal(await stats.locator('.item-detail-requirements').innerText(),'Equip requirements: level '+gate,id);
 const groups=[['Built-in modifier',[built]],['Unique modifiers',effects],...(grants.length?[['Granted skill',grants]]:[])];
 assert.deepEqual(await stats.locator('h5').allTextContents(),groups.map(x=>x[0]),id);
 for(const [heading,lines] of groups)
  assert.deepEqual(await stats.getByRole('heading',{name:heading,exact:true}).locator('+ ul li').allTextContents(),lines,id);
 const exact='https://vaal.tools/uniques/'+slug+'/';
 assert.deepEqual(await stats.locator('a').evaluateAll(a=>a.map(x=>[x.textContent,x.href])),[
  ['Named 1.0 item data ↗',exact],['Second named item source ↗','https://poe2k.com/db/uniques/'+alt],
  ['Equip requirement source ↗','https://poe2db.tw/us/'+db+'#:~:text='+family],
  ...(id==='unique:surefooted-sigil:regular'?[['Agility game data ↗','https://vaal.tools/mechanics/agility/']]:[]),
 ],id);
 assert.equal(await pane.locator('a[href="'+exact+'"]').count(),1,id);
 assert.equal(await pane.locator('[data-reviewed-properties] dt,[data-reviewed-properties] li,[data-unique-verified-facts]').count(),0,id);
 assert.doesNotMatch(await stats.innerText(),/300–600|100–200%|Future-Past|Level \d+ Self Sacrifice|Divine Orb|Agility lasts/i,id);
 const archive=pane.locator('[data-item-before-comparison]');
 if(old){
  assert.equal(await archive.getAttribute('open'),null,id);
  assert.deepEqual(await archive.locator('dt').allTextContents(),oldLabels,id);
  assert.deepEqual(await archive.locator('dd').evaluateAll(a=>a.map(x=>x.firstChild.textContent.trim())),oldValues,id);
  assert.equal(await archive.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text='+old,id);
 }else assert.equal(await archive.count(),0,id);
 const all=await pane.innerText();
 if(id==='unique:carnage-heart:regular')assert.match(all,/25% Physical Attack Damage leech is on new copies only[\s\S]*replaces the old increased amount of Life Leeched modifier/);
 if(id==='unique:hinekora-s-sight:regular'){
  assert.match(all,/New copies trade Future-Past for Inevitable Attack Critical Hits/);
  const scope=pane.locator('[data-current-named-amulet-keyword="inevitable_attack_crits"]');
  assert.match(await scope.innerText(),/attack hit can crit but doesn’t[\s\S]*Each extra roll gives that hit 50% less Critical Damage Bonus/);
  assert.equal(await scope.locator('a[href="https://vaal.tools/mechanics/inevitable_critical_hits/"]').count(),1);
 }
 if(id==='unique:surefooted-sigil:regular'){
  assert.match(all,/last 4 seconds here[\s\S]*not a duration for Agility/i);
  assert.match(all,/A Divine Orb can update Dexterity on existing copies/);
  const agility=stats.locator('[data-surefooted-agility]');
  assert.match(await agility.innerText(),/Land after a leaping skill to gain Agility.*benefits of Sprinting until you move 6 metres/);
  assert.equal(await agility.getByRole('link').getAttribute('href'),'https://vaal.tools/mechanics/agility/');
 }
 if(id==='unique:ligurium-talisman:regular'){
  assert.match(all,/Existing copies do not gain Self Sacrifice/);
  assert.match(all,/passive Life Regeneration applying to Energy Shield is a separate effect/i);
  const timing=stats.locator('[data-ligurium-self-sacrifice]');
  assert.match(await timing.innerText(),/Self Sacrifice spends 20% of your maximum Life and recovers Energy Shield over 4 seconds/);
  assert.equal(await timing.locator('a').count(),0);
  assert.equal(await pane.locator('a[href="https://vaal.tools/skills/self_sacrifice/"]').count(),1);
 }
 return stats;
}
module.exports={fixtures,assertCurrentCopyAmulet};
