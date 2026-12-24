async function checkVersion(archive){
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
return (async()=>{
 const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const touch of [false,true]){
  const p=await b.newPage({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000);
  const q=id=>p.locator('#'+id), pane=q('node'), pickCount=()=>q('planner-summary').locator('.planner-pick').count();
  await p.goto(new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href);
  await q('planner-class').selectOption('4');await q('planner-apply').press('Enter');
  a.equal(await pane.locator('h2').textContent(),'Shadow starting point');
  const files=path.resolve(__dirname,'../docs/poe2/passive-map');
  const tree=JSON.parse(fs.readFileSync(path.join(files,fs.readdirSync(files).find(f=>f.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
  const core=Object.entries(tree.nodes).filter(([,n])=>!n[5]&&n[4]!=='ascendancy'),start=tree.nodes['44683'];
  const xlist=core.map(([,n])=>n[0]), ylist=core.map(([,n])=>n[1]);
  const k=()=>q('map').boundingBox();let zooms=0;
  async function geometry(id,edge=0){
   await q('map').scrollIntoViewIfNeeded();const r=await k();
   const fit=Math.min(r.width/(Math.max(...xlist)-Math.min(...xlist)+1800),r.height/(Math.max(...ylist)-Math.min(...ylist)+1800));
   const scale=Math.min(.14,Math.max(.037,fit)*1.36**zooms);
   const at=n=>[r.x+r.width/2+(n[0]-start[0])*scale,r.y+r.height/2+(n[1]-start[1])*scale];
   const [x,y]=at(tree.nodes[id]);
   if(!edge)return [x,y];
   const choices=[[edge,0],[-edge,0],[0,edge],[0,-edge]];
   const ranked=choices.map(([dx,dy])=>[x+dx,y+dy,Math.min(...core.filter(([j,n])=>j!==id&&n[2]).map(([,n])=>{const [u,v]=at(n);return Math.hypot(x+dx-u,y+dy-v);}))]).sort((a,b)=>b[2]-a[2]);
   a.ok(ranked[0][2]-edge>=3,'the off-center target must have no competing passive');
   return ranked[0].slice(0,2);
  }
  const click=async(id,edge=0,right=0)=>{const xy=await geometry(id,edge);xy[0]+=right;if(touch)await p.touchscreen.tap(...xy);else await p.mouse.click(...xy);};
  for(const [i,id] of ['52980','44343','55276','13411'].entries()){
   await click(id);a.equal(await pickCount(),i+1,'single uncentered click must allocate exact '+id);
  }
  await pane.getByText('+5 to Strength',{exact:true}).waitFor();
  await click('13411');await pane.getByText('+5 to Dexterity',{exact:true}).waitFor();
  await click('13411');await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
  const actions=q('planner-actions');
  a.equal(await actions.getByRole('button',{name:"Remove Attribute point",exact:true}).count(),1,'one refund action on blue leaf');
  await click('13411',0,8);a.equal(await pickCount(),3,'actual screenshot right +8 click refunds at normal zoom');
  await click('13411',0,8);a.equal(await pickCount(),4,'actual screenshot right +8 click re-adds at normal zoom');
  await pane.getByText('+5 to Strength',{exact:true}).waitFor();
  await click('13411');await pane.getByText('+5 to Dexterity',{exact:true}).waitFor();
  await click('13411');await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
  for(let i=0;i<2;i++){await q('zoom-in').press('Enter');zooms++;}
  await click('13411',10);a.equal(await pickCount(),3,'one click inside selected blue ring refunds');
  await click('13411',8);a.equal(await pickCount(),4,'one click inside selected blank circle reallocates');
  await pane.getByText('+5 to Strength',{exact:true}).waitFor();
  await click('55276');await pane.getByText('+5 to Dexterity',{exact:true}).waitFor();
  await click('55276');await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
  a.equal(await actions.getByRole('button',{name:"Remove Attribute point",exact:true}).count(),0,'no redundant refund where path would break');
  a.ok(await q('planner-refund').isDisabled());
  a.match(await q('planner-action-status').textContent(),/keeps your path connected/);
  a.ok(await actions.getByRole('button',{name:'Change to Strength',exact:true}).isEnabled());
  await click('55276');await pane.getByText('+5 to Strength',{exact:true}).waitFor();a.equal(await pickCount(),4);
  a.match(await q('planner-action-status').textContent(),/stays allocated/);
  a.deepEqual(errors,[]);await p.close();
  console.log('PASS '+(touch?'390 touch':'1280 mouse')+': exact uncentered Shadow 52980→44343→55276→13411 once each; blue leaf +10px refunds, +8px readds, blue interior wraps red without dropping descendants; distinct actions');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
