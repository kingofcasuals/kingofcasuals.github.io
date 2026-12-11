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
   const exact=region.locator('[data-eid="p100-gear-unique-infernoclasp"]');
   await search.fill('Infernoclasp');await exact.waitFor();
   const category=p.locator('#cat-global');
   const buff=p.locator('[data-vgroup="global"] button[data-v="BUFF"]');
   for(const select of [()=>category.selectOption('Skills'),()=>buff.press('Enter')]){
    await select();
    const empty=region.locator('.guide-empty-results');
    assert.match(await empty.innerText(),/No patch changes match this search with these filters/);
    assert.equal(await empty.getByRole('link').count(),0);
    await empty.getByRole('button',{name:'Clear filters',exact:true}).press('Enter');
    await exact.waitFor();
    assert.equal(await search.inputValue(),'Infernoclasp');
    assert.equal(await category.inputValue(),'ALL');
    assert.equal(await buff.getAttribute('aria-pressed'),'false');
    await p.waitForFunction(()=>document.activeElement===document.getElementById('search-global'));
   }
   console.log('PASS '+engine+' '+width+'×'+height+': Reset keeps old behavior; filtered no-match keeps exact query and returns focus');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
