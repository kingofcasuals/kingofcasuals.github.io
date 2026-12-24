async function checkVersion(archive){
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const folder=path.resolve(__dirname,'../docs/poe2/passive-map');
const tree=JSON.parse(fs.readFileSync(path.join(folder,fs.readdirSync(folder).find(f=>f.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
const chain=[['52980',1.6,8.3],['44343',-2.5,8.1],['55276',0.3,8.49],['13411',-5.7,6.3]];
const core=Object.entries(tree.nodes).filter(([,n])=>!n[5]&&n[4]!=='ascendancy');
const x=core.map(([,n])=>n[0]),y=core.map(([,n])=>n[1]);
const [sx,sy]=tree.nodes['44683'];
return (async()=>{
 const engine=process.env.GUIDE_BROWSER||'chromium', publicRun=process.env.GUIDE_VERIFY_PUBLIC;
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(publicRun?{proxy:{server:process.env.https_proxy}}:{})});
 try{for(const width of [320,390,1280]){
  const touch=width<671, p=await b.newPage({viewport:{width,height:840},hasTouch:touch,ignoreHTTPSErrors:!!publicRun}),q=id=>p.locator('#'+id);
  p.setDefaultTimeout(28000);
  await p.goto(new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href,{waitUntil:'domcontentloaded'});
  await q('planner-class').selectOption({label:'Shadow'});await q('planner-apply').click();
  const pickCount=()=>q('planner-summary').locator('.planner-pick').count(), pick=id=>q('planner-summary').locator('[data-planner-focus="node:'+id+'"]').count();
  const coords=async id=>{
   await q('map').scrollIntoViewIfNeeded();const r=await q('map').boundingBox(),[u,v]=tree.nodes[id];
   const s=Math.max(.037,Math.min(r.width/(Math.max(...x)-Math.min(...x)+1800),r.height/(Math.max(...y)-Math.min(...y)+1800)));
   return [r.x+r.width/2+(u-sx)*s,r.y+r.height/2+(v-sy)*s];
  };
  const tap=(x,y)=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  a.equal(await pickCount(),0);
  if(touch){
   for(const [i,[id,dx,dy]] of chain.entries()){
    const [x,y]=await coords(id);
    await tap(x+dx,y+dy);
    a.equal(await pick(id),1,'tap allocated the exact node '+id);
    a.equal(await pickCount(),i+1,'off-center tap should allocate exactly one connected passive: '+id);
    a.equal(await q('planner-map-confirm').isVisible(),false,'the single-node action must not rely on Add route');
   }
   const saved=()=>p.evaluate(()=>localStorage.getItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
   const before=await saved();
   const [hx,hy]=await coords('55276'),[jx,jy]=await coords('13411');
   await tap((hx+jx)/2,(hy+jy)/2);a.equal(await pickCount(),4,'ambiguous tap must not refund or allocate');a.equal(await saved(),before,'ambiguous tap must not toggle an Attribute');
   await q('node').locator('h2').waitFor();a.equal(await q('planner-map-confirm').isVisible(),false);
   await q('map').scrollIntoViewIfNeeded();const r=await q('map').boundingBox();await tap(r.x+4,r.y+r.height/2);a.equal(await pickCount(),4,'empty map touch must not spend a point');
  }else{
   const [x,y]=await coords(chain[0][0]);await tap(x+chain[0][1],y+chain[0][2]);a.equal(await pickCount(),0,'mouse uncertainty limit unchanged');
   await tap(x,y);a.equal(await pickCount(),1);a.equal(await pick('52980'),1);
  }
  await p.close();console.log('PASS',engine,width,touch?'four separate first taps; ambiguous and empty taps change nothing':'desktop mouse remains precise');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
