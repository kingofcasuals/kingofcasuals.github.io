'use strict';
const assert=require('node:assert/strict');
const cases={
 'unique:berek-s-grip:regular':["Berek's Grip",'grip','Cold and Lightning','Dexterity and Intelligence','Hits against you have 35–50% reduced Critical Hit Chance while you are Chilled','Shocked'],
 'unique:berek-s-pass:regular':["Berek's Pass",'pass','Fire and Cold','Strength and Intelligence','Regenerate 1–2% of maximum Life per second while you are Ignited','Chilled'],
 'unique:berek-s-respite:regular':["Berek's Respite",'respite','Fire and Lightning','Strength and Dexterity','15–25% increased Critical Damage Bonus while you are Shocked','Ignited'],
};
async function assertNamedBerekRing(pane,id){
 const [name,slug,pair,attributes,effect,ground]=cases[id];
 const now=pane.locator('[data-named-ring-native]');await now.waitFor();
 assert.equal(await now.locator('p').first().innerText(),'Two-Stone Ring',id);
 assert.equal(await now.locator('.item-detail-requirements').innerText(),'Equip requirements: level 42',id);
 assert.deepEqual(await now.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers'],id);
 assert.deepEqual(await now.locator('ul').nth(0).locator('li').allTextContents(),['+12–16% to '+pair+' Resistances'],id);
 assert.deepEqual(await now.locator('ul').nth(1).locator('li').allTextContents(),[
  '+10–20 to '+attributes,'+10–20% to '+pair+' Resistances',effect,
  'Wind Skills that can be boosted by Elemental Ground Surfaces count as boosted by '+ground+' Ground.',
 ],id);
 const links=[
  ['Named 1.0 item data ↗','https://vaal.tools/uniques/berek_s_'+slug+'/'],
  ['Second named item source ↗','https://poe2k.com/db/uniques/bereks-'+slug],
  ['Equip requirement source ↗','https://poe2db.tw/us/Bereks_'+slug[0].toUpperCase()+slug.slice(1)+'#:~:text='+ground+'GroundOnWindSkills'],
 ];
 assert.deepEqual(await now.locator('a').evaluateAll(a=>a.map(x=>[x.textContent,x.href])),links,id);
 assert.doesNotMatch(await now.innerText(),/standing in|create.{0,30}(Ground|surface)|for \d+ seconds|level (35|53)|added in 1\.0|\(1–2\)\.5/i,id);
 assert.equal(await pane.locator('[data-reviewed-properties] li,[data-reviewed-properties] dt').count(),0,id);
 assert.equal(await pane.getByText('Equip requirements: level 42',{exact:true}).count(),1,id);
 const history=pane.locator('details[data-item-older-sources][data-item-historical-source-block]');
 assert.equal(await history.count(),1,id);
 assert.equal(await history.locator('summary').innerText(),'Older sources (0.5.5)',id);
 assert.equal(await history.getAttribute('open'),null,id);
 assert.deepEqual(await history.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
  'https://exiledb.com/uniques/bereks-'+slug,'https://pathofmuffins.com/uniques/bereks-'+slug,
 ],id);
 assert.equal(await now.locator('a[href*="exiledb.com"],a[href*="pathofmuffins.com"]').count(),0);
}
module.exports={cases,assertNamedBerekRing};
