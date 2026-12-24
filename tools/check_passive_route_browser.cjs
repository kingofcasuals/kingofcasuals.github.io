const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'), a=require('node:assert/strict');
const {observePlannerNativeTap,reportPlannerNativeTap}=require('./observe_planner_native_tap.cjs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{for(const touch of [false,true]){
 const context=await browser.newContext({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const measured=[];await observePlannerNativeTap(p);try{
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 await p.locator('#planner-class').waitFor();
 await p.locator('#planner-class').selectOption('2');
 await p.locator('#planner-ascendancy').selectOption('Ranger1');
 await p.locator('#planner-apply').click();
 a.equal(await p.locator('#map').getAttribute('data-mode'),'allocate');
 a.equal(await p.locator('#node h2').textContent(),'Ranger starting point');
 a.equal(await p.locator('#view').inputValue(),'core');
 await p.locator('#planner-asc-start').click();
 a.equal(await p.locator('#node h2').textContent(),'Deadeye starting point');
 a.equal(await p.locator('#view').inputValue(),'whole');
 const place=async id=>{await p.locator('#query').fill(String(id));await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');};
 const mapPoint=async({handoffWitness=false}={})=>{
 const canvas=p.locator('#map');
 if(!touch){
  // Use trusted pointer motion to take over from the keyboard inspection.
  // Two distinct positions guarantee actual mouse displacement.
  await p.mouse.move(1,1);await p.mouse.move(2,2);
 }
 await canvas.scrollIntoViewIfNeeded();
 if(handoffWitness&&!touch){
  // Test the old race while the heading still owns focus, before pressing.
  const witness=await p.evaluate(async()=>{
   const map=document.getElementById('map');
   const snapshot=()=>({top:map.getBoundingClientRect().top,scrollY,focus:document.activeElement?.matches('#node > h2')});
   const frames=[snapshot()];
   for(let i=0;i<4;i++){await new Promise(requestAnimationFrame);frames.push(snapshot());}
   return frames;
  });
  a.ok(witness.every(f=>f.focus),'pointer handoff must not change keyboard focus before pressing');
  a.ok(witness.every(f=>Math.abs(f.top-witness[0].top)<=1&&Math.abs(f.scrollY-witness[0].scrollY)<=1),JSON.stringify(witness));
 }
 const b=await canvas.boundingBox();const v=await p.evaluate(()=>({w:innerWidth,h:innerHeight}));
 const x=b.x+b.width/2,y=b.y+b.height/2;measured.push({x,y,rect:b});if(measured.length>24)measured.shift();a.ok(x>=0&&y>=0&&x<v.w&&y<v.h,[x,y,v.w,v.h]);return [x,y]};
 const tap=async(options)=>{const xy=await mapPoint(options);if(touch)await p.touchscreen.tap(...xy);else await p.mouse.click(...xy);};
 const count=()=>p.locator('#planner-summary .planner-pick').count();
 a.equal(await p.locator('#planner-base-budget').count(),0);
 await place(35234);await tap();a.equal(await count(),0);
 await p.getByText('2 passives · 2 passive points',{exact:true}).waitFor();
 a.equal(await p.locator('#planner-route-steps li').count(),2);
 await p.locator('#planner-cancel-route').press('Enter');
 a.equal(await count(),0);a.ok(!await p.locator('#planner-route').isVisible());
 await p.locator('#planner-preview-route').press('Enter');
 a.equal(await p.evaluate(()=>document.activeElement.id),'planner-confirm-route');
 await p.locator('#planner-preview-route').press('Enter');await p.locator('#planner-confirm-route').press('Enter');
 a.equal(await count(),2);
 a.ok(!await p.locator('#planner-route').isVisible());
 await place(56651);await tap({handoffWitness:true});
 a.equal(await p.locator('#node a[href="../#passive-node-101=56651"]').count(),1,'real tap must hit exact selected node');
 a.equal(await count(),2);a.match(await p.locator('#planner-action-status').textContent(),/Remove the passives farther along this path first/);
 await place(35234);await tap();a.equal(await count(),1);
 await place(56651);await tap();a.equal(await count(),0);
 await place(35234);await p.locator('#planner-preview-route').press('Enter');
 await p.locator('#planner-choose').click();await p.locator('#planner-class').selectOption('1');await p.locator('#planner-apply').press('Enter');a.ok(!await p.locator('#planner-route').isVisible());
 a.deepEqual(errors,[]);console.log((touch?'touch':'desktop')+' PASS');await context.close();
 }catch(error){await reportPlannerNativeTap(p,measured);throw error;}
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
