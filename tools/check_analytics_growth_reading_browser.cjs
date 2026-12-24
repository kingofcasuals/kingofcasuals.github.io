'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:700},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'#page=analytics',{waitUntil:'domcontentloaded'});
    const summary=p.getByText('View expansion chart data',{exact:true}).filter({visible:true});
    await summary.waitFor();
    const before=await summary.evaluate(e=>!!(e.compareDocumentPosition(document.getElementById('chart-growth'))&4));
    assert.equal(before,width<400);
    await summary.press('Enter');
    const table=p.getByRole('table',{name:'View expansion chart data'});
    await table.waitFor();
    const rows=await table.getByRole('row').allTextContents();
    assert.equal(rows.length,10);
    assert.deepEqual(await table.locator('tbody th[scope=row]').allTextContents(),
      ['0.1.0','0.1.1','0.2.0','0.3.0','0.4.0','0.5.0','0.5.1','0.5.5','1.0.0']);
    // The 1.0.1 selected-entry index still has a coverage bar: only expansion
    // excludes it, rather than silently losing the newer patch from Analytics.
    await p.locator('#chart-volatility [data-patch-plot="1.0.1"]').waitFor({state:'attached'});
    assert.match(rows.find(x=>x.includes('0.5.1')),/0\.5\.1.*22.*8.*4/);
    await p.setViewportSize({width:width<400?1920:390,height:700});
    await p.waitForFunction(w=>{
      const s=document.querySelector('#growth-data-table');
      return !!(s.compareDocumentPosition(document.getElementById('chart-growth'))&4)===(w>=1000)
        && s.open && document.activeElement===s.querySelector('summary');
    },width);
    assert.deepEqual(await table.getByRole('row').allTextContents(),rows);
    await p.keyboard.press('Space');
    assert.ok(!(await table.isVisible()));
    console.log('PASS',name,width,'expansion data in responsive reading order, rows unchanged and focus/open state preserved');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
