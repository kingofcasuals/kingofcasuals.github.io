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
   await search.locator('#container-global [data-entry-rail] .toggle-label').first().press('Enter');
   const pager=search.locator('#container-global .result-pager').first();
   await pager.getByRole('button',{name:/Next/}).press('Enter');
   await p.goBack();await search.locator('#container-global .result-pager').first().getByText(/^Page 1 of /).waitFor();
   await p.goForward();await focusedAndVisible('#container-global .result-pager button:last-child');
   assert.match(await pager.innerText(),/Page 2 of /);
   console.log('PASS '+engine+' '+width+'px: Back restores exact Search visit and scroll, new tab visit and direct Arc link unchanged');
  } finally{await c.close();}
 }
 await checkSearchAnalysis(b);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

async function checkSearchAnalysis(b){
 const A=assert,search='#page=search-roadmap',analytics='#page=analytics';
const field='#search-global',row='#page-search-roadmap.active #container-global .entry-row[data-eid="p100-sk-6-fragmentation-rounds"]';
const exact=row+' [data-entry-analytics-link][href="#page=analytics"]',head='#page-analytics.active .sec-head h2';
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const focused=(p,s)=>p.waitForFunction(sel=>document.activeElement?.matches(sel),s);
const capture=p=>p.evaluate(({exact,row,field})=>{const el=document.querySelector(exact),rail=document.querySelector(row+' .entry-detail');return {query:document.querySelector(field)?.value,open:!!document.querySelector(row+'.open'),y:scrollY,rail:rail?.scrollTop||0,focus:el===document.activeElement,hit:!!el&&[...el.getClientRects()].every(box=>box.bottom>0&&box.top<innerHeight&&box.right>0&&box.left<innerWidth&&el.contains(document.elementFromPoint((Math.max(0,box.left)+Math.min(innerWidth,box.right))/2,(Math.max(0,box.top)+Math.min(innerHeight,box.bottom))/2))) };},{exact,row,field});
const readySearch=async p=>{await p.goto(base);const q=p.locator('#home-build-query');await q.fill('Fragmentation Rounds');await q.press('Enter');await p.waitForURL(base+search);await p.locator(row).locator('.toggle-label').press('Enter');await p.locator(exact).waitFor();};
const setup=async(b,width,height,zoom)=>{const c=await b.newContext({viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce'});await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());await c.addInitScript(({exact,head,zoom})=>{document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.zoom=String(zoom)});window.analysisFocusCalls=[];const native=HTMLElement.prototype.focus;HTMLElement.prototype.focus=function(...args){if(this.matches(exact+','+head))window.analysisFocusCalls.push(this.matches(exact)?'opener':'heading');return Reflect.apply(native,this,args);};},{exact,head,zoom});return c;};
 for(const [width,height,zoom] of [[320,700,1],[568,380,2],[1920,1000,1]]){
  const c=await setup(b,width,height,zoom);try{
   const p=await c.newPage();p.setDefaultTimeout(15000);await readySearch(p);
   const opener=p.locator(exact),depth=await p.evaluate(()=>history.length);
   await opener.focus();await opener.scrollIntoViewIfNeeded();await frames(p);
   const before=await capture(p);A.ok(before.hit&&before.focus,JSON.stringify(before));A.equal(before.query,'Fragmentation Rounds');A.ok(before.open);
   await opener.press('Enter');await p.waitForURL(base+analytics);await focused(p,head);
   const firstMarker=await p.evaluate(()=>history.state?.globalAnalysisLanding);A.ok(firstMarker&&firstMarker.entryId==='p100-sk-6-fragmentation-rounds');
   for(let repeat=0;repeat<2;repeat++){
    await p.goBack({waitUntil:'commit'});await p.waitForURL(base+search);await focused(p,exact);await frames(p);
    const back=await capture(p);A.equal(back.query,before.query);A.ok(back.open&&back.focus&&back.hit,JSON.stringify({before,back}));
    A.ok(Math.abs(back.y-before.y)<=2,JSON.stringify({before,back}));A.ok(Math.abs(back.rail-before.rail)<=2,JSON.stringify({before,back}));
    A.equal(await p.evaluate(()=>history.length),depth+1);
    await p.goForward({waitUntil:'commit'});await p.waitForURL(base+analytics);await focused(p,head);
    A.deepEqual(await p.evaluate(()=>history.state?.globalAnalysisLanding),firstMarker);
   }
   await p.goBack({waitUntil:'commit'});await focused(p,exact);
   await p.evaluate(()=>{window.analysisFocusCalls=[];});
   if(width<600)await opener.tap();else await opener.click();await p.waitForURL(base+analytics);await p.locator(head).waitFor();
   A.equal(await p.evaluate(()=>history.state?.globalAnalysisLanding),undefined);
   await p.goBack({waitUntil:'commit'});await opener.waitFor();await frames(p);
   A.equal(await p.evaluate(()=>history.state?.globalAnalysisOrigin),undefined);A.deepEqual(await p.evaluate(()=>window.analysisFocusCalls),[]);
   // A different query and ordinary Pages navigation never inherit this exact receipt.
   await p.locator(field).fill('Skitterbots');await p.getByRole('button',{name:/Details for Skitterbots/}).first().waitFor();
   const pages=p.locator('#mobile-pages-toggle');const sidebar=p.locator('#sidebar button[data-page="analytics"]');
   if(await pages.isVisible()){if(await pages.getAttribute('aria-expanded')!=='true')await pages.click();await p.locator('#sidebar.open').waitFor();await sidebar.waitFor({state:'visible'});await sidebar.click();}
   else{await sidebar.waitFor({state:'visible'});await sidebar.click();}
   await p.waitForURL(base+analytics);await p.locator(head).waitFor();
   A.equal(await p.evaluate(()=>history.state?.globalAnalysisLanding),undefined);
   const cold=await c.newPage();await cold.goto(base+analytics);await cold.locator(head).waitFor();await frames(cold);
   A.equal(await cold.evaluate(()=>history.state?.globalAnalysisLanding),undefined);A.deepEqual(await cold.evaluate(()=>window.analysisFocusCalls),[]);await cold.close();
   if(width===1920&&engine==='chromium'){
    const fresh=await c.newPage();await readySearch(fresh);const prior=await fresh.evaluate(()=>[location.href,history.length]);
    const [child]=await Promise.all([c.waitForEvent('page'),fresh.locator(exact).click({modifiers:['ControlOrMeta']})]);
    await child.waitForURL(base+analytics,{waitUntil:'commit'});await child.locator(head).waitFor();await frames(child);
    A.deepEqual(await fresh.evaluate(()=>[location.href,history.length]),prior);A.equal(await child.evaluate(()=>history.state?.globalAnalysisLanding),undefined);A.deepEqual(await child.evaluate(()=>window.analysisFocusCalls),[]);
    await child.close();await fresh.close();
   }
   console.log('PASS',engine,width,height,zoom,'exact Search Analysis Back/Forward, scope, geometry, pointer, unrelated and cold');
  }finally{await c.close();}
 }
 // Fresh context, hold the real Analytics view fetch and press Tab after navigation starts.
 const c=await setup(b,1363,900,1);let release;const gate=new Promise(r=>release=r);let marked;const held=new Promise(r=>marked=r);
 try{
  await c.route(url=>/\/views\/analytics\.[^/]+\.html$/.test(url.pathname),async route=>{marked();await gate;await route.continue();});
  const p=await c.newPage();p.setDefaultTimeout(15000);await readySearch(p);
  await p.locator(exact).press('Enter');await p.waitForURL(base+analytics);let timeout;
  try{await Promise.race([held,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Analytics view request was not held')),12000);})]);}finally{clearTimeout(timeout);}
  A.equal(await p.evaluate(()=>history.state?.globalAnalysisLanding?.entryId),'p100-sk-6-fragmentation-rounds');
  A.ok(await p.locator('#page-search-roadmap.active').isVisible());A.equal(await p.locator(head).isVisible(),false);await p.keyboard.press('Tab');await p.evaluate(()=>{window.analysisFocusCalls=[];});release();await p.locator(head).waitFor();await frames(p);
  A.ok(!(await p.evaluate(()=>window.analysisFocusCalls)).includes('heading'),'late Analytics render stole focus after trusted input');
  console.log('PASS',engine,'trusted input while Analytics is loading cancels exact heading reveal');
 }finally{release();await c.close();}

}
