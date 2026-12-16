'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const [width,height] of [[320,630],[1440,900]]){
  const touch=width===320,ctx=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(12000);await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.locator('#page-overview.active').waitFor();
   await p.locator('#hero-patch-action').press('Enter');
   await p.waitForURL('**/#patch=1.0.0');
   await p.locator('#page-p100.active #ver-p100').waitFor();
   assert.equal(await p.locator('#ver-p100').inputValue(),'1.0.0');
   const nav=async id=>{
    const link=p.locator('#sidebar .nav-link[data-page="'+id+'"]');
    if(touch){await p.locator('#mobile-pages-toggle').tap();await p.locator('#sidebar.open').waitFor();await link.tap();}
    else await link.press('Enter');
    await p.locator('#page-'+id+'.active').waitFor();
    assert.equal(await link.getAttribute('aria-current'),'page');
   };
   await nav('archive');
   let filter=p.locator('#search-archive');
   const controls=['#search-archive','#ver-archive','#cat-archive','#page-archive .toolbar-row > button','#source-archive'];
   await filter.focus();
   for(let i=0;i<controls.length;i++){
    if(i)await p.keyboard.press('Tab');
    const m=await p.locator(controls[i]).evaluate(el=>{
     const r=el.getBoundingClientRect();
     const chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
     const edge=Math.max(0,...chrome.map(n=>n.getBoundingClientRect().bottom));
     return {focus:el===document.activeElement,visible:r.top>=edge-1&&r.bottom<=innerHeight+1,
      hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
      w:r.width,h:r.height,font:getComputedStyle(el).fontSize};
    });
    assert.ok(m.focus&&m.visible&&m.hit,JSON.stringify({width,control:controls[i],m}));
    if(touch)assert.ok(m.h>=44&&m.w>=44,JSON.stringify({width,control:controls[i],m}));
    if(touch&&i===0)assert.equal(m.font,'16px');
   }
   await filter.fill('Sprint');
   const desktopRows=p.locator('#container-archive .entry-row');
   await desktopRows.first().waitFor({state:'attached'});
   await p.locator('#ver-archive').selectOption('0.5.5');
   assert.equal(await p.locator('#ver-archive').inputValue(),'0.5.5');
   assert.equal(await filter.inputValue(),'Sprint');
   await p.locator('#page-archive .toolbar-row > button').press('Enter');
   assert.equal(await filter.inputValue(),'');
   assert.equal(await p.locator('#ver-archive').inputValue(),'ALL');
   await nav('search-roadmap');
   assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
   assert.equal(await p.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
   filter=p.locator('#search-global');await filter.fill('Rapid Attacks');
   await p.locator('#container-global .entry-row').first().waitFor({state:'attached'});
   assert.equal(await filter.inputValue(),'Rapid Attacks');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'native Home→1.0→Archive→Global, five unobstructed Archive keyboard stops, size, filter/reset, patch scope.');
  }finally{await ctx.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
