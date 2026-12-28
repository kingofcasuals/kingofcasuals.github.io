export const FACTIONS = Object.freeze(['Karui', 'Ezomyte', 'Maraketh']);
const iso = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
export function timeOf(v) {
  if(typeof v!=='string'||!iso.test(v))return NaN;
  const ms=Date.parse(v);return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,19)===v.slice(0,19)?ms:NaN;
}
const integer = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// Optional saved account name only. Never infer names from faction, flags or commander counts.
// Preserve display spelling; malformed or missing account fields are unavailable.
const ownerKey=v=>typeof v==='string'&&v.length<=160&&!/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(v)?v.trim().normalize('NFC').toLowerCase():'';
export function findOwners(snapshot,query,exact=false){
 const key=ownerKey(query);
 return key&&snapshot? snapshot.data.filter(c=>{
  const owner=ownerKey(c.account);
  return inPlay(c)&&owner&&(exact?owner===key:owner.includes(key));
 }):[];
}

export function validateSnapshot(raw, now = Date.now()) {
  if (!object(raw) || !object(raw.meta) || !Array.isArray(raw.data) || raw.data.length < 1 || raw.data.length > 1000) throw Error('Invalid castle feed');
  const last = raw.meta.last_update, ms = timeOf(last);
  if (!Number.isFinite(ms) || ms > now + 300_000) throw Error('Invalid feed timestamp');
  const ids = new Set(), coords = new Set();
  const data = raw.data.map(c => {
    if (!object(c) || !integer(c.index,0,1_000_000) || ids.has(c.index) || !integer(c.block_x,-10000,10000) || !integer(c.block_y,-10000,10000)) throw Error('Invalid castle identity');
    const coordinate = c.block_x+','+c.block_y;
    if (coords.has(coordinate)) throw Error('Duplicate castle position');
    ids.add(c.index);coords.add(coordinate);
    if (!FACTIONS.includes(c.faction) || !Number.isFinite(timeOf(c.captured)) || timeOf(c.captured)>ms+300_000 ||
        typeof c.relative_strength !== 'number' || !Number.isFinite(c.relative_strength) || c.relative_strength < 0 || c.relative_strength > 1 ||
        !integer(c.commanders,0,1_000_000_000) || !Array.isArray(c.adjacent_castle_indices) || c.adjacent_castle_indices.length > 1000 ||
        !object(c.flags) || Object.entries(c.flags).some(([k,v])=> !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(k) || typeof v!=='boolean')) throw Error('Invalid castle fields');
    const adjacent = [...c.adjacent_castle_indices];
    if (adjacent.some(i=>!integer(i,0,1_000_000)||i===c.index) || new Set(adjacent).size!==adjacent.length) throw Error('Invalid adjacency');
    const flags=Object.fromEntries(Object.entries(c.flags).sort(([a],[b])=>a.localeCompare(b)));
    const row={index:c.index,block_x:c.block_x,block_y:c.block_y,captured:c.captured,faction:c.faction,
      relative_strength:c.relative_strength,commanders:c.commanders,adjacent_castle_indices:adjacent.sort((a,b)=>a-b),flags};
    if (c.weapon_ready_at!==undefined) {
      if (!Number.isFinite(timeOf(c.weapon_ready_at))) throw Error('Invalid weapon date');
      row.weapon_ready_at=c.weapon_ready_at;
    }
    if(ownerKey(c.account))row.account=c.account.trim();
    return row;
  }).sort((a,b)=>a.index-b.index);
  if (data.some(c=>c.adjacent_castle_indices.some(i=>!ids.has(i)))) throw Error('Incomplete castle network');
  return {meta:{last_update:last},data};
}
export function newer(previous, candidate) {
  if (!previous) return candidate;
  const gap=timeOf(candidate.meta.last_update)-timeOf(previous.meta.last_update);
  if (gap<0) throw Error('Older source snapshot rejected');
  if (gap===0 && JSON.stringify(previous)!==JSON.stringify(candidate)) throw Error('Conflicting source timestamp rejected');
  return gap===0?previous:candidate;
}
export const EVENT_READY_AT = '2026-12-26T19:00:00Z';
export const inPlay = c => c.flags.Destroyed !== true;
// Use only the exact verified handle strings. Search folding is intentionally
// different: it must not merge distinct reported account identities here.
export function rankOwners(snapshot,overlay){
 if(!snapshot||!(overlay instanceof Map))return [];
 const groups=new Map();
 for(const c of snapshot.data){
  const name=overlay.get(c.index);
  if(!inPlay(c)||typeof name!=='string'||!name)continue;
  let row=groups.get(name);
  if(!row){row={name,castles:0,commanders:0,factions:new Set()};groups.set(name,row);}
  row.castles++;row.commanders+=c.commanders;row.factions.add(c.faction);
 }
 return [...groups.values()].map(r=>({...r,factions:FACTIONS.filter(f=>r.factions.has(f))}))
  .sort((a,b)=>b.castles-a.castles||b.commanders-a.commanders||(a.name<b.name?-1:a.name>b.name?1:0));
}
export const isWeapon = c => inPlay(c) && (c.flags.HasWeapon === true || c.flags.WeaponPreparing === true || c.flags.WeaponPrepared === true);
export const isAttacked = c => inPlay(c) && c.flags.UnderAttack === true;
export const eventMatches = snapshot => snapshot ? snapshot.data.filter(c => isWeapon(c) && timeOf(c.weapon_ready_at) === timeOf(EVENT_READY_AT)) : [];
export function graph(snapshot) {
  const nodes=new Map(snapshot.data.map(c=>[c.index,c])), edges=[], uncertain=[], seen=new Set(), degree=new Map(snapshot.data.map(c=>[c.index,0]));
  for(const c of snapshot.data) for(const i of c.adjacent_castle_indices) {
    const a=Math.min(i,c.index),b=Math.max(i,c.index),key=a+':'+b;
    if(!inPlay(nodes.get(a))||!inPlay(nodes.get(b))||seen.has(key))continue;
    seen.add(key);
    if(!nodes.get(i).adjacent_castle_indices.includes(c.index)){uncertain.push({a,b});continue;}
    edges.push({a,b,frontier:nodes.get(a).faction!==nodes.get(b).faction});
    degree.set(a,degree.get(a)+1);degree.set(b,degree.get(b)+1);
  }
  return {nodes,edges,degree,uncertain};
}
export function summarize(snapshot) {
  const counts=Object.fromEntries(FACTIONS.map(f=>[f,0])), commanders={...counts};
  const active=snapshot.data.filter(inPlay);
  for(const c of active){counts[c.faction]++;commanders[c.faction]+=c.commanders;}
  const g=graph(snapshot);
  return {total:active.length,destroyed:snapshot.data.length-active.length,counts,commanders,frontiers:g.edges.filter(e=>e.frontier).length,
    attacked:snapshot.data.filter(isAttacked).length,weapons:snapshot.data.filter(isWeapon).length};
}
export function changes(before,after) {
  if(!before||!after)return [];
  const previous=new Map(before.data.map(c=>[c.index,c]));
  return after.data.filter(c=>previous.has(c.index)&&inPlay(c)&&inPlay(previous.get(c.index))&&previous.get(c.index).faction!==c.faction)
    .map(c=>({index:c.index,from:previous.get(c.index).faction,to:c.faction,captured:c.captured}));
}
// Report changes between the two complete observations, not a cause or event time.
export function newlyDestroyed(before,after){
 if(!before||!after)return [];
 const previous=new Map(before.data.map(c=>[c.index,c]));
 return after.data.filter(c=>previous.has(c.index)&&inPlay(previous.get(c.index))&&!inPlay(c))
  .map(c=>({index:c.index,faction:c.faction}));
}
// Compare the recorded Destroyed marker, without inferring a missing flag is false.
export function noLongerMarkedDestroyed(before,after){
 if(!before||!after)return [];
 const previous=new Map(before.data.map(c=>[c.index,c]));
 return after.data.filter(c=>previous.get(c.index)?.flags.Destroyed===true&&c.flags.Destroyed!==true)
  .map(c=>({index:c.index,faction:c.faction,reported:c.flags.Destroyed===false?false:null}));
}
export function mergeHistory(history,snapshot,max=48) {
  const byTime=new Map(history.map(s=>[s.meta.last_update,s]));
  if(!byTime.has(snapshot.meta.last_update))byTime.set(snapshot.meta.last_update,snapshot);
  return [...byTime.values()].sort((a,b)=>timeOf(a.meta.last_update)-timeOf(b.meta.last_update)).slice(-max);
}
export function formatTime(value, tz='UTC') {
  return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZone:tz,timeZoneName:'short'}).format(timeOf(value));
}

// Display times in the guide's existing Central timezone. Keep raw ISO identity
// and chronology separate; the zone distinguishes the repeated fall-back hour.
const CENTRAL_ZONE='America/Chicago';
const centralShort=new Intl.DateTimeFormat('en-US',{timeZone:CENTRAL_ZONE,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const centralFull=new Intl.DateTimeFormat('en-US',{timeZone:CENTRAL_ZONE,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
const centralMinute=new Intl.DateTimeFormat('en-US',{timeZone:CENTRAL_ZONE,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'});
export function formatCentralTime(at,short=false) {
  return (short?centralShort:centralFull).format(timeOf(at));
}
export function centralObservationOption(at,seen) {
  const parts=Object.fromEntries(centralMinute.formatToParts(timeOf(at)).map(p=>[p.type,p.value]));
  const minute=parts.month+'-'+parts.day+' '+parts.hour+':'+parts.minute+' '+parts.timeZoneName;
  const n=(seen.get(minute)||0)+1;seen.set(minute,n);
  return {text:minute+(n>1?' #'+n:''),value:at,title:at,aria:'Observation '+formatCentralTime(at)+' ('+at+' UTC)'};
}
