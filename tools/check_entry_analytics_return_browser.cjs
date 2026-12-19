'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:driver}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const id='p100-sup-12-feeding-frenzy-ii',row='#page-p100.active [data-eid="'+id+'"]';
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,zoom] of [[320,700,1],[568,380,2],[1920,1000,1]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.addInitScript(z=>document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.zoom=String(z)}),zoom);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=p100');
  const result=p.locator(row),toggle=result.locator('.toggle-label'),search=p.locator('#page-p100.active #search-p100');
  await p.locator('#page-p100.active #ver-p100').selectOption('1.0.0');
  await search.fill('Feeding Frenzy II');
  const length=await p.evaluate(()=>history.length);
  await toggle.press('Enter');
  const link=result.getByRole('link',{name:/Patch Analysis/});
  await link.scrollIntoViewIfNeeded();await link.press('Enter');
  await p.locator('#page-analytics.active').waitFor();
  a.equal(new URL(p.url()).hash,'#page=analytics');a.equal(await p.evaluate(()=>history.length),length+1);
  a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin),undefined);
  const back=async()=>{
   await p.goBack();await p.locator('#page-p100.active').waitFor();
   a.equal(new URL(p.url()).hash,'#page=p100');
   a.equal(await search.inputValue(),'Feeding Frenzy II');
   // A mounted History panel can still precede the exact row's history restore.
   await result.locator('.toggle-label[aria-expanded="true"]').waitFor({state:'attached'});
   a.equal(await toggle.getAttribute('aria-expanded'),'true');
   a.equal(await link.getAttribute('href'),'#page=analytics');
   await p.waitForFunction(s=>document.activeElement===document.querySelector(s),row+' [data-entry-analytics-link]');
   await p.waitForFunction(s=>{
    const el=document.querySelector(s);if(!el)return false;
    const rs=[...el.getClientRects()];return rs.length>0&&rs.every(r=>r.top>=0&&r.bottom<=visualViewport.height&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
   },row+' [data-entry-analytics-link]');
  };
  await back();await p.keyboard.press('Tab');a.equal(await link.evaluate(n=>n===document.activeElement),false);
  await p.goForward();await p.locator('#page-analytics.active').waitFor();await back();
  await link.click();await p.locator('#page-analytics.active').waitFor();
  await p.goBack();await p.locator('#page-p100.active').waitFor();
  a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin),undefined);a.equal(await toggle.getAttribute('aria-expanded'),'false');
  await p.goto(base+'#'+id);await p.locator(row+'.highlight').waitFor();
  await link.press('Enter');await p.locator('#page-analytics.active').waitFor();await p.goBack();await p.locator(row+'.highlight').waitFor();
  a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin),undefined);a.equal(await toggle.getAttribute('aria-expanded'),'true');
  await p.close();console.log('PASS',engine,width,height,zoom,'History Analysis exact keyboard Back and separate pointer/cold behavior');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
