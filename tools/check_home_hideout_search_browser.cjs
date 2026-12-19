'use strict';
const A=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const exact='p100-checked-login-town';
const primary='https://pathofexile2.com/community/post/683/comment/1494#:~:text=You%20are%20now%20able%20to%20log%20directly%20into%20town';
const symptoms=["can't load into hideout","can’t enter hideout","stuck on hideout loading screen","hideout login"];
(async()=>{const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,1920]){
  const p=await browser.newPage({viewport:{width,height:790},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const results=p.locator('#container-global'),home=p.locator('#page-overview.active #home-build-query'),query=p.locator('#search-global');
   const launch=async (term, miss=false)=>{await p.goto(base);await home.fill(term);await home.press('Enter');await p.waitForURL(base+'#page=search-roadmap');await query.waitFor();A.equal(await query.inputValue(),term);if(!miss)await p.waitForFunction(()=>document.activeElement.id==='search-global');};
   for(const term of [...symptoms,'Log directly into town']){
    await launch(term);
    const row=results.locator('[data-eid="'+exact+'"]');
    await row.waitFor();A.equal(await row.count(),1,term);
    if(term!==symptoms[0])continue;
    const opener=row.getByRole('button',{name:'Details for Log directly into town',exact:true});
    await opener.press('Enter');
    const proof=row.locator('a[href="'+primary+'"]').first();await proof.waitFor();
    A.match(await results.innerText(),/Hold Shift while selecting your character/);
    const links=await row.locator('a[href*="community/post/683/comment/1494"],a[href*="poe2db.tw/us/Version_1.0.0"]').evaluateAll(nodes=>nodes.map(a=>a.href));
    A.equal(links[0],primary);
    await p.goBack();await home.waitFor();
    A.equal(await home.inputValue(),term);
    await p.waitForFunction(()=>document.activeElement.id==='home-build-query');
   }
   await launch('hideout');await results.locator('[data-eid="'+exact+'"]').waitFor();
   A.ok(await results.locator('[data-eid]:not([data-eid="'+exact+'"])').count()>0,'generic hideout still finds other changes');
   await launch('zzkocgenuinemiss',true);await results.locator('.search-miss').waitFor();
   A.equal(await results.locator('[data-eid]').count(),0);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'four symptom aliases, official source order, native Back, generic and no-match control');
  }finally{await p.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
