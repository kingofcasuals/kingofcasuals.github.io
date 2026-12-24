'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const selector='#page-overview .home-entry-actions a[href="./passive-map/"]';
const key='koc-witch-planner-v2', arrival='koc-home-planner-arrival-v1';
const args=engine==='chromium'?['--disable-back-forward-cache','--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[];
const prefs=engine==='firefox'?{'font.minimum-size.x-western':25,'browser.sessionhistory.max_total_viewers':0}:undefined;
(async()=>{const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args,firefoxUserPrefs:prefs});try{
const context=await browser.newContext({viewport:{width:568,height:320},hasTouch:true,isMobile:engine!=='firefox',reducedMotion:'reduce'});
const p=await context.newPage();p.setDefaultTimeout(9000);
if(engine==='webkit')await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%'));
await context.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
await p.goto(base+'passive-map/');
await p.locator('#planner-class').selectOption('2');await p.locator('#planner-ascendancy').selectOption('Ranger1');
await p.locator('#planner-apply').press('Enter');
await p.locator('#query').fill('56651');await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');await p.locator('#planner-allocate').press('Enter');
const draft=()=>p.evaluate(()=>localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
const saved=await draft();assert.ok(saved);
await p.goto(base);const link=p.locator(selector);await link.waitFor();
const snap=()=>link.evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const r=e.getBoundingClientRect();return {active:e===document.activeElement,y:scrollY,top:r.top,bottom:r.bottom,hit:[...e.getClientRects()].every(z=>e.contains(document.elementFromPoint(z.x+z.width/2,z.y+z.height/2))),type:performance.getEntriesByType('navigation')[0]?.type};});
for(let i=0;i<40&&!await link.evaluate(e=>e===document.activeElement);i++)await p.keyboard.press('Tab');
const origin=await snap();assert.ok(origin.hit&&origin.active&&origin.y>0,JSON.stringify(origin));
await p.keyboard.press('Enter');await p.waitForURL(base+'passive-map/');await p.locator('#planner-summary').waitFor();
const paired=await p.evaluate(k=>{const r=JSON.parse(sessionStorage.getItem(k)||'null');return !!r&&r.to===navigation.currentEntry.key;},arrival);assert.ok(paired);
for(let i=0;i<2;i++){
 await p.goBack({waitUntil:'commit'});await link.waitFor();await p.waitForFunction(s=>document.activeElement?.matches(s),selector);
 // Inspect the settled result after WebKit's visual viewport has caught up.
 await p.evaluate(()=>new Promise(r=>setTimeout(r,510)));
 const state=await snap();assert.ok(state.active&&state.hit&&Math.abs(state.y-origin.y)<=1&&Math.abs(state.top-origin.top)<=1,JSON.stringify({origin,state}));
 assert.equal(await draft(),saved);
 if(i===0){await p.goForward({waitUntil:'commit'});await p.waitForURL(base+'passive-map/');await p.locator('#planner-summary').waitFor();}
}
// On a third keyboard return, trusted input cancels delayed correction.
// Change scroll in the fixture to make any late replay observable on all engines.
await p.goForward({waitUntil:'commit'});await p.waitForURL(base+'passive-map/');await p.locator('#planner-summary').waitFor();
await p.goBack({waitUntil:'commit'});await link.waitFor();
await p.waitForFunction(s=>document.activeElement?.matches(s),selector);
await p.keyboard.press('ArrowDown');
await p.evaluate(y=>window.scrollTo({top:y+210,behavior:'instant'}),origin.y);
await p.waitForFunction(y=>scrollY>y+40,origin.y);
await p.evaluate(()=>new Promise(r=>setTimeout(r,510)));
assert.ok((await snap()).y>origin.y+40,'Do not reset reading position after trusted navigation input');
assert.equal(await draft(),saved);
await link.tap();await p.waitForURL(base+'passive-map/');await p.locator('#planner-summary').waitFor();
assert.equal(await p.evaluate(k=>{const r=JSON.parse(sessionStorage.getItem(k)||'null');return r?.to===navigation.currentEntry.key;},arrival),false);
await p.goBack({waitUntil:'commit'});await link.waitFor();assert.equal((await snap()).active,false);assert.equal(await draft(),saved);
if(engine==='chromium'){
 const clean=await browser.newContext();const source=await clean.newPage();await source.goto(base);
 const [child]=await Promise.all([clean.waitForEvent('page'),source.locator(selector).click({modifiers:['Control']})]);
 await child.waitForURL(base+'passive-map/');await child.locator('#app:not([hidden])').waitFor();
 assert.equal(source.url(),base);assert.equal(await source.evaluate(()=>navigation.currentEntry.getState()?.homePlannerOrigin),undefined);
 assert.equal(await child.evaluate(k=>sessionStorage.getItem(k),arrival),null);await clean.close();
}
console.log('PASS',engine,'568×320 exact keyboard Back twice, canonical Forward, saved plan and pointer controls'+(engine==='chromium'?', plus real child-tab control':''));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
