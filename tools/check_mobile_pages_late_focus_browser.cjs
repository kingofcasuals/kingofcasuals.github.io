const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine)||!process.argv[2])throw Error('Pass a preview URL and supported browser');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
(async()=>{const b=await browser.launch({executablePath});try{
 const ctx=await b.newContext({viewport:{width:320,height:600},hasTouch:true,reducedMotion:'no-preference'});
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 await p.goto(base);await p.locator('#page-overview.active #home-build-query').waitFor();
 const menu=p.locator('#mobile-pages-toggle'),out=p.locator('#home-build-query');
 const active=selector=>p.waitForFunction(s=>document.activeElement.matches(s),selector);
 const hold=async()=>{
  const sheet=await p.addStyleTag({content:'#sidebar { visibility:hidden!important }'});
  await p.waitForFunction(()=>getComputedStyle(document.querySelector('#sidebar [data-page="overview"]')).visibility==='hidden');
  return sheet;
 };
 const release=async sheet=>sheet.evaluate(n=>n.remove());
 let sheet=await hold();
 await menu.press('Enter');
 assert.equal(await menu.getAttribute('aria-expanded'),'true');
 await active('#mobile-pages-toggle');
 // Simulate a delayed visible paint, well past the old 1.8 second cutoff.
 await p.waitForTimeout(2200);
 await release(sheet);await active('#sidebar .nav-link[data-page="overview"]');
 await p.keyboard.press('Escape');await active('#mobile-pages-toggle');
 // Use a fresh document so the user-override case cannot inherit a
 // key-release or sidebar transition from the successful handoff.
 await p.reload();await p.locator('#page-overview.active #home-build-query').waitFor();
 sheet=await hold();await menu.press('Enter');
 assert.equal(await menu.getAttribute('aria-expanded'),'true');
 await active('#mobile-pages-toggle');
 await out.focus();await active('#home-build-query');
 assert.equal(await menu.getAttribute('aria-expanded'),'false');
 await release(sheet);
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 await active('#home-build-query');
 await menu.tap();assert.equal(await menu.getAttribute('aria-expanded'),'true');
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 assert.equal(await p.locator('#sidebar').evaluate(n=>n.contains(document.activeElement)),false);
 console.log('PASS '+engine+' late paint after old cutoff, external focus wins, and pointer opening does not steal focus');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
