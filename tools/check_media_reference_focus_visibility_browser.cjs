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
 // The mobile header can reflow after the original focus correction. Increase
 // its real height and preserve the target's previous viewport position in this
 // fixture only, simulating the measured late header growth over the same link.
 const growHeader=()=>p.evaluate(selector=>{
  const n=document.querySelector(selector),bar=document.querySelector('.mobile-bar');
  const before={edge:bar.getBoundingClientRect().bottom,top:n.getBoundingClientRect().top};
  bar.style.minHeight=(bar.getBoundingClientRect().height+40)+'px';
  window.scrollBy({top:n.getBoundingClientRect().top-before.top,behavior:'instant'});
  const after={edge:bar.getBoundingClientRect().bottom,top:n.getBoundingClientRect().top,
   focused:n===document.activeElement&&n.matches(':focus-visible')};
  return {before,after};
 },league);
 const growth=await growHeader();
 a.ok(growth.after.edge>growth.before.edge+30&&growth.after.top<growth.after.edge-4&&growth.after.focused,JSON.stringify(growth));
 await p.waitForFunction(selector=>{
  const n=document.querySelector(selector),bar=document.querySelector('.mobile-bar');
  const edge=bar.getBoundingClientRect().bottom;
  const fragments=[...n.getClientRects()].filter(r=>r.width&&r.height);
  return n===document.activeElement&&n.matches(':focus-visible')&&fragments.length>0&&fragments.every(r=>r.top>=edge-.5&&r.bottom<=innerHeight+.5&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
 },league,{timeout:2300});
 // A genuine new keyboard input relinquishes the correction. Shift leaves
 // the current link focused. Record app scrollBy calls only AFTER the next
 // fixture-induced growth, not native browser scrolling or our own positioning.
 await p.keyboard.press('Shift');
 const cancelledGrowth=await p.evaluate(selector=>{
  const n=document.querySelector(selector),bar=document.querySelector('.mobile-bar');
  const before={edge:bar.getBoundingClientRect().bottom,top:n.getBoundingClientRect().top};
  bar.style.minHeight=(bar.getBoundingClientRect().height+40)+'px';
  window.scrollBy({top:n.getBoundingClientRect().top-before.top,behavior:'instant'});
  const after={edge:bar.getBoundingClientRect().bottom,top:n.getBoundingClientRect().top,
   focused:n===document.activeElement&&n.matches(':focus-visible')};
  const original=window.scrollBy,probe={calls:0,settled:false,original};
  window.__mediaGrowthCancellationProbe=probe;
  window.scrollBy=function(...args){probe.calls++;return Reflect.apply(original,this,args);};
  const observer=new ResizeObserver(()=>{
   if(bar.getBoundingClientRect().bottom<=before.edge+30)return;
   observer.disconnect();
   requestAnimationFrame(()=>requestAnimationFrame(()=>{probe.settled=true;}));
  });
  probe.observer=observer;observer.observe(bar,{box:'border-box'});
  return {before,after};
 },league);
 try{
  a.ok(cancelledGrowth.after.edge>cancelledGrowth.before.edge+30&&cancelledGrowth.after.top<cancelledGrowth.after.edge-4&&cancelledGrowth.after.focused,JSON.stringify(cancelledGrowth));
  await p.waitForFunction(()=>window.__mediaGrowthCancellationProbe?.settled===true,null,{timeout:2300});
  const negative=await p.evaluate(selector=>({calls:window.__mediaGrowthCancellationProbe.calls,
   focused:document.activeElement===document.querySelector(selector),hash:location.hash}),league);
  a.deepEqual(negative,{calls:0,focused:true,hash:'#page=media'},'trusted input cancels late sticky-growth correction');
 }finally{
  await p.evaluate(()=>{const probe=window.__mediaGrowthCancellationProbe;if(probe){probe.observer.disconnect();window.scrollBy=probe.original;delete window.__mediaGrowthCancellationProbe;}});
 }
 a.deepEqual(errors,[]);
 a.equal(new URL(p.url()).hash,'#page=media');
 console.log('PASS',engine,'plain media link at 568×320 and 200% text clears sticky header without changing route');
 await p.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
