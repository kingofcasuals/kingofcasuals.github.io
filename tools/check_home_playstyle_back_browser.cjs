'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const engine=process.env.GUIDE_BROWSER||'chromium';
const widths=process.env.GUIDE_TEST_WIDTHS?.split(',').map(Number)||[320,390,1920];
const opener='#page-overview .home-entry-actions a[href="#home-playstyle-paths"]';
(async()=>{for(const width of widths){
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const zoom of [100,200]){
  const p=await browser.newPage({viewport:{width,height:width===1920?1080:720},isMobile:width<400,hasTouch:width<400,
   reducedMotion:zoom===200?'reduce':'no-preference'});
  p.setDefaultTimeout(24000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(selector=>{
   window.scriptOpenerFocus=0;
   const focus=HTMLElement.prototype.focus;
   HTMLElement.prototype.focus=function(...args){
    if(this.matches(selector))window.scriptOpenerFocus++;
    return focus.apply(this,args);
   };
  },opener);
  const click=p.locator(opener),home=p.locator('#page-overview.active');
  const playstyle=p.locator('#page-classes.active #home-playstyle-paths');
  const heading=playstyle.getByRole('heading',{name:'Find a class by playstyle',exact:true});
  const hash=()=>new URL(p.url()).hash;
  const measure=()=>p.evaluate(()=>({y:scrollY,active:document.activeElement.id,h:history.length,w:document.documentElement.clientWidth,
   content:document.documentElement.scrollWidth,count:scriptOpenerFocus}));
  const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const visible=async loc=>p.waitForFunction(e=>{
   const r=e.getBoundingClientRect(),chrome=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
   return r.top>=chrome&&r.bottom<=innerHeight&&r.height>0&&e.contains(document.elementFromPoint(r.left+Math.min(12,r.width/2),r.top+r.height/2));
  },await loc.elementHandle());
  await p.goto(base,{waitUntil:'domcontentloaded'});await click.waitFor();
  if(zoom===200)await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  // Set a genuinely scrolled origin when possible; focus without altering it.
  await click.evaluate(e=>{
   const r=e.getBoundingClientRect(),y=Math.max(0,r.top+scrollY-0.53*innerHeight);
   scrollTo({top:y,behavior:'instant'});e.focus({preventScroll:true});
  });
  // Reuse the original visibility wait budget for a settled origin; do not assume
  // the first two rendered samples after text enlargement have stopped moving.
  await click.evaluate(e=>{
   const sample=()=>{
    const r=e.getBoundingClientRect(),chrome=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
     .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
    const hit=e.contains(document.elementFromPoint(r.left+Math.min(12,r.width/2),r.top+r.height/2));
    const marker=history.state?.homePlaystyleOrigin||history.state?.homePlaystyleVisit;
    return {y:scrollY,top:r.top,bottom:r.bottom,height:r.height,chrome,viewport:innerHeight,
     visualHeight:visualViewport?.height??null,visualTop:visualViewport?.offsetTop??null,
     hit,focused:document.activeElement===e,visible:r.top>=chrome&&r.bottom<=innerHeight&&r.height>0&&hit,
     home:location.hash==='',playstyle:location.hash==='#home-playstyle-paths',
     markerY:Number.isFinite(marker?.y)?marker.y:null,markerKey:Number.isInteger(marker?.key)?marker.key:null};
   };
   const witness={sample,key:null,samples:[],last:[]};
   window.__testHomePlaystyleOrigin=witness;
   // Passive bounded origin/return trace. Native methods retain receiver, arguments,
   // return value and original exception; the trace must never alter their behavior.
   const trace={events:[],installed:[],unavailable:[]},remove=[];
   const safeNode=node=>node===window?'window':node===document?'document':
    node===e?'opener':node?.id==='home-playstyle-paths'?'playstyle':
    ['BODY','HTML','MAIN','SUMMARY','A','DIV'].includes(node?.tagName)?node.tagName:'other';
   const marker=()=>{
    const s=history.state,o=s?.homePlaystyleOrigin,v=s?.homePlaystyleVisit,m=o||v;
    return {kind:o?'origin':v?'visit':null,key:Number.isInteger(m?.key)?m.key:null,
     y:Number.isFinite(m?.y)?m.y:null,document:m?.documentTime===performance.timeOrigin};
   };
   const record=(kind,extra={})=>{try{
    trace.events.push({kind,t:performance.now(),y:scrollY,home:location.hash==='',playstyle:location.hash==='#home-playstyle-paths',
     active:safeNode(document.activeElement),marker:marker(),...extra});
    if(trace.events.length>96)trace.events.shift();
   }catch{}};
   const numeric=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
   const describe=args=>{
    const first=args[0];
    if(first&&typeof first==='object'){
     const value=k=>Object.getOwnPropertyDescriptor(first,k)?.value;
     const choice=(k,allowed)=>allowed.includes(value(k))?value(k):null;
     return {top:numeric(value('top')),left:numeric(value('left')),behavior:choice('behavior',['auto','instant','smooth']),
      block:choice('block',['start','center','end','nearest']),inline:choice('inline',['start','center','end','nearest'])};
    }
    return {x:numeric(first),y:numeric(args[1]),align:typeof first==='boolean'?first:null};
   };
   const wrap=(owner,name)=>{
    const desc=Object.getOwnPropertyDescriptor(owner,name),original=owner[name];
    if(typeof original!=='function'||(desc&&(!('value' in desc)||(!desc.configurable&&!desc.writable)))){
     trace.unavailable.push(name);return;
    }
    const wrapped=function(...args){
     let before=null,details=null,target=null;
     try{before=scrollY;details=describe(args);target=safeNode(this);}catch{}
     try{return Reflect.apply(original,this,args);}
     finally{record(name,{before,details,target});}
    };
    try{
     Object.defineProperty(owner,name,desc?{...desc,value:wrapped}:{value:wrapped,configurable:true,writable:true,enumerable:false});
     trace.installed.push(name);
     remove.push(()=>{if(owner[name]!==wrapped)return;if(desc)Object.defineProperty(owner,name,desc);else delete owner[name];});
    }catch{trace.unavailable.push(name);}
   };
   wrap(window,'scrollTo');wrap(window,'scrollBy');wrap(Element.prototype,'scrollIntoView');
   for(const [target,type] of [[window,'scroll'],[window,'popstate'],[window,'hashchange'],[document,'focusin']]){
    const listener=ev=>record(type,{trusted:ev.isTrusted,target:safeNode(ev.target)});
    target.addEventListener(type,listener,{capture:true,passive:true});
    remove.push(()=>target.removeEventListener(type,listener,true));
   }
   witness.trace=trace;
   witness.cleanup=()=>{for(const stop of remove.reverse())try{stop();}catch{}};
   record('installed');
   e.addEventListener('keydown',ev=>{
    if(ev.isTrusted&&ev.key==='Enter'&&!ev.repeat)witness.key=sample();
   },{capture:true,passive:true,once:true});
  });
  let observed=null,origin=null,key=null,arrival=null,returned=null;
  try{
   await p.waitForFunction(()=>{
    const witness=window.__testHomePlaystyleOrigin;
    const s=witness.sample();
    witness.last=[...witness.last,s].slice(-3);
    if(!s.home||!s.focused||!s.visible){witness.samples=[];return false;}
    witness.samples=[...witness.samples,s].slice(-3);
    const span=field=>Math.max(...witness.samples.map(v=>v[field]))-Math.min(...witness.samples.map(v=>v[field]));
    return witness.samples.length===3&&span('y')<=2&&span('chrome')<=2;
   },null,{polling:'raf'});
   observed=await p.evaluate(()=>__testHomePlaystyleOrigin.samples);
   origin=await measure();
   assert.equal(origin.content,origin.w);
   if(zoom===200&&width<400)assert.ok(origin.y>30,'enlarged text exercises a nonzero Home return');
   assert.ok(observed.length===3&&observed.every(s=>s.home&&s.focused&&s.visible&&Math.abs(s.y-origin.y)<=2),'settled visible Home origin before Enter');
   await p.keyboard.press('Enter');
   await playstyle.waitFor();
   await visible(heading);
   assert.equal((await measure()).active,'home-playstyle-paths');
   assert.equal(hash(),'#home-playstyle-paths');
   assert.equal((await measure()).h,origin.h+1);
   ({key,arrival}=await p.evaluate(()=>({key:__testHomePlaystyleOrigin.key,arrival:__testHomePlaystyleOrigin.sample()})));
   assert.ok(key?.home&&key.focused&&key.visible&&Math.abs(key.y-origin.y)<=2,'trusted Enter uses the settled sampled Home origin');
   await p.goBack({waitUntil:'commit'});await home.waitFor();await settle();
   assert.equal(hash(),'');
   assert.equal(await click.evaluate(e=>e===document.activeElement),true);
   await visible(click);
   returned=await measure();
   assert.ok(Math.abs(returned.y-origin.y)<=2,'Back restores the previous Home viewport');
  }catch(error){
   let final=null,deadline;
   try{final=await Promise.race([p.evaluate(async()=>{
    const witness=window.__testHomePlaystyleOrigin;if(!witness)return null;
    try{
     const now=witness.sample(),frames=[];
     await new Promise(done=>{
      let frame,timer;const finish=()=>{clearTimeout(timer);cancelAnimationFrame(frame);done();};
      const sample=()=>{frames.push(witness.sample());if(frames.length===6)finish();else frame=requestAnimationFrame(sample);};
      timer=setTimeout(finish,650);frame=requestAnimationFrame(sample);
     });
     return {key:witness.key,last:witness.last,now,frames,trace:witness.trace};
    }finally{witness.cleanup();}
   }),new Promise(resolve=>{deadline=setTimeout(()=>resolve(null),1000);})]);}catch{}finally{clearTimeout(deadline);}
   console.error('HOME_PLAYSTYLE_RETURN_WITNESS',JSON.stringify({engine,width,zoom,observed,originY:origin?.y??null,key,arrival,returnedY:returned?.y??null,final}));
   throw error;
  }
  try{await p.evaluate(()=>window.__testHomePlaystyleOrigin?.cleanup?.());}catch{}
  await p.goForward({waitUntil:'commit'});await playstyle.waitFor();await visible(heading);
  assert.equal((await measure()).active,'home-playstyle-paths','Forward restores explicit keyboard landing');
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  assert.equal(await click.evaluate(e=>e===document.activeElement),true);
  const held=(await measure()).count;
  if(width<400)await click.tap();else await click.click();
  await playstyle.waitFor();await visible(heading);
  assert.equal(hash(),'#home-playstyle-paths');
  assert.equal((await measure()).active,'home-playstyle-paths','pointer landing focuses the same fully visible section');
  assert.equal(await p.evaluate(()=>history.state?.homePlaystyleVisit??null),null,'pointer arrival does not mint a keyboard history marker');
  await p.goBack({waitUntil:'commit'});await home.waitFor();await settle();
  assert.equal((await measure()).count,held,'pointer Back does not replay the prior keyboard focus marker');
  await p.goto(base+'?cold=1#home-playstyle-paths',{waitUntil:'domcontentloaded'});
  await playstyle.waitFor();
  assert.notEqual((await measure()).active,'home-playstyle-paths','cold fragment does not force keyboard focus');
  assert.equal((await measure()).count,0);
  console.log('PASS',engine,width,zoom,'playstyle keyboard landing, Home Back/Forward, preserved viewport and native pointer/cold controls');
  await p.close();
 }}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
