'use strict';
const assert=require('node:assert/strict'), pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const o=new URL('/',process.argv[2]).href,c='#page-classes.active',pl=c+' a[href="./passive-map/"]';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:engine==='chromium'?['--disable-back-forward-cache','--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});try{
for(const [width,height] of [[320,568],[568,320],[1920,900]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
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
 const baseline=await snap();await p.keyboard.press('Enter');await p.waitForURL(o+'passive-map/');
 for(let i=0;i<2;i++){
  await p.waitForFunction(()=>Boolean(history.state?.witchPlannerArrival));
  await p.goBack({waitUntil:'commit'});await opener.waitFor();await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),pl);
  const aft=await snap();assert.equal(aft.hash,'#cls-witch');
  for(const k of ['lanes','goal','search','focused','witchAsc']) assert.deepEqual(aft[k],baseline[k],k);
  assert.ok(aft.top>=0&&aft.bottom<=aft.limit,JSON.stringify(aft));
  assert.ok(Math.abs(aft.y-baseline.y)<=1,JSON.stringify({baseline,aft}));
  await p.keyboard.press('Tab');assert.deepEqual(await nextStop(),expectedNext,'next Tab resumes from exact Planner link');
  await p.goForward({waitUntil:'commit'});await p.waitForURL(o+'passive-map/');
 }
 await p.goBack({waitUntil:'commit'});await opener.waitFor();
 await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),pl);
 assert.equal((await snap()).search,'Witch');
 assert.ok(await p.evaluate(()=>history.state?.witchPlannerOrigin),'real paired source receipt before reload');
 await p.reload();await opener.waitFor();assert.equal((await snap()).search,'');assert.equal((await snap()).focused,false);
 // Re-arm the same entry for the separate pointer negative.
 await p.locator('#classSearch').fill('Witch');
 await opener.scrollIntoViewIfNeeded();await opener.focus();await p.keyboard.press('Enter');await p.waitForURL(o+'passive-map/');
 await p.waitForFunction(()=>Boolean(history.state?.witchPlannerArrival));
 await p.goBack({waitUntil:'commit'});await opener.waitFor();await opener.click();await p.waitForURL(o+'passive-map/');
 await p.locator('#app:not([hidden])').waitFor();
 assert.equal(await p.evaluate(()=>history.state?.witchPlannerArrival),undefined);
 await p.goBack({waitUntil:'commit'});await opener.waitFor();
 assert.equal((await snap()).search,'');
 // Replacing the Planner with a different document can keep history.length and
 // the slot key. It must not replay focus from an unrelated departure.
 await p.locator('#classSearch').fill('Witch');
 await opener.scrollIntoViewIfNeeded();await opener.focus();await p.keyboard.press('Enter');await p.waitForURL(o+'passive-map/');
 await p.waitForFunction(()=>Boolean(history.state?.witchPlannerArrival));
 const pairedLength=await p.evaluate(()=>history.length);
 await p.evaluate(()=>location.replace('../#page=media'));
 await p.locator('#page-media.active').waitFor();
 assert.equal(await p.evaluate(()=>history.length),pairedLength);
 await p.goBack({waitUntil:'commit'});await opener.waitFor();
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.equal((await snap()).search,'');
 assert.equal((await snap()).focused,false);
 console.log('PASS',width,height,'two exact native returns; state, focus, scroll; pointer, reload and same-length detour unchanged');
 await p.close();
}
// An older engine should use its native links and Back without a synthetic
// return marker when it cannot identify both history entries.
const fallback=await b.newPage({viewport:{width:320,height:568},reducedMotion:'reduce'});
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
await fallback.goBack({waitUntil:'commit'});await plain.waitFor();
assert.equal(new URL(fallback.url()).hash,'#cls-witch');
console.log('PASS',engine,'no Navigation API: native exact link and Back without a return receipt');
await fallback.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
