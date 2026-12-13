const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE;
if(!process.argv[2])throw Error('Usage: node tools/check_amendments_native_tabs_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
const timeout=30000;

(async()=>{
 for(const options of [{modifiers:['ControlOrMeta']},{button:'middle'}]){
  // Each gesture gets a fresh Chromium process, with no prior walkthrough or popup.
  const browser=await chromium.launch({executablePath});
  try{
   const ctx=await browser.newContext({viewport:{width:1280,height:850}});
   ctx.setDefaultTimeout(timeout);
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const nav=await ctx.newPage();
   await nav.goto(base,{waitUntil:'domcontentloaded'});
   await nav.locator('#page-overview.active').waitFor();
   const count=await nav.evaluate(()=>history.length);
   const homeAmendments=nav.getByRole('link',{name:/Latest note amendments/});
   const timeline=[];
   const relevant=req=>req.url().startsWith(base)&&(req.isNavigationRequest()
    || /\/assets\/guide\.[a-f0-9]+\.js|\/views\/p100\.[a-f0-9]+\.html/.test(req.url()));
   const observe=(kind,url,detail)=>{if(timeline.length<40)timeline.push({kind,url,detail});};
   const response=res=>{if(relevant(res.request()))observe('response',res.url(),res.status());};
   const failed=req=>{if(relevant(req))observe('requestfailed',req.url(),req.failure()?.errorText);};
   const errors=[];
   const pageError=err=>errors.push(err.message);
   ctx.on('response',response);ctx.on('requestfailed',failed);
   let tab;
   try{
    [tab]=await Promise.all([ctx.waitForEvent('page',{timeout}),homeAmendments.click(options)]);
    tab.on('pageerror',pageError);
    // Opening via middle-click creates a background tab; switch to it as a reader would.
    // Do not reload or change the native navigation target, hash or history.
    await tab.bringToFront();
    await tab.locator('details.note-revision-roll[open]').waitFor({state:'visible',timeout});
    assert.equal(new URL(tab.url()).hash,'#updates=1.0.0');
    assert.equal(nav.url(),base);
    assert.equal(await nav.evaluate(()=>history.length),count);
    await tab.close();
    console.log('PASS Chromium: '+(options.modifiers?'Ctrl/Meta-click':'middle-click')+' opens the amendment without changing the opener');
   }catch(error){
    let timer;
    const bounded=async promise=>{
     try{return await Promise.race([promise.catch(err=>({error:String(err)})),new Promise(resolve=>{
      timer=setTimeout(()=>resolve({error:'popup snapshot timed out'}),1500);
     })]);}finally{clearTimeout(timer);}
    };
    const state=tab&&!tab.isClosed()?await bounded(tab.evaluate(()=>({
     readyState:document.readyState,hash:location.hash,activeView:document.querySelector('main .page.active')?.id,
     openAmendments:document.querySelectorAll('details.note-revision-roll[open]').length
    }))):null;
    console.error('Amendment popup diagnostics',JSON.stringify({options,opener:nav.url(),popup:tab?.url(),state,timeline,errors}));
    throw error;
   }finally{
    ctx.off('response',response);ctx.off('requestfailed',failed);tab?.off('pageerror',pageError);
   }
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exit(1)});
