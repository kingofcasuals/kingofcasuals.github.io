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
 try{
  await p.waitForFunction(selector=>{
   const n=document.querySelector(selector),sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].find(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
   const edge=sticky?.getBoundingClientRect().bottom||0;
   const fragments=[...n.getClientRects()].filter(r=>r.width&&r.height);
   return n===document.activeElement&&fragments.length>0&&fragments.every(r=>r.top>=edge-.5&&r.bottom<=innerHeight+.5&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  },league,{timeout:2300});
 }catch(error){
  try{
   const witness=await Promise.race([p.evaluate(selector=>{
    const n=document.querySelector(selector),rail=n?.closest('.media-strip'),v=window.visualViewport;
    const rect=r=>r&&({x:r.x,y:r.y,width:r.width,height:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right});
    const label=el=>el&&({tag:el.tagName,id:el.id||null,classes:[...el.classList].slice(0,8)});
    const ancestry=el=>{const chain=[];for(let i=0;el&&i<6;i++,el=el.parentElement)chain.push(label(el));return chain;};
    const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
    const edge=sticky[0]?.getBoundingClientRect().bottom||0;
    const fragments=n?[...n.getClientRects()].filter(r=>r.width&&r.height):[];
    return {
     hash:location.hash,edge,sticky:sticky.map(el=>({node:label(el),rect:rect(el.getBoundingClientRect())})),
     viewport:{width:innerWidth,height:innerHeight,visual:v&&{width:v.width,height:v.height,offsetTop:v.offsetTop,offsetLeft:v.offsetLeft,scale:v.scale}},
     scroll:{x:scrollX,y:scrollY,documentHeight:document.documentElement.scrollHeight},
     font:{root:getComputedStyle(document.documentElement).fontSize,link:n&&getComputedStyle(n).fontSize},
     link:n&&{connected:n.isConnected,focusVisible:n.matches(':focus-visible'),focused:n===document.activeElement,rect:rect(n.getBoundingClientRect()),fragmentCount:fragments.length,
      fragments:fragments.slice(0,20).map(r=>{
       const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
       return {rect:rect(r),clearsEdge:r.top>=edge-.5,withinBottom:r.bottom<=innerHeight+.5,hitExact:n.contains(hit),hitAncestry:ancestry(hit)};
      })},
     active:label(document.activeElement),
     rail:rail&&{rect:rect(rail.getBoundingClientRect()),clientLeft:rail.clientLeft,clientWidth:rail.clientWidth,scrollLeft:rail.scrollLeft,scrollWidth:rail.scrollWidth,overflowX:getComputedStyle(rail).overflowX}
    };
   },league),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
   console.error('Media keyboard reference visibility timeout',engine,JSON.stringify({before:pos,after:witness}));
  }catch(diagnosticError){console.error('Media keyboard reference visibility diagnostic unavailable',engine,diagnosticError.message);}
  throw error;
 }
 a.deepEqual(errors,[]);
 a.equal(new URL(p.url()).hash,'#page=media');
 console.log('PASS',engine,'plain media link at 568×320 and 200% text clears sticky header without changing route');
 await p.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
