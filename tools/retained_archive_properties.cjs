'use strict';
const assert=require('node:assert/strict');
const snapshot=require('./retained_archive_properties.json');

// Frozen from guide-source #382. Each slot maps exact IDs to a source slug
// and the ordered [label, value] tuples that the catalogue already showed.
// New item IDs and new, distinct lines are independently verified by their
// category tests. These original lines must survive with their source/order.
function assertRetained(items,properties){
 const expectedIds=new Set();
 const profiles=require('../docs/poe2/data/item-current-unique-profiles.json');
 const art=require('../docs/poe2/data/item-catalogue-unique-art.json');
 for(const [slot,records] of Object.entries(snapshot.slots)){
  for(const [id,[slug,lines]] of Object.entries(records)){
   assert.ok(!expectedIds.has(id),'Duplicate fixture ID: '+id);
   expectedIds.add(id);
   const row=items[id];
   assert.ok(row,'Missing original record: '+id);
   assert.deepEqual([row.kind,row.variant,row.slot,row.change_evidence],['unique','regular',slot,'no_documented_change'],id);
   if(id==='unique:crown-of-the-victor:regular'){
    // The original rarity roll moved to the exact regular current profile; don't
    // keep a second public copy of the same row just to satisfy this snapshot.
    assert.deepEqual(lines,[['Item rarity','10–15% increased']]);
    assert.equal(art[id].source,snapshot.sourcePrefix+slug);
    assert.equal(properties[id],undefined,'Do not duplicate Crown’s current stats');
    assert.deepEqual(profiles[id].stats.filter(([key])=>key==='Item rarity'),[[lines[0][0],lines[0][1]+' rarity of items found']]);
    continue;
   }
   assert.ok(Array.isArray(properties[id]),'Missing original properties: '+id);
   const actual=properties[id].map(tuple=>JSON.stringify(tuple));
   let previous=-1;
   for(const [label,value] of lines){
    const expected=JSON.stringify([label,value,snapshot.sourcePrefix+slug]);
    const index=actual.indexOf(expected);
    assert.ok(index!==-1,id+' missing or changed: '+label+' / '+value);
    assert.equal(actual.lastIndexOf(expected),index,id+' repeated: '+label+' / '+value);
    assert.ok(index>previous,id+' original order changed: '+label);
    previous=index;
   }
  }
 }
 const samples=ids=>ids.map(id=>{
  assert.ok(expectedIds.has(id),'Unknown browser sample: '+id);
  return [id,items[id]];
 });
 return {samples:samples(snapshot.legacySamples),moreSamples:samples(snapshot.additionalSamples)};
}

if(require.main===module){
 const items=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
 const props=require('../docs/poe2/data/item-properties-1.0.json');
 const coil='unique:lightning-coil:regular', queen='unique:queen-of-the-forest:regular';
 const spare='unique:fixture-additional-body-armour:regular';
 const verify=(mutate,error)=>{
  const records=structuredClone(items),properties=structuredClone(props);
  mutate(records,properties);
  if(error)assert.throws(()=>assertRetained(records,properties),error);
  else assertRetained(records,properties);
 };
 assertRetained(items,props);
 verify((r,p)=>{
  r[spare]=structuredClone(r[coil]);
  p[spare]=[['New Armour','20–30','https://poe2db.tw/us/New_Armour']];
  p[coil].push(...Array.from({length:4},(_x,i)=>['Added line '+i,'1–2','https://poe2db.tw/us/Lightning_Coil']));
 });
 verify((_r,p)=>{p[coil][0][1]='10–20% increased';},/missing or changed/);
 verify((_r,p)=>{p[coil][0][2]='https://poe2db.tw/us/Wrong';},/missing or changed/);
 verify((_r,p)=>{p[queen].push(p[coil].shift());},/missing or changed/);
 verify((r,p)=>{r[spare]=r[coil];p[spare]=p[coil];delete r[coil];delete p[coil];},/Missing original record/);
 verify((_r,p)=>{p[coil].push(p[coil][0]);},/repeated/);
 verify((_r,p)=>{[p[coil][0],p[coil][1]]=[p[coil][1],p[coil][0]];},/original order changed/);
 console.log('PASS: additions allowed; six value/source/removal/identity/duplication/order mutations rejected.');
}
module.exports={assertRetained};
