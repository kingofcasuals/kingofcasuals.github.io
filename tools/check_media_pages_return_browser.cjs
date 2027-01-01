const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,430])for(const mode of ['keyboard','touch']){
   const p=await b.newPage({viewport:{width,height:810},hasTouch:true,isMobile:true,reducedMotion:width===320?'reduce':'no-preference'});
   p.setDefaultTimeout(8000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   let release;
   const pending=new Promise(resolve=>{release=resolve});
   await p.route('**/views/media.*.html',async r=>{await pending;await r.continue();});
   await p.goto(base);await p.locator('#page-overview.active').waitFor();
   const pages='#mobile-pages-toggle',media='#sidebar [data-page="media"]';
   const key=k=>p.keyboard.press(k);
   const focused=s=>p.evaluate(sel=>document.activeElement.matches(sel),s);
   async function tap(selector){
    const point=await p.waitForFunction(sel=>{
     const el=document.querySelector(sel),b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
     return el.contains(document.elementFromPoint(x,y))&&{x,y};
    },selector);
    const {x,y}=await point.jsonValue();await point.dispose();await p.touchscreen.tap(x,y);
   }
   for(const visit of ['cold','warm']){
    const origin=visit==='cold'?420:695;
    if(visit==='cold'&&mode==='keyboard'){
     await key('Tab');
     assert.ok(await focused('.guide-skip-link'),'Skip to content is the first Tab stop');
     await key('Tab');
    }
    await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),origin);
    assert.equal(await p.evaluate(()=>scrollY),origin);
    // Measure layout independently of the existing 4px entrance animation.
    const homeTop=()=>p.locator('#page-overview').evaluate(el=>el.offsetTop);
    const before=await homeTop();
    if(mode==='keyboard'){
     assert.ok(await focused(pages),'Pages is reachable');
     await key('Enter');
     await p.waitForFunction(()=>document.activeElement.matches('#sidebar [data-page=overview]'));
     for(let n=0;n<16&&!await focused(media);n++)await key('Tab');
     assert.ok(await focused(media),'Tab reaches Media');
     await key('Enter');
    }else{
     await tap(pages);
     await p.waitForFunction(()=>Math.abs(document.querySelector('#sidebar.open')?.getBoundingClientRect().left)<1);
     await tap(media);
    }
    if(visit==='cold'){
     try{
      const status=p.locator('#guide-view-message[role=status]');
      await status.waitFor();
      assert.match(await status.innerText(),/Loading Media/);
      assert.equal(await status.innerText(),'Loading Media… Still on Home.');
      assert.deepEqual(await p.locator('.page-view.active').evaluateAll(els=>els.map(e=>e.id)),['page-overview']);
      assert.ok(await status.evaluate(e=>{
       const r=e.getBoundingClientRect(),box=e.parentElement.getBoundingClientRect();
       return e.clientWidth>0&&e.scrollWidth<=e.clientWidth+1&&r.left>=0&&r.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight;
      }),'existing floating loading status stays fully inside viewport');
      assert.ok(Math.abs(await homeTop()-before)<=1,'loading must not move Home content');
      assert.equal(await p.evaluate(()=>scrollY),origin,'loading must not change the departure position');
     }finally{release();}
    }
    await p.locator('#page-media.active').waitFor();
    await p.waitForFunction(()=>!document.querySelector('#sidebar.open')&&scrollY===0);
    assert.ok(await focused('#official-media'),'Media heading receives focus');
    assert.equal(await p.evaluate(()=>history.scrollRestoration),'auto','ordinary Media history retains native auto mode');
    assert.equal(await p.evaluate(()=>mediaVisits.get(activeMediaVisit)?.homePagesOrigin?.y),origin,'Pages stores the exact departure coordinate');
    assert.ok(await p.evaluate(()=>{
     const h=document.activeElement,r=h.getBoundingClientRect();
     return r.top>=document.querySelector('.mobile-bar').getBoundingClientRect().bottom&&r.bottom<=innerHeight&&h.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),'focused heading is visible');
    if(visit==='warm'){
     await key('Tab');
     assert.ok(await focused('#page-media *'),'Tab enters Media content');
    }
    await p.goBack();await p.locator('#page-overview.active').waitFor();
    assert.equal(p.url(),base);
    assert.equal(await p.locator(pages).getAttribute('aria-expanded'),'false');
    assert.ok(await focused(pages),'Back restores the visible Pages opener');
    // Native restoration can animate when reduced motion is off.
    try{await p.waitForFunction(y=>scrollY===y,origin);}catch(error){
     console.error('MEDIA PAGES RETURN', {engine,width,mode,visit,origin,actual:await p.evaluate(()=>{
      const home=document.getElementById('page-overview'),bar=document.querySelector('.mobile-bar');
      return {y:scrollY,maxScroll:document.documentElement.scrollHeight-innerHeight,height:innerHeight,
       focus:document.activeElement?.id,hash:location.hash,scrollRestoration:history.scrollRestoration,
       homeTop:home?.offsetTop,homeHeight:home?.offsetHeight,barBottom:bar?.getBoundingClientRect().bottom,
       sidebarOpen:document.querySelector('#sidebar')?.classList.contains('open')};
     })});
     throw error;
    }
    assert.ok(await focused(pages),'Pages keeps focus through scroll restoration');
    assert.equal(await p.evaluate(()=>history.scrollRestoration),'auto','Home history retains native auto mode');
    assert.equal(await p.locator('html').getAttribute('data-home-pages-native-return'),null,'temporary return motion override has cleared');
    if(width===390&&mode==='keyboard'&&visit==='warm'){
     // A new native keyboard action owns focus and reading position after Back.
     await key('Tab');
     assert.ok(!await focused(pages),'new Tab moves on from Pages');
     await key('End');
     await p.waitForFunction(y=>scrollY>y+1,origin);
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     assert.ok(await p.evaluate(y=>scrollY>y+1,origin),'the return does not pull the new reading position back');
    }
    console.log('PASS',engine,width,mode,visit);
   }
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
