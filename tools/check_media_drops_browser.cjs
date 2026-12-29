'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const settle=p=>p.evaluate(async()=>{
 await document.fonts.ready;
 await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));
});
async function arrival(p,width,phase){
 const target=p.locator('#page-tips.active #original-launch-reference[open] #twitch-drops');
 await target.waitFor();
 await settle(p);
 const state=await target.evaluate(t=>{
  const top=t.getBoundingClientRect().top;
  const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
  return {top,header,height:innerHeight,hash:location.hash,focus:document.activeElement===t,
   count:document.querySelectorAll('#twitch-drops').length,plan:document.getElementById('launch-plan').open};
 });
 console.log(engine,width,phase,state);
 assert.equal(state.hash,'#twitch-drops');
 assert.equal(state.count,1);
 assert.equal(state.plan,false);
 assert.ok(state.focus&&state.top>=state.header-.5&&state.top<state.height-40);
 assert.match(await target.innerText(),/Caged Hatchling.*Dec 11.*Dec 19.*Bell Shrine.*Dec 26.*claim each reward/s);
 assert.equal(await target.locator('a').getAttribute('href'),'https://www.twitch.tv/drops/inventory');
 assert.equal(await p.locator('#original-launch-reference a[href="https://pathofexile2.com/community/post/995"]').count(),1);
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
   const p=await browser.newPage({viewport:{width,height},isMobile:width<500&&engine!=='firefox',hasTouch:width<500,reducedMotion:width===390?'no-preference':'reduce'});
   p.setDefaultTimeout(8000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=media');
   const link=p.getByRole('link',{name:'Twitch Drops dates and how to claim →',exact:true});
   const pos=()=>link.evaluate(a=>({left:a.closest('.media-strip').scrollLeft,y:scrollY,focused:document.activeElement===a,origin:performance.timeOrigin}));
   await link.evaluate(a=>{a.scrollIntoView({block:'center',inline:'center',behavior:'instant'});a.focus({preventScroll:true});});
   await settle(p);
   const before=await pos();
   if(width<500)assert.ok(before.left>100);
   await p.keyboard.press('Enter');
   await arrival(p,width,'keyboard');
   await p.goBack();
   await link.waitFor();await settle(p);
   if(width===390)await p.waitForTimeout(350);
   const after=await pos();
   assert.equal(new URL(p.url()).hash,'#page=media');
   assert.equal(after.origin,before.origin);
   assert.ok(after.focused&&Math.abs(after.left-before.left)<3&&Math.abs(after.y-before.y)<3,JSON.stringify({before,after}));
   await p.goForward();
   await arrival(p,width,'forward');
   if(width===390){
    // Replay the measured failure shape without changing the original arrival:
    // an actual mobile bar grows over the still-focused fragment's old top.
    const grow=probe=>p.evaluate(probe=>{
     const target=document.getElementById('twitch-drops'),bar=document.querySelector('.mobile-bar');
     const before={edge:bar.getBoundingClientRect().bottom,top:target.getBoundingClientRect().top};
     bar.style.minHeight=(bar.getBoundingClientRect().height+40)+'px';
     window.scrollBy({top:target.getBoundingClientRect().top-before.top,behavior:'instant'});
     const after={edge:bar.getBoundingClientRect().bottom,top:target.getBoundingClientRect().top,
      focused:document.activeElement===target,hash:location.hash};
     if(probe){
      // Observe only app calls after the explicit fixture positioning.
      const original=window.scrollBy,state={calls:0,settled:false,original};
      window.__dropsGrowthProbe=state;
      window.scrollBy=function(...args){state.calls++;return Reflect.apply(original,this,args);};
      const observer=new ResizeObserver(()=>{
       if(bar.getBoundingClientRect().bottom<=before.edge+30)return;
       observer.disconnect();
       requestAnimationFrame(()=>requestAnimationFrame(()=>{state.settled=true;}));
      });
      state.observer=observer;observer.observe(bar,{box:'border-box'});
     }
     return {before,after};
    },probe);
    const growth=await grow(false);
    assert.ok(growth.after.edge>growth.before.edge+30&&growth.after.top<growth.after.edge-4&&growth.after.focused&&growth.after.hash==='#twitch-drops',JSON.stringify(growth));
    await arrival(p,width,'forward-late-growth');
    // Genuine next keyboard input relinquishes this exact fragment owner.
    await p.keyboard.press('Shift');
    const cancelled=await grow(true);
    try{
     assert.ok(cancelled.after.edge>cancelled.before.edge+30&&cancelled.after.top<cancelled.after.edge-4&&cancelled.after.focused&&cancelled.after.hash==='#twitch-drops',JSON.stringify(cancelled));
     await p.waitForFunction(()=>window.__dropsGrowthProbe?.settled===true);
     const negative=await p.evaluate(()=>({calls:window.__dropsGrowthProbe.calls,
      focused:document.activeElement===document.getElementById('twitch-drops'),hash:location.hash}));
     assert.deepEqual(negative,{calls:0,focused:true,hash:'#twitch-drops'},'trusted input cancels Drops header correction');
    }finally{
     await p.evaluate(()=>{const state=window.__dropsGrowthProbe;if(state){state.observer.disconnect();window.scrollBy=state.original;delete window.__dropsGrowthProbe;}});
    }
   }
   await p.goto('about:blank');
   await p.goto(base+'#twitch-drops');
   await arrival(p,width,'cold');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
