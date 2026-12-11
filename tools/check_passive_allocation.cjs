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
assert.deepEqual(graphFiles,['planner-graph.c08ded446b7a26c413000de310dd2493e3c6c154939b88711da6a5848a4c63e0.json']);
const graphPath=require('node:path').join(directory,graphFiles[0]);
const {groupPlannerStats}=await import('./passive_planner/summary.mjs');
const totals=[{type:'increased',stat:'Projectile Damage',amount:20,lines:2}];
assert.deepEqual(groupPlannerStats([{stats:['10% increased [Projectile] Damage']},{stats:['10% increased Projectile Damage']}]),totals);
{
 const bytes=fs.readFileSync(graphPath);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'c08ded446b7a26c413000de310dd2493e3c6c154939b88711da6a5848a4c63e0');
 const official=JSON.parse(bytes);const adapted=adaptAllocationGraph(official);const exact=createAllocationPlanner(adapted);
 let r=exact.newState({classId:'2',ascendancyId:'Ranger1',playerBudget:{regular:4,ascendancy:2}});
 for(const id of ['56651','35234','3987']){const next=exact.allocate(r,id);assert(next.ok);r=next.state;}
 assert.deepEqual(exact.validateState(r).points,{regular:2,ascendancy:1});
 assert.equal(exact.unallocate(r,'56651').code,'would-disconnect');
 assert.equal(exact.allocate(r,'54447').code,'foreign-root');
 assert.equal(exact.inspect(exact.newState({classId:'1',playerBudget:{regular:4,ascendancy:1}}),'4739').evidence,'class-specific-override-unverified');
 assert.throws(()=>exact.newState({classId:'2',ascendancyId:'Ranger2'}));
 assert.throws(()=>exact.newState({classId:'1',ascendancyId:'Witch3b'}));
 console.log('PASS pinned adapter: legal Ranger and Deadeye paths, exact split budgets, foreign root, Witch override, unsupported branches blocked');
}

})().catch(e=>{console.error(e);process.exit(1)});
