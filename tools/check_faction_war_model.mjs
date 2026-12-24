import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateSnapshot,newer,graph,summarize,changes,mergeHistory,freshness,isWeapon} from '../docs/poe2/faction-war/model.mjs';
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
