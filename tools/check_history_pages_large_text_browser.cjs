'use strict';
// Use the installed Playwright Chromium (or a specified Chrome) with a real minimum font preference.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const settle=page=>page.evaluate(()=>new Promise(resolve=>
 requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
const history='#page-p100.active #item-filter-1-0[open]';
const media='#page-media.active h2';
const pages='#mobile-pages-toggle';
const active=page=>page.evaluate(()=>document.activeElement.dataset.page||document.activeElement.id);
async function openHistory(page){
 await page.goto(base+'#item-filter-1-0',{waitUntil:'domcontentloaded'});
 await page.locator(history).waitFor();
 await settle(page);
}
async function geometry(page,id){
 return page.evaluate(id=>{
  const root=document.scrollingElement,scrollport=visualViewport;
  const side=document.getElementById('sidebar'), button=side.querySelector('[data-page="'+id+'"]');
  const r=button.getBoundingClientRect(), s=side.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
  return {documentWidth:root.scrollWidth,layoutWidth:innerWidth,layoutHeight:innerHeight,
   visualWidth:scrollport.width,visualHeight:scrollport.height,doc:scrollY,scroll:side.scrollTop,
   top:s.top,end:s.bottom,x,y,height:r.height,bottom:r.bottom,font:getComputedStyle(button).fontSize,
   hit:r.top>=s.top-.5&&r.bottom<=scrollport.height+.5&&button.contains(document.elementFromPoint(x,y))};
 },id);
}
async function swipeSidebar(page,cdp,view){
 const x=Math.floor(view.x), y=Math.floor(Math.min(view.end,view.visualHeight)-40);
 const distance=Math.min(340,y-Math.ceil(view.top)-30);
 assert.ok(distance>60,JSON.stringify(view));
 const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point===null?[]:[{x,y:point,id:1}]});
 await touch('touchStart',y);
 for(let n=1;n<=6;n++){await touch('touchMove',y-distance*n/6);await settle(page);}
 await touch('touchEnd',null);
 await settle(page);
}
async function checkMedia(page){
 const h=page.locator(media);
 await h.waitFor();
 assert.equal(new URL(page.url()).hash,'#page=media');
 assert.equal(await page.locator(pages).getAttribute('aria-expanded'),'false');
 assert.equal(await h.first().evaluate(el=>el===document.activeElement),true);
}
async function run(width,height){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'koc-history-pages-'));
 let context;
 try{
  fs.mkdirSync(path.join(profile,'Default'));
  fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({webkit:{webprefs:{minimum_font_size:25}}}));
  const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE||chromium.executablePath();
  const shell=/^(?:chrome-)?headless_shell(?:\.exe)?$|^chrome-headless-shell(?:\.exe)?$/i.test(path.basename(executablePath));
  const args=shell?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[];
  context=await chromium.launchPersistentContext(profile,{viewport:{width,height},isMobile:true,hasTouch:true,
   headless:true,reducedMotion:'reduce',executablePath,args});
  await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const page=context.pages()[0],errors=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  await openHistory(page);
  const initial=await geometry(page,'media');
  assert.equal(initial.font,'25px','native minimum font must be in effect');
  assert.deepEqual([initial.documentWidth,initial.layoutWidth,initial.layoutHeight,initial.visualWidth,initial.visualHeight],
   [width,width,height,width,height],'History filters must not expand the layout viewport');
  const sidebar=page.locator(pages);
  const toggle=await sidebar.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:el.contains(document.elementFromPoint(x,y))};});
  assert.ok(toggle.hit,JSON.stringify(toggle));
  await page.touchscreen.tap(toggle.x,toggle.y);
  assert.equal(await sidebar.getAttribute('aria-expanded'),'true');
  await settle(page);
  const cdp=await context.newCDPSession(page);
  const opened=await geometry(page,'media');
  let visible=opened,swipes=0;
  while(!visible.hit && swipes<7){
   await swipeSidebar(page,cdp,visible);
   visible=await geometry(page,'media');swipes++;
  }
  assert.ok(visible.hit&&visible.height>=44,JSON.stringify(visible));
  assert.equal(visible.doc,opened.doc,'a swipe inside Pages must stay in its scrollport');
  await page.touchscreen.tap(visible.x,visible.y);
  await checkMedia(page);
  await page.goBack();
  await page.locator(history).waitFor();
  await sidebar.press('Enter');
  await page.waitForFunction(()=>document.activeElement.dataset.page==='p100');
  const start=await geometry(page,'p100');
  const traversed=[];
  for(const id of ['tips','archive','search-roadmap','media']){
   await page.keyboard.press('Tab');
   await page.waitForFunction(id=>document.activeElement.dataset.page===id,id);
   await settle(page);
   const target=await geometry(page,id);
   assert.ok(target.hit,JSON.stringify(target));
   assert.equal(target.doc,start.doc);
   traversed.push(id);
  }
  await page.keyboard.press('Enter');
  await checkMedia(page);
  await sidebar.press('Enter');
  await page.waitForFunction(()=>document.activeElement.dataset.page==='media');
  await page.keyboard.press('Escape');
  assert.equal(await active(page),'mobile-pages-toggle');
  assert.equal(await sidebar.getAttribute('aria-expanded'),'false');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,height,swipes,initial,opened,visible,traversed,escapeFocus:await active(page)}));
 }finally{
  if(context)await context.close();
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});
 }
}
(async()=>{
 for(const [width,height] of [[320,568],[390,844],[430,932]]){
  try{await run(width,height);}
  catch(error){console.error('FAIL',width,height,error);process.exitCode=1;}
 }
})().catch(error=>{console.error(error);process.exitCode=1});
