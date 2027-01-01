const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,leave] of [[390,false],[1280,false],[390,true]]){
  const c=await b.newContext({viewport:{width,height:760},reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   let reusable=false,release;
   const pending=new Promise(r=>release=r);
   await c.route('**/views/archive.*.html',async r=>{
    if(reusable)return r.continue();
    await pending;
    return r.fulfill({status:503,body:'Test unavailable'});
   });
   const p=await c.newPage();p.setDefaultTimeout(8000);
   try{
    await p.goto(base+'#page=tips',{waitUntil:'domcontentloaded'});
    await p.locator('#page-tips.active').waitFor();
    const next=p.locator('#btnNextPage'), status=p.getByRole('status').filter({hasText:/Early Access Archive/});
    const retry=p.getByRole('button',{name:'Try again'});
    await next.press('Enter');
    await status.getByText(/Loading Early Access Archive/).waitFor();
    assert.equal(await status.innerText(),'Loading Early Access Archive… Still on Tips.');
    assert.deepEqual(await p.locator('.page-view.active').evaluateAll(els=>els.map(e=>e.id)),['page-tips']);
    assert.equal(new URL(p.url()).hash,'#page=tips');
    assert.ok(await status.evaluate(e=>e.clientWidth>0&&e.scrollWidth<=e.clientWidth+1),'pending status fits its existing region');
    assert.equal(await retry.count(),0);
    assert.equal(await next.evaluate(e=>document.activeElement===e),true);
    if(leave)await p.keyboard.press('Tab');
    const active=await p.evaluate(()=>document.activeElement.outerHTML);
    release();
    await status.getByText(/Couldn’t load Early Access Archive/).waitFor();
    assert.equal(await status.innerText(),'Couldn’t load Early Access Archive. Your saved choices are still here.');
    assert.deepEqual(await p.locator('.page-view.active').evaluateAll(els=>els.map(e=>e.id)),['page-tips']);
    assert.equal(await retry.getAttribute('aria-describedby'),'guide-view-message');
    if(leave){
     assert.equal(await p.evaluate(()=>document.activeElement.outerHTML),active,'a slow error must not steal moved focus');
     assert.equal(await retry.evaluate(e=>document.activeElement===e),false);
    }else{
     await p.waitForFunction(()=>{
      const e=document.getElementById('guide-view-retry'),r=e.getBoundingClientRect();
      return document.activeElement===e&&r.top>=0&&r.bottom<=innerHeight&&e===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     });
     reusable=true;
     await p.keyboard.press('Enter');
     const dst=p.locator('#page-archive.active h2').first();
     await dst.waitFor();
     await p.waitForFunction(()=>document.activeElement?.matches('#page-archive.active h2'));
     assert.equal(new URL(p.url()).hash,'#page=archive');
     assert.equal(await p.locator('#guide-view-status').isVisible(),false,'successful Retry hides prior status');
    }
   }finally{release();}
   console.log('PASS '+engine+' '+width+'px: archive error '+(leave?'leaves moved focus alone':'offers visible keyboard Retry and opens Archive on Enter'));
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
