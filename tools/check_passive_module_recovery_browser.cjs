'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('passive-map/',process.argv[2]).href;
const key='kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
async function check(browser,width){
 const touch=width===390,ctx=await browser.newContext({viewport:{width,height:touch?844:1080},hasTouch:touch,isMobile:touch});
 try{
  const p=await ctx.newPage(),q=id=>p.locator('#'+id),errors=[];
  const draft=()=>p.evaluate(k=>localStorage.getItem(k),key);
  const act=button=>touch?button.tap():button.press('Enter');
  p.on('pageerror',e=>errors.push(e.message));
  async function recover(hash,saved){
   const requests=[],docs=[];
   const intercept=async route=>{
    requests.push(route.request().url());
    if(requests.length===1)return route.fulfill({status:503,body:'Unavailable'});
    await route.continue();
   };
   const count=req=>{if(req.isNavigationRequest()&&req.frame()===p.mainFrame())docs.push(req.url())};
   p.on('request',count);
   const pattern='**/planner-summary.*.mjs';
   await p.route(pattern,intercept);
   await p.goto(base+(hash?'?linked=1':'')+hash);
   const button=q('enable-planner');
   await button.waitFor();
   assert.equal(await button.innerText(),'Reload planner');
   assert.equal(await q('planner-class').isVisible(),false);
   assert(await q('map').isVisible());
   assert.equal(await draft(),saved);
   assert.equal(new URL(p.url()).hash,hash);
   assert.equal(requests.length,1);
   assert.equal(docs.length,1);
   const length=await p.evaluate(()=>history.length);
   await Promise.all([p.waitForEvent('domcontentloaded'),act(button)]);
   await (saved?q('planner-choose'):q('planner-class')).waitFor();
   assert.equal(await p.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'reload');
   assert.equal(await p.evaluate(()=>history.length),length);
   assert.equal(docs.length,2);
   assert.equal(requests.length,2);
   assert.equal(requests[0],requests[1]);
   assert.equal(new URL(p.url()).hash,hash);
   assert.equal(await draft(),saved);
   assert(await button.isHidden());
   if(saved){
    assert(await q('planner-class').isHidden());
    assert(await p.evaluate(()=>!document.activeElement.closest('[hidden]')));
   }else assert.equal(await p.evaluate(()=>document.activeElement.id),'planner-class');
   p.off('request',count);await p.unroute(pattern,intercept);
  }
  await recover('',null);
  await q('planner-class').selectOption({label:'Ranger'});await act(q('planner-apply'));
  await q('query').fill('35234');await q('query').press('Enter');await q('results').locator('button').first().press('Enter');
  await q('planner-preview-route').press('Enter');await q('planner-confirm-route').press('Enter');
  const ranger=await draft();assert.match(ranger,/^#build=/);
  await recover('',ranger);
  assert.match(await q('planner-draft-status').innerText(),/Restored/);
  const projectile=q('planner-summary').getByText('20% increased Projectile Damage',{exact:true});
  await projectile.waitFor();
  await act(q('planner-choose'));await q('planner-class').selectOption({label:'Witch'});await act(q('planner-apply'));
  const witch=await draft();assert.match(witch,/^#build=/);assert.notEqual(witch,ranger);
  await recover(ranger,witch);
  await projectile.waitFor();assert.match(await q('planner-build-status').innerText(),/Linked build loaded/);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width,'module 503, manual reload, empty focus, restored route, linked route over saved Witch');
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920])await check(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
