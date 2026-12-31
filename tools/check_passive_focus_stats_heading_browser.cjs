'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
(async()=>{const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:engine==='chromium'?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[],firefoxUserPrefs:engine==='firefox'?{'font.minimum-size.x-western':25}:undefined});try{
for(const [w,h] of [[320,568],[568,320],[1920,1080]])for(const loaded of [true,false]){
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w<600,isMobile:engine!=='firefox'&&w<600,reducedMotion:'reduce'});p.setDefaultTimeout(7000);
 const base=new URL('/',process.argv[2]).href;await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 // Passive diagnostic for the reported landscape/no-plan timeout only. No
 // observer callback changes, focuses or scrolls any node.
 if(!loaded&&w===568)await p.addInitScript(()=>{
  const ring=[],tag=e=>e?.id||e?.dataset?.nodeId&&('node:'+e.dataset.nodeId)||e?.tagName||'';
  const state=()=>{const root=document.getElementById('results');return {
   t:performance.now(),query:document.getElementById('query')?.value.slice(0,80),
   active:tag(document.activeElement),results:root?[...root.querySelectorAll('button[data-node-id]')].slice(0,12).map(e=>e.dataset.nodeId):[],
   title:root?.querySelector('h3')?.textContent.slice(0,100),chooser:document.getElementById('planner-identity')?.open,
   treeFocus:document.getElementById('app')?.classList.contains('tree-focus')
  };};
  const mark=(kind,details={})=>{ring.push({kind,...details,...state()});if(ring.length>64)ring.shift();};
  window.__passiveFocusResultTrace={ring};
  for(const kind of ['keydown','keyup','input','change','submit','click','focusin','focusout'])
   document.addEventListener(kind,e=>mark(kind,{target:tag(e.target),key:e.key?.slice(0,25),trusted:e.isTrusted,prevented:e.defaultPrevented}),{capture:true,passive:true});
  document.addEventListener('DOMContentLoaded',()=>{
   const root=document.getElementById('results'),dialog=document.getElementById('planner-identity'),app=document.getElementById('app');
   if(!root||!dialog||!app)return;
   const observer=new MutationObserver(entries=>mark('mutation',{changes:entries.slice(0,12).map(e=>({target:tag(e.target),type:e.type,attribute:e.attributeName,added:e.addedNodes.length,removed:e.removedNodes.length}))}));
   observer.observe(root,{childList:true,subtree:true});
   observer.observe(root.parentElement,{childList:true});
   observer.observe(dialog,{attributes:true,attributeFilter:['open']});
   observer.observe(app,{attributes:true,attributeFilter:['class','hidden']});
   mark('ready');
  },{once:true});
 });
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
 if(loaded){
  A.equal(next[1],'1.0 budget source ↗');
  const source=p.locator('#planner-ascendancy-budget-note a');
  A.ok(await source.evaluate(e=>e===document.activeElement));
  A.deepEqual(await source.evaluate(e=>({display:getComputedStyle(e).display,fragments:e.getClientRects().length})),{display:'inline-block',fragments:1});
  await p.keyboard.press('Tab');const afterSource=await snap();A.ok(afterSource[4],JSON.stringify(afterSource));
  if(w===568)A.match(afterSource[1],/Combined passive stats|Chosen nodes/);
  else A.equal(afterSource[1],'Selected passive and actions');
  await p.keyboard.press('Shift+Tab');
 }
 await p.keyboard.press('Shift+Tab');await p.keyboard.press('Escape');const back=await snap();A.equal(back[0],'planner-focus');A.ok(Math.abs(back[5]-orig[5])<=1,'Escape restores the prior position within one CSS pixel');A.equal(await draft(),saved);A.equal(await toggle.getAttribute('aria-pressed'),'false');
 if(!loaded){
  // The first-run Cancel path is real inspection without a saved plan.
  await p.locator('#query').fill('Shaper of Storms');await p.locator('#query').press('Enter');
  const match=p.locator('#results button[data-node-id="39640"]');
  A.equal(await p.locator('#results button[data-node-id]').count(),1);
  A.match(await match.innerText(),/Shaper of Storms[\s\S]*Stormweaver · 2 map links: Heavy Snows, Strike Twice/);
  A.equal(await match.getAttribute('data-node-id'),'39640');
  try{await match.press('Enter');}
  catch(error){
   try{
    const diagnostic=await p.evaluate(()=>{
     const query=document.getElementById('query'),root=document.getElementById('results'),button=root?.querySelector('button[data-node-id="39640"]');
     const inspect=e=>{if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {id:e.id,tag:e.tagName,node:e.dataset.nodeId,connected:e.isConnected,rect:[r.left,r.top,r.right,r.bottom],display:s.display,visibility:s.visibility,hit:hit?.id||hit?.dataset?.nodeId||hit?.tagName};};
     return {query:query?.value,results:root?[...root.querySelectorAll('button[data-node-id]')].slice(0,12).map(e=>e.dataset.nodeId):[],title:root?.querySelector('h3')?.textContent,active:inspect(document.activeElement),result:inspect(button),root:inspect(root),chooser:document.getElementById('planner-identity')?.open,treeFocus:document.getElementById('app')?.classList.contains('tree-focus'),viewport:[innerWidth,innerHeight],visualViewport:[visualViewport?.width,visualViewport?.height,visualViewport?.offsetTop],scrollY,ready:document.readyState,trace:window.__passiveFocusResultTrace?.ring||[]};
    });
    console.error('Passive result native Enter failure',JSON.stringify({engine,w,h,loaded,diagnostic}));
   }catch(diagnosticError){console.error('Passive result diagnostic unavailable',String(diagnosticError));}
   throw error;
  }
  A.equal(await p.locator('#node h2').innerText(),'Shaper of Storms');
  A.match(await p.locator('#node > p').first().innerText(),/GGG 1[.]0[.]1 tree export · Node 39640$/);
  A.ok(!await p.locator('#planner-summary').isVisible(),'browsing does not start a plan');
  A.ok(!await p.locator('#planner-actions').isVisible(),'browsing does not enable allocation');
  A.equal(await draft(),null,'browsing does not save an empty draft');
  A.equal(await p.evaluate(()=>history.state?.kocPlannerDraft??null),null);
  // Inspect-only no-plan Focus keeps the existing Choose class action nearby.
  await toggle.press('Enter');
  A.equal(await p.locator('#planner-current-mode').innerText(),'Inspect only');
  await p.keyboard.press('Shift+Tab');
  const choose=p.locator('#planner-choose');
  await p.waitForFunction(()=>{
   const el=document.querySelector('.tree-focus .screen .toolbar #planner-choose'),r=el?.getBoundingClientRect();
   return !!r&&el===document.activeElement&&r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  });
  await p.keyboard.press('Enter');
  await p.locator('#planner-identity[open] #planner-class').waitFor();
  await p.locator('#planner-choose-cancel').press('Enter');
  await p.waitForFunction(()=>{const el=document.getElementById('planner-choose'),r=el.getBoundingClientRect();return !document.getElementById('planner-identity').open&&document.activeElement===el&&r.top>=0&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
  A.equal(await toggle.getAttribute('aria-pressed'),'true');
  A.equal(await p.locator('#map').getAttribute('data-mode'),'inspect');
  A.equal(await draft(),null);A.equal(await p.evaluate(()=>history.state?.kocPlannerDraft??null),null);
  A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.keyboard.press('Escape');
  A.equal(await toggle.getAttribute('aria-pressed'),'false');
  A.equal(await choose.evaluate(e=>e.parentElement===document.getElementById('planner-go-tree').parentElement&&e.nextElementSibling===document.getElementById('planner-go-tree')),true);
 }
 console.log('PASS',engine,w,loaded?'saved plan':'no plan','stats heading visible, next Tab, exact Escape return and unchanged draft');await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
