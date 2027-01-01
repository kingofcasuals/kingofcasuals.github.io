const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
(async()=>{const browserInstance=await browser.launch({executablePath});try{
 for(const [width,height] of [[390,600],[1280,850]]){
  const ctx=await browserInstance.newContext({viewport:{width,height},reducedMotion:'reduce'});
  try{
   let pendingMount=null;
   await ctx.route('**/*',async route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    if(url===base+'__before_guide__')return route.fulfill({contentType:'text/html',body:'<h1>Before the guide</h1>'});
    if(pendingMount&&url.includes('/views/p100.')){const mount=pendingMount;pendingMount=null;mount.started();await mount.wait;}
    return route.continue();
   });
   const page=await ctx.newPage();page.setDefaultTimeout(7000);
   const view=id=>page.locator('#page-'+id+'.active');
   const active=selector=>page.waitForFunction(s=>document.activeElement.matches(s),selector);
   const notActive=selector=>page.locator(selector).first().evaluate(n=>document.activeElement!==n);
   const previous=page.locator('#btnPrevPage'),next=page.locator('#btnNextPage');
   const home='#page-overview.active';
   await page.goto(base+'__before_guide__');await page.goto(base);await page.locator(home).waitFor();
   await next.press('Enter');await active('#page-analytics.active h2');
   assert.equal(await view('analytics').locator('h2').first().evaluate(n=>n.tabIndex),-1);
   assert.equal(await view('analytics').locator('h2').first().evaluate(n=>{const r=n.getBoundingClientRect(),m=document.querySelector('.mobile-bar');return r.top>=Math.floor(m?.offsetHeight?m.getBoundingClientRect().bottom:0)&&r.bottom<=innerHeight;}),true);
   await page.keyboard.press('Tab');
   assert.ok(await page.evaluate(()=>!!document.activeElement.closest('#page-analytics.active')),'after heading, Tab enters the destination view, not the footer');
   await active('#page-analytics.active .coverage-drawer > summary');
   assert.ok(await page.evaluate(()=>{
    const summary=document.querySelector('#page-analytics.active .coverage-drawer > summary'),r=summary?.getBoundingClientRect();
    const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky');
    const edge=Math.max(0,...sticky.map(e=>e.getBoundingClientRect().bottom));
    return document.activeElement===summary&&!!r&&r.width>0&&r.height>0&&r.top>=Math.floor(edge)&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&summary.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'first native Tab reaches the actual visible answer disclosure');
   await previous.press('Space');await active(home+' .home-start-header h2');
   // The Home disclosure includes an earlier h2, but it is not the page heading.
   const stream=page.locator(home+' .home-stream-details');
   assert.equal(await stream.getAttribute('open'),null);
   await stream.locator('summary').press('Enter');
   assert.notEqual(await stream.getAttribute('open'),null);
   await next.press('Enter');await active('#page-analytics.active h2');
   await previous.press('Space');await active(home+' .home-start-header h2');
   await page.goBack();await view('analytics').waitFor();
   assert.equal(await notActive('#page-analytics.active h2'),true,'browser Back does not manually move focus');
   await next.click();await view('classes').waitFor();
   assert.equal(await notActive('#page-classes.active h2'),true,'mouse activation does not manually move focus');
   const classView=view('classes'), toggle=classView.getByRole('button',{name:'History for Infernalist',exact:true});
   assert.equal(await toggle.evaluate(n=>n.tagName),'BUTTON');
   const controlled=await toggle.getAttribute('aria-controls');
   assert.ok(controlled);
   const getPanel=()=>classView.locator('[id='+JSON.stringify(controlled)+']');
   assert.equal(await getPanel().count(),1,'aria-controls points to one stable target');
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await getPanel().isVisible(),false);
   await toggle.press('Space');assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await getPanel().isVisible(),true);
   await toggle.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await getPanel().isVisible(),false);
   await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   const all=classView.locator('button.asc-head');
   const sourceIds=await all.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-controls')));
   assert.equal(sourceIds.length,new Set(sourceIds).size,'all controls have distinct targets');
   await classView.getByRole('button',{name:'Open shown class details',exact:true}).press('Enter');
   assert.equal(await classView.locator('button.asc-head[aria-expanded="false"]').count(),0);
   await classView.getByRole('button',{name:'Close shown class details',exact:true}).press('Enter');
   assert.equal(await classView.locator('button.asc-head[aria-expanded="true"]').count(),0);
   await page.evaluate(()=>toggleCurrentPageRolls(true));
   assert.equal(await classView.locator('button.asc-head[aria-expanded="false"]').count(),0);
   await page.evaluate(()=>toggleCurrentPageRolls(false));
   assert.equal(await classView.locator('button.asc-head[aria-expanded="true"]').count(),0);
   await page.goto(base+'#cls-witch');await classView.locator('#cls-witch.highlight').waitFor();
   assert.equal(await toggle.getAttribute('aria-controls'),controlled);
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await getPanel().isVisible(),true);
   await page.goto(base+'#page=overview');await page.locator(home).waitFor();
   const patch=page.locator(home).locator('#hero-patch-action');
   const dest=await patch.getAttribute('href');
   const version=dest.slice('#patch='.length);
   assert.match(dest,/^#patch=1\./);
   const hero=page.locator('#hero-patch-action');
   assert.equal(await hero.getAttribute('href'),dest);
   assert.equal(await hero.evaluate(n=>n.tagName),'A');
   const amendments=page.locator(home).getByRole('link',{name:'1.0.0 launch-note amendments →',exact:true});
   assert.match(await amendments.getAttribute('href'),/^#updates=/,'separate amendments link is unchanged');
   let release, signal;
   const request=new Promise(resolve=>{signal=resolve;});
   const delay=new Promise(resolve=>{release=resolve;});
   pendingMount={started:signal,wait:delay};
   await next.press('Enter');await view('analytics').waitFor();
   await next.press('Enter');await view('classes').waitFor();
   await next.press('Enter');await request;
   assert.equal(await page.title(),'Classes & Ascendancies | King of Casuals | PoE 2 Companion');
   await previous.focus();release();await view('p100').waitFor();
   assert.equal(await page.title(),'1.x Patch History | King of Casuals | PoE 2 Companion');
   assert.equal(await notActive('#page-p100.active h2'),true,'moving focus while view loads cancels focus transfer');
   await active('#btnPrevPage');
   await page.goto(base);await page.locator(home).waitFor();
   const originLength=await page.evaluate(()=>history.length);
   await patch.press('Enter');await view('p100').waitFor();
   assert.equal(new URL(page.url()).hash,dest);
   assert.equal(await page.locator('#ver-p100').inputValue(),version);
   assert.equal(await page.evaluate(()=>history.length),originLength+1);
   await page.goBack();await page.locator(home).waitFor();assert.equal(page.url(),base);
   await page.goForward();await view('p100').waitFor();assert.equal(new URL(page.url()).hash,dest);
   await page.goBack();await page.locator(home).waitFor();
   await hero.press('Enter');await view('p100').waitFor();assert.equal(new URL(page.url()).hash,dest);
   await page.goBack();await page.locator(home).waitFor();
   await amendments.press('Enter');await view('p100').waitFor();
   assert.match(new URL(page.url()).hash,/^#updates=/);
   await page.goBack();await page.locator(home).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   // Media has no bulk-owned disclosures/rows; its checklist is independent. The existing
   // group remains available on other routes, with no hidden focus or Tab target.
   const bulk=page.locator('#sidebar-page-bulk');
   const sidebar=page.locator('#sidebar'),menu=page.locator('#mobile-pages-toggle');
   const mediaNav=sidebar.locator('.nav-link[data-page="media"]');
   const homeNav=sidebar.locator('.nav-link[data-page="overview"]');
   const topMedia=page.locator('.page-tabs-bar .page-tab[data-page="media"]');
   const topHome=page.locator('.page-tabs-bar .page-tab[data-page="overview"]');
   const bulkState=async hidden=>{
    assert.equal(await bulk.evaluate(n=>n.hidden),hidden);
    if(hidden)assert.deepEqual(await bulk.locator('button').evaluateAll(es=>es.map(n=>n.getClientRects().length)),[0,0]);
    else assert.deepEqual(await bulk.locator('button').allTextContents(),['Open all sections','Close all sections']);
   };
   await bulkState(false);
   if(width===390){
    await menu.press('Enter');await active('#sidebar .nav-link[data-page="overview"]');
    await mediaNav.press('Enter');await active('#page-media.active h2');
   }else await topMedia.press('Enter');
   await view('media').waitFor();
   assert.equal(new URL(page.url()).hash,'#page=media');
   await bulkState(true);
   assert.equal(await view('media').locator('.entry-row,.asc-box,details:not(#media-challenge-checklist)').count(),0,'no Media target for existing bulk controls');
   const challengeChecklist=view('media').locator('details#media-challenge-checklist');
   assert.equal(await challengeChecklist.count(),1);
   assert.equal(await view('media').locator('details').count(),1);
   assert.equal(await challengeChecklist.getAttribute('open'),null);
   assert.equal(await challengeChecklist.locator(':scope > summary > span').first().textContent(),'Challenge checklist');
   assert.ok(await challengeChecklist.evaluate(d=>d.previousElementSibling.matches('.media-strip')&&
     !!d.previousElementSibling.querySelector('#media-conquerors-challenge-rewards')&&
     d.parentElement.getAttribute('aria-labelledby')==='media-gallery-title'));
   if(width===390){
    await menu.press('Enter');await active('#sidebar .nav-link[data-page="media"]');
    await page.keyboard.press('Tab');await active('#mobile-pages-toggle');
    assert.equal(await menu.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Shift+Tab');await active('#sidebar .nav-link[data-page="media"]');
    await homeNav.press('Enter');await active(home+' .home-start-header h2');
    await menu.press('Enter');await active('#sidebar .nav-link[data-page="overview"]');
   }else{
    await mediaNav.press('Tab');
    assert.equal(await page.evaluate(()=>{const n=document.activeElement;return n!==document.body&&!document.getElementById('sidebar-page-bulk').contains(n)&&n.getClientRects().length>0;}),true);
    await topHome.press('Enter');await view('overview').waitFor();
   }
   await bulkState(false);
   const oldClose=bulk.getByRole('button',{name:'Close all sections',exact:true});
   await oldClose.focus();assert.equal(await oldClose.evaluate(n=>document.activeElement===n),true);
   await page.goBack();await view('media').waitFor();
   assert.equal(await page.title(),'Media | King of Casuals | PoE 2 Companion');
   assert.equal(new URL(page.url()).hash,'#page=media');
   await bulkState(true);
   assert.equal(await bulk.evaluate(n=>n.contains(document.activeElement)),false,'native Back cannot strand focus in hidden bulk actions');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>{const n=document.activeElement;return n!==document.body&&!document.getElementById('sidebar-page-bulk').contains(n)&&n.getClientRects().length>0;}),true);
   console.log('PASS '+engine+' '+width+'×'+height+': keyboard-only footer focus, no focus theft while loading, native Ascendancy expanded state, exact Home patch and separate amendments Back/Forward; Media bulk controls absent, native return and Tab safe');
  }finally{await ctx.close();}
 }
}finally{await browserInstance.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
