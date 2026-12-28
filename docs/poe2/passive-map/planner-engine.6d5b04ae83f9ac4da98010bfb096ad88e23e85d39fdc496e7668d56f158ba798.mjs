// Pure state model for the verified preview graph. No browser, persistence or URL side effects.
// Graph labels: nodes[id] = {neighbors, scope:"regular"|"ascendancy", ascendancyId?,
//   root?, unsupported?, choiceGroup?, choiceParent?, cost?}; classes[classId]={root,ascendancies};
// ascendancies[id]={root,classId}. Optional exact caps are {limit,source}; null blocks that pool.
// All source-specific exceptions must already be annotated before passing a graph to this module.
const own=(x,k)=>Object.hasOwn(x,k);
const escid=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]+$/.test(x);
const pools=['regular','ascendancy'];
const validCap=v=>v===null||(v && Number.isSafeInteger(v.limit)&&v.limit>=0&&typeof v.source==='string'&&v.source.trim());
const budgetOK=x=>x&&typeof x==='object'&&Object.keys(x).length===2&&pools.every(k=>own(x,k)&&(x[k]===null||(Number.isSafeInteger(x[k])&&x[k]>=0)));
const sort=x=>[...x].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
const blocked=(code,info={})=>({ok:false,code,...info});

// Only numeric official allocation keys, no character/account information.
const shareLimit=6400;
export const attributeNames=Object.freeze({s:'Strength',d:'Dexterity',i:'Intelligence'});
const attrOK=x=>typeof x==='string'&&own(attributeNames,x);
const graphDigestOK=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
function shareFieldsOK(trace){
 return Array.isArray(trace)&&(trace.length===4||trace.length===6)&&typeof trace[0]==='string'&&/^\d{1,2}$/.test(trace[0])&&
  (trace[1]===null||typeof trace[1]==='string'&&/^[A-Za-z][A-Za-z0-9]{0,30}$/.test(trace[1]))&&
  (trace[2]===null||Number.isSafeInteger(trace[2])&&trace[2]>=0)&&
  Array.isArray(trace[3])&&trace[3].length<=512&&trace[3].every(x=>typeof x==='string'&&/^\d{1,5}$/.test(x))&&
  new Set(trace[3]).size===trace[3].length&&
  (trace.length===4||Array.isArray(trace[4])&&attrOK(trace[5])&&trace[4].length<=trace[3].length&&
   trace[4].every(row=>Array.isArray(row)&&row.length===2&&trace[3].includes(row[0])&&attrOK(row[1]))&&
   new Set(trace[4].map(row=>row[0])).size===trace[4].length);
}
export function encodeBuildFragment(graphDigest,trace){
 if(!graphDigestOK(graphDigest)||!shareFieldsOK(trace))return blocked('invalid-build-link');
 const encoded=btoa(JSON.stringify(trace)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
 const fragment='#build='+(trace.length===4?'1':'2')+'.'+graphDigest+'.'+encoded;
 return fragment.length<=shareLimit?{ok:true,fragment}:blocked('invalid-build-link');
}
export function decodeBuildFragment(fragment,graphDigest){
 if(typeof fragment!=='string'||fragment.length>shareLimit||!graphDigestOK(graphDigest))return blocked('invalid-build-link');
 const match=/^#build=(\d+)\.([0-9a-f]{64})\.([A-Za-z0-9_-]+)$/.exec(fragment);
 if(!match)return blocked('invalid-build-link');
 if(!['1','2'].includes(match[1])||graphDigest!==match[2])return blocked('build-version-mismatch');
 try{
  const fields=JSON.parse(atob(match[3].replace(/-/g,'+').replace(/_/g,'/')));
  // Require canonical encoding and reject extra fields, duplicates, or alternate symbols.
  if(encodeBuildFragment(graphDigest,fields).fragment!==fragment)return blocked('invalid-build-link');
  return {ok:true,fields};
 }catch{return blocked('invalid-build-link');}
}

export function createAllocationPlanner(graph,rules={}) {
 const nodes=graph?.nodes, classes=graph?.classes, asc=graph?.ascendancies;
 if(!nodes||!classes||!asc)throw TypeError('Scoped graph, class roots and Ascendancy roots are required');
 const caps={regular:rules.regular??null,ascendancy:rules.ascendancy??null};
 const trackRegular=rules.trackRegular===true;
 if(!pools.every(p=>validCap(caps[p])))throw TypeError('Caps need exact nonnegative values and evidence, or null');
 const cap=Object.fromEntries(pools.map(p=>[p,caps[p]&&Object.freeze({...caps[p]})]));
 const allRoots=new Set([...Object.values(classes),...Object.values(asc)].map(x=>x.root));
 const map=new Map();
 for(const [id,n] of Object.entries(nodes)){
  if(!escid(id)||!pools.includes(n.scope)||!Array.isArray(n.neighbors)||
      (n.scope==='ascendancy'&&(!escid(n.ascendancyId)||!own(asc,n.ascendancyId)))||
      (n.scope==='regular'&&n.ascendancyId!=null)||
      (n.cost!=null&&(!Number.isSafeInteger(n.cost)||n.cost<0||n.cost>1))||
      (n.choiceParent!=null&&(!escid(n.choiceParent)||!escid(n.choiceGroup)))||
      (n.choiceGroup!=null&&!escid(n.choiceGroup))||
      (n.cost===0&&(!(n.choiceParent||n.freeDirectEntry===true)||typeof n.costSource!=='string'||!n.costSource.trim())&&!allRoots.has(id)))throw TypeError('Invalid node '+id);
  const neighbors=[...new Set(n.neighbors)].filter(x=>x!==id);
  if(!neighbors.every(x=>escid(x)&&own(nodes,x)))throw TypeError('Unknown graph neighbor for '+id);
  map.set(id,Object.freeze({...n,neighbors}));
 }
 for(const [id,c] of Object.entries(classes)){
  if(!escid(id)||!own(nodes,c.root)||nodes[c.root].scope!=='regular'||!Array.isArray(c.ascendancies)||
      c.ascendancies.some(a=>!own(asc,a)||asc[a].classId!==id))throw TypeError('Invalid class root '+id);
 }
 for(const [id,a] of Object.entries(asc)){
  if(!escid(id)||!own(classes,a.classId)||!classes[a.classId].ascendancies.includes(id)||
      !own(nodes,a.root)||nodes[a.root].scope!=='ascendancy'||nodes[a.root].ascendancyId!==id)
      throw TypeError('Invalid Ascendancy root '+id);
 }
 for(const [id,n] of map)if(n.choiceParent){
  const a=map.get(n.choiceParent);
  if(!a||a.scope!==n.scope||a.ascendancyId!==n.ascendancyId||!n.neighbors.includes(n.choiceParent))throw TypeError('Invalid choice parent '+id);
 }
 function newState({classId,ascendancyId=null,playerBudget={regular:null,ascendancy:null}}){
  if(!own(classes,classId))throw RangeError('Choose a class with an official start');
  if(ascendancyId!==null&&!classes[classId].ascendancies.includes(ascendancyId))throw RangeError('Ascendancy is not available for this class');
  if(!budgetOK(playerBudget))throw RangeError('Enter actual available points separately for both pools, or leave them unknown');
  return Object.freeze({classId,ascendancyId,playerBudget:Object.freeze({...playerBudget}),allocated:Object.freeze([]),attributes:Object.freeze({}),lastAttribute:'s'});
 }
 function canonical(state,ids){
  const allocated=sort(ids), lastAttribute=state.lastAttribute??'s';
  const attributes=Object.fromEntries(allocated.filter(id=>map.get(id)?.attribute).map(id=>[id,state.attributes?.[id]??lastAttribute]));
  return Object.freeze({classId:state.classId,ascendancyId:state.ascendancyId,playerBudget:Object.freeze({...state.playerBudget}),
    allocated:Object.freeze(allocated),attributes:Object.freeze(attributes),lastAttribute});
 }
 function roots(s){return {regular:classes[s.classId].root,ascendancy:s.ascendancyId===null?null:asc[s.ascendancyId].root}}
 function eligible(s,id){
  const n=map.get(id);if(!n)return blocked('unknown-node');
  const r=roots(s);
  if(allRoots.has(id)||n.root)return blocked(id===r[n.scope]?'free-root':'foreign-root');
  if(n.scope==='ascendancy'&&n.ascendancyId!==s.ascendancyId)return blocked('wrong-ascendancy');
  if(n.unsupported)return blocked('unsupported-rule',{reason:n.unsupported});
  if(classes[s.classId].gatedNodeIds?.includes(id))return blocked('unsupported-rule',{reason:'class-specific-override-unverified'});
  return {ok:true,node:n};
 }
 function reachable(s,ids,pool){
  const root=roots(s)[pool];if(!root)return new Set();
  const seen=new Set([root]), scan=[root];
  for(let i=0;i<scan.length;i++){
   const n=map.get(scan[i]);
   // Choice leaves cannot be used as shortcuts. Start nodes of other classes/Ascendancies
   // never appear in the paid set and cannot be walked as connectors.
   if(n.choiceParent)continue;
   for(const next of n.neighbors)if(!seen.has(next)&&ids.has(next)&&map.get(next)?.scope===pool){
    const v=map.get(next);if(v.choiceParent&&v.choiceParent!==scan[i])continue;
    seen.add(next);scan.push(next);
   }
  }
  return seen;
 }
 function spend(ids){
  const out={regular:0,ascendancy:0};
  for(const id of ids){const n=map.get(id);out[n.scope]+=n.cost??1}
  return out;
 }
 function validateState(s){
  if(!s||!own(classes,s.classId)||
      (s.ascendancyId!==null&&!classes[s.classId].ascendancies.includes(s.ascendancyId))||
      !budgetOK(s.playerBudget)||!Array.isArray(s.allocated)||!s.allocated.every(escid)||new Set(s.allocated).size!==s.allocated.length)
    return blocked('invalid-state');
  const ids=new Set(s.allocated), choices=new Set();
  if(!attrOK(s.lastAttribute??'s')||typeof (s.attributes??{})!=='object'||Array.isArray(s.attributes)||
    Object.entries(s.attributes??{}).some(([id,stat])=>!ids.has(id)||!map.get(id)?.attribute||!attrOK(stat))||
    [...ids].some(id=>map.get(id)?.attribute&&!own(s.attributes??{},id)))
   return blocked('invalid-attribute-choice');
  for(const id of ids){
   const e=eligible(s,id);if(!e.ok)return {...e,affected:id};
   const n=e.node; if(n.choiceParent&&!ids.has(n.choiceParent))return blocked('choice-parent-required',{affected:id});
   if(n.choiceGroup){if(choices.has(n.choiceGroup))return blocked('mutually-exclusive',{affected:id});choices.add(n.choiceGroup)}
  }
  const points=spend(ids);
  const limits={};
  for(const pool of pools){
   const entered=s.playerBudget[pool], verified=cap[pool];
   if(entered!==null&&verified&&entered>verified.limit)return blocked('budget-above-sourced-max',{pool,entered,max:verified.limit});
   const allowed=entered!==null?entered:verified?.limit;
   limits[pool]={playerEntered:entered,sourcedMaximum:verified,allowed:allowed??null,trackOnly:pool==='regular'&&trackRegular&&allowed==null};
   if(points[pool]>0&&allowed==null&&!limits[pool].trackOnly)return blocked('points-unverified',{pool});
   if(allowed!=null&&points[pool]>allowed)return blocked('point-cap',{pool,spent:points[pool],limit:allowed});
   const seen=reachable(s,ids,pool), orphaned=sort([...ids].filter(id=>map.get(id).scope===pool&&!seen.has(id)));
   if(orphaned.length)return blocked('disconnected',{pool,affected:orphaned});
  }
  return {ok:true,points,limits};
 }
 function inspect(s,id){
  const valid=validateState(s);if(!valid.ok)return valid;
  const n=map.get(id);if(!n)return blocked('unknown-node');
  const ids=new Set(s.allocated), selected=ids.has(id)||id===roots(s)[n.scope];
  if(selected)return {ok:true,selected,canAllocate:false,canUnallocate:ids.has(id),pool:n.scope,pointCost:id===roots(s)[n.scope]?0:n.cost??1,...(!ids.has(id)?{reason:'free-root'}:{})};
  const e=eligible(s,id); if(!e.ok)return {ok:true,selected:false,canAllocate:false,canUnallocate:false,pool:n.scope,reason:e.code,evidence:e.reason};
  if(n.choiceParent&&!ids.has(n.choiceParent))return {ok:true,selected:false,canAllocate:false,canUnallocate:false,pool:n.scope,reason:'choice-parent-required'};
  ids.add(id);const possible=validateState(canonical(s,ids));
  return {ok:true,selected:false,canAllocate:possible.ok,canUnallocate:false,pool:n.scope,pointCost:n.cost??1,reason:possible.code};
 }
 function allocate(s,id){
  const valid=validateState(s);if(!valid.ok)return {...valid,state:s};
  const e=eligible(s,id);if(!e.ok)return {...e,state:s};
  const ids=new Set(s.allocated);if(ids.has(id))return blocked('already-allocated',{state:s});
  ids.add(id); const next=canonical(s,ids);const check=validateState(next);
  return check.ok?{...check,state:next}:{...check,state:s};
 }
 function chooseAttribute(s,id,choice){
  const valid=validateState(s);if(!valid.ok)return {...valid,state:s};
  if(!map.get(id)?.attribute||!Object.hasOwn(attributeNames,choice))return blocked('invalid-attribute-choice',{state:s});
  if(!s.attributes?.[id]){
   const added=allocate({...s,lastAttribute:choice},id);
   return added.ok?added:{...added,state:s};
  }
  const next=canonical({...s,lastAttribute:choice,attributes:{...s.attributes,[id]:choice}},s.allocated);
  const check=validateState(next);
  return check.ok?{...check,state:next}:{...check,state:s};
 }
 function cycleAttribute(s,id){
  const valid=validateState(s);if(!valid.ok)return {...valid,state:s};
  if(!map.get(id)?.attribute)return blocked('invalid-attribute-choice',{state:s});
  const current=s.attributes?.[id];
  if(!current)return allocate(s,id);
  let retainedPath=false;
  if(current==='i'){
   const refund=unallocate(s,id);
   if(refund.ok||refund.code!=='would-disconnect')return refund;
   retainedPath=true;
  }
  const nextChoice=current==='s'?'d':current==='d'?'i':'s';
  const next=canonical({...s,lastAttribute:nextChoice,attributes:{...s.attributes,[id]:nextChoice}},s.allocated);
  const check=validateState(next);
  return check.ok?{...check,state:next,retainedPath}:{...check,state:s};
 }
 const routeStates=new WeakMap();
 function previewRoute(s,target){
  const valid=validateState(s);if(!valid.ok)return valid;
  const e=eligible(s,target);if(!e.ok)return e;
  const chosen=new Set(s.allocated);
  if(chosen.has(target))return blocked('already-allocated');
  const pool=e.node.scope, root=roots(s)[pool], limit=valid.limits[pool].allowed;
  if(!root)return blocked('route-unavailable',{pool});
  const left=valid.limits[pool].trackOnly?Infinity:limit===null?0:limit-valid.points[pool];
  const anchors=[root,...sort(chosen)].filter(id=>map.get(id).scope===pool&&!map.get(id).choiceParent);
  const queued=[],labels=new Map(), eligibility=new Map();
  function add(id,depth,cost,parent){
   const prior=labels.get(id)||[];
   if(prior.some(l=>l.depth<=depth&&l.cost<=cost))return;
   const step={id,depth,cost,parent};
   labels.set(id,[...prior.filter(l=>!(l.depth>=depth&&l.cost>=cost)),step]);queued.push(step);
  }
  for(const id of anchors)add(id,0,0,null);
  function routeStepOK(from,id){
    const n=map.get(id);
    if(chosen.has(id)||n.scope!==pool)return false;
    // A leaf never creates access. Do not route through an exclusive choice.
    if(id!==target&&(n.choiceParent||n.choiceGroup))return false;
    if(n.choiceParent&&n.choiceParent!==from&&!chosen.has(n.choiceParent))return false;
    if(n.choiceGroup&&[...chosen].some(a=>map.get(a).choiceGroup===n.choiceGroup))return false;
    if(!eligibility.has(id))eligibility.set(id,eligible(s,id).ok);
    if(!eligibility.get(id))return false;
    return true;
  }
  let overBudget=false;
  for(let i=0;i<queued.length;i++){
   const step=queued[i];
   if(!labels.get(step.id).includes(step))continue;
   if(step.id===target){
    const path=[];
    for(let p=step;p;p=p.parent)path.unshift(p.id);
    const token=Object.freeze({ok:true,target,pool,cost:step.cost,pointsAfter:valid.points[pool]+step.cost,
      allowed:limit,anchor:path[0],steps:Object.freeze(path.slice(1)),attributeDefault:s.lastAttribute??'s'});
    routeStates.set(token,s);
    return token;
   }
   for(const id of sort(map.get(step.id).neighbors)){
    if(!routeStepOK(step.id,id))continue;
    const n=map.get(id);
    const cost=step.cost+(n.cost??1);
    if(cost>left){overBudget=true;continue;}
    add(id,step.depth+1,cost,step);
   }
  }
  if(!overBudget)return blocked('route-unavailable',{pool});
  // A skipped branch alone doesn't prove that the requested target is reachable.
  const reachableNodes=new Set(anchors), walk=[...anchors];
  for(let i=0;i<walk.length;i++)for(const id of map.get(walk[i]).neighbors){
   if(reachableNodes.has(id)||!routeStepOK(walk[i],id))continue;
   if(id===target)return blocked(limit===null?'points-unverified':'route-budget-or-blocked',{pool});
   reachableNodes.add(id);walk.push(id);
  }
  return blocked('route-unavailable',{pool});
 }
 function changeRouteAttribute(s,preview,choice){
  if(!preview||routeStates.get(preview)!==s)return blocked('stale-route');
  if(!attrOK(choice)||!preview.steps.some(id=>map.get(id)?.attribute))return blocked('invalid-attribute-choice');
  if(choice===preview.attributeDefault)return preview;
  const token=Object.freeze({...preview,attributeDefault:choice});
  routeStates.delete(preview);routeStates.set(token,s);
  return token;
 }
 function commitRoute(s,preview){
  if(!preview||routeStates.get(preview)!==s)return blocked('stale-route',{state:s});
  routeStates.delete(preview);
  // Work on temporary immutable states. Return the original on any failure.
  let next=s,result;
  for(const id of preview.steps){
   result=map.get(id)?.attribute?chooseAttribute(next,id,preview.attributeDefault):allocate(next,id);
   if(!result.ok)return {...result,state:s};
   next=result.state;
  }
  if(!result||result.points[preview.pool]!==preview.pointsAfter)return blocked('route-changed',{state:s});
  return result;
 }
 function previewRemoval(s,id){
  const valid=validateState(s);if(!valid.ok)return valid;
  const ids=new Set(s.allocated); if(!ids.delete(id))return blocked('not-paid-allocation');
  const pool=map.get(id).scope, seen=reachable(s,ids,pool);
  const affected=sort([...ids].filter(a=>map.get(a).scope===pool&&!seen.has(a)));
  return {ok:true,affected,cascade:[id,...affected],pool};
 }
 function unallocate(s,id){
  const p=previewRemoval(s,id); if(!p.ok)return {...p,state:s};
  if(p.affected.length)return blocked('would-disconnect',{state:s,affected:p.affected,cascade:p.cascade,pool:p.pool});
  const next=canonical(s,s.allocated.filter(x=>x!==id)), check=validateState(next);
  return check.ok?{...check,state:next}:{...check,state:s};
 }
 function withPlayerBudget(s,changes){
  const valid=validateState(s);if(!valid.ok)return {...valid,state:s};
  if(!changes||typeof changes!=='object'||!Object.keys(changes).every(k=>pools.includes(k)))return blocked('invalid-budget',{state:s});
  const playerBudget={...s.playerBudget,...changes};
  if(!budgetOK(playerBudget))return blocked('invalid-budget',{state:s});
  const next=canonical({...s,playerBudget},s.allocated), check=validateState(next);
  return check.ok?{...check,state:next}:{...check,state:s};
 }
 function restoreBuild(fields){
  if(!shareFieldsOK(fields))return blocked('invalid-build-link');
  const [classId,ascendancyId,regular,allocated,attrs=[],lastAttribute='s']=fields;
  const candidate={classId,ascendancyId,playerBudget:{regular,ascendancy:null},allocated,attributes:Object.fromEntries(attrs),lastAttribute};
  const check=validateState(candidate);
  return check.ok?{...check,state:canonical(candidate,allocated)}:check;
 }
 function changeAscendancy(s,ascendancyId){
  const old=validateState(s);if(!old.ok)return old;
  if(ascendancyId!==null&&!classes[s.classId].ascendancies.includes(ascendancyId))return blocked('wrong-ascendancy');
  if(s.ascendancyId===ascendancyId)return {...old,state:s};
  const next=canonical({...s,ascendancyId},s.allocated.filter(id=>map.get(id).scope==='regular'));
  const check=validateState(next);
  return check.ok?{...check,state:next}:check;
 }
 function hasPendingEffect(s,id){return Boolean(s&&own(classes,s.classId)&&classes[s.classId].pendingEffectNodeIds?.includes(id));}
 function projectNode(s,id){
  if(!s||!own(classes,s.classId)||!own(nodes,id))return null;
  return classes[s.classId].projectedNodes?.[id]??null;
 }
 return Object.freeze({newState,changeAscendancy,inspect,allocate,chooseAttribute,cycleAttribute,previewRoute,changeRouteAttribute,commitRoute,previewRemoval,unallocate,validateState,withPlayerBudget,projectNode,hasPendingEffect,restoreBuild});
}

// Adapter emits an inspectable export wider than our conservative allocation
// model; orphan preview rows remain visible in the map, not in allocation paths.
export function adaptAllocationGraph(data){
 if(data?.schemaVersion!==1||!data.nodes||!data.classes||!data.ascendancies||!data.commonNeighbors)
    throw TypeError('Expected scoped official preview adapter version 1');
 const classes={},ascendancies={},nodes={},rootIds=new Set();
 for(const [id,c] of Object.entries(data.classes)){
  if(c.previewStatus!=='normal')continue;
  const ascendancyIds=c.ascendancyIds.filter(a=>data.ascendancies[a]?.previewStatus==='normal');
  if(!c.overridePairs||typeof c.overridePairs!=='object'||Array.isArray(c.overridePairs))
      throw TypeError('Missing class override witnesses for '+id);
  const projectedNodes={},gatedNodeIds=[],pendingEffectNodeIds=[];
  // These pinned skillOverrides change the skill displayed at an existing
  // passive node, not its graph ID, edges, point pool or prerequisite.
  const cosmeticKeys=['id','skill','name','stats','icon','isNotable','grantedStrength','grantedDexterity','grantedIntelligence'];
  for(const [baseId,replacementId] of Object.entries(c.overridePairs)){
   const base=data.nodes[baseId], effect=data.sourceEffects?.[replacementId];
   if(!base||base.kind==='virtual-root'||base.ascendancyId||!effect||
       !Number.isSafeInteger(effect.skill)||String(effect.skill)!==String(replacementId)||
       typeof effect.id!=='string'||!effect.id.trim()||
       typeof effect.name!=='string'||!effect.name.trim()||
       !Array.isArray(effect.stats)||!effect.stats.length||!effect.stats.every(s=>typeof s==='string'&&s.trim())||
       Object.keys(effect).some(k=>!cosmeticKeys.includes(k))){gatedNodeIds.push(baseId);continue;}
   const exact=data.classEffects?.[id]?.[baseId];
   if(!exact||exact.id!==baseId||exact.effectId!==String(replacementId)||
     exact.rawMetadataId!==effect.id||exact.name!==effect.name||exact.icon!==(effect.icon??null)||
     !Array.isArray(exact.stats)||JSON.stringify(exact.stats)!==JSON.stringify(effect.stats)){gatedNodeIds.push(baseId);continue;}
   if(exact.supported!==true){
    // An ordinary costed slot remains spendable when the projection only swaps
    // small/notable presentation. Do not expose either base or replacement stats.
    const plainPaidSlot=exact.supported===false&&JSON.stringify(exact.unsupported)==='["allocation-role-change-unverified"]'&&
      base.allocatable===true&&base.pool==='passive'&&!base.constraint&&!base.unsupported?.length&&
      ['small','notable'].includes(base.kind)&&exact.kind===(effect.isNotable?'notable':'small')&&exact.kind!==base.kind&&Object.keys(base.flags??{}).every(k=>k==='isNotable')&&
      Array.isArray(data.commonNeighbors[baseId])&&data.commonNeighbors[baseId].some(n=>data.commonNeighbors[n]?.includes(baseId));
    if(plainPaidSlot)pendingEffectNodeIds.push(baseId);
    else gatedNodeIds.push(baseId);
    continue;
   }
   projectedNodes[baseId]=Object.freeze({baseId,skillId:String(effect.skill),metadataId:effect.id,
    name:effect.name,stats:Object.freeze([...effect.stats]),icon:typeof effect.icon==='string'?effect.icon:null});
  }
  classes[id]={root:c.startId,ascendancies:ascendancyIds,gatedNodeIds,pendingEffectNodeIds:Object.freeze(pendingEffectNodeIds),projectedNodes:Object.freeze(projectedNodes)};
  rootIds.add(c.startId);
  for(const aid of ascendancyIds){
   const a=data.ascendancies[aid];ascendancies[aid]={root:a.startId,classId:id};rootIds.add(a.startId);
  }
 }
 for(const [id,n] of Object.entries(data.nodes)){
  if(n.kind==='virtual-root'||(n.ascendancyId&&!own(ascendancies,n.ascendancyId)))continue;
  const scope=n.ascendancyId?'ascendancy':'regular';
  const root=rootIds.has(id)||n.kind==='class-start'||n.kind==='ascendancy-start';
  // Only these two exact official isFree, ungated, direct-root-entry nodes.
  // Sacred Unity and Masteries have additional conditions; do not generalize.
  const directFreeWitnesses={'8415':['Witch2','59822','Sanguimancy'],'9988':['Warrior3','5852',"Smith's Masterwork"]};
  const w=directFreeWitnesses[id];
  const free=!!(w&&n.ascendancyId===w[0]&&ascendancies[w[0]]?.root===w[1]&&n.name===w[2]&&
     n.flags?.isFree===true&&!n.constraint&&!Object.keys(n.flags).some(k=>k!=='isFree'&&k!=='isNotable')&&
     data.commonNeighbors[w[1]]?.includes(id)&&data.commonNeighbors[id]?.includes(w[1]));
  // Exact generic +5 groups use explicit per-node choice state.
  const attribute=n.kind==='attribute'&&n.pool==='passive'&&!n.ascendancyId&&!n.constraint&&
    n.flags?.isGenericAttribute===true&&Object.keys(n.flags).length===1&&
    n.unsupported?.length===1&&n.unsupported[0]==='attribute-choice-default-unverified'&&
    n.stats?.length===1&&n.stats[0]==='+5 to any [Attributes|Attribute]';
  const unsupported=!free&&!attribute&&(n.allocatable!==true||n.constraint||n.flags?.isFree||n.flags?.isMultipleChoice||n.flags?.isMultipleChoiceVariant||n.flags?.isMultipleChoiceOption);
  nodes[id]={scope,root,attribute, ...(n.ascendancyId?{ascendancyId:n.ascendancyId}:{}),neighbors:[], ...(free?{cost:0,freeDirectEntry:true,costSource:'GGG 1.0 preview export 73854d1: exact isFree node and direct entry edge'}:{}),
    unsupported:unsupported&&!root?(n.unsupported?.join(', ')||'unverified-allocation-semantics'):null};
 }
 for(const [id,n] of Object.entries(nodes)){
  if(!Array.isArray(data.commonNeighbors[id]))throw TypeError('Missing exact official neighbors for '+id);
  n.neighbors=data.commonNeighbors[id].filter(j=>own(nodes,j)&&nodes[j].scope===n.scope&&nodes[j].ascendancyId===n.ascendancyId);
 }
 return {nodes,classes,ascendancies};
}
