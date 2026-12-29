'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const watchActive=locator=>locator.evaluate(el=>{
 const r=el.getBoundingClientRect();
 return el===document.activeElement&&r.top>=-1&&r.bottom<=innerHeight+1&&
  el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
});
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [320,390,1440]){
  const touch=width<600,ctx=await b.newContext({viewport:{width,height:820},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
  let pause=null;
  try{
   await ctx.route('**/*',async r=>{
    if(!r.request().url().startsWith(base))return r.abort();
    if(pause&&r.request().url().includes('/views/p100.')){
     const gate=pause;pause=null;gate.enter();
     await gate.resume;
    }
    return r.continue();
   });
   await ctx.addInitScript(()=>{
    window.__homePatchFocusCalls=[];
    window.__homePatchFirstEnter=null;window.__homePatchEnterCount=0;
    // Passive, bounded trace for the first real keyboard round trip.
    // No layout queries or extra native input in these callbacks.
    const trace=[];let recording=false;
    const identity=el=>el?.id||el?.getAttribute?.('href')||el?.tagName||null;
    const sample=(type,target,trusted,extra={})=>{
     if(!recording)return;
     trace.push({type,t:performance.now(),trusted,hash:location.hash,y:scrollY,
      target:identity(target),active:identity(document.activeElement),...extra});
     if(trace.length>64)trace.shift();
    };
    const record=event=>{
     if(event.type==='keydown'&&event.isTrusted&&event.key==='Enter'&&event.target?.id==='hero-patch-action'){
      window.__homePatchEnterCount++;
      if(!window.__homePatchFirstEnter)window.__homePatchFirstEnter={
       y:scrollY,hash:location.hash,trusted:event.isTrusted,active:document.activeElement?.id,target:event.target.id
      };
      trace.length=0;recording=true;
     }
     if(!recording)return;
     const nav=event.type==='popstate'||event.type==='hashchange';
     sample(event.type,event.target,event.isTrusted,{
      ...(nav?{origin:history.state?.homePatchOrigin||null,visit:history.state?.homePatchVisit||null}:{}),
      ...(event.type==='hashchange'?{oldHash:new URL(event.oldURL).hash}:{}),
      ...(event.target===window.visualViewport?{vvY:visualViewport.pageTop,vvTop:visualViewport.offsetTop,vvHeight:visualViewport.height}:{})});
    };
    for(const type of ['keydown','click','popstate','hashchange','focusin','focusout','scroll'])
     window.addEventListener(type,record,{capture:true,passive:true});
    for(const type of ['scroll','resize'])window.visualViewport?.addEventListener(type,record,{passive:true});
    window.__homePatchPositionTrace=trace;
    const focus=HTMLElement.prototype.focus;
    HTMLElement.prototype.focus=function(...args){
     if(this.id==='hero-patch-action'||this.matches('#page-p100 > .sec-head:first-child h2')){
      window.__homePatchFocusCalls.push(this.id||'patch heading');
      sample('focus-call',this,null,{origin:history.state?.homePatchOrigin||null,visit:history.state?.homePatchVisit||null});
     }
     return focus.apply(this,args);
    };
   });
   const p=await ctx.newPage(),active=(page,selector)=>page.waitForFunction(sel=>document.activeElement.matches(sel),selector);
   p.setDefaultTimeout(12000);
   const home=p.locator('#page-overview.active'),cta=p.locator('#hero-patch-action'),patch=p.locator('#page-p100.active'),heading=patch.locator('.sec-head h2').first();
   const patchHeading='#page-p100.active > .sec-head:first-child h2';
   await p.goto(base,{waitUntil:'domcontentloaded'});await cta.waitFor();
   const destination=await cta.getAttribute('href');assert.match(destination,/^#patch=1\./);
   assert.equal(await cta.evaluate(el=>el.tagName),'A');
   await cta.focus();
   await cta.evaluate(el=>{const r=el.getBoundingClientRect();window.scrollTo({top:Math.max(110,scrollY+(r.top+r.bottom-innerHeight)/2),behavior:'instant'});});
   assert.ok(await watchActive(cta));
   // Playwright's RAF polling tests synchronous truthiness before resolving
   // the result. Return false until four consecutive actual samples agree.
   let settled;
   try{
    settled=await p.waitForFunction(()=>{
     const link=document.querySelector('#page-overview.active #hero-patch-action');
     const prior=window.__homePatchStableOrigin;
     const reset=()=>{window.__homePatchStableOrigin=null;return false;};
     if(!link||link!==document.activeElement||document.readyState!=='complete'||document.fonts.status!=='loaded'||scrollY<100)return reset();
     const r=link.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     if(!r.width||!r.height||r.top<top||r.bottom>innerHeight||!link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))return reset();
     const current={y:scrollY,hash:location.hash,historySize:history.length,rect:[r.top,r.bottom,r.left,r.right],top,frames:1};
     if(prior&&current.hash===prior.hash&&current.historySize===prior.historySize&&
        Math.abs(current.y-prior.y)<=.5&&Math.abs(current.top-prior.top)<=.5&&
        current.rect.every((v,i)=>Math.abs(v-prior.rect[i])<=.5)){
      // Compare every sample to the same first frame, not a slowly drifting chain.
      prior.frames++;
      return prior.frames>=4?current:false;
     }
     window.__homePatchStableOrigin=current;
     return false;
    });
   }catch(error){
    try{
     console.error('Home patch origin readiness failed',JSON.stringify({engine,width,position:await p.evaluate(()=>{
      const link=document.getElementById('hero-patch-action'),r=link?.getBoundingClientRect();
      return {hash:location.hash,y:scrollY,rect:r?.toJSON(),active:document.activeElement?.id,
       hit:!!(r&&link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))),
       readyState:document.readyState,fonts:document.fonts.status,viewport:[innerWidth,innerHeight],
       scrollHeight:document.documentElement.scrollHeight,lastSample:window.__homePatchStableOrigin};
     })}));
    }catch(diagnosticError){console.error('Home patch readiness diagnostic unavailable',String(diagnosticError));}
    throw error;
   }
   const priorPosition=await settled.jsonValue();
   assert.ok(priorPosition&&typeof priorPosition==='object'&&Number.isFinite(priorPosition.y),JSON.stringify({priorPosition}));
   const {y:previousY,hash:previousHash,historySize}=priorPosition;
   assert.ok(previousY>=100,'exercise restoration to a nonzero prior position');
   // The CTA already owns focus. Send one genuine native Enter without a
   // locator's additional focus preparation or scroll before key dispatch.
   await p.keyboard.press('Enter');
   await settled.dispose();
   const {activation,activationCount}=await p.evaluate(()=>({activation:window.__homePatchFirstEnter,activationCount:window.__homePatchEnterCount}));
   assert.equal(activationCount,1,'one trusted CTA Enter before any later action');
   assert.deepEqual([activation?.trusted,activation?.hash,activation?.active,activation?.target],
    [true,previousHash,'hero-patch-action','hero-patch-action'],'exact trusted native activation at the settled origin');
   assert.ok(Math.abs(activation.y-previousY)<=2,JSON.stringify({previousY,activation}));
   await p.waitForURL(base+destination);await active(p,patchHeading);
   assert.ok(await watchActive(heading),'keyboard destination is in view and not under the sticky bar');
   assert.equal(await p.locator('#ver-p100').inputValue(),destination.slice('#patch='.length));
   assert.equal(await p.evaluate(()=>history.length),historySize+1);
   const tip=p.locator('#skill-synergy-picker');
   const summary=tip.locator(':scope > summary');
   if(await tip.getAttribute('open')===null)await summary.press('Enter');
   assert.notEqual(await tip.getAttribute('open'),null);
   await p.locator('#search-p100').fill('Feeding Frenzy');
   await p.locator('#container-p100 [data-eid]').first().waitFor({state:'attached'});
   await p.goBack();await home.waitFor();await active(p,'#hero-patch-action');
   try{
   await p.waitForFunction(y=>Math.abs(window.scrollY-y)<=2,previousY);
   }catch(error){
    try{
     const diagnostic=await p.evaluate(()=>{
      const rect=e=>e?.getBoundingClientRect().toJSON()||null;
      const cta=document.getElementById('hero-patch-action'),box=cta?.getBoundingClientRect();
      const hit=box&&document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
      const vv=window.visualViewport;
      const active=document.activeElement;
      return {trace:window.__homePatchPositionTrace,calls:window.__homePatchFocusCalls,
       hash:location.hash,y:scrollY,length:history.length,documentTime:performance.timeOrigin,
       origin:history.state?.homePatchOrigin||null,visit:history.state?.homePatchVisit||null,
       cta:rect(cta),active:active?.id||active?.tagName,activeRect:rect(active),
       hit:{id:hit?.id||null,tag:hit?.tagName||null,withinCTA:!!cta?.contains(hit)},
       bars:[...document.querySelectorAll('.mobile-bar,.top-chrome')].map(el=>({rect:rect(el),position:getComputedStyle(el).position})),
       viewport:{width:innerWidth,height:innerHeight,scrollHeight:document.documentElement.scrollHeight,
        visualHeight:vv?.height,visualTop:vv?.offsetTop,visualY:vv?.pageTop}};
     });
     console.error('Home patch Back position timeout',JSON.stringify({engine,width,previousY,destination,historySize,diagnostic}));
    }catch(diagnosticError){console.error('Home patch Back diagnostic unavailable',String(diagnosticError));}
    throw error;
   }
   assert.ok(await watchActive(cta),'Back restores the original visible CTA, not just the page');
   await p.goForward();await patch.waitFor();await active(p,patchHeading);
   assert.ok(await watchActive(heading));
   assert.notEqual(await tip.getAttribute('open'),null,'Forward preserves open patch disclosure');
   assert.equal(await p.locator('#search-p100').inputValue(),'Feeding Frenzy','Forward preserves live filter state');
   assert.equal(await p.evaluate(()=>history.length),historySize+1);
   await p.goBack();await active(p,'#hero-patch-action');
   // The surviving Home marker is not authorized to restore focus for a
   // subsequent pointer visit to the identical URL.
   await p.evaluate(()=>{window.__homePatchFocusCalls.length=0});
   if(touch)await cta.tap();else await cta.click();
   await patch.waitFor();
   assert.equal(await heading.evaluate(el=>el===document.activeElement),false,'pointer activation doesn’t move focus to the heading');
   await p.goBack();await home.waitFor();
   assert.deepEqual(await p.evaluate(()=>window.__homePatchFocusCalls),[],
    'pointer Back leaves focus restoration to the browser, not the stale keyboard marker');
   await p.close();

   const cold=await ctx.newPage();
   await cold.goto(base+destination,{waitUntil:'domcontentloaded'});
   await cold.locator('#page-p100.active').waitFor();
   assert.equal(await cold.locator(patchHeading).evaluate(el=>el===document.activeElement),false,'direct URL preserves native startup focus');
   await cold.close();

   const delayed=await ctx.newPage();
   await delayed.goto(base,{waitUntil:'domcontentloaded'});await delayed.locator('#hero-patch-action').waitFor();
   let enter,resume;const entered=new Promise(resolve=>{enter=resolve;});
   const pending=new Promise(resolve=>{resume=resolve;});
   pause={enter,resume:pending};
   await delayed.locator('#hero-patch-action').press('Enter');
   await entered;
   try{await delayed.locator('#home-build-query').focus();}
   finally{resume();}
   await delayed.locator('#page-p100.active').waitFor();
   assert.equal(await delayed.locator(patchHeading).evaluate(el=>el===document.activeElement),false,'leaving the CTA while the new view loads cancels the handoff');
   await delayed.close();
   console.log('PASS',engine,width,'keyboard heading, Back focus/position, Forward disclosure/query, pointer + cold + delayed-focus negatives');
  }finally{await ctx.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
