const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/passive-map/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[1280,720],[1920,1080]])for(const focus of [false,true]){
  const c=await b.newContext({viewport:{width,height},reducedMotion:'reduce'});
  try{
   const host=new URL(base).origin;
   await c.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(8000);
   const q=id=>p.locator('#'+id);
   const unobscured=async (selector,label)=>{
    await p.waitForFunction(s=>document.activeElement.matches(s),selector);
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const result=await p.locator(selector).evaluate(el=>{
     const r=el.getBoundingClientRect(),summary=document.getElementById('planner-summary');
     const box=summary.getBoundingClientRect();
     const hit=[.06,.5,.94].flatMap(x=>[.1,.5,.9].map(y=>document.elementFromPoint(r.left+r.width*x,r.top+r.height*y)));
     return {total:hit.length,clear:hit.filter(h=>el.contains(h)).length,sticky:getComputedStyle(summary).position,
      top:Math.round(r.top),bottom:Math.round(r.bottom),summaryBottom:Math.round(box.bottom)};
    });
    a.equal(result.sticky,'sticky','the desktop stats stay sticky');
    a.equal(result.clear,9,engine+' '+width+' '+(focus?'Focus':'normal')+' '+label+': '+JSON.stringify(result));
   };
   await p.goto(base);
   await q('planner-class').selectOption({label:'Shadow'});
   await q('planner-ascendancy').selectOption({label:'Assassin'});
   await q('planner-apply').press('Enter');
   await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();
   if(focus){
    await q('planner-focus').press('Enter');
    a.equal(await q('planner-focus').getAttribute('aria-pressed'),'true');
    await p.keyboard.press('Tab');
    a.equal(await p.evaluate(()=>document.activeElement.id),'planner-focus-tools');
    await p.keyboard.press('Enter');
   }
   await q('query').fill('Avatar of Fire');await q('query').press('Enter');
   await unobscured('#results h3','result heading');
   await p.keyboard.press('Tab');
   await unobscured('#results [data-node-id="18684"]','first result');
   await p.keyboard.press('Enter');
   await unobscured('#node h2','details heading');
   a.equal(await q('node').locator('h2').textContent(),'Avatar of Fire');
   a.equal(await q('planner-summary').locator('.planner-pick').count(),0);
   console.log('PASS',engine,width+'×'+height,focus?'Focus':'normal','results, first hit, detail fully unobscured');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
