const fs=require('node:fs'),a=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const src=path.join(__dirname,'../docs/poe2/'),data=JSON.parse(fs.readFileSync(src+'ledger.json')).entries;
const catalogue=JSON.parse(fs.readFileSync(src+'data/item-catalogue-1.0.0.json')),code=fs.readFileSync(src+'item-catalogue.mjs','utf8');
const fixtures={
 'umbilicus-immortalis':[/Rawhide Belt.*timer.*Raise Zombie.*Raging Spirits.*Soul Crystal.*Summon Spectre.*Unearth.*Skeletal Arsonists, Brutes, Clerics, Frost Mages, Reavers, Snipers, Storm Mages and Warriors.*Older Linen Belts/,['Umbilicus_Immortalis']],
 'meginord-s-girdle':[/new copies.*Life Flask ending.*5–30 Rage at 200\+ Strength.*Bristleboar.*1 Life per second for each Rage.*GGG.*during.*PoE2DB.*10 per second.*Recently/,['Bristleboar']],
 'midnight-braid':[/Ultimate Mana Flask.*Arcane Surge.*new Linen Belt.*Older copies.*don’t gain/,['Ultimate_Mana_Flask','Midnight_Braid']],
 'coward-s-legacy':[/new belt counts.*Low Life.*Redbeak Shortsword.*100% increased Damage.*Despair.*Older belts/,['Redbeak']],
 'keelhaul':[/Briskwrap.*1–3 charges.*consumes a corpse.*using a flask.*Geyser.*If.*freezes.*The Pandemonius.*hits.*Frozen.*Chill alone won’t/,['Briskwrap','Geyser','The_Pandemonius']],
 'byrnabas':[/Cold and Lightning.*Thunderstorm.*extra Storm slot.*Elemental Storm is an Orb, not a Storm skill/,['Thunderstorm','Elemental_Storm']],
 'siegebreaker':[/Ornate Belt grants Bunkerbuster.*nearest reviving minion.*Skeletal Warrior.*consumes.*Casting Bunkerbuster.*1.5 seconds/,['Siegebreaker','Bunkerbuster']]
};
let entry;
const create=(tag,text)=>({tag,dataset:{},parts:[text],append(...p){this.parts.push(...p)}});
const render=vm.runInNewContext(code.slice(code.indexOf(' const beltLinks='),code.indexOf(' function renderDetails('))+';beltNote',{create,lookupEntry:id=>entry});
let negatives=0;
for(const [slug,[pattern,links]] of Object.entries(fixtures)){
 const id='unique:'+slug+':regular',record=catalogue.items[id],sources=catalogue.sources;
 const ledgerId=slug==='siegebreaker'?'p100-uni-2-siegebreaker':'p100-gear-unique-'+slug;
 const row={...record,id,ledger_ids:[ledgerId]};
 entry=data.find(e=>e.id===ledgerId);
 const note=render(row,record,sources);
 a.equal(note.dataset.beltNote,ledgerId);
 const text=note.parts.map(p=>typeof p==='string'?p:p.parts[0]).join('');
 a.equal(text,entry.plain);a.match(text,pattern);
 a.doesNotMatch(text,/War Banner|Arakaali|permanent|guaranteed|shared Glory|20 seconds|100% more|future timer/i);
 a.deepEqual(note.parts.filter(p=>p.tag==='a').map(p=>p.href),links.map(s=>'https://poe2db.tw/us/'+s));
 for(const m of [{variant:'legacy'},{variant:'runemastered'},{name:'Fine Belt'},{kind:'base'},{slot:'Amulet'},{change_evidence:'no_documented_change'}]){
  a.equal(render({...row,...m},record,sources),null);
  a.equal(render(row,{...record,...m},sources),null);negatives+=2;
 }
 for(const m of [{historical_identity:true},{ledger_ids:['p100-gear-unique-other']},{ledger_ids:[]},{id:'unique:other:regular'},{filter_statuses:['removed']}]){
  a.equal(render({...row,...m},record,sources),null);negatives++;
 }
 for(const m of [{version:'0.5.5'},{kind:'historical'},{item_keys:[]}]){
  a.equal(render(row,record,{[record.change_source]:{...sources[record.change_source],...m}}),null);negatives++;
 }
 const original=entry;
 for(const m of [{id:'another'},{ver:'0.5.5'},{cat:'Skills'},{entity:'Arakaali’s Gift'},{gear_kind:'base'},{plain:''}]){
  entry={...original,...m};a.equal(render(row,record,sources),null);negatives++;
 }
}
console.log('PASS: 7 exact belt notes, 13 Undead tags by name, 6 conditional interactions, both Orb exclusions, 2 holds; '+negatives+' negative variants, mismatched identities and sources.');
