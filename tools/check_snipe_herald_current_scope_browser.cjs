const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const {assertSnipeHerald}=require('./snipe_herald_numeric_assertions.cjs');
const reviewed=['p100-sk-5','p100-sk-15-herald-of-ash'];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(30000);
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   for(const id of reviewed){
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const details=row.locator('details[data-client-build="1.0.0.2"]'),summary=details.locator('summary');
    await summary.waitFor(); assert.equal(await details.count(),1);assert.equal(await details.getAttribute('open'),null);
    await summary.press('Enter');
    await assertSnipeHerald(details,id);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await p.close();
   console.log('PASS',engine,width,'exact Snipe and regular Herald observations; no held numbers');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
