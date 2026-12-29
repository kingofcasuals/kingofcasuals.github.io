'use strict';
const A=require('node:assert/strict'),{createHash}=require('node:crypto');
const pack=require('../docs/poe2/data/named-upgrade-variants-101.json');
const groups=pack.groups;
const NEW=305,PRIOR=1942,OLD_CURRENT=1919,HISTORICAL=26;
const CURRENT_CURRENCY={"currency:vaal-orb:regular":"cd45ec2dc9ada0192932c2edde8d72c2cf8c24c05ee8847f74e44ec12ce8028a","currency:orb-of-alchemy:regular":"ecf55f65626993249a0c430f57f35539126d3e297e39ef75f308d2a202f724dd","currency:regal-orb:regular":"31c95f13522fb4318bc5f0bf18c855c650b3c96dddbf2b8e86ccaa6b96aadd63","currency:orb-of-transmutation:regular":"8ff7db6983b2590d22c99c9a27f96444f1fe35d2dd08f7d984e93765f7596154","currency:orb-of-augmentation:regular":"449aacf9a81c99d41ee8536b959828b6cac0b4958bac7094b71a8244ba4cfc96","currency:exalted-orb:regular":"58eecb4c45acc128dacf0990d7fa66d069634f29e85150f4e78dd9c7698c3dcd","currency:chaos-orb:regular":"ccd7202de7dc17ca24c5cc1ee87a95ceb8e3134d511361668555ea612ba24d78","currency:divine-orb:regular":"87b8e8913165036b7779e85df8fb64b95c3abf49f3c8d45cb6960d8f02e18081","currency:lesser-jeweller-s-orb:regular":"b6fd9e21e2a3e72af9b3eb54905e20b77221bc8eb8256058ee45fffa63d69f45","currency:greater-jeweller-s-orb:regular":"c83e2d390e545611e0226578c78f73e749415bc7516314ca1c956ca6fa33252d","currency:perfect-jeweller-s-orb:regular":"a6d489567d42d34c8533a489f7e738e317dea7d04975bafaf6b95ff46afd2041"};
const TABLE_CURRENCY={"currency:artificer-s-orb:regular":["Artificer's Orb","Orb","c023ec440c5ff6cb36b2bed625e9f4fc0add30d12f1e7d3de948352f9f7472a0"],"currency:gemcutter-s-prism:regular":["Gemcutter's Prism","Stackable Currency","69779ea5f15411d077e0b599574f70abf24a57a8db2634b27a8f55e052e87091"],"currency:blacksmith-s-whetstone:regular":["Blacksmith's Whetstone","Stackable Currency","a1fd43128a804b4723a1bb30ab3568eca4974b4d9ed45ade8272e5bd2e90600d"],"currency:arcanist-s-etcher:regular":["Arcanist's Etcher","Stackable Currency","05985603c94bad9e4843b771ce71e4a373fafd2799abaa6315325b3132492e76"],"currency:armourer-s-scrap:regular":["Armourer's Scrap","Stackable Currency","960051b9e1fea11708146778abd7b3bb9891e2532ee7c5b7bc36b86ec569621e"],"currency:glassblower-s-bauble:regular":["Glassblower's Bauble","Stackable Currency","e10275d682c29ff76ead19d6d6e31a2aaaca2ad240ac5642ddea9389934e7f99"]};
const RENAMED_CURRENCY={"currency:sanguar-resin:regular":["Sanguar Resin","currency:crimson-copper:regular","Crimson Copper","d17389ae6faf147d246530e7434b811f64de6d2cd52136d8492462f9bf0b05be","dd2404da325ae06b006be82ef4f5e33ea0e1e33bc1236270a2098d7959530a1a"],"currency:sanguar-thread:regular":["Sanguar Thread","currency:crimson-leather:regular","Crimson Leather","4999b3b615a6c2ac7ee4090741502a26a63423fdd4035a086f07e2fb6b1f19f5","bff011dd105a32c7c87fe3a9c84217ae6592a2286457d094d254b488763d0126"],"currency:sanguar-oil:regular":["Sanguar Oil","currency:crimson-silver:regular","Crimson Silver","c8af23f4e35937c603a6b2d4d7a7b41c23d3532d1eb7bee8b192d136d807d3eb","d549e0541d82178cb420e18f2b05651b069d78f9894304a63f15426d9ffee562"]};
const CURRENT=OLD_CURRENT+NEW+17,TOTAL=PRIOR+NEW+20;
A.equal(pack.schema,1);A.equal(pack.version,'1.0.1');A.equal(pack.snapshot,'320dfed2fa05');A.equal(groups.length,NEW);
A.equal(groups.reduce((n,g)=>n+g.outcomes.length,0),337);
const ids=new Set(groups.map(g=>g.id));A.equal(ids.size,NEW);
const digest=rows=>createHash('sha256').update(rows.map(r=>r.id).sort().join('\n')).digest('hex');
function assertFixedUpgradeIndex(rows){
 const byId=new Map(rows.map(r=>[r.id,r]));
 A.equal(rows.length,TOTAL);A.equal(byId.size,TOTAL);
 const upgraded=rows.filter(r=>r.named_upgrade_of);A.deepEqual(upgraded.map(r=>r.id).sort(),[...ids].sort());
 const newCurrency=rows.filter(r=>Object.hasOwn(CURRENT_CURRENCY,r.id));
 A.equal(newCurrency.length,11);
 for(const [id,name] of [['currency:vaal-orb:regular','Vaal Orb'],['currency:orb-of-alchemy:regular','Orb of Alchemy'],['currency:regal-orb:regular','Regal Orb'],["currency:orb-of-transmutation:regular","Orb of Transmutation"],["currency:orb-of-augmentation:regular","Orb of Augmentation"],["currency:exalted-orb:regular","Exalted Orb"],["currency:chaos-orb:regular","Chaos Orb"],["currency:divine-orb:regular","Divine Orb"],["currency:lesser-jeweller-s-orb:regular","Lesser Jeweller's Orb"],["currency:greater-jeweller-s-orb:regular","Greater Jeweller's Orb"],["currency:perfect-jeweller-s-orb:regular","Perfect Jeweller's Orb"]]){
  const row=byId.get(id);A.deepEqual([row.name,row.kind,row.slot,row.variant,row.change_evidence,row.current_basic_currency_101],[name,'currency','Orb','regular','no_documented_change',true]);
  A.equal(row.detail.sha256,CURRENT_CURRENCY[id]);A.equal(row.historical_identity,undefined);A.equal(row.thumbnail,undefined);A.equal(row.ledger_ids,undefined);
  if(id.includes('-jeweller-s-orb:'))A.deepEqual(row.aliases,[name.replace('Jeweller','Jeweler')]);
 }
 for(const [id,[name,slot,sha]] of Object.entries(TABLE_CURRENCY)){
  const r=byId.get(id);A.ok(r,id);
  A.deepEqual([r.name,r.kind,r.slot,r.variant,r.change_evidence,r.current_basic_currency_101,r.detail.sha256],[name,'currency',slot,'regular','no_documented_change',true,sha]);
  for(const key of ['historical_identity','thumbnail','ledger_ids','named_upgrade_of','renamed_to'])A.equal(r[key],undefined,id+' '+key);
 }
 const formerCurrency=new Set();
 for(const [id,[name,formerId,formerName,oldSha,newSha]] of Object.entries(RENAMED_CURRENCY)){
  const r=byId.get(id),old=byId.get(formerId);formerCurrency.add(formerId);
  A.deepEqual([r.name,r.kind,r.slot,r.variant,r.current_currency_rename_100c,r.detail.sha256,r.aliases],[name,'currency','Stackable Currency','regular',true,newSha,[formerName]]);
  A.equal(r.historical_identity,undefined);A.equal(r.thumbnail,undefined);A.equal(r.ledger_ids,undefined);
  A.deepEqual([old.name,old.kind,old.slot,old.variant,old.former_currency_100c,old.historical_identity,old.detail.sha256],[formerName,'currency','Stackable Currency','regular',true,true,oldSha]);
  A.equal(old.thumbnail,undefined);A.deepEqual(old.filter_statuses,['new']);
 }
 const old=rows.filter(r=>!ids.has(r.id)&&!Object.hasOwn(CURRENT_CURRENCY,r.id)&&!Object.hasOwn(TABLE_CURRENCY,r.id)&&!Object.hasOwn(RENAMED_CURRENCY,r.id)),archive=old.filter(r=>r.historical_identity),current=old.filter(r=>!r.historical_identity);
 A.equal(old.length,PRIOR);A.equal(archive.length,HISTORICAL);A.equal(current.length,OLD_CURRENT-3);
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
 A.equal(digest(baseline.filter(r=>(r.historical_identity&&!formerCurrency.has(r.id))||r.id===heroic.id)),'03511a55e72f39ebcf2576387ad2a20194c771111b97a1481ad07941f0c679bd');
 A.equal(digest(baseline.filter(r=>(!r.historical_identity||formerCurrency.has(r.id))&&r.id!==heroic.id)),'2518dc61c86a41553edcb149e6019299a61ae998c88601b2c4446ee87bdbcccd');
 A.ok(byId.get('unique:the-splinter-of-lorrata:regular').aliases.includes('Splinter of Lorrata'));
 A.ok(byId.get('unique:vow-of-noama:regular').aliases.includes('Vow of Naoma'));
 for(const g of groups){
  const r=byId.get(g.id),p=byId.get(g.regular_id);
  A.ok(r&&p,g.id);
  A.deepEqual([r.name,r.slot,r.kind,r.variant,r.named_upgrade_of],[p.name,p.slot,'unique',g.variant,p.id]);
  A.equal(p.variant,'regular');A.equal(r.historical_identity,undefined);A.equal(r.thumbnail,undefined);
  A.equal(r.equip_hint,undefined);
  const launchPins={
   'unique:ab-aeterno:runemastered':'2b3baba4483651bcb0e83fc314f4e85fe18147b6131c9309eee213715b84b07b',
   'unique:solus-ipse:runemastered':'890b8d0f1fc22741aceea608c1e0893bb1f86505273e99656ddbc797f2ea009d',
   'unique:sine-aequo:runemastered':'10a5b21d052cb6c19606b084c7014e13ca50bca74da7a58ee871ebf888c5570c'
  };
  if(Object.hasOwn(launchPins,g.id)){
   A.equal(r.detail.sha256,launchPins[g.id]);
   A.deepEqual([r.change_evidence,r.item_coverage,r.ledger_ids],['documented_change','partial',['p100-gear-runemastered-ab-aeterno-solus-ipse-sine-aequo']]);
  }else A.equal(r.ledger_ids,undefined);
  A.ok(!p.historical_identity&&!p.renamed_to&&!p.withdrawn_filter_notice,g.id);
 }
 for(const id of ['unique:aerisvane-s-wings:runemastered','unique:aerisvane-s-wings:regular','unique:horror-s-flight:runeforged','unique:geofri-s-sanctuary:runemastered','unique:the-wailing-wall:runemastered'])A.equal(byId.has(id),false,id);
}
module.exports={assertFixedUpgradeIndex,CURRENT,HISTORICAL,TOTAL};
