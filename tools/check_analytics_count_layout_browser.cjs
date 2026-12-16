'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1280,1920]){
   const p=await browser.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'#page=analytics',{waitUntil:'commit'});
    const bar=p.locator('.patch-plot-hit[data-patch-plot="1.0.0"]'); let first;
    for(const zoom of ['100%','200%']){
     await p.evaluate(z=>document.documentElement.style.fontSize=z,zoom);
     await bar.press('Enter');
     const pop=p.locator('.patch-plot-popup'); await pop.waitFor();
     const measure=await pop.evaluate(el=>{
      const counts=[...el.querySelectorAll('.patch-plot-counts span')];
      return { labels:counts.map(x=>x.textContent.trim()), over:Math.max(...counts.map(x=>{
       const r=document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect().right-x.getBoundingClientRect().right;
      })), pageFits:document.documentElement.scrollWidth<=innerWidth+1 };
     });
     assert.equal(measure.labels.length,7);
     assert.ok(measure.labels.some(x=>/^New in 1\.0\s*\d+$/.test(x)));
     if(first)assert.deepEqual(measure.labels,first);else first=measure.labels;
     assert.ok(measure.pageFits&&measure.over<=1,JSON.stringify(measure));
     const link=p.locator('.patch-plot-open'); await link.focus();
     assert.equal(await link.getAttribute('href'),'#patch=1.0.0');
     await p.keyboard.press('Escape');
     assert.ok(await bar.evaluate(el=>el===document.activeElement));
     console.log('PASS',e,width,zoom);
    }
   } finally {await p.close();}
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
