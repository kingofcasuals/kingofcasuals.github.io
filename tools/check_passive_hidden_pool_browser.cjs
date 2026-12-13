const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),a=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for(const width of [390,1280]){
 const p=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});const q=id=>p.locator('#'+id);
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 await q('planner-class').selectOption('2');await q('planner-ascendancy').selectOption('Ranger1');await q('planner-apply').click();
 await q('query').fill('3987');await q('query').press('Enter');await q('results').locator('button').first().press('Enter');
 const aBtn=q('planner-allocate'),rBtn=q('planner-refund'),view=q('view'),picked=q('planner-summary').locator('.planner-pick');
 a.equal(await view.inputValue(),'whole');a.equal(await aBtn.isEnabled(),true);
 await view.selectOption('core');
 a.equal(await aBtn.isDisabled(),true);a.equal(await rBtn.isDisabled(),true);a.equal(await q('planner-preview-route').isVisible(),false);
 a.equal(await q('planner-action-status').textContent(),'Switch to Full tree to see and change this passive.');
 await aBtn.press('Enter');a.equal(await picked.count(),0);
 await view.selectOption('whole');await aBtn.press('Enter');a.equal(await picked.count(),1);
 await view.selectOption('core');await rBtn.press('Enter');a.equal(await picked.count(),1);
 await view.selectOption('whole');await rBtn.press('Enter');a.equal(await picked.count(),0);
 await q('query').fill('35234');await q('query').press('Enter');await q('results').locator('button').first().press('Enter');
 await q('planner-preview-route').press('Enter');a.equal(await q('planner-route').isVisible(),true);
 await view.selectOption('core');a.equal(await q('planner-route').isVisible(),false);a.equal(await picked.count(),0);
 console.log('PASS',width,'hidden-pool allocation/refund disabled, valid after return, stale routes cleared');await p.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
