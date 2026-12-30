'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
// Both gems have different numeric cards for launch and the historical search below.
const examples=[
 ['Skills','Arc','p100-checked-arc','0.3.0','p030-sk-arc'],
 ['Support Gems','Withering Touch','p100-support-review-withering-touch','0.1.0e','p010e-sup-withering-touch']
];
async function settled(l,arcChromeEvidence=false){
 return l.evaluate(async (el,arcChromeEvidence)=>{
  let stable=0,last;
  for(let i=0;i<75;i++){
   await new Promise(requestAnimationFrame);
   const r=el.getBoundingClientRect(),chrome=document.querySelector('.mobile-bar'),bar=chrome.getBoundingClientRect();
   const now={top:r.top,bottom:r.bottom,bar:bar.bottom,height:innerHeight,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),focus:el===document.activeElement};
   stable=JSON.stringify(last)===JSON.stringify(now)?stable+1:0;
   if(stable>=5){
    if(!arcChromeEvidence)return now;
    const view=el.closest('.page-view'),v=visualViewport,entry=window.navigation?.currentEntry;
    const marker=history.state?.globalSearchVisit,edit=entry?.getState()?.searchEdit;
    const saved=marker&&edit?.key===marker.key?edit.saved:marker?.saved;
    const headerStyle=getComputedStyle(chrome),viewStyle=getComputedStyle(view);
    const trace=arcChromeEvidence==='immediate-reload'?(()=>{
     const rectTransform=getComputedStyle(el).transform, viewTransform=viewStyle.transform;
     const translationY=fx=>fx==='none'?0:new DOMMatrixReadOnly(fx).m42;
     return {documentAnchor:r.top+scrollY,anchorMinusTransforms:r.top+scrollY-translationY(rectTransform)-translationY(viewTransform),
      fieldTransform:rectTransform,hitTarget:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.id??null,traceDpr:devicePixelRatio};
    })():{};
    return {...now,...trace,barTop:bar.top,barHeight:bar.height,fieldHeight:r.height,clientHeight:document.documentElement.clientHeight,
     viewportTop:v?.offsetTop,viewportPageTop:v?.pageTop,viewportHeight:v?.height,viewportScale:v?.scale,
     transform:[headerStyle.transform,headerStyle.translate,viewStyle.transform,viewStyle.translate],
     scrollY,rootScroll:document.scrollingElement.scrollTop,savedY:saved?.scrollY,
     entry:entry?.key??marker?.key,hash:location.hash,active:view.matches('.page-view.active'),historyLength:history.length};
   }
   last=now;
  }
  throw Error('Unsettled control '+JSON.stringify(last));
 },arcChromeEvidence);
}
// Mobile WebKit can move the visual viewport and sticky chrome together.
function assertArcPhoneReturn(before,after){
 assert(before.entry&&after.entry===before.entry&&before.hash==='#page=search-roadmap'&&after.hash===before.hash&&
  before.active&&after.active&&after.historyLength===before.historyLength+1,'expected the same Search entry, plus only the direct-link visit');
 assert(before.focus&&before.hit&&after.focus&&after.hit&&after.top>=after.bar&&after.bottom<=after.height,'expected the same visible focused search field');
 assert(Number.isFinite(before.savedY)&&before.savedY===before.scrollY&&after.savedY===before.savedY&&
  after.scrollY===before.scrollY&&after.rootScroll===before.rootScroll,'Search did not restore its saved scroll');
 if(after.top===before.top&&after.bottom===before.bottom)return;
 assert(Number.isFinite(before.viewportTop)&&Number.isFinite(after.viewportTop),'missing visual viewport evidence');
 assert.deepEqual([after.barHeight,after.fieldHeight,after.height,after.clientHeight,after.viewportHeight,after.viewportScale,after.viewportPageTop,after.transform],
  [before.barHeight,before.fieldHeight,before.height,before.clientHeight,before.viewportHeight,before.viewportScale,before.viewportPageTop,before.transform],
  'a layout, scroll slot or transform changed');
 const offset=before.viewportTop-after.viewportTop;
 assert(offset!==0&&after.barTop-before.barTop===offset&&after.bar-before.bar===offset&&
  after.top-before.top===offset&&after.bottom-before.bottom===offset,'query moved independently of the browser chrome');
}
async function tap(l){
 await l.waitFor();
 let s=await settled(l);
 // Scroll the document as a reader would. Rows outside the viewport can still have estimated heights.
 for(let i=0;i<10&&(!s.hit||s.top<s.bar||s.bottom>s.height);i++){
  await l.evaluate(el=>{
   const r=el.getBoundingClientRect(),dy=(r.top+r.bottom-innerHeight)/2;
   window.scrollBy({top:Math.max(-innerHeight*.65,Math.min(innerHeight*.65,dy)),behavior:'instant'});
  });
  s=await settled(l);
 }
 assert(s.hit&&s.top>=s.bar&&s.bottom<=s.height,JSON.stringify(s));
 await l.tap();
}
// Compare the same visible keyboard target before and after a separate route reload.
async function archiveReturn(p,target){
 const position=async()=>{
  const s=await settled(target);
  assert(s.focus&&s.hit&&s.top>=s.bar&&s.bottom<=s.height,JSON.stringify(s));
  return [s.top,await p.evaluate(()=>scrollY)];
 };
 const before=await position();
 // Locator auto-scroll can move the document before an already visible Archive tap.
 for(const selector of ['#mobile-pages-toggle','#sidebar [data-page="archive"]']){
  const control=p.locator(selector).first();
  await control.waitFor();
  assert((await settled(control)).hit,selector);
  assert.equal(await p.evaluate(()=>scrollY),before[1]);
  const box=await control.boundingBox();
  await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 }
 await p.locator('#page-archive.active').waitFor();
 assert.equal(await p.evaluate(()=>history.state?.globalSearchVisit),undefined);
 await p.reload({waitUntil:'domcontentloaded'});
 await p.locator('#page-archive.active').waitFor();
 await p.goBack();
 await p.locator('#page-search-roadmap.active').waitFor();
 const after=await position();
 // Scroll offsets and transformed boxes round to the browser’s device-pixel grid.
 assert(after.every((value,index)=>Math.abs(value-before[index])<=1),JSON.stringify({before,after}));
 console.log(engine,'Archive return',await target.getAttribute('aria-label')||await target.innerText(),before);
}
async function measuredTyping(p,q,queries){
 // Count real calls, including any rejected by the browser. Never intercept the result.
 await q.evaluate(el=>{
  const log=window.searchTrace={inputs:[],pushState:0,replaceState:0};
  el.addEventListener('input',e=>{if(e.isTrusted)log.inputs.push(performance.now());});
  for(const method of ['pushState','replaceState']){
   const original=history[method];
   history[method]=function(...args){log[method]++;return Reflect.apply(original,this,args);};
  }
 });
 // Pace the input only. Keep the browser free to deliver its actual history events.
 const start=performance.now();
 let n=0;
 for(const text of queries){
  await p.keyboard.press('ControlOrMeta+a');
  for(const key of text){
   const remaining=start+93*n++-performance.now();
   if(remaining>0)await new Promise(r=>setTimeout(r,remaining));
   await p.keyboard.type(key);
  }
 }
 await p.waitForFunction(text=>history.state?.globalSearchVisit?.saved?.values[0]===text,queries.at(-1));
 const {inputs,pushState,replaceState}=await p.evaluate(()=>window.searchTrace);
 const gaps=inputs.slice(1).map((t,i)=>t-inputs[i]).sort((a,b)=>a-b);
 const median=gaps[Math.floor(gaps.length/2)];
 console.log(engine,{trusted:inputs.length,median,pushState,replaceState});
 assert.equal(inputs.length,n);
 assert(median>75,'input did not exercise the old 75 ms debounce');
 assert.equal(pushState,0);
 assert(replaceState<10,'rapid edits must coalesce well below the WebKit write limit');
}
async function guard(p,mode,search,q,source,row,[cat,name,current,version,past],observeReload){
 const reloadEvidence=observeReload?'immediate-reload':false;
 const next=search.locator('.result-pager').first().locator('button:last-child');
 const opener=row(mode==='budget'?past:current).locator('.toggle-label');
 if(mode==='budget')await q.fill(version+' '+name);
 await tap(q);
 for(let i=0;i<30&&!await opener.evaluate(el=>el===document.activeElement);i++)await p.keyboard.press('Tab');
 assert((await settled(opener)).focus);
 await p.keyboard.press('Enter');
 await search.locator('.entry-row.open').first().waitFor();
 const length=await p.evaluate(()=>history.length);
 if(mode==='opener'||mode==='pager'){
  await p.goBack();
  await row(current).locator('.toggle-label:focus').waitFor();
  if(mode==='opener')return archiveReturn(p,opener);
  await q.fill('');
  await source.selectOption('ALL');
  await next.press('Enter');
  await search.locator('.result-pager:focus[aria-label*="Page 2"]').waitFor();
  await settled(next);
  await p.keyboard.press('Tab');
  await p.keyboard.press('Tab');
  await archiveReturn(p,next);
  assert.match(await search.locator('.result-pager').first().innerText(),/Page 2 of /);
  return;
 }
 await source.selectOption('NUMERIC');
 await tap(q);
 const before=await settled(q,reloadEvidence),old=version+' '+name,now='1.0 '+name;
 if(mode==='budget'){
  await measuredTyping(p,q,[name,old,now,name,old,now]);
  await row(current).waitFor();
  await search.locator('a[href="#item-filter-1-0"]').tap();
  await p.locator('#page-p100.active #item-filter-1-0').waitFor();
  await p.reload({waitUntil:'domcontentloaded'});
  await p.locator('#page-p100.active #item-filter-1-0').waitFor();
  await p.goBack();
 }else{
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type(old);
  // No blur, Tab or settling delay before invoking the browser control.
  if(mode==='backReload'){
   await p.goBack();
   await row(current).locator('.toggle-label:focus').waitFor();
  }
  await p.reload({waitUntil:'domcontentloaded'});
  if(mode==='backReload'){
   await row(current).locator('.toggle-label:focus').waitFor();
   await p.goForward();
  }
 }
 await search.locator('#container-global .entry-row').first().waitFor();
 const end=await settled(q,reloadEvidence);
 if(observeReload)console.log('ARC_RELOAD_GEOMETRY '+JSON.stringify({before,end}));
 assert.equal(await q.inputValue(),mode==='budget'?now:old);
 assert.equal(await source.inputValue(),'NUMERIC');
 assert.equal(await search.locator('#cat-global').inputValue(),cat);
 assert.equal(await row(mode==='budget'?current:past).count(),1);
 assert.equal(await row(mode==='budget'?past:current).count(),0);
 assert.equal(await p.evaluate(()=>history.length),length+(mode==='budget'?1:0));
 assert(end.focus&&end.hit&&end.top>=end.bar&&end.bottom<=end.height,JSON.stringify(end));
 assert(Math.abs(end.top-before.top)<=1,JSON.stringify({before,end}));
 console.log(engine,mode,await q.inputValue(),end.top);
}
async function check(b,width,[cat,name,current,version,past],variant){
 const p=await b.newPage({viewport:{width,height:width===320?640:width===390?844:932},
  isMobile:engine!=='firefox',hasTouch:true,deviceScaleFactor:2,reducedMotion:'no-preference'});
 const errors=[];
 const observeReload=engine==='webkit'&&width===320&&variant==='reload'&&current==='p100-checked-arc';
 if(observeReload){
  p.on('console',m=>{if(m.text().startsWith('ARC_RELOAD_DEPARTURE '))console.log(m.text());});
  await p.addInitScript(()=>{
   // Do not read layout, scroll, or viewport during an input/unload or before the real reload.
   // Use the stable field samples for geometry; read the app's already-built history payload here.
   const sample=s=>s?{y:s.scrollY,query:s.values?.[0],category:s.values?.[1],coverage:s.values?.[2]}:null;
   const relevant=v=>v?.values?.[0]==='0.3.0 Arc';
   const track={input:null,beforeUnload:null,payload:null};
   let unloading=false;
   addEventListener('input',e=>{
    if(e.isTrusted&&e.target.id==='search-global'&&e.target.value==='0.3.0 Arc')
     track.input={value:e.target.value,trusted:e.isTrusted,time:e.timeStamp};
   },{capture:true,passive:true});
   addEventListener('beforeunload',()=>{
    if(!track.input)return;
    unloading=true;
    const marker=history.state?.globalSearchVisit,entry=window.navigation?.currentEntry,edit=entry?.getState()?.searchEdit;
    track.beforeUnload={marker:marker?.key,entry:entry?.key,history:sample(marker?.saved),
     navigation:edit?.key===marker?.key?sample(edit?.saved):null,clock:performance.now()};
   },{capture:true,passive:true});
   const replace=history.replaceState;
   history.replaceState=function(...args){
    const result=Reflect.apply(replace,this,args);
    const s=args[0]?.globalSearchVisit?.saved;
    if(track.input&&relevant(s))track.payload={...sample(s),phase:unloading?'beforeunload':'before-unload',clock:performance.now()};
    return result;
   };
   addEventListener('pagehide',()=>{
    if(track.input)console.debug('ARC_RELOAD_DEPARTURE '+JSON.stringify(track));
   },{once:true,passive:true});
  });
 }
 p.on('pageerror',err=>errors.push(err.message));
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 p.setDefaultTimeout(15000);
 const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global'),category=search.locator('#cat-global'),source=search.locator('#source-global');
 const row=id=>search.locator('#container-global .entry-row[data-eid="'+id+'"]');
 const values=()=>Promise.all([q.inputValue(),category.inputValue(),source.inputValue()]);
 try{
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  await q.fill('1.0 '+name);
  await category.selectOption(cat);
  await source.selectOption('ALL_NUMBERS');
  if(!['editing','backFirst'].includes(variant)){
   await guard(p,variant,search,q,source,row,[cat,name,current,version,past],observeReload);
   assert.deepEqual(errors,[]);
   return;
  }
  const start=await p.evaluate(()=>history.length);
  await tap(row(current).locator('.toggle-label'));
  const drawer=row(current).locator('details[data-gem-version="1.0.0"]');
  await tap(drawer.locator(':scope > summary'));
  await drawer.locator('table').first().waitFor();
  assert.equal(await p.evaluate(()=>history.length),start+1);
  if(variant==='backFirst'){
   await p.goBack();
   await row(current).locator('.toggle-label:focus').waitFor();
  }
  const before=await p.evaluate(()=>history.length);
  // The reader must be able to reach Record scope before selecting it. An
  // expanded inline numeric table can leave the toolbar thousands of pixels
  // above the viewport; selectOption alone does not prove a visible control.
  let scopeStage='before-scope',scopeBefore=null,scopeReady=null;
  const scopeGeometry=()=>p.evaluate(id=>{
   const source=document.getElementById(id),query=document.getElementById('search-global'),root=document.scrollingElement;
   const allowedId=id=>id===null||id===undefined||id===''?null:['source-global','search-global','cat-global','global-reset','global-results-jump','container-global','guide-content','page-search-roadmap','sidebar','mobile-pages-toggle','global-scope-summary','global-scope-hint','global-coverage-details'].includes(id)?id:'other';
   const allowedTag=tag=>tag==null?null:['A','BUTTON','INPUT','SELECT','OPTION','SPAN','DIV','LABEL','SUMMARY','DETAILS','NAV','MAIN','HEADER','ASIDE','BODY','HTML','P','H2','H3'].includes(tag)?tag:'other';
   const allowedScope=value=>value==null?null:['ALL','CHECKED','ALL_NUMBERS','NUMERIC','DRAFT','PENDING'].includes(value)?value:'other';
   const measure=el=>{
    if(!el)return null;
    const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,hit:el.contains(hit),focus:el===document.activeElement,
     hitTag:allowedTag(hit?.tagName),hitId:allowedId(hit?.id)};
   };
   return {searchHash:location.hash==='#page=search-roadmap',length:history.length,scrollY,rootTop:root?.scrollTop,rootHeight:root?.scrollHeight,rootClient:root?.clientHeight,
    viewport:[innerWidth,innerHeight],visual:[visualViewport?.offsetTop,visualViewport?.height,visualViewport?.scale],
    bar:document.querySelector('.mobile-bar')?.getBoundingClientRect().bottom,
    source:measure(source),query:measure(query),scope:allowedScope(source?.value),activeId:allowedId(document.activeElement?.id),activeTag:allowedTag(document.activeElement?.tagName)};
  },'source-global');
  try{
   assert.ok((await values()).every((v,i)=>v===['1.0 '+name,cat,'ALL_NUMBERS'][i]),'Expected unchanged current search query/category/scope');
   assert.ok(new URL(p.url()).hash==='#page=search-roadmap','Expected exact Search route');
   assert.equal(before,start+1);
   assert.equal(await row(current).count(),1);
   if(variant==='editing')assert.equal(await drawer.evaluate(el=>el instanceof HTMLDetailsElement&&el.open),true);
   scopeBefore=await settled(source);
   // One standard arrangement before the selection, never after a failed
   // tap. No focus, forced click, repeated wheel or changed return receipt.
   if(!scopeBefore.hit||scopeBefore.top<scopeBefore.bar||scopeBefore.bottom>scopeBefore.height)
    await source.scrollIntoViewIfNeeded({timeout:15000});
   scopeReady=await settled(source);
   assert(scopeReady.hit&&scopeReady.top>=scopeReady.bar&&scopeReady.bottom<=scopeReady.height,JSON.stringify(scopeReady));
   assert.equal(await p.evaluate(()=>history.length),before);
   assert.ok(new URL(p.url()).hash==='#page=search-roadmap','Expected exact Search route');
   assert.ok((await values()).every((v,i)=>v===['1.0 '+name,cat,'ALL_NUMBERS'][i]),'Expected unchanged current search query/category/scope');
   scopeStage='select-scope';
   await source.selectOption('NUMERIC');
   assert.ok((await values()).every((v,i)=>v===['1.0 '+name,cat,'NUMERIC'][i]),'Expected exact query/category/numeric scope');
   assert.equal(await p.evaluate(()=>history.length),before);
   assert.ok(new URL(p.url()).hash==='#page=search-roadmap','Expected exact Search route');
   scopeStage='query-tap';
   await tap(q);
  }catch(error){
   try{
    let timer;
    try{
     const actual=await Promise.race([scopeGeometry(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('scope geometry deadline')),1000);})]);
     console.error('SEARCH_SCOPE_VISIBLE_FAILURE '+JSON.stringify({engine,width,name,variant,stage:scopeStage,before:scopeBefore,ready:scopeReady,actual}));
    }finally{clearTimeout(timer);}
   }catch{console.error('SEARCH_SCOPE_VISIBLE_DIAGNOSTIC_UNAVAILABLE');}
   throw error;
  }
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type(version+' '+name);
  await row(past).waitFor();
  await p.keyboard.press('Tab'); // Commit the edit before leaving the Search route.
  await p.keyboard.press('Shift+Tab');
  await search.locator('#search-global:focus').waitFor();
  assert.equal(await row(current).count(),0);
  assert.deepEqual(await values(),[version+' '+name,cat,'NUMERIC']);
  const arcChromeEvidence=engine==='webkit'&&width===320&&variant==='editing'&&current==='p100-checked-arc';
  const departure=await settled(q,arcChromeEvidence);
  assert.equal(await p.evaluate(()=>history.length),before);
  await p.goto(base+'#'+current,{waitUntil:'domcontentloaded'});
  const direct=p.locator('#page-p100.active .entry-row.open[data-eid="'+current+'"]');
  await direct.waitFor();
  await p.reload({waitUntil:'domcontentloaded'});
  await direct.waitFor();
  await p.goBack();
  await search.waitFor();
  await search.locator('#container-global .entry-row').first().waitFor();
  const end=await settled(q,arcChromeEvidence),actual=await values();
  console.log(JSON.stringify({engine,width,name,variant,actual,departure,end,errors}));
  assert.deepEqual(actual,[version+' '+name,cat,'NUMERIC']);
  assert.equal(await row(past).count(),1);
  assert.equal(await row(current).count(),0);
  assert.equal(await search.locator('.entry-row.open').count(),0);
  assert(departure.focus&&departure.hit&&departure.top>=departure.bar-1&&departure.bottom<=departure.height+1,JSON.stringify(departure));
  if(arcChromeEvidence)assertArcPhoneReturn(departure,end);
  else assert(Math.abs(end.top-departure.top)<=1,'query moved on Back');
  assert(end.focus&&end.hit&&end.top>=end.bar-1&&end.bottom<=end.height+1,JSON.stringify(end));
  await tap(row(past).locator('.toggle-label'));
  const historyRow=row(past).locator('details[data-gem-version="'+version+'"]');
  await tap(historyRow.locator(':scope > summary'));
  await historyRow.locator('table').first().waitFor();
  await p.goBack();
  const opener=row(past).locator('.toggle-label:focus');
  await opener.waitFor();
  const returned=await settled(opener);
  assert(returned.hit&&returned.top>=returned.bar-1&&returned.bottom<=returned.height+1,JSON.stringify(returned));
  assert.deepEqual(await values(),actual);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
}
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  const failures=[];
  const cases=[
   [320,examples[0],'editing'],[390,examples[1],'backFirst'],[430,examples[1],'editing'],
   [320,examples[0],'reload'],[390,examples[1],'backReload'],
   [390,examples[0],'opener'],[390,examples[0],'pager'],[390,examples[1],'budget']
  ];
  for(const [width,example,mode] of cases){
   try{await check(b,width,example,mode);}
   catch(error){console.error(engine,width,example[1],mode,error);failures.push(width+' '+mode);}
  }
  assert.deepEqual(failures,[],'Search return failed at '+failures.join(', '));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
