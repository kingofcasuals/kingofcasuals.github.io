'use strict';
const assert=require('node:assert/strict');
const fixtures={
 'unique:fixation-of-yix:regular':['Fixation of Yix','Stellar Amulet','fixation_of_yix','fixation-of-yix','Fixation_of_Yix','AllAttributes',24,'+5–7 to all Attributes',[
  '+100 to maximum Life','Allies in your Presence have 30–50% increased Critical Hit Chance','Allies in your Presence have 30–50% increased Critical Damage Bonus',
  'Allies in your Presence have 10–20% increased Attack Speed','Allies in your Presence have 10–20% increased Cast Speed','50% reduced Presence Area of Effect']],
 'unique:idol-of-uldurn:regular':['Idol of Uldurn','Crimson Amulet','idol_of_uldurn','idol-of-uldurn','Idol_of_Uldurn','Limit',24,'2–4 Life Regeneration per second',[
  '+60–80 to maximum Life','+10–20 to Dexterity','20–40% reduced Presence Area of Effect','10–15% increased Spirit','Skills have +1 to Limit']],
 'unique:strugglescream:regular':['Strugglescream','Stellar Amulet','strugglescream','strugglescream','Strugglescream','MultipleEnchantmentsAllowed',52,'+5–7 to all Attributes',[
  'Can have 3 additional Instilled Modifiers']],
};
async function assertConditionalAmulet(pane,id) {
 const [name,base,slug,alt,db,family,level,implicit,modifiers]=fixtures[id],stats=pane.locator('[data-named-amulet-native]');
 await stats.waitFor({timeout:18000});
 assert.equal(await stats.locator('p').first().innerText(),base,id);
 assert.equal(await stats.locator('.item-detail-requirements').innerText(),'Equip requirements: level '+level,id);
 assert.deepEqual(await stats.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers'],id);
 assert.deepEqual(await stats.locator('ul').nth(0).locator('li').allTextContents(),[implicit],id);
 assert.deepEqual(await stats.locator('ul').nth(1).locator('li').allTextContents(),modifiers,id);
 const vaal='https://vaal.tools/uniques/'+slug+'/';
 assert.deepEqual(await stats.locator(':scope > p a').evaluateAll(a=>a.map(x=>[x.textContent,x.href])),[
  ['Named 1.0 item data ↗',vaal],['Second named item source ↗','https://poe2k.com/db/uniques/'+alt],
  ['Equip requirement source ↗','https://poe2db.tw/us/'+db+'#:~:text='+family],
 ],id);
 assert.equal(await pane.locator('a[href="'+vaal+'"]').count(),1,id);
 assert.equal(await pane.locator('[data-reviewed-properties] dt,[data-reviewed-properties] li,[data-unique-verified-facts]').count(),0,id);
 const scopes=pane.locator('[data-current-accessory-base]');
 if(slug==='fixation_of_yix'){
  assert.equal(await scopes.locator('dt').innerText(),'Who gets the ally bonuses');
  assert.match(await scopes.locator('dd').innerText(),/Your minions and party allies can benefit while they are in your Presence. You do not count as your own ally/);
  assert.equal(await scopes.locator('a').getAttribute('href'),'https://vaal.tools/mechanics/allies/');
  assert.doesNotMatch(await stats.innerText(),/you gain (?:30|10)|guaranteed ally/i);
 }
 if(slug==='idol_of_uldurn'){
  const past=scopes.locator('[data-accessory-earlier-patch]');
  assert.equal(await past.getAttribute('open'),null);
  assert.equal(await past.locator('a').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Idol%20of%20Uldurn%20Unique%20Amulet%20now%20also');
  assert.match(await past.locator('p').textContent(),/added the reduced Presence area and increased Spirit modifiers in 0\.5\.0/);
  assert.match(await scopes.innerText(),/raises that limit by one[\s\S]*does not give you an extra skill slot/);
  assert.doesNotMatch(await stats.innerText(),/grants a slot|new in 1\.0|Divine Orb/);
 }
 if(slug==='strugglescream'){
  const past=stats.locator('[data-named-amulet-instill-history]');
  assert.equal(await past.getAttribute('open'),null);
  assert.equal(await past.locator('a').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Strugglescream%20now%20has');
  assert.match(await past.locator('p').textContent(),/additional Instilled modifiers from 2 to 3/);
  assert.doesNotMatch(await stats.innerText(),/total|guaranteed|odds|new in 1\.0/i);
  const acquisition=pane.locator('[data-item-acquisition]');
  assert.equal(await acquisition.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Strugglescream#:~:text=Dropped%20by');
  assert.match(await acquisition.innerText(),/Delirium: Can drop from Kosis, The Revelation/);
  const official=pane.locator('[data-item-official-changes]');
  assert.match(await official.innerText(),/turn it from a Unique into a Rare[\s\S]*did not give the odds/);
 }
 return stats;
}
module.exports={fixtures,assertConditionalAmulet};
