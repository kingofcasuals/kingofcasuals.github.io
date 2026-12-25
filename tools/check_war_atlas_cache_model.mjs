import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {observation,validateHistory,validatePointer,compareCache,topologyKey,STALE_MS} from '../docs/poe2/war-atlas/cache.mjs';
import {extractOwnerOverlay,ownerRawUrl} from '../docs/poe2/war-atlas/owner-source.mjs';
import {findOwners,graph,summarize,changes,timeOf,rankOwners} from '../docs/poe2/war-atlas/model.mjs';
const {bundle,older,newest}=createRequire(import.meta.url)('./war_atlas_synthetic_fixture.cjs');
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
const bad=structuredClone(raw.latest);bad.data[0].flags.UnknownFuture=true;assert.throws(()=>observation(bad,opts),/Invalid castle projection/);
const wrongPin=compareCache(l,h,{...p,source_commit:'0'.repeat(40)},now);assert.equal(wrongPin.latestValid,false);assert.equal(wrongPin.frames.length,0);assert.equal(wrongPin.historyError,true);
assert.throws(()=>validatePointer({...p,latest_sha256:'not-a-hash'},now),/Invalid cache pointer/);
console.log('PASS synthetic exact 100-castle cache schema, topology, handles, history redaction, partial/digest pointer identity, stale and fallback');
