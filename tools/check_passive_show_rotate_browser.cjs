const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const portrait={width:390,height:844},landscape={width:667,height:375};
const frames=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))));
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const previewFirst of [false,true]){
   const p=await b.newPage({viewport:portrait,isMobile:true,hasTouch:true});
   const q=id=>p.locator('#'+id);
   const tap=async id=>{
    const point=await q(id).evaluate(el=>{
     const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
     return {x,y,top:r.top,visible:r.top>=0&&r.bottom<=innerHeight&&r.height>=44&&el.contains(document.elementFromPoint(x,y))};
    });
    assert.ok(point.visible,id+' '+JSON.stringify(point));
    const y=await p.evaluate(()=>scrollY);
    await p.touchscreen.tap(point.x,point.y);await frames(p);
    assert.ok(Math.abs(await p.evaluate(()=>scrollY)-y)<=2,'route tap moved the page');
   };
   await p.goto(new URL('passive-map/',process.argv[2]).href);
   await q('planner-class').selectOption({label:'Ranger'});await q('planner-apply').tap();
   await q('query').fill('35234');await q('query').press('Enter');
   await p.locator('#results [data-node-id="35234"]').tap();
   await q('planner-show-selected-map').tap();await frames(p);
   if(previewFirst)await tap('planner-map-preview');
   const focus=previewFirst?'planner-map-confirm':'map';
   assert.equal(await p.evaluate(()=>document.activeElement.id),focus);
   await p.setViewportSize(landscape);
   await p.waitForFunction(()=>innerWidth===667&&innerHeight===375&&document.querySelector('#map').width===Math.floor(document.querySelector('#map').getBoundingClientRect().width*devicePixelRatio));
   await frames(p);
   assert.equal(await p.evaluate(()=>document.activeElement.id),focus);
   assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);
   if(!previewFirst)await tap('planner-map-preview');
   await tap('planner-map-confirm');
   assert.equal(await p.locator('#planner-summary .planner-pick').count(),2);
   await p.setViewportSize(portrait);await frames(p);
   assert.equal(await p.locator('#planner-summary .planner-pick').count(),2);
   await p.close();console.log('PASS',engine,'rotate with',previewFirst?'Add':'Preview','ready');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
