'use strict';
const assert=require('node:assert/strict'), pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const o=new URL('/',process.argv[2]).href,c='#page-classes.active',pl=c+' a[href="./passive-map/"]';
// Passive trace only: no extra route requests, layout reads or waits until failure.
function navigationEvidence(p,width,height){
 let stage='initial-load';const trace=[];let failed=false;
 const cleanUrl=raw=>{try{const u=new URL(raw);return u.origin===new URL(o).origin?u.pathname+u.hash:u.origin+u.pathname;}catch{return '(unavailable)';}};
 const mark=(kind,url,detail)=>{if(trace.length===96)trace.shift();trace.push({ms:Date.now(),stage,kind,url:cleanUrl(url),detail:typeof detail==='string'?detail.slice(0,240):detail});};
 const relevant=r=>r.isNavigationRequest()||r.url().startsWith(o)&&!['image','font','media'].includes(r.resourceType());
 const listeners={
  request:r=>{if(relevant(r))mark('request',r.url(),r.resourceType());},
  response:r=>{if(relevant(r.request()))mark('response',r.url(),r.status());},
  requestfinished:r=>{if(relevant(r))mark('finished',r.url());},
  requestfailed:r=>{if(relevant(r))mark('failed',r.url(),r.failure()?.errorText);},
  framenavigated:f=>{if(f===p.mainFrame())mark('main-frame',f.url());},
  pageerror:e=>mark('pageerror',p.url(),e.name),
  crash:()=>mark('crash',p.url()),
  close:()=>mark('close',p.url())
 };
 for(const [event,fn] of Object.entries(listeners))p.on(event,fn);
 return {
  stage(name){stage=name;mark('stage',p.url());},
  async report(){
   if(failed)return;failed=true;
   let timer;
   const layout=await Promise.race([
    p.evaluate(sel=>({ready:document.readyState,hash:location.hash,viewport:[innerWidth,innerHeight],scrollY,
     activeView:document.querySelector('.page-view.active')?.id,openerPresent:!!document.querySelector(sel),
     openerFocused:document.activeElement===document.querySelector(sel),
     focusedId:document.activeElement?.id||'',sourceReceipt:!!history.state?.witchPlannerOrigin,
     arrivalReceipt:!!history.state?.witchPlannerArrival} ),pl).catch(()=>null),
    new Promise(resolve=>{timer=setTimeout(()=>resolve(null),500);})
   ]).finally(()=>clearTimeout(timer));
   console.error('Class bookmark navigation evidence',JSON.stringify({engine,width,height,stage,url:cleanUrl(p.url()),trace,layout}));
  }
 };
}
const launch=()=>pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:engine==='chromium'?['--disable-back-forward-cache','--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});
(async()=>{
for(const [width,height] of [[320,568],[568,320],[1920,900]]){
 // Each viewport owns a real fresh browser process. A closing WebKit context
 // must not share the native loader/allocator lifecycle of the next viewport.
 const b=await launch();let evidence;try{
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(10000);evidence=navigationEvidence(p,width,height);
 await p.route('**/*',r=>r.request().url().startsWith(o)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.goto(o+'#cls-witch');
 const opener=p.locator(pl),filter=p.locator('#starter-filters button').last(),lane=p.locator(c+' [data-starter-lane]').first();
 await filter.press('Enter');
 if(!await lane.evaluate(e=>e.open))await lane.locator('summary').press('Enter');
 await p.locator('#classSearch').fill('Witch');
 const asc=p.locator('#cls-witch .asc-head');
 await asc.first().waitFor();
 for(const [i,a] of (await asc.all()).entries())if((await a.getAttribute('aria-expanded')==='true')!==(i===0))await a.press('Enter');
 await opener.scrollIntoViewIfNeeded();await opener.focus();
 const snap=()=>p.evaluate(sel=>{const e=document.querySelector(sel),r=e.getBoundingClientRect();return {y:scrollY,x:scrollX,hash:location.hash,top:r.top,bottom:r.bottom,limit:innerHeight,focused:e===document.activeElement,search:document.querySelector('#classSearch').value,goal:document.querySelector('#starter-filters button[aria-pressed=true]').dataset.goal,lanes:[...document.querySelectorAll('[data-starter-lane][open]')].map(x=>x.dataset.starterLane),witchAsc:[...document.querySelectorAll('#cls-witch .asc-head')].map(a=>a.getAttribute('aria-expanded'))}},pl);
 const nextStop=()=>p.evaluate(()=>{const e=document.activeElement;return [e.tagName,e.id,e.getAttribute('href'),e.getAttribute('aria-label'),e.textContent.trim().slice(0,60)];});
 await p.keyboard.press('Tab');const expectedNext=await nextStop();
 await p.keyboard.press('Shift+Tab');await opener.scrollIntoViewIfNeeded();await opener.focus();
 const baseline=await snap();evidence.stage('first-keyboard-departure');await p.keyboard.press('Enter');await p.waitForURL(o+'passive-map/');
 for(let i=0;i<2;i++){
  await p.waitForFunction(()=>Boolean(history.state?.witchPlannerArrival));
  evidence.stage('paired-back-'+(i+1));await p.goBack({waitUntil:'commit'});await opener.waitFor();await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),pl);
  const aft=await snap();assert.equal(aft.hash,'#cls-witch');
  for(const k of ['lanes','goal','search','focused','witchAsc']) assert.deepEqual(aft[k],baseline[k],k);
  assert.ok(aft.top>=0&&aft.bottom<=aft.limit,JSON.stringify(aft));
  assert.ok(Math.abs(aft.y-baseline.y)<=1,JSON.stringify({baseline,aft}));
  await p.keyboard.press('Tab');assert.deepEqual(await nextStop(),expectedNext,'next Tab resumes from exact Planner link');
  evidence.stage('paired-forward-'+(i+1));await p.goForward({waitUntil:'commit'});await p.waitForURL(o+'passive-map/');
 }
 evidence.stage('before-reload-back');await p.goBack({waitUntil:'commit'});await opener.waitFor();
 await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),pl);
 assert.equal((await snap()).search,'Witch');
 assert.ok(await p.evaluate(()=>history.state?.witchPlannerOrigin),'real paired source receipt before reload');
 evidence.stage('reload');await p.reload();await opener.waitFor();assert.equal((await snap()).search,'');assert.equal((await snap()).focused,false);
 // Re-arm the same entry for the separate pointer negative.
 evidence.stage('pointer-control-rearm');await p.locator('#classSearch').fill('Witch');
 await opener.scrollIntoViewIfNeeded();await opener.focus();await p.keyboard.press('Enter');await p.waitForURL(o+'passive-map/');
 await p.waitForFunction(()=>Boolean(history.state?.witchPlannerArrival));
 evidence.stage('pointer-control-keyboard-back');await p.goBack({waitUntil:'commit'});await opener.waitFor();evidence.stage('pointer-departure');await opener.click();await p.waitForURL(o+'passive-map/');
 await p.locator('#app:not([hidden])').waitFor();
 assert.equal(await p.evaluate(()=>history.state?.witchPlannerArrival),undefined);
 evidence.stage('pointer-control-back');await p.goBack({waitUntil:'commit'});await opener.waitFor();
 assert.equal((await snap()).search,'');
 // Replacing the Planner with a different document can keep history.length and
 // the slot key. It must not replay focus from an unrelated departure.
 evidence.stage('replacement-rearm');await p.locator('#classSearch').fill('Witch');
 await opener.scrollIntoViewIfNeeded();await opener.focus();await p.keyboard.press('Enter');await p.waitForURL(o+'passive-map/');
 await p.waitForFunction(()=>Boolean(history.state?.witchPlannerArrival));
 const pairedLength=await p.evaluate(()=>history.length);
 // Replace, rather than push, the destination document. Observe the exact
 // committed URL before addressing the new document's Media page. One shared
 // 10s budget retains the existing timeout and distinguishes commit from mount.
 evidence.stage('replacement-media');
 const target=new URL('../#page=media',p.url()).href;
 const trace=[];let stage='commit';
 const mark=(kind,url,detail)=>{if(trace.length<40)trace.push({kind,url,detail});};
 const relevant=r=>r.isNavigationRequest()||/\/views\/media\.[^/]+\.html(?:\?|$)/.test(r.url());
 const request=r=>{if(relevant(r))mark('request',r.url(),r.resourceType());};
 const response=r=>{if(relevant(r.request()))mark('response',r.url(),r.status());};
 const finished=r=>{if(relevant(r))mark('finished',r.url());};
 const failed=r=>{if(relevant(r))mark('failed',r.url(),r.failure()?.errorText);};
 const frame=f=>{if(f===p.mainFrame())mark('main-frame',f.url());};
 const pageError=e=>mark('pageerror',p.url(),e.message);
 const listeners={request,response,requestfinished:finished,requestfailed:failed,framenavigated:frame,pageerror:pageError};
 for(const [event,fn] of Object.entries(listeners))p.on(event,fn);
 const deadline=Date.now()+10000;let deadman;
 try{
  await Promise.race([
   (async()=>{
    await Promise.all([
     p.waitForURL(target,{waitUntil:'commit',timeout:Math.max(1,deadline-Date.now())}),
     p.evaluate(()=>location.replace('../#page=media')),
    ]);
    const remaining=deadline-Date.now();
    assert(remaining>0,'Planner replacement used the entire commit/mount budget');
    stage='mount';
    await p.locator('#page-media.active').waitFor({timeout:remaining});
   })(),
   new Promise((_,reject)=>{deadman=setTimeout(()=>reject(new Error('Planner replacement '+stage+' exceeded shared 10s budget')),Math.max(0,deadline-Date.now()));})
  ]);
 }catch(error){
  // Diagnostics never turn a failed transition into a pass, and do not extend
  // the assertion budget. If the document is stuck navigating, log null layout.
  let timer;
  const layout=await Promise.race([
   p.evaluate(()=>({ready:document.readyState,href:location.href,viewport:[innerWidth,innerHeight],scrollY,
    activeView:document.querySelector('.page-view.active')?.id,
    media:document.querySelector('#page-media')?.getBoundingClientRect().toJSON()})).catch(()=>null),
   new Promise(resolve=>{timer=setTimeout(()=>resolve(null),500);})
  ]).finally(()=>clearTimeout(timer));
  console.error('Planner replacement evidence',JSON.stringify({engine,width,height,stage,target,url:p.url(),trace,layout}));
  throw error;
 }finally{
  clearTimeout(deadman);
  for(const [event,fn] of Object.entries(listeners))p.off(event,fn);
 }
 assert.equal(await p.evaluate(()=>history.length),pairedLength);
 evidence.stage('replacement-back');await p.goBack({waitUntil:'commit'});await opener.waitFor();
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.equal((await snap()).search,'');
 assert.equal((await snap()).focused,false);
 console.log('PASS',width,height,'two exact native returns; state, focus, scroll; pointer, reload and same-length detour unchanged');
 await p.close();
 }catch(error){try{await evidence?.report();}catch{}throw error;}finally{await b.close();}
}
// An older engine should use its native links and Back without a synthetic
// return marker when it cannot identify both history entries.
const b=await launch();let evidence;try{
const fallback=await b.newPage({viewport:{width:320,height:568},reducedMotion:'reduce'});evidence=navigationEvidence(fallback,320,568);
await fallback.addInitScript(()=>Object.defineProperty(window,'navigation',{value:undefined,configurable:true}));
const visits=[];
fallback.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===fallback.mainFrame())visits.push(r.url());});
await fallback.route('**/*',r=>r.request().url().startsWith(o)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
await fallback.goto(o+'#cls-witch');const plain=fallback.locator(pl);await plain.focus();await fallback.keyboard.press('Enter');
await fallback.waitForURL(o+'passive-map/');
await fallback.locator('#app:not([hidden])').waitFor();
assert.equal(await fallback.evaluate(()=>history.state?.witchPlannerArrival),undefined);
assert.ok(visits.includes(o+'passive-map/'));
assert.equal(visits.some(url=>new URL(url).searchParams.has('witchReturn')),false);
evidence.stage('no-navigation-api-back');await fallback.goBack({waitUntil:'commit'});await plain.waitFor();
assert.equal(new URL(fallback.url()).hash,'#cls-witch');
console.log('PASS',engine,'no Navigation API: native exact link and Back without a return receipt');
await fallback.close();
}catch(error){try{await evidence?.report();}catch{}throw error;}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
