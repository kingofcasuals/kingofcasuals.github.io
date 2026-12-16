'use strict';
const a=require('node:assert/strict'), name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'#page=tips',{waitUntil:'domcontentloaded'});
    const section=p.locator('#quick-1-0-tips');
    const summary=section.locator(':scope > details').first().locator(':scope > summary');
    const rollout=p.locator('#page-tips [aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]');
    await summary.waitFor();
    const heights=[];
    for(const size of [100,200]){
     await p.evaluate(z=>{document.documentElement.style.fontSize=z+'%'},size);
     a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     const q=await summary.boundingBox();a.ok(q);
     heights.push(Math.round(q.y+q.height));
     if(width<400)a.ok(q.y+q.height<=568,JSON.stringify({width,size,q}));
    }
    a.ok(await section.getByRole('heading',{name:'Before you start over'}).evaluate(e=>!!(e.compareDocumentPosition(document.getElementById('tips-upcoming-title'))&4)));
    const act=section.getByRole('heading',{name:'Act 1: when to talk to Renly and Una'});
    await summary.press('Enter'); a.ok(await act.isVisible());
    await p.keyboard.press('Space'); a.ok(!(await act.isVisible()));
    await rollout.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='history-upcoming-11223');
    await p.goBack();await p.waitForFunction(()=>document.activeElement?.matches('#page-tips [aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]'));
    console.log('PASS',name,width,heights,'tips-first, no horizontal overflow, exact rollout and Back');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
