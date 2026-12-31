const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'), a=require('node:assert/strict');
const {observePlannerNativeTap,reportPlannerNativeTap}=require('./observe_planner_native_tap.cjs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{for(const touch of [false,true]){
 const context=await browser.newContext({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const measured=[];await observePlannerNativeTap(p);
 await p.addInitScript(()=>{
  const trace=[];Object.defineProperty(window,'__directGestureGeometry',{value:trace});
  for(const type of ['pointerdown','pointerup'])document.addEventListener(type,event=>{
   if(!event.isTrusted||event.target?.id!=='map')return;
   const r=event.target.getBoundingClientRect();
   trace.push({type,x:event.clientX,y:event.clientY,scrollY,rect:{x:r.x,y:r.y,width:r.width,height:r.height}});
   if(trace.length>24)trace.shift();
  },{capture:true,passive:true});
 });try{
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 await p.locator('#planner-class').waitFor();
 await p.locator('#planner-class').selectOption('2');
 await p.locator('#planner-ascendancy').selectOption('Ranger1');
 await p.locator('#planner-apply').click();
 a.equal(await p.locator('#map').getAttribute('data-mode'),'allocate','automatic Ascendancy cap activates only that pool');
 a.equal(await p.locator('#node h2').textContent(),'Ranger starting point');
 a.equal(await p.locator('#view').inputValue(),'core');
 await p.locator('#planner-asc-start').click();
 a.equal(await p.locator('#node h2').textContent(),'Deadeye starting point');
 a.equal(await p.locator('#view').inputValue(),'whole');
 const place=async id=>{await p.locator('#query').fill(String(id));await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');};
 const mapPoint=async()=>{const canvas=p.locator('#map');await canvas.scrollIntoViewIfNeeded();
 // Search selection can schedule keyboard focus reveal over several animation
 // frames. Settle it before measuring the real pointer centre; don't retarget
 // an already sent pointer gesture or weaken the exact blocked-refund check.
 if(!touch)await canvas.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);});
 const pt=await canvas.evaluate(el=>{const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
  return {x,y,rect:{x:b.x,y:b.y,width:b.width,height:b.height},w:innerWidth,h:innerHeight,scrollY,hit:document.elementFromPoint(x,y)===el};});
 measured.push(pt);if(measured.length>24)measured.shift();a.ok(pt.x>=0&&pt.y>=0&&pt.x<pt.w&&pt.y<pt.h&&pt.hit,JSON.stringify(pt));return [pt.x,pt.y]};
 const tap=async()=>{const xy=await mapPoint();if(touch)await p.touchscreen.tap(...xy);else await p.mouse.click(...xy);};
 const count=()=>p.locator('#planner-summary .planner-pick').count();
 a.equal(await p.locator('#planner-base-budget').count(),0);
 await place(35234);await tap();a.equal(await count(),0);
 await place(56651);
 if(!touch){const xy=await mapPoint();await p.keyboard.down('Shift');await p.mouse.click(...xy);await p.keyboard.up('Shift');a.equal(await count(),0);
 await p.mouse.move(...xy);await p.mouse.down();await p.mouse.move(xy[0]+45,xy[1]+35,{steps:10});await p.mouse.up();a.equal(await count(),0);await place(56651);}
 else{const cd=await context.newCDPSession(p),paint=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const touchAt=async(type,points)=>{await cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({id,x,y}))});await paint();};
 let [x,y]=await mapPoint();
 await p.locator('#map').evaluate(canvas=>{
  const moves=[];canvas.tremorReceipt=moves;
  canvas.addEventListener('pointerdown',e=>moves.push([e.type,e.clientX,e.clientY]));
  canvas.addEventListener('pointermove',e=>moves.push([e.type,e.clientX,e.clientY]));
 });
 await touchAt('touchStart',[[x,y]]);
 for(const dx of [2,0,2,0])await touchAt('touchMove',[[x+dx,y]]);
 await touchAt('touchEnd',[]);
 const moves=await p.locator('#map').evaluate(canvas=>canvas.tremorReceipt);
 a.equal(moves[0][0],'pointerdown');
 const [,sx,sy]=moves[0];
 const radial=Math.max(...moves.slice(1).map(([,xx,yy])=>Math.hypot(xx-sx,yy-sy)));
 const travelled=moves.slice(1).reduce((sum,[,xx,yy],j)=>sum+Math.hypot(xx-moves[j][1],yy-moves[j][2]),0);
 a.ok(moves.length>=5&&radial>0&&radial<=2&&travelled>5,JSON.stringify({moves,radial,travelled}));
 a.equal(await count(),1,'A light tremor still allocates the selected node');
 await place(56651);await tap();a.equal(await count(),0);
 await place(56651);[x,y]=await mapPoint();
 await touchAt('touchStart',[[x,y]]);await touchAt('touchMove',[[x+40,y]]);await touchAt('touchMove',[[x,y]]);await touchAt('touchEnd',[]);
 a.equal(await count(),0,'A real round-trip drag never allocates');
 await place(56651);[x,y]=await mapPoint();
 const zoom=await p.locator('#zoom-level').textContent();
 await touchAt('touchStart',[[x,y],[x+35,y+35]]);
 await touchAt('touchMove',[[x,y],[x+60,y+60]]);
 await touchAt('touchEnd',[]);
 a.equal(await count(),0,'A pinch never allocates');
 a.notEqual(await p.locator('#zoom-level').textContent(),zoom,'Pinch still changes zoom');
 await place(56651);}
 await tap();a.equal(await count(),1);
 a.equal(await p.locator('#node h2').textContent(),'Projectile Damage');
 a.match(await p.locator('#node').innerText(),/10% increased Projectile Damage/);
 await place(35234);a.equal(await count(),1);await tap();a.equal(await count(),2);
 await place(56651);await tap();a.equal(await count(),2);a.match(await p.locator('#planner-action-status').textContent(),/Remove the passives farther along this path first/);
 await place(35234);await tap();a.equal(await count(),1);
 await place(56651);await tap();a.equal(await count(),0);
 await p.locator('#planner-inspect').press('Enter');a.equal(await p.locator('#map').getAttribute('data-mode'),'inspect');
 await place(56651);await tap();a.equal(await count(),0);
 await p.locator('#enable-planner').press('Enter');await place(56651);await p.locator('#planner-allocate').press('Enter');a.equal(await count(),1);
 // Same real map gesture in Focus, but explicit Browse must never spend.
 const draftKey='kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
 const saved=()=>p.evaluate(k=>({draft:localStorage.getItem(k),entry:history.state?.kocPlannerDraft,hash:location.hash,length:history.length}),draftKey);
 const oldPlan=await saved();a.ok(oldPlan.draft&&oldPlan.draft===oldPlan.entry);
 await p.locator('#planner-focus').press('Enter');
 a.equal(await p.locator('#planner-current-mode').innerText(),'Editing plan');
 await p.keyboard.press('Shift+Tab');
 const modeButton=p.locator('#planner-inspect');
 const fullHit=id=>p.waitForFunction(id=>{const el=document.getElementById(id),r=el.getBoundingClientRect();return el===document.activeElement&&!!el.closest('.tree-focus .screen .toolbar')&&r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},id);
 await fullHit('planner-inspect');await p.keyboard.press('Enter');
 a.equal(await p.locator('#planner-current-mode').innerText(),'Inspect only');await fullHit('enable-planner');
 await place(35234);await tap();
 a.equal(await p.locator('#map').getAttribute('data-mode'),'inspect');
 a.deepEqual(await saved(),oldPlan);a.ok(!await p.locator('#planner-summary').isVisible());
 const resume=p.locator('#enable-planner');await resume.press('Enter');
 await p.locator('#planner-summary').waitFor();await fullHit('planner-inspect');
 a.equal(await p.locator('#planner-current-mode').innerText(),'Editing plan');a.equal(await count(),1);
 a.deepEqual(await saved(),oldPlan);a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.keyboard.press('Escape');a.equal(await p.locator('#planner-focus').getAttribute('aria-pressed'),'false');
 a.equal(await modeButton.evaluate(el=>el.parentElement===document.getElementById('planner-go-tree').parentElement),true);
 a.deepEqual(errors,[]);console.log((touch?'touch':'desktop')+' PASS');await context.close();
 }catch(error){try{console.error('Native direct map event geometry',JSON.stringify(await p.evaluate(()=>window.__directGestureGeometry??[])));}catch{}await reportPlannerNativeTap(p,measured);throw error;}
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
