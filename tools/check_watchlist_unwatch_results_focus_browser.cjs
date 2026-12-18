'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const engine=require(process.env.PLAYWRIGHT_MODULE||'playwright')[name];
const base=new URL('/',process.argv[2]).href;
const entry='p100-sup-12-feeding-frenzy-ii';
const topic='Feeding Frenzy II';
(async()=>{
 const browser=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try{
  for(const mode of ['last-keyboard','remaining-keyboard','last-touch','surviving-keyboard']){
   const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:name!=='firefox',reducedMotion:'reduce'});
   try{
    await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await page.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});
    const watch=page.locator('#build-watchlist[open]'),search=page.locator('#search-p100');
    const input=watch.locator('#watchlist-input'),filter=watch.locator('#watchlist-filter');
    const removed=watch.getByRole('button',{name:'Remove '+topic+' from watchlist',exact:true});
    const results=page.getByRole('region',{name:'Patch search results',exact:true});
    const row=results.locator('[data-eid="'+entry+'"]');
    await watch.waitFor();
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    const remaining=mode.startsWith('remaining')||mode.startsWith('surviving');
    for(const value of remaining?[topic,'Gas Grenade']:[topic]){
     await input.fill(value);
     await input.press('Enter');
     await watch.getByRole('button',{name:'Remove '+value+' from watchlist',exact:true}).waitFor();
    }
    if(mode==='surviving-keyboard')await search.fill(topic);
    else await filter.press('Enter');
    await row.getByRole('button',{name:/^Details for /}).press('Enter');
    const remove=row.getByRole('button',{name:'Remove from watchlist',exact:true});
    await remove.waitFor();
    assert.equal(await remove.getAttribute('aria-pressed'),'true');
    const length=await page.evaluate(()=>history.length);
    if(mode==='last-touch')await remove.tap();
    else await remove.press('Enter');
    await removed.waitFor({state:'detached'});
    assert.match(await watch.locator('#watchlist-status').textContent(),/Removed Feeding Frenzy II/);
    assert.equal(await page.locator('#watch-result-announcement').textContent(),'','Open History keeps one status, not a second shell announcement');
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.equal(new URL(page.url()).hash,'#watchlist');
    assert.equal(await page.evaluate(()=>history.length),length);
    assert.equal(await filter.getAttribute('aria-pressed'),String(mode==='remaining-keyboard'));
    if(mode==='last-touch'){
     assert.ok(!await results.evaluate(el=>el===document.activeElement));
    }else if(mode==='surviving-keyboard'){
     const add=row.getByRole('button',{name:'Add to watchlist',exact:true});
     assert.ok(await add.evaluate(el=>el===document.activeElement));
     assert.equal(await add.getAttribute('aria-pressed'),'false');
     assert.equal(await search.inputValue(),topic);
    }else{
     assert.ok(await results.evaluate(el=>{
      const top=el.getBoundingClientRect().top,chrome=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;
      return el===document.activeElement&&top>=chrome&&top<visualViewport.height;
     }));
     await page.keyboard.press('Tab');
     assert.ok(await results.evaluate(el=>{
      const e=document.activeElement,r=e.getBoundingClientRect();
      return el.contains(e)&&e!==el&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     }));
    }
    console.log('PASS',name,mode,'portable watchlist result focus');
   }finally{await page.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
