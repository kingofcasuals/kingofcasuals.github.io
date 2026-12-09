const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const archive='#page-archive.active';
const expectFilters=(page,version,source)=>page.waitForFunction(({version,source})=>document.querySelector('#page-archive.active #ver-archive')?.value===version&&document.querySelector('#page-archive.active #source-archive')?.value===source,{version,source});
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:840},reducedMotion:'reduce'});try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(8000);
   await p.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});
   await expectFilters(p,'LEGACY050','CHECKED');
   await p.goto(base+'#page=archive');await expectFilters(p,'ALL','ALL');
   await p.goBack();await expectFilters(p,'LEGACY050','CHECKED');
   await p.goForward();await expectFilters(p,'ALL','ALL');
   await p.goto(base+'#page=analytics');
   const chart=p.locator('#page-analytics.active #chart-volatility');
   const marker=chart.locator('text').filter({hasText:/^0\.5\.5$/});
   const entries=await p.evaluate(()=>history.length);
   await marker.click();await p.waitForURL(base+'#patch=0.5.5');
   await expectFilters(p,'0.5.5','ALL');
   assert.equal(await p.locator(archive+' .patch-header .ver-pill').first().textContent(),'0.5.5');
   assert.equal(await p.evaluate(()=>history.length),entries+1);
   await p.goBack();await chart.waitFor();assert.equal(p.url(),base+'#page=analytics');
   await p.goForward();await expectFilters(p,'0.5.5','ALL');
   assert.equal(p.url(),base+'#patch=0.5.5');
   console.log('PASS '+engine+' '+width+'px: legacy vs canonical filters and Analytics historical chart Back/Forward.');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
