'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]);
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height,touch] of [[320,568,false],[390,844,true],[960,830,false],[1280,830,false],[1920,1080,false]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
   try{
    await page.route('**/*',route=>route.request().url().startsWith(base.href)?route.continue():route.abort());
    await page.goto(base.href+'#page=classes');
    await page.locator('#passive-export-viewer > summary').press('Enter');
    const list=page.locator('#passive-export-viewer [data-export-choice]'),title=page.locator('#passive-export-viewer [data-export-detail] h3');
    const check=async expected=>{
     await title.waitFor();
     await settle(page);
     assert.equal(await title.innerText(),expected);
     const state=await title.evaluate(el=>{
      const r=el.getBoundingClientRect();
      const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
        .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      return {top:r.top,bottom:r.bottom,edge,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
       focus:document.activeElement===el,height:window.visualViewport?.height||innerHeight};
     });
     assert.ok(state.focus&&state.hit&&state.top>=state.edge-.5&&state.bottom<=state.height+.5,JSON.stringify(state));
    };
    for(const item of [list.first(),list.last()]){
     const name=await item.locator('strong').innerText(),id=await item.getAttribute('data-export-choice');
     if(touch)await item.tap();else await item.press('Enter');
     await check(name);
     assert.equal(await item.getAttribute('aria-current'),'true');
     assert.equal(await page.locator('#passive-export-viewer [data-export-detail] a').getAttribute('href'),'#passive-node='+id);
     assert.equal(new URL(page.url()).hash,'#page=classes');
    }
    await page.goto(base.href+'#passive-node=34463');
    await check('Passive Points');
    assert.match(await page.locator('#passive-export-viewer [data-export-detail]').innerText(),/Grants 1 Passive Skill Point/);
    console.log('PASS',engine,width,touch?'touch and exact share link':'keyboard and exact share link');
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
