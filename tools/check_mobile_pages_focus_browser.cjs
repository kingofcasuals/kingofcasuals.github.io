const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height] of [[320,600],[390,844],[667,375]])for(const reducedMotion of ['reduce','no-preference']){
  const ctx=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(8000);
   const sidebar=p.locator('#sidebar'),menu=p.locator('#mobile-pages-toggle'),initial='#sidebar .nav-link[data-page="overview"]';
   const active=selector=>p.waitForFunction(s=>document.activeElement.matches(s),selector);
   const closed=async()=>{assert.equal(await menu.getAttribute('aria-expanded'),'false');assert.equal(await sidebar.evaluate(n=>n.classList.contains('open')),false);};
   const open=async()=>{assert.equal(await menu.getAttribute('aria-expanded'),'true');assert.equal(await sidebar.evaluate(n=>n.classList.contains('open')),true);};
   await p.goto(base);await p.locator('#page-overview.active').waitFor();
   await menu.press('Enter');await open();await active(initial);
   assert.deepEqual(await sidebar.locator('.nav-link[data-page] > span:first-child').allTextContents(),["1. Home","2. Patch Analysis","3. Classes & Ascendancies","4. 1.x Patch History","5. Tips","6. Early Access Archive","7. Global Search","8. Media"]);
   assert.equal(await sidebar.locator('.nav-link[aria-current="page"]').getAttribute('data-page'),'overview');
   await p.keyboard.press('Shift+Tab');await open();await active('#sidebar .soc-discord');
   await p.keyboard.press('Tab');await open();await active(initial);
   const last=sidebar.getByRole('button',{name:'Close all sections',exact:true});
   await last.focus();await p.keyboard.press('Tab');await active('#mobile-pages-toggle');await open();
   await p.keyboard.press('Shift+Tab');await p.waitForFunction(()=>document.activeElement?.closest('#sidebar')&&document.activeElement.textContent.trim()==='Close all sections');await open();
   await p.keyboard.press('Tab');await active('#mobile-pages-toggle');await open();
   // Watch follows Pages in both reading and keyboard order. It stays
   // reachable without trapping focus in the menu or leaving its overlay on.
   await p.keyboard.press('Tab');await active('.mobile-bar .mobile-watch');await closed();
   const watch=p.locator('.mobile-bar .mobile-watch');
   assert.equal(await watch.getAttribute('aria-label'),'Watch EMP1241 on Twitch');
   assert.equal(await watch.getAttribute('href'),'https://www.twitch.tv/emp1241');
   await p.waitForFunction(()=>{const n=document.activeElement,r=n.getBoundingClientRect();return !document.getElementById('sidebar').contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2));});
   const exited=await p.evaluate(()=>{
    const target=document.activeElement,sidebar=document.getElementById('sidebar'),toggle=document.getElementById('mobile-pages-toggle');
    const r=target.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    return {external:target!==document.body&&target!==toggle&&!sidebar.contains(target),sidebarHit:sidebar.contains(hit),target:target.outerHTML.slice(0,130),hit:hit?.outerHTML.slice(0,130),visibility:getComputedStyle(sidebar).visibility};
   });
   assert.ok(exited.external&&!exited.sidebarHit,`Tab leaving Pages should keep outside focus clear: ${engine} ${width} ${reducedMotion}: ${JSON.stringify(exited)}`);
   await menu.press('Space');await open();await active(initial);
   await p.keyboard.press('Escape');await closed();await active('#mobile-pages-toggle');
   await p.waitForFunction(()=>{
    const button=document.getElementById('mobile-pages-toggle'),rect=button.getBoundingClientRect();
    const hit=document.elementFromPoint((rect.left+rect.right)/2,(rect.top+rect.bottom)/2);
    return rect.width>0&&rect.height>0&&rect.top>=0&&rect.bottom<=innerHeight&&button.contains(hit);
   });
   await menu.press('Enter');await active(initial);
   const classes=sidebar.locator('[data-page="classes"]');
   await classes.press('Enter');await active('#page-classes.active h2');await closed();
   await menu.press('Enter');await open();await active('#sidebar .nav-link[data-page="classes"]');
   assert.equal(await sidebar.locator('.nav-link[aria-current="page"]').getAttribute('data-page'),'classes');
   assert.ok(await classes.evaluate(n=>{const a=n.getBoundingClientRect(),b=n.closest('#sidebar').getBoundingClientRect();return a.top>=b.top-1&&a.bottom<=b.bottom+1;}),'active route fits inside the scrollable sidebar');
   const outside=p.locator('#classSearch');
   await outside.focus();await closed();await active('#classSearch');
   await menu.tap();await open();
   // Wait past the old delayed focus handoff to ensure a pointer open does not steal focus.
   await p.waitForTimeout(300);
   assert.equal(await sidebar.evaluate(n=>n.contains(document.activeElement)),false);
   const nextControl=p.getByRole('button',{name:'Open shown class details',exact:true});
   await nextControl.focus();await closed();assert.equal(await nextControl.evaluate(n=>n===document.activeElement),true);
   console.log(`PASS ${engine} ${width}×${height}, ${reducedMotion}: keyboard open and route, Tab/Shift+Tab leave, Escape, no pointer focus theft`);
  }finally{await ctx.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
