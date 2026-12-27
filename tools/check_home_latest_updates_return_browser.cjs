'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,engine=process.env.GUIDE_BROWSER||'chromium';
const widths=(process.env.GUIDE_TEST_WIDTHS||'320,390,1920').split(',').map(Number);
(async()=>{
 for(const width of widths){
  const mobile=width<600,b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
  try{for(const font of [100,200]){
   const p=await b.newPage({viewport:{width,height:mobile?820:1080},hasTouch:mobile,isMobile:mobile&&engine!=='firefox',reducedMotion:font===200?'reduce':'no-preference'});
   p.setDefaultTimeout(25000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.addInitScript(()=>{
    window.latestFocusCalls=0;
    // Observe the reader's actual departure before the guide handles Enter.
    // Phone zoom can still settle between the earlier browser assertion and input.
    window.addEventListener('keydown',event=>{
     const a=document.activeElement;
     if(event.isTrusted&&event.key==='Enter'&&a?.id==='home-latest-amendments'){
      const rect=a.getBoundingClientRect();
      const chrome=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
       .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      window.latestDeparture={y:scrollY,top:rect.top,bottom:rect.bottom,chrome,height:innerHeight};
     }
    },true);

    const focus=HTMLElement.prototype.focus;
    HTMLElement.prototype.focus=function(...args){
     if(this.id==='home-latest-amendments')window.latestFocusCalls++;
     return focus.apply(this,args);
    };
   });
   const home=p.locator('#page-overview.active'),link=home.locator('#home-latest-amendments');
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await link.waitFor();
   if(font===200)await p.evaluate(()=>document.documentElement.style.fontSize='200%');
   const hash=await link.getAttribute('href'),ver=hash.slice(9);
   assert.equal(hash,'#updates=1.0.0');
   assert.equal(await link.innerText(),'1.0.0 launch-note amendments →');
   const details=p.locator('#page-p100.active details[id="note-revisions-'+ver+'"][open]');
   const summary=details.locator(':scope > summary');
   const visible=async loc=>p.waitForFunction(e=>{
    const r=e.getBoundingClientRect(),chrome=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
     .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
    return r.top>=chrome&&r.bottom<=innerHeight&&r.height>0&&e.contains(document.elementFromPoint(r.left+Math.min(12,r.width/2),r.top+r.height/2));
   },await loc.elementHandle());
   const number=()=>p.evaluate(()=>history.length);
   const active=async loc=>p.waitForFunction(e=>e===document.activeElement,await loc.elementHandle());
   await link.evaluate(e=>{e.scrollIntoView({block:'center',behavior:'instant'});e.focus({preventScroll:true});});
   await visible(link);const prior=await number();
   await p.keyboard.press('Enter');
   const departure=await p.evaluate(()=>window.latestDeparture);
   assert.ok(departure&&Number.isFinite(departure.y)&&departure.top>=departure.chrome&&departure.bottom<=departure.height,JSON.stringify(departure));
   const y=departure.y;
   if(mobile)assert.ok(y>0,'test starts at genuinely scrolled quick links');
   await summary.waitFor();await active(summary);await visible(summary);
   assert.equal(new URL(p.url()).hash,hash);
   assert.equal(await number(),prior+1);
   await p.goBack({waitUntil:'commit'});await home.waitFor();await active(link);await visible(link);
   try{await p.waitForFunction(y=>Math.abs(scrollY-y)<=2,y);}catch(error){
    console.error('Latest Updates scroll return',JSON.stringify({engine,width,font,departure,returned:await p.evaluate(()=>({y:scrollY,max:document.documentElement.scrollHeight-innerHeight}))}));
    throw error;
   }
   await p.goForward({waitUntil:'commit'});await summary.waitFor();await active(summary);await visible(summary);
   assert.equal(await number(),prior+1,'Forward invents no extra history entry');
   await p.goBack({waitUntil:'commit'});await home.waitFor();await active(link);
   const calls=await p.evaluate(()=>latestFocusCalls);
   if(mobile)await link.tap();else await link.click();
   await summary.waitFor();await visible(summary);
   await p.goBack({waitUntil:'commit'});await home.waitFor();
   assert.equal(await p.evaluate(()=>latestFocusCalls),calls,'pointer Back must not replay the old keyboard marker');
   await p.goto(base+'?cold=1'+hash,{waitUntil:'domcontentloaded'});
   await summary.waitFor();await visible(summary);
   assert.equal(await summary.evaluate(e=>e===document.activeElement),false,'cold latest link does not force keyboard focus');
   console.log('PASS',engine,width,font,'latest updates default link; visible keyboard landing; exact Home focus/scroll Back and Forward; pointer/cold negatives');
   await p.close();
  }}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
