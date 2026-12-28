async function checkVersion(archive){
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href;
const share='#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.WyI0IiwiU2hhZG93MSIsbnVsbCxbIjEwMzY0IiwiMTcyNDgiLCI1NTM0MiJdLFtbIjE3MjQ4IiwiaSJdLFsiNTUzNDIiLCJpIl1dLCJpIl0';
const files=path.resolve(__dirname,'../docs/poe2/passive-map');
const {nodes}=JSON.parse(fs.readFileSync(path.join(files,fs.readdirSync(files).find(f=>f.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
const core=Object.values(nodes).filter(n=>!n[5]&&n[4]!=='ascendancy');
const span=axis=>Math.max(...core.map(n=>n[axis]))-Math.min(...core.map(n=>n[axis]))+1800;
const read=fragment=>JSON.parse(Buffer.from(fragment.split('.')[2],'base64url').toString());
return (async()=>{const browser=await browserType.launch({executablePath});try{
 for(const [width,height,focusMode] of [[320,568,false],[390,844,false],[320,568,true],[390,844,true],[1280,850,false]]){
  const phone=width<670,touch=phone&&engine!=='firefox';
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(new URL('/',base).href)?r.continue():r.abort());
   const p=await ctx.newPage(),q=id=>p.locator('#'+id),errors=[];
   p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
   await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
   const group=p.getByRole('group',{name:'Choose Attribute'}),caption=p.locator('.planner-attribute-choice');
   const button=key=>group.locator('[data-attribute-pick="'+key+'"]'),map=q('map');
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const picked=()=>q('planner-summary').locator('[data-planner-focus^="node:"]').evaluateAll(es=>es.map(e=>e.dataset.plannerFocus.slice(5)).sort());
   const linked=()=>p.evaluate(()=>history.state.kocPlannerDraft);
   const focus=()=>p.evaluate(()=>document.activeElement.id||document.activeElement.dataset.attributePick||document.activeElement.tagName);
   const open=async()=>{await p.goto(base+share);await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();A.equal(new URL(p.url()).hash,share);};
   const center=async()=>{await map.evaluate(m=>m.scrollIntoView({block:'center',behavior:'instant'}));await settle();};
   const choosePoint=(id,r)=>{
    const scale=Math.max(.037,Math.min(r.width/span(0),r.height/span(1))),node=nodes[id],start=nodes['44683'];
    return [r.x+r.width/2+(node[0]-start[0])*scale,r.y+r.height/2+(node[1]-start[1])*scale];
   };
   const tap=async(x,y)=>{if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);await settle();};
   const renderedMap=()=>p.waitForFunction(()=>{
    const canvas=document.getElementById('map'),r=canvas.getBoundingClientRect(),scale=Math.min(devicePixelRatio,2);
    return r.width>0&&r.height>0&&canvas.width===Math.floor(r.width*scale)&&canvas.height===Math.floor(r.height*scale);
   });
   const pressMap=async(id,panY=0)=>{
    // A viewport can resize the canvas element before WebKit paints the new backing.
    await renderedMap();
    const r=await map.boundingBox(),[x,baseY]=choosePoint(id,r),y=baseY+panY;
    A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),'map');
    await tap(x,y);A.equal(await focus(),'map');
    A.match(await q('node').locator('a[href*="'+(archive?'passive-node=':'passive-node-101=')+'"]').getAttribute('href'),new RegExp(id+'$'));
    return {x,y,canvasHeight:r.height};
   };
   const action=key=>p.getByRole('button',{name:key,exact:true});
   const stats=async()=>({scroll:await p.evaluate(()=>scrollY),map:await map.boundingBox(),choices:await group.boundingBox()});
   const fitChoice=async()=>{
    const before=await stats(), outside=Math.max(0,before.choices.y+before.choices.height-height);
    A.ok(outside<=(focusMode?40:2),'exact choices still below the usable phone map: '+JSON.stringify({width,height,focusMode,before,outside}));
    if(outside>0){
     const expected=Math.round(before.scroll+outside+5);
     await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),expected);
     await p.waitForFunction(y=>Math.abs(scrollY-y)<=2,expected);await settle();
    }
    return {before,outside};
   };
   const verifyChoice=async(key,label)=>{
    const r=await button(key).boundingBox(), mapBefore=await map.boundingBox(), x=r.x+r.width/2,y=r.y+r.height/2;
    // Firefox may return 43.999969px for a 44px target after subtracting fractional page coordinates.
    // Require the full computed minimum and allow only floating-point noise in the measured box.
    const cssMinimum=await button(key).evaluate(el=>parseFloat(getComputedStyle(el).minHeight));
    A.ok(cssMinimum>=44&&r.height>=44-0.001,'Attribute target must be at least 44 CSS pixels');
    A.ok(r.y>=0&&r.y+r.height<=height+1&&r.x>=0&&r.x+r.width<=width);
    A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.dataset.attributePick,[x,y]),key);
    await tap(x,y);A.equal(await focus(),key);
    A.equal(await caption.innerText(),'Selected: '+label);
    A.deepEqual(await group.locator('button').evaluateAll(xs=>xs.map(x=>[x.dataset.attributePick,x.getAttribute('aria-pressed')])),
      ['s','d','i'].map(k=>[k,String(k===key)]));
    const mapAfter=await map.boundingBox();
    A.ok(Math.abs(mapAfter.y-mapBefore.y)<=2&&mapAfter.height===mapBefore.height,'direct selection must not move or resize the canvas');
   };
   await open();A.deepEqual(await picked(),['10364','17248','55342']);A.equal(await group.count(),0);
   if(!phone){
    await q('query').fill('55342');await q('query').press('Enter');
    await q('results').locator('[data-node-id="55342"]').press('Enter');
    A.equal(await q('node').locator(group).count(),1);A.equal(await caption.innerText(),'Selected: Intelligence');
    A.ok(!await q('planner-map-attribute').isVisible());
    await button('d').press('Enter');A.equal(await focus(),'d');A.equal(await caption.innerText(),'Selected: Dexterity');
    A.deepEqual(read(await linked())[4],[['17248','i'],['55342','d']]);
    console.log(engine,width,'desktop chooser is still in selected passive details');continue;
   }
   if(focusMode){await q('planner-focus').press('Enter');A.equal(await q('planner-focus').getAttribute('aria-pressed'),'true');}
   await center();const at=await pressMap('55342');
   A.equal(await caption.innerText(),'Selected: Strength');
   A.deepEqual(await picked(),['10364','17248','55342']);
   A.equal(await group.evaluate(e=>e.closest('#planner-map-attribute')?.id??null),'planner-map-attribute',
     'shared-Shadow choices still below phone map and summary: '+JSON.stringify(await stats()));
   A.equal(await group.count(),1);A.equal(await p.locator('#planner-attribute-chooser').count(),1);A.equal(await q('node').locator(group).count(),0);
   A.equal(await map.evaluate(n=>n.nextElementSibling.id),'planner-map-attribute');
   const initial=await fitChoice();
   // Real Tab from canvas reaches the same, single choice in DOM order.
   for(const key of ['s','d','i']){await p.keyboard.press('Tab');A.equal(await focus(),key);}
   await verifyChoice('d','Dexterity');await verifyChoice('i','Intelligence');await verifyChoice('s','Strength');
   A.deepEqual(read(await linked())[4],[['17248','i'],['55342','s']]);
   await verifyChoice('i','Intelligence');
   if(width===390&&!focusMode&&touch){
    await group.evaluate(el=>{window.exactGroup=el;});
    await p.setViewportSize({width:844,height:390});
    await p.waitForFunction(()=>window.exactGroup.closest('#planner-map-attribute'));
    A.ok(await group.evaluate(el=>el===window.exactGroup));
    await p.setViewportSize({width:1000,height:850});
    await p.waitForFunction(()=>window.exactGroup.closest('#node'));
    A.ok(await group.evaluate(el=>el===window.exactGroup));A.equal(await focus(),'i');
    await p.setViewportSize({width,height});
    await p.waitForFunction(()=>window.exactGroup.closest('#planner-map-attribute'));
    A.equal(await focus(),'i');A.ok(await group.evaluate(el=>el===window.exactGroup));
    const details=q('planner-passive-details'),toggle=details.locator(':scope > summary'),isOpen=()=>details.evaluate(el=>el.open);
    // The grouped route now has its own nested disclosure; these checks
    // intentionally exercise the outer Selected passive and actions control.
    A.equal(await toggle.count(),1);A.equal(await toggle.textContent(),'Selected passive and actions');
    const routeToggle=details.locator('#planner-route-full > summary');
    A.equal(await routeToggle.count(),archive?0:1);
    if(!archive)A.equal(await routeToggle.textContent(),'Show all route steps');
    await toggle.press('Enter');A.equal(await isOpen(),false);
    await map.focus();
    for(const key of ['s','d','i']){await p.keyboard.press('Tab');A.equal(await focus(),key);}
    await button('i').evaluate(el=>{
     const f=el.focus;el.focus=function(options){window.movedChoiceFocusOptions=options;f.call(this,options);};
    });
    await p.setViewportSize({width:1000,height:850});
    await p.waitForFunction(()=>window.exactGroup.closest('#node'));
    A.equal(await isOpen(),true);A.equal(await focus(),'i');
    A.deepEqual(await p.evaluate(()=>window.movedChoiceFocusOptions),{preventScroll:true});
    await p.setViewportSize({width,height});
    await p.waitForFunction(()=>window.exactGroup.closest('#planner-map-attribute'));
    await toggle.press('Enter');A.equal(await isOpen(),false);
    await q('query').focus();
    await p.setViewportSize({width:1000,height:850});
    await p.waitForFunction(()=>window.exactGroup.closest('#node'));
    A.equal(await isOpen(),false);A.equal(await focus(),'query');
    await p.setViewportSize({width,height});
    await p.waitForFunction(()=>window.exactGroup.closest('#planner-map-attribute'));
    A.equal(await isOpen(),false);A.equal(await focus(),'query');
   }
   await center();await pressMap('17248');
   A.match(await caption.innerText(),/^Unallocated · next pick:/);
   A.deepEqual(await picked(),['10364','55342'],'cycle from Intelligence refunds connected leaf only');
   await fitChoice();await verifyChoice('d','Dexterity');await verifyChoice('i','Intelligence');
   A.deepEqual(await picked(),['10364','17248','55342']);
   await action('Remove Attribute point').press('Enter');
   A.deepEqual(await picked(),['10364','55342'],'existing details Refund returns one point');
   await q('planner-show-selected-map').press('Enter');A.equal(await focus(),'map');
   await settle();await settle();
   await fitChoice();await verifyChoice('d','Dexterity');
   A.deepEqual(read(await linked())[4],[['17248','d'],['55342','i']]);
   await q('planner-show-selected-map').press('Enter');A.equal(await focus(),'map');
   const zoom=await q('zoom-level').innerText();await map.press('=');
   await p.waitForFunction(previous=>document.getElementById('zoom-level').textContent!==previous,zoom);
   A.equal(await focus(),'map');
   A.deepEqual(await picked(),['10364','17248','55342']);A.ok(!(await q('planner-map-route').isVisible()));
   await p.reload();await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();
   A.deepEqual(read(await linked())[4],[['17248','d'],['55342','i']]);A.equal(await group.count(),0);
   await open();A.equal(await group.count(),0);A.deepEqual(await picked(),['10364','17248','55342']);
   if(focusMode&&await q('planner-focus').getAttribute('aria-pressed')==='false')await q('planner-focus').press('Enter');
   await center();
   if(touch){
    await map.evaluate(n=>scrollTo({top:scrollY+n.getBoundingClientRect().top+95,behavior:'instant'}));
   }else{
    // Use a real scroll outside the canvas on Firefox, which does not emulate mobile touch.
    const {y}=await map.boundingBox();
    await p.mouse.move(1,Math.floor(height/2));
    await p.mouse.wheel(0,Math.round(y+95));
   }
   await p.waitForFunction(()=>Math.abs(document.getElementById('map').getBoundingClientRect().top+95)<2);
   await settle();await settle();
   A.ok(Math.abs((await map.boundingBox()).y+95)<2,'scrolled map position must remain settled before the following tap');
   let panY=0;
   if(touch&&width===320&&!focusMode){
    // Pan so the genuine touch lands about 3px inside the edge where the chooser will render.
    await renderedMap();
    const r=await map.boundingBox(),[,baseY]=choosePoint('55342',r);
    panY=Math.round(r.y+r.height-3-baseY);
    await p.mouse.move(60,20);await p.mouse.down();await p.mouse.move(60,20+panY);await p.mouse.up();await settle();
   }
   const lowerAt=await pressMap('55342',panY);A.equal(await caption.innerText(),'Selected: Strength');
   A.deepEqual(await picked(),['10364','17248','55342']);A.ok(!(await q('planner-map-route').isVisible()));
   const lower=await fitChoice();A.equal(lower.outside,0);
   A.ok(lower.before.choices.y>=lower.before.map.y+lower.before.map.height);
   await verifyChoice('d','Dexterity');
   A.deepEqual(read(await linked())[4],[['17248','i'],['55342','d']]);
   A.deepEqual(errors,[]);
   console.log(JSON.stringify({engine,width,height,focusMode,touch,at,initial,lowerAt,lower,sourcePicks:read(share)[4],path:'same chooser, native touch & Tab, pressed/refund, zoom and saved/reloaded selections'}));
  }finally{await ctx.close();}
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
