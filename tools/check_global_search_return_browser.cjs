const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;

// Exercise the real user scroll path rather than Playwright's locator
// auto-scroll or Element.scrollIntoView inside the clipped patch card.
async function wheelPage(page,delta,width){
 const geometry=await page.evaluate(()=>({x:innerWidth*.58,y:innerHeight*.68,start:scrollY,max:document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight}));
 await page.mouse.move(geometry.x,geometry.y);
 await page.mouse.wheel(0,delta);
 try{await page.waitForFunction(({start,delta})=>delta>0?scrollY>start:scrollY<start,{start:geometry.start,delta},{timeout:1400});}
 catch{
  const diagnostic=await page.evaluate(({x,y})=>{
   const info=e=>e?{node:e.tagName,id:e.id,class:typeof e.className==='string'?e.className:'',overflow:getComputedStyle(e).overflowY,position:getComputedStyle(e).position,top:e.scrollTop,client:e.clientHeight,height:e.scrollHeight}:null;
   const hit=document.elementFromPoint(x,y),chain=[];
   for(let e=hit;e&&chain.length<8;e=e.parentElement)chain.push(info(e));
   return {scrollY,viewport:innerHeight,visualViewport:visualViewport?.height,root:info(document.scrollingElement),wrap:info(document.querySelector('.page-wrap')),active:info(document.activeElement),chain};
  },geometry);
  throw Error(engine+' '+width+'px: trusted wheel did not move the page '+JSON.stringify({delta,geometry,diagnostic}));
 }
}
async function clickResultControl(page,control,width){
 await control.waitFor({state:'visible'});
 let target;
 for(let step=0;step<9;step++){
  target=await control.evaluate(async el=>{
   let stable=0,prior='',last;
   for(let frame=0;frame<24;frame++){
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const hit=x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
    const root=document.scrollingElement;
    last={x,y,hit,scrollY,scrollHeight:root.scrollHeight,clientHeight:root.clientHeight,documentWidth:root.scrollWidth,viewport:[innerWidth,innerHeight],element:document.elementFromPoint(x,y)?.tagName};
    const key=[x,y,scrollY].join(',');
    stable=key===prior?stable+1:0;
    if(stable>=2)return {...last,stable:true};
    prior=key;
   }
   return {...last,stable:false};
  });
  assert.ok(target.documentWidth<=target.viewport[0],engine+' '+width+'px: unexpected horizontal overflow: '+JSON.stringify(target));
  if(target.hit&&target.stable){await page.mouse.click(target.x,target.y);return;}
  if(!target.stable)continue;
  const delta=target.y-target.viewport[1]/2;
  if(Math.abs(delta)<35)break;
  await wheelPage(page,Math.max(-520,Math.min(520,delta)),width);
 }
 throw Error(engine+' '+width+'px: no visible Arc Details pointer hit after real wheel input: '+JSON.stringify(target));
}
// Collect a bounded, in-memory WebKit trace. Reads layout only if the original assertion fails.
function installArcBackDiagnostic(){
 const trace=[];let active=false,lastWheel=null,departure=null;
 const selector='#mobile-pages-toggle,#sidebar [data-page="archive"]';
 const search=()=>location.hash==='#page=search-roadmap';
 const marker=()=>history.state?.globalSearchVisit;
 const state=m=>m&&{id:m.saved?.id,key:m.key,savedY:m.saved?.scrollY,openerTop:m.saved?.openerTop,returnTop:m.returnTop};
 const node=n=>n&&[n.tagName,n.id||'',n.closest?.('[data-page]')?.dataset.page].filter(Boolean).join(':');
 const record=(kind,detail)=>{
  if(!active)return;
  trace.push({ms:Math.round(performance.now()),kind,detail,y:window.scrollY,hash:location.hash});
  if(trace.length>64)trace.shift();
 };
 addEventListener('wheel',e=>{
  if(search())lastWheel={ms:Math.round(performance.now()),y:window.scrollY,deltaY:e.deltaY,trusted:e.isTrusted};
  record('wheel',lastWheel);
 },{capture:true,passive:true});
 for(const type of ['pointerdown','click']){
  addEventListener(type,e=>{
   const control=e.target?.closest?.(selector);
   if(search()&&control&&e.isTrusted)active=true;
   if(search()&&control?.dataset.page==='archive'&&type==='click'&&e.isTrusted){
    departure={ms:Math.round(performance.now()),y:window.scrollY,beforeApp:state(marker())};
   }
   record(type,{target:node(e.target),trusted:e.isTrusted,detail:e.detail});
  },{capture:true,passive:true});
 }
 for(const type of ['scroll','popstate','hashchange','resize','pageshow']){
  addEventListener(type,e=>{
   record(type,type==='popstate'?state(e.state?.globalSearchVisit):
    type==='hashchange'?{from:e.oldURL&&new URL(e.oldURL,location.href).hash,to:e.newURL&&new URL(e.newURL,location.href).hash}:node(e.target));
  },{capture:true,passive:true});
 }
 window.visualViewport?.addEventListener('scroll',()=>record('visualViewport.scroll',{top:window.visualViewport.offsetTop}),{passive:true});
 const replace=history.replaceState;
 history.replaceState=function(){
  record('app.replaceState',state(arguments[0]?.globalSearchVisit));
  return Reflect.apply(replace,this,arguments);
 };
 for(const method of ['scrollTo','scrollBy']){
  const original=window[method];
  window[method]=function(){
   const arg=arguments[0];
   if(active)record('app.'+method,typeof arg==='object'&&arg!==null?
    {top:arg.top,left:arg.left,behavior:arg.behavior}:{x:arg,y:arguments[1]});
   const result=Reflect.apply(original,this,arguments);
   if(active)record('after.'+method);
   return result;
  };
 }
 const intoView=Element.prototype.scrollIntoView;
 Element.prototype.scrollIntoView=function(){
  if(active)record('app.scrollIntoView',node(this));
  return Reflect.apply(intoView,this,arguments);
 };
 window.__kocArcBackDiag=()=>{
  const arc=document.querySelector('#page-search-roadmap [data-eid="p100-checked-arc"]');
  const root=document.scrollingElement,viewport=window.visualViewport;
  const geometry=el=>{
   if(!el)return null;
   const r=el.getBoundingClientRect(),style=getComputedStyle(el);
   return {top:r.top,bottom:r.bottom,height:r.height,scrollTop:el.scrollTop,scrollHeight:el.scrollHeight,
    clientHeight:el.clientHeight,overflowY:style.overflowY,display:style.display,position:style.position,
    scrollMarginTop:style.scrollMarginTop,scrollPaddingTop:style.scrollPaddingTop};
  };
  const rect=s=>geometry(document.querySelector(s));
  return {actualY:window.scrollY,nativeMode:history.scrollRestoration,viewport:{height:innerHeight,width:innerWidth,
    visualHeight:viewport?.height,visualTop:viewport?.offsetTop},maxScroll:root?.scrollHeight-root?.clientHeight,
   root:geometry(root),dock:rect('.mobile-bar'),pages:rect('#mobile-pages-toggle'),sidebar:rect('#sidebar'),
   list:rect('#container-global'),arc:geometry(arc),opener:geometry(arc?.querySelector('.toggle-label')),
   detail:geometry(arc?.querySelector('.entry-detail')),art:geometry(arc?.querySelector('[data-entry-art]')),
   artFallback:geometry(arc?.querySelector('[data-entry-art-fallback]')),
   focus:node(document.activeElement),activePage:document.querySelector('.page-view.active')?.id,
   marker:state(marker()),lastWheel,departure,trace};
 };
}

(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height,cold] of [[390,850],[1280,720],[390,850,true]]){
  const c=await b.newContext({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(10000);
   if(engine==='webkit')await p.addInitScript(installArcBackDiagnostic);
   const search=p.locator('#page-search-roadmap.active'),arc=search.locator('[data-eid="p100-checked-arc"]'),control=arc.getByRole('button',{name:/^Details for Arc(?:,|$)/});
   const scroll=()=>p.evaluate(()=>window.scrollY);
   async function nav(id,beforeReady){
    const mobile=p.locator('#mobile-pages-toggle');
    if(await mobile.isVisible())await mobile.click();
    const departure=await scroll();
    const origin=beforeReady&&await search.evaluate(view=>view.getBoundingClientRect().top+scrollY);
    await p.locator('#sidebar [data-page="'+id+'"]').first().click();
    if(beforeReady)await beforeReady(departure,origin);
    await p.locator('#page-'+id+'.active').waitFor();
    return departure;
   }
   await p.goto(base,{waitUntil:'domcontentloaded'});const home=p.locator('#home-build-query');
   await home.fill('1.0.0 Arc');await home.press('Enter');
   await search.locator('#cat-global').selectOption('Skills');await search.locator('#source-global').selectOption('CHECKED');
   const length=await p.evaluate(()=>history.length);
   await clickResultControl(p,control,width);await arc.locator('details[data-gem-id]').waitFor();
   assert.equal(await p.evaluate(()=>history.length),length+1,'opening selected Search details adds exactly one entry');
   const range=await p.evaluate(()=>{
    const root=document.scrollingElement;
    return root.scrollHeight-root.clientHeight;
   });
   // A desktop viewport can show almost all of one filtered result. Use
   // its measured scroll budget, then let WebKit's wheel animation settle.
   const minimum=Math.min(64,Math.floor(range/2));
   assert.ok(minimum>=16,engine+' '+width+'px: scroll fixture needs a meaningful nonzero position; range='+range);
   if(await scroll()<minimum)await wheelPage(p,Math.min(260,range),width);
   await p.waitForFunction(y=>window.scrollY>=y,minimum);
   await p.evaluate(async()=>{
    let previous=scrollY,stable=0;
    for(let i=0;i<90&&stable<4;i++){
     await new Promise(resolve=>requestAnimationFrame(resolve));
     const next=scrollY;
     stable=next===previous?stable+1:0;previous=next;
    }
   });
   let before;
   if(!cold)before=await nav('archive');
   else{
    let resumeArchive;
    const archiveGate=new Promise(resolve=>{resumeArchive=resolve;});
    const archiveAsset=/\/views\/archive\.[a-f0-9]{64}\.html$/;
    await p.route(archiveAsset,async route=>{await archiveGate;await route.continue();},{times:1});
    const request=p.waitForRequest(archiveAsset);
    try{
     before=await nav('archive',async (departure,origin)=>{
      try{
       await request;
       await p.locator('#guide-view-status').getByText(/Loading.*Archive/).waitFor();
       await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       const during=await search.evaluate(view=>({origin:view.getBoundingClientRect().top+scrollY,y:scrollY}));
       assert.ok(Math.abs(during.origin-origin)<=2,'cold route Loading moved the active Search: '+JSON.stringify({origin,during}));
       assert.ok(Math.abs(during.y-departure)<=2,'cold route Loading moved the reading position: '+JSON.stringify({departure,during}));
      }finally{resumeArchive();}
     });
    }finally{resumeArchive();}
   }
   assert.ok(before>=minimum,engine+' '+width+'px: departed at '+before+' below scroll target '+minimum+' (range '+range+')');
   await p.goBack();await search.waitFor();
   assert.equal(await search.locator('#search-global').inputValue(),'1.0.0 Arc');
   assert.equal(await search.locator('#cat-global').inputValue(),'Skills');
   assert.equal(await search.locator('#source-global').inputValue(),'CHECKED');
   assert.equal(await control.getAttribute('aria-expanded'),'true');
   assert.equal(await control.evaluate(e=>document.activeElement===e),true);
   try{
    await p.waitForFunction(y=>Math.abs(window.scrollY-y)<=2,before);
   }catch(original){
    if(engine==='webkit'){
     try{
      const report=await p.evaluate(()=>window.__kocArcBackDiag?.());
      console.error('ARC_BACK_FAILURE '+JSON.stringify({engine,width,height,expectedY:before,tolerance:2,range,minimum,report}));
     }catch(traceError){
      console.error('ARC_BACK_FAILURE diagnostic unavailable: '+traceError.message);
     }
    }
    throw original;
   }
   if(cold){console.log('PASS',engine,width,'cold Archive Loading leaves Search in place; Back restores exact open result, focus, filters and reading position');continue;}
   await nav('archive');await nav('search-roadmap');
   assert.equal(await control.getAttribute('aria-expanded'),'false','new tab visit does not apply an older search history snapshot');
   await p.waitForFunction(()=>window.scrollY===0);
   await search.locator('#cat-global').selectOption('ALL');
   await search.locator('#source-global').selectOption('ALL');
   await search.locator('#search-global').fill('Infernoclasp');
   await search.locator('[data-eid="p100-gear-unique-infernoclasp"]').waitFor();
   await p.goBack();await p.locator('#page-archive.active').waitFor();
   await p.goBack();await search.waitFor();
   assert.equal(await search.locator('#search-global').inputValue(),'1.0.0 Arc','do not reuse a different Search visit’s query');
   assert.equal(await search.locator('#cat-global').inputValue(),'Skills');
   assert.equal(await search.locator('#source-global').inputValue(),'CHECKED');
   assert.equal(await control.getAttribute('aria-expanded'),'true');
   await p.goto(base+'#p100-checked-arc',{waitUntil:'domcontentloaded'});
   await p.locator('#page-p100.active [data-eid="p100-checked-arc"].highlight.open').waitFor();
   // Fresh Search visit with no Forward branch. Switching results reuses the detail step.
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await home.fill('Arc');await home.press('Enter');
   await search.locator('#cat-global').selectOption('Skills');await search.locator('#source-global').selectOption('CHECKED');
   const listLength=await p.evaluate(()=>history.length);
   const parry=search.locator('[data-eid="p100-sk-new"] .toggle-label');
   for(const result of [control,parry,control,parry]){
    await result.press('Enter');
    assert.equal(await result.getAttribute('aria-expanded'),'true');
    assert.equal(await p.evaluate(()=>history.length),listLength+1,'switches must reuse the selected Search detail entry');
   }
   const focusedAndVisible=async selector=>p.waitForFunction(sel=>{
    const button=document.querySelector(sel);
    if(!button||button!==document.activeElement||button.disabled)return false;
    const box=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
   },selector);
   await p.reload({waitUntil:'domcontentloaded'});
   const parryButton='#container-global [data-eid="p100-sk-new"] .toggle-label';
   await focusedAndVisible(parryButton);
   assert.equal(await parry.getAttribute('aria-expanded'),'true');
   assert.equal(await p.evaluate(()=>history.length),listLength+1);
   await p.goBack();await focusedAndVisible(parryButton);
   assert.equal(await parry.getAttribute('aria-expanded'),'false');
   assert.deepEqual(await search.locator('#search-global,#cat-global,#source-global').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.id,n.value]))),
    {'search-global':'Arc','cat-global':'Skills','source-global':'CHECKED'});
   await p.goBack();await home.waitFor();
   await p.goForward();await focusedAndVisible(parryButton);
   await search.locator('#search-global').fill('');
   await search.locator('#cat-global').selectOption('ALL');
   const assertFilters=async category=>assert.deepEqual(
    await search.locator('#search-global,#cat-global,#source-global').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.id,n.value]))),
    {'search-global':'','cat-global':category,'source-global':'CHECKED'});
   const pager=search.locator('#container-global .result-pager').first();
   const rows=search.locator('#container-global .entry-row[data-eid]');
   await assertFilters('ALL');
   assert.equal(await rows.count(),25);
   assert.equal(await rows.first().getAttribute('data-eid'),'p101-hf10-enemy-veteran-elite-bonuses');
   assert.equal(await rows.last().getAttribute('data-eid'),'p101-hf3-runeforging-duplicate-skill');
   assert.equal(await search.locator('#container-global [data-entry-rail]').count(),0,'latest checked mechanics occupy the first unfiltered page');
   assert.equal(await pager.locator('span').innerText(),'Page 1 of 63 · 1568 matches');
   // Select the same exact history-opening rail as the earlier dataset's first
   // unfiltered page, without moving non-rail Hotfix records out of their order.
   await search.locator('#cat-global').selectOption('Unique Items');
   await assertFilters('Unique Items');
   assert.equal(await rows.count(),25);
   assert.equal(await rows.first().getAttribute('data-eid'),'p101-hf3-pale-sovereign-affinities');
   assert.equal(await pager.locator('span').innerText(),'Page 1 of 9 · 207 matches');
   const namedRail=search.locator('#container-global [data-eid="p101-hf3-pale-sovereign-affinities"][data-entry-rail] .toggle-label');
   assert.equal(await namedRail.count(),1);
   assert.equal(await namedRail.getAttribute('aria-expanded'),'false');
   const listKey=await p.evaluate(()=>history.state?.globalSearchVisit?.key);
   assert.equal(typeof listKey,'string');assert.ok(listKey);
   await namedRail.press('Enter');
   assert.equal(await namedRail.getAttribute('aria-expanded'),'true');
   assert.equal(await p.evaluate(()=>history.state?.globalSearchVisit?.parent),listKey);
   await pager.getByRole('button',{name:/Next/}).press('Enter');
   await p.goBack();await search.locator('#container-global .result-pager').first().getByText(/^Page 1 of /).waitFor();
   await assertFilters('Unique Items');
   assert.equal(await pager.locator('span').innerText(),'Page 1 of 9 · 207 matches');
   assert.equal(await p.evaluate(()=>history.state?.globalSearchVisit?.key),listKey);
   await p.goForward();await focusedAndVisible('#container-global .result-pager button:last-child');
   assert.match(await pager.innerText(),/Page 2 of /);
   await assertFilters('Unique Items');
   assert.equal(await pager.locator('span').innerText(),'Page 2 of 9 · 207 matches');
   assert.equal(await p.evaluate(()=>history.state?.globalSearchVisit?.parent),listKey);
   console.log('PASS '+engine+' '+width+'px: Back restores exact Search visit and scroll, new tab visit and direct Arc link unchanged');

   // Fresh list visit in the existing engine/context: no old accumulated
   // native history depth. The original complete History and filtered Search
   // witnesses above remain intact.
   const stability=await c.newPage();stability.setDefaultTimeout(10000);
   const stabilityErrors=[];stability.on('pageerror',e=>stabilityErrors.push(e.message));
   try{
    await stability.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const result=stability.locator('#page-search-roadmap.active'),list=result.locator('#container-global');
    const nav=list.locator('.result-pager').first(),all=list.locator('.entry-row[data-eid]');
    const ids=()=>all.evaluateAll(es=>es.map(e=>e.dataset.eid));
    const crashIds=['p101-hf9-instance-crash','p101-hf7-zalatl-s-ire-login-crash','p101-hf4-client-crashes','p101-hf3-instance-crash'];
    const heading=list.locator('[data-stability-fixes-heading]');
    const sectionRows=()=>heading.locator('..').locator('.entry-row[data-eid]').evaluateAll(es=>es.map(e=>e.dataset.eid));
    const pageReady=async n=>{await nav.getByText('Page '+n+' of 64 · 1578 matches',{exact:true}).waitFor();assert.equal(await all.count(),25);};
    await pageReady(1);
    const oldCurrent=await stability.evaluate(()=>DATA.entries.filter(e=>e.ver==='1.0.1').map(e=>e.id));
    assert.equal(oldCurrent.length,78);assert.equal(oldCurrent[0],"p101-hf10-enemy-veteran-elite-bonuses");assert.deepEqual(oldCurrent.filter(id=>crashIds.includes(id)),crashIds);
    const expected=oldCurrent.filter(id=>!crashIds.includes(id)).concat(crashIds);
    assert.deepEqual(await ids(),expected.slice(0,25));assert.equal(await heading.count(),0);
    // Establish a real owned Search visit by native navigation to complete
    // History and Back; keep the old current order and all four crash records.
    const historyMenu=stability.locator('#mobile-pages-toggle');
    const historyFocusHit=selector=>stability.waitForFunction(sel=>{
     const button=document.querySelector(sel);if(!button||button!==document.activeElement||button.disabled)return false;
     const r=button.getBoundingClientRect();
     return r.width>0&&r.height>0&&button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },selector);
    if(await historyMenu.isVisible()){
     await historyMenu.press('Enter');await stability.locator('#sidebar.open.keyboard-open').waitFor();
     await historyFocusHit('#sidebar .nav-link[data-page="search-roadmap"]');
     for(const id of ['archive','tips','p100']){
      await stability.keyboard.press('Shift+Tab');
      await historyFocusHit('#sidebar .nav-link[data-page="'+id+'"]');
     }
     await stability.keyboard.press('Enter');
    }else{
     const selector='.page-tabs-bar a[data-page="p100"]',historyTab=stability.locator(selector);
     await historyTab.waitFor();await historyTab.focus();await historyFocusHit(selector);
     await stability.keyboard.press('Enter');
    }
    const historyView=stability.locator('#page-p100.active');
    await historyView.locator('#container-p100 [data-eid="'+oldCurrent[0]+'"]').waitFor();
    assert.deepEqual(await historyView.locator('#container-p100 .entry-row[data-eid]').evaluateAll(es=>es.map(e=>e.dataset.eid)),oldCurrent.slice(0,25));
    assert.equal(await historyView.locator('[data-stability-fixes-heading]').count(),0);
    await stability.goBack();await pageReady(1);assert.deepEqual(await ids(),expected.slice(0,25));
    assert.equal(typeof await stability.evaluate(()=>history.state?.globalSearchVisit?.key),'string');
    const seen=[];
    for(let n=1;n<=4;n++){
     if(n!==1){await nav.getByRole('button',{name:/Next results/}).press('Enter');await pageReady(n);}
     const current=(await ids()).filter(id=>oldCurrent.includes(id));
     assert.deepEqual(current,expected.slice((n-1)*25,n*25));seen.push(...current);
     if(n<=2)assert.equal(await heading.count(),0);
     else{
      await heading.waitFor();assert.equal(await heading.count(),1);
      assert.equal(await heading.locator('h3').textContent(),'1.0.1 · Stability fixes');
      assert.deepEqual(await sectionRows(),n===3?crashIds.slice(0,1):crashIds.slice(1));
     }
    }
    assert.deepEqual(seen,expected);assert.equal(new Set(seen).size,78);
    const page4=await ids(),visit=await stability.evaluate(()=>({key:history.state?.globalSearchVisit?.key,offset:history.state?.globalSearchVisit?.saved?.page?.offset,depth:history.length}));
    assert.equal(typeof visit.key,'string');assert.equal(visit.offset,75);
    const menu=stability.locator('#mobile-pages-toggle');if(await menu.isVisible())await menu.click();
    await stability.locator('#sidebar .nav-link[data-page="archive"]').click();
    await stability.locator('#page-archive.active').waitFor();assert.equal(new URL(stability.url()).hash,'#page=archive');assert.equal(await stability.evaluate(()=>history.length),visit.depth);
    const focusPager=()=>stability.waitForFunction(()=>{
     const e=document.querySelector('#container-global .result-pager button:last-child');if(!e||e.disabled||document.activeElement!==e)return false;
     const r=e.getBoundingClientRect();
     return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    await stability.goBack();await pageReady(4);await focusPager();assert.deepEqual(await ids(),page4);assert.equal(new URL(stability.url()).hash,'#page=search-roadmap');assert.equal(await stability.evaluate(()=>history.length),visit.depth);
    assert.deepEqual(await sectionRows(),crashIds.slice(1));
    assert.equal(await stability.evaluate(()=>history.state?.globalSearchVisit?.key),visit.key);
    await stability.goForward();await stability.locator('#page-archive.active').waitFor();
    await stability.goBack();await pageReady(4);await focusPager();assert.deepEqual(await ids(),page4);
    // Typed lookup and explicit filters bypass the default grouping. Preserve the
    // original exact row/label/source and the pre-existing documented-record order.
    const input=result.locator('#search-global');await input.fill('Hotfix 9 instance crash 1.0.1');
    const exactCrash=list.locator('[data-eid="'+crashIds[0]+'"]');await exactCrash.waitFor();
    assert.equal(await heading.count(),0);assert.equal(await exactCrash.locator('.entry-main .badge').textContent(),'Bug fix');
    await exactCrash.locator('.toggle-label').press('Enter');await exactCrash.locator('.entry-detail').waitFor();
    assert.ok(await exactCrash.locator('.entry-detail a[href="https://pathofexile2.com/community/post/36526"]').count()>0);
    await input.fill('');await result.locator('#source-global').selectOption('CHECKED');
    await nav.getByText('Page 1 of 63 · 1568 matches',{exact:true}).waitFor();
    assert.deepEqual(await ids(),oldCurrent.slice(0,25));assert.equal(await heading.count(),0);
    assert.deepEqual(stabilityErrors,[]);
   }finally{await stability.close();}
   // The ordinary first Home→Search visit must not require a preliminary
   // trip to History before genuine pagination can own its native Back.
   const firstPagerPage=await c.newPage();firstPagerPage.setDefaultTimeout(10000);
   const firstPagerErrors=[];firstPagerPage.on('pageerror',e=>firstPagerErrors.push(e.message));
   try{
    await firstPagerPage.goto(base,{waitUntil:'domcontentloaded'});
    await firstPagerPage.locator('#page-overview.active').waitFor();
    const initialDepth=await firstPagerPage.evaluate(()=>history.length);
    const menu=firstPagerPage.locator('#mobile-pages-toggle');
    if(await menu.isVisible()){
     await menu.click();await firstPagerPage.locator('#sidebar.open').waitFor();
     await firstPagerPage.locator('#sidebar .nav-link[data-page="search-roadmap"]').click();
    }else await firstPagerPage.locator('.page-tabs-bar a[data-page="search-roadmap"]').press('Enter');
    const list=firstPagerPage.locator('#page-search-roadmap.active #container-global');
    const nav=list.locator('.result-pager').first(),all=list.locator('.entry-row[data-eid]');
    const ids=()=>all.evaluateAll(es=>es.map(e=>e.dataset.eid));
    const pageReady=async n=>{await nav.getByText('Page '+n+' of 64 · 1578 matches',{exact:true}).waitFor();assert.equal(await all.count(),25);};
    const snapshot=()=>firstPagerPage.evaluate(()=>({hash:location.hash,depth:history.length,q:document.getElementById('search-global').value,cat:document.getElementById('cat-global').value,source:document.getElementById('source-global').value,key:history.state?.globalSearchVisit?.key||null,pager:history.state?.globalSearchVisit?.saved?.pager||null,offset:history.state?.globalSearchVisit?.saved?.page?.offset??null}));
    await pageReady(1);const initial=await snapshot();
    assert.deepEqual(initial,{hash:'#page=search-roadmap',depth:initialDepth+1,q:'',cat:'ALL',source:'ALL',key:null,pager:null,offset:null});
    const current=await firstPagerPage.evaluate(()=>DATA.entries.filter(e=>e.ver==='1.0.1').map(e=>e.id));
    const crashes=['p101-hf9-instance-crash','p101-hf7-zalatl-s-ire-login-crash','p101-hf4-client-crashes','p101-hf3-instance-crash'];
    const expected=current.filter(id=>!crashes.includes(id)).concat(crashes);
    assert.deepEqual(await ids(),expected.slice(0,25));
    const seen=[...(await ids())];let owner;
    for(let n=2;n<=4;n++){
     const next=nav.getByRole('button',{name:'Next results →',exact:true});
     // A first ordinary pointer activation and a first native keyboard
     // activation must both establish the same return owner.
     if(n===2&&width===390)await next.click();else await next.press('Enter');
     await pageReady(n);
     const saved=await snapshot();
     if(n===2){assert.equal(typeof saved.key,'string');assert.ok(saved.key);owner=saved.key;}
     assert.deepEqual(saved,{...initial,key:owner,pager:'next',offset:(n-1)*25});
     const actual=(await ids()).filter(id=>id.startsWith('p101-'));
     assert.deepEqual(actual,expected.slice((n-1)*25,n*25));seen.push(...actual);
    }
    assert.deepEqual(seen,expected);const exactPage=await ids();
    // A genuine Previous and Next on the now-owned visit retain the same key.
    await nav.getByRole('button',{name:'← Previous results',exact:true}).press('Enter');await pageReady(3);
    assert.deepEqual(await snapshot(),{...initial,key:owner,pager:'previous',offset:50});
    await nav.getByRole('button',{name:'Next results →',exact:true}).press('Enter');await pageReady(4);
    assert.deepEqual(await ids(),exactPage);
    const before=await snapshot();assert.deepEqual(before,{...initial,key:owner,pager:'next',offset:75});
    if(await menu.isVisible())await menu.click();
    await firstPagerPage.locator('#sidebar .nav-link[data-page="archive"]').click();
    await firstPagerPage.locator('#page-archive.active').waitFor();
    assert.equal(await firstPagerPage.evaluate(()=>history.length),before.depth+1);
    const returned=async()=>{
     await firstPagerPage.goBack();await pageReady(4);
     await firstPagerPage.waitForFunction(()=>{
      const e=document.querySelector('#page-search-roadmap.active #container-global .result-pager button:last-child');if(!e||e.disabled||document.activeElement!==e)return false;
      const r=e.getBoundingClientRect();
      return r.width>0&&r.height>0&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     });
     assert.deepEqual(await ids(),exactPage);
     assert.deepEqual(await snapshot(),{...before,depth:before.depth+1});
    };
    await returned();await firstPagerPage.goForward();await firstPagerPage.locator('#page-archive.active').waitFor();
    await returned();assert.deepEqual(firstPagerErrors,[]);
   }finally{await firstPagerPage.close();}
  } finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
