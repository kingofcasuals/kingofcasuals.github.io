'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const query='1.0.0 Feeding Frenzy II';
// Failure-only, passive gesture witness. No synthetic action, focus or scroll.
async function armSuggestionTap(p,fieldId){
 await p.evaluate(fieldId=>{
  const field=document.getElementById(fieldId),list=document.getElementById(fieldId+'-suggestions');
  const events=[],controllers=[];
  const state=()=>({t:performance.now(),q:field.value,expanded:field.getAttribute('aria-expanded'),hidden:list.hidden,
   active:document.activeElement?.id||document.activeElement?.tagName,hash:location.hash,y:scrollY,
   vv:visualViewport?{x:visualViewport.offsetLeft,y:visualViewport.offsetTop,w:visualViewport.width,h:visualViewport.height}:null});
  const record=(event,phase)=>{
   const target=event.target,option=target?.closest?.('[role="option"]');
   const point=event.changedTouches?.[0]||event;
   events.push({...state(),event:event.type,phase,target:target?.id||target?.tagName,option:option?.id,
    trusted:event.isTrusted,defaultPrevented:event.defaultPrevented,cancelable:event.cancelable,
    pointerType:event.pointerType,pointerId:event.pointerId,isPrimary:event.isPrimary,button:event.button,
    detail:event.detail,x:point.clientX,yClient:point.clientY});
   if(events.length>120)events.shift();
  };
  const controller=new AbortController();controllers.push(controller);
  const opt={passive:true,signal:controller.signal};
  for(const type of ['touchstart','touchend','touchcancel','pointerdown','pointerup','pointercancel','mousedown','mouseup','click','focus','blur','focusin','focusout','scroll','input']){
   window.addEventListener(type,event=>record(event,'capture'),{...opt,capture:true});
   document.addEventListener(type,event=>record(event,'bubble'),opt);
  }
  for(const type of ['scroll','resize'])visualViewport?.addEventListener(type,event=>record(event,'viewport'),opt);
  const snapshot=()=>{
   const rect=node=>node?.getBoundingClientRect().toJSON()??null;
   const options=[...list.children].map(node=>{
    const r=node.getBoundingClientRect();
    return {id:node.id,text:node.textContent,rect:r.toJSON(),connected:node.isConnected,
     hit:node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
   });
   return {...state(),field:rect(field),list:rect(list),options};
  };
  window.suggestionTapWitness={initial:state(),events,snapshot,stop:()=>controllers.forEach(c=>c.abort())};
 },fieldId);
}
async function reportSuggestionTap(p,engine,width,priorTarget){
 try{
  const diagnostic=await p.evaluate(async()=>{
   const w=window.suggestionTapWitness,immediate=w.snapshot(),frames=[];
   await Promise.race([new Promise(resolve=>{
    let left=3;const next=()=>requestAnimationFrame(()=>{frames.push(w.snapshot());if(--left)next();else resolve();});next();
   }),new Promise(resolve=>setTimeout(resolve,250))]);
   return {initial:w.initial,immediate,frames,events:w.events};
  });
  console.error('FAILED native suggestion tap',JSON.stringify({engine,width,priorTarget,diagnostic}));
 }catch(error){console.error('Suggestion tap diagnostic unavailable:',String(error));}
}
async function stopSuggestionTap(p){
 try{await p.evaluate(()=>{window.suggestionTapWitness?.stop();delete window.suggestionTapWitness;});}catch{}
}
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,844],[568,320],[667,375],[1920,1080]]){
  const touch=width<1000;
  const ctx=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const suggestionRequests=[];
  p.on('request',r=>{if(r.url().startsWith(base)&&/data\/search-suggestions\.[a-f0-9]{64}\.json$/.test(r.url()))suggestionRequests.push(r.url());});
  await p.goto(base);
  const overview=p.locator('#page-overview.active'),input=overview.locator('#home-build-query');
  const submit=overview.locator('#home-build-search button[type=submit]');
  await input.waitFor();
  a.equal(await input.getAttribute('role'),'combobox');
  a.equal(await input.getAttribute('aria-expanded'),'false');
  a.equal(suggestionRequests.length,0,'no cold Home name suggestion fetch');
  const size=await input.evaluate(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height}));
  const btnHeight=await submit.evaluate(x=>x.getBoundingClientRect().height);
  if(touch){
   a.ok(size.font>=16&&size.height>=44&&btnHeight>=44,JSON.stringify({engine,width,size,btnHeight}));
   await input.tap();
   a.ok(await input.evaluate(x=>x===document.activeElement));
  }else a.ok(size.font<16,'desktop retains compact input type size');
  if([320,390,1920].includes(width)){
   if(width===320){
    let releaseFetch,releaseView;
    const allowFetch=new Promise(resolve=>releaseFetch=resolve),allowView=new Promise(resolve=>releaseView=resolve);
    const suggestionAsset=/\/data\/search-suggestions\.[a-f0-9]{64}\.json$/;
    const searchView=/\/views\/search-roadmap\.[a-f0-9]{64}\.html$/;
    const holdFetch=async route=>{await allowFetch;await route.continue();};
    const holdView=async route=>{await allowView;await route.continue();};
    await p.route(suggestionAsset,holdFetch);await p.route(searchView,holdView);
    try{
     const pendingFetch=p.waitForRequest(r=>suggestionAsset.test(r.url()));
     await input.pressSequentially('Arcane');
     await pendingFetch;
     a.equal(await input.getAttribute('aria-expanded'),'false');
     const pendingView=p.waitForRequest(r=>searchView.test(r.url()));
     await input.press('Enter');
     await pendingView;
     const response=p.waitForResponse(r=>suggestionAsset.test(r.url()));
     releaseFetch();await (await response).finished();
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     a.equal(await input.getAttribute('aria-expanded'),'false','native submit cancels late suggestions even while destination is pending');
     releaseView();
     await p.waitForURL(base+'#page=search-roadmap');
     const submitted=p.locator('#page-search-roadmap.active #search-global');
     await submitted.waitFor();a.equal(await submitted.inputValue(),'Arcane');
     await p.goBack();await input.waitFor();
     await p.waitForFunction(()=>document.activeElement?.id==='home-build-query');
     a.equal(await input.inputValue(),'Arcane');
     a.equal(await input.getAttribute('aria-expanded'),'false');
     await input.fill('');
    }finally{
     releaseFetch();releaseView();
     await p.unroute(suggestionAsset,holdFetch);await p.unroute(searchView,holdView);
    }
   }
   const homeOrigin=await p.evaluate(()=>[location.hash,history.length]);
   const list=p.getByRole('listbox',{name:'Indexed search suggestions',exact:true});
   if(width===1920){
    await input.dispatchEvent('compositionstart');
    await input.pressSequentially('Sanguar');
    a.equal(await input.getAttribute('aria-expanded'),'false','composition guard');
    a.equal(suggestionRequests.length,0,'composition does not start name lookup');
    await input.dispatchEvent('compositionend',{data:'Sanguar'});
    await input.fill('');
   }
   await input.pressSequentially('Sanguar Res');
   const gem=list.getByRole('option',{name:/Sanguar Resin/});await gem.waitFor();
   a.ok(await list.getByRole('option').count()<=6);
   a.equal(await input.getAttribute('aria-expanded'),'true');
   a.equal(await input.getAttribute('aria-controls'),await list.getAttribute('id'));
   a.ok(await input.evaluate(x=>x===document.activeElement));
   a.equal(suggestionRequests.length,1);
   const target=await gem.evaluate(el=>{const r=el.getBoundingClientRect(),v=visualViewport;return {h:r.height,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),bound:r.left>=(v?.offsetLeft||0)&&r.right<=(v?.offsetLeft||0)+(v?.width||innerWidth)+.5&&r.top>=(v?.offsetTop||0)&&r.bottom<=(v?.offsetTop||0)+(v?.height||innerHeight)+.5};});
   a.ok(target.h>=44&&target.hit&&target.bound,JSON.stringify(target));
   a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),homeOrigin);
   if(touch)await armSuggestionTap(p,'home-build-query');
   try{
    if(touch)await gem.tap();else{
     await input.press('ArrowDown');a.equal(await input.getAttribute('aria-activedescendant'),await gem.getAttribute('id'));
     a.equal(await gem.getAttribute('aria-selected'),'true');
     await input.press('Enter');
    }
    a.equal(await input.inputValue(),'Sanguar Resin');
    a.equal(await input.getAttribute('aria-expanded'),'false');a.equal(await list.count(),0);
    a.ok(await input.evaluate(x=>x===document.activeElement));
    a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),homeOrigin);
   }catch(error){
    if(touch)await reportSuggestionTap(p,engine,width,target);
    throw error;
   }finally{if(touch)await stopSuggestionTap(p);}
   // Explicit native submit uses the old Home route, never synthetic history.
   if(touch)await submit.tap();else await input.press('Enter');
   await p.waitForURL(base+'#items');
   const global=p.locator('#page-search-roadmap.active #search-global');
   await global.waitFor();a.equal(await global.inputValue(),'Sanguar Resin');
   const itemPanel=p.locator('#page-search-roadmap.active [data-item-results]');
   await itemPanel.locator('button[data-item-id="currency:sanguar-resin:regular"]').waitFor();
   a.equal(await itemPanel.getByRole('combobox',{name:'Version'}).inputValue(),'current');
   await p.goBack();await input.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='home-build-query');
   a.equal(await input.inputValue(),'Sanguar Resin');
   a.equal(await input.getAttribute('aria-expanded'),'false');
   // Complete typed names still submit to ordinary patch Search (no stale selection).
   await input.fill('Arc');
   if(touch)await submit.tap();else await input.press('Enter');
   await p.waitForURL(base+'#page=search-roadmap');
   await global.waitFor();a.equal(await global.inputValue(),'Arc');
   const searchOrigin=await p.evaluate(()=>[location.hash,history.length]);
   await global.scrollIntoViewIfNeeded();await global.fill('');await global.pressSequentially("Blacksmith's w");
   const globalList=p.getByRole('listbox',{name:'Indexed search suggestions',exact:true});
   const blacksmith=globalList.getByRole('option',{name:/Blacksmith's Whetstone/});await blacksmith.waitFor();
   await global.press('ArrowDown');a.equal(await global.getAttribute('aria-activedescendant'),await blacksmith.getAttribute('id'));
   await global.press('Escape');a.equal(await globalList.count(),0);a.equal(await global.inputValue(),"Blacksmith's w");
   await global.press('Backspace');await global.press('w');
   await blacksmith.waitFor();
   if(touch)await blacksmith.tap();else{await global.press('ArrowDown');await global.press('Enter');}
   await p.waitForURL(base+'#items');a.equal(await global.inputValue(),"Blacksmith's Whetstone");
   await itemPanel.locator('button[data-item-id="currency:blacksmith-s-whetstone:regular"]').waitFor();
   a.equal(await globalList.count(),0);
   a.equal(await itemPanel.getByRole('combobox',{name:'Version'}).inputValue(),'current');
   const itemOrigin=await p.evaluate(()=>[location.hash,history.length]);
   a.equal(itemOrigin[1],searchOrigin[1]+1);
   // Selecting a real older name from an explicit Older items scope keeps that
   // scope and the same catalogue history entry.
   const version=itemPanel.getByRole('combobox',{name:'Version'});
   await version.selectOption('historic');
   await global.scrollIntoViewIfNeeded();await global.fill('');await global.pressSequentially('Forbidden Gaz');
   const older=globalList.getByRole('option',{name:/Forbidden Gaze/});await older.waitFor();
   a.match(await older.innerText(),/Older item/);
   await global.press('ArrowDown');await global.press('Enter');
   a.equal(await global.inputValue(),'Forbidden Gaze');
   await itemPanel.locator('button[data-item-id="unique:forbidden-gaze:regular"]').waitFor();
   a.equal(await version.inputValue(),'historic');
   a.equal(await p.evaluate(()=>history.length),itemOrigin[1]);
   await p.goBack();await p.waitForURL(base+'#page=search-roadmap');
   await p.waitForFunction(()=>document.activeElement?.id==='search-global');
   a.equal(await global.inputValue(),"Blacksmith's w");
   a.equal(await global.getAttribute('aria-label'),'Search patch changes');
   a.equal(await globalList.count(),0);
   a.equal(suggestionRequests.length,1,'Home and Global share one small name index');
   await p.goBack();await input.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='home-build-query');
   a.equal(await input.inputValue(),'Arc');
   a.equal(await input.getAttribute('aria-expanded'),'false');
   if(width===1920){
    // A real earlier-hotfix Home deep link mounts the same form, but does
    // not own the paired canonical Home item-selection route.
    const canonical=new URL(p.url()).hash,nested='#home-hotfix-7';
    a.ok(['','#page=overview'].includes(canonical));
    await p.goto(base+nested);
    await p.waitForFunction(()=>location.hash==='#home-hotfix-7'&&document.activeElement?.id==='home-hotfix-7');
    const nestedOrigin=await p.evaluate(()=>[location.hash,history.length]);
    await input.scrollIntoViewIfNeeded();await input.fill('');
    await input.pressSequentially('Sanguar Res');
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    a.equal(await input.inputValue(),'Sanguar Res');
    a.equal(await input.getAttribute('aria-expanded'),'false');
    a.equal(await list.count(),0,'nested Home does not advertise an unowned catalogue suggestion');
    a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),nestedOrigin);
    await input.press('Enter');
    await p.waitForURL(base+'#page=search-roadmap');
    await global.waitFor();a.equal(await global.inputValue(),'Sanguar Res');
    a.equal(await global.getAttribute('aria-label'),'Search patch changes');
    await p.goBack();await p.waitForURL(base+nested);
    await p.goBack();await p.waitForURL(base+canonical);await input.waitFor();
    a.equal(await input.getAttribute('aria-expanded'),'false');
    a.equal(suggestionRequests.length,1,'nested route does not request another name index');
   }
  }
  await input.fill(query);
  if(touch)await submit.tap();else await input.press('Enter');
  await p.waitForURL(base+'#page=search-roadmap');
  const search=p.locator('#page-search-roadmap.active #search-global');
  await search.waitFor();
  a.equal(await search.inputValue(),query);
  await p.locator('#container-global [data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
  await p.goBack();await input.waitFor();
  await p.waitForFunction(()=>document.activeElement?.id==='home-build-query');
  a.equal(await input.inputValue(),query);
  await p.evaluate(()=>document.documentElement.style.zoom='2');
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await overview.getByRole('heading',{name:'What should I play?'}).waitFor();
  await overview.getByRole('heading',{name:'What changed at launch?'}).waitFor();
  console.log('PASS',engine,width,'Home search controls, exact submit/Back and 200% page reflow');
  await ctx.close();
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
