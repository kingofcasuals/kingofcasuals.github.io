const assert=require('node:assert/strict');
const {createServer}=require('node:net');
const {setTimeout:sleep}=require('node:timers/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE;
if(!process.argv[2])throw Error('Usage: node tools/check_amendments_native_tabs_browser.cjs PREVIEW_URL');
const preview=new URL('/',process.argv[2]);
if(preview.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(preview.hostname))throw Error('Expected a loopback HTTP preview');
const base=preview.href;
const timeout=30000;

async function bounded(run,deadline,label){
 const fail=()=>Error('Timeout '+timeout+'ms: '+label);
 const remaining=deadline-performance.now();
 if(remaining<=0)throw fail();
 let timer;
 try{
  return await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(fail()),remaining);})]);
 }finally{clearTimeout(timer);}
}
async function until(read,deadline,label){
 for(;;){
  const result=await bounded(read,deadline,label);
  if(result)return result;
  await bounded(()=>sleep(50),deadline,label);
 }
}

const renderedNote=`(()=>{
 const note=document.querySelector('details.note-revision-roll[open]');
 const box=note?.getBoundingClientRect();
 return {url:location.href,ready:document.readyState,visible:Boolean(box&&box.width>0&&box.height>0&&getComputedStyle(note).visibility==='visible')};
})()`;

// Observe the native target directly. The Playwright page event and cached Page URL can
// miss a new background tab's first navigation even when Chromium has rendered it.
function nativeDocument(cdp,sessionId,expression=renderedNote){
 let sequence=0;
 return async(deadline,label)=>{
  const id=++sequence;
  let onMessage;
  try{
   return await bounded(()=>new Promise((resolve,reject)=>{
    onMessage=message=>{
     if(message.sessionId!==sessionId)return;
     const reply=JSON.parse(message.message);
     if(reply.id!==id)return;
     if(reply.error)reject(Error(reply.error.message));
     else if(reply.result.exceptionDetails)reject(Error(reply.result.exceptionDetails.text));
     else resolve(reply.result.result.value);
    };
    cdp.on('Target.receivedMessageFromTarget',onMessage);
    cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({
     id,method:'Runtime.evaluate',params:{expression,returnByValue:true}
    })}).catch(reject);
   }),deadline,label);
  }catch(error){
   if(/Execution context was destroyed|Cannot find context with specified id/.test(error.message))return null;
   throw error;
  }finally{if(onMessage)cdp.off('Target.receivedMessageFromTarget',onMessage);}
 };
}

(async()=>{
 // Block external traffic without pausing/replaying popup requests in Playwright.
 const denyExternal=createServer(socket=>socket.destroy());
 await new Promise((resolve,reject)=>denyExternal.once('error',reject).listen(0,'127.0.0.1',resolve));
 const proxy={server:'http://127.0.0.1:'+denyExternal.address().port,bypass:preview.hostname};
 try{
  for(const [gesture,options] of [['Ctrl/Meta-click',{modifiers:['ControlOrMeta']}],['middle-click',{button:'middle'}]]){
   const browser=await chromium.launch({executablePath,proxy});
   let popup,last,geometry;
   try{
    const ctx=await browser.newContext({viewport:{width:1280,height:850}});
    ctx.setDefaultTimeout(timeout);
    const nav=await ctx.newPage();
    await nav.goto(base,{waitUntil:'domcontentloaded'});
    await nav.locator('#page-overview.active').waitFor();
    const opener=await nav.evaluate(()=>({url:location.href,history:history.length}));
    const cdp=await browser.newBrowserCDPSession();
    const targets=async()=>(await cdp.send('Target.getTargets')).targetInfos.filter(t=>t.type==='page');
    const prior=await targets();
    assert.equal(prior.length,1,'The fresh Chromium instance has exactly one opener');
    const [first]=prior;
    const targetDeadline=performance.now()+timeout;
    await nav.getByRole('link',{name:/1\.0\.0 launch-note amendments/}).click(options);
    popup=await until(async()=>{
     const fresh=(await targets()).filter(t=>t.browserContextId===first.browserContextId&&t.targetId!==first.targetId);
     assert.ok(fresh.length<=1,'One gesture must open at most one native tab');
     return fresh[0];
    },targetDeadline,'waiting for a new native tab');
    // Move to the already opened tab as a reader would, without reloading or changing its URL.
    const documentDeadline=performance.now()+timeout;
    await bounded(()=>cdp.send('Target.activateTarget',{targetId:popup.targetId}),documentDeadline,'activating the native tab');
    const {sessionId}=await bounded(()=>cdp.send('Target.attachToTarget',{targetId:popup.targetId,flatten:false}),documentDeadline,'attaching to the native tab');
    const document=nativeDocument(cdp,sessionId);
    const result=await until(async()=>{
     last=await document(documentDeadline,'reading the native tab document');
     return last?.visible&&last.ready!=='loading'?last:null;
    },documentDeadline,'waiting for the visible open amendment in the native tab');
    assert.equal(result.url,new URL('#updates=1.0.0',base).href,'The native tab must open the exact amendment');
    assert.equal(opener.url,base);
    assert.deepEqual(await nav.evaluate(()=>({url:location.href,history:history.length})),opener,'The native opener URL and history must not change');
    console.log('PASS Chromium: '+gesture+' opens the amendment without changing the opener');
    // Reuse this exact native gesture and browser instance for one ordinary
    // top-page destination. No popup interception, simulated window.open or reload.
    const closed=await cdp.send('Target.closeTarget',{targetId:popup.targetId});assert.equal(closed.success,true);
    await cdp.send('Target.activateTarget',{targetId:first.targetId});
    await nav.locator('#sidebar .nav-link[data-page="p100"]').press('Enter');
    await nav.locator('#page-p100.active').waitFor();
    const pageId=gesture==='middle-click'?'tips':'classes';
    const pageName=pageId==='tips'?'Tips':'Classes & Ascendancies';
    const pageNumber=pageId==='tips'?5:3;
    const link=nav.getByRole('link',{name:'P'+pageNumber+' '+pageName,exact:true});
    assert.equal(await link.getAttribute('href'),'#page='+pageId);
    await link.scrollIntoViewIfNeeded();
    // Arrange once. Wait for the actual visible, settled hit and record its
    // coordinates and the opener in the same read. A locator click can scroll
    // again during actionability checks; the already visible target needs only
    // the native mouse gesture, without any second reveal.
    const only=await targets();assert.equal(only.length,1);assert.equal(only[0].targetId,first.targetId);
    const navDeadline=performance.now()+timeout;
    const readHit=()=>link.evaluate(el=>{
     const r=el.getBoundingClientRect(),rail=el.parentElement.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
     const hit=el.isConnected&&el.matches('.page-tabs-bar > a.page-tab[data-page]')&&el.getAttribute('href')==='#page='+el.dataset.page&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=Math.max(0,rail.left)&&r.right<=Math.min(innerWidth,rail.right)&&el.contains(document.elementFromPoint(x,y));
     return {hit,href:el.getAttribute('href'),x,y,box:[r.left,r.top,r.right,r.bottom],rail:[rail.left,rail.top,rail.right,rail.bottom,el.parentElement.scrollLeft],viewport:[innerWidth,innerHeight],
      origin:{url:location.href,history:history.length,x:scrollX,y:scrollY,active:document.querySelector('.page-view.active')?.id}};
    });
    let previous=null,stable=0;
    const arranged=await until(async()=>{
     const sample=await readHit();geometry=sample;
     stable=sample.hit&&JSON.stringify(sample)===JSON.stringify(previous)?stable+1:sample.hit?1:0;previous=sample;
     return stable===3?sample:null;
    },navDeadline,'waiting for the fully visible settled native page link');
    const {origin,x,y}=arranged;
    assert.equal(arranged.href,'#page='+pageId);assert.equal(origin.url,new URL('#page=p100',base).href);assert.equal(origin.active,'page-p100');
    const modifier=process.platform==='darwin'?'Meta':'Control';
    if(gesture!=='middle-click')await bounded(()=>nav.keyboard.down(modifier),navDeadline,'pressing native page link modifier');
    // A modifier or delayed layout must not move the target or opener before
    // activation. Refuse a stale coordinate, never re-reveal or retry.
    const pre=await bounded(readHit,navDeadline,'checking the same visible page link before native mouse input');geometry=pre;
    assert.deepEqual(pre,arranged,'Native page link and opener must remain exactly settled before activation');
    await bounded(()=>nav.mouse.click(x,y,{button:gesture==='middle-click'?'middle':'left'}),navDeadline,'activating the visible native page link');
    if(gesture!=='middle-click')await bounded(()=>nav.keyboard.up(modifier),navDeadline,'releasing native page link modifier');
    popup=await until(async()=>{
     const fresh=(await targets()).filter(t=>t.browserContextId===first.browserContextId&&t.targetId!==first.targetId);
     assert.ok(fresh.length<=1,'One ordinary page gesture must open at most one native tab');return fresh[0];
    },navDeadline,'waiting for exact ordinary page tab');
    const pageDeadline=performance.now()+timeout;
    await bounded(()=>cdp.send('Target.activateTarget',{targetId:popup.targetId}),pageDeadline,'activating ordinary page tab');
    const {sessionId:pageSession}=await bounded(()=>cdp.send('Target.attachToTarget',{targetId:popup.targetId,flatten:false}),pageDeadline,'attaching ordinary page tab');
    const readPage=nativeDocument(cdp,pageSession,`(()=>{
     const id=${JSON.stringify(pageId)},view=document.getElementById('page-'+id),r=view?.getBoundingClientRect();
     return {url:location.href,ready:document.readyState,title:document.title,visible:!!(view?.classList.contains('active')&&r&&r.width>0&&r.height>0&&getComputedStyle(view).visibility==='visible'),
      current:document.querySelector('.page-tabs-bar .page-tab[aria-current="page"]')?.dataset.page||null,pager:document.getElementById('pagerInfo')?.textContent||null};
    })()`);
    const actual=await until(async()=>{last=await readPage(pageDeadline,'reading ordinary page tab');return last?.visible&&last.ready!=='loading'?last:null;},pageDeadline,'waiting for exact rendered ordinary page tab');
    assert.equal(actual.url,new URL('#page='+pageId,base).href);
    assert.equal(actual.title,pageName+' | King of Casuals | PoE 2 Companion');
    assert.equal(actual.current,pageId);assert.equal(actual.pager,'Page '+pageNumber+' of 8 — '+pageName);
    assert.deepEqual(await nav.evaluate(()=>({url:location.href,history:history.length,x:scrollX,y:scrollY,active:document.querySelector('.page-view.active')?.id})),origin,'native page tab leaves original route, history and scroll untouched');
    console.log('PASS Chromium: '+gesture+' opens exact '+pageId+' page without changing the opener');

   }catch(error){
    console.error('Amendment native tab diagnostics',JSON.stringify({gesture,target:popup?.url,last,geometry}));
    throw error;
   }finally{await browser.close();}
  }
 }finally{await new Promise(resolve=>denyExternal.close(resolve));}
})().catch(e=>{console.error(e);process.exit(1)});
