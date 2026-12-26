'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const {createServer}=require('node:http');
const {observeNativePopup}=require('./native_popup_observer.cjs');
const full=engine==='chromium'&&process.env.GUIDE_NATIVE_CHROMIUM_MODE==='full';
const fenceNativeExternal=engine==='chromium'&&!full;
const launch=()=>browser.launch(full?{channel:'chromium',headless:true}:{executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
(async()=>{
 const b=await launch();
 console.log('Native browser comparator',engine,full?'full':'default',b.version());
 const nativeServer=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url==='/opener')res.end('<!doctype html><a href="/target#native-target">Open native control</a>');
  else if(req.url==='/fragment-control')res.end('<!doctype html><a href="#native-target">Open native fragment control</a><h1 id="native-target">Native fragment control</h1>');
  else if(req.url==='/target')res.end('<!doctype html><h1 id="native-target">Native control</h1>');
  else{res.statusCode=404;res.end('Not found');}
 });
 let suiteFailure;
 const nativeCaseFailures=[];
 try{
  await new Promise((resolve,reject)=>{nativeServer.once('error',reject);nativeServer.listen(0,'127.0.0.1',resolve);});
  const nativeBase='http://127.0.0.1:'+nativeServer.address().port;
  for(const [width,height] of [[320,700],[1920,1080]]){
   const ctx=await b.newContext({viewport:{width,height},hasTouch:width===320,reducedMotion:'reduce'});
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();
   const classes='#page-classes.active', history='#page-p100.active';
   const opener=p.locator(classes+' #classes-browse-patch-history');
   const heading=p.locator(history+' .sec-head h2').first();
   const owned=loc=>loc.evaluate(el=>document.activeElement===el);
   const waitFocus=async selector=>{
    try{return await p.waitForFunction(s=>document.activeElement?.matches(s),selector);}
    catch(error){
     const receipt=await p.evaluate(()=>({hash:location.hash,scrollY,timeOrigin:performance.timeOrigin,
      documentId:typeof classesPatchHistoryDocumentId==='string'?classesPatchHistoryDocumentId:null,
      shown:typeof classesPatchHistoryShown==='number'?classesPatchHistoryShown:null,
      origin:history.state?.classesPatchHistoryOrigin??null,landing:history.state?.classesPatchHistoryLanding??null,
      active:document.activeElement?.id||document.activeElement?.tagName,
      page:document.querySelector('.page-view.active')?.id})).catch(()=>null);
     console.error('Classes keyboard focus failure',JSON.stringify({engine,width,height,selector,receipt}));throw error;
    }
   };
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   for(const hash of ['#home-playstyle-paths','#page=classes']){
    await p.goto('about:blank');
    await p.goto(base+hash);
    await opener.waitFor();
    A.equal(await opener.getAttribute('href'),'#page=p100');
    A.equal(await opener.innerText(),'Browse patch history');
    A.equal(await owned(opener),false,'cold Classes cannot replay keyboard focus');
    await opener.scrollIntoViewIfNeeded();
    const before=await p.evaluate(()=>scrollY);
    await opener.press('Enter'); await heading.waitFor();
    A.equal(new URL(p.url()).hash,'#page=p100');
    await waitFocus(history+' .sec-head h2');
    await p.goBack(); await opener.waitFor(); await waitFocus(classes+' #classes-browse-patch-history');
    A.equal(new URL(p.url()).hash,hash);
    const after=await p.evaluate(()=>scrollY);
    A.ok(Math.abs(after-before)<=2,`scroll drift ${before} to ${after}`);
    await p.goForward();await heading.waitFor();await waitFocus(history+' .sec-head h2');
    await p.goBack();await opener.waitFor();await waitFocus(classes+' #classes-browse-patch-history');
    // A modified click gets a focused, fresh page, independent of the Back/Forward
    // sequence above. Both entry routes and both viewports still require a real tab.
    const nativeClick=async (clickContext,clickPage,link,expected,kind)=>{
      await link.waitFor();
      await clickPage.bringToFront();
      const origin=clickPage.url();
      const depth=await clickPage.evaluate(()=>history.length);
      const resolved=await link.evaluate(el=>el.href);
      const observer=observeNativePopup(clickContext,clickPage,expected);
      let selectedTab;
      const actualClick=()=>link.evaluate(el=>{
       const e=el.__guideFixtureClick;
       return e&&{trusted:e.isTrusted,modified:e.ctrlKey||e.metaKey,button:e.button,prevented:e.defaultPrevented};
      });
      try{
       await link.evaluate(el=>{
        el.__guideFixtureClick=null;
        el.addEventListener('click',e=>{el.__guideFixtureClick=e;},{once:true});
       });
       const [tab]=await Promise.all([
        clickContext.waitForEvent('page'),
        link.click({modifiers:['ControlOrMeta']})
       ]);
       selectedTab=tab;
       // Neither popup navigation is intercepted. Require the painted destination
       // after bringing the real new tab to the foreground.
       await tab.bringToFront();
       await tab.waitForURL(expected,{waitUntil:'commit'});
       const destination=kind==='Classes'?history+' .sec-head h2':'#native-target';
       await tab.locator(destination).first().waitFor({state:'visible'});
       A.equal(tab.url(),expected);
       A.deepEqual(await actualClick(),{trusted:true,modified:true,button:0,prevented:false});
       A.equal(clickPage.url(),origin);
       A.equal(await clickPage.evaluate(()=>history.length),depth);
       A.equal(await tab.evaluate(()=>history.state?.classesPatchHistoryLanding??null),null);
       // Report the actual terminal and exact child commit evidence as well as
       // the assertion. A size-matched inert page cannot stand in for the guide.
       if(kind!=='Classes')await tab.waitForLoadState('load');
       console.log('Native popup evidence',kind,JSON.stringify(observer.snapshot(tab)));
       await tab.close();
      }catch(error){
       const observed=await actualClick().catch(()=>null);
       const laterDepth=await clickPage.evaluate(()=>history.length).catch(()=>null);
       const emitted=await link.evaluate(el=>{const e=el.__guideFixtureClick;return {href:el.href,type:e?.pointerType,ctrl:e?.ctrlKey,meta:e?.metaKey,alt:e?.altKey,shift:e?.shiftKey};}).catch(()=>null);
       console.error('Native opener inputs',JSON.stringify(emitted));
       throw new Error(`Native ${kind} link: ${engine} ${width}x${height} ${hash}; expected ${expected}; resolved ${resolved}; origin ${origin} -> ${clickPage.url()}; depth ${depth} -> ${laterDepth}; clicks ${JSON.stringify(observed)}; pages ${JSON.stringify(clickContext.pages().map(page=>[observer.pageId(page),page.url()]))}; navigation trace ${JSON.stringify(observer.snapshot(selectedTab))}`,{cause:error});
      }finally{
       observer.close();
      }
     };
    const isolated=async (fn)=>{
     // Native modified-click is a browser-level action. Use an independent
     // process so the prior control tab or another viewport cannot affect it.
     const clickBrowser=await launch();
     let clickContext,failure;
     try{
      clickContext=await clickBrowser.newContext({viewport:{width,height},hasTouch:width===320,reducedMotion:'reduce'});
      await fn(clickContext,await clickContext.newPage());
     }catch(error){failure=error;}
     finally{
      try{if(clickContext)await clickContext.close();}
      catch(error){console.error('Native popup context cleanup',error);if(!failure)failure=error;}
      try{await clickBrowser.close();}
      catch(error){console.error('Native popup browser cleanup',error);if(!failure)failure=error;}
     }
     if(failure)throw failure;
    };
    let realFailure,controlFailure;
    try{
     await isolated(async (context,page)=>{
      // Hosted external-only versus continue-all comparison implicated remote traffic.
      // Keep real same-origin HTML and resources, native activation and the
      // exact selected child assertions; full Chromium separately runs unfenced.
      if(fenceNativeExternal){
       const previewOrigin=new URL(base).origin;
       await context.route('**/*',route=>new URL(route.request().url()).origin===previewOrigin?route.continue():route.abort());
      }
      await page.goto(base+hash);
      const clickOpener=page.locator(classes+' #classes-browse-patch-history');
      A.equal(await clickOpener.getAttribute('href'),'#page=p100');
      await nativeClick(context,page,clickOpener,base+'#page=p100','Classes');
     });
    }catch(error){realFailure=error;console.error('Native Classes exact failure receipt',error.message,'Original cause:',error.cause?.stack||error.cause?.message||'');}
    // Even when the real case fails, run the controls in fresh contexts. Never
    // replace its original error with a control result or cleanup exception.
    const controls=[
     [nativeBase+'/opener',nativeBase+'/target#native-target','Open native control','browser-control'],
     [nativeBase+'/fragment-control#origin',nativeBase+'/fragment-control#native-target','Open native fragment control','fragment-control']
    ];
    if(process.env.GUIDE_NATIVE_POPUP_CONTROLS==='1'){
     for(const [file,kind] of [['__fixture_native_small__.html','same-server-small'],['__fixture_guide_size_control__.html','same-server-guide-size']]){
      controls.push([base+file+'#origin',base+file+'#native-target','Open native fragment control',kind]);
     }
    }else console.log('Same-server controls require the disposable preview created by prepare_native_popup_preview.py');
    for(const [origin,expected,label,kind] of controls){
     try{
      await isolated(async (context,page)=>{
       await page.goto(origin);
       await nativeClick(context,page,page.getByRole('link',{name:label,exact:true}),expected,kind);
      });
     }catch(error){console.error('Native diagnostic control failed',kind,error);if(!kind.startsWith('same-server-'))controlFailure??=error;}
    }
    console.log('Native Classes case',engine,full?'full':engine==='chromium'?'shell':engine,fenceNativeExternal?'external-only':'unrouted',width,height,hash,realFailure?'FAIL':'PASS');
    if(realFailure)nativeCaseFailures.push(new Error('Native Classes '+engine+' '+width+'x'+height+' '+hash,{cause:realFailure}));
    if(controlFailure)nativeCaseFailures.push(new Error('Native control '+engine+' '+width+'x'+height+' '+hash,{cause:controlFailure}));
    await opener.click();await heading.waitFor();await settle();
    A.equal(await owned(heading),false,'pointer should not move focus to the History heading');
    await p.goBack();await opener.waitFor();await settle();
    A.equal(await owned(opener),false,'pointer visit must not replay prior keyboard focus');
   }
   await p.goto('about:blank');await p.goto(base+'#page=p100');await heading.waitFor();await settle();
   A.equal(await owned(heading),false,'cold History cannot replay keyboard focus');
   await p.goto(base+'#page=tips');
   const tips=p.locator('#page-tips.active #tips-old-build-patch-history');
   await tips.waitFor();await tips.scrollIntoViewIfNeeded();
   const tipAt=await p.evaluate(()=>scrollY);
   await tips.press('Enter');await heading.waitFor();await waitFocus(history+' .sec-head h2');
   const pages=p.locator('#mobile-pages-toggle');
   if(await pages.isVisible()){
    await pages.click();await p.locator('#sidebar button[data-page=classes]').click();
   }else await p.locator('nav.page-tabs-bar button[data-page=classes]').click();
   await opener.waitFor();
   A.equal(await p.evaluate(()=>history.state?.classesPatchHistoryLanding??null),null,'Ordinary Pages navigation must not inherit the older visit');
   await opener.press('Enter');await heading.waitFor();await waitFocus(history+' .sec-head h2');
   await p.goBack();await opener.waitFor();await waitFocus(classes+' #classes-browse-patch-history');
   await p.goBack();await heading.waitFor();await settle();
   A.equal(await owned(heading),false,'Back into an older History entry should not force heading focus');
   await p.goBack();await tips.waitFor();await waitFocus('#page-tips.active #tips-old-build-patch-history');
   A.ok(Math.abs((await p.evaluate(()=>scrollY))-tipAt)<=2,'Earlier Tips visit retains its own scroll position');
   await p.goForward();await heading.waitFor();await waitFocus(history+' .sec-head h2');
   await p.goForward();await opener.waitFor();
   await p.goForward();await heading.waitFor();await waitFocus(history+' .sec-head h2');
   // An actual same-document clock rounding change must not invalidate the paired visit.
   // Keep every preceding natural-history, pointer, cold and modified-click case.
   if(width===320){
    await p.goto('about:blank');await p.goto(base+'#page=classes');await opener.waitFor();
    A.equal(await owned(opener),false);
    const stamp=await p.evaluate(()=>{
     const clock=performance.timeOrigin;
     window.__classesPatchHistoryClock=clock;
     Object.defineProperty(performance,'timeOrigin',{configurable:true,get:()=>window.__classesPatchHistoryClock});
     return {clock,documentId:classesPatchHistoryDocumentId};
    });
    await opener.scrollIntoViewIfNeeded();
    const y=await p.evaluate(()=>scrollY);
    await opener.press('Enter');await heading.waitFor();await waitFocus(history+' .sec-head h2');
    const landing=await p.evaluate(()=>history.state?.classesPatchHistoryLanding);
    A.equal(landing.documentId,stamp.documentId);
    A.ok(Number.isInteger(landing.visit));
    await p.evaluate(()=>window.__classesPatchHistoryClock+=1);
    A.equal(await p.evaluate(()=>performance.timeOrigin),stamp.clock+1);
    await p.goBack();await opener.waitFor();await waitFocus(classes+' #classes-browse-patch-history');
    A.equal(new URL(p.url()).hash,'#page=classes');
    A.ok(Math.abs((await p.evaluate(()=>scrollY))-y)<=2,'Clock drift keeps exact Classes scroll origin');
    const origin=await p.evaluate(()=>history.state?.classesPatchHistoryOrigin);
    A.equal(origin.documentId,stamp.documentId);A.equal(origin.visit,landing.visit);
    await p.goForward();await heading.waitFor();await waitFocus(history+' .sec-head h2');
    A.equal(await p.evaluate(()=>performance.timeOrigin),stamp.clock+1);
    // Reload is a distinct document: its old history marker cannot replay focus.
    await p.reload();await heading.waitFor();await settle();
    A.notEqual(await p.evaluate(()=>classesPatchHistoryDocumentId),stamp.documentId);
    A.equal(await p.evaluate(()=>classesPatchHistoryShown),0,'Reload cannot adopt the old paired visit');
    console.log('PASS',engine,width,'Classes paired visit survives 1ms same-document clock drift; reload rejects old ownership');
   }
   await ctx.close();
   console.log('Completed',engine,width,'keyboard Back/Forward, class origin scroll, native modified click, pointer and cold controls');
  }
 } catch(error) {
  suiteFailure=error;
 } finally {
  try{await b.close();}catch(error){console.error('Native popup browser cleanup',error);suiteFailure??=error;}
  try{if(nativeServer.listening)await new Promise((resolve,reject)=>nativeServer.close(error=>error?reject(error):resolve()));}
  catch(error){console.error('Native popup server cleanup',error);suiteFailure??=error;}
 }
 if(nativeCaseFailures.length)throw new AggregateError([...nativeCaseFailures,...(suiteFailure?[suiteFailure]:[])],'Native Classes matrix failures');
 if(suiteFailure)throw suiteFailure;
})().catch(e=>{console.error(e);process.exitCode=1;});
