'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[e];
const base=new URL('/',process.argv[2]).href;
const opener='#media-death-recap .media-foot-links a', target='#tips-death-recap';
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
   await link.press('Enter');
   await focus(target);
   A.equal(new URL(p.url()).hash,target);
   const heading=p.locator(target);
   A.equal(await heading.innerText(),'Same boss keeps killing you?');
   A.ok(await heading.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.closest('details').open&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   const card=heading.locator('..');
   const inspection=card.locator(':scope > p').first();
   A.equal(await inspection.innerText(),"Open Death Recap after the next death. Look at the damage types you took and what percentage your defenses prevented for each one. If a damage type is hitting you hard and you barely reduced it, start by improving that defense before you rebuild. If most of the damage was Lightning and little of it was mitigated, check your Lightning Resistance first.");
   A.deepEqual(await card.locator('a').evaluateAll(links=>links.map(a=>[a.href,a.target,a.rel])),[
    ['https://pathofexile2.com/community/post/2941#:~:text=Fixed%20a%20bug%20where%20some%20skills%20in%20the%20Lumerius','_blank','noopener noreferrer'],
    ['https://www.pathofexile.com/forum/view-thread/4021629','_blank','noopener noreferrer']
   ]);
   await p.keyboard.press('Tab');
   A.ok(await p.evaluate(()=>document.activeElement.closest('.starter-card')?.contains(document.querySelector('#tips-death-recap'))));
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
   A.ok(await heading.evaluate(h=>h.closest('details').open));
   console.log('PASS',e,width,'exact Death Recap destination, native Back, pointer and generic Tips controls');
  }finally{await p.close()}
 }
}finally{await b.close()}})().catch(error=>{console.error(error);process.exitCode=1});
