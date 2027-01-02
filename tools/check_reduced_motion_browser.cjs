const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_reduced_motion_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href,gem='p100-sup-12-feeding-frenzy-ii';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [320,390])for(const reducedMotion of ['reduce','no-preference']){
  const ctx=await b.newContext({viewport:{width,height:850},reducedMotion});
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await ctx.addInitScript(()=>{
   const list=[];window.__recordedScroll=list;
   const originalWindowScroll=window.scrollTo,originalElementScroll=Element.prototype.scrollIntoView;
   window.scrollTo=function(...args){list.push({target:'window',behavior:args[0]?.behavior});return originalWindowScroll.apply(this,args);};
   const originalWindowScrollBy=window.scrollBy;
   window.scrollBy=function(...args){
    const record={target:'window-by',behavior:args[0]?.behavior};
    const paths=document.querySelector('#page-classes.active #home-playstyle-paths');
    if(paths&&location.hash==='#home-playstyle-paths'&&document.activeElement===paths){
     const chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
     record.playstyle={top:paths.getBoundingClientRect().top,
      header:Math.max(0,...chrome.map(el=>el.getBoundingClientRect().bottom)),
      requestedTop:args[0]?.top};
    }
    list.push(record);
    return Reflect.apply(originalWindowScrollBy,this,args);
   };
   Element.prototype.scrollIntoView=function(...args){
    const record={target:this.id||this.closest('[data-eid]')?.dataset.eid||'',behavior:args[0]?.behavior};
    list.push(record);
    const isWatchlist=record.target==='build-watchlist';
    if(isWatchlist)record.beforeY=window.scrollY;
    const result=originalElementScroll.apply(this,args);
    if(isWatchlist){
     record.landedY=window.scrollY;
     const summary=this.querySelector('summary'),box=summary.getBoundingClientRect();
     const chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
     const header=Math.max(0,...chrome.map(el=>el.getBoundingClientRect().bottom));
     record.readyToTap=box.top>=header-1&&box.bottom<=innerHeight&&
      summary.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
     requestAnimationFrame(()=>requestAnimationFrame(()=>{record.settledY=window.scrollY;}));
    }
    return result;
   };
  });
  const p=await ctx.newPage();p.setDefaultTimeout(10000);
  const call=async(target,expected)=>{
   await p.waitForFunction(target=>window.__recordedScroll.some(e=>e.target===target),target);
   const last=await p.evaluate(target=>window.__recordedScroll.filter(e=>e.target===target).at(-1),target);
   assert.equal(last.behavior,expected,target+': scroll behavior');
   assert.equal(await p.evaluate(wanted=>getComputedStyle(document.documentElement).scrollBehavior===wanted,reducedMotion==='reduce'?'auto':'smooth'),true);
  };
  const clear=()=>p.evaluate(()=>{window.__recordedScroll.length=0;});
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('#page-overview.active').waitFor();
  await p.getByRole('link',{name:/Pick a playstyle/}).click();
  // The ordinary Home playstyle pointer landing now uses the same measured
  // instant sticky-header correction as its keyboard landing, not a CSS-auto
  // scrollIntoView. Require that precise call and actual complete heading.
  try{
  await p.waitForFunction(()=>{
   const call=window.__recordedScroll.filter(e=>e.target==='window-by'&&e.playstyle).at(-1);
   const paths=document.querySelector('#page-classes.active #home-playstyle-paths'),title=paths?.querySelector('#starter-title');
   if(!call||!title||location.hash!=='#home-playstyle-paths'||document.activeElement!==paths)return false;
   const r=title.getBoundingClientRect(),chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')]
    .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
   const header=Math.max(0,...chrome.map(el=>el.getBoundingClientRect().bottom));
   return r.height>0&&r.width>0&&r.top>=header&&r.bottom<=innerHeight&&
    title.contains(document.elementFromPoint(r.left+Math.min(12,r.width/2),r.top+r.height/2));
  });
  } catch(error){
   let timer;
   try{
    const diagnostic=await Promise.race([
     p.evaluate(()=>{
      const paths=document.querySelector('#page-classes.active #home-playstyle-paths'),title=paths?.querySelector('#starter-title');
      const chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
      const header=Math.max(0,...chrome.map(el=>el.getBoundingClientRect().bottom));
      const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height,bottom:r.bottom};};
      const box=rect(title),hit=title&&box&&box.width>0&&box.height>0?document.elementFromPoint(box.left+Math.min(12,box.width/2),box.top+box.height/2):null;
      const safeEl=el=>el?{tag:el.tagName,id:(el.id||'').slice(0,80)}:null;
      const list=Array.isArray(window.__recordedScroll)?window.__recordedScroll:[];
      const correction=list.filter(e=>e.target==='window-by'&&e.playstyle).at(-1);
      const route=document.getElementById('guide-view-status'),message=document.getElementById('guide-view-message'),retry=document.getElementById('guide-view-retry');
      return {hash:location.hash.slice(0,120),activeViews:[...document.querySelectorAll('.page-view.active')].map(safeEl),activeElement:safeEl(document.activeElement),focusPaths:!!paths&&document.activeElement===paths,paths:rect(paths),title:box,header,hit:safeEl(hit),titleHit:!!title&&!!hit&&title.contains(hit),scrollY,viewport:{width:innerWidth,height:innerHeight},reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,route:{hidden:route?.hidden??null,message:(message?.innerText||'').slice(0,180),retryHidden:retry?.hidden??null},recordedCount:list.length,correction:correction?{behavior:correction.behavior,playstyle:{top:correction.playstyle.top,header:correction.playstyle.header,requestedTop:correction.playstyle.requestedTop}}:null,lastScrolls:list.slice(-12).map(e=>({target:String(e.target||'').slice(0,80),behavior:e.behavior??null}))};
     }).then(state=>({state}),()=>({unavailable:'evaluate-failed'})),
     new Promise(resolve=>{timer=setTimeout(()=>resolve({unavailable:'bounded-timeout'}),1000);})
    ]);
    console.error('REDUCED_MOTION_HOME_PLAYSTYLE_TIMEOUT '+JSON.stringify({width,reducedMotion,...diagnostic}));
   }catch(_){/* Diagnostic must never replace the original failure. */}
   finally{clearTimeout(timer);}
   throw error;
  }
  const correction=await p.evaluate(()=>window.__recordedScroll.filter(e=>e.target==='window-by'&&e.playstyle).at(-1));
  assert.equal(correction.behavior,'instant','Home playstyle measured scroll behavior');
  assert.ok(Object.values(correction.playstyle).every(Number.isFinite));
  assert.equal(correction.playstyle.requestedTop,correction.playstyle.top-correction.playstyle.header-12);
  assert.equal(new URL(p.url()).hash,'#home-playstyle-paths');
  assert.equal(await p.evaluate(wanted=>getComputedStyle(document.documentElement).scrollBehavior===wanted,reducedMotion==='reduce'?'auto':'smooth'),true);
  assert.ok(await p.locator('#home-playstyle-paths').evaluate(el=>el===document.activeElement));
  const minions=p.locator('details[data-starter-lane="minions"]');
  await minions.locator('summary').click();assert.notEqual(await minions.getAttribute('open'),null);
  assert.match(await minions.innerText(),/Witch/);
  await p.goBack();await p.locator('#page-overview.active').waitFor();
  await clear();
  await p.getByRole('link',{name:/1\.0\.0 launch-note amendments/}).click();
  await p.locator('#note-revisions-1\\.0\\.0[open]').waitFor();
  assert.equal(new URL(p.url()).hash,'#updates=1.0.0');
  await call('window','auto');await call('note-revisions-1.0.0','auto');
  assert.ok(await p.locator('#note-revisions-1\\.0\\.0 summary').evaluate(el=>el===document.activeElement));
  await p.goBack();await p.locator('#page-overview.active').waitFor();
  assert.equal(new URL(p.url()).hash,'');
  await clear();
  await p.getByRole('link',{name:/My build watchlist/}).first().click();
  await p.locator('#build-watchlist[open]').waitFor();
  assert.equal(new URL(p.url()).hash,'#watchlist');
  await call('build-watchlist','instant');
  const landing=await p.waitForFunction(()=>{
   const call=window.__recordedScroll.filter(e=>e.target==='build-watchlist').at(-1);
   return Number.isFinite(call?.settledY)?call:false;
  }).then(result=>result.jsonValue());
  // The Watchlist route is deliberately immediate even when the page has
  // CSS smooth scrolling: its first touch target must not move under a tap.
  assert.ok(Math.abs(landing.landedY-landing.beforeY)>8,'fixture must exercise a real scroll: '+JSON.stringify(landing));
  assert.ok(landing.readyToTap,'Watchlist summary is immediately visible and unobstructed: '+JSON.stringify(landing));
  assert.ok(Math.abs(landing.settledY-landing.landedY)<=1,'Watchlist landing does not animate: '+JSON.stringify(landing));
  assert.ok(await p.locator('#build-watchlist > summary').evaluate(el=>el===document.activeElement));
  await clear();
  await p.locator('#container-p100 .result-pager').first().getByRole('button',{name:/Next/}).click();
  assert.match(await p.locator('#count-p100').textContent(),/26–50/);
  // Pagination uses measured window scrolling to keep the rebuilt controls
  // clear of sticky chrome, even before scroll-padding catches a resize.
  await call('window','auto');
  await p.waitForFunction(() => {
   const pager=document.querySelector('#container-p100 .result-pager');
   if (!pager || pager!==document.activeElement) return false;
   const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')]
    .filter(el=>el.offsetHeight && getComputedStyle(el).position==='sticky');
   const headerBottom=Math.max(0,...sticky.map(el=>el.getBoundingClientRect().bottom));
   const r=pager.getBoundingClientRect();
   return r.top>=headerBottom && r.bottom<=window.innerHeight;
  });
  await clear();
  await p.goto(base+'#'+gem,{waitUntil:'domcontentloaded'});
  const toggle=p.locator('[data-eid="'+gem+'"].highlight .toggle-label');
  await toggle.waitFor();
  assert.ok(await toggle.evaluate(el=>el===document.activeElement));
  await call(gem,'instant');
  console.log('PASS '+width+'px '+reducedMotion+': CSS-driven motion, Home picker/focus, amendments + Back, watchlist, result pager, instant exact gem focus.');
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
