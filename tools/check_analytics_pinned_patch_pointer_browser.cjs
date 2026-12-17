'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await b.newPage({viewport:{width,height:930},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=analytics');
   const s=p.locator('.patch-plot-hit[data-patch-plot="0.5.1"]'),other=p.locator('.patch-plot-hit[data-patch-plot="1.0.0"]'),open=p.locator('.patch-plot-open');
   const tooltip=p.locator('.patch-plot-popup-body');
   const snap=()=>open.evaluate(x=>[x===document.activeElement,x.hidden,x.getAttribute('href')]);
   await s.press('Enter');a.deepEqual(await snap(),[true,false,'#patch=0.5.1']);
   await other.hover();a.deepEqual(await snap(),[true,false,'#patch=0.5.1']);
   a.match(await tooltip.innerText(),/Patch 0\.5\.1/);
   await p.keyboard.press('Escape');
   a.equal(await s.evaluate(x=>x===document.activeElement),true);
   a.equal(await s.getAttribute('aria-pressed'),'false');
   await s.press('Enter');await other.click();
   a.equal(await other.getAttribute('aria-pressed'),'true');
   a.equal(await open.getAttribute('href'),'#patch=1.0.0');
   await other.press('Escape');
   await p.keyboard.press('Tab');
   await s.hover();
   a.match(await tooltip.innerText(),/Patch 0\.5\.1/);
   a.equal(await open.isVisible(),false);
   await s.press('Enter');await other.hover();await p.keyboard.press('Enter');
   await p.waitForURL('**/#patch=0.5.1');
   console.log('PASS',engine,width,'keyboard-owned patch link survives hover, activation, Escape, click and ordinary hover');
   await p.close();
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
