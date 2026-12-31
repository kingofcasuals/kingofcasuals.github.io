// The optional comparison reads exported records only. It never changes a plan.
const archivedReviewFile='./@ARCHIVED_REVIEW_FILE@';
const archiveReview=$('archived-pick-review'),archiveReviewSummary=$('archived-pick-review-toggle'),
 archiveReviewStatus=$('archived-pick-review-status'),archiveReviewList=$('archived-pick-review-list');
const archiveReviewOld='367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5',
 archiveReviewCurrent='e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
const archiveReviewMax=25*1024;
let archiveReviewOwner=null,archiveReviewArm=null,archiveReviewController=null;
const reviewEligible=()=>Boolean(planVisible&&planner&&planState?.allocated.length&&
 !(location.hash.startsWith('#build=')&&rejectedBuildHash===location.hash));
function clearArchivedReview(){
 archiveReviewArm=null;
 archiveReviewController?.abort();archiveReviewController=null;
 archiveReviewStatus.textContent='';archiveReviewList.replaceChildren();
}
function syncArchivedReview(force=false){
 const owner=reviewEligible()?planState:null;
 if(force||owner!==archiveReviewOwner){
  clearArchivedReview();archiveReview.open=false;archiveReviewOwner=owner;
 }
 archiveReview.hidden=!owner;
}
const reviewFields=['choiceOptionIds','flags','grantedSkill','name','stats','variants'];
const reviewScopes=['unsupported','variants','constraint','choiceOptionIds','grantedSkill','attribute','mastery','jewel-socket','class-effect-slot','not-ordinary-allocatable'];
const reviewFieldLabels={choiceOptionIds:'Choice options',flags:'Special rule markers',grantedSkill:'Granted skill',name:'Name',stats:'Stat lines',variants:'Variants'};
const reviewId=id=>typeof id==='string'&&/^[0-9]{1,5}$/.test(id);
const reviewText=s=>typeof s==='string'&&s.length>0&&s.length<=4096;
function reviewKeys(x,keys){return x&&typeof x==='object'&&!Array.isArray(x)&&
 JSON.stringify(Object.keys(x).sort())===JSON.stringify([...keys].sort());}
function reviewListOk(xs,test){return Array.isArray(xs)&&xs.length<=128&&xs.every(test)&&new Set(xs).size===xs.length;}
function readArchivedReview(x){
 if(!reviewKeys(x,['schema','old','current','coverage','records'])||x.schema!==1||
  x.old!==archiveReviewOld||x.current!==archiveReviewCurrent||
  !reviewKeys(x.coverage,['oldNodes','currentNodes','sharedAffected','removed','newOnly','classEffectsRecordDiff','overrideNeighborsDiff','sourceEffectsReferencedDiff','unsupportedSemanticComparison'])||
  x.coverage.oldNodes!==5606||x.coverage.currentNodes!==5643||x.coverage.sharedAffected!==64||
  x.coverage.removed!==1||x.coverage.newOnly!==38||x.coverage.classEffectsRecordDiff!==0||
  x.coverage.overrideNeighborsDiff!==0||x.coverage.sourceEffectsReferencedDiff!==0||x.coverage.unsupportedSemanticComparison!==false||
  !Array.isArray(x.records)||x.records.length!==65)throw Error('comparison schema');
 let previous=-1,removed=0,recordCount=0,edgeCount=0,lineCount=0;
 for(const row of x.records){
  const keys=['id','oldName','newName','fields','oldScope','newScope','kind','removed'];
  for(const k of ['neighbors','lines','context'])if(Object.hasOwn(row,k))keys.push(k);
  if(!reviewKeys(row,keys)||!reviewId(row.id)||Number(row.id)<=previous||
    !reviewText(row.oldName)||!reviewText(row.kind)||typeof row.removed!=='boolean'||
    (row.removed?row.newName!==null:!reviewText(row.newName))||
    !reviewListOk(row.fields,k=>reviewFields.includes(k))||
    !reviewListOk(row.oldScope,k=>reviewScopes.includes(k))||
    !reviewListOk(row.newScope,k=>reviewScopes.includes(k)))throw Error('comparison row');
  previous=Number(row.id);
  if(row.removed){if(row.id!=='18849'||row.fields.length)throw Error('removed row');removed++;}
  if(row.fields.length)recordCount++;
  if(row.neighbors){
   if(!Array.isArray(row.neighbors)||row.neighbors.length!==2||!row.neighbors.every(x=>reviewListOk(x,reviewId))||
     JSON.stringify(row.neighbors[0])===JSON.stringify(row.neighbors[1]))throw Error('connection row');
   if(!row.removed)edgeCount++;
  }
  if(!row.removed&&!row.fields.length&&!row.neighbors)throw Error('empty change');
  if(row.lines){
   if(!Array.isArray(row.lines)||row.lines.length!==2||!row.lines.every(x=>reviewListOk(x,reviewText))||
     row.removed||row.fields.join(',')!=='stats'||row.oldScope.length||row.newScope.length||
     row.neighbors||row.oldName!==row.newName)throw Error('stat line row');
   lineCount++;
  }
  if(row.context){
   const valid=row.id==='27417'?reviewKeys(row.context,['currentNameAtDifferentId','note'])&&row.context.currentNameAtDifferentId==='9609':
     ['18849','39640'].includes(row.id)&&reviewKeys(row.context,['relatedCurrentId','note'])&&row.context.relatedCurrentId==='39640';
   if(!valid||!reviewText(row.context.note))throw Error('context row');
  }
 }
 if(removed!==1||recordCount!==56||edgeCount!==10||lineCount!==11)throw Error('incomplete comparison');
 return new Map(x.records.map(r=>[r.id,r]));
}
async function loadArchivedReview(signal){
 const url=new URL(archivedReviewFile,import.meta.url);
 const match=/\/passive-map\/archived-pick-review\.([a-f0-9]{64})\.json$/.exec(url.pathname);
 if(!match||url.origin!==location.origin||url.search||url.hash)throw Error('comparison URL');
 const response=await fetch(url,{signal,redirect:'error'});
 if(!response.ok||response.url!==url.href||!response.body||response.redirected)throw Error('comparison response');
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   total+=value.byteLength;if(total>archiveReviewMax){await reader.cancel();throw Error('comparison size');}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 if(!total)throw Error('empty comparison');
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 const hashed=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hashed!==match[1])throw Error('comparison digest');
 return readArchivedReview(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
function renderArchivedReview(rows,state){
 const output=document.createDocumentFragment();let count=0,uncertain=0;
 for(const id of state.allocated){
  const row=rows.get(id),scope=planner.archivedReviewScope(state,id);
  const unknown=scope.unknown||Boolean(row&&(row.oldScope.length||row.newScope.length));
  if(unknown)uncertain++;
  if(!row)continue;
  count++;
  const li=el('li'),categories=[];
  if(row.fields.length)categories.push('record');
  if(row.neighbors&&!row.removed)categories.push('connections');
  if(row.removed)categories.push('removed');
  if(unknown)categories.push('uncertainty');
  li.dataset.reviewNode=id;li.dataset.reviewCategories=categories.join(' ');
  li.append(el('strong','1.0 preview: '+row.oldName+' (node '+id+')'));
  li.append(el('p','1.0.1 export: '+(row.removed?'Not in current export':row.newName)));
  if(row.fields.length)li.append(el('p','Record changed: '+row.fields.map(k=>reviewFieldLabels[k]).join(', ')+'.'));
  if(row.neighbors&&!row.removed)li.append(el('p','Connections changed.'));
  if(row.removed)li.append(el('p','This old node ID is absent from the current export.'));
  if(unknown)li.append(el('p','Special choice/effect — not compared.'));
  if(scope.classEffect)li.append(el('p','Your saved pick uses a class-specific effect. This is a difference in the raw base record only.'));
  if(row.lines){
   li.append(el('p','1.0 preview: '+row.lines[0].map(clean).join(' · ')));
   li.append(el('p','1.0.1 export: '+row.lines[1].map(clean).join(' · ')));
  }
  if(row.id==='27417')li.append(el('p','The name Prospero’s Pact appears at current node 9609. No migration is inferred.'));
  if(row.id==='18849'||row.id==='39640')li.append(el('p','Shaper of Storms at node 39640 has a changed record and connections. No replacement or migration is inferred.'));
  output.append(li);
 }
 archiveReviewList.replaceChildren(output);
 archiveReviewStatus.textContent=count+' of '+state.allocated.length+' selected picks have recorded differences. '+uncertain+' selected picks need separate rule or effect checking.';
 if(count<state.allocated.length)archiveReviewStatus.append(document.createTextNode(' No raw record or connection differences listed for the other selected picks. This is not a migration or mechanics check.'));
}
archiveReviewSummary.addEventListener('click',event=>{
 if(archiveReview.open){clearArchivedReview();return;}
 if(event.isTrusted&&!event.defaultPrevented&&reviewEligible()&&archiveReviewOwner===planState)
  archiveReviewArm=planState;
});
archiveReview.addEventListener('toggle',async()=>{
 if(!archiveReview.open){clearArchivedReview();return;}
 const state=archiveReviewArm;archiveReviewArm=null;
 if(!state||state!==archiveReviewOwner||state!==planState||!reviewEligible()){
  clearArchivedReview();archiveReview.open=false;return;
 }
 const controller=new AbortController();archiveReviewController=controller;
 const stillOwns=()=>archiveReviewController===controller&&archiveReview.open&&reviewEligible()&&
  archiveReviewOwner===state&&planState===state;
 archiveReviewStatus.textContent='Loading selected-pick comparison…';
 const deadline=setTimeout(()=>controller.abort(),8000);
 try{
  const rows=await loadArchivedReview(controller.signal);
  if(!stillOwns())return;
  if(controller.signal.aborted)throw Error('comparison expired');
  renderArchivedReview(rows,state);
 }catch{
  if(stillOwns()){archiveReviewList.replaceChildren();archiveReviewStatus.textContent='Couldn’t load the comparison. Close and reopen to try again.';}
 }finally{
  clearTimeout(deadline);if(archiveReviewController===controller)archiveReviewController=null;
 }
});
window.addEventListener('hashchange',()=>syncArchivedReview(true));
window.addEventListener('popstate',()=>syncArchivedReview(true));
window.addEventListener('pagehide',()=>syncArchivedReview(true));
window.addEventListener('pageshow',event=>{if(event.persisted)syncArchivedReview(true);});
