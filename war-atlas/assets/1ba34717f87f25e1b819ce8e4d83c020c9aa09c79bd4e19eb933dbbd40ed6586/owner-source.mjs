import {REPOSITORY,PROJECTION,LEAGUE,STALE_MS,observation} from './cache.mjs';
import {timeOf,inPlay} from './model.mjs';
const LIMIT=262144,hex40=/^[a-f0-9]{40}$/,object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const encode=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const digest=async(algorithm,bytes)=>hex(await crypto.subtle.digest(algorithm,bytes));
export function ownerRawUrl(snapshot,{demo=false}={}){
 const s=snapshot?.source;
 if(!s||s.repository!==(demo?'synthetic-test-fixture':REPOSITORY)||s.path!=='latest.json'||!hex40.test(s.commit))throw Error('Unknown owner source identity');
 return 'https://raw.githubusercontent.com/'+REPOSITORY+'/'+s.commit+'/latest.json';
}
function handle(v){
 if(typeof v!=='string'||!v.length||v.length>160||v!==v.trim()||encode.encode(v).length>640||/\p{C}/u.test(v))return null;
 const i=v.lastIndexOf('#');return i>0&&i<v.length-1?v:null;
}
export async function extractOwnerOverlay(bytes,snapshot,{demo=false,now=Date.now()}={}){
 ownerRawUrl(snapshot,{demo});
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>LIMIT||now-timeOf(snapshot.meta.last_update)>STALE_MS)
  throw Error('Owner source expired or oversized');
 const hash=await digest('SHA-256',bytes);
 const header=encode.encode('blob '+bytes.length+'\0'),gitBytes=new Uint8Array(header.length+bytes.length);
 gitBytes.set(header);gitBytes.set(bytes,header.length);
 if(hash!==snapshot.source.raw_sha256||await digest('SHA-1',gitBytes)!==snapshot.source.git_blob)throw Error('Owner source digest mismatch');
 // Exact verified bytes already passed the server-side strict parser; no alternative source.
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),up=raw?.upstream;
 if(!object(raw)||raw.error!==null||!Number.isSafeInteger(raw.poll_seconds)||raw.poll_seconds<1||raw.poll_seconds>86400||
    !Number.isSafeInteger(raw.events)||raw.events<0||!object(up)||!object(up.meta)||up.meta.last_update!==snapshot.meta.last_update||
    raw.fetched_at!==snapshot.source.provider_fetched_at||!Array.isArray(up.data)||up.data.length!==100)
  throw Error('Wrong owner observation');
 const active=new Set(snapshot.data.filter(inPlay).map(c=>c.index));
 const names=new Map(),rows=up.data.map(c=>{
  if(!object(c))throw Error('Wrong owner row');
  const name=handle(c.account);if(name&&active.has(c.index))names.set(c.index,name);
  const r={};
  for(const key of ['index','block_x','block_y','captured','faction','relative_strength','commanders','adjacent_castle_indices','flags','weapon_ready_at'])
   if(Object.hasOwn(c,key))r[key]=c[key];
  return r;
 });
 const exact=observation({schema:1,league:LEAGUE,projection:PROJECTION,source:snapshot.source,meta:snapshot.meta,data:rows},{demo,now});
 if(JSON.stringify(exact.data)!==JSON.stringify(snapshot.data))throw Error('Owner source rows do not match displayed map');
 // Only verified handle fields from the newest snapshot. No original raw object is retained.
 return names;
}
export async function fetchOwnerOverlay(snapshot,{demo=false,signal,now=Date.now()}={}){
 const url=ownerRawUrl(snapshot,{demo});
 const response=await fetch(url,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
 if(!response.ok||response.url!==url||!response.body||Number(response.headers.get('content-length')||0)>LIMIT)throw Error('Owner source unavailable');
 const reader=response.body.getReader(),parts=[];let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT)throw Error('Owner source oversized');parts.push(value);}}
 catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
 return extractOwnerOverlay(bytes,snapshot,{demo,now});
}
