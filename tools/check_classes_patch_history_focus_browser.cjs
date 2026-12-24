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
// Passive evidence only on the real destination. Do not navigate, activate,
// retry, delay success, suppress an error, or alter the context route.
function observeBootstrap(context,opener,origin,identify){
 const first=[],tail=[];let dropped=0,seq=0;const childListeners=[];
 const put=(kind,value)=>{
  const entry={n:++seq,kind,...value};
  if(first.length<24)first.push(entry);
  else{if(tail.length===48){tail.shift();dropped++;}tail.push(entry);}
 };
 const owner=req=>{try{return identify(req.frame().page());}catch{return null;}};
 const relevant=req=>{
  try{return new URL(req.url()).origin===origin&&['document','script','stylesheet','xhr','fetch'].includes(req.resourceType());}
  catch{return false;}
 };
 const baseReq=req=>({url:req.url(),type:req.resourceType(),page:owner(req)});
 const handlers={
  request:req=>{if(relevant(req))put('request',baseReq(req));},
  response:res=>{const req=res.request();if(relevant(req))put('response',{...baseReq(req),status:res.status()});},
  requestfinished:req=>{if(relevant(req))put('finished',baseReq(req));},
  requestfailed:req=>{if(relevant(req))put('failed',{...baseReq(req),error:req.failure()?.errorText??null});},
  page:page=>{
   if(page===opener)return;
   const pageId=identify(page);
   for(const event of ['domcontentloaded','load','crash','close']){
    const handler=()=>put(event,{page:pageId,url:page.url()});page.on(event,handler);childListeners.push([page,event,handler]);
   }
   const err=error=>put('pageerror',{page:pageId,message:String(error).slice(0,500)});
   page.on('pageerror',err);childListeners.push([page,'pageerror',err]);
   const consoleError=msg=>{if(msg.type()==='error')put('console-error',{page:pageId,message:msg.text().slice(0,500)});};
   page.on('console',consoleError);childListeners.push([page,'console',consoleError]);
  }
 };
 for(const [event,handler] of Object.entries(handlers))context.on(event,handler);
 return {
  async failure(page){
   let timer;let state=null;
   if(page&&!page.isClosed()){
    try{
     state=await Promise.race([
      page.evaluate(()=>{
       const view=document.querySelector('#page-p100'),heading=view?.querySelector('.sec-head h2');
       const status=document.querySelector('#guide-view-status'),retry=document.querySelector('#guide-view-retry');
       const scripts=[...document.scripts].map(s=>({src:s.getAttribute('src'),defer:s.defer})).slice(0,24);
       const resources=performance.getEntriesByType('resource').filter(e=>['script','link','fetch','xmlhttprequest'].includes(e.initiatorType)).slice(-32).map(e=>({name:e.name,kind:e.initiatorType,duration:e.duration}));
       return {href:location.href,ready:document.readyState,visibility:document.visibilityState,
        data:typeof DATA,guideDataReady:typeof guideDataReady==='undefined'?null:guideDataReady,
        route:typeof handleHashRoute,active:document.querySelector('.page-view.active')?.id??null,
        view:!!view,heading:heading?.textContent?.trim().slice(0,200)??null,
        headingRects:heading?.getClientRects().length??0,status:status&&!status.hidden?status.textContent.slice(0,400):null,
        retry:!!retry&&!retry.hidden,scripts,resources};
      }),
      new Promise(resolve=>{timer=setTimeout(()=>resolve({unavailable:'child diagnostic evaluation exceeded 1000ms'}),1000);})
     ]);
    }catch(error){state={unavailable:String(error).slice(0,500)};}
    finally{clearTimeout(timer);}
   }
   return {first,tail,dropped,state};
  },
  close(){
   for(const [event,handler] of Object.entries(handlers))context.off(event,handler);
   for(const [page,event,handler] of childListeners)page.off(event,handler);
  }
 };
}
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
   const waitFocus=selector=>p.waitForFunction(s=>document.activeElement?.matches(s),selector);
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
      const bootstrap=kind==='Classes'?observeBootstrap(clickContext,clickPage,new URL(expected).origin,observer.pageId):null;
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
       if(bootstrap)console.error('Native child bootstrap failure',JSON.stringify(await bootstrap.failure(selectedTab)));
       throw new Error(`Native ${kind} link: ${engine} ${width}x${height} ${hash}; expected ${expected}; resolved ${resolved}; origin ${origin} -> ${clickPage.url()}; depth ${depth} -> ${laterDepth}; clicks ${JSON.stringify(observed)}; pages ${JSON.stringify(clickContext.pages().map(page=>[observer.pageId(page),page.url()]))}; navigation trace ${JSON.stringify(observer.snapshot(selectedTab))}`,{cause:error});
      }finally{
       bootstrap?.close();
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
