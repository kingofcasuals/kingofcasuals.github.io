'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[e];
const base=new URL('/',process.argv[2]).href;
const opener='#media-active-pause .media-foot-links a', target='#tip-active-pause';
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[1363,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   if(width===320)await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='150%',{once:true}));
   const focus=sel=>p.waitForFunction(s=>document.activeElement.matches(s),sel);
   await p.goto(base+'#page=media');
   const link=p.locator(opener);
   A.equal(await link.getAttribute('href'),target);
   A.equal(await link.innerText(),'How to inspect gear while paused →');
   A.equal(await p.locator('#media-death-recap .media-foot-links a').getAttribute('href'),'#tips-death-recap');
   await link.press('Enter');
   await focus(target);
   A.equal(new URL(p.url()).hash,target);
   const heading=p.locator(target);
   A.equal(await heading.innerText(),'Need a second to read a boss tooltip?');
   const pauseCard=heading.locator('xpath=ancestor::article');
   A.equal(await pauseCard.locator(':scope > p').first().textContent(),'Playing alone? Press Esc or the pause button on your controller. On the English PC menu, look for Game Paused before stepping away. If you can’t confirm the fight stopped, get somewhere safe first. In a party, don’t assume your menu stops the fight. Use the arrow at the top right to tuck the menu away, then check your gear, skills, or a boss buff before you unpause. You can’t pause the Sevira, Sovereign of Silas fight.');
   A.equal(await pauseCard.locator('a[href="https://pathofexile2.com/community/post/24252"]').count(),1);
   A.equal(await pauseCard.locator(':scope > p').first().locator('strong').textContent(),'Game Paused');
   A.equal(await pauseCard.locator('a[href*="4022238"]').count(),1);
   A.equal(await pauseCard.locator('a[href*="The%20pause%20menu%20can%20now%20be%20minimised"]').count(),1);
   A.ok(await heading.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.closest('details').open&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   await p.keyboard.press('Tab');
   A.ok(await p.evaluate(()=>document.activeElement.closest('.starter-card')?.contains(document.querySelector('#tip-active-pause'))));
   await p.goBack();
   await focus(opener);
   A.equal(new URL(p.url()).hash,'#page=media');
   await link.click();
   await focus(target);
   await p.goBack();
   await link.waitFor();
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   A.ok(!(await link.evaluate(l=>l===document.activeElement)));
   A.ok(await p.locator('#page-media a[href="#page=tips"]').count()>=1);
   await p.goto(base+'#page=tips');
   await p.locator('#page-tips.active').waitFor();
   A.equal(new URL(p.url()).hash,'#page=tips');
   await p.goto(base+target);
   await focus(target);
   A.equal(await p.locator('.starter-card:has(#tip-active-pause) a[href*="4022238"]').count(),1);
   A.ok(await heading.evaluate(h=>h.closest('details').open));
   console.log('PASS',e,width,'exact Active Pause destination, native Back, pointer and generic Tips controls');
  }finally{await p.close()}
 }
}finally{await b.close()}})().catch(error=>{console.error(error);process.exitCode=1});
