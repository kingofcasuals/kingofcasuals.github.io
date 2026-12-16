'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const channel='https://www.twitch.tv/emp1241';
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,680,681,700,1920]){
   const p=await b.newPage({viewport:{width,height:720},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const mobile=p.locator('.mobile-bar'),watch=mobile.getByRole('link',{name:'Watch EMP1241 on Twitch',exact:true});
   await p.goto(base+'#page=classes',{waitUntil:'load'});
   // At the boundary, some desktop engines reserve a scrollbar gutter and
   // evaluate the media query against the narrower layout viewport.
   const compact=await p.evaluate(()=>matchMedia('(max-width:680px)').matches);
   if(width<=680)assert.equal(compact,true,'phone widths use the compact header');
   if(width>=700)assert.equal(compact,false,'widths beyond the gutter use the full ribbon');
   const desktopWatch=p.locator('.top-chrome .soc-twitch');
   if(compact){
    assert.equal(await desktopWatch.isVisible(),false,'only the compact Twitch link is shown');
    assert.equal(await watch.getAttribute('href'),channel);
    assert.equal(await watch.innerText(),'Watch EMP');
    assert.equal(await watch.getAttribute('target'),'_blank');
    const boxes=()=>mobile.evaluate(el=>{
     const size=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
     return {brand:size(el.querySelector('.mobile-brand')),watch:size(el.querySelector('.mobile-watch')),
      pages:size(el.querySelector('#mobile-pages-toggle')),bar:size(el),horizontal:document.documentElement.scrollWidth>innerWidth};
    });
    const readable=v=>{
     for(const part of ['brand','watch','pages']){
      const r=v[part];
      assert.ok(r.x>=v.bar.x&&r.right<=v.bar.right&&r.y>=v.bar.y&&r.bottom<=v.bar.bottom,JSON.stringify(v));
     }
     for(const part of ['watch','pages'])assert.ok(v[part].w>=44&&v[part].h>=44,JSON.stringify(v));
     assert.equal(v.horizontal,false,JSON.stringify(v));
    };
    const normal=await boxes(); readable(normal);
    assert.ok(Math.abs(normal.watch.y-normal.pages.y)<2&&normal.brand.y<normal.watch.bottom&&normal.brand.bottom>normal.watch.y,JSON.stringify(normal));
    assert.ok(normal.bar.h<=55,JSON.stringify(normal));
    await p.evaluate(()=>document.documentElement.style.fontSize='200%');
    const enlarged=await boxes(); readable(enlarged);
    if(width===320)assert.ok(enlarged.bar.h>normal.bar.h,'320px enlarged layout wraps instead of clipping');
    console.log('PASS',engine,width,'Watch EMP and Pages ≥44px; normal single row; reflow at 200%');
   }else{
    assert.equal(await mobile.locator('.mobile-watch').isVisible(),false);
    assert.ok(await desktopWatch.isVisible());
    assert.equal(await desktopWatch.getAttribute('href'),channel);
   }
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
