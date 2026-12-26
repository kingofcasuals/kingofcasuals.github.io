'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const settle=(page,frames=22)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},frames);
const position=target=>target.evaluate(el=>{
 const r=el.getBoundingClientRect(),y=r.top+r.height/2,x=r.left+r.width/2;
 const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 return {y:scrollY,top:r.top,bottom:r.bottom,viewport:innerHeight,header,hit:el.contains(document.elementFromPoint(x,y)),focus:el===document.activeElement};
});
const isVisible=r=>r.hit&&r.top>=r.header-1&&r.bottom<=r.viewport+1;
// Failure-only passive telemetry for the exact Search -> current tree -> Back pair.
// Never intercept History, focus, geometry, events, or native navigation.
const startTreeTrace=p=>p.evaluate(()=>{
 const trace=[],controller=new AbortController(),signal=controller.signal;
 function record(stage,e){
  const link=document.getElementById('global-current-tree-link'),r=link?.getBoundingClientRect(),state=history.state,origin=state?.rolloutOrigin,arrival=state?.rolloutArrival;
  const v=window.visualViewport,header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
  const active=document.activeElement;
  trace.push({stage,t:Math.round(performance.now()*10)/10,hash:location.hash,y:scrollY,viewport:[innerWidth,innerHeight],visual:v?[v.offsetTop,v.height,v.scale]:null,
   behavior:getComputedStyle(document.documentElement).scrollBehavior,header,link:r?[r.top,r.bottom,r.width,link.getClientRects().length]:null,
   focus:active?.id||active?.tagName||null,activeView:document.querySelector('.page-view.active')?.id||null,
   origin:origin?{key:origin.key,from:origin.from,to:origin.to,openerId:origin.openerId,y:origin.y}:null,
   arrival:arrival?{key:arrival.key,to:arrival.to}:null,
   visit:state?.globalSearchVisit?.key||null,
   event:e?{trusted:e.isTrusted,target:e.target?.id||e.target?.tagName||null,key:e.type==='keydown'?e.key:undefined,prevented:e.defaultPrevented}:null});
  if(trace.length>192)trace.shift();
 }
 for(const type of ['keydown','click','focusin','focusout','popstate','hashchange','scroll','resize']){
  window.addEventListener(type,e=>record(type+':capture',e),{capture:true,passive:true,signal});
  if(type==='click'||type==='hashchange')window.addEventListener(type,e=>record(type+':bubble',e),{passive:true,signal});
 }
 for(const type of ['scroll','resize'])window.visualViewport?.addEventListener(type,e=>record('visual:'+type,e),{passive:true,signal});
 window.treeBackDiagnostic={record,trace,stop:()=>controller.abort()};record('before-enter');
});
const treeTraceMark=(p,stage)=>p.evaluate(s=>window.treeBackDiagnostic?.record(s),stage);
const takeTreeTrace=p=>p.evaluate(()=>{const d=window.treeBackDiagnostic;if(!d)return [];d.stop();return d.trace;});
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const [width,height] of [[320,568],[390,844],[1280,900]])for(const motion of ['no-preference','reduce']){
   if(width===1280&&motion==='reduce')continue;
   const phone=width<=680,touch=phone&&engine!=='firefox';
   const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:motion});
   p.setDefaultTimeout(11000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const scrollBehavior=()=>p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior);
    const expected=motion==='reduce'?'auto':'smooth';
    await p.goto(base);await p.locator('#page-overview.active #home-build-query').waitFor();assert.equal(await scrollBehavior(),expected,'Home motion preference');
    await p.goto(base+'#page=classes');await p.locator('#page-classes.active').waitFor();
    assert.equal(await scrollBehavior(),expected,'Classes without an open preview');
    await p.goto(base+'#page=search-roadmap');
    const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global');
    for(const [asc,name,id] of [['Master at Arms','Avalanche','26959'],['Infiltrator','Perfect Crime','1226']]){
     const text=asc+' '+name;
     await q.fill(text);
     const opener=search.getByRole('link',{name:'View '+name+' · '+asc+' · #'+id,exact:true});
     await opener.waitFor();
     await opener.scrollIntoViewIfNeeded();
     await settle(p);
     const before=await position(opener);
     assert.ok(isVisible(before),JSON.stringify(before));
     if(touch)await opener.tap();else await opener.click();
     const viewer=p.locator('#page-classes.active #passive-export-viewer-101');
     const detail=viewer.locator('[data-export-detail]');
     const heading=detail.getByRole('heading',{name,exact:true});
     await heading.waitFor();await settle(p);
     assert.equal(new URL(p.url()).hash,'#passive-node-101='+id);
     assert.match(await viewer.locator('summary').first().innerText(),/official 1[.]0[.]1 passive tree/i);
     const headingPosition=await position(heading);
     assert.ok(headingPosition.focus);
     if(phone){
      const firstEffect=await position(detail.locator(':scope > ul').first().locator('li').first());
      assert.ok(isVisible(headingPosition)&&isVisible(firstEffect),JSON.stringify({headingPosition,firstEffect}));
     }
     const previewBehavior=await scrollBehavior();
     await p.goBack();
     await search.waitFor();await opener.waitFor();await settle(p,75);
     const after=await position(opener);
     assert.equal(await q.inputValue(),text);
     assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
     assert.ok(after.focus&&isVisible(after)&&Math.abs(after.y-before.y)<=1&&Math.abs(after.top-before.top)<=1,
      'Back failed to keep the preview opener visible: '+JSON.stringify({engine,width,motion,asc,before,after}));
     assert.equal(previewBehavior,phone&&engine==='firefox'?'auto':expected,'only Firefox phone previews should activate the motion override');
    }
    await p.goForward();
    const viewer=p.locator('#page-classes.active #passive-export-viewer-101');
    await viewer.locator('[data-export-detail]').getByRole('heading',{name:'Perfect Crime',exact:true}).waitFor();
    const summary=viewer.locator(':scope > summary');
    assert.equal(await viewer.evaluate(el=>el.open),true);
    if(touch)await summary.tap();else await summary.click();
    await p.waitForFunction(()=>!document.querySelector('#passive-export-viewer-101').open);
    assert.equal(await scrollBehavior(),expected,'closing the preview must release the motion override');
    // An ordinary Global Search miss can lead directly to the current passive tree,
    // without eagerly indexing all standard passives or sending the player to the archive.
    await p.goto(base+'#page=search-roadmap');
    const passiveName="Hinekora's Fury";
    await q.fill(passiveName);
    const treeLink=search.locator('#container-global .search-miss #global-current-tree-link');
    await treeLink.waitFor();
    assert.equal(await treeLink.getAttribute('href'),'#passive-export-viewer-101');
    await treeLink.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await treeLink.focus();await settle(p);
    const treeBefore=await position(treeLink);
    assert.ok(treeBefore.focus&&isVisible(treeBefore),JSON.stringify(treeBefore));
    await startTreeTrace(p);
    await p.keyboard.press('Enter');
    await summary.waitFor();
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101 > summary'));
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
    assert.equal(await viewer.evaluate(el=>el.open),true);
    await treeTraceMark(p,'summary-focused');
    assert.equal(await p.locator('#passive-export-viewer').evaluate(el=>el.open),false);
    const passiveQuery=viewer.locator('[data-export-query]');
    await passiveQuery.waitFor();await passiveQuery.fill(passiveName);
    const node=viewer.locator('[data-export-choice="23935"]');
    await node.waitFor();await node.press('Enter');
    const passiveDetail=viewer.locator('[data-export-detail]');
    const passiveHeading=passiveDetail.getByRole('heading',{name:passiveName,exact:true});
    await passiveHeading.waitFor();
    assert.ok(await passiveHeading.evaluate(el=>document.activeElement===el));
    assert.match(await passiveDetail.innerText(),/Enemies killed by your Melee Totems have a 10% chance to Explode, dealing 25% of their maximum Life as Fire Damage/);
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101','choosing a passive in the viewer does not replace the owner route');
    await treeTraceMark(p,'before-back');
    await p.goBack();await treeLink.waitFor();await settle(p,75);
    await treeTraceMark(p,'after-original-settle');
    const treeAfter=await position(treeLink);
    assert.equal(await q.inputValue(),passiveName);
    assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
    assert.ok(treeAfter.focus&&isVisible(treeAfter)&&Math.abs(treeAfter.y-treeBefore.y)<=1,
     'Current tree shortcut Back lost its exact visible opener: '+JSON.stringify({engine,width,motion,treeBefore,treeAfter}));
    await p.goForward();await summary.waitFor();
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101 > summary'));
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
    assert.equal(await viewer.evaluate(el=>el.open),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine,width,motion,'2 official preview links, visible mobile stats, exact visible Back, unaltered motion outside the preview');
   }catch(error){
    // Capture only on failure; an unavailable/closed page cannot erase the original error.
    let timer;try{
     const trace=await Promise.race([takeTreeTrace(p),new Promise(resolve=>{timer=setTimeout(()=>resolve(['trace unavailable after 500ms']),500);})]);
     if(trace.length)console.error('SEARCH_CURRENT_TREE_BACK_TRACE '+JSON.stringify({engine,width,height,motion,trace}));
    }catch(diagnostic){console.error('SEARCH_CURRENT_TREE_BACK_TRACE unavailable: '+diagnostic.message);}
    finally{clearTimeout(timer);}
    throw error;
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
