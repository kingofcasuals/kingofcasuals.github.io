const a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
(async()=>{
 const {createAllocationPlanner,adaptAllocationGraph}=await import('./passive_planner/engine.mjs');
 const n=(neighbors,extra={})=>({scope:'regular',neighbors,...extra});
 const fixture={
  classes:{C:{root:'root',ascendancies:[],gatedNodeIds:['denied']}, F:{root:'f',ascendancies:[]}},ascendancies:{},
  nodes:{root:n(['x','zero','denied','f']),x:n(['root','target']),zero:n(['root','zero2'],{cost:0,costSource:'fixture',freeDirectEntry:true}),
    zero2:n(['zero','target'],{cost:0,costSource:'fixture',freeDirectEntry:true}),target:n(['x','zero2']),
    denied:n(['root','secret']),secret:n(['denied']),f:n(['root','foreign']),foreign:n(['f'])}};
 const synthetic=createAllocationPlanner(fixture);
 const s=synthetic.newState({classId:'C',playerBudget:{regular:2,ascendancy:null}});
 const short=synthetic.previewRoute(s,'target');a.deepEqual(short.steps,['x','target']);a.equal(short.cost,2);
 a.deepEqual(s.allocated,[]);a.equal(synthetic.previewRoute(s,'secret').code,'route-unavailable');
 a.equal(synthetic.previewRoute(s,'foreign').code,'route-unavailable');
 const budget=synthetic.withPlayerBudget(s,{regular:1}).state;
 a.equal(synthetic.commitRoute(budget,short).code,'stale-route');
 const affordable=synthetic.previewRoute(budget,'target');
 a.deepEqual(affordable.steps,['zero','zero2','target']);a.equal(affordable.cost,1);
 a.equal(synthetic.commitRoute(budget,{...affordable}).code,'stale-route');
 const done=synthetic.commitRoute(budget,affordable);
 a.ok(done.ok);a.deepEqual(done.points,{regular:1,ascendancy:0});a.deepEqual(budget.allocated,[]);
 a.equal(synthetic.commitRoute(budget,affordable).code,'stale-route');
 const dir=path.resolve(__dirname,'../docs/poe2/passive-map');
 const file=fs.readdirSync(dir).find(s=>s.startsWith('planner-graph.367fdb33'));
 const real=createAllocationPlanner(adaptAllocationGraph(JSON.parse(fs.readFileSync(path.join(dir,file)))));
 const realS=real.newState({classId:'2',ascendancyId:'Ranger1',playerBudget:{regular:2,ascendancy:0}});
 const route=real.previewRoute(realS,'35234');
 a.deepEqual(route.steps,['56651','35234']);a.equal(route.anchor,'50459');a.equal(route.pool,'regular');a.equal(route.cost,2);
 a.ok(real.commitRoute(realS,route).ok);
 const free=real.newState({classId:'1',ascendancyId:'Witch2',playerBudget:{regular:0,ascendancy:0}});
 const sanguimancy=real.previewRoute(free,'8415');a.equal(sanguimancy.cost,0);a.deepEqual(sanguimancy.steps,['8415']);
 a.deepEqual(real.commitRoute(free,sanguimancy).points,{regular:0,ascendancy:0});
 console.log('PASS shortest and affordable separate routes, zero entry, stale/tamper/replay rejection, class/root gates, official Ranger and Witch results');
})().catch(e=>{console.error(e);process.exit(1)});
