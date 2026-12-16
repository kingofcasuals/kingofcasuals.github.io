'use strict';
const data=require('../docs/poe2/data/item-current-armour-reconstructed.json');
const frozen=require('../docs/poe2/data/item-current-armour-profiles-v2.json');
// These two manually reviewed helmet roll labels have no authored row-pair
// because their selected ranges are sourced from the dedicated display list.
const exactHelmet={
 'unique:corona-of-the-red-sun:regular':{
  'Maximum Life +60–80':'+(60–80) to maximum Life',
  'Fire Resistance +20–25%':'+(20–25)% to Fire Resistance'
 }
};
async function assertReviewedArmourProjection(A,body,item,old){
 if(!old?.length)return old;
 const isNext=Boolean(data[item.id]);
 const proof=data[item.id]||frozen[item.id];
 if(!proof)return old;
 const mapped=new Map((proof.reviewed_display||proof.replace_reviewed||[]).filter(x=>!x.remaining_note).map(x=>[
  x.original.slice(0,2).join(': '),x.replacement.replace(/([0-9])-([0-9])/g,'$1–$2')
 ]));
 for(const [k,v] of Object.entries(exactHelmet[item.id]||{}))mapped.set(k,v);
 const tested=old.filter(x=>mapped.has(x));
 if(!tested.length)return old;
 const typed=body.locator(isNext?'[data-current-armour-next]':'[data-current-armour-v2]');
 await typed.waitFor();
 A.equal(await typed.getByRole('link',{name:'Item tooltip (1.0.0b) ↗',exact:true}).getAttribute('href'),proof.source,item.name);
 const oldPanel=body.locator('[data-unique-roll-source]');
 for(const x of tested){
  const text=mapped.get(x);
  A.ok(proof.explicit_modifiers.map(s=>s.replace(/([0-9])-([0-9])/g,'$1–$2')).includes(text),item.name+' native evidence '+x);
  A.equal(await typed.getByText(text,{exact:true}).count(),1,item.name+' current '+x);
  A.equal(await oldPanel.getByText(x,{exact:true}).count(),0,item.name+' duplicate '+x);
 }
 if(tested.length===old.length&&item.id in exactHelmet){
  A.equal(await oldPanel.getByRole('link').getAttribute('href'),item.poe2db,item.name+' current corroboration');
  A.equal(await oldPanel.locator('li').count(),0,item.name+' repeated old rolls');
 }
 return old.filter(x=>!mapped.has(x));
}
module.exports={assertReviewedArmourProjection};
