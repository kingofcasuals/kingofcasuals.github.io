'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;

async function visible(target,finishResize=false){
 const box=await target.evaluate((el,finish)=>{
  const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
  const calls=finish?window.searchRecoveryScrollRequests:undefined;
  return {top:r.top,bottom:r.bottom,x,y,height:innerHeight,header,scrollY,calls,
   focused:el===document.activeElement,hit:el.contains(document.elementFromPoint(x,y))};
 },finishResize);
 assert.ok(box.hit&&box.top>=box.header-.5&&box.bottom<=box.height+.5,JSON.stringify(box));
 return box;
}
async function tabToClear(p,clear){
 for(let i=0;i<18&&!await clear.evaluate(e=>e===document.activeElement);i++)await p.keyboard.press('Tab');
 assert.ok(await clear.evaluate(e=>e===document.activeElement));
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
   const phone=width<500;
   const p=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const ledger='**/assets/ledger.*.js';
   let release;
   const gate=new Promise(done=>{release=done;});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.route(ledger,async r=>{await gate;await r.continue();},{times:1});
   const pending=p.waitForRequest(ledger);
   await p.goto(base+'#page=search-roadmap',{waitUntil:'commit'});
   await pending;
   const count=p.locator('#count-global'),query=p.locator('#search-global');
   assert.doesNotMatch(await p.locator('body').innerText(),/\b0 matches\b/);
   release();
   await p.waitForFunction(()=>document.getElementById('count-global')?.textContent.startsWith('Showing 1'));
   assert.equal(await count.count(),1);
   assert.equal(await count.getAttribute('aria-live'),'polite');
   await visible(count);
   const scope=p.locator('#source-global');
   await scope.selectOption('NUMERIC');
   assert.match(await count.innerText(),/of [1-9]\d* matches/);
   await visible(count);
   const reset=p.locator('#page-search-roadmap .toolbar-row').getByRole('button',{name:'Reset',exact:true});
   const before=(await visible(query)).top;
   await query.focus();await p.keyboard.insertText('Infernoclasp');
   await p.waitForFunction(()=>document.getElementById('count-global').textContent==='0 matches');
   assert.equal(await p.evaluate(()=>scrollY),0);
   assert.equal(await query.evaluate(e=>document.activeElement===e),true);
   assert.ok(Math.abs((await visible(query)).top-before)<2);
   const clear=p.getByRole('button',{name:'Clear filters',exact:true});
   const message=await visible(count),target=await visible(clear);
   await visible(reset);
   if(phone)await p.touchscreen.tap(target.x,target.y);
   else {
    await tabToClear(p,clear);
    await p.keyboard.press('Enter');
   }
   await p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]').waitFor();
   assert.equal(await query.inputValue(),'Infernoclasp');
   assert.equal(await scope.inputValue(),'ALL');
   assert.ok(await query.evaluate(e=>e===document.activeElement));
   assert.equal(await clear.count(),0);
   if(!phone)assert.equal(await count.evaluate(e=>e.parentElement.dataset.vgroup),'global');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'count',message.top,message.bottom,'Clear filters',target.top,target.bottom);
   // A breakpoint move must not turn the next keyboard Enter into a no-op.
   const sizes=width===390?[[844,390],[390,844]]:width===320?[[1920,1080]]:[[320,568]];
   await p.evaluate(()=>{
    // Native scroll anchoring can change scrollY while keeping the button visible.
    // Check the app's own scroll requests separately from that browser behavior.
    const requests=[];
    const record=(method,y,target)=>{
     const control=document.querySelector('#container-global .filtered-search-miss button:focus');
     const r=control?.getBoundingClientRect();
     const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
     const height=visualViewport?.height||innerHeight;
     requests.push({method,y,scrollY,top,height,exactTarget:target===control,control:r?{top:r.top,bottom:r.bottom}:null});
    };
    for(const method of ['scrollBy','scrollTo','scroll']){
     const scroll=window[method];
     window[method]=function(...args){
      const y=typeof args[0]==='object'?args[0]?.top:args[1];
      record(method,y);
      return scroll.apply(this,args);
     };
    }
    const intoView=Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView=function(...args){
     record('scrollIntoView',null,this);
     return intoView.apply(this,args);
    };
    window.searchRecoveryScrollRequests=requests;
   });
   for(const [w,h] of sizes){
    await scope.selectOption('NUMERIC');
    await query.focus();
    await tabToClear(p,clear);
    const button=await clear.elementHandle(),beforeResize=await visible(clear);
    await p.evaluate(()=>{window.searchRecoveryScrollRequests.length=0;});
    await p.setViewportSize({width:w,height:h});
    await p.waitForFunction(phone=>!!document.querySelector('.toolbar-row > #container-global')===phone,w<=680);
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const after=await visible(button,true),moved=after.scrollY-beforeResize.scrollY,requests=after.calls;
    assert.ok(after.focused,'same Clear filters focused at '+w);
    assert.ok(requests.length<=1,JSON.stringify(requests));
    for(const {method,y,scrollY,top,height,control,exactTarget} of requests){
     assert.ok(control,'only reveal the focused Clear filters button');
     const needed=control.top<top?control.top-top:Math.max(0,control.bottom-height);
     assert.ok(Math.abs(needed)>.5,'no unnecessary scripted scroll');
     if(method==='scrollIntoView')assert.ok(exactTarget,'only reveal Clear filters');
     else assert.ok(Math.abs((method==='scrollBy'?y:y-scrollY)-needed)<2,'only scroll enough to reveal Clear filters');
    }
    await p.keyboard.press('Enter');
    await p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]').waitFor();
    assert.equal(await query.inputValue(),'Infernoclasp');
    assert.equal(await scope.inputValue(),'ALL');
    assert.ok(await query.evaluate(e=>e===document.activeElement));
    console.log('PASS',engine,w,h,'same button, Enter, query, focus; scroll delta',moved,'scripted reveals',requests.length);
   }
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
