'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const engine=process.env.GUIDE_BROWSER||'chromium';
const widths=process.env.GUIDE_TEST_WIDTHS?.split(',').map(Number)||[320,390,1920];
const opener='#page-overview .home-entry-actions a[href="#home-playstyle-paths"]';
(async()=>{for(const width of widths){
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const zoom of [100,200]){
  const p=await browser.newPage({viewport:{width,height:width===1920?1080:720},isMobile:width<400,hasTouch:width<400,
   reducedMotion:zoom===200?'reduce':'no-preference'});
  p.setDefaultTimeout(24000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(selector=>{
   window.scriptOpenerFocus=0;
   const focus=HTMLElement.prototype.focus;
   HTMLElement.prototype.focus=function(...args){
    if(this.matches(selector))window.scriptOpenerFocus++;
    return focus.apply(this,args);
   };
  },opener);
  const click=p.locator(opener),home=p.locator('#page-overview.active');
  const playstyle=p.locator('#page-classes.active #home-playstyle-paths');
  const heading=playstyle.getByRole('heading',{name:'Find a class by playstyle',exact:true});
  const hash=()=>new URL(p.url()).hash;
  const measure=()=>p.evaluate(()=>({y:scrollY,active:document.activeElement.id,h:history.length,w:document.documentElement.clientWidth,
   content:document.documentElement.scrollWidth,count:scriptOpenerFocus}));
  const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const visible=async loc=>p.waitForFunction(e=>{
   const r=e.getBoundingClientRect(),chrome=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
   return r.top>=chrome&&r.bottom<=innerHeight&&r.height>0&&e.contains(document.elementFromPoint(r.left+Math.min(12,r.width/2),r.top+r.height/2));
  },await loc.elementHandle());
  await p.goto(base,{waitUntil:'domcontentloaded'});await click.waitFor();
  if(zoom===200)await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  // Set a genuinely scrolled origin when possible; focus without altering it.
  await click.evaluate(e=>{
   const r=e.getBoundingClientRect(),y=Math.max(0,r.top+scrollY-0.53*innerHeight);
   scrollTo({top:y,behavior:'instant'});e.focus({preventScroll:true});
  });
  await visible(click);
  const origin=await measure();
  assert.equal(origin.content,origin.w);
  if(zoom===200&&width<400)assert.ok(origin.y>30,'enlarged text exercises a nonzero Home return');
  await p.keyboard.press('Enter');
  await playstyle.waitFor();
  await visible(heading);
  assert.equal((await measure()).active,'home-playstyle-paths');
  assert.equal(hash(),'#home-playstyle-paths');
  assert.equal((await measure()).h,origin.h+1);
  await p.goBack({waitUntil:'commit'});await home.waitFor();await settle();
  assert.equal(hash(),'');
  assert.equal(await click.evaluate(e=>e===document.activeElement),true);
  await visible(click);
  assert.ok(Math.abs((await measure()).y-origin.y)<=2,'Back restores the previous Home viewport');
  await p.goForward({waitUntil:'commit'});await playstyle.waitFor();await visible(heading);
  assert.equal((await measure()).active,'home-playstyle-paths','Forward restores explicit keyboard landing');
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  assert.equal(await click.evaluate(e=>e===document.activeElement),true);
  const held=(await measure()).count;
  if(width<400)await click.tap();else await click.click();
  await playstyle.waitFor();
  await p.goBack({waitUntil:'commit'});await home.waitFor();await settle();
  assert.equal((await measure()).count,held,'pointer Back does not replay the prior keyboard focus marker');
  await p.goto(base+'?cold=1#home-playstyle-paths',{waitUntil:'domcontentloaded'});
  await playstyle.waitFor();
  assert.notEqual((await measure()).active,'home-playstyle-paths','cold fragment does not force keyboard focus');
  assert.equal((await measure()).count,0);
  console.log('PASS',engine,width,zoom,'playstyle keyboard landing, Home Back/Forward, preserved viewport and native pointer/cold controls');
  await p.close();
 }}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
