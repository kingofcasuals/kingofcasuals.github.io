'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const percent of [100,200]){
  const p=await b.newPage({viewport:{width:1280,height:480},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  await p.goto(home+'#item='+encodeURIComponent('unique:heroic-tragedy:regular'));
  const pane=p.locator('[data-item-list] .item-catalogue-open > [role=region]');
  await pane.locator('[aria-live] h4').first().waitFor();
  await p.evaluate(n=>document.documentElement.style.fontSize=n+'%',percent);
  const close=pane.getByRole('button',{name:'Close item details'});await close.focus();
  for(let i=0;i<8;i++)await p.keyboard.press('Tab');
  for(let i=0;i<7;i++)await p.keyboard.press('Shift+Tab');
  const proof=await pane.evaluate(el=>{
   const x=document.activeElement,h=el.querySelector('.entry-rail-header');
   const r=x.getBoundingClientRect(), hr=h.getBoundingClientRect();
   return {text:x.textContent.trim(),inArt:!!x.closest('.item-catalogue-art'),gap:r.top-hr.bottom,
     hit:[...x.getClientRects()].some(q=>x.contains(document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2)))};
  });
  assert.equal(proof.text,'PoE2DB',JSON.stringify(proof));assert.equal(proof.inArt,true,JSON.stringify(proof));
  assert.equal(proof.hit,true,JSON.stringify(proof));assert.ok(proof.gap>=-0.75,JSON.stringify(proof));
  await p.keyboard.press('Shift+Tab');assert.equal(await close.evaluate(x=>document.activeElement===x),true);
  await p.close();console.log('PASS',e,percent,'Heroic Tragedy reverse Tab returns to unobstructed artwork link and then Close');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
