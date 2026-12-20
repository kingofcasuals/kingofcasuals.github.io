const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,destination='#starter-minion-routes',origin='#home-playstyle-paths';
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
(async()=>{const browser=await browserType.launch({executablePath});try{
 for(const [width,height] of [[390,844],[1920,1080]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(9000);
   const chooser=p.getByRole('button',{name:'Let minions help',exact:true}),lane=p.locator('#page-classes.active #starter-minion-routes'), title=lane.locator(':scope > summary');
   const card=name=>p.locator('#starter-grid .starter-card').filter({has:p.getByRole('heading',{name,exact:true})});
   const link=name=>card(name).locator('a[href="'+destination+'"]');
   const visible=async locator=>p.waitForFunction(el=>{
    const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(a=>a.offsetHeight&&getComputedStyle(a).position==='sticky').map(a=>a.getBoundingClientRect().bottom));
    return el===document.activeElement&&r.top>=edge&&r.bottom<=innerHeight;
   },await locator.elementHandle());
   const count=()=>p.evaluate(()=>history.length);
   const assertTarget=async()=>{
    await p.waitForURL(base+destination);
    await p.waitForFunction(()=>document.querySelector('#page-classes.active #starter-minion-routes[open] > summary')===document.activeElement,{},{timeout:3500});
    A.match(await title.innerText(),/Minions & companions/);await visible(title);
    A.equal(await p.locator('#page-overview.active').count(),0);
   };
   await p.goto(base+origin);await chooser.press('Space');
   A.deepEqual(await p.locator('#starter-grid .starter-card').getByRole('heading').allTextContents().then(names=>names.slice(0,2)),['Witch','Huntress'],'current campaign guides come before older and pending options');
   const opener=link('Huntress');await opener.scrollIntoViewIfNeeded();const n=await count();
   A.equal(await opener.getAttribute('href'),destination);
   await opener.press('Enter');await assertTarget();A.equal(await count(),n+1);
   await opener.press('Enter');await assertTarget();A.equal(await count(),n+1,'same hash must not add a history entry');
   await p.goBack();await p.waitForURL(base+origin);await visible(opener);
   A.equal(await lane.getAttribute('open'),null);A.equal(await chooser.getAttribute('aria-pressed'),'true');
   await p.goForward();await assertTarget();
   await p.goBack();await p.waitForURL(base+origin);await visible(opener);
   const mouse=link('Witch');if(width===390)await mouse.tap();else await mouse.click();await assertTarget();
   await p.goBack();await p.waitForURL(base+origin);await visible(mouse);
   A.equal(await chooser.getAttribute('aria-pressed'),'true');
   await title.press('Enter');A.equal(await lane.getAttribute('open'),'');
   await mouse.press('Enter');await assertTarget();await p.goBack();await p.waitForURL(base+origin);await visible(mouse);
   A.equal(await lane.getAttribute('open'),'','Back restores an already-open disclosure');
   await p.goForward();await assertTarget();
   await p.reload({waitUntil:'domcontentloaded'});await assertTarget();
   await p.goBack();await p.waitForURL(base+origin);await p.locator('#page-classes.active').waitFor();
   const cold=await ctx.newPage();await cold.goto(base+destination);
   const coldSummary=cold.locator('#page-classes.active #starter-minion-routes[open] > summary');await coldSummary.waitFor();
   A.equal(await coldSummary.evaluate(n=>n===document.activeElement&&n.getBoundingClientRect().top>=0&&n.getBoundingClientRect().bottom<=innerHeight),true);
   A.equal(await cold.locator('#page-overview.active').count(),0);
   console.log('PASS',engine,width,'keyboard and click/tap, cloned links, same hash no history growth, hidden/shown state restored, exact filtered opener Back, Forward, cold bookmark and reload');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
