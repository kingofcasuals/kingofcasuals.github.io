'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]);
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,700],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(15000);
  // The popup also needs the same local-only network isolation as its opener.
  await p.context().route(url=>url.origin!==base.origin,r=>r.abort());
  if(width===320){
   await p.goto(base.href);
   await p.getByRole('link',{name:'Pick a playstyle →'}).click();
   await p.locator('#page-classes.active #starter-grid').getByRole('button',{name:'Save as my starter'}).first().click();
  }else await p.goto(new URL('#launch-plan',base).href);
  await p.waitForURL('**/#launch-plan');
  const plan=p.locator('#page-tips.active #launch-plan');
  await plan.waitFor();
  const starter=p.locator('#starter-choice');
  await starter.selectOption('cls-witch');
  const checkbox=plan.locator('#launch-checklist input').first();
  const classLink=plan.getByRole('link',{name:'Class guide ↗'});
  await checkbox.check();
  await classLink.press('Enter');
  await p.waitForURL('**/#cls-witch');
  const witch=p.locator('#page-classes.active #cls-witch');
  await witch.waitFor();
  await witch.getByRole('button').first().focus();
  await p.goBack();
  await p.waitForURL('**/#launch-plan');
  await classLink.waitFor();
  assert.equal(await starter.inputValue(),'cls-witch');
  assert.equal(await checkbox.isChecked(),true);
  assert.ok(await classLink.evaluate(el=>{
   const box=el.getBoundingClientRect();
   return el===document.activeElement&&box.top>=0&&box.bottom<=innerHeight&&el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
  }),'keyboard Back restores the exact visible Class guide link');
  await p.keyboard.press('Tab');
  assert.equal(await plan.locator('#starter-surprise').evaluate(el=>el===document.activeElement),true);
  await p.goForward();
  await p.waitForURL('**/#cls-witch');
  await witch.waitFor();
  await p.goBack();
  await classLink.waitFor();
  const trace=[],push=(...args)=>{if(trace.length<80)trace.push(args);},ctx=p.context();
  ctx.on('request',q=>{if(q.isNavigationRequest())push('request',q.url());});
  ctx.on('requestfailed',q=>{if(new URL(q.url()).origin===base.origin)push('failed',q.url(),q.failure()?.errorText);});
  ctx.on('response',v=>{if(v.request().isNavigationRequest()||v.status()>=400)push('response',v.url(),v.status());});
  ctx.on('page',tab=>{
   push('new page',tab.url());
   tab.on('pageerror',e=>push('error',String(e)));
   tab.on('framenavigated',f=>{if(f===tab.mainFrame())push('main frame',f.url());});
  });
  await p.bringToFront();
  await classLink.evaluate(a=>{a.__tipsNativeClick=null;a.addEventListener('click',e=>{a.__tipsNativeClick=e;},{once:true});});
  const destination=await classLink.evaluate(a=>a.href),source=p.url(),depth=await p.evaluate(()=>history.length);
  const [nativeTab]=await Promise.all([ctx.waitForEvent('page'),classLink.click({modifiers:['ControlOrMeta']})]);
  try{
   await nativeTab.bringToFront();
   await nativeTab.waitForURL(destination,{waitUntil:'commit'});
   await nativeTab.locator('#page-classes.active #cls-witch').waitFor();
  }catch(error){
   const dom=await nativeTab.evaluate(()=>{const card=document.querySelector('#cls-witch');return {url:location.href,ready:document.readyState,active:[...document.querySelectorAll('[id^="page-"].active')].map(x=>x.id),witch:!!card,visible:!!card?.getClientRects().length};}).catch(e=>({error:String(e)}));
   console.error('Tips native popup diagnostic',JSON.stringify({engine,width,height,source,destination,depth,opener:p.url(),child:nativeTab.url(),dom,trace}));
   throw error;
  }
  assert.equal(nativeTab.url(),destination);
  assert.deepEqual(await classLink.evaluate(a=>{const e=a.__tipsNativeClick;return e&&{trusted:e.isTrusted,modified:e.ctrlKey||e.metaKey,button:e.button,prevented:e.defaultPrevented};}),{trusted:true,modified:true,button:0,prevented:false});
  assert.equal(p.url(),source);
  assert.equal(await p.evaluate(()=>history.length),depth);
  assert.equal(await starter.inputValue(),'cls-witch');
  assert.equal(await checkbox.isChecked(),true);
  await nativeTab.close();
  await classLink.click();
  await witch.waitFor();
  await witch.getByRole('button').first().focus();
  await p.goBack();await classLink.waitFor();
  assert.notEqual(await classLink.evaluate(el=>el===document.activeElement),true,'pointer route cannot restore keyboard focus');
  console.log('PASS',engine,width,'Tips launch plan native Back, Forward, saved choice and checkbox, modifier click');
  await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
