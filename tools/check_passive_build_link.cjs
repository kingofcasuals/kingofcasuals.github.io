const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const {createAllocationPlanner,adaptAllocationGraph,encodeBuildFragment,decodeBuildFragment}=await import('./passive_planner/engine.mjs');
 const dir=path.resolve(__dirname,'../docs/poe2/passive-map');
 const file=fs.readdirSync(dir).find(s=>s.startsWith('planner-graph.367fdb33')), digest=file.split('.')[1];
 const raw=JSON.parse(fs.readFileSync(path.join(dir,file))), e=createAllocationPlanner(adaptAllocationGraph(raw),{ascendancy:{limit:8,source:'synthetic cap fixture'}});
 const claim=['1','Witch2',2,['8415','4739','18845']];
 const good=encodeBuildFragment(digest,claim);
 a.deepEqual(decodeBuildFragment(good.fragment,digest).fields,claim);
 const found=e.restoreBuild(claim);
 a.ok(found.ok);a.deepEqual(found.points,{regular:2,ascendancy:0});
 a.deepEqual(found.state.allocated,['4739','8415','18845']);a.ok(Object.isFrozen(found.state.allocated));
 a.equal(found.state.playerBudget.ascendancy,null);
 a.equal(decodeBuildFragment(good.fragment,'f'.repeat(64)).code,'build-version-mismatch');
 a.equal(decodeBuildFragment(good.fragment.replace('#build=1.','#build=9.'),digest).code,'build-version-mismatch');
 for(const fragment of [good.fragment+'=',good.fragment+'.', '#build=%00', '#build='+'a'.repeat(7000)])a.ok(!decodeBuildFragment(fragment,digest).ok);
 for(const fields of [
  ['1','Witch2',2,['8415','4739','4739']],['1','Witch2',2,Array(513).fill('1')],['1','Witch2',2,['8415'],'example-email'],
  ['1','Witch2','2',['8415']], ['1','Witch2',2,['<script>']]
 ]){a.ok(!encodeBuildFragment(digest,fields).ok);a.ok(!e.restoreBuild(fields).ok);}
 for(const [fields,code] of [
  [['1','Witch2',1,['4739','18845']],'point-cap'],[['1','Witch2',2,['18845']],'disconnected'],
  [['1','Witch2',2,['4739','50459']],'foreign-root'],[['1','Witch2',2,['4739','65535']],'unknown-node'],
  [['1','Witch2',2,['4739','17973']],'disconnected'],[['1','Witch2',2,['4739','33904']],'unsupported-rule'],[['2','Witch2',2,['8415']],'invalid-state'],
  [['1','Witch2',null,['4739']],'points-unverified']
 ]){const ret=e.restoreBuild(fields);a.equal(ret.code,code);a.ok(!('state' in ret));}
 a.ok(e.restoreBuild(['1','Witch2',null,['8415']]).ok);
 const connectedPending=['4',null,2,['10364','42857']];
 const pendingLink=encodeBuildFragment(digest,connectedPending);
 const pending=e.restoreBuild(decodeBuildFragment(pendingLink.fragment,digest).fields);
 a.ok(pending.ok);a.deepEqual(pending.points,{regular:2,ascendancy:0});a.ok(e.hasPendingEffect(pending.state,'42857'));
 a.equal(e.projectNode(pending.state,'42857'),null);
const tracking=createAllocationPlanner(adaptAllocationGraph(raw),{trackRegular:true});
 let attr=tracking.newState({classId:'1'});
 attr=tracking.allocate(attr,'44871').state;
 for(const wanted of ['s','d','i']){
  const step=tracking.cycleAttribute(attr,'56216');a.ok(step.ok);attr=step.state;
  a.equal(attr.attributes['56216'],wanted);a.equal(attr.lastAttribute,wanted);a.equal(step.points.regular,2);
 }
 attr=tracking.cycleAttribute(attr,'9485').state;a.equal(attr.attributes['9485'],'i');
 const blockedRefund=tracking.unallocate(attr,'56216');a.equal(blockedRefund.code,'would-disconnect');a.strictEqual(blockedRefund.state,attr);
 const loop=tracking.cycleAttribute(attr,'56216');a.ok(loop.ok);a.ok(loop.retainedPath);
 a.equal(loop.state.attributes['56216'],'s');a.deepEqual(loop.state.allocated,attr.allocated);a.equal(loop.points.regular,3);
 a.equal(loop.state.lastAttribute,'s');
 const tx=tracking.changeAscendancy(attr,'Witch2');a.ok(tx.ok);
 a.deepEqual(tx.state.allocated,attr.allocated);a.deepEqual(tx.state.attributes,attr.attributes);a.equal(tx.state.lastAttribute,'i');
 a.strictEqual(tracking.changeAscendancy(tx.state,'Witch2').state,tx.state);
 a.equal(tracking.changeAscendancy(tx.state,'Ranger1').code,'wrong-ascendancy');
 a.ok(!tracking.changeAscendancy({...tx.state,attributes:{}},'Witch1').ok);
 a.ok(!tracking.changeAscendancy({...tx.state,allocated:[...tx.state.allocated,'65535']},'Witch1').ok);
 a.deepEqual(tracking.changeAscendancy(tx.state,null).state,attr);
 const fragment=encodeBuildFragment(digest,['1',null,null,attr.allocated,Object.entries(attr.attributes),attr.lastAttribute]);
 a.ok(fragment.ok);a.match(fragment.fragment,/^#build=2\./);
 const restored=tracking.restoreBuild(decodeBuildFragment(fragment.fragment,digest).fields);
 a.deepEqual(restored.state,attr);
 a.equal(tracking.restoreBuild(['1',null,null,['44871','56216'],[['44871','s']],'s']).code,'invalid-attribute-choice');
 a.equal(tracking.restoreBuild(['1',null,null,['44871','56216'],[],'s']).code,'invalid-attribute-choice');
 attr=tracking.cycleAttribute(attr,'9485').state;attr=tracking.cycleAttribute(attr,'56216').state;
 a.deepEqual(attr.allocated,['44871']);a.equal(attr.lastAttribute,'i');
 console.log('PASS exact Attribute cycle, shared last pick, dependent refund, version 2 atomic choices');
 console.log('PASS version/hash strict, exact split restore, null and free, bounded/canonical shape, invalid allocations atomically reject');
 const currentDigest='e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
 const current=JSON.parse(fs.readFileSync(path.join(dir,'planner-graph.'+currentDigest+'.json')));
 a.equal(decodeBuildFragment(good.fragment,currentDigest).code,'build-version-mismatch');
 a.deepEqual(raw.classes,current.classes);a.deepEqual(raw.ascendancies,current.ascendancies);a.deepEqual(raw.classEffects,current.classEffects);
 a.equal(raw.nodes['27417'].name,"Prospero's Pact");a.equal(current.nodes['27417'].name,'Explosives Expert');a.equal(current.nodes['9609'].name,"Prospero's Pact");
 a.equal(raw.nodes['18849'].name,'Shaper of Winter');a.equal(current.nodes['18849'],undefined);
 for(const id of ['12795','57253']){
  a.equal(current.nodes[id].allocatable,false,'source grant does not prove allocation semantics');
  a.equal(current.nodes[id].flags.grantedPassivePoints,4);
  a.ok(current.nodes[id].stats.includes('Grants 4 Passive Skill Points'));
 }

 const planner101=createAllocationPlanner(adaptAllocationGraph(current),{trackRegular:true});
 const newPlan=planner101.allocate(planner101.newState({classId:'1'}),'4739');a.ok(newPlan.ok);
 const currentLink=encodeBuildFragment(currentDigest,['1',null,null,newPlan.state.allocated]);
 a.ok(currentLink.ok);a.equal(decodeBuildFragment(currentLink.fragment,digest).code,'build-version-mismatch');
 a.ok(planner101.restoreBuild(decodeBuildFragment(currentLink.fragment,currentDigest).fields).ok);
 const archive=fs.readFileSync(path.join(dir,'preview-1.0.0.html'),'utf8');
 a.match(archive,/Archived 1\.0 passive tree map/);
 const archiveScript=archive.match(/<script type="module" src="([^"]+)">/)[1];
 a.match(fs.readFileSync(path.join(dir,archiveScript),'utf8'),new RegExp(digest));
 console.log('PASS exact 1.0.1 graph first allocation/share, old archive exact build and incompatible version rejection');

})().catch(e=>{console.error(e);process.exit(1)});
