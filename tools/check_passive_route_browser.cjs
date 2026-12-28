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
 a.ok(!await p.locator('#planner-route-attribute').isVisible());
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
  // An open attribute can precede delivery of the native toggle event. Observe
  // the single trusted activation and its completed opening before testing Space.
  await summary.evaluate(el=>{
   const details=el.parentElement,controller=new AbortController(),trace={clicks:[],toggles:[]};
   el.addEventListener('click',event=>trace.clicks.push({trusted:event.isTrusted,within:el.contains(event.target),open:details.open}),{capture:true,passive:true,signal:controller.signal});
   details.addEventListener('toggle',event=>trace.toggles.push({oldState:event.oldState,newState:event.newState,open:details.open,trusted:event.isTrusted,afterClick:trace.clicks.length>0}),{passive:true,signal:controller.signal});
   window.__plannerRouteOpening={trace,cleanup:()=>controller.abort()};
  });
  let openingFailure=null;
  try{
   if(touch){a.ok((await summary.boundingBox()).height>=44);await summary.tap();}
   else await summary.press('Enter');
   a.equal(await full.evaluate(e=>e.open),true);a.ok(await steps.isVisible());
   await p.waitForFunction(()=>{
    const w=window.__plannerRouteOpening,full=document.getElementById('planner-route-full'),steps=document.getElementById('planner-route-steps');
    return full.open&&steps.getClientRects().length>0&&w?.trace.toggles.some(e=>e.trusted&&e.oldState==='closed'&&e.newState==='open'&&e.open&&e.afterClick);
   });
   const opening=await p.evaluate(()=>window.__plannerRouteOpening.trace);
   a.deepEqual(opening.clicks,[{trusted:true,within:true,open:false}]);
   a.deepEqual(opening.toggles.filter(e=>e.afterClick),[{oldState:'closed',newState:'open',open:true,trusted:true,afterClick:true}]);
  }catch(error){
   openingFailure=error;
   try{console.error('Native planner route opening failure evidence',JSON.stringify(await p.evaluate(()=>window.__plannerRouteOpening?.trace)));}
   catch(diagError){console.error('Native planner route opening diagnostic unavailable',String(diagError));}
   throw error;
  }finally{
   try{await p.evaluate(()=>{window.__plannerRouteOpening?.cleanup();delete window.__plannerRouteOpening;});}
   catch(cleanupError){if(!openingFailure)throw cleanupError;console.error('Native planner route opening cleanup unavailable',String(cleanupError));}
  }
  if(!touch)a.equal(await summary.evaluate(e=>e===document.activeElement),true);
  a.deepEqual(await steps.locator('li').evaluateAll(items=>items.map(item=>item.dataset.routeNodeId)),exactRoute);
  a.deepEqual(await steps.locator('li').allTextContents(),['Spell Damage',...Array(17).fill('Attribute · +5 '+attribute),'Armour and Energy Shield']);
  // The touch disclosure has no id; an empty activeElement.id alone says
  // nothing about keyboard focus. Keep one real Space activation, and require
  // the exact native key and open-attribute transition before asserting closed.
  await summary.focus();const focused=await summary.evaluate(e=>({exact:e===document.activeElement,tag:document.activeElement?.tagName,id:document.activeElement?.id,open:e.parentElement.open}));
  a.equal(focused.exact,true,JSON.stringify(focused));
  // Wait for the real focused, open summary to occupy one settled hit target.
  // No extra activation or forced scrolling; the original bounded wait applies.
  await p.waitForFunction(async()=>{
   const full=document.getElementById('planner-route-full'),summary=full.querySelector(':scope > summary');
   const sample=()=>{
    const r=summary.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return {ok:full.open&&document.activeElement===summary&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=(visualViewport?.height||innerHeight)+1&&summary.contains(hit),rect:[r.x,r.y,r.width,r.height,scrollY]};
   };
   const first=sample();if(!first.ok)return false;
   for(let i=0;i<2;i++){await new Promise(requestAnimationFrame);const next=sample();if(!next.ok||next.rect.some((v,j)=>Math.abs(v-first.rect[j])>1))return false;}
   return true;
  },undefined,{polling:'raf'});
  await summary.evaluate(el=>{
   const full=el.parentElement,controller=new AbortController(),trace={keys:[],clicks:[],mutations:[],toggles:[]};
   const snapshot=()=>({activeTag:document.activeElement?.tagName,activeId:document.activeElement?.id,activeSummary:document.activeElement===el,open:full.open,scrollY,rect:el.getBoundingClientRect().toJSON()});
   for(const type of ['keydown','keyup','click'])el.addEventListener(type,event=>{
    const entry={type,key:event.key??null,code:event.code??null,trusted:event.isTrusted,exact:event.target===el,focused:document.activeElement===el,detail:event.detail??null,prevented:event.defaultPrevented,open:full.open};
    (type==='click'?trace.clicks:trace.keys).push(entry);
    queueMicrotask(()=>{entry.prevented=event.defaultPrevented;});
   },{capture:true,passive:true,signal:controller.signal});
   const observer=new MutationObserver(records=>{for(const record of records)trace.mutations.push({oldValue:record.oldValue,open:full.open,afterKey:trace.keys.length>0});});
   observer.observe(full,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
   full.addEventListener('toggle',event=>trace.toggles.push({oldState:event.oldState,newState:event.newState,open:full.open,trusted:event.isTrusted}),{passive:true,signal:controller.signal});
   window.__plannerSpaceClose={trace,before:snapshot(),snapshot,cleanup:()=>{controller.abort();observer.disconnect();}};
  });
  let spaceFailure=null;
  try{
   await summary.press('Space');
   await p.waitForFunction(()=>{
    const w=window.__plannerSpaceClose;
    return w?.trace.keys.length>=2&&w.trace.mutations.length>0&&document.getElementById('planner-route-full').open===false;
   });
   const proof=await p.evaluate(()=>({before:window.__plannerSpaceClose.before,trace:window.__plannerSpaceClose.trace,after:window.__plannerSpaceClose.snapshot()}));
   a.equal(proof.before.open,true);a.equal(proof.before.activeSummary,true);
   a.deepEqual(proof.trace.keys.map(e=>[e.type,e.key,e.code,e.trusted,e.exact,e.focused,e.prevented]),[
    ['keydown',' ','Space',true,true,true,false],['keyup',' ','Space',true,true,true,false]
   ]);
   a.deepEqual(proof.trace.mutations,[{oldValue:'',open:false,afterKey:true}]);
   a.equal(proof.after.activeSummary,true);
   a.equal(await full.evaluate(e=>e.open),false);
  }catch(error){
   spaceFailure=error;
   try{console.error('Native planner route Space failure evidence',JSON.stringify(await p.evaluate(()=>({before:window.__plannerSpaceClose?.before,trace:window.__plannerSpaceClose?.trace,after:window.__plannerSpaceClose?.snapshot()}))));}
   catch(diagError){console.error('Native planner route Space diagnostic unavailable',String(diagError));}
   throw error;
  }finally{
   try{await p.evaluate(()=>{window.__plannerSpaceClose?.cleanup();delete window.__plannerSpaceClose;});}
   catch(cleanupError){if(!spaceFailure)throw cleanupError;console.error('Native planner route Space cleanup unavailable',String(cleanupError));}
  }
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
 // Preference in a preview changes no picks, draft, history or previous default.
 const attributeChoice=p.locator('#planner-route-attribute'),nearStatus=p.locator('#planner-map-route-status');
 const draft=()=>p.evaluate(()=>({hash:location.hash,state:history.state,draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')}));
 const originalDraft=await draft();
 await preview('Intelligence');
 a.ok(await attributeChoice.isVisible());a.ok((await attributeChoice.boundingBox()).height>=44);
 a.equal(await attributeChoice.inputValue(),'i');a.equal(await nearStatus.textContent(),'+85 Int');
 a.deepEqual(await attributeChoice.locator('option').allTextContents(),['Strength (+85)','Dexterity (+85)','Intelligence (+85)']);
 async function choose(control,key,choice,name){
  await control.press(key);
  await p.waitForFunction(expected=>document.getElementById('planner-route-attribute').value===expected,choice);
  a.equal(await nearStatus.textContent(),'+85 '+({s:'Str',d:'Dex',i:'Int'}[choice]));
  a.equal(await nearStatus.getAttribute('aria-label'),'Preview only · +85 '+name+' from 17 new Attributes');
  a.equal(await p.locator('#planner-map-confirm').getAttribute('aria-describedby'),'planner-map-route-status');
  a.equal(await count(),0);a.deepEqual(await draft(),originalDraft);
  a.equal(await p.locator('#planner-route-cost').textContent(),'19 passives · 19 passive points');
  a.deepEqual(await group.locator('li').allTextContents(),['Spell Damage','17 Attributes · +85 '+name+' (+5 each)','Armour and Energy Shield']);
  a.deepEqual(await steps.locator('li').evaluateAll(items=>items.map(item=>item.dataset.routeNodeId)),exactRoute);
  a.deepEqual(await steps.locator('li').allTextContents(),['Spell Damage',...Array(17).fill('Attribute · +5 '+name),'Armour and Energy Shield']);
  a.ok(await control.evaluate(e=>e===document.activeElement));
 }
 await full.locator(':scope > summary').press('Enter');a.ok(await full.evaluate(e=>e.open));
 await choose(attributeChoice,'Home','s','Strength');a.ok(await full.evaluate(e=>e.open));
 await choose(attributeChoice,'ArrowDown','d','Dexterity');
 await p.locator('#planner-cancel-route').press('Enter');a.equal(await count(),0);a.deepEqual(await draft(),originalDraft);
 a.ok(!await attributeChoice.isVisible());a.equal(await nearStatus.getAttribute('aria-label'),null);
 await preview('Intelligence');await choose(attributeChoice,'Home','s','Strength');await choose(attributeChoice,'ArrowDown','d','Dexterity');
 await p.locator(touch?'#planner-map-confirm':'#planner-confirm-route').press('Enter');a.equal(await count(),19);
 const planned=await p.evaluate(()=>{
  const draft=localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a');
  return JSON.parse(atob(draft.split('.').at(-1).replace(/-/g,'+').replace(/_/g,'/')));
 });
 a.deepEqual(planned[3].slice().sort(),exactRoute.slice().sort());a.equal(planned[4].length,17);
 a.ok(planned[4].every(row=>row[1]==='d'));a.equal(planned[5],'d');
 await p.locator('#planner-undo-route').press('Enter');a.equal(await count(),0);a.deepEqual(await draft(),originalDraft);
 await preview('Intelligence');await p.locator('#planner-cancel-route').press('Enter');a.equal(await count(),0);
 // An unrelated published Ascendancy remains ineligible.
 await place(3165);a.ok(await p.locator('#planner-allocate').isDisabled());
 a.ok(!await p.locator('#planner-preview-route').isVisible());
 a.match(await p.locator('#planner-action-status').textContent(),/Pick the matching Ascendancy/);
 a.deepEqual(errors,[]);console.log((touch?'touch':'desktop')+' PASS');await context.close();
 }catch(error){await reportPlannerNativeTap(p,measured);throw error;}
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
