'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browserType}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const expected={
 'home-hotfix-9':'7232',
 'home-hotfix-8':'6360',
 'home-hotfix-7':'4505',
 'home-hotfix-6':'4349',
 'home-dec12-day2-launch-fix':'2941',
 'home-dec12-launch-fix':'2895'
};
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base);
   const home=p.locator('#page-overview.active');
   const earlier=home.locator('[data-home-earlier-hotfixes]');
   const summary=earlier.locator(':scope > summary');
   await summary.waitFor();
   assert.equal(await earlier.getAttribute('open'),null,'normal Home collapsed');
   await summary.press('Enter');
   assert.notEqual(await earlier.getAttribute('open'),null);
   assert.ok(await summary.evaluate(e=>e===document.activeElement));
   await summary.press('Space');
   assert.equal(await earlier.getAttribute('open'),null);
   assert.ok(await home.locator('#home-live-patch').isVisible(),'latest note never hidden');
   for(const [id,post] of Object.entries(expected)){
    await p.goto(base+'#'+id);
    const row=home.locator('#'+id);
    await row.waitFor();
    const actual=await row.evaluate(e=>{
     const r=e.getBoundingClientRect();
     const top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')].map(el=>{
      const s=getComputedStyle(el);
      return s.position==='sticky'&&s.display!=='none'?el.getBoundingClientRect().bottom:0;
     }));
     return {active:e===document.activeElement,y:r.y,h:r.height,top,v:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    assert.ok(actual.active&&actual.y>=actual.top-1&&actual.y<actual.v&&actual.overflow<=1,JSON.stringify({id,...actual}));
    assert.equal(new URL(p.url()).hash,'#'+id,'deep link retained');
    assert.equal(await row.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/'+post);
    console.log(engine,width,id,'row y='+Math.round(actual.y),'header='+Math.round(actual.top));
   }
   await p.close();
   const cold=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await cold.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await cold.goto(base+'#home-hotfix-9');
   const landing=cold.locator('#page-overview.active [data-home-earlier-hotfixes][open] #home-hotfix-9');
   await landing.waitFor();
   assert.ok(await landing.evaluate(row=>row===document.activeElement),'cold direct fragment focus');
   assert.equal(await landing.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/7232');
   await cold.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
