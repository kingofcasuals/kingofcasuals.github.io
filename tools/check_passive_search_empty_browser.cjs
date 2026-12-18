const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/passive-map/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,touch] of [[320,568,true],[390,844,true],[1280,720,false]]){
  const c=await b.newContext({viewport:{width,height},isMobile:touch&&engine!=='firefox',hasTouch:touch,reducedMotion:'reduce'});
  try{
   const origin=new URL(base).origin;
   await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(7000);
   await p.goto(base);
   await p.locator('#planner-class').selectOption({label:'Shadow'});
   await p.locator('#planner-ascendancy').selectOption({label:'Assassin'});
   if(touch)await p.locator('#planner-apply').tap();else await p.locator('#planner-apply').press('Enter');
   const status=p.locator('#planner-search-status'),q=p.locator('#query'),results=p.locator('#results');
   const heading=results.locator('h3'),submit=p.locator('#search').getByRole('button',{name:'Search',exact:true});
   const activate=async(method)=>method==='touch'?submit.tap():q.press('Enter');
   const active=selector=>p.waitForFunction(s=>document.activeElement.matches(s),selector);
   const inline=async expected=>{
    await status.getByText(expected,{exact:true}).waitFor();
    a.equal(await status.getAttribute('role'),'status');
    a.equal(await status.evaluate(e=>{
     const r=e.getBoundingClientRect(),q=document.getElementById('query').getBoundingClientRect();
     return r.height>0&&r.top>=0&&r.bottom<=innerHeight&&q.bottom>0&&q.top<innerHeight;
    }),true,'message and the edit field must both be visible');
   };
   if(touch){
    await p.locator('#planner-focus').press('Enter');await active('#planner-focus');
    await p.keyboard.press('Tab');await active('#planner-focus-tools');
    await p.keyboard.press('Tab');await active('#planner-focus-stats');
    await p.keyboard.press('Enter');await active('#planner-summary h2');
    a.equal(await p.locator('#planner-summary h2').innerText(),'Summary of stats');
    await p.locator('#planner-focus').focus();
    await p.keyboard.press('Tab');await active('#planner-focus-tools');
    await p.keyboard.press('Enter');await active('#query');
   }
   for(const method of touch?['touch','keyboard']:['keyboard']){
    await q.fill('Avatar of Fyre');await activate(method);
    await inline('No matching passives. Try another name or effect.');
    a.equal(await heading.textContent(),'No matching passives');
    a.equal(await results.locator('button').count(),0);
    a.equal(await heading.evaluate(e=>e===document.activeElement),false);
    if(method==='keyboard')await active('#query');
    await q.fill('Attribute');
    a.equal(await status.textContent(),'','new editing clears the stale error');
    await activate(method);await active('#results h3');
    a.match(await heading.textContent(),/^Matches: \d+ · Showing 1–10$/);
    await results.getByRole('button',{name:'Next results',exact:true}).press('Enter');await active('#results h3');
    a.match(await heading.textContent(),/Showing 11–20$/);
    a.equal(await results.locator('[data-node-id]').count(),10);
    await q.fill('99999999');await q.scrollIntoViewIfNeeded();
    const y=()=>p.evaluate(()=>scrollY);
    const before=await y();
    if(method==='touch')await submit.evaluate(el=>el.addEventListener('pointerdown',()=>{window.searchSubmitY=scrollY},{once:true}));
    await activate(method);await inline('No matching passives. Try another name or effect.');
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const start=method==='touch'?await p.evaluate(()=>window.searchSubmitY):before;
    a.ok(Math.abs(start-await y())<=1,'numeric miss must not move the viewport off the search controls');
    if(method==='keyboard')await active('#query');
    else a.ok(await p.locator('#search').evaluate(f=>f.contains(document.activeElement)));
    a.equal(await results.locator('[data-node-id],nav').count(),0,'clear the old page and pager');
    await q.fill('Avatar of Fire');
    await activate(method);await active('#results h3');
    const result=results.getByRole('button',{name:/^Avatar of Fire/});
    if(method==='touch')await result.tap();
    else {
     await p.keyboard.press('Tab');
     a.ok(await result.evaluate(e=>e===document.activeElement));
     await p.keyboard.press('Enter');
    }
    const detail=p.locator('#node').getByRole('heading',{name:'Avatar of Fire',exact:true});
    await detail.waitFor();a.ok(await detail.evaluate(e=>e===document.activeElement));
    a.equal(await p.locator('#planner-summary .planner-pick').count(),0);
    a.equal(await p.locator('#view').inputValue(),'core');
    await q.fill('');
    a.equal(await results.locator('button').count(),0);
    a.equal(await status.textContent(),'','clear removes results and feedback');
    a.equal(await heading.textContent(),'Type a name or effect to find a node.');
    await activate(method);await inline('Type a name or effect to find a node.');
    if(method==='keyboard')await active('#query');
    a.equal(await results.locator('nav').count(),0);
   }
   a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',engine,width+'×'+height,'zero and blank searches stay inline; page 2→numeric miss clears pager without jumping; Focus and valid result focus; no allocation');
  }finally{await c.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
