'use strict';
const assert=require('node:assert/strict');
const cases={
 'unique:bijouborne:regular':['bijouborne','double-belt',true],
 'unique:cat-o-nine-tails:regular':['cat_o_nine_tails','utility-belt',false],
 'unique:darkness-enthroned:regular':['darkness_enthroned','fine-belt',false],
 'unique:ingenuity:regular':['ingenuity','utility-belt',false],
 'unique:mageblood:regular':['mageblood','utility-belt',false],
 'unique:soul-tether:regular':['soul_tether','long-belt',false],
 'unique:the-gnashing-sash:regular':['the_gnashing_sash','wide-belt',true],
 'unique:waistgate:regular':['waistgate','heavy-belt',false],
 'unique:zerphi-s-genesis:regular':['zerphi_s_genesis','heavy-belt',true],
};
async function assertNamedBeltSlots(pane,id){
 const [slug,,typed]=cases[id],row=pane.locator('[data-current-named-belt-slots]');
 await row.waitFor({timeout:12000});
 assert.equal(await row.count(),1,id);
 assert.equal(await row.evaluate(x=>x.firstChild.textContent.trim()),'Built-in Charm Slots: 1–2.',id);
 assert.equal(await row.getByRole('link',{name:'1.0 belt implicit change ↗'}).getAttribute('href'),
  'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts',id);
 const namedHref='https://vaal.tools/uniques/'+slug+'/';
 if(['unique:cat-o-nine-tails:regular','unique:ingenuity:regular'].includes(id)){
  // Ingenuity's exact item source is already mounted in the equip proof.
  // Only Cat O' Nine Tails has a separate named citation outside that proof.
  const outside=id==='unique:cat-o-nine-tails:regular'?1:0;
  assert.equal(await pane.locator('a[href="'+namedHref+'"]:not([data-unique-verified-level] a)').count(),outside,id+' named sources outside equip proof');
  const equip=pane.locator('[data-unique-verified-level]');
  assert.equal(await equip.count(),1,id+' one exact level proof');
  assert.match(await equip.innerText(),/^Required level: 55\b/);
  assert.equal(await equip.locator('a[href="'+namedHref+'"]').count(),1,id+' one named equip source');
 }else{
  assert.equal(await pane.locator('a[href="'+namedHref+'"]').count(),1,id+' one exact named source');
 }
 assert.equal(await row.evaluate(x=>!!x.closest('[data-current-projected-tooltip]')),typed,id);
 assert.equal(await pane.getByText('Base Charm Slots: 1–3',{exact:true}).count(),0,id);
 const archiveSlug=id==='unique:zerphi-s-genesis:regular'?'zerphis-genesis':slug.replaceAll('_','-');
 for(const host of ['https://exiledb.com/uniques/','https://pathofmuffins.com/uniques/']){
  const href=host+archiveSlug;
  assert.equal(await pane.locator('[data-item-historical-source-block] a[href="'+href+'"]').count(),1,id);
  assert.equal(await row.locator('a[href="'+href+'"]').count(),0,id);
 }
 assert.doesNotMatch(await row.innerText(),/1–3|total|Flask Slots|chance|older copies|Require/i,id);
 if(id==='unique:bijouborne:regular'){
  assert.equal(await pane.locator('[data-item-weapon-native] li').getByText('+2 Charm Slots',{exact:true}).count(),1);
  assert.equal(await row.getByText('+2 Charm Slots',{exact:false}).count(),0);
 }
 return row;
}
module.exports={cases,assertNamedBeltSlots};
