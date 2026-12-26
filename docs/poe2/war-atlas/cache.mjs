import {validateSnapshot,timeOf} from './model.mjs';
export const LEAGUE='Conquerors of Wraeclast',REPOSITORY='Jozzzo/conquerors-of-wraeclast',PROJECTION='public-without-accounts',STALE_MS=2*60*60*1000;
const hex40=/^[a-f0-9]{40}$/,hex64=/^[a-f0-9]{64}$/,flags=new Set(['HasWeapon','WeaponPreparing','UnderAttack','Destroyed']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const known=(value,keys)=>object(value)&&Object.keys(value).every(k=>keys.includes(k));
export const topologyKey=s=>JSON.stringify(s.data.map(c=>[c.index,c.block_x,c.block_y,c.adjacent_castle_indices]));
export function withoutOwners(snapshot){
 return {...snapshot,data:snapshot.data.map(({account,...c})=>c)};
}
export function observation(raw,{history=false,demo=false,now=Date.now()}={}){
 const envelope=history?{schema:1,league:LEAGUE,projection:PROJECTION,...raw}:raw;
 if(!known(envelope,['schema','league','projection','source','meta','data'])||envelope.schema!==1||envelope.league!==LEAGUE||envelope.projection!==PROJECTION||
    !known(envelope.meta,['last_update'])||!known(envelope.source,['repository','path','commit','git_blob','url','raw_sha256','retrieved_at','provider_fetched_at'])||
    !Array.isArray(envelope.data)||envelope.data.length!==100)throw Error('Incomplete cache observation');
 const s=envelope.source,actualRepo=demo?'synthetic-test-fixture':REPOSITORY;
 if(s.repository!==actualRepo||s.path!=='latest.json'||!hex40.test(s.commit)||!hex40.test(s.git_blob)||!hex64.test(s.raw_sha256)||
    s.url!==(demo?null:'https://github.com/'+REPOSITORY+'/blob/'+s.commit+'/latest.json'))throw Error('Unknown source');
 const at=timeOf(envelope.meta.last_update),fetched=timeOf(s.provider_fetched_at),retrieved=timeOf(s.retrieved_at);
 if(![at,fetched,retrieved].every(Number.isFinite)||at>fetched+300000||fetched>retrieved+300000||retrieved>now+300000)throw Error('Invalid observation times');
 for(const c of envelope.data){
  if(!known(c,['index','block_x','block_y','captured','faction','relative_strength','commanders','adjacent_castle_indices','flags','weapon_ready_at'])||
     !object(c.flags)||Object.keys(c.flags).some(k=>!flags.has(k))||
     Object.hasOwn(c,'account'))throw Error('Invalid castle projection');
 }
 const result=validateSnapshot(envelope,now);
 // Missing, malformed, or partial data is never shown as zero owners or another faction.
 if(result.data.some((c,i)=>c.index!==i))throw Error('Incomplete castle identity set');
 return {...result,source:{...s}};
}
export function validatePointer(raw,now=Date.now()){
 if(!known(raw,['schema','league','projection','latest_sha256','history_sha256','source_last_update','source_commit'])||
    raw.schema!==1||raw.league!==LEAGUE||raw.projection!==PROJECTION||!hex64.test(raw.latest_sha256)||!hex64.test(raw.history_sha256)||
    !hex40.test(raw.source_commit)||!Number.isFinite(timeOf(raw.source_last_update))||timeOf(raw.source_last_update)>now+300000)
   throw Error('Invalid cache pointer');
 return raw;
}
export function validateHistory(raw,{demo=false,now=Date.now()}={}){
 if(!known(raw,['schema','league','projection','observations'])||raw.schema!==1||raw.league!==LEAGUE||raw.projection!==PROJECTION||
    !Array.isArray(raw.observations)||raw.observations.length<1||raw.observations.length>168)throw Error('Invalid cache history');
 const frames=raw.observations.map(r=>observation(r,{history:true,demo,now}));
 if(frames.some((r,i)=>i>0&&(timeOf(r.meta.last_update)<=timeOf(frames[i-1].meta.last_update)||topologyKey(r)!==topologyKey(frames[0]))))
  throw Error('Conflicting archive topology or chronology');
 return frames;
}
export function compareCache(latest,history,pointer,now=Date.now()){
 let l=latest,h=history,historyError=false;
 if(l&&(l.meta.last_update!==pointer.source_last_update||l.source.commit!==pointer.source_commit))l=null;
 if(h.some(r=>timeOf(r.meta.last_update)>timeOf(pointer.source_last_update)||
    timeOf(r.meta.last_update)<timeOf(pointer.source_last_update)-7*24*60*60*1000||
    (r.meta.last_update===pointer.source_last_update&&r.source.commit!==pointer.source_commit))) {h=[];historyError=true;}
 if(l&&h.some(r=>topologyKey(r)!==topologyKey(l))) {h=[];historyError=true;}
 if(l&&h.length){
  const tail=h[h.length-1];
  if(tail.meta.last_update!==l.meta.last_update||tail.source.commit!==l.source.commit||tail.source.git_blob!==l.source.git_blob||tail.source.raw_sha256!==l.source.raw_sha256||JSON.stringify(l.data)!==JSON.stringify(tail.data)){h=[];historyError=true;}
 }
 const stale=!!l&&now-timeOf(l.meta.last_update)>STALE_MS;
 // Never retain owner names in old observations, or show stale ones as current.
 const publishedLatest=l&&!stale?l:l?withoutOwners(l):null;
 const frames=[...h.filter(r=>!l||r.meta.last_update!==l.meta.last_update),...(publishedLatest?[publishedLatest]:[])].slice(-168);
 return {frames,latest:publishedLatest,stale,latestValid:!!l,historyError};
}
const cap={index:4096,latest:512*1024,history:16*1024*1024};
async function readBytes(name,expected,signal){
 const url=new URL('./cache-v4/'+name+'.json',location.href);
 if(url.origin!==location.origin)throw Error('Wrong cache origin');
 const response=await fetch(url,{signal,cache:'no-cache',credentials:'omit',redirect:'error'});
 if(!response.ok||response.url!==url.href||!response.body)throw Error('Cache unavailable');
 const advertised=Number(response.headers.get('content-length')||0);
 if(advertised>cap[name])throw Error('Oversized cache response');
 const reader=response.body.getReader(),parts=[];let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap[name])throw Error('Oversized cache response');parts.push(value);}}
 catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
 if(expected){const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(digest!==expected)throw Error('Cache digest mismatch');}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function loadCache({demo=false,now=Date.now()}={}){
 const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),8000);
 try{
  const pointer=validatePointer(await readBytes('index',undefined,controller.signal),now);
  const [l,h]=await Promise.allSettled([
   readBytes('latest',pointer.latest_sha256,controller.signal).then(r=>observation(r,{demo,now})),
   readBytes('history',pointer.history_sha256,controller.signal).then(r=>validateHistory(r,{demo,now}))
  ]);
  const result=compareCache(l.status==='fulfilled'?l.value:null,h.status==='fulfilled'?h.value:[],pointer,now);
  return {...result,historyError:result.historyError||h.status!=='fulfilled'};
 }finally{clearTimeout(deadline);}
}
