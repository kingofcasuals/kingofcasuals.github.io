'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[390,844],[667,375],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700&&e!=='firefox',reducedMotion:'reduce'});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  await p.addInitScript(()=>{
   window.historyFocusAudit={calls:[],clicks:[]};
   const focus=HTMLElement.prototype.focus;
   HTMLElement.prototype.focus=function(...args){
    const target=this.id==='tips-old-build-patch-history'?'tips-link':
     this.matches('#page-p100 > .sec-head h2')?'history-heading':null;
    if(target)window.historyFocusAudit.calls.push({target,hash:location.hash});
    return Reflect.apply(focus,this,args);
   };
   document.addEventListener('click',event=>{
    if(event.target.closest?.('#tips-old-build-patch-history')){
     window.historyFocusAudit.clicks.push({trusted:event.isTrusted,detail:event.detail,button:event.button});
    }
   },true);
  });
  await p.goto(home+'#page=p100');
  const page=p.locator('#page-p100.active'),heading=page.locator(':scope > .sec-head h2').first();
  const field=page.getByRole('textbox',{name:'Search patch changes'}),jump=page.getByRole('button',{name:'Search patch changes',exact:true});
  await heading.waitFor();
  assert.equal(await field.getAttribute('placeholder'),'Try a skill, item, or mechanic');
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  const original=await p.evaluate(()=>[location.hash,history.length,visualViewport.width,visualViewport.height]);
  await heading.evaluate(x=>{x.tabIndex=-1;x.focus({preventScroll:true});});
  await p.keyboard.press('Tab');
  assert.equal(await jump.evaluate(x=>document.activeElement===x),true);
  assert.equal(await jump.getAttribute('aria-controls'),'search-p100');
  await p.keyboard.press('Enter');
  assert.equal(await field.evaluate(x=>document.activeElement===x),true);
  const visible=await field.evaluate(x=>{
   const r=x.getBoundingClientRect();
   const sticky=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')].filter(y=>y.offsetHeight&&getComputedStyle(y).position==='sticky').map(y=>y.getBoundingClientRect().bottom));
   return r.top>=sticky-1&&r.bottom<=visualViewport.height+1&&x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  });
  assert.equal(visible,true);
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length,visualViewport.width,visualViewport.height]),original);
  await p.keyboard.insertText('Skitterbots');
  await page.locator('[data-eid="p100-sup-new-skitterbots"]').waitFor();
  assert.equal(await field.inputValue(),'Skitterbots');
  await p.goto(home+'#page=tips');
  const tips=p.locator('#page-tips.active');
  const article=tips.locator('article').filter({hasText:'Coming back to an old build?'});
  const other=article.getByRole('link',{name:'1.x patch history',exact:true});
  await other.waitFor();
  assert.equal(await other.getAttribute('href'),'#page=p100');
  assert.equal(await article.getByRole('link',{name:'1.0 patch notes',exact:true}).count(),0);
  const calendar=tips.locator('#original-launch-reference a[href^="https://calendar.google.com/calendar/render"]');
  assert.equal((await calendar.textContent()).trim(),'Original launch calendar event ↗');
  assert.match(await calendar.getAttribute('href'),/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE.*dates=20261211T190000Z%2F20261211T191500Z/);
  await other.scrollIntoViewIfNeeded();
  await other.press('Enter');
  await page.waitFor();await heading.waitFor();
  await p.waitForFunction(()=>document.activeElement?.matches('#page-p100.active > .sec-head h2'));
  assert.match(await heading.innerText(),/1\.x patch history/i);
  await jump.press('Enter');
  assert.equal(await field.evaluate(x=>document.activeElement===x),true);
  await field.fill('Skitterbots');
  await page.locator('[data-eid="p100-sup-new-skitterbots"]').waitFor();
  await p.goBack();await other.waitFor();
  assert.equal(new URL(p.url()).hash,'#page=tips');
  const focusTips=()=>p.waitForFunction(()=>document.activeElement?.id==='tips-old-build-patch-history');
  await focusTips();
  const isInView=await other.evaluate(el=>{
   const rects=Array.from(el.getClientRects());
   const edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
   return rects.some(r=>r.top>=edge-1&&r.bottom<=(visualViewport?.height||innerHeight)+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  });
  assert.equal(isInView,true);
  await p.goForward();await heading.waitFor();
  await p.waitForFunction(()=>document.activeElement?.matches('#page-p100.active > .sec-head h2'));
  await p.goBack();await other.waitFor();await focusTips();
  const readAudit=()=>p.evaluate(()=>({
   calls:window.historyFocusAudit.calls,clicks:window.historyFocusAudit.clicks,
   origin:history.state?.classesPatchHistoryOrigin??null,
   landing:history.state?.classesPatchHistoryLanding??null,
  }));
  const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const beforePointer=await readAudit();
  assert.ok(beforePointer.origin,'keyboard trip should still own the origin before a pointer visit');
  assert.ok(beforePointer.calls.some(x=>x.target==='tips-link'&&x.hash==='#page=tips'),'audit detects app-driven keyboard Back');
  assert.ok(beforePointer.calls.some(x=>x.target==='history-heading'&&x.hash==='#page=p100'),'audit detects app-driven History arrival');
  await other.click();await heading.waitFor();await settle();
  const pointerLanding=await readAudit();
  assert.deepEqual(pointerLanding.clicks.slice(beforePointer.clicks.length),[{trusted:true,detail:1,button:0}]);
  assert.equal(pointerLanding.origin,null);
  assert.equal(pointerLanding.landing,null);
  assert.equal(await heading.evaluate(el=>document.activeElement===el),false);
  assert.deepEqual(pointerLanding.calls,beforePointer.calls,'no app-driven History focus on pointer arrival');
  await p.goBack();await other.waitFor();await settle();
  assert.equal(new URL(p.url()).hash,'#page=tips');
  const pointerBack=await readAudit();
  assert.equal(pointerBack.origin,null);
  assert.equal(pointerBack.landing,null);
  // Firefox can natively restore a previously focused anchor. Assert the guide
  // neither owns this history entry nor calls focus(), regardless of UA behavior.
  assert.deepEqual(pointerBack.calls,beforePointer.calls,'no app-driven focus after pointer Back');
  await p.close();console.log('PASS',e,width,'History search and Tips exact keyboard Back/Forward; pointer remains native');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
