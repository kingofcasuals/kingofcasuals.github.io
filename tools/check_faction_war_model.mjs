import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateSnapshot,newer,graph,summarize,changes,mergeHistory,freshness,isWeapon,isAttacked,inPlay,eventMatches} from '../docs/poe2/faction-war/model.mjs';
const raw=JSON.parse(readFileSync(new URL('../docs/poe2/faction-war/snapshot.json',import.meta.url)));
const now=Date.parse(raw.meta.last_update)+1000,base=validateSnapshot(raw,now);
assert.equal(base.data.length,100);
assert.ok(base.data.some(isWeapon));
assert.equal(base.data.find(c=>c.index===95).weapon_ready_at,'2026-12-26T19:00:00Z');
const result=summarize(base);
assert.equal(Object.values(result.counts).reduce((a,b)=>a+b,0),result.total);
const g=graph(base);
assert.equal(new Set(g.edges.map(e=>e.a+':'+e.b)).size,g.edges.length);
assert.equal([...g.degree.values()].reduce((a,b)=>a+b,0),2*g.edges.length);
const mutate=fn=>{const v=structuredClone(raw);fn(v);return v;};
for(const fn of [
 v=>v.data.push(v.data[0]),v=>v.data[0].faction='fake',v=>v.data[0].relative_strength=2,
 v=>v.data[0].adjacent_castle_indices=[123456],v=>v.data[0].adjacent_castle_indices=[v.data[0].index],
 v=>v.data[0].commanders=-1,v=>v.data[0].flags.HasWeapon='true',v=>v.meta.last_update='invalid',
 v=>v.meta.last_update='2099-01-01T00:00:00Z',v=>v.data[0].captured='2027-01-01T00:00:00Z',
 v=>v.data[0].weapon_ready_at='nope',v=>v.data=[],v=>v.data[0].block_x=0.5
])assert.throws(()=>validateSnapshot(mutate(fn),now));
const named=base.data.find(c=>c.index===95),other=base.data.find(c=>c.index!==95);
assert.equal(eventMatches(base).length,1);
const normalized=fn=>validateSnapshot(mutate(fn),now);
const target=(v,id)=>v.data.find(c=>c.index===id);
const prepared=normalized(v=>{target(v,95).flags={WeaponPrepared:true};});
assert.equal(eventMatches(prepared)[0].index,95);
const wrong=normalized(v=>{target(v,95).weapon_ready_at='2026-12-27T19:00:00Z';});
assert.equal(eventMatches(wrong).length,0);assert.ok(isWeapon(target(wrong,95)));
const ambiguous=normalized(v=>{const c=target(v,other.index);c.flags={WeaponPrepared:true};c.weapon_ready_at=named.weapon_ready_at;});
assert.equal(eventMatches(ambiguous).length,2);
const ruined=normalized(v=>{Object.assign(target(v,95).flags,{Destroyed:true,UnderAttack:true});});
const destroyed=target(ruined,95);
assert.equal(destroyed.flags.Destroyed,true);assert.ok(!inPlay(destroyed)&&!isWeapon(destroyed)&&!isAttacked(destroyed));
assert.equal(eventMatches(ruined).length,0);assert.equal(graph(ruined).degree.get(95),0);
assert.ok(graph(ruined).nodes.has(95)&&graph(ruined).edges.every(e=>e.a!==95&&e.b!==95));
assert.equal(summarize(ruined).total,99);assert.equal(summarize(ruined).destroyed,1);
assert.equal(summarize(ruined).counts[named.faction],summarize(base).counts[named.faction]-1);
const allRuined=normalized(v=>{for(const c of v.data)c.flags.Destroyed=true;});
assert.equal(summarize(allRuined).total,0);assert.equal(summarize(allRuined).frontiers,0);
assert.equal(summarize(allRuined).weapons,0);assert.deepEqual(eventMatches(allRuined),[]);
const sanitized=validateSnapshot(mutate(v=>v.data[0].account='<script>'),now);
assert.ok(!('account' in sanitized.data[0]));
const later=validateSnapshot(mutate(v=>{v.meta.last_update=new Date(now+5000).toISOString();v.data[0].faction=v.data[0].faction==='Karui'?'Ezomyte':'Karui';}),now+6000);
assert.equal(newer(base,later),later);
assert.throws(()=>newer(later,base));
assert.equal(newer(base,validateSnapshot(raw,now)),base);
assert.throws(()=>newer(base,validateSnapshot(mutate(v=>v.data[0].commanders++),now)));
assert.equal(changes(base,later).length,1);
assert.equal(mergeHistory([base],base).length,1);
assert.deepEqual(mergeHistory([base],later,1),[later]);
assert.equal(freshness(base,now),'recent');
assert.equal(freshness(base,now+900001),'stale');
assert.equal(freshness(null,now),'unavailable');
console.log('PASS: official 100-castle schema, network, dynamic weapon flags, invalid data, monotonic updates, counts, changes, history and stale state.');
