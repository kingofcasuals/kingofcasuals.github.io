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
 a.ok(await p.locator('#planner-route-steps').isVisible());
 a.ok(!await p.locator('#planner-route-overview').isVisible());
 a.ok(!await p.locator('#planner-route-full').isVisible());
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
 // Current exported Sorceress route, exactly the 19-step public witness.
 await p.locator('#planner-choose').click();await p.locator('#planner-class').selectOption('7');
 await p.locator('#planner-ascendancy').selectOption('Sorceress1');await p.locator('#planner-apply').press('Enter');
 a.equal(await p.locator('#node h2').textContent(),'Sorceress starting point');a.equal(await count(),0);
 const full=p.locator('#planner-route-full'),group=p.locator('#planner-route-overview'),steps=p.locator('#planner-route-steps');
 const exactRoute=['4739','22419','18407','47555','53697','3041','59795','10156','6744','49357','32194','28002','49938','30494','39710','51821','20115','49734','10824'];
 const preview=async attribute=>{
  await place(10824);await p.locator('#planner-preview-route').press('Enter');
  a.equal(await count(),0);a.equal(await p.locator('#planner-route-cost').textContent(),'19 passives · 19 passive points');
  a.equal(await p.locator('#planner-confirm-route').textContent(),'Add route · 19 passive points');
  a.equal(await p.evaluate(()=>document.activeElement.id),'planner-confirm-route');
  a.deepEqual(await group.locator('li').allTextContents(),['Spell Damage','17 Attributes · +85 '+attribute+' (+5 each)','Armour and Energy Shield']);
  a.deepEqual(await group.locator('li').evaluateAll(items=>items.map(item=>item.value)),[1,2,19]);
  a.ok(await group.isVisible());a.ok(await full.isVisible());a.equal(await full.evaluate(e=>e.open),false);
  a.ok(!await steps.isVisible());a.equal(await steps.locator('li').count(),19);
  const summary=full.locator(':scope > summary');a.equal(await summary.innerText(),'Show all 19 steps');
  if(touch){a.ok((await summary.boundingBox()).height>=44);await summary.tap();}
  else await summary.press('Enter');
  a.equal(await full.evaluate(e=>e.open),true);a.ok(await steps.isVisible());
  if(!touch)a.equal(await summary.evaluate(e=>e===document.activeElement),true);
  a.deepEqual(await steps.locator('li').evaluateAll(items=>items.map(item=>item.dataset.routeNodeId)),exactRoute);
  a.deepEqual(await steps.locator('li').allTextContents(),['Spell Damage',...Array(17).fill('Attribute · +5 '+attribute),'Armour and Energy Shield']);
  await summary.press('Space');a.equal(await full.evaluate(e=>e.open),false);
  a.equal(await count(),0);a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 };
 await preview('Strength');
 await p.locator('#planner-cancel-route').press('Enter');a.equal(await count(),0);
 a.ok(!await p.locator('#planner-route').isVisible());a.equal(await p.evaluate(()=>document.activeElement.id),'planner-preview-route');
 await preview('Strength');await p.locator('#planner-confirm-route').press('Enter');a.equal(await count(),19);
 a.ok(!await p.locator('#planner-route').isVisible());
 await p.locator('#planner-undo-route').press('Enter');a.equal(await count(),0);
 // Change the existing Attribute default through a real connected choice.
 // Refunding the two actual picks retains the chosen last Attribute.
 await place(4739);await p.locator('#planner-allocate').press('Enter');a.equal(await count(),1);
 await place(22419);await p.locator('[data-attribute-pick="i"]').press('Enter');a.equal(await count(),2);
 a.match(await p.locator('#node').innerText(),/\+5 to Intelligence/);
 await p.locator('#planner-allocate').press('Enter');a.equal(await count(),1);
 await place(4739);await p.locator('#planner-refund').press('Enter');a.equal(await count(),0);
 await preview('Intelligence');await p.locator('#planner-cancel-route').press('Enter');a.equal(await count(),0);
 // An unrelated published Ascendancy remains ineligible.
 await place(3165);a.ok(await p.locator('#planner-allocate').isDisabled());
 a.ok(!await p.locator('#planner-preview-route').isVisible());
 a.match(await p.locator('#planner-action-status').textContent(),/Pick the matching Ascendancy/);
 a.deepEqual(errors,[]);console.log((touch?'touch':'desktop')+' PASS');await context.close();
 }catch(error){await reportPlannerNativeTap(p,measured);throw error;}
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
