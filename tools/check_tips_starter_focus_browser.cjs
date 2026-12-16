'use strict';
const A=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).origin;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const width of [320,390,1280,1920]){
  for(const touch of (width<400?[false,true]:[false])){
   const p=await b.newPage({viewport:{width,height:568},hasTouch:touch,reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    await p.goto(base+'/#home-playstyle-paths');const save=p.getByRole('button',{name:'Save as my starter'}).first();await save.waitFor();if(touch)await save.tap();else await save.press('Enter');const sum=p.locator('#launch-plan > summary');await sum.waitFor();const pos=await sum.evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));let q=e.getBoundingClientRect(),pick=document.getElementById('starter-choice'),c=pick.getBoundingClientRect(),sticky=Math.max(0,...Array.from(document.querySelectorAll('.mobile-bar,.top-chrome')).filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return [e===document.activeElement,q.top,q.bottom,c.top,c.bottom,sticky,innerHeight,location.hash,pick.value,e.parentElement.open]});A.equal(pos[7],'#launch-plan');A.ok(pos[8]&&pos[9]);
    A.ok(pos[1]>=pos[5]&&pos[2]<pos[6]&&pos[3]>=pos[5]&&pos[4]<pos[6],JSON.stringify(pos));
    if(!touch){
     A.ok(pos[0]);await p.keyboard.press('Tab');
     A.ok(await p.locator('#starter-choice').evaluate(el=>el===document.activeElement));
    }
    console.log('PASS',e,width,touch?'touch':'keyboard');
   }finally{await p.close()}
  }
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
