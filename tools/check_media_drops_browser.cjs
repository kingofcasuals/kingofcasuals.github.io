'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const settle=p=>p.evaluate(async()=>{
 await document.fonts.ready;
 await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));
});
async function arrival(p,width,phase){
 const target=p.locator('#page-tips.active #original-launch-reference[open] #twitch-drops');
 await target.waitFor();
 await settle(p);
 const state=await target.evaluate(t=>{
  const top=t.getBoundingClientRect().top;
  const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
  return {top,header,height:innerHeight,hash:location.hash,focus:document.activeElement===t,
   count:document.querySelectorAll('#twitch-drops').length,plan:document.getElementById('launch-plan').open};
 });
 console.log(engine,width,phase,state);
 assert.equal(state.hash,'#twitch-drops');
 assert.equal(state.count,1);
 assert.equal(state.plan,false);
 assert.ok(state.focus&&state.top>=state.header-.5&&state.top<state.height-40);
 assert.match(await target.innerText(),/Caged Hatchling.*Dec 11.*Dec 19.*Bell Shrine.*Dec 26.*claim each reward/s);
 assert.equal(await target.locator('a').getAttribute('href'),'https://www.twitch.tv/drops/inventory');
 assert.equal(await p.locator('#original-launch-reference a[href="https://pathofexile2.com/community/post/995"]').count(),1);
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height] of [[320,568],[390,844],[1363,936],[1920,1080]]){
   const p=await browser.newPage({viewport:{width,height},isMobile:width<500&&engine!=='firefox',hasTouch:width<500,reducedMotion:width===390||width===1363?'no-preference':'reduce'});
   p.setDefaultTimeout(8000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=media');
   const link=p.getByRole('link',{name:'Twitch Drops dates and how to claim →',exact:true});
   const pos=()=>link.evaluate(a=>({left:a.closest('.media-strip').scrollLeft,y:scrollY,focused:document.activeElement===a,origin:performance.timeOrigin}));
   await link.evaluate(a=>{a.scrollIntoView({block:'center',inline:'center',behavior:'instant'});a.focus({preventScroll:true});});
   await settle(p);
   const before=await pos();
   if(width<500)assert.ok(before.left>100);
   await p.keyboard.press('Enter');
   await arrival(p,width,'keyboard');
   await p.goBack();
   await link.waitFor();await settle(p);
   if(width===390)await p.waitForTimeout(350);
   const after=await pos();
   assert.equal(new URL(p.url()).hash,'#page=media');
   assert.equal(after.origin,before.origin);
   assert.ok(after.focused&&Math.abs(after.left-before.left)<3&&Math.abs(after.y-before.y)<3,JSON.stringify({before,after}));
   await p.goForward();
   await arrival(p,width,'forward');
   if(width===1363){
    // The original native Forward already passed unchanged. A second genuine
    // Forward replays late movement within the finite arrival-settlement owner.
    await p.goBack();await link.waitFor();await settle(p);
    const desktopBack=await pos();
    assert.ok(desktopBack.focused&&Math.abs(desktopBack.left-before.left)<3&&Math.abs(desktopBack.y-before.y)<3,JSON.stringify({before,desktopBack}));
    await p.evaluate(()=>{
     const state={trusted:false,settled:false,clip:null};
     window.__desktopDropsProbe=state;
     const capture=event=>{
      const target=event.target;
      if(target?.id!=='twitch-drops')return;
      document.removeEventListener('focusin',capture,true);
      // The app has its original instant alignment and two RAFs. On the
      // third actual frame, create a genuine late document scroll.
      requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
       const bar=document.querySelector('.top-chrome'),edge=bar.getBoundingClientRect().bottom;
       const before=target.getBoundingClientRect().top;
       const onScroll=event=>{
        if(!event.isTrusted||event.target!==document)return;
        document.removeEventListener('scroll',onScroll,true);
        state.trusted=true;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{state.settled=true;}));
       };
       state.listener=onScroll;
       document.addEventListener('scroll',onScroll,{capture:true,passive:true});
       window.scrollBy({top:before-edge+27,behavior:'instant'});
       state.clip={before,edge,after:{top:target.getBoundingClientRect().top,edge:bar.getBoundingClientRect().bottom,
        focus:document.activeElement===target,hash:location.hash}};
      })));
     };
     state.capture=capture;document.addEventListener('focusin',capture,{capture:true,passive:true});
    });
    await p.goForward();
    const cleanup=()=>p.evaluate(()=>{const state=window.__desktopDropsProbe;if(state){
     if(state.listener)document.removeEventListener('scroll',state.listener,true);
     if(state.capture)document.removeEventListener('focusin',state.capture,true);
     if(state.original)window.scrollBy=state.original;
     delete window.__desktopDropsProbe;
    }});
    try{
     await p.waitForFunction(()=>window.__desktopDropsProbe?.trusted===true&&window.__desktopDropsProbe?.settled===true);
     const late=await p.evaluate(()=>window.__desktopDropsProbe.clip);
     assert.ok(late.before>=late.edge-.5&&late.after.top<late.after.edge-4&&late.after.focus&&late.after.hash==='#twitch-drops',JSON.stringify(late));
     await arrival(p,width,'forward-late-desktop-scroll');
    }finally{await cleanup();}
    // After real input, a later scroll must not be chased by a stale owner.
    await p.keyboard.press('Shift');
    const cancelled=await p.evaluate(()=>{
     const target=document.getElementById('twitch-drops'),bar=document.querySelector('.top-chrome');
     const edge=bar.getBoundingClientRect().bottom,before=target.getBoundingClientRect().top;
     const state={trusted:false,settled:false,calls:0,original:window.scrollBy};
     window.__desktopDropsProbe=state;
     const onScroll=event=>{
      if(!event.isTrusted||event.target!==document)return;
      document.removeEventListener('scroll',onScroll,true);
      state.trusted=true;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{state.settled=true;}));
     };
     state.listener=onScroll;document.addEventListener('scroll',onScroll,{capture:true,passive:true});
     window.scrollBy({top:before-edge+27,behavior:'instant'});
     const after={top:target.getBoundingClientRect().top,edge:bar.getBoundingClientRect().bottom,
      focus:document.activeElement===target,hash:location.hash};
     window.scrollBy=function(...args){state.calls++;return Reflect.apply(state.original,this,args);};
     return {before,edge,after};
    });
    try{
     assert.ok(cancelled.before>=cancelled.edge-.5&&cancelled.after.top<cancelled.after.edge-4&&cancelled.after.focus&&cancelled.after.hash==='#twitch-drops',JSON.stringify(cancelled));
     await p.waitForFunction(()=>window.__desktopDropsProbe?.trusted===true&&window.__desktopDropsProbe?.settled===true);
     const negative=await p.evaluate(()=>({calls:window.__desktopDropsProbe.calls,
      focused:document.activeElement===document.getElementById('twitch-drops'),hash:location.hash}));
     assert.deepEqual(negative,{calls:0,focused:true,hash:'#twitch-drops'},'trusted input cancels desktop fragment correction');
    }finally{await cleanup();}
   }
   if(width===390){
    // Replay the measured failure shape without changing the original arrival:
    // an actual mobile bar grows over the still-focused fragment's old top.
    const grow=probe=>p.evaluate(probe=>{
     const target=document.getElementById('twitch-drops'),bar=document.querySelector('.mobile-bar');
     const before={edge:bar.getBoundingClientRect().bottom,top:target.getBoundingClientRect().top};
     if(!probe){
      // Passive, bounded trace for this exact late-growth witness only.
      // Keep the original positioning and arrival assertion unchanged.
      const trace={ring:[],stage:'fixture-growth',oldBy:window.scrollBy,oldTo:window.scrollTo,stop:new AbortController()};
      const record=(kind,extra={})=>{
       try{
        trace.ring.push({kind,t:Math.round(performance.now()*100)/100,y:scrollY,hash:location.hash,
         active:document.activeElement?.id||document.activeElement?.tagName||null,
         barVar:document.documentElement.style.getPropertyValue('--mobile-bar-height'),...extra});
        if(trace.ring.length>32)trace.ring.shift();
       }catch{/* Diagnostic only. */}
      };
      const geometry=()=>{
       const r=target.getBoundingClientRect(),b=bar.getBoundingClientRect(),v=window.visualViewport;
       return {top:r.top,bottom:r.bottom,docTop:r.top+scrollY,bar:{top:b.top,bottom:b.bottom,height:b.height,client:bar.clientHeight},
        viewport:{height:innerHeight,visual:v&&{height:v.height,offsetTop:v.offsetTop,scale:v.scale}},
        edge:Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
         .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom)),
        focused:document.activeElement===target};
      };
      trace.geometry=geometry;trace.record=record;
      const formatArgs=args=>args.map(a=>typeof a==='object'&&a?{top:a.top??null,left:a.left??null,behavior:a.behavior??null}:typeof a==='number'?a:typeof a);
      const wrap=(kind,original)=>function(...args){
       try{record(kind+'-before',{stage:trace.stage,args:formatArgs(args)});}catch{}
       try{return Reflect.apply(original,this,args);}
       finally{try{record(kind+'-after',{stage:trace.stage});}catch{}}
      };
      window.__dropsLateGrowthTrace=trace;
      window.scrollBy=wrap('scrollBy',trace.oldBy);window.scrollTo=wrap('scrollTo',trace.oldTo);
      for(const type of ['scroll','resize','focusin','focusout','keydown','pointerdown','wheel','touchstart','hashchange','popstate'])
       window.addEventListener(type,event=>record(type,{trusted:event.isTrusted,
        target:event.target?.id||event.target?.tagName||null,key:type==='keydown'&&event.key==='Shift'?'Shift':null}),
        {capture:true,passive:true,signal:trace.stop.signal});
      if(typeof ResizeObserver==='function'){
       trace.observer=new ResizeObserver(entries=>{for(const e of entries){
        const b=e.borderBoxSize?.[0]||e.borderBoxSize;
        record('bar-resize',{borderHeight:b?.blockSize??null,contentHeight:e.contentRect.height});
       }});
       trace.observer.observe(bar,{box:'border-box'});
      }
      trace.before=geometry();record('before-growth',trace.before);
     }
     bar.style.minHeight=(bar.getBoundingClientRect().height+40)+'px';
     window.scrollBy({top:target.getBoundingClientRect().top-before.top,behavior:'instant'});
     const after={edge:bar.getBoundingClientRect().bottom,top:target.getBoundingClientRect().top,
      focused:document.activeElement===target,hash:location.hash};
     if(!probe&&window.__dropsLateGrowthTrace){
      const trace=window.__dropsLateGrowthTrace;
      trace.stage='after-fixture';
      trace.after=trace.geometry();trace.record('after-growth',trace.after);
      let frames=0;
      const frame=()=>{
       if(trace.stop.signal.aborted)return;
       trace.record('native-frame',{frame:++frames,...trace.geometry()});
       if(frames<5)requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
     }
     if(probe){
      // Observe only app calls after the explicit fixture positioning.
      const original=window.scrollBy,state={calls:0,settled:false,original};
      window.__dropsGrowthProbe=state;
      window.scrollBy=function(...args){state.calls++;return Reflect.apply(original,this,args);};
      const observer=new ResizeObserver(()=>{
       if(bar.getBoundingClientRect().bottom<=before.edge+30)return;
       observer.disconnect();
       requestAnimationFrame(()=>requestAnimationFrame(()=>{state.settled=true;}));
      });
      state.observer=observer;observer.observe(bar,{box:'border-box'});
     }
     return {before,after};
    },probe);
    let growth;
    try{
     growth=await grow(false);
     assert.ok(growth.after.edge>growth.before.edge+30&&growth.after.top<growth.after.edge-4&&growth.after.focused&&growth.after.hash==='#twitch-drops',JSON.stringify(growth));
     await arrival(p,width,'forward-late-growth');
    }catch(error){
     try{
      const witness=await Promise.race([p.evaluate(()=>{
       const trace=window.__dropsLateGrowthTrace;
       return trace?{before:trace.before,after:trace.after,final:trace.geometry(),events:trace.ring.slice(-32)}:{diagnosticError:'no growth trace'};
      }),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
      console.error('Drops late growth diagnostic',JSON.stringify({engine,width,growth,witness}));
     }catch(diagnosticError){console.error('Drops late growth diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
     throw error;
    }finally{
     await p.evaluate(()=>{
      const trace=window.__dropsLateGrowthTrace;
      if(trace){trace.stop.abort();trace.observer?.disconnect();window.scrollBy=trace.oldBy;window.scrollTo=trace.oldTo;delete window.__dropsLateGrowthTrace;}
     }).catch(()=>{/* Preserve the original assertion if the page is gone. */});
    }
    // Genuine next keyboard input relinquishes this exact fragment owner.
    await p.keyboard.press('Shift');
    const cancelled=await grow(true);
    try{
     assert.ok(cancelled.after.edge>cancelled.before.edge+30&&cancelled.after.top<cancelled.after.edge-4&&cancelled.after.focused&&cancelled.after.hash==='#twitch-drops',JSON.stringify(cancelled));
     await p.waitForFunction(()=>window.__dropsGrowthProbe?.settled===true);
     const negative=await p.evaluate(()=>({calls:window.__dropsGrowthProbe.calls,
      focused:document.activeElement===document.getElementById('twitch-drops'),hash:location.hash}));
     assert.deepEqual(negative,{calls:0,focused:true,hash:'#twitch-drops'},'trusted input cancels Drops header correction');
    }finally{
     await p.evaluate(()=>{const state=window.__dropsGrowthProbe;if(state){state.observer.disconnect();window.scrollBy=state.original;delete window.__dropsGrowthProbe;}});
    }
   }
   await p.goto('about:blank');
   await p.goto(base+'#twitch-drops');
   await arrival(p,width,'cold');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
