'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,zoom] of [[568,320,2],[1920,950,1]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(20000);
  let unblock;const gate=new Promise(r=>{unblock=r;});
  let requested;const started=new Promise(r=>{requested=r;});
  try{
   await p.route('**/*',async r=>{const u=r.request().url();if(!u.startsWith(base))return r.abort();if(/planner-engine\.[a-f0-9]{64}\.mjs/.test(u)){requested();await gate;}return r.continue();});
   await p.goto(base+'passive-map/',{waitUntil:'commit'});
   const query=p.locator('#query'),choose=p.locator('#planner-choose'),dialog=p.locator('#planner-identity');
   await query.waitFor();await started;
   await p.evaluate(value=>{document.documentElement.style.fontSize=(value*100)+'%';},zoom);
   await query.click();await query.pressSequentially('Avatar of Fire');
   a.equal(await query.evaluate(el=>document.activeElement===el),true);
   const href=p.url(),hops=await p.evaluate(()=>history.length);
   unblock();
   await choose.waitFor({state:'attached'});
   await p.waitForFunction(()=>!document.querySelector('#planner-choose').hidden);
   a.equal(await dialog.evaluate(el=>el.open),false,'the delayed chooser must not cover an active search');
   a.equal(await query.inputValue(),'Avatar of Fire');
   a.equal(await query.evaluate(el=>document.activeElement===el),true,'existing search focus must not be stolen');
   a.equal(await p.evaluate(()=>history.length),hops);a.equal(p.url(),href);
   await query.press('Enter');await p.locator('#results').getByText(/Matches:/).first().waitFor();
   await choose.press('Enter');
   a.equal(await dialog.evaluate(el=>el.open),true);a.equal(await p.locator('#planner-class').evaluate(el=>document.activeElement===el),true);
  }finally{unblock();await p.close();}
  let build;
  const cold=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await cold.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await cold.goto(base+'passive-map/',{waitUntil:'commit'});
   await cold.locator('#planner-identity[open]').waitFor({timeout:20000});
   a.equal(await cold.locator('#planner-class').evaluate(el=>document.activeElement===el),true,'untouched fresh planner preserves immediate class choice');
   await cold.locator('#planner-class').selectOption('2');
   await cold.locator('#planner-apply').press('Enter');
   await cold.locator('#planner-summary').waitFor();
   build=await cold.evaluate(()=>history.state?.kocPlannerDraft);
   a.match(build,/^#build=/);
   await cold.reload({waitUntil:'commit'});
   await cold.locator('#planner-summary').waitFor();
   a.equal(await cold.locator('#planner-identity').evaluate(el=>el.open),false,'same-context local draft does not show chooser');
  }finally{await cold.close();}
  const linked=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await linked.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await linked.goto(base+'passive-map/'+build,{waitUntil:'commit'});
   await linked.locator('#planner-summary').waitFor();
   a.equal(await linked.locator('#planner-identity').evaluate(el=>el.open),false,'a real shared build does not show chooser');
   a.equal(new URL(linked.url()).hash,build);
  }finally{await linked.close();}
  console.log('PASS',e,width,height,zoom,'late search focus, explicit and fresh class choice, draft and shared-build restore');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
