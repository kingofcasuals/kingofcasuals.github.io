const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const witch='#starter-grid [href="#cls-witch"]', destination='#cls-witch.highlight .class-name';
const mercenary='#starter-grid [href="#cls-mercenary"]', mercenaryDestination='#cls-mercenary.highlight .class-name';
const witchHistories=['Infernalist','Blood Mage','Lich'], mercenaryHistories=['Witchhunter','Gemling Legionnaire','Tactician'];
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height] of [[320,568],[390,600]]){
  const c=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url()===base+'__qa_origin__'?r.fulfill({contentType:'text/html',body:'<h1>Previous page</h1>'}):r.request().url().startsWith(base)?r.continue():r.abort());
   await c.addInitScript(()=>{const scroll=Element.prototype.scrollIntoView;window.guideScrollChecks=[];Element.prototype.scrollIntoView=function(opts){window.guideScrollChecks.push([this.id||this.className,opts?.behavior]);return scroll.call(this,opts);};});
   // Passive, failure-only observer witness for this exact native journey.
   if(engine==='webkit')await c.addInitScript(()=>{
    'use strict';
    if(window!==window.top||typeof window.ResizeObserver!=='function')return;
    const trail=[];let serial=0,inside=null,reported=0,rafSerial=0;
    const hashes=new Set(['','#home-playstyle-paths','#cls-witch','#cls-mercenary']);
    const views=new Set(['page-overview','page-classes','page-tips','page-p100','page-media','page-archive','page-search-roadmap','page-analytics']);
    const finite=n=>Number.isFinite(n)?n:null;
    const route=(includeView=false)=>{
     const kind=location.pathname==='/passive-map/'?'planner':location.pathname==='/'?'guide':location.pathname==='/__qa_origin__'?'origin':'other';
     const active=includeView?document.querySelector('.page-view.active')?.id:null;
     return {doc:kind,hash:hashes.has(location.hash)?location.hash:'other',view:views.has(active)?active:null};
    };
    const targetKind=node=>{
     if(!node)return 'other';
     if(node.classList?.contains('mobile-bar'))return 'mobile-bar';
     if(node.classList?.contains('nav-group'))return 'sidebar-nav-group';
     if(node.classList?.contains('top-chrome'))return 'top-chrome';
     if(node.id==='twitch-watch-panel')return 'twitch-dock';
     if(node.tagName==='CANVAS')return 'canvas';
     if(node.classList?.contains('page-view'))return 'view';
     if(node.id==='advanced-gear-setups')return 'gear-setups';
     if(node===document.body)return 'body';
     return 'other';
    };
    const note=(kind,extra={})=>{
     try{trail.push({kind,t:finite(performance.now()),...route(),...extra});if(trail.length>64)trail.shift();}catch{}
    };
    const wrapMethod=(owner,name,handler)=>{
     let at=owner,d;while(at&&!d){d=Object.getOwnPropertyDescriptor(at,name);if(!d)at=Object.getPrototypeOf(at);}
     if(typeof d?.value!=='function'){note('hook-unavailable',{hook:name});return;}
     const original=d.value;
     Object.defineProperty(at,name,{...d,value:function(...args){return handler(original,this,args);}});
    };
    const Native=window.ResizeObserver;
    try{
     window.ResizeObserver=new Proxy(Native,{construct(Target,args,NewTarget){
      if(typeof args[0]!=='function')return Reflect.construct(Target,args,NewTarget);
      const [callback,...rest]=args,id=++serial;
      const wrapped=function(...delivery){
       const prior=inside;inside=id;
       try{
        try{note('deliver',{id,targets:Array.from(delivery[0]||[]).slice(0,8).map(entry=>({
         target:targetKind(entry.target),w:finite(entry.contentRect?.width),h:finite(entry.contentRect?.height),
         inline:finite(entry.borderBoxSize?.[0]?.inlineSize),block:finite(entry.borderBoxSize?.[0]?.blockSize)
        }))});}catch{}
        return Reflect.apply(callback,this,delivery);
       }finally{inside=prior;}
      };
      const observer=Reflect.construct(Target,[wrapped,...rest],NewTarget);
      // Restrict method instrumentation to this constructed observer rather
      // than modifying ResizeObserver.prototype for the document.
      for(const name of ['observe','unobserve','disconnect'])try{
       const original=observer[name];
       if(typeof original!=='function'){note('hook-unavailable',{hook:name});continue;}
       Object.defineProperty(observer,name,{configurable:true,writable:true,value:function(...args){
        const result=Reflect.apply(original,this,args);
        try{if(this===observer)note(name,{id,target:name==='disconnect'?null:targetKind(args[0])});}catch{}
        return result;
       }});
      }catch{note('hook-unavailable',{hook:name});}
      note('construct',{id});return observer;
     }});
     wrapMethod(window,'requestAnimationFrame',(original,receiver,args)=>{
      const id=inside;
      if(id===null||typeof args[0]!=='function')return Reflect.apply(original,receiver,args);
      const [callback,...rest]=args,token=++rafSerial;
      const wrapped=function(...frame){note('observer-raf-run',{id,token,stamp:finite(frame[0])});return Reflect.apply(callback,this,frame);};
      const result=Reflect.apply(original,receiver,[wrapped,...rest]);note('observer-raf-queued',{id,token});return result;
     });
     const properties=new Set(['--mobile-bar-height','--entry-rail-header-height','--twitch-dock-height']);
     wrapMethod(CSSStyleDeclaration.prototype,'setProperty',(original,receiver,args)=>{
      const result=Reflect.apply(original,receiver,args);
      try{if(properties.has(args[0]))note('style-set',{id:inside,property:args[0],
       requested:typeof args[1]==='string'&&/^[0-9]+(?:\.[0-9]+)?px$/.test(args[1])?args[1]:null});}catch{}
      return result;
     });
    }catch{note('instrumentation-incomplete');}
    for(const type of ['pageshow','pagehide','popstate','hashchange','pointerdown','click','keydown'])
     window.addEventListener(type,event=>{
      if(!event.isTrusted)return;
      if(type==='keydown'&&!['Enter',' ','Tab','Escape'].includes(event.key))return;
      note(type,{key:type==='keydown'?event.key:null});
     },{capture:true,passive:true});
    // ErrorEvent may be a native skipped-delivery report, not a thrown JS
    // callback. Preserve normal propagation and the original pageerror gate.
    window.addEventListener('error',event=>{
     if(event.message!=='ResizeObserver loop completed with undelivered notifications.'||reported>=2)return;
     reported++;
     note('resize-observer-loop');
     try{console.error('HOME_CLASS_RO_DIAG '+JSON.stringify({documentTimeOrigin:finite(performance.timeOrigin),...route(true),trail:trail.slice()}));}catch{}
    });
   });
   const p=await c.newPage();p.setDefaultTimeout(7000);
   const active=async(selector,page=p)=>{
    try{await page.waitForFunction(s=>document.activeElement.matches(s),selector);}
    catch(error){
     const diagnostic=await Promise.race([page.evaluate(s=>{
      const target=document.querySelector(s),r=target?.getBoundingClientRect(),active=document.activeElement;
      return {hash:location.hash,page:typeof currentPage==='string'?currentPage:null,focus:active?.outerHTML?.slice(0,400),
       target:target&&{id:target.id,top:r.top,bottom:r.bottom,visible:!!target.getClientRects().length},
       filters:[...document.querySelectorAll('#starter-filters [aria-pressed=true]')].map(x=>x.textContent.trim()),
       origin:history.state?.homeStarterClassOrigin,destination:history.state?.homeStarterClassDestination,
       documentId:typeof homeStarterClassDocumentId==='string'?homeStarterClassDocumentId:null,timeOrigin:performance.timeOrigin};
     },selector).catch(e=>({inspectionError:String(e)})),new Promise(resolve=>setTimeout(()=>resolve({inspectionError:'diagnostic timed out'}),500))]);
     console.error('HOME_STARTER_CLASS_FOCUS_DIAG',JSON.stringify({engine,width,height,selector,diagnostic}));
     throw error;
    }
   };
   const clearOfSticky=(sel,page=p)=>page.locator(sel).evaluate(n=>{const r=n.getBoundingClientRect(),bar=document.querySelector('.mobile-bar');return r.top>=Math.floor(bar?.offsetHeight?bar.getBoundingClientRect().bottom:0)&&r.bottom<=innerHeight;});
   const profile=async(page,id,names,opened=[])=>{
    const card=page.locator('#page-classes.active #'+id);
    assert.equal(await card.locator('.class-guide').count(),1,id+' has its practical guide');
    assert.ok(await card.locator('.class-guide').isVisible(),id+' practical guide is displayed');
    assert.deepEqual(await card.locator('.class-guide > div > strong').allTextContents(),
     ['Playstyle:','Which Ascendancy?','First night:','What to watch for:'],id+' existing guide');
    const state=await card.evaluate(el=>{
     const guide=el.querySelector(':scope > .class-guide'),core=el.querySelector(':scope > details[data-class-core-kit]');
     const boxes=[...el.querySelectorAll(':scope > .asc-box')],children=[...el.children];
     return {guideFirst:!!guide&&boxes.every(box=>children.indexOf(guide)<children.indexOf(box)),
      coreLast:!!core&&boxes.every(box=>children.indexOf(core)>children.indexOf(box)),coreOpen:core?.open,
      coreLabel:core?.querySelector('summary')?.textContent,
      histories:boxes.map(box=>{const head=box.querySelector('.asc-head'),panel=box.querySelector('.asc-body');
       return [head.getAttribute('aria-label'),box.classList.contains('open'),head.getAttribute('aria-expanded'),
        head.getAttribute('aria-controls')===panel.id,getComputedStyle(panel).display];
      })};
    });
    assert.deepEqual(state,{guideFirst:true,coreLast:true,coreOpen:false,coreLabel:'Mechanics & patch changes',
     histories:names.map(name=>['History for '+name,opened.includes(name),String(opened.includes(name)),
      true,opened.includes(name)?'block':'none'])},id+' practical first, exact history and optional mechanics state');
   };
   const routeErrors=[];p.on('pageerror',error=>routeErrors.push(error.message));
   let roReported=0;
   if(engine==='webkit')p.on('console',message=>{
    if(roReported>=4||message.type()!=='error')return;
    const line=message.text(),prefix='HOME_CLASS_RO_DIAG ';
    if(!line.startsWith(prefix)||line.length>24000)return;
    try{
     const raw=JSON.parse(line.slice(prefix.length));
     const docs=new Set(['guide','planner','origin','other']),hashes=new Set(['','#home-playstyle-paths','#cls-witch','#cls-mercenary','other']);
     const views=new Set(['page-overview','page-classes','page-tips','page-p100','page-media','page-archive','page-search-roadmap','page-analytics']);
     const kinds=new Set(['construct','observe','unobserve','disconnect','deliver','observer-raf-run','observer-raf-queued','style-set','hook-unavailable','instrumentation-incomplete','pageshow','pagehide','popstate','hashchange','pointerdown','click','keydown','resize-observer-loop']);
     const targets=new Set(['mobile-bar','sidebar-nav-group','top-chrome','twitch-dock','canvas','view','gear-setups','body','other']);
     const props=new Set(['--mobile-bar-height','--entry-rail-header-height','--twitch-dock-height']);
     const hooks=new Set(['observe','unobserve','disconnect','requestAnimationFrame','setProperty']);
     const choose=(set,x)=>set.has(x)?x:null,num=x=>Number.isFinite(x)?x:null;
     const route=x=>({doc:choose(docs,x?.doc),hash:choose(hashes,x?.hash),view:choose(views,x?.view)});
     if(!Array.isArray(raw.trail)||raw.trail.length>64)return;
     const trail=raw.trail.map(x=>({
      kind:choose(kinds,x?.kind),t:num(x?.t),...route(x),id:num(x?.id),token:num(x?.token),
      stamp:num(x?.stamp),target:choose(targets,x?.target),property:choose(props,x?.property),
      requested:typeof x?.requested==='string'&&/^[0-9]+(?:\.[0-9]+)?px$/.test(x.requested)?x.requested:null,
      key:choose(new Set(['Enter',' ','Tab','Escape']),x?.key),hook:choose(hooks,x?.hook),
      targets:Array.isArray(x?.targets)?x.targets.slice(0,8).map(t=>({target:choose(targets,t?.target),w:num(t?.w),h:num(t?.h),inline:num(t?.inline),block:num(t?.block)})):null
     }));
     roReported++;
     console.error('HOME_CLASS_RO_DIAG_FIXTURE '+JSON.stringify({engine,width,height,documentTimeOrigin:num(raw.documentTimeOrigin),...route(raw),trail}));
    }catch{}
   });
   await p.goto(base+'__qa_origin__');await p.goto(base);
   const playstyle=p.locator('#page-overview.active [href="#home-playstyle-paths"]');
   // An ordinary Home anchor has a truthy rollout fallback selector but
   // does not match it. Never treat the resulting false sentinel as an Element.
   const ordinary=await playstyle.evaluate(el=>{
    const selector=rolloutSelector('overview',el.hash,el.id);
    return {fallback:typeof selector==='string'&&!!selector,matches:el.matches(selector),
     oldCandidate:selector&&el.matches(selector)&&el,result:rolloutOpenerLink({target:el})};
   });
   assert.deepEqual(ordinary,{fallback:true,matches:false,oldCandidate:false,result:null});
   await playstyle.press('Enter');await active('#home-playstyle-paths');
   assert.equal(await p.evaluate(()=>!!history.state?.rolloutOrigin||!!history.state?.rolloutArrival),false);
   assert.deepEqual(routeErrors,[],'ordinary trusted keyboard route does not throw');
   const before=await p.evaluate(()=>history.length);
   const filter=p.getByRole('button',{name:'Let minions help',exact:true});
   await filter.press('Space');
   assert.equal(await filter.getAttribute('aria-pressed'),'true');
   const wasPrevented=await p.locator(witch).evaluate(a=>{
    let prevented;
    document.addEventListener('click',e=>{prevented=e.defaultPrevented;e.preventDefault();},{once:true});
    a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true,button:0}));
    return prevented;
   });
   assert.equal(wasPrevented,false,'modified activation keeps native anchor behavior');
   assert.equal(p.url(),base+'#home-playstyle-paths');
   await p.locator(witch).press('Enter');await active(destination);
   assert.equal(p.url(),base+'#cls-witch');
   assert.equal(await p.evaluate(()=>history.length),before+1);
   await p.waitForFunction(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;},destination);
   assert.equal(await clearOfSticky(destination),true);
   assert.equal(await p.locator('#cls-witch').getByRole('heading',{name:'Witch',exact:true,level:3}).count(),1);
   await profile(p,'cls-witch',witchHistories);
   await p.goBack();await active(witch);
   assert.equal(await filter.getAttribute('aria-pressed'),'true');
   assert.equal(p.url(),base+'#home-playstyle-paths');
   assert.equal(await clearOfSticky(witch),true);
   await p.goForward();await active(destination);
   assert.equal(await p.evaluate(()=>history.length),before+1);
   await profile(p,'cls-witch',witchHistories);
   assert.deepEqual(await p.evaluate(()=>[
    matchMedia('(prefers-reduced-motion: reduce)').matches,getComputedStyle(document.documentElement).scrollBehavior,
    window.guideScrollChecks.filter(([id])=>id==='class-name').map(([,behavior])=>behavior)
   ]),[true,'auto',['auto','auto']]);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const cold=await c.newPage();await cold.goto(base+'#cls-witch');
   await cold.locator(destination).waitFor();
   assert.equal(await cold.locator(destination).evaluate(n=>n===document.activeElement),false);
   assert.ok(await cold.locator('#cls-witch .asc-box.open').count()>0);
   await profile(cold,'cls-witch',witchHistories,witchHistories);
   // Manual history remains opt-in and independent after a native Forward.
   const infernalist=p.locator('#cls-witch').getByRole('button',{name:'History for Infernalist',exact:true});
   await infernalist.press('Enter');
   await profile(p,'cls-witch',witchHistories,['Infernalist']);
   await infernalist.press('Space');
   await profile(p,'cls-witch',witchHistories);
   const core=p.locator('#cls-witch details[data-class-core-kit]');
   await core.locator('summary').press('Enter');
   assert.equal(await core.evaluate(el=>el.open),true);
   assert.match(await core.locator('p').innerText(),/^In 1\.0\.0, Witch also gains Soul Extraction/);
   assert.equal(await p.locator('#cls-witch .asc-box.open').count(),0);
   await core.locator('summary').press('Enter');
   await profile(p,'cls-witch',witchHistories);
   await p.goBack();await active(witch);
   const tree='#page-classes a[href="./passive-map/"]';
   const lane=p.locator('#starter-minion-routes');
   await lane.locator('summary').press('Space');
   const openTree=p.locator(tree);
   await openTree.scrollIntoViewIfNeeded();
   if(width===320)await openTree.tap();else await openTree.press('Enter');
   for(let visit=0;visit<2;visit++){
    await p.locator('#planner-class').waitFor();
    assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);
    await p.goBack();await openTree.waitFor();
    assert.equal(p.url(),base+'#home-playstyle-paths');
    assert.equal(await filter.getAttribute('aria-pressed'),'true','keep the playstyle when returning from the planner');
    assert.equal(await lane.evaluate(el=>el.open),true);
    assert.ok(await clearOfSticky(tree));
    if(width===390)await active(tree);
    if(!visit)await p.goForward();
   }
   const fresh=await c.newPage();await fresh.goto(p.url());
   await fresh.locator(tree).waitFor();
   assert.equal(await fresh.locator('#starter-filters [aria-pressed=true]').innerText(),'Start here');
   assert.equal(await fresh.locator('#starter-minion-routes').evaluate(el=>el.open),false);
   assert.equal(await fresh.locator(tree).evaluate(el=>el===document.activeElement),false);
   if(width===390){
    // Force the known same-document clock precision hazard separately from the
    // ordinary natural keyboard/Back/Forward/cold/modified/touch paths above.
    const drift=await c.newPage();drift.setDefaultTimeout(7000);
    try{
     await drift.addInitScript(()=>{
      const descriptor=Object.getOwnPropertyDescriptor(Performance.prototype,'timeOrigin');
      if(typeof descriptor?.get!=='function')throw Error('Cannot observe native timeOrigin');
      const nativeTimeOrigin=descriptor.get.bind(performance);
      window.__homeStarterClockOverride=null;
      Object.defineProperty(performance,'timeOrigin',{configurable:true,get:()=>window.__homeStarterClockOverride??nativeTimeOrigin()});
     });
     await drift.goto(base);
     await drift.locator('#page-overview.active [href="#home-playstyle-paths"]').press('Enter');
     await active('#home-playstyle-paths',drift);
     const driftFilter=drift.getByRole('button',{name:'Let minions help',exact:true});
     await driftFilter.press('Space');assert.equal(await driftFilter.getAttribute('aria-pressed'),'true');
     const initial=await drift.evaluate(()=>{
      window.__homeStarterClockOverride=performance.timeOrigin;
      return {clock:performance.timeOrigin,depth:history.length};
     });
     await drift.locator(witch).press('Enter');await active(destination,drift);
     assert.equal(new URL(drift.url()).hash,'#cls-witch');
     assert.equal(await drift.evaluate(()=>history.length),initial.depth+1);
     await profile(drift,'cls-witch',witchHistories);
     const owner=await drift.evaluate(()=>history.state?.homeStarterClassDestination?.documentId);
     assert.equal(typeof owner,'string');assert.ok(owner.length>0);
     await drift.evaluate(()=>{window.__homeStarterClockOverride+=1;});
     assert.equal(await drift.evaluate(()=>performance.timeOrigin),initial.clock+1);
     await drift.goBack();await active(witch,drift);
     assert.equal(new URL(drift.url()).hash,'#home-playstyle-paths');
     assert.equal(await driftFilter.getAttribute('aria-pressed'),'true');
     assert.equal(await drift.evaluate(()=>history.state?.homeStarterClassOrigin?.documentId),owner);
     assert.equal(await clearOfSticky(witch,drift),true);
     await drift.goForward();await active(destination,drift);
     assert.equal(new URL(drift.url()).hash,'#cls-witch');
     assert.equal(await drift.evaluate(()=>history.length),initial.depth+1);
     assert.equal(await drift.evaluate(()=>history.state?.homeStarterClassDestination?.documentId),owner);
     assert.equal(await drift.evaluate(()=>performance.timeOrigin),initial.clock+1);
     assert.equal(await clearOfSticky(destination,drift),true);
     await profile(drift,'cls-witch',witchHistories);
     // Reload retains the URL, not the previous document's focus receipt.
     await drift.reload();await drift.locator(destination).waitFor();
     assert.equal(await drift.locator(destination).evaluate(n=>n===document.activeElement),false);
     assert.notEqual(await drift.evaluate(()=>homeStarterClassDocumentId),owner);
     assert.ok(await drift.locator('#cls-witch .asc-box.open').count()>0);
     await profile(drift,'cls-witch',witchHistories,witchHistories);
     console.log('PASS',engine,width,'Home starter receipt survives forced +1ms same-document precision shift; reload cannot reuse old owner');
    }finally{await drift.close();}
   }
   // Same browser/page, second class through the real playstyle pointer/touch route.
   // This visit can truncate old forward entries, so do not infer new history depth.
   const ranged=p.getByRole('button',{name:'Fight from range',exact:true});
   await ranged.press('Space');
   assert.equal(await ranged.getAttribute('aria-pressed'),'true');
   await p.locator(mercenary).scrollIntoViewIfNeeded();
   if(width===320)await p.locator(mercenary).tap();else await p.locator(mercenary).click();
   await active(mercenaryDestination);
   assert.equal(p.url(),base+'#cls-mercenary');
   assert.equal(await clearOfSticky(mercenaryDestination),true);
   await profile(p,'cls-mercenary',mercenaryHistories);
   await p.goBack();await active(mercenary);
   assert.equal(p.url(),base+'#home-playstyle-paths');
   assert.equal(await ranged.getAttribute('aria-pressed'),'true');
   assert.equal(await clearOfSticky(mercenary),true);
   await p.goForward();await active(mercenaryDestination);
   assert.equal(p.url(),base+'#cls-mercenary');
   await profile(p,'cls-mercenary',mercenaryHistories);
   await p.goBack();await active(mercenary);
   assert.equal(p.url(),base+'#home-playstyle-paths');
   assert.equal(await ranged.getAttribute('aria-pressed'),'true');
   assert.equal(await clearOfSticky(mercenary),true);
   assert.deepEqual(routeErrors,[],'ordinary Home keyboard and pointer routes do not throw');
   console.log('PASS '+engine+' '+width+'×'+height+': Home card keyboard, history/focus/filtered Home return, cold fragment, modified link and reduced motion; Witch and Mercenary practical-first Explore, optional separate histories');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
