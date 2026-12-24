'use strict';
const A=require('node:assert/strict'),{createHash}=require('node:crypto');
const pack=require('../docs/poe2/data/named-upgrade-variants-101.json');
const groups=pack.groups;
const NEW=305,PRIOR=1942,OLD_CURRENT=1919,HISTORICAL=23,CURRENT=OLD_CURRENT+NEW,TOTAL=PRIOR+NEW;
A.equal(pack.schema,1);A.equal(pack.version,'1.0.1');A.equal(pack.snapshot,'320dfed2fa05');A.equal(groups.length,NEW);
A.equal(groups.reduce((n,g)=>n+g.outcomes.length,0),337);
const ids=new Set(groups.map(g=>g.id));A.equal(ids.size,NEW);
const digest=rows=>createHash('sha256').update(rows.map(r=>r.id).sort().join('\n')).digest('hex');
function assertFixedUpgradeIndex(rows){
 const byId=new Map(rows.map(r=>[r.id,r]));
 A.equal(rows.length,TOTAL);A.equal(byId.size,TOTAL);
 const upgraded=rows.filter(r=>r.named_upgrade_of);A.deepEqual(upgraded.map(r=>r.id).sort(),[...ids].sort());
 const old=rows.filter(r=>!ids.has(r.id)),archive=old.filter(r=>r.historical_identity),current=old.filter(r=>!r.historical_identity);
 A.equal(old.length,PRIOR);A.equal(archive.length,HISTORICAL);A.equal(current.length,OLD_CURRENT);
 const dreamer=byId.get('unique:dreamer-s-benediction:regular');
 A.deepEqual([dreamer.name,dreamer.kind,dreamer.slot,dreamer.variant,dreamer.change_evidence],["Dreamer's Benediction",'unique','Gloves','regular','no_documented_change']);
 A.equal(dreamer.historical_identity,undefined);A.deepEqual(dreamer.thumbnail,{image:'https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/HandOfTheLords.webp',width:212,height:212,badge:''});
 const legacyIds=['unique:forgotten-by-time:regular','unique:the-remembered-tales:regular'];
 const heroic=byId.get('unique:heroic-tragedy:regular');A.equal(heroic.historical_identity,undefined);
 for(const id of legacyIds){const r=byId.get(id);A.equal(r.historical_identity,true);A.equal(r.historical_disabled_101,true);A.equal(r.thumbnail,undefined);}
 const specialIds={'unique:demigod-s-virtue:regular':'race_prize','unique:the-dancing-dervish:regular':'drop_disabled_report'};
 for(const [id,type] of Object.entries(specialIds)){const r=byId.get(id);A.equal(r.historical_identity,true);A.equal(r.historical_special_lookup,type);A.equal(r.thumbnail,undefined);A.equal(r.historical_disabled_101,undefined);A.equal(r.equip_hint,undefined);}
 const baseline=old.filter(r=>r.id!=='unique:dreamer-s-benediction:regular'&&!legacyIds.includes(r.id)&&!Object.hasOwn(specialIds,r.id));
 A.equal(digest(baseline),'73c1c173e91491782e8e088c6b18b78036b5289a08b1556f3a5cd68703fad4f4');
 A.equal(digest(baseline.filter(r=>r.historical_identity||r.id===heroic.id)),'03511a55e72f39ebcf2576387ad2a20194c771111b97a1481ad07941f0c679bd');
 A.equal(digest(baseline.filter(r=>!r.historical_identity&&r.id!==heroic.id)),'2518dc61c86a41553edcb149e6019299a61ae998c88601b2c4446ee87bdbcccd');
 A.ok(byId.get('unique:the-splinter-of-lorrata:regular').aliases.includes('Splinter of Lorrata'));
 A.ok(byId.get('unique:vow-of-noama:regular').aliases.includes('Vow of Naoma'));
 for(const g of groups){
  const r=byId.get(g.id),p=byId.get(g.regular_id);
  A.ok(r&&p,g.id);
  A.deepEqual([r.name,r.slot,r.kind,r.variant,r.named_upgrade_of],[p.name,p.slot,'unique',g.variant,p.id]);
  A.equal(p.variant,'regular');A.equal(r.historical_identity,undefined);A.equal(r.thumbnail,undefined);
  A.equal(r.equip_hint,undefined);A.equal(r.ledger_ids,undefined);
  A.ok(!p.historical_identity&&!p.renamed_to&&!p.withdrawn_filter_notice,g.id);
 }
 for(const id of ['unique:aerisvane-s-wings:runemastered','unique:aerisvane-s-wings:regular','unique:horror-s-flight:runeforged','unique:geofri-s-sanctuary:runemastered','unique:the-wailing-wall:runemastered'])A.equal(byId.has(id),false,id);
}
module.exports={assertFixedUpgradeIndex,CURRENT,HISTORICAL,TOTAL};
