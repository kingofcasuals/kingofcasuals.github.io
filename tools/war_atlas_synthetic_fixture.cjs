'use strict';
// Local-only invented 100-castle schematic. No source data or real account names.
const crypto=require('node:crypto');
const LEAGUE='Conquerors of Wraeclast',older='2026-01-01T11:00:00Z',newest='2026-01-01T12:00:00Z';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const blob=x=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(x)+'\0').update(x).digest('hex');
const projection='public-without-accounts';
function frame(at,later,attackFlags=false,destroyedFlags=false,destroyedExtras=false,{matchFaction=false,clearedDestroyedFlag=false,historicalAttack=false}={}){
 const data=Array.from({length:100},(_,index)=>{
  const x=index%10,y=Math.floor(index/10);
  const adjacent=[x>0&&index-1,x<9&&index+1,y>0&&index-10,y<9&&index+10].filter(v=>v!==false);
  const faction=index<33?'Karui':index<66?'Ezomyte':'Maraketh';
  const row={index,block_x:x-2,block_y:y+12,captured:at,faction:(later||matchFaction)&&index===1?'Maraketh':faction,relative_strength:((index+3)%100)/100,commanders:index+(later?2:1),adjacent_castle_indices:adjacent,flags:index===(later?95:94)?{WeaponPreparing:true}:{}};
  if(later&&attackFlags==='single'&&index===33)row.flags.UnderAttack=true;
  else if(later&&attackFlags==='zero'&&index===0)row.flags.UnderAttack=false;
  else if(later&&attackFlags===true){if([33,67,95].includes(index))row.flags.UnderAttack=true;else if(index===0)row.flags.UnderAttack=false;}
  if(!later&&historicalAttack){if(index===historicalAttack)row.flags.UnderAttack=true;else if(index===12)row.flags.UnderAttack=false;}
  // Separate invented post-event case, with exact known status and unchanged topology.
  if(destroyedFlags){
   row.flags=!later&&index===95?{HasWeapon:true,WeaponPreparing:true}:{};
   if(later&&(index===43||destroyedFlags==='multiple'&&index===44)){
    row.faction='Maraketh';row.flags.Destroyed=true;row.relative_strength=0;row.commanders=0;
    if(destroyedExtras){row.flags.HasWeapon=true;row.flags.UnderAttack=true;row.commanders=1000000000;row.account='Fictional-Ruin#0003';}
   }
   if(later&&[70,92].includes(index))row.flags.UnderAttack=true;
   if(!later&&clearedDestroyedFlag&&index===44)row.flags.Destroyed=false;
  }
  if(later&&[0,1].includes(index))row.account='Fictional-Café#0001';
  if(later&&index===2)row.account='Fictional-<img src=x onerror=alert(1)>#0002';
  return row;
 });
 const raw=JSON.stringify({upstream:{meta:{last_update:at},data},fetched_at:at,error:null,poll_seconds:3600,events:1});
 const envelope={schema:1,league:LEAGUE,projection,source:{repository:'synthetic-test-fixture',path:'latest.json',commit:(later?'a':'b').repeat(40),git_blob:blob(raw),url:null,raw_sha256:sha(raw),provider_fetched_at:at,retrieved_at:at},meta:{last_update:at},data:data.map(({account,...r})=>r)};
 return {envelope,raw};
}
function bundle({partial=false,badLatestDigest=false,badHistoryOwner=false,badLatestOwner=false,badTopology=false,attackFlags=false,destroyedFlags=false,destroyedExtras=false,destroyedChoiceHistory=false,comparisonNoChange=false,historicalAttacks=false,comparisonRange=false,historySelectionRollover=null}={}){
 if(historySelectionRollover!==null)return rollingSelectionBundle(historySelectionRollover);
 const current=frame(newest,true,attackFlags,destroyedFlags,destroyedExtras),latest=current.envelope,old=frame(older,false,false,destroyedFlags,false,{matchFaction:comparisonNoChange,clearedDestroyedFlag:destroyedChoiceHistory}).envelope;
 const historical={projection,source:old.source,meta:old.meta,data:old.data};
 const tail={projection,source:latest.source,meta:latest.meta,data:structuredClone(latest.data)};
 if(partial)latest.data.pop();
 if(badHistoryOwner)historical.data[0].account='Synthetic historical leak#0000';
 if(badLatestOwner)latest.data[0].account='Synthetic public cache leak#0000';
 if(badTopology){historical.data[0].block_x=-3;tail.data[0].block_x=-3;}
 const observations=[historical,tail];
 if(historicalAttacks){
  for(const [at,castle,commit] of [['2026-01-01T08:00:00Z','zero','e'],['2026-01-01T09:00:00Z',67,'d'],['2026-01-01T10:00:00Z',33,'c']]){
   const earlier=frame(at,false,false,false,false,{historicalAttack:castle}).envelope;
   earlier.source.commit=commit.repeat(40);
   observations.splice(observations.length-2,0,{projection,source:earlier.source,meta:earlier.meta,data:earlier.data});
  }
 }
 if(destroyedChoiceHistory){
  const multi=frame('2026-01-01T10:00:00Z',true,false,'multiple').envelope;
  multi.source.commit='c'.repeat(40);
  observations.unshift({projection,source:multi.source,meta:multi.meta,data:multi.data});
 }
 if(comparisonRange){
  const same=frame('2026-01-01T09:00:00Z',true,false,true).envelope;
  same.source.commit='d'.repeat(40);
  observations.unshift({projection,source:same.source,meta:same.meta,data:same.data});
 }
 const history={schema:1,league:LEAGUE,projection,observations};
 const files={latest:JSON.stringify(latest),history:JSON.stringify(history),raw:current.raw};
 files.index=JSON.stringify({schema:1,league:LEAGUE,projection,latest_sha256:badLatestDigest?'0'.repeat(64):sha(files.latest),history_sha256:sha(files.history),source_last_update:newest,source_commit:latest.source.commit});
 return files;
}
// Invented actual seven-day cutoff sequence: A equals C's cutoff, B equals
// D's cutoff, and the in-window rows are unchanged as the newest advances.
function rollingSelectionBundle(stage){
 const ats=['2025-12-25T12:00:00Z','2025-12-25T13:00:00Z',newest,'2026-01-01T13:00:00Z','2026-01-01T14:00:00Z','2026-01-01T15:00:00Z'];
 const selections=[[0,1,2],[1,2,3],[2,3,4],[2,3,4,5]][stage];
 if(!selections)throw Error('Unknown fictional rollover stage');
 const snapshots=selections.map(i=>{const r=frame(ats[i],i>=2);r.envelope.source.commit=(i+10).toString(16).repeat(40);return r;});
 const current=snapshots.at(-1),latest=current.envelope;
 const observations=snapshots.map(({envelope:{projection,source,meta,data}})=>({projection,source,meta,data}));
 const files={latest:JSON.stringify(latest),history:JSON.stringify({schema:1,league:LEAGUE,projection,observations}),raw:current.raw};
 files.index=JSON.stringify({schema:1,league:LEAGUE,projection,latest_sha256:sha(files.latest),history_sha256:sha(files.history),source_last_update:latest.meta.last_update,source_commit:latest.source.commit});
 return files;
}
module.exports={bundle,frame,older,newest};
