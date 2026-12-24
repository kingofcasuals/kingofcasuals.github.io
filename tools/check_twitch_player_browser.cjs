const assert=require('node:assert/strict');
const {URL}=require('node:url');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const origin='https://kingofcasuals.github.io';
const exact='p100-sup-12-feeding-frenzy-ii', railId='p100-uni-2-windripper';
if(!process.argv[2])throw Error('Usage: node tools/check_twitch_player_browser.cjs PREVIEW_URL');
const preview=new URL('/',process.argv[2]).href;
const visible=(page,selector)=>page.locator(selector).waitFor({state:'visible'});
async function hasSpace(page){
 await page.locator('#twitch-watch-panel').evaluate(panel=>{if(getComputedStyle(panel.closest('#twitch-watch')).position!=='fixed')panel.scrollIntoView({block:'center',behavior:'instant'});});
 const m=await page.evaluate(()=>{
  const rect=id=>document.getElementById(id).getBoundingClientRect();
  const frame=document.querySelector('#twitch-watch-video iframe').getBoundingClientRect();
  const page=document.querySelector('main.content').getBoundingClientRect();
  const panel=rect('twitch-watch-panel');
  const pager=document.querySelector('.pager-bar').getBoundingClientRect();
  const footer=document.querySelector('footer').getBoundingClientRect();
  const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const videoExposed=[[frame.left+3,frame.top+3],[frame.right-3,frame.bottom-3],[(frame.left+frame.right)/2,(frame.top+frame.bottom)/2]]
   .every(([x,y])=>document.elementFromPoint(x,y)?.tagName==='IFRAME');
  return {width:frame.width,height:frame.height,mainRight:page.right,panelLeft:panel.left,
   onscreen:panel.right<=innerWidth&&panel.bottom<=innerHeight&&panel.top>=0,
   docked:getComputedStyle(document.getElementById('twitch-watch')).position==='fixed',
   safeFooter:!overlap(panel,pager)&&!overlap(panel,footer),
   videoExposed,pageWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth};
 });
 assert.deepEqual([m.width,m.height],[400,300]);
 assert.ok((!m.docked||m.mainRight<=m.panelLeft)&&m.onscreen&&m.safeFooter&&m.videoExposed,JSON.stringify(m));
 assert.ok(m.pageWidth<=m.viewportWidth,m);
}
async function setup(browser,width,height){
 const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
 const external=[],errors=[],p=await ctx.newPage(); p.setDefaultTimeout(12000);
 p.on('pageerror',err=>errors.push(err.message));
 await p.addInitScript(()=>{
  if(window!==window.top||typeof ResizeObserver!=='function')return;
  const trace=window.__twitchResizeTrace=[],warnings=window.__twitchResizeWarnings=[];
  const writes=window.__twitchResizeWrites=[];let deliveryDepth=0;
  const targets=window.__twitchResizeTargets=new Set();
  const record=(entries)=>{
   for(const x of entries)targets.add(x.target.id||String(x.target.className));
   trace.push({at:performance.now(),hash:location.hash,entries:entries.map(x=>({
    target:x.target.id||String(x.target.className),width:x.contentRect.width,height:x.contentRect.height
   })),dock:document.body?.style.getPropertyValue('--twitch-dock-height'),header:document.documentElement.style.getPropertyValue('--entry-rail-header-height')});
   if(trace.length>64)trace.shift();
  };
  const NativeObserver=ResizeObserver;
  window.ResizeObserver=class extends NativeObserver{
   constructor(callback){super((entries,observer)=>{
    record(entries);deliveryDepth++;
    try{callback(entries,observer);}finally{deliveryDepth--;}
   });}
  };
  const nativeSet=CSSStyleDeclaration.prototype.setProperty;
  CSSStyleDeclaration.prototype.setProperty=function(name,value,...rest){
   if(deliveryDepth&&['--twitch-dock-height','--entry-rail-header-height'].includes(name))
    writes.push({name,value,hash:location.hash,at:performance.now()});
   return Reflect.apply(nativeSet,this,[name,value,...rest]);
  };
  window.addEventListener('error',event=>{
   if(!String(event.message).includes('ResizeObserver loop'))return;
   warnings.push({message:event.message,hash:location.hash,at:performance.now(),trace:trace.slice()});
   if(warnings.length>8)warnings.shift();
  });
 });
 await ctx.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin){
   const response=await ctx.request.get(new URL(url.pathname+url.search,preview).href);
   await route.fulfill({response}); return;
  }
  if(url.hostname.includes('twitch')){
   external.push(url.href);
   if(url.hostname==='player.twitch.tv'){
    await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><p>Simulated Twitch offline screen</p>'}); return;
   }
  }
  await route.abort();
 });
 await p.goto(origin,{waitUntil:'domcontentloaded'});
 await visible(p,'#page-overview.active');
 return {p,ctx,external,errors};
}
async function noPageErrors(p,errors,width,height,phase){
 const writes=await p.evaluate(()=>window.__twitchResizeWrites||[]);
 if(errors.length||writes.length){
  const diagnostic=await p.evaluate(()=>({hash:location.hash,active:document.activeElement?.id||document.activeElement?.tagName,
   viewport:[innerWidth,innerHeight],dock:document.body.style.getPropertyValue('--twitch-dock-height'),
   header:document.documentElement.style.getPropertyValue('--entry-rail-header-height'),
   warnings:window.__twitchResizeWarnings||[],trace:window.__twitchResizeTrace||[]}));
  console.error('Twitch player page error diagnostic',JSON.stringify({engine,width,height,phase,errors,writes,...diagnostic}));
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(writes,[],'dock/header layout writes must not occur during native ResizeObserver delivery');
 if(width===900||width===1080){
  const targets=await p.evaluate(()=>Array.from(window.__twitchResizeTargets||[]));
  assert.ok(!targets.includes('twitch-watch-panel'),'inline player must not deliver fixed-dock resize observations: '+JSON.stringify(targets));
 }
 if(width===1920&&phase==='watchlist native Back and fixed rail'){
  const targets=await p.evaluate(()=>Array.from(window.__twitchResizeTargets||[]));
  assert.ok(targets.includes('twitch-watch-panel')&&targets.some(t=>t.split(' ').includes('top-chrome')),JSON.stringify(targets));
 }
}
async function guideNav(p,id){
 const desktop=p.locator('.sidebar .nav-link[data-page="'+id+'"]');
 const tab=p.locator('.page-tabs-bar .page-tab[data-page="'+id+'"]');
 if(await desktop.isVisible())await desktop.click();
 else if(await tab.isVisible())await tab.click();
 else {
  await p.locator('#mobile-pages-toggle').click();
  await desktop.click();
 }
 await visible(p,'#page-'+id+'.active');
}
(async()=>{
 const browser=await browserType.launch({executablePath});
 try{
  for(const [width,height] of [[1920,1080],[1080,800]]){
   const {p,ctx,external,errors}=await setup(browser,width,height);
   const frame=p.locator('#twitch-watch-video iframe'),close=p.locator('#twitch-watch-close');
   await frame.waitFor();
   await p.frameLocator('#twitch-watch-video iframe').getByText('Simulated Twitch offline screen',{exact:true}).waitFor();
   assert.equal(external.length,1);
   assert.equal(new URL(external[0]).searchParams.get('channel'),'emp1241');
   assert.equal(await p.locator('#twitch-watch-launch').getAttribute('aria-expanded'),'true');
   assert.deepEqual(await p.evaluate(()=>[document.activeElement===document.body,scrollY,location.hash]),[true,0,'']);
   if(width===1920)await hasSpace(p);
   else assert.equal(await p.locator('#twitch-watch').evaluate(e=>getComputedStyle(e).position),'static');
   await frame.evaluate(el=>window.coldTwitch=el);
   await guideNav(p,'classes');
   assert.equal(await frame.evaluate(el=>window.coldTwitch===el),true);
   await close.focus();await close.press('Escape');
   assert.equal(await frame.count(),0);
   await p.setViewportSize({width:390,height:844});
   await p.locator('#twitch-watch-fallback').waitFor();
   await p.setViewportSize({width,height});
   await p.locator('#twitch-watch-launch').waitFor();
   assert.equal(await frame.count(),0);
   assert.equal(external.length,1);
   await noPageErrors(p,errors,width,height,'default-open and narrow reset');
   await ctx.close();
  }
  for(const [width,height] of [[1920,1080],[1440,720]]){
   const {p,ctx,errors}=await setup(browser,width,height);
   // WebKit's scrollbar can reduce the available CSS width below 1440px.
   const scrollbar=await p.evaluate(()=>innerWidth-document.documentElement.clientWidth);
   if(width===1440&&scrollbar)await p.setViewportSize({width:width+scrollbar,height});
   await visible(p,'#twitch-watch-video iframe');
   await guideNav(p,'classes');
   assert.equal(await p.locator('#twitch-watch').evaluate(x=>getComputedStyle(x).position),'fixed');
   const before=await p.evaluate(()=>scrollY);
   await p.locator('#twitch-watch-close').click();
   const restored=await p.evaluate(()=>document.activeElement.matches('.sidebar .nav-link.active[data-page="classes"]'));
   await p.keyboard.press('Tab');
   const after=await p.evaluate(()=>{
    const el=document.activeElement,r=el.getBoundingClientRect();
    return {y:scrollY,visible:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))&&el!==document.body};
   });
   assert.deepEqual({restored,...after},{restored:true,y:before,visible:true},'Closing the dock and tabbing must not jump to the footer at '+width);
   await p.locator('#twitch-watch-launch').click();
   await p.evaluate(()=>scrollTo(0,0));
   await p.locator('.sidebar .nav-link.active').evaluate((x,w)=>{if(w===1920)x.style.display='none';else x.remove();},width);
   await p.locator('#twitch-watch-close').press('Escape');
   assert.equal(await p.evaluate(()=>document.activeElement.matches('.page-tab.active[data-page="classes"]')&&scrollY===0),true);
   await noPageErrors(p,errors,width,height,'close dock and focus fallback');
   await ctx.close();
  }
  for(const width of [1920,1080,900]){
   const {p,ctx,external,errors}=await setup(browser,width,1080);
   const launch=p.locator('#twitch-watch-launch'), frame=p.locator('#twitch-watch-video iframe'),close=p.locator('#twitch-watch-close');
   await frame.waitFor();
   await p.frameLocator('#twitch-watch-video iframe').locator('p').waitFor();
   assert.equal(external.length,1);
   await close.click();
   assert.equal(await frame.count(),0);
   external.length=0;
   assert.equal(await p.locator('#twitch-watch-fallback').isVisible(),false);
   await visible(p,'#twitch-watch-launch');
   await p.evaluate(()=>{location.hash='watchlist'});
   const watch=p.locator('#build-watchlist');
   await watch.locator('#watchlist-input').fill('Graveturn Bell');
   await watch.getByRole('button',{name:'Add to watchlist'}).click();
   await visible(p,'#watchlist-topics button');
   const retained=await p.evaluate(()=>localStorage.getItem('emp1241-poe2-watchlist-v1'));
   assert.match(retained,/Graveturn Bell/);
   // A content scrollbar must not disqualify the same viewport.
   await launch.waitFor();
   await launch.focus();
   await launch.press('Enter');
   await frame.waitFor();
   await p.frameLocator('#twitch-watch-video iframe').locator('p').waitFor();
   assert.equal(await close.evaluate(x=>x===document.activeElement),true);
   assert.equal(await launch.getAttribute('aria-expanded'),'true');
   assert.equal(await frame.getAttribute('title'),'EMP1241 Twitch stream');
   assert.equal(await frame.getAttribute('allow'),'autoplay; fullscreen');
   assert.equal(await frame.getAttribute('referrerpolicy'),'origin');
   assert.equal(external.length,1);
   const u=new URL(external[0]);
   assert.equal(u.host,'player.twitch.tv');
   assert.deepEqual(Object.fromEntries(u.searchParams),{channel:'emp1241',parent:'kingofcasuals.github.io',autoplay:'true',muted:'true'});
   await hasSpace(p);
   await frame.evaluate(x=>window.testTwitchFrame=x);
   await guideNav(p,'p100');
   await p.evaluate(id=>{location.hash=id},exact);
   await visible(p,'[data-eid="'+exact+'"].open .entry-detail');
   await hasSpace(p);
   await guideNav(p,'classes');
   assert.equal(await frame.evaluate(x=>window.testTwitchFrame===x),true);
   await p.goBack();
   await visible(p,'[data-eid="'+exact+'"].open .entry-detail');
   await hasSpace(p);
   await p.goForward();
   await visible(p,'#page-classes.active');
   assert.equal(await frame.evaluate(x=>window.testTwitchFrame===x),true);
   await p.goBack();
   await visible(p,'[data-eid="'+exact+'"].open .entry-detail');
   await p.evaluate(id=>{location.hash=id},railId);
   const item=p.locator('[data-eid="'+railId+'"].open > .entry-detail');
   await item.waitFor();
   if(width===1920){
    assert.equal(await item.evaluate(x=>getComputedStyle(x).position),'fixed');
    await p.waitForFunction(id=>document.querySelector('[data-eid="'+id+'"] > .entry-detail').getBoundingClientRect().bottom<=document.getElementById('twitch-watch-panel').getBoundingClientRect().top-8,railId);
   }
   await hasSpace(p);
   await close.focus();
   await close.press('Escape');
   assert.equal(await frame.count(),0);
   const expected=await launch.evaluate(x=>{
    const r=x.getBoundingClientRect();
    return r.top>=innerHeight||r.bottom<=0?'.sidebar .nav-link.active[data-page="p100"]':'#twitch-watch-launch';
   });
   assert.equal(await p.locator(expected).evaluate(x=>x===document.activeElement),true);
   assert.equal(await launch.getAttribute('aria-expanded'),'false');
   assert.equal(new URL(p.url()).hash,'#'+railId);
   assert.equal(await p.evaluate(()=>localStorage.getItem('emp1241-poe2-watchlist-v1')),retained);
   if(width===1920)assert.equal(await item.evaluate(x=>getComputedStyle(x).position),'fixed');
   await noPageErrors(p,errors,width,1080,'watchlist native Back and fixed rail');
   assert.equal(external.length,1);
   await launch.click();
   await p.frameLocator('#twitch-watch-video iframe').locator('p').waitFor();
   await close.click();
   assert.equal(await frame.count(),0);
   assert.equal(await launch.evaluate(x=>x===document.activeElement),true);
   await launch.click();
   await frame.waitFor();
   await p.setViewportSize({width:390,height:844});
   await p.locator('#twitch-watch-fallback').waitFor();
   assert.equal(await frame.count(),0);
   assert.equal(await p.locator('#twitch-watch-fallback').evaluate(x=>x===document.activeElement),true);
   await p.setViewportSize({width,height:1080});
   await launch.waitFor();
   assert.equal(await launch.evaluate(x=>x===document.activeElement),true);
   assert.equal(await frame.count(),0);
   await noPageErrors(p,errors,width,1080,'manual close and responsive fallback');
   await ctx.close();
  }
  for(const [width,height] of [[390,844],[899,844],[1024,439]]){
   const {p,ctx,external,errors}=await setup(browser,width,height);
   const link=p.locator('#twitch-watch-fallback');
   await link.waitFor();
   assert.equal(await link.getAttribute('href'),'https://www.twitch.tv/emp1241');
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.equal(await p.locator('#twitch-watch-video iframe').count(),0);
   assert.equal(await p.locator('#twitch-watch-launch').isVisible(),false);
   assert.equal(external.length,0);
   await noPageErrors(p,errors,width,height,'narrow direct link');
   await ctx.close();
  }
 }finally{await browser.close();}
 console.log('PASS: default-open without focus or scroll; 400×300 exposed player dock at 1920/1080, exact gem and Back/Forward identity, keyboard and click unload, no dock-close Tab jump, inline rail reset, narrow direct link. Twitch is stubbed.');
})().catch(err=>{console.error(err);process.exitCode=1});
