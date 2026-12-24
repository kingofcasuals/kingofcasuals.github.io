const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
(async()=>{const {createAllocationPlanner,adaptAllocationGraph}=await import('./passive_planner/engine.mjs');
const node=(neighbors,opts={})=>({scope:'regular',neighbors,...opts});
const asc=(neighbors,opts={})=>node(neighbors,{scope:'ascendancy',ascendancyId:'A',...opts});
const fixture={
 classes:{X:{root:'r',ascendancies:['A']},Y:{root:'foreign',ascendancies:[]}},
 ascendancies:{A:{root:'ar',classId:'X'}},
 nodes:{r:node(['left','right','foreign']),left:node(['r','join']),right:node(['r','join']),join:node(['left','right','tail']),tail:node(['join']),
 foreign:node(['r','behind']),behind:node(['foreign']),special:node(['r'],{unsupported:'mastery'}),
 ar:asc(['fork']),fork:asc(['ar','a','b']),a:asc(['fork'],{choiceGroup:'fork-choice',choiceParent:'fork',cost:0,costSource:'synthetic witness'}),
 b:asc(['fork'],{choiceGroup:'fork-choice',choiceParent:'fork',cost:0,costSource:'synthetic witness'})}};
const rule={regular:{limit:4,source:'synthetic cap test fixture'},ascendancy:{limit:2,source:'synthetic separate cap'}};
let plan=createAllocationPlanner(fixture,rule),s=plan.newState({classId:'X',ascendancyId:'A'});
assert.throws(()=>plan.newState({classId:'Y',ascendancyId:'A'}));
assert.equal(plan.inspect(s,'r').reason,'free-root');assert.equal(plan.allocate(s,'foreign').code,'foreign-root');
assert.equal(plan.allocate(s,'behind').code,'disconnected');assert.equal(plan.allocate(s,'special').code,'unsupported-rule');
assert.equal(plan.allocate(s,'a').code,'choice-parent-required');
const yes=(id)=>{const r=plan.allocate(s,id);assert.equal(r.ok,true,JSON.stringify(r));s=r.state;return r};
yes('left');yes('join');yes('tail');assert.equal(plan.unallocate(s,'left').code,'would-disconnect');
assert.deepEqual(plan.previewRemoval(s,'left').affected,['join','tail']);
yes('right');let remove=plan.unallocate(s,'left');assert.ok(remove.ok);s=remove.state;
yes('fork');let r=yes('a');assert.deepEqual(r.points,{regular:3,ascendancy:1});assert.equal(plan.allocate(s,'b').code,'mutually-exclusive');
assert.equal(plan.unallocate(s,'fork').code,'would-disconnect');assert.equal(plan.validateState(JSON.parse(JSON.stringify(s))).ok,true);
assert.equal(plan.validateState({...s,allocated:['right','right']}).code,'invalid-state');
assert.equal(plan.withPlayerBudget(s,{regular:2}).code,'point-cap');assert.equal(plan.withPlayerBudget(s,{regular:5}).code,'budget-above-sourced-max');
const unknown=createAllocationPlanner(fixture);let entered=unknown.newState({classId:'X',ascendancyId:'A'});assert.equal(unknown.allocate(entered,'left').code,'points-unverified');let u=unknown.withPlayerBudget(entered,{regular:1});assert.ok(u.ok);entered=u.state;
assert.equal(unknown.allocate(entered,'fork').code,'points-unverified');const used=unknown.allocate(entered,'left');assert.equal(used.limits.regular.sourcedMaximum,null);assert.equal(used.limits.regular.playerEntered,1);
console.log('PASS synthetic caps/null, entered budget vs sourced cap, dual pools, exact choice, foreign roots, alternate reconnect, removal blocked, tampered state');
const directory=require('node:path').join(__dirname,'../docs/poe2/passive-map');
const graphFiles=fs.readdirSync(directory).filter(name=>/^planner-graph\.[a-f0-9]{64}\.json$/.test(name));
assert.deepEqual(graphFiles.sort(),['planner-graph.367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5.json','planner-graph.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a.json']);
const graphPath=require('node:path').join(directory,graphFiles[0]);
const {groupPlannerStats}=await import('./passive_planner/summary.mjs');
assert.deepEqual(groupPlannerStats([{stats:['10% increased [Projectile] Damage','50% more Spell Damage','15% increased Attack Damage while Moving','20% increased Fire Damage\nwhile on Full Life']},{kind:'choice',stats:['+5 to Strength']}]),[{type:'increased',stat:'Projectile Damage',amount:10,lines:1}]);
const totals=[{type:'increased',stat:'Projectile Damage',amount:20,lines:2}];
assert.deepEqual(groupPlannerStats([{stats:['10% increased [Projectile] Damage']},{stats:['10% increased Projectile Damage']}]),totals);
{
 const bytes=fs.readFileSync(graphPath);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5');
 const official=JSON.parse(bytes);const adapted=adaptAllocationGraph(official);const exact=createAllocationPlanner(adapted);
 let r=exact.newState({classId:'2',ascendancyId:'Ranger1',playerBudget:{regular:4,ascendancy:2}});
 for(const id of ['56651','35234','3987']){const next=exact.allocate(r,id);assert(next.ok);r=next.state;}
 assert.deepEqual(exact.validateState(r).points,{regular:2,ascendancy:1});
 assert.equal(exact.unallocate(r,'56651').code,'would-disconnect');
 assert.equal(exact.allocate(r,'54447').code,'foreign-root');
 const witnesses={'1':['4739','17306'],'2':['13828',null],'3':['59779','57676'],'4':['10364','19902'],'6':['3936','12901'],'7':['4739',null],'8':['13828',null],'9':['59779','36777'],'10':['10364','8656'],'11':['13855',null]};
 for(const [klass,[id,replacement]] of Object.entries(witnesses)){
  const state=exact.newState({classId:klass,playerBudget:{regular:1,ascendancy:null}});
  assert.equal(exact.inspect(state,id).canAllocate,true,klass+':'+id);
  const result=exact.allocate(state,id);assert(result.ok);assert.deepEqual(result.points,{regular:1,ascendancy:0});assert(exact.unallocate(result.state,id).ok);
  const projected=exact.projectNode(state,id);
  if(replacement){assert.equal(projected.skillId,replacement);assert.deepEqual(projected.stats,official.sourceEffects[replacement].stats);}
  else assert.equal(projected,null);
  console.log(official.classes[klass].name,id,replacement??'base',(projected??official.nodes[id]).stats.join('; '));
 }
 const restricted=structuredClone(official);restricted.sourceEffects['17306'].unlockConstraint={nodes:[123]};
 const conservative=createAllocationPlanner(adaptAllocationGraph(restricted));const state=conservative.newState({classId:'1',playerBudget:{regular:2,ascendancy:null}});
 assert.equal(conservative.projectNode(state,'4739'),null);assert.equal(conservative.inspect(state,'4739').evidence,'class-specific-override-unverified');
 assert.equal(exact.inspect(exact.newState({classId:'11',playerBudget:{regular:4,ascendancy:1}}),'58058').reason,'unsupported-rule');
 assert.throws(()=>exact.newState({classId:'2',ascendancyId:'Ranger2'}));
 assert.throws(()=>exact.newState({classId:'1',ascendancyId:'Witch3b'}));
 const passed=[],held=[],pending=[];
 for(const [classId,slots] of Object.entries(official.classEffects)){
  if(!Object.hasOwn(adapted.classes,classId))continue;
  const state=exact.newState({classId,playerBudget:{regular:99,ascendancy:null}});
  for(const [id,slot] of Object.entries(slots)){
   const projected=exact.projectNode(state,id);
   if(slot.supported){assert.equal(projected?.skillId,slot.effectId,classId+':'+id);passed.push(id);}
   else if(exact.hasPendingEffect(state,id)){assert.equal(projected,null,classId+':'+id);assert.equal(exact.inspect(state,id).pointCost,1);pending.push(id);}
   else{assert.equal(projected,null,classId+':'+id);assert(!exact.inspect(state,id).canAllocate,classId+':'+id);held.push(id);}
  }
 }
 assert.equal(passed.length,206);assert.equal(held.length,2);assert.equal(pending.length,15);
 const shadow=exact.newState({classId:'4',playerBudget:{regular:3,ascendancy:null}});
 assert(!exact.allocate(shadow,'42857').ok);
 const opened=exact.allocate(shadow,'10364');assert(opened.ok);
 const selected=exact.allocate(opened.state,'42857');assert(selected.ok);
 assert.deepEqual(selected.points,{regular:2,ascendancy:0});
 assert(exact.unallocate(selected.state,'42857').ok);
 const connected=exact.allocate(selected.state,'7576');assert(connected.ok);
 assert.equal(exact.unallocate(connected.state,'42857').code,'would-disconnect');
 const changed=structuredClone(official);changed.sourceEffects['32558'].unlockConstraint={};
 const strict=createAllocationPlanner(adaptAllocationGraph(changed));assert(!strict.hasPendingEffect(shadow,'42857'));
 const missing=structuredClone(official);delete missing.classEffects;
 const unavailable=createAllocationPlanner(adaptAllocationGraph(missing));
 const ms=unavailable.newState({classId:'1',playerBudget:{regular:1,ascendancy:null}});
 assert.equal(unavailable.projectNode(ms,'4739'),null);
 assert(!unavailable.inspect(ms,'4739').canAllocate);
 console.log('PASS all 206 explicitly supported projections and 15 known-cost slots without stat projection, and two missing slots, missing adapter fails closed');
 for(const [ascId,a] of Object.entries(adapted.ascendancies)){
  const state=exact.newState({classId:a.classId,ascendancyId:ascId,playerBudget:{regular:null,ascendancy:2}});
  const id=adapted.nodes[a.root].neighbors.find(id=>exact.inspect(state,id).canAllocate);
  assert(id,ascId+' needs a verified opener');assert(exact.allocate(state,id).ok);
 }
 assert.equal(Object.keys(adapted.ascendancies).length,26);
 for(const [ascId,klass,id] of [['Witch2','1','8415'],['Warrior3','6','9988']]){
  const state=exact.newState({classId:klass,ascendancyId:ascId});
  assert.equal(exact.inspect(state,id).pointCost,0);
  const free=exact.allocate(state,id);assert(free.ok);assert.deepEqual(free.points,{regular:0,ascendancy:0});
  if(ascId!=='Witch2')continue;
  const paid=adapted.nodes[id].neighbors.find(n=>!adapted.nodes[n].root&&!adapted.nodes[n].unsupported&&adapted.nodes[n].scope==='ascendancy');
  assert.equal(exact.allocate(free.state,paid).code,'points-unverified');
  const budgeted=exact.withPlayerBudget(free.state,{ascendancy:1});const next=exact.allocate(budgeted.state,paid);assert(next.ok);assert.equal(next.points.ascendancy,1);
  if(ascId==='Witch2'){assert.equal(exact.unallocate(next.state,id).code,'would-disconnect');assert(!exact.allocate(exact.newState({classId:klass,ascendancyId:'Witch1'}),id).ok);}
 }
 console.log('PASS 26 standalone allocation branches, two exact free entries, dependent paid cost and unsupported paths');
 console.log('PASS pinned adapter: legal Ranger and Deadeye paths, exact split budgets, foreign root, all ten starting classes, exact skill override stats, unsupported branches blocked');
}

})().catch(e=>{console.error(e);process.exit(1)});
