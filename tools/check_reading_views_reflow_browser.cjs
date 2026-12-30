'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE;
const focusIsReachable=locator=>locator.evaluate(el=>el===document.activeElement&&[...el.getClientRects()].some(r=>{
 const x=r.left+r.width/2,y=r.top+r.height/2;
 return el.contains(document.elementFromPoint(x,y));
}));
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height,isMobile] of [[320,720,true],[390,844,true],[1920,1080,false]]){
  const ctx=await b.newContext({viewport:{width,height},hasTouch:isMobile,isMobile:isMobile&&engine!=='firefox',reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   for(const pageName of ['analytics','tips','media']){
    const p=await ctx.newPage();
    await p.goto(base+'#page='+pageName);
    const view=p.locator('#page-'+pageName+'.active');await view.waitFor();
    if(pageName==='tips'){
     const combat=view.locator('summary').filter({hasText:'Combat, controls and travel shortcuts'});
     const closed=await combat.locator('xpath=parent::details').getAttribute('open')===null;
     if(closed)await combat.press('Enter');
     const topic=view.getByRole('heading',{name:'Cast on Self with a controller? Face your target.',exact:true});
     await topic.waitFor();
     const card=topic.locator('xpath=ancestor::article');
     assert.match(await card.innerText(),/where you’re facing, not where you’re walking/);
     assert.match(await card.getByRole('link',{name:/GGG: controller targeting/}).getAttribute('href'),/pathofexile2[.]com\/community\/post\/683/);
     if(closed)await combat.press('Enter');
    }
    for(const zoom of [1,2]){
     await p.evaluate(zoom=>document.documentElement.style.zoom=String(zoom),zoom);
     // Reflow the real rendered document, not a detached copy of its labels.
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     if(pageName==='analytics'||pageName==='tips'){
      const summaries=view.locator('details.roll-box > summary:visible');
      const shapes=await summaries.evaluateAll(nodes=>nodes.map(n=>{
       const cue=n.querySelector('.roll-cue'), box=n.getBoundingClientRect(), label=n.firstElementChild.getBoundingClientRect();
       const cueBox=cue.getBoundingClientRect();
       return {name:n.textContent.trim().slice(0,40),w:n.clientWidth,s:n.scrollWidth,h:n.offsetHeight,
        labelW:label.width,overlap:label.right>cueBox.left+1,out:cueBox.right>box.right+1};
      }));
      assert.ok(shapes.length>0);
      assert.ok(shapes.every(n=>n.w+1>=n.s&&n.h>=44&&n.labelW>0&&!n.overlap&&!n.out),JSON.stringify({pageName,width,zoom,shapes}));
      const roll=pageName==='analytics'?view.locator('#momentum-lab'):view.locator('#gem-reshaping-details');
      const summary=roll.locator(':scope > summary');
      // Start at the disclosure rather than carrying the previous zoom's
      // viewport position. Enter and the following Tab use native controls.
      await summary.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
      if(await roll.getAttribute('open')!==null)await summary.press('Enter');
      await summary.press('Enter');
      assert.notEqual(await roll.getAttribute('open'),null);
      assert.ok(await focusIsReachable(summary),'open summary remains focused and unobstructed');
      if(pageName==='analytics'){
       const slider=roll.getByRole('slider',{name:'Score points per listed buff'});
       await p.keyboard.press('Tab');
       assert.ok(await focusIsReachable(slider),'keyboard reaches an unobstructed slider');
       const sliders=await roll.locator('.slider-card').evaluateAll(nodes=>nodes.map(n=>{
        const bounds=n.closest('.slider-grid').getBoundingClientRect(),box=n.getBoundingClientRect();
        return box.left>=bounds.left-1&&box.right<=bounds.right+1&&n.scrollWidth<=n.clientWidth+1;
       }));
       assert.ok(sliders.length===5&&sliders.every(Boolean),'all five slider cards fit without horizontal scrolling');
       await p.keyboard.press('ArrowRight');
       assert.equal(await slider.inputValue(),'15');
       await p.keyboard.press('ArrowLeft');
      }else{
       await p.keyboard.press('Tab');
       const warning=roll.getByRole('link',{name:'GGG: 1.0.0c socket warning ↗',exact:true});
       assert.ok(await focusIsReachable(warning),'keyboard first reaches the unobstructed socket warning');
       await p.keyboard.press('Tab');
       const source=roll.getByRole('link',{name:/Read the official 1.0 patch note/});
       assert.ok(await focusIsReachable(source),'keyboard reaches the unobstructed official source');
      }
      await summary.press('Enter');
      assert.equal(await roll.getAttribute('open'),null);
     }else{
      assert.equal(await view.locator('.media-strip').count(),3);
      for(const [i,cardId,href] of [
       [0,'media-death-recap','https://www.youtube.com/watch?v=mqC-WetT0Yo'],
       [1,'media-full-release-trailer','https://www.youtube.com/watch?v=NpK-q2hoazc']
      ]){
       const gallery=view.locator('.media-strip').nth(i);
       assert.equal(await gallery.locator('.media-card').first().getAttribute('id'),cardId);
       await gallery.focus();
       assert.ok(await gallery.evaluate(n=>n===document.activeElement));
       const link=gallery.locator('#'+cardId+' a.media-title-link');
       assert.equal(await link.getAttribute('href'),href);
       await p.keyboard.press('Tab');
       // Tab must immediately select the exact title, not its thumbnail. Native
       // scrolling in the zoomed rail can update hit testing on the next paint.
       const title=gallery.locator('.media-title-link').first();
       assert.ok(await title.evaluate(el=>el===document.activeElement),'Tab from the gallery focuses the first title');
       await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       assert.ok(await title.evaluate(el=>{
        const target=el.querySelector('.media-video-title')||el;
        const r=target.getBoundingClientRect();
        return el===document.activeElement&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
       }),'The first title remains focused and its visible name is unobstructed after paint');
       assert.ok(await link.isVisible());
      }
     }
     console.log('PASS',engine,width,pageName,zoom*100+'%','visible keyboard path and reflow');
    }
    await p.close();
   }
  }finally{await ctx.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
