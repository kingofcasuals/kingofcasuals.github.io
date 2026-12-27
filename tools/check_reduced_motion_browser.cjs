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
  await call('home-playstyle-paths','auto');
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
