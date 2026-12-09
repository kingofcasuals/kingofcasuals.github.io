const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height] of [[320,568],[667,375],[1280,720]]){
  const c=await b.newContext({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(8000);
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const home=p.locator('#home-build-query');
   await home.fill('no match for empty reset a11y check xylophonic');await home.press('Enter');
   const region=p.locator('#container-global');
   const reset=region.getByRole('button',{name:'Reset',exact:true});
   await reset.press('Enter');
   const search=p.locator('#search-global');
   await p.waitForFunction(()=>{
    const el=document.getElementById('search-global'),r=el.getBoundingClientRect();
    return document.activeElement===el&&r.top>=0&&r.bottom<=innerHeight&&el===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
   });
   assert.equal(await search.inputValue(),'');
   assert.equal(await reset.count(),0);
   assert.ok(await region.locator('.entry-row').count()>0);
   console.log('PASS '+engine+' '+width+'×'+height+': keyboard empty Reset clears results and puts visible focus in Search');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
