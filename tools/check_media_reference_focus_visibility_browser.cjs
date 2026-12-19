'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const league='#page-media.active .media-foot-links a[href="#p100-lg-1"]';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{
 const p=await b.newPage({viewport:{width:568,height:320},reducedMotion:'reduce'});
 p.setDefaultTimeout(10000);
 await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#page=media');await p.locator(league).waitFor();
 await p.keyboard.press('Tab');
 const pos=await p.evaluate(selector=>{
  const node=document.querySelector(selector);
  const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].find(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
  node.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  const edge=sticky?.getBoundingClientRect().bottom||0;
  window.scrollBy({top:node.getBoundingClientRect().top-edge+12,behavior:'instant'});
  // Some native keyboard focus scrolling leaves a link partly under the bar.
  // Pin that geometry before the app's focus correction runs.
  node.focus({preventScroll:true});
  return {top:node.getBoundingClientRect().top,edge,focused:node===document.activeElement,keyboard:node.matches(':focus-visible')};
 },league);
 a.ok(pos.focused&&pos.keyboard&&pos.top<pos.edge-4,JSON.stringify(pos));
 await p.waitForFunction(selector=>{
  const n=document.querySelector(selector),sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].find(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
  const edge=sticky?.getBoundingClientRect().bottom||0;
  const fragments=[...n.getClientRects()].filter(r=>r.width&&r.height);
  return n===document.activeElement&&fragments.length>0&&fragments.every(r=>r.top>=edge-.5&&r.bottom<=innerHeight+.5&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
 },league,{timeout:2300});
 a.deepEqual(errors,[]);
 a.equal(new URL(p.url()).hash,'#page=media');
 console.log('PASS',engine,'plain media link at 568×320 and 200% text clears sticky header without changing route');
 await p.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
