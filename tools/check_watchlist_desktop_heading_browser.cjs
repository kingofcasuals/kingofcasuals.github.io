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
   const focus=loc=>p.waitForFunction(sel=>document.activeElement?.matches(sel),loc);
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
   }
   console.log('PASS',engine,width,JSON.stringify(geometry),'keyboard watchlist heading, next Tab, exact Back and Forward, cold link');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
