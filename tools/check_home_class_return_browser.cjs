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
