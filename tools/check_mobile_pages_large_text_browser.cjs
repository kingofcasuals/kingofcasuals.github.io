// Run with installed Chrome. A fresh profile exercises Chrome's native font floor.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;

async function run(width,height) {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(),'koc-pages-'));
 let ctx;
 try {
  fs.mkdirSync(path.join(dir,'Default'));
  fs.writeFileSync(path.join(dir,'Default','Preferences'),JSON.stringify({webkit:{webprefs:{minimum_font_size:25}}}));
  ctx = await chromium.launchPersistentContext(dir,{
   channel:process.env.GUIDE_REQUIRED_FULL==='1'?'chromium':'chrome', headless:true, hasTouch:true, viewport:{width,height}, reducedMotion:'reduce'
  });
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p = ctx.pages()[0], errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.goto(base+'#items');
  await p.getByRole('combobox',{name:'Version'}).waitFor();
  const toggle=p.locator('#mobile-pages-toggle'), key=k=>p.keyboard.press(k);
  const open=async()=>{
   await toggle.press('Enter');
   await p.waitForFunction(()=>document.activeElement.dataset.page==='search-roadmap');
  };
  const obscured=[];
  const check=async page=>{
   const s=await p.evaluate(async()=>{
    const active=document.activeElement;
    await Promise.allSettled(active.getAnimations().map(a=>a.finished));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const el=document.activeElement, b=el.getBoundingClientRect();
    const header=document.querySelector('.mobile-bar').getBoundingClientRect();
    const side=document.querySelector('#sidebar').getBoundingClientRect();
    const hits=[.1,.5,.9].every(t=>el.contains(document.elementFromPoint(b.left+b.width/2,b.top+t*b.height)));
    return {id:el.dataset.page,font:getComputedStyle(el).fontSize,focus:el.matches(':focus-visible'),
     top:b.top,bottom:b.bottom,bar:header.bottom,side:side.top,end:side.bottom,h:innerHeight,hits,x:scrollX,y:scrollY};
   });
   console.log(width,page,JSON.stringify(s));
   assert.equal(s.id,page);
   assert.equal(s.font,'25px','Chrome must honor the native text preference');
   if(!s.focus || !s.hits || s.top<s.bar-0.5 || s.bottom>s.h+0.5) obscured.push(s);
   assert.deepEqual([s.x,s.y],[0,0],'only the sidebar should scroll');
   return s;
  };
  await open();
  await check('search-roadmap');
  for(const id of ['archive','tips','p100','classes','analytics','overview']){
   await key('Shift+Tab');
   await check(id);
  }
  assert.deepEqual(obscured,[],'obscured routes '+JSON.stringify(obscured));
  await key('Escape');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.ok(await toggle.evaluate(e=>document.activeElement===e));
  await open();
  if(width===390){
   const before=await check('search-roadmap');
   // Reproduce a late line wrap with the viewport unchanged.
   const title=p.locator('.mobile-brand strong');
   const original=await title.textContent();
   await title.evaluate(e=>e.append(document.createElement('br'),'Line'));
   const late=await check('search-roadmap');
   assert.ok(late.bar>before.bar && Math.abs(late.side-late.bar)<1);
   await title.evaluate((e,text)=>e.textContent=text,original);
   await check('search-roadmap');
   // Drive a real width-triggered wrap independently of the current brand text.
   const wrapAt320=await p.addStyleTag({content:'@media (max-width:320px){.mobile-brand strong::after{content:"Line";display:block}}'});
   assert.equal((await check('search-roadmap')).bar,before.bar);
   await p.setViewportSize({width:320,height});
   const grown=await check('search-roadmap');
   assert.ok(grown.bar>before.bar && Math.abs(grown.side-grown.bar)<1);
   await p.setViewportSize({width:320,height:600});
   const short=await check('search-roadmap');
   assert.equal(short.end,600);
   await wrapAt320.evaluate(el=>el.remove());
   const restored=await check('search-roadmap');
   assert.ok(restored.bar<short.bar && Math.abs(restored.side-restored.bar)<1);
  }
  await key('Shift+Tab');
  await check('archive');
  assert.deepEqual(obscured,[],'obscured after resize '+JSON.stringify(obscured));
  await key('Enter');
  await p.locator('#page-archive.active').waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.deepEqual(errors,[]);
 } finally {
  if(ctx) await ctx.close();
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
 }
}

(async()=>{
 for(const dims of [[320,600],[390,640]]){
  try { await run(...dims);console.log('PASS',...dims); }
  catch(e){console.error('FAIL',...dims,e);process.exitCode=1;}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
