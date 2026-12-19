'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[name];
const url=new URL('passive-map/',process.argv[2]);
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[1920,1080]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
   await p.route('**/*',r=>r.request().url().startsWith(url.origin+'/')?r.continue():r.abort());
   await p.goto(url.href);
   await p.locator('#planner-class').selectOption({label:'Ranger'});
   await p.locator('#planner-apply').press('Enter');
   const legend=p.locator('#planner-map-mode');
   await legend.waitFor();
   await legend.evaluate(el=>{el.style.fontSize='24px';});
   assert.match(await legend.innerText(),/add a connected passive.*Repeat to remove it or cycle an Attribute.*use Search to inspect without changing your plan/);
   const bounds=await legend.evaluate(el=>{
    const r=new Range();r.selectNodeContents(el);
    const area=el.getBoundingClientRect();const lines=[...r.getClientRects()];
    return {n:lines.length,wrapped:lines.every(x=>x.left>=area.left-1&&x.right<=area.right+1),width:document.documentElement.scrollWidth};
   });
   assert.ok(bounds.wrapped&&bounds.width<=width+1,JSON.stringify(bounds));
   if(width===320)assert.ok(bounds.n>=3,JSON.stringify(bounds));
   console.log('PASS',name,width,'24px Planner tap instructions wrap without clipping or overflow');
  }finally{await p.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
