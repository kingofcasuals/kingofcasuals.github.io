'use strict';
const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine], base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const options={executablePath,...(engine==='chromium'&&process.env.USE_DEV_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:null)};
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const state=p=>p.evaluate(()=>{
 const focus=document.activeElement,r=focus.getBoundingClientRect();
 return {hash:location.hash,query:document.querySelector('#search-global').value,y:scrollY,
  id:focus.id,gear:focus.dataset.itemId,site:focus.dataset.page,
  hit:r.top>=0&&r.bottom<=innerHeight&&focus.contains(document.elementFromPoint(r.x+r.width/2,r.top+r.height/2))};
});
const goto=async(p,hash)=>{await p.goto(base+hash,{waitUntil:'commit'});await p.locator('#page-search-roadmap.active #search-global').waitFor();};
(async()=>{const browser=await driver.launch(options);try{
 for(const [width,height]of [[320,568],[390,844],[568,320],[1920,900]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await goto(p,'#page=search-roadmap');
   const active=p.locator('#page-search-roadmap.active'), main=active.locator(':scope > .sec-head').first();
   const heading=main.getByRole('heading',{name:'Find a skill, item or change',exact:true});
   await heading.waitFor();
   assert.equal(await main.locator('.emp-mini-stamp').count(),0);
   assert.equal(await active.locator('.emp-mini-stamp').getByText('EMP1241 TRACKER',{exact:true}).count(),1);
   await p.evaluate(()=>document.documentElement.style.fontSize='200%');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
   const q=p.locator('#search-global');
   await q.fill('Arc');
   const pager=p.locator('#container-global .result-pager').first();
   await pager.getByRole('button',{name:'Next results →',exact:true}).press('Enter');
   await p.waitForFunction(()=>document.activeElement?.matches('.result-pager[aria-label*="Page 2"]'));
   assert.equal(await q.inputValue(),'Arc');
   assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
   await pager.getByRole('button',{name:'← Previous results',exact:true}).press('Enter');
   await p.waitForFunction(()=>document.activeElement?.matches('.result-pager[aria-label*="Page 1"]'));
   await q.fill('Foxsh');
   await p.locator('[data-item-scope] button[value=items]').press('Enter');
   await p.waitForFunction(()=>document.querySelector('[data-item-scope] button[value=items]')?.getAttribute('aria-pressed')==='true');
   await heading.waitFor();
   const result=p.locator('[data-item-id="unique:foxshade:regular"]');
   await result.press('Enter');
   await p.waitForURL(/#item=/);
   await p.locator('[data-item-results]').getByText('Foxshade item details',{exact:true}).waitFor();
   await p.goBack({waitUntil:'commit'});
   await result.waitFor();
   await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:foxshade:regular');
   await frames(p);
   assert.equal((await state(p)).query,'Foxsh');
   // A typed catalogue draft can coexist with ordinary History-entry state.
   await q.fill('Foxshade');
   await result.waitFor();
   assert.equal(await q.inputValue(),'Foxshade');
   // Establish the typed draft separately from the prior ordinary 'Foxsh' entry.
   await p.waitForFunction(()=>{
    const entry=window.navigation?.currentEntry;
    if(entry)return entry.getState()?.lookupInput?.state.itemCatalogueQuery==='Foxshade';
    const marker=history.state?.lookupInputKey;
    return marker ? JSON.parse(sessionStorage.getItem(marker.key)||'{}').itemCatalogueQuery==='Foxshade'
     : history.state?.itemCatalogueQuery==='Foxshade';
   });
   const pages=p.locator('#mobile-pages-toggle');
   const mobile=await pages.isVisible();
   for(const [destination,steps]of [['classes',4],['p100',3]]){
    const trigger=mobile?pages:p.locator('nav.page-tabs-bar button[data-page="'+destination+'"]');
    // Actual keyboard events, with initial focus placed without disturbing the catalogue viewport.
    await trigger.evaluate(n=>n.focus({preventScroll:true}));
    const origin=await state(p);
    if(mobile){
     await p.keyboard.press('Enter');
     await p.waitForFunction(()=>document.activeElement.dataset.page==='search-roadmap');
     for(let i=0;i<steps;i++)await p.keyboard.press('Shift+Tab');
     assert.equal((await state(p)).site,destination);
    }
    await p.keyboard.press('Enter');
    await p.locator('#page-'+destination+'.active').waitFor();
    await p.goBack({waitUntil:'commit'});
    await result.waitFor();
    if(mobile)await p.waitForFunction(()=>document.activeElement.id==='mobile-pages-toggle');
    await frames(p);
    const back=await state(p);
    assert.equal(back.hash,'#items');assert.equal(back.query,'Foxshade');
    if(mobile){assert(back.hit);assert.equal(back.y,origin.y);assert.equal(await pages.getAttribute('aria-expanded'),'false');}
    else assert.notEqual(back.id,'mobile-pages-toggle');
   }
   if(mobile){
    await pages.click();await p.locator('#sidebar button[data-page=classes]').click();
    await p.locator('#page-classes.active').waitFor();
    await p.goBack({waitUntil:'commit'});
    await result.waitFor();await frames(p);
    assert.notEqual((await state(p)).id,'mobile-pages-toggle','no forced Pages focus after pointer navigation');
    assert.equal(await q.inputValue(),'Foxshade');
   }
   console.log(engine,width,height,'result labels, catalogue detail Back, two site routes and pointer negative passed');
  }finally{await p.close();}
 }
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
