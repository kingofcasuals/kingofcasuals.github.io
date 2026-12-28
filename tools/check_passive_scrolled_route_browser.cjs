async function checkVersion(archive){
'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href;
const files=path.resolve(__dirname,'../docs/poe2/passive-map');
const {nodes}=JSON.parse(fs.readFileSync(path.join(files,fs.readdirSync(files).find(f=>f.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
const core=Object.values(nodes).filter(n=>!n[5]&&n[4]!=='ascendancy');
const span=axis=>Math.max(...core.map(n=>n[axis]))-Math.min(...core.map(n=>n[axis]))+1800;
return (async()=>{const b=await browserType.launch({executablePath});try{
 for(const [width,height] of [[320,568],[390,844],[1280,850]]){
  const phone=width<670,touch=phone&&engine!=='firefox';
  const ctx=await b.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(new URL('/',base).href)?r.continue():r.abort());
   const p=await ctx.newPage(),q=id=>p.locator('#'+id),errors=[];
   p.setDefaultTimeout(22000);p.on('pageerror',e=>errors.push(e.message));
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const y=()=>p.evaluate(()=>scrollY), focus=()=>p.evaluate(()=>document.activeElement.id||document.activeElement.tagName);
   const picked=()=>q('planner-summary').locator('[data-planner-focus^="node:"]').evaluateAll(es=>es.map(e=>e.dataset.plannerFocus.slice(5)).sort());
   const geom=el=>el.evaluate(n=>{
    const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,hit:document.elementFromPoint(x,y)?.id};
   });
   const tap=async(x,y)=>{if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);await settle();};
   const tapControl=async id=>{
    const r=await geom(q(id)), before=await y(), mapBefore=await geom(q('map'));
    A.ok(r.top>=0&&r.bottom<=height&&r.left>=0&&r.right<=width&&r.hit===id,'route action must be touchable without moving the document: '+JSON.stringify({id,r}));
    A.ok(r.height>=44);
    await tap(r.x,r.y);
    const postY=await y(),mapAfter=await geom(q('map'));
    A.ok(Math.abs(mapAfter.top-mapBefore.top)<=2,'route action moved the map: '+JSON.stringify({id,before,postY,mapBefore,mapAfter}));
    return {...r,scrollDelta:postY-before,mapTopDelta:mapAfter.top-mapBefore.top};
   };
   await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
   await p.goto(base);await q('planner-identity').waitFor();await q('planner-class').selectOption('4');
   if(touch)await q('planner-apply').tap();else await q('planner-apply').press('Enter');
   if(phone){
    const initial=await q('map').evaluate(n=>{
     const r=n.getBoundingClientRect(),mapTop=scrollY+r.top;
     scrollTo({top:mapTop+95,behavior:'instant'});
     return mapTop+(r.height-innerHeight)/2;
    });
    await p.waitForFunction(()=>{
     const map=document.getElementById('map');
     const near=Math.abs(map.getBoundingClientRect().top+95)<2;
     map.routeTestFrames=near?(map.routeTestFrames||0)+1:0;
     return map.routeTestFrames===5;
    });
    const scrollBefore=await y(),before=await geom(q('map'));
    A.ok(scrollBefore-initial>=120&&scrollBefore-initial<=310,JSON.stringify({initial,scrollBefore,before}));
    A.ok(before.top<=-94&&before.top>=-96&&before.bottom>=270,JSON.stringify(before));
    const scale=Math.max(.037,Math.min(before.width/span(0),before.height/span(1)));
    const node=nodes['17248'],start=nodes['44683'];
    const x=before.x+(node[0]-start[0])*scale,targetY=before.y+(node[1]-start[1])*scale;
    A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,targetY]),'map');
    await tap(x,targetY);
    await q('planner-map-confirm').waitFor();
    A.match(await q('node').locator('a[href$="'+(archive?'passive-node=':'passive-node-101=')+'17248"]').getAttribute('href'),/17248$/);
    A.match(await q('planner-map-confirm').innerText(),/^Add route · 3 passive points$/);
    A.deepEqual(await picked(),[]);
    A.equal(await focus(),'map');
    const after=await geom(q('map')), bar=await geom(q('planner-map-route'));
    const activationDelta=(await y())-scrollBefore;
    A.ok(Math.abs(after.top-before.top)<=2,'opening the route must not move the map: '+JSON.stringify({before,after,bar,activationDelta}));
    A.equal(after.width,before.width);A.equal(after.height,before.height);
    A.ok(bar.top>=0,'scrolled route needs to stay by its map, got '+JSON.stringify({bar,after}));
    A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,targetY]),'map','buttons and the small status cannot block this near-edge passive');
    const untouched=await p.evaluate(()=>{
     const map=document.getElementById('map'),bar=document.getElementById('planner-map-route');
     const r=map.getBoundingClientRect(),by=bar.getBoundingClientRect(),buttons=Array.from(bar.querySelectorAll('button:not([hidden])'),el=>el.getBoundingClientRect());
     const sample=(x,y)=>({x,y,id:document.elementFromPoint(x,y)?.id});
     const gap=sample(((buttons[0].right+buttons[1].left)/2),buttons[0].top+buttons[0].height/2);
     return {lower:sample(r.left+r.width/2,Math.min(innerHeight-10,r.bottom-10)),gap,barHeight:by.height,maxWidth:document.documentElement.scrollWidth,count:buttons.length};
    });
    A.equal(untouched.lower.id,'map');A.equal(untouched.gap.id,'map');
    A.equal(untouched.maxWidth,width);A.equal(untouched.count,2);
    // Tap the same exposed node with the sticky bar already present; not just a synthetic hit test.
    await tap(x,targetY);
    A.match(await q('node').locator('a[href$="'+(archive?'passive-node=':'passive-node-101=')+'17248"]').getAttribute('href'),/17248$/);
    A.ok(await q('planner-map-confirm').isVisible());A.deepEqual(await picked(),[]);
    A.equal(await focus(),'map');
    const cancel=await tapControl('planner-map-cancel');A.deepEqual(await picked(),[]);A.equal(await focus(),'planner-map-preview');
    const preview=await tapControl('planner-map-preview');A.equal(await focus(),'planner-map-confirm');A.deepEqual(await picked(),[]);
    if(!archive){
     // Choose the preference in the existing detailed preview, then deliberately return
     // to exactly the same scrolled map; the sticky rail itself must retain its geometry.
     const preference=q('planner-route-attribute'),nearStatus=q('planner-map-route-status');
     const savedY=await y(),savedMap=await geom(q('map')),savedBar=await geom(q('planner-map-route'));
     const draft=()=>p.evaluate(()=>localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
     const savedDraft=await draft();
     A.equal(await nearStatus.textContent(),'+10 Str');A.equal(await preference.inputValue(),'s');
     await preference.press('ArrowDown');await p.waitForFunction(()=>document.getElementById('planner-route-attribute').value==='d');
     await preference.press('ArrowDown');await p.waitForFunction(()=>document.getElementById('planner-route-attribute').value==='i');
     A.equal(await nearStatus.textContent(),'+10 Int');A.equal(await nearStatus.getAttribute('aria-label'),'Preview only · +10 Intelligence from 2 new Attributes');
     A.equal(await q('planner-map-confirm').getAttribute('aria-describedby'),'planner-map-route-status');
     A.match(await q('planner-map-confirm').innerText(),/^Add route · 3 passive points$/);A.deepEqual(await picked(),[]);A.equal(await draft(),savedDraft);
     A.equal(await preference.evaluate(el=>el===document.activeElement),true);const pref=await geom(preference);
     A.ok(pref.height>=44&&pref.width>=44&&pref.top>=0&&pref.bottom<=height&&pref.hit==='planner-route-attribute',JSON.stringify(pref));
     await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),savedY);
     await p.waitForFunction(y=>Math.abs(scrollY-y)<2,savedY);await settle();
     const returned=await geom(q('map')),returnedBar=await geom(q('planner-map-route'));
     A.ok(Math.abs(returned.top-savedMap.top)<=2&&returned.width===savedMap.width&&returned.height===savedMap.height);
     A.equal(returnedBar.height,savedBar.height);A.equal(returnedBar.width,savedBar.width);
     const caption=await nearStatus.evaluate(el=>{
      const confirm=document.getElementById('planner-map-confirm'),rect=confirm.getBoundingClientRect();
      const textBox=n=>{const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect()};
      const c=textBox(el),words=Array.from(confirm.children,textBox);
      return {fits:c.left>=rect.left&&c.right<=rect.right&&c.top>=rect.top&&c.bottom<=rect.bottom,
       separate:words.every(r=>c.right<=r.left||r.right<=c.left||c.bottom<=r.top||r.bottom<=c.top),
       hit:document.elementFromPoint(c.x+c.width/2,c.y+c.height/2)?.id};
     });
     A.deepEqual(caption,{fits:true,separate:true,hit:'planner-map-confirm'});
     A.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,targetY]),'map');
     await tapControl('planner-map-cancel');A.deepEqual(await picked(),[]);A.equal(await draft(),savedDraft);
     await tapControl('planner-map-preview');A.equal(await nearStatus.textContent(),'+10 Str');A.equal(await preference.inputValue(),'s');
     A.deepEqual(await picked(),[]);A.equal(await draft(),savedDraft);
    }
    // Confirm/Cancel also stay reachable after revealing more of the map edge.
    const intendedY=(await y())+80;
    await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),intendedY);
    await p.waitForFunction(y=>Math.abs(scrollY-y)<2,intendedY);await settle();
    const activeY=await y();
    await q('planner-summary').evaluate(n=>n.scrollIntoView({block:'start',behavior:'instant'}));
    await p.waitForFunction(()=>document.getElementById('planner-map-route').getBoundingClientRect().bottom<=0);await settle();
    A.ok((await geom(q('planner-map-route'))).bottom<=0,'route bar must leave with the tree, not follow to the stats');
    await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),activeY);
    await p.waitForFunction(y=>Math.abs(scrollY-y)<2,activeY);await settle();
    const confirm=await tapControl('planner-map-confirm');
    A.equal(await focus(),'map');A.ok(!(await q('planner-map-route').isVisible()));
    A.deepEqual(await picked(),['10364','17248','55342']);
    A.equal(await p.locator('.planner-attribute-choice').innerText(),'Selected: Strength');
    console.log(JSON.stringify({engine,width,height,touch,firstScroll:scrollBefore-initial,initialTargetY:targetY,activationDelta,activationMapTop:after.top-before.top,canvas:[after.width,after.height],bar,cancel,preview,confirm,untouched}));
   }else{
    await q('query').fill('17248');await q('query').press('Enter');
    await q('results').locator('[data-node-id="17248"]').press('Enter');
    A.ok(!(await q('planner-map-route').isVisible()));
    await q('planner-preview-route').press('Enter');
    A.ok(!(await q('planner-map-route').isVisible()));
    await q('planner-cancel-route').press('Enter');A.deepEqual(await picked(),[]);A.equal(await focus(),'planner-preview-route');
    await q('planner-preview-route').press('Enter');await q('planner-confirm-route').press('Enter');
    A.deepEqual(await picked(),['10364','17248','55342']);A.equal(await focus(),'H2');
    console.log(engine,width,'desktop sidebar unchanged');
   }
   A.deepEqual(errors,[]);
  }finally{await ctx.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
