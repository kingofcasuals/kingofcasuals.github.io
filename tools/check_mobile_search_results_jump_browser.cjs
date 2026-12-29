'use strict';
const a=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium', base=new URL('/',process.argv[2]).href;
const {[e]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
// 311 CSS px reproduces the hosted 320 px WebKit viewport after its 9 px scrollbar.
for(const [width,height,zoom] of [[311,568,false],[320,568,false],[390,844,false],[640,720,true],[1920,850,false]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<681});
 p.setDefaultTimeout(5500);await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 // Passive, bounded diagnostics for the original Home search journey.
 const viewTrace=[];const note=entry=>{viewTrace.push({t:Date.now(),...entry});if(viewTrace.length>24)viewTrace.shift();};
 const localView=url=>url.startsWith(base+'views/');
 p.on('request',r=>{if(localView(r.url()))note({type:'request',url:r.url()});});
 p.on('response',r=>{if(localView(r.url()))note({type:'response',url:r.url(),status:r.status()});});
 p.on('requestfailed',r=>{if(localView(r.url()))note({type:'requestfailed',url:r.url(),error:r.failure()?.errorText});});
 p.on('pageerror',error=>note({type:'pageerror',message:String(error.message).slice(0,250)}));
 await p.addInitScript(()=>{
  const trace=[];window.__homeSearchEntryTrace=trace;
  const record=event=>{
   const form=event.target.closest?.('#home-build-search');
   if(!form)return;
   const query=form.querySelector('#home-build-query');
   trace.push({type:event.type,t:performance.now(),phase:event.eventPhase,trusted:event.isTrusted,
    prevented:event.defaultPrevented,target:event.target.id||event.target.tagName,key:event.key||null,
    hash:location.hash,query:query?.value,active:document.activeElement?.id||document.activeElement?.tagName});
   if(trace.length>24)trace.shift();
  };
  for(const type of ['keydown','input','click','submit']){
   window.addEventListener(type,record,{capture:true,passive:true});
   window.addEventListener(type,record,{passive:true});
  }
 });
 const j=p.locator('#global-results-jump'),q=p.locator('#search-global'),count=p.locator('#count-global');
 const dest=p.locator('#container-global .entry-row .toggle-label,#container-global .asc-point a').first();
const visible=x=>x.evaluate(x=>{const r=x.getBoundingClientRect();const sticky=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return {y:r.y,bottom:r.bottom,hit:x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),sticky,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth};});
 const ready=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.goto(base);
 // CSS zoom is intentionally independent of the viewport used for the initial mobile runs.
 if(zoom)await p.addStyleTag({content:'html{zoom:2}'});
 const home=p.locator('#home-build-query');await home.fill('Fireball');await home.press('Enter');
 try{
 await p.waitForURL('**/#page=search-roadmap');
 }catch(error){
  try{
   const state=await p.evaluate(()=>({
    hash:location.hash,active:document.activeElement?.id||document.activeElement?.tagName,
    query:document.querySelector('#home-build-query')?.value,
    form:!!document.querySelector('#home-build-search'),
    view:document.querySelector('.page-view.active')?.id,
    loading:document.getElementById('guide-view-message')?.textContent,
    statusHidden:document.getElementById('guide-view-status')?.hidden,
    retryHidden:document.getElementById('guide-view-retry')?.hidden,
    searchMounted:!!document.querySelector('#page-search-roadmap'),
    searchValue:document.querySelector('#search-global')?.value,
    readyState:document.readyState,trace:window.__homeSearchEntryTrace
   }));
   console.error('Home search route timeout',JSON.stringify({engine:e,width,height,zoom,state,viewTrace}));
  }catch(diagnosticError){console.error('Home search diagnostic unavailable',String(diagnosticError));}
  throw error;
 }
 await dest.waitFor();await ready();
 a.equal(await q.inputValue(),'Fireball');a.match(await count.innerText(),/2 matches/);
 if(width<681&&!zoom){
  const g=await visible(j);a.ok(g.hit&&g.bottom<=height&&g.y>=g.sticky,JSON.stringify(g));
  a.equal(await p.evaluate(()=>document.activeElement.id),'search-global');
  const before=await p.evaluate(()=>({hash:location.hash,len:history.length}));
  if(width<=320){
   for(let i=0;i<8&&(await p.evaluate(()=>document.activeElement.id))!=='global-results-jump';i++)await p.keyboard.press('Tab');
   a.equal(await p.evaluate(()=>document.activeElement.id),'global-results-jump');
   await p.keyboard.press('Enter');
  }else await j.tap();
  await ready();a.equal(await dest.evaluate(x=>x===document.activeElement),true);
  const hit=await visible(dest);a.ok(hit.hit&&hit.bottom<=height&&hit.y>=hit.sticky,JSON.stringify(hit));
  a.equal(await dest.getAttribute('aria-expanded'),'false');
  a.deepEqual(await p.evaluate(()=>({hash:location.hash,len:history.length})),before);
  a.equal(await q.inputValue(),'Fireball');
  a.equal(await p.locator('#container-global .entry-row.open').count(),0);
  await q.fill('Splintr of Lorrata');await ready();
  await p.waitForFunction(()=>document.querySelector("#count-global")?.textContent.includes("Close names"));
  a.equal(await p.evaluate(()=>document.activeElement.id),'search-global');
  await j.waitFor();a.equal(await p.locator('#container-global .entry-row.open').count(),0);
 }else if(width===1920){a.equal(await j.isVisible(),false);}
 else{
  const size=await visible(j);a.ok(size.scroll<=size.client+1,JSON.stringify(size));
  a.equal(await j.isVisible(),true);
  for(let i=0;i<8&&(await p.evaluate(()=>document.activeElement.id))!=='global-results-jump';i++)await p.keyboard.press('Tab');
  a.equal(await p.evaluate(()=>document.activeElement.id),'global-results-jump');
  await p.keyboard.press('Enter');await ready();a.equal(await dest.evaluate(x=>x===document.activeElement),true);
  const hit=await visible(dest);a.ok(hit.hit&&hit.bottom<=height&&hit.y>=hit.sticky,JSON.stringify(hit));
  a.equal(await dest.getAttribute('aria-expanded'),'false');
 }
 await q.fill('unfindablezzzyyxx');await p.locator('#container-global .search-miss').waitFor();a.equal(await j.isVisible(),false);
 await q.fill('');await ready();a.equal(await j.isVisible(),false);
 if(width===320&&!zoom){
  let finish;
  const held=new Promise(resolve=>{finish=resolve});
  const start=p.waitForRequest(req=>/item-catalogue[^/]*\.(?:m?js)(?:$|\?)/.test(req.url()));
  await p.route(/item-catalogue[^/]*\.(?:m?js)(?:$|\?)/,async route=>{await held;await route.continue()});
  try{
   await q.fill('Fireball');await j.waitFor();
   await p.getByRole('button',{name:'Item catalogue',exact:true}).click();
   await start;
   await p.locator('#container-global[hidden]').waitFor({state:'attached'});
   await p.setViewportSize({width:760,height});await ready();
   await p.setViewportSize({width,height});await ready();
   a.equal(await j.isVisible(),false,'do not reveal a stale Patch result while Catalogue loads');
  }finally{finish();}
  await p.getByRole('button',{name:'1.0 loot-filter changes',exact:true}).click();
  a.equal(await j.isVisible(),false);
 }else{
  for(const scope of ['Item catalogue','1.0 loot-filter changes']){await p.getByRole('button',{name:scope,exact:true}).click();a.equal(await j.isVisible(),false);}
 }
 await p.close();console.log('PASS',e,width,height,zoom?'200% zoom':'normal','Search explicit jump and negatives');
}
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
