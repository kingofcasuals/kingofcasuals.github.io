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
    await bar.waitFor({state:'visible'});
    for(const zoom of ['100%','200%']){
     await p.evaluate(z=>document.documentElement.style.fontSize=z,zoom);
     // All chronological version labels stay readable, with real native SVG
     // bounds (not inferred from their viewBox positions or CSS font size).
     const axis=await p.locator('.patch-plot').evaluate(plot=>{
      const svg=plot.querySelector('.patch-plot-svg');
      const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      return {bounds:rect(svg),labels:[...svg.querySelectorAll('.patch-plot-version')].map(el=>({version:el.textContent,...rect(el)})),
       hits:[...plot.querySelectorAll('.patch-plot-hit')].map(el=>({version:el.dataset.patchPlot,...rect(el)})),
       pageWidth:document.documentElement.clientWidth,noOverflow:document.documentElement.scrollWidth<=innerWidth+1};
     });
     const context=JSON.stringify({engine:e,width,zoom,axis});
     assert.deepEqual(axis.labels.map(x=>x.version),axis.hits.map(x=>x.version),context);
     assert.ok(axis.labels.length>=10&&axis.labels[0].version==='0.1.0'&&axis.labels.some(x=>x.version==='1.0.1'),context);
     assert.ok(axis.noOverflow,context);
     for(let i=0;i<axis.labels.length;i++){
      const label=axis.labels[i],hit=axis.hits[i];
      assert.ok(label.width>0&&label.height>=9,context);
      assert.ok(label.left>=axis.bounds.left-.5&&label.right<=axis.bounds.right+.5&&
       label.top>=axis.bounds.top-.5&&label.bottom<=axis.bounds.bottom+.5&&label.left>=-.5&&label.right<=axis.pageWidth+1,context);
      assert.ok(Math.abs((label.left+label.right-hit.left-hit.right)/2)<=1.5,context);
      for(const other of axis.labels.slice(i+1)){
       const xGap=Math.max(other.left-label.right,label.left-other.right);
       const yGap=Math.max(other.top-label.bottom,label.top-other.bottom);
       assert.ok(xGap>=3||yGap>=1,context);
      }
     }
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
