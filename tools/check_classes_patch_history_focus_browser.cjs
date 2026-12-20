'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const {createServer}=require('node:http');
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 const nativeServer=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url==='/opener')res.end('<!doctype html><a href="/target#native-target">Open native control</a>');
  else if(req.url==='/fragment-control')res.end('<!doctype html><a href="#native-target">Open native fragment control</a><h1 id="native-target">Native fragment control</h1>');
  else if(req.url==='/target')res.end('<!doctype html><h1 id="native-target">Native control</h1>');
  else{res.statusCode=404;res.end('Not found');}
 });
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
    const clickContext=await b.newContext({viewport:{width,height},hasTouch:width===320,reducedMotion:'reduce'});
    try{
     const clickPage=await clickContext.newPage();
     const nativeClick=async (link,expected,kind)=>{
      await link.waitFor();
      await clickPage.bringToFront();
      const origin=clickPage.url();
      const depth=await clickPage.evaluate(()=>history.length);
      const resolved=await link.evaluate(el=>el.href);
      const trace=[];
      const push=(kind,...info)=>{if(trace.length<35)trace.push([kind,...info]);};
      const request=req=>{if(req.isNavigationRequest())push('request',req.method(),req.url());};
      const response=res=>{if(res.request().isNavigationRequest())push('response',res.status(),res.url());};
      const failed=req=>{if(req.isNavigationRequest())push('requestfailed',req.url(),req.failure()?.errorText);};
      const created=tab=>{
       push('page',tab.url());
       tab.on('framenavigated',frame=>{if(frame===tab.mainFrame())push('main-frame',frame.url());});
      };
      clickContext.on('request',request);
      clickContext.on('response',response);
      clickContext.on('requestfailed',failed);
      clickContext.on('page',created);
      await link.evaluate(el=>{
       el.__guideFixtureClick=null;
       el.addEventListener('click',e=>{el.__guideFixtureClick=e;},{once:true});
      });
      const actualClick=()=>link.evaluate(el=>{
       const e=el.__guideFixtureClick;
       return e&&{trusted:e.isTrusted,modified:e.ctrlKey||e.metaKey,button:e.button,prevented:e.defaultPrevented};
      });
      try{
       const [tab]=await Promise.all([
        clickContext.waitForEvent('page'),
        link.click({modifiers:['ControlOrMeta']})
       ]);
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
       await tab.close();
      }catch(error){
       const observed=await actualClick().catch(()=>null);
       const laterDepth=await clickPage.evaluate(()=>history.length).catch(()=>null);
       const emitted=await link.evaluate(el=>{const e=el.__guideFixtureClick;return {href:el.href,type:e?.pointerType,ctrl:e?.ctrlKey,meta:e?.metaKey,alt:e?.altKey,shift:e?.shiftKey};}).catch(()=>null);
       console.error('Native opener inputs',JSON.stringify(emitted));
       throw new Error(`Native ${kind} link: ${engine} ${width}x${height} ${hash}; expected ${expected}; resolved ${resolved}; origin ${origin} -> ${clickPage.url()}; depth ${depth} -> ${laterDepth}; clicks ${JSON.stringify(observed)}; pages ${JSON.stringify(clickContext.pages().map(page=>page.url()))}; navigation trace ${JSON.stringify(trace)}`,{cause:error});
      }finally{
       clickContext.off('request',request);
       clickContext.off('response',response);
       clickContext.off('requestfailed',failed);
       clickContext.off('page',created);
      }
     };
     await clickPage.goto(nativeBase+'/opener');
     await nativeClick(clickPage.getByRole('link',{name:'Open native control',exact:true}),nativeBase+'/target#native-target','browser-control');
     await clickPage.goto(nativeBase+'/fragment-control#origin');
     await nativeClick(clickPage.getByRole('link',{name:'Open native fragment control',exact:true}),nativeBase+'/fragment-control#native-target','fragment-control');
     await clickPage.goto(base+hash);
     const clickOpener=clickPage.locator(classes+' #classes-browse-patch-history');
     A.equal(await clickOpener.getAttribute('href'),'#page=p100');
     await nativeClick(clickOpener,base+'#page=p100','Classes');
    }finally{await clickContext.close();}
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
   console.log('PASS',engine,width,'keyboard Back/Forward, class origin scroll, native modified click, pointer and cold controls');
  }
 } finally {
  await b.close();
  if(nativeServer.listening)await new Promise(resolve=>nativeServer.close(resolve));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
