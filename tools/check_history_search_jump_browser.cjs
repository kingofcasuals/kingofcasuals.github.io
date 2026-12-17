'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[390,844],[667,375],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700&&e!=='firefox',reducedMotion:'reduce'});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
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
  await p.close();console.log('PASS',e,width,'one Tab from History heading to existing exact in-page search at 200%');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
