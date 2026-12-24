async function checkVersion(archive){
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href,executablePath=process.env.GUIDE_BROWSER_EXECUTABLE;
const files=path.resolve(__dirname,'../docs/poe2/passive-map');
const {nodes}=JSON.parse(fs.readFileSync(path.join(files,fs.readdirSync(files).find(f=>f.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
const core=Object.values(nodes).filter(n=>!n[5]&&n[4]!=='ascendancy');
const span=axis=>Math.max(...core.map(n=>n[axis]))-Math.min(...core.map(n=>n[axis]))+1800;
return (async()=>{const browser=await pw.launch({executablePath});try{
 for(const [width,height,method] of [[320,568,'tap'],[390,844,'mouse'],[390,844,'Enter'],[390,844,'Space'],[390,844,'pointerless']]){
  const touch=engine!=='firefox';
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(new URL('/',base).href)?r.continue():r.abort());
   const p=await ctx.newPage(),q=id=>p.locator('#'+id);
   p.setDefaultTimeout(20000);await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
   await p.addInitScript(()=>{window.routePressTrace=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{
    if(['map','planner-map-confirm'].includes(e.target.id))window.routePressTrace.push({type,target:e.target.id,trusted:e.isTrusted,detail:e.detail,x:e.clientX,y:e.clientY});
   },true);});
   const confirm=q('planner-map-confirm'),map=q('map');
   const picked=()=>q('planner-summary').locator('[data-planner-focus^="node:"]').evaluateAll(es=>es.map(e=>e.dataset.plannerFocus.slice(5)).sort());
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.goto(base);await q('planner-class').selectOption({label:'Shadow'});await q('planner-apply').press('Enter');
   if(method==='tap'){
    await map.evaluate(n=>scrollTo({top:scrollY+n.getBoundingClientRect().top+95,behavior:'instant'}));
    await p.waitForFunction(()=>Math.abs(document.getElementById('map').getBoundingClientRect().top+95)<2);await settle();
    const r=await map.boundingBox(),start=nodes['44683'],n=nodes['17248'],s=Math.max(.037,Math.min(r.width/span(0),r.height/span(1)));
    const x=r.x+r.width/2+(n[0]-start[0])*s,y=r.y+r.height/2+(n[1]-start[1])*s;
    A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),'map');
    if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
    await settle();
    A.deepEqual(await picked(),[],'a tap on the passive may preview, but cannot spend points on the new button');
    A.equal(await p.evaluate(()=>document.activeElement.id),'map','the opening canvas tap must retain map focus');
   }else{
    await q('query').fill('17248');await q('query').press('Enter');await q('results').locator('[data-node-id="17248"]').press('Enter');
    await q('planner-map-preview').press('Enter');await settle();
   }
   A.ok(await confirm.isVisible());A.deepEqual(await picked(),[]);
   const text=await confirm.innerText();A.equal(text,'Add route · 3 passive points');
   // Exercise the browser-independent contract as well as the real near-edge WebKit tap above.
   await confirm.evaluate(button=>button.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1})));
   await settle();A.deepEqual(await picked(),[],'pointer-origin click without a matching press must not commit');
   A.ok(await confirm.isVisible());
   const r=await confirm.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
   A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),'planner-map-confirm');
   if(method==='tap'&&touch)await p.touchscreen.tap(x,y);
   else if(['tap','mouse'].includes(method))await p.mouse.click(x,y);
   else if(method==='pointerless')await confirm.evaluate(button=>button.click());
   else await confirm.press(method);
   await settle();A.deepEqual(await picked(),['10364','17248','55342']);
   A.equal(await p.evaluate(()=>document.activeElement.id),'map');
   A.equal(await confirm.isVisible(),false);
   A.equal(await p.locator('.planner-attribute-choice').innerText(),'Selected: Strength');
   console.log(JSON.stringify({engine,width,height,method,trace:await p.evaluate(()=>window.routePressTrace)}));
  }finally{await ctx.close();}
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
