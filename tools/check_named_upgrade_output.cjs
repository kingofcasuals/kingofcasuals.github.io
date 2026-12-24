'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {groups}=require('../docs/poe2/data/named-upgrade-variants-101.json');
const source=fs.readFileSync(require.resolve('../docs/poe2/item-catalogue.mjs'),'utf8');
const start=source.indexOf('function namedUpgradeOutputFacts('),end=source.indexOf('function renderNamedUpgrade(',start);
A.ok(start>=0&&end>start);
const {project,listed,baseBlock}=vm.runInNewContext(source.slice(start,end)+'\n({project:namedUpgradeOutputFacts,listed:listedNamedUpgradeModifiers,baseBlock:namedUpgradeBaseBlock})');
const weaponGroups=groups.filter(g=>['Bow','Crossbow','Sword','Mace','Dagger','Spear','Quarterstaff','Talisman','Wand','Focus','Shield'].includes(g.category));
function checkNamedUpgradeOutputProjection(groups,project){
 const plain=x=>JSON.parse(JSON.stringify(x));
 const all=groups.flatMap(g=>g.outcomes.map(o=>({g,o,f:plain(project(g,o))})));
 A.equal(groups.length,107);A.equal(all.length,130);
 A.equal(all.filter(x=>x.f.weapon.length).length,85);
 A.equal(all.filter(x=>x.g.category==='Shield').length,34);
 A.equal(all.filter(x=>x.g.category==='Focus').length,8);
 for(const {g,o,f} of all){
  A.doesNotMatch(JSON.stringify(f),/Weapon Implicit Hidden|granted_skill_level|no_reservation|\[[A-Za-z]+\|/);
  for(const x of f.grants)A.ok(['Raise Shield','Parry','Parry while dual wielding swords','Spear Throw'].includes(x));
  const empty={weapon:[],implicit:[],grants:[]};
  A.deepEqual(plain(project({...g,unique_id:-1},o)),empty);
  A.deepEqual(plain(project(g,{...o,output_base:{...o.output_base,id:-1}})),empty);
  A.deepEqual(plain(project(g,{...o,input_base:{...o.input_base,id:-1}})),empty);
  A.deepEqual(plain(project(g,{...o,outcome_id:'wrong'})),empty);
  // No input-base stat should survive when only input witnesses remain.
  A.deepEqual(plain(project(g,{...o,native:o.native.filter(n=>n?.base_item_id!==o.output_base.id),
    implicit:o.implicit.filter(n=>n.item_base_id!==o.output_base.id),
    inherent:o.inherent.filter(n=>n.item_base_id!==o.output_base.id)})),empty);
 }
 function one(id,outcome){const x=all.filter(x=>x.g.id===id&&x.o.outcome_id===outcome);A.equal(x.length,1,id);return x[0];}
 const q1=one('unique:quill-rain:runeforged','FourBowVerisium2a');
 const q2=one('unique:quill-rain:runeforged','FourBowVerisium2b');
 A.equal(q2.o.input_base.id,q1.o.output_base.id);
 A.deepEqual(q1.f,{weapon:['Base weapon damage: 30–56','Base attacks per second: 1.25','Base critical hit chance: 5%'],implicit:[],grants:[]});
 A.deepEqual(q2.f,{weapon:['Base weapon damage: 44–81','Base attacks per second: 1.4','Base critical hit chance: 5%'],implicit:['Projectiles have 50% chance for an additional Projectile when Forking'],grants:[]});
 const r1=one('unique:rampart-raptor:runeforged','FourCrossbowVerisium2a'),r2=one('unique:rampart-raptor:runemastered','FourCrossbowVerisium2b');
 A.equal(r2.o.input_base.id,r1.o.output_base.id);A.ok(r1.f.weapon.includes('Base reload time: 0.85 s'));A.ok(r2.f.weapon.includes('Base reload time: 0.6 s'));
 const a1=one('unique:agnar:runemastered','FourTwoHandSwordVerisium3a'),a2=one('unique:agnar:runemastered','FourTwoHandSwordVerisium3b'),a3=one('unique:agnar:runemastered','FourTwoHandSwordVerisium3c'),a4=one('unique:agnar:runemastered','FourTwoHandSwordVerisium3d');
 A.ok([a2,a3,a4].every(x=>x.o.input_base.id===a1.o.input_base.id));
 A.ok(a1.f.implicit.includes('All of this weapon’s base damage is Cold.'));
 A.ok(a2.f.implicit.includes('Fangs of Agnar inflicts Bleeding. Cold Damage also contributes to Bleeding Magnitude.'));
 A.ok(a3.f.implicit.includes('Your Sand Disks deal 25–35% more Damage against Frozen enemies'));
 A.equal(a4.f.implicit.length,1);A.doesNotMatch(JSON.stringify(a4.f),/Cold|Sand Disks/);
 const s3=one('unique:serle-s-grit:runeforged','FourOneHandMace14Verisium3'),s4=one('unique:serle-s-grit:runeforged','FourOneHandMace14Verisium4');
 A.ok(s3.f.weapon.includes('Base critical hit chance: 10%'));A.ok(!s3.f.implicit.some(x=>x.includes('Ward')));
 A.ok(s4.f.implicit.includes('+100–150 to maximum Runic Ward'));A.ok(s4.f.implicit.includes('Has 3 Sockets'));
 const u3=one('unique:runeseeker-s-call:runemastered','FourWandUnique2VerisiumUnique3');
 A.deepEqual(u3.f,{weapon:[],implicit:['+300 to maximum Runic Ward'],grants:[]});
 const matsya=one('unique:matsya:runeforged','FourQuarterstaffVerisium5');
 A.deepEqual(matsya.f.implicit,['50% of this weapon’s base damage is Cold.','50% of this weapon’s base damage is Lightning.']);
 const sky=one('unique:skysliver:runeforged','FourSpearVerisium4');
 A.ok(sky.f.weapon.includes('Base weapon damage: 0–133'));A.deepEqual(sky.f.grants,['Spear Throw']);
 const blue=one('unique:blue-tongue:runeforged','FourOneHandSwordVerisium1b');
 A.deepEqual(blue.f.grants,['Parry while dual wielding swords']);
 const sv2=one('unique:svalinn:runemastered','FourShieldStr9VerisiumUnique2'),sv3=one('unique:svalinn:runemastered','FourShieldStr9VerisiumUnique3');
 A.deepEqual(sv2.f.implicit,['Recover 15–25 Runic Ward when you Block']);A.deepEqual(sv2.f.grants,['Raise Shield']);
 A.deepEqual(sv3.f.grants,['Parry','Raise Shield']);A.deepEqual(sv3.f.implicit,[]);
 console.log('PASS all 130 exact output projections, 650 identity/input-isolation mutations, chain/parallel and grant negatives.');
}
checkNamedUpgradeOutputProjection(weaponGroups,project);
const plain=x=>JSON.parse(JSON.stringify(x));
function group(id){const g=groups.find(x=>x.id===id);A.ok(g,id);return g;}
function facts(id){const g=group(id);return g.outcomes.map(o=>plain(listed(g,o)));}
A.deepEqual(facts('unique:the-unleashed:runemastered'),[
 ['Immune to Curses','30–50% increased effect of Arcane Surge on you'],
 ['Immune to Curses','10–15% increased Energy Shield Recharge Rate'],
 ['Immune to Curses']]);
A.deepEqual(facts('unique:keeper-of-the-arc:runemastered'),[
 ['Has 3 Sockets'],['25–50% increased Runic Ward Regeneration Rate','+250 Intelligence Requirement','100% reduced Duration of Curses on you'],['Every 5 seconds, gain a Verisium Infusion']]);
A.deepEqual(facts('unique:eventide-petals:runemastered'),[
 ['+30–40 to maximum Runic Ward','+2–3% to Maximum Cold Resistance'],
 ['+30–40 to maximum Runic Ward','+1–2 to Level of all Cold Skills'],
 ['15–20% increased maximum Runic Ward']]);
A.deepEqual(facts('unique:waistgate:runemastered').map(lines=>lines.at(-1)),[
 '15–25% Life Recovery from Flasks also applies to Runic Ward','20–40% increased Runic Ward Regeneration Rate',
 'Runic Ward recovery can Overflow maximum Runic Ward','Flasks gain 0.5–1 charges per Second']);
for(const id of ['unique:the-unleashed:runemastered','unique:keeper-of-the-arc:runemastered','unique:eventide-petals:runemastered','unique:waistgate:runemastered']){
 const g=group(id);
 for(const o of g.outcomes){
  A.deepEqual(plain(listed(g,{...o,output_base:{...o.output_base,id:-1}})),[]);
  A.deepEqual(plain(listed({...g,unique_id:-1},o)),[]);
  if(Array.isArray(o.implicit))A.deepEqual(plain(listed(g,{...o,implicit:o.implicit.filter(x=>x.item_base_id!==o.output_base.id)})),[]);
  else A.deepEqual(plain(listed(g,{...o,bundle_output_implicits:undefined})),[]);
 }
}
A.equal(group('unique:seven-league-step:runemastered').outcomes[0].native.some(n=>n===null),true);
A.equal(group('unique:the-unleashed:runemastered').outcomes[0].implicit,null);
A.equal(group('unique:the-unleashed:runemastered').outcomes[0].inherent,null);
console.log('PASS exact armour/accesory separate modifier outcomes and null scope guards.');
// Independent exact expected output block, including nonuniform parallel options.
const blockExpected={"unique:aegis-aurora:runemastered":[null],"unique:alkem-eira:runemastered":[25],"unique:arvil-s-wheel:runemastered":[25],"unique:bloodbarrier:runemastered":[20],"unique:calgyra-s-arc:runemastered":[20],"unique:chernobog-s-pillar:runemastered":[26],"unique:crest-of-ardura:runemastered":[25],"unique:dionadair:runemastered":[26],"unique:doomgate:runemastered":[26],"unique:dunkelhalt:runemastered":[20],"unique:eyes-of-the-runefather:runemastered":[26,25,20],"unique:feathered-fortress:runemastered":[25],"unique:kaltenhalt:runemastered":[20],"unique:lycosidae:runemastered":[26],"unique:nightfall:runemastered":[26],"unique:nocturne:runemastered":[20],"unique:oaksworn:runemastered":[25],"unique:prism-guardian:runemastered":[25],"unique:redblade-banner:runemastered":[26],"unique:rise-of-the-phoenix:runemastered":[25],"unique:rondel-de-ezo:runemastered":[20],"unique:saffell-s-frame:runemastered":[25],"unique:silverthorne:runemastered":[20],"unique:stalwart-ode:runemastered":[null],"unique:sunsplinter:runemastered":[20],"unique:svalinn:runemastered":[26,26,26,26],"unique:the-surrender:runemastered":[26],"unique:window-to-paradise:runemastered":[26],"unique:wulfsbane:runemastered":[26]};
const blockManifest=require('../docs/poe2/data/named-upgrade-shield-block-101.json');
A.equal(blockManifest.version,'1.0.1');
A.deepEqual(blockManifest.groups.map(g=>g.id).sort(),Object.keys(blockExpected).sort());
let checkedBlock=0,heldBlock=0;
for(const g of groups){
 const w=blockManifest.groups.find(x=>x.id===g.id);
 if(!w){for(const o of g.outcomes)A.equal(baseBlock(g,o),null);continue;}
 A.equal(w.unique_id,g.unique_id);A.equal(w.source,g.source.url);
 A.deepEqual(w.outcomes.map(z=>z.base_block),blockExpected[g.id]);
 for(const o of g.outcomes){
  const z=w.outcomes.find(x=>x.outcome_id===o.outcome_id);
  A.ok(z);A.equal(z.output_base_id,o.output_base.id);A.equal(z.craft_id,o.craft.id);
  A.equal(baseBlock(g,o),null);
  if(z.base_block===null){heldBlock++;continue;}
  const proof={...z,unique_id:w.unique_id,source:{url:w.source,version:w.version,sha256:w.source_sha256}};
  const projected={...o,base_block:proof};
  A.equal(baseBlock(g,projected),z.base_block);
  for(const altered of [{...proof,unique_id:-1},{...proof,craft_id:-1},{...proof,input_base_id:-1},
    {...proof,output_base_id:o.input_base.id},{...proof,outcome_id:'wrong'},{...proof,base_class:'Bow'},
    {...proof,base_block:null},{...proof,base_block:101},{...proof,source:{...proof.source,version:'1.0.0c'}},
    {...proof,source:{...proof.source,url:'https://vaal.tools/uniques/other/'}}]){
   A.equal(baseBlock(g,{...o,base_block:altered}),null);
  }
  A.equal(baseBlock({...g,variant:'regular'},projected),null);
  A.equal(baseBlock({...g,category:'Bow'},projected),null);
  checkedBlock++;
 }
}
A.equal(checkedBlock,32);A.equal(heldBlock,2);
console.log('PASS 32 exact output base-block values, 2 held absent values, 384 scope mutations and unrelated upgrade controls.');
