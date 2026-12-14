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
   await p.goto('about:blank');
   await p.goto(base+'#twitch-drops');
   await arrival(p,width,'cold');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
