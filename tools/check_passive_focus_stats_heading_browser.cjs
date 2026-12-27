'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
(async()=>{const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:engine==='chromium'?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[],firefoxUserPrefs:engine==='firefox'?{'font.minimum-size.x-western':25}:undefined});try{
for(const [w,h] of [[320,568],[568,320],[1920,1080]])for(const loaded of [true,false]){
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w<600,isMobile:engine!=='firefox'&&w<600,reducedMotion:'reduce'});p.setDefaultTimeout(7000);
 const base=new URL('/',process.argv[2]).href;await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.goto(base+'passive-map/');if(engine==='webkit')await p.addStyleTag({content:'html{font-size:200%!important}'});const toggle=p.locator('#planner-focus');
 if(loaded){await p.locator('#planner-class').selectOption('2');await p.locator('#planner-ascendancy').selectOption('Ranger1');await p.locator('#planner-apply').press('Enter');await p.locator('#planner-summary h2').waitFor();if(w===568){await p.locator('#query').fill('56651');await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');await p.locator('#planner-allocate').press('Enter');}}
 // Wait for the same initial chooser as the loaded-plan scenario. Cancel it
 // with the real keyboard action so no-plan checks run after planner readiness,
 // not against an inert map while the automatic modal is already opening.
 if(!loaded){
  await p.locator('#planner-identity[open] #planner-class').waitFor();
  A.equal(await p.locator('#planner-choice-note').innerText(),'Plans save in this browser. Cancel to browse.');
  await p.locator('#planner-choose-cancel').press('Enter');
  await p.locator('#planner-identity[open]').waitFor({state:'hidden'});
  A.ok(!await p.locator('#planner-summary').isVisible(),'Cancel must leave no active plan');
 }
 const snap=()=>p.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await new Promise(r=>setTimeout(r,230));const e=document.activeElement,r=e.getBoundingClientRect();return [e.id,e.textContent.trim().slice(0,50),r.top,r.bottom,e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),scrollY]});
 const draft=()=>p.evaluate(()=>localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
 await toggle.focus();const orig=await snap();A.equal(orig[0],'planner-focus',JSON.stringify(orig));const saved=await draft();if(!loaded)A.equal(saved,null);await p.keyboard.press('Enter');await p.locator('#planner-focus-stats').press('Enter');
 const head=await snap();A.equal(head[1],loaded?'Summary of stats':'Selected passive and actions');A.ok(head[2]>=0&&head[3]<=h+.5&&head[4],JSON.stringify(head));
 await p.keyboard.press('Tab');const next=await snap();A.ok(next[4],JSON.stringify(next));
 if(loaded)A.match(next[1],/Combined passive stats|Chosen nodes/);
 await p.keyboard.press('Shift+Tab');await p.keyboard.press('Escape');const back=await snap();A.equal(back[0],'planner-focus');A.ok(Math.abs(back[5]-orig[5])<=1,'Escape restores the prior position within one CSS pixel');A.equal(await draft(),saved);A.equal(await toggle.getAttribute('aria-pressed'),'false');
 if(!loaded){
  // The first-run Cancel path is real inspection without a saved plan.
  await p.locator('#query').fill('Shaper of Storms');await p.locator('#query').press('Enter');
  const match=p.locator('#results button[data-node-id="39640"]');
  A.equal(await p.locator('#results button[data-node-id]').count(),1);
  A.match(await match.innerText(),/Shaper of Storms[\s\S]*Stormweaver · Node 39640/);
  await match.press('Enter');
  A.equal(await p.locator('#node h2').innerText(),'Shaper of Storms');
  A.ok(!await p.locator('#planner-summary').isVisible(),'browsing does not start a plan');
  A.ok(!await p.locator('#planner-actions').isVisible(),'browsing does not enable allocation');
  A.equal(await draft(),null,'browsing does not save an empty draft');
  A.equal(await p.evaluate(()=>history.state?.kocPlannerDraft??null),null);
 }
 console.log('PASS',engine,w,loaded?'saved plan':'no plan','stats heading visible, next Tab, exact Escape return and unchanged draft');await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
