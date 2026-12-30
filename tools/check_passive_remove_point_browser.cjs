'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('passive-map/',process.argv[2]);
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height] of [[320,568],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base.origin+'/')?r.continue():r.abort());
   const byId=id=>page.locator('#'+id);
   const focus=()=>page.evaluate(()=>document.activeElement.id);
   const plan=()=>page.evaluate(()=>({
    draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'),
    url:location.hash,
    picks:[...document.querySelectorAll('#planner-summary [data-planner-focus^="node:"]')].map(x=>x.dataset.plannerFocus.slice(5)).sort(),
   }));
   const select=async id=>{
    await byId('query').fill(id);await byId('query').press('Enter');await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.nodeId),id);
    await page.keyboard.press('Enter');
   };
   await page.goto(base.href);
   await byId('planner-class').selectOption({label:'Ranger'});
   await byId('planner-ascendancy').selectOption('Ranger1');
   await byId('planner-apply').press('Enter');
   const remove=page.getByRole('button',{name:'Remove point from plan',exact:true});
   const allocate=page.getByRole('button',{name:'Allocate',exact:true});
   const status=byId('planner-action-status');
   await select('56651');await allocate.press('Enter');
   await select('35234');await allocate.press('Enter');
   assert.equal(await focus(),'planner-refund');
   assert.equal(await remove.getAttribute('aria-describedby'),'planner-action-status');
   const full=await plan();
   assert.deepEqual(full.picks,['35234','56651']);assert.ok(full.draft);assert.equal(full.url,'');
   await select('56651');
   assert.equal(await remove.isDisabled(),true);
   assert.match(await status.innerText(),/Remove the passives farther along this path first/);
   await page.keyboard.press('Tab');assert.notEqual(await focus(),'planner-refund');
   assert.deepEqual(await plan(),full);
   await select('35234');await remove.press('Enter');
   assert.equal(await status.getAttribute('role'),'status');
   assert.equal(await status.innerText(),'Point removed from your plan.');
   assert.equal(await focus(),'planner-allocate');
   const saved=await plan();
   assert.deepEqual(saved.picks,['56651']);assert.ok(saved.draft);assert.notEqual(saved.draft,full.draft);assert.equal(saved.url,'');
   await page.reload();
   await byId('planner-summary').getByText('Ranger',{exact:true}).waitFor();
   assert.equal(await byId('planner-draft-status').textContent(),'Restored your draft from this browser.');
   assert.deepEqual(await plan(),saved);
   await byId('planner-inspect').press('Enter');
   assert.equal(await byId('planner-launch-status').innerText(),'Inspect only. Your current plan stays open in this tab when you return to the planner.');
   assert.equal(await byId('planner-draft-status').isVisible(),false);
   assert.equal(await byId('planner-draft-status').textContent(),'');
   assert.equal(await byId('planner-summary').isVisible(),false);
   assert.equal(await focus(),'enable-planner');
   assert.deepEqual(await plan(),saved);
   await page.keyboard.press('Enter');
   await byId('planner-summary').getByText('Ranger',{exact:true}).waitFor();
   await page.waitForFunction(()=>document.activeElement.id==='planner-choose');
   assert.equal(await byId('planner-launch-status').textContent(),'');
   assert.equal(await byId('planner-draft-status').isVisible(),false);
   assert.deepEqual(await plan(),saved);
   await select('35234');assert.equal(await allocate.isEnabled(),true);assert.equal(await remove.isDisabled(),true);
   await select('56651');assert.equal(await remove.isEnabled(),true);
   const summary=byId('planner-summary'),groups=summary.locator('details[data-key="totals"],details[data-key="picked"]');
   const disclosureState=await groups.evaluateAll(es=>es.map(e=>[e.dataset.key,e.open]));
   assert.equal(disclosureState.length,2);
   await remove.press('Enter');
   assert.equal(await status.innerText(),'Point removed from your plan.');
   assert.equal(await focus(),'planner-allocate');
   const empty=await plan();assert.deepEqual(empty.picks,[]);assert.ok(empty.draft);assert.equal(empty.url,'');
   assert.equal(await summary.locator('.planner-empty').innerText(),'No passives chosen yet. Allocate a passive to see its effects here.');
   assert.ok(await summary.locator('.planner-empty').isVisible());
   assert.ok(await groups.evaluateAll(es=>es.length===2&&es.every(e=>e.hidden&&e.inert)));
   assert.deepEqual(await groups.evaluateAll(es=>es.map(e=>[e.dataset.key,e.open])),disclosureState);
   await allocate.press('Enter');
   assert.equal(await focus(),'planner-refund');
   assert.deepEqual((await plan()).picks,['56651']);
   assert.equal(await summary.locator('.planner-empty').count(),0);
   assert.ok(await groups.evaluateAll(es=>es.length===2&&es.every(e=>!e.hidden&&!e.inert)));
   assert.deepEqual(await groups.evaluateAll(es=>es.map(e=>[e.dataset.key,e.open])),disclosureState);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.close();
   console.log('PASS',engine,width,'protected dependency, keyboard removal feedback and focus, exact saved draft after reload');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
