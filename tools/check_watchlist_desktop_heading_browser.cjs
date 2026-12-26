'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,568],[1363,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.addInitScript(()=>addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('font-size','200%','important'),{once:true}));
   await p.goto(base);
   const home=p.locator('#home-build-watchlist'),summary=p.locator('#build-watchlist[open] > summary');
   const focus=async loc=>{
    try{await p.waitForFunction(sel=>document.activeElement?.matches(sel),loc);}
    catch(error){
     try{console.error('Watchlist focus failure',JSON.stringify(await p.evaluate(sel=>{
      const state=history.state,active=document.activeElement,target=document.querySelector(sel),box=target?.getBoundingClientRect();
      return {selector:sel,hash:location.hash,timeOrigin:performance.timeOrigin,documentId:typeof watchlistDocumentId==='string'?watchlistDocumentId:null,
       home:state?.watchlistHomeOrigin,arrival:state?.watchlistFocus,key:state?.watchlistRouteKey,
       active:{tag:active?.tagName,id:active?.id},target:box&&[box.top,box.bottom],scrollY,width:innerWidth,height:innerHeight};
     },loc)));}
     catch(diagnostic){console.error('watchlist focus diagnostic unavailable',diagnostic.message);}
     throw error;
    }
   };
   const check=async loc=>loc.evaluate(async e=>{
    await new Promise(r=>{let n=5;const frame=()=>{if(--n>0)requestAnimationFrame(frame);else r();};requestAnimationFrame(frame);});
    const box=e.getBoundingClientRect(),bar=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return {y:box.top,lower:box.bottom,bar,height:innerHeight,hit:e.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))};
   });
   await home.press('Enter');await focus('#build-watchlist[open] > summary');A.equal(p.url(),base+'#watchlist');
   const geometry=await check(summary);
   A.ok(geometry.y>=geometry.bar-.5&&geometry.lower<=geometry.height+.5&&geometry.hit,JSON.stringify(geometry));
   await p.keyboard.press('Tab');await focus('#watchlist-input');
   A.ok((await check(p.locator('#watchlist-input'))).hit);
   await p.goBack();await focus('#home-build-watchlist');A.ok((await check(home)).hit);A.equal(p.url(),base);
   await p.goForward();await focus('#build-watchlist[open] > summary');A.ok((await check(summary)).hit);
   await p.goto(base+'?cold'+ '#watchlist');await summary.waitFor();
   A.equal(await summary.evaluate(el=>document.activeElement===el),false,'cold watchlist URL must not take focus');
   if(width===390){
    // Reproduce a browser's late scroll after the route landed, on its own visit.
    await p.goto(base+'?watchlist-late-scroll');
    await p.evaluate(()=>document.addEventListener('focusin',ev=>{
      if(!ev.target.matches('#build-watchlist > summary'))return;
      requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollBy({top:32,behavior:'instant'})));
    }));
    await home.press('Enter');await focus('#build-watchlist[open] > summary');
    const late=await check(summary);
    A.ok(late.y>=late.bar-.5&&late.hit,JSON.stringify({late}));
    // A mutable clock reading cannot own navigation. Exercise the real
    // existing keyboard entry, Back, Forward, then a distinct document.
    A.equal(p.url(),base+'#watchlist','startup canonicalizes the test query before this owned visit');
    const stamp=await p.evaluate(()=>{
     const clock=performance.timeOrigin;
     window.__watchlistClock=clock;
     Object.defineProperty(performance,'timeOrigin',{configurable:true,get:()=>window.__watchlistClock});
     return {clock,documentId:watchlistDocumentId,arrival:history.state?.watchlistFocus,key:history.state?.watchlistRouteKey,depth:history.length};
    });
    A.equal(stamp.arrival,stamp.documentId);A.ok(Number.isSafeInteger(stamp.key)&&stamp.key>0);
    await p.evaluate(()=>window.__watchlistClock+=1);
    A.equal(await p.evaluate(()=>performance.timeOrigin),stamp.clock+1);
    await p.goBack();await focus('#home-build-watchlist');
    A.equal(p.url(),base);A.ok((await check(home)).hit);
    A.deepEqual(await p.evaluate(()=>[watchlistDocumentId,performance.timeOrigin]),[stamp.documentId,stamp.clock+1]);
    A.deepEqual(await p.evaluate(()=>history.state?.watchlistHomeOrigin),{documentId:stamp.documentId,id:'home-build-watchlist'});
    A.equal(await p.evaluate(()=>history.length),stamp.depth);
    await p.goForward();await focus('#build-watchlist[open] > summary');A.ok((await check(summary)).hit);
    A.equal(p.url(),base+'#watchlist');
    A.deepEqual(await p.evaluate(()=>[history.state?.watchlistFocus,history.state?.watchlistRouteKey,performance.timeOrigin]),[stamp.documentId,stamp.key,stamp.clock+1]);
    await p.keyboard.press('Tab');await focus('#watchlist-input');
    await p.reload();await summary.waitFor();
    A.notEqual(await p.evaluate(()=>watchlistDocumentId),stamp.documentId);
    A.equal(await p.evaluate(()=>watchlistRouteKey()),null);
    A.equal(await summary.evaluate(el=>document.activeElement===el),false,'reload must not adopt old watchlist ownership');
    console.log('PASS',engine,width,'actual Back and Forward survive 1 ms clock drift; reload rejects old receipt');
   }
   console.log('PASS',engine,width,JSON.stringify(geometry),'keyboard watchlist heading, next Tab, exact Back and Forward, cold link');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
