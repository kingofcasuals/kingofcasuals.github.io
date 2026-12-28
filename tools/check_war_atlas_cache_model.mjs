import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {observation,validateHistory,validatePointer,compareCache,topologyKey,STALE_MS} from '../docs/poe2/war-atlas/cache.mjs';
import {extractOwnerOverlay,ownerRawUrl} from '../docs/poe2/war-atlas/owner-source.mjs';
import {findOwners,graph,summarize,changes,timeOf,formatTime,formatCentralTime,centralObservationOption,rankOwners,inPlay,isWeapon,isAttacked,newlyDestroyed,noLongerMarkedDestroyed} from '../docs/poe2/war-atlas/model.mjs';
const {bundle,older,newest}=createRequire(import.meta.url)('./war_atlas_synthetic_fixture.cjs');
// Exact UTC identities across local date/year rollover, spring-forward and
// repeated fall-back minutes. Two distinct observations in one minute remain
// distinct options; zone labels disambiguate the repeated local hour.
const centralCases=[
 ['2026-01-01T00:05:01Z','12-31 18:05 CST','Dec 31, 2025, 6:05:01 PM CST'],
 ['2026-03-08T07:59:01Z','03-08 01:59 CST','Mar 8, 2026, 1:59:01 AM CST'],
 ['2026-03-08T08:00:01Z','03-08 03:00 CDT','Mar 8, 2026, 3:00:01 AM CDT'],
 ['2026-11-01T06:15:01Z','11-01 01:15 CDT','Nov 1, 2026, 1:15:01 AM CDT'],
 ['2026-11-01T07:15:01Z','11-01 01:15 CST','Nov 1, 2026, 1:15:01 AM CST'],
 ['2026-11-01T07:15:44Z','11-01 01:15 CST #2','Nov 1, 2026, 1:15:44 AM CST']
];
const minuteSeen=new Map();
for(const [at,text,full] of centralCases){
 assert.equal(formatCentralTime(at),full);
 assert.deepEqual(centralObservationOption(at,minuteSeen),{text,value:at,title:at,aria:'Observation '+full+' ('+at+' UTC)'});
}
assert.equal(formatCentralTime(centralCases[0][0],true),'Dec 31, 6:05 PM CST');
assert.equal(formatTime(centralCases[0][0]),'Jan 1, 2026, 12:05:01 AM UTC');
assert.deepEqual(centralCases.map(c=>c[0]).sort((a,b)=>timeOf(a)-timeOf(b)),centralCases.map(c=>c[0]));

const now=timeOf(newest)+1000,opts={demo:true,now},read=files=>Object.fromEntries(Object.entries(files).map(([k,v])=>[k,JSON.parse(v)]));
const raw=read(bundle()),p=validatePointer(raw.index,now),l=observation(raw.latest,opts),h=validateHistory(raw.history,opts);
assert.throws(()=>observation(raw.latest,{now}),/Unknown source/);
assert.equal(l.data.length,100);assert.equal(h[0].data.length,100);assert.equal(topologyKey(l),topologyKey(h[0]));
assert.equal(l.data[0].block_x,-2);assert.equal(l.data[0].block_y,12);assert.equal(graph(l).edges.length,180);
assert.deepEqual(findOwners(l,'Fictional'),[]);assert.deepEqual(findOwners(h[0],'Fictional'),[]);
assert.equal([l,...h].flatMap(x=>x.data).filter(x=>Object.hasOwn(x,'account')).length,0);
const handles=await extractOwnerOverlay(new TextEncoder().encode(bundle().raw),l,opts);
assert.deepEqual([...handles.keys()],[0,1,2]);
assert.deepEqual(rankOwners(l,handles),[
 {name:'Fictional-Café#0001',castles:2,commanders:5,factions:['Karui','Maraketh']},
 {name:'Fictional-<img src=x onerror=alert(1)>#0002',castles:1,commanders:4,factions:['Karui']}
]);
const rankingRows=[
 {index:0,faction:'Karui',commanders:2,relative_strength:1,flags:{}},
 {index:1,faction:'Maraketh',commanders:2,relative_strength:0,flags:{}},
 {index:2,faction:'Ezomyte',commanders:9,relative_strength:1,flags:{}},
 {index:3,faction:'Karui',commanders:9,relative_strength:0,flags:{}},
 {index:4,faction:'Ezomyte',commanders:1000000000,flags:{Destroyed:true}},
 {index:5,faction:'Maraketh',commanders:1000000000,flags:{}},
 {index:6,faction:'Karui',commanders:1,flags:{}}
];
const rankingHandles=new Map([[0,'Café#0001'],[1,'Café#0001'],[2,'cafe\u0301#0001'],[3,'Cafe#0001'],[4,'Destroyed#1'],[6,'Other#2'],[99,'Unmatched#3']]);
const rankExpected=[
 {name:'Café#0001',castles:2,commanders:4,factions:['Karui','Maraketh']},
 {name:'Cafe#0001',castles:1,commanders:9,factions:['Karui']},
 {name:'cafe\u0301#0001',castles:1,commanders:9,factions:['Ezomyte']},
 {name:'Other#2',castles:1,commanders:1,factions:['Karui']}
];
assert.deepEqual(rankOwners({data:rankingRows},rankingHandles),rankExpected);
assert.deepEqual(rankOwners({data:[...rankingRows].reverse()},new Map([...rankingHandles].reverse())),rankExpected);
assert.deepEqual(rankOwners({data:rankingRows},null),[]);
assert.deepEqual(rankOwners({data:rankingRows},new Map()),[]);
const manyRows=Array.from({length:100},(_,index)=>({index,faction:'Karui',commanders:index,flags:{}}));
assert.equal(rankOwners({data:manyRows},new Map(manyRows.map(c=>[c.index,'Owner#'+c.index]))).length,100);
assert.equal(rankOwners({data:manyRows},new Map(manyRows.map(c=>[c.index,'One#1'])))[0].commanders,4950);
assert.deepEqual(findOwners({...l,data:l.data.map(c=>({...c,account:handles.get(c.index)}))},'FICTIONAL-CAFE\u0301#0001',true).map(x=>x.index),[0,1]);
assert.equal(ownerRawUrl(l,{demo:true}),'https://raw.githubusercontent.com/Jozzzo/conquerors-of-wraeclast/'+'a'.repeat(40)+'/latest.json');
await assert.rejects(extractOwnerOverlay(new TextEncoder().encode(bundle().raw+' '),l,opts),/digest mismatch/);
await assert.rejects(extractOwnerOverlay(new TextEncoder().encode(bundle().raw),l,{demo:true,now:timeOf(newest)+STALE_MS+1}),/expired/);
assert.equal(summarize(l).counts.Karui,32);assert.deepEqual(changes(h[0],l).map(x=>x.index),[1]);
assert.deepEqual(compareCache(l,h,p,now).frames.map(x=>x.meta.last_update),[older,newest]);
const stale=compareCache(l,h,p,timeOf(newest)+STALE_MS+1);assert.equal(stale.stale,true);assert.deepEqual(findOwners(stale.latest,'Fictional'),[]);
assert.equal(compareCache(null,h,p,now).latestValid,false);assert.equal(compareCache(null,h,p,now).frames.at(-1).meta.last_update,newest);
assert.throws(()=>observation(read(bundle({partial:true})).latest,opts),/Incomplete/);
assert.throws(()=>validateHistory(read(bundle({badHistoryOwner:true})).history,opts),/Invalid castle projection/);
assert.throws(()=>observation(read(bundle({badLatestOwner:true})).latest,opts),/Invalid castle projection/);
assert.equal(compareCache(l,validateHistory(read(bundle({badTopology:true})).history,opts),p,now).historyError,true);
const attack=read(bundle({attackFlags:true})),attackLatest=observation(attack.latest,opts),attackHistory=validateHistory(attack.history,opts);
assert.equal(summarize(attackLatest).attacked,3);assert.equal(summarize(attackHistory[0]).attacked,0);
assert.deepEqual(attackLatest.data.filter(c=>Object.hasOwn(c.flags,'UnderAttack')).map(c=>[c.index,c.flags.UnderAttack]),[[0,false],[33,true],[67,true],[95,true]]);
assert.equal(compareCache(attackLatest,attackHistory,validatePointer(attack.index,now),now).latestValid,true);
assert.deepEqual([...await extractOwnerOverlay(new TextEncoder().encode(bundle({attackFlags:true}).raw),attackLatest,opts)].map(([id])=>id),[0,1,2]);
const badAttack=structuredClone(attack.latest);badAttack.data[33].flags.UnderAttack='true';assert.throws(()=>observation(badAttack,opts),/Invalid castle fields/);
const destroyed=read(bundle({destroyedFlags:true,destroyedExtras:true})),ruin=observation(destroyed.latest,opts),past=validateHistory(destroyed.history,opts);
assert.equal(ruin.data.length,100);assert.equal(past[0].data.length,100);assert.equal(topologyKey(ruin),topologyKey(past[0]));
assert.equal(inPlay(ruin.data[43]),false);assert.equal(inPlay(ruin.data[42]),true);assert.equal(inPlay(past[0].data[43]),true);
const explicitFalse=structuredClone(destroyed.latest);explicitFalse.data[42].flags.Destroyed=false;assert.equal(inPlay(observation(explicitFalse,opts).data[42]),true);
assert.equal(isWeapon(ruin.data[43]),false);assert.equal(isAttacked(ruin.data[43]),false);assert.equal(isWeapon(past[0].data[95]),true);
assert.equal(graph(ruin).degree.get(43),0);assert.ok(graph(ruin).edges.every(e=>e.a!==43&&e.b!==43));
assert.equal(summarize(ruin).total,99);assert.equal(summarize(ruin).destroyed,1);assert.equal(summarize(ruin).weapons,0);assert.equal(summarize(ruin).attacked,2);
assert.deepEqual(summarize(ruin).counts,{Karui:32,Ezomyte:32,Maraketh:35});assert.equal(summarize(past[0]).total,100);
assert.deepEqual(changes(past[0],ruin).map(c=>c.index),[1]);assert.deepEqual(newlyDestroyed(past[0],ruin),[{index:43,faction:'Maraketh'}]);
assert.deepEqual(newlyDestroyed(ruin,ruin),[]);assert.equal(ruin.data[95].flags.HasWeapon,undefined);
const multi=validateHistory(read(bundle({destroyedFlags:true,destroyedChoiceHistory:true})).history,opts);
assert.deepEqual(noLongerMarkedDestroyed(multi[0],multi[1]),[
 {index:43,faction:'Ezomyte',reported:null},{index:44,faction:'Ezomyte',reported:false}
]);
assert.equal(Object.hasOwn(multi[1].data[43].flags,'Destroyed'),false);
assert.equal(multi[1].data[44].flags.Destroyed,false);
assert.deepEqual(noLongerMarkedDestroyed(multi[1],multi[2]),[]);
assert.deepEqual(noLongerMarkedDestroyed(multi[0],{data:multi[1].data.filter(c=>![43,44].includes(c.index))}),[]);
assert.deepEqual(newlyDestroyed({data:multi[1].data.filter(c=>c.index!==43)},multi[2]),[]);
const same=read(bundle({attackFlags:'zero',comparisonNoChange:true})),samePast=validateHistory(same.history,opts),sameNow=observation(same.latest,opts);
assert.deepEqual(changes(samePast[0],sameNow),[]);assert.deepEqual(newlyDestroyed(samePast[0],sameNow),[]);
assert.deepEqual(noLongerMarkedDestroyed(samePast[0],sameNow),[]);assert.equal(sameNow.data[0].flags.UnderAttack,false);
assert.equal(Object.hasOwn(samePast[0].data[0].flags,'UnderAttack'),false);
assert.deepEqual(compareCache(ruin,past,validatePointer(destroyed.index,now),now).frames.map(x=>x.meta.last_update),[older,newest]);
const ruinNames=await extractOwnerOverlay(new TextEncoder().encode(bundle({destroyedFlags:true,destroyedExtras:true}).raw),ruin,opts);
assert.deepEqual([...ruinNames.keys()],[0,1,2]);assert.equal(ruinNames.has(43),false);
assert.deepEqual(findOwners({...ruin,data:ruin.data.map(c=>({...c,account:c.index===43?'Fictional-Ruin#0003':undefined}))},'Fictional-Ruin'),[]);
assert.equal(rankOwners(ruin,new Map([[43,'Fictional-Ruin#0003']])).length,0);
for(const badFlag of ['true',1,null]){const wrong=structuredClone(destroyed.latest);wrong.data[43].flags.Destroyed=badFlag;assert.throws(()=>observation(wrong,opts),/Invalid castle fields/);}
const neutral=structuredClone(destroyed.latest);neutral.data[43].faction='Neutral';assert.throws(()=>observation(neutral,opts),/Invalid castle fields/);
const future=structuredClone(destroyed.latest);future.data[43].flags.WeaponPrepared=true;assert.throws(()=>observation(future,opts),/Invalid castle projection/);
const bad=structuredClone(raw.latest);bad.data[0].flags.UnknownFuture=true;assert.throws(()=>observation(bad,opts),/Invalid castle projection/);
const wrongPin=compareCache(l,h,{...p,source_commit:'0'.repeat(40)},now);assert.equal(wrongPin.latestValid,false);assert.equal(wrongPin.frames.length,0);assert.equal(wrongPin.historyError,true);
assert.throws(()=>validatePointer({...p,latest_sha256:'not-a-hash'},now),/Invalid cache pointer/);
console.log('PASS synthetic exact 100-castle cache schema, topology, handles, history redaction, partial/digest pointer identity, stale and fallback');
