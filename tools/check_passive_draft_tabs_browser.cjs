const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
const c=await b.newContext({viewport:{width:390,height:640},isMobile:true,hasTouch:true});const url=process.argv[2]+'passive-map/',x=await c.newPage(),y=await c.newPage();
const q=(p,id)=>p.locator('#'+id);
const choose=async(p,name,asc)=>{await q(p,'planner-class').selectOption({label:name});if(asc)await q(p,'planner-ascendancy').selectOption({label:asc});await q(p,'planner-apply').tap();};
const tap=async(p,id)=>{await q(p,'query').fill(id);await q(p,'query').press('Enter');await q(p,'results').locator('button').first().tap();await q(p,'map').scrollIntoViewIfNeeded();const r=await q(p,'map').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);};
await x.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(Error('test clipboard denied'))}}));await x.goto(url);await y.goto(url);await choose(x,'Ranger','Deadeye');await tap(x,'56651');a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),1);
await q(x,'planner-draft-status').getByText('Draft saved in this browser.',{exact:true}).waitFor();
await q(x,'planner-inspect').tap();
a.equal(await q(x,'planner-draft-status').isVisible(),false);a.equal(await q(x,'planner-draft-status').textContent(),'');
a.equal(await q(x,'planner-summary').isVisible(),false);
a.match(await q(x,'planner-launch-status').innerText(),/^Inspect only\./);
await choose(y,'Witch');await tap(y,'4739');a.equal(await q(y,'planner-summary').locator('.planner-pick').count(),1);
await q(x,'planner-draft-status').getByText('The saved draft changed while you were away. Copy this build link before closing to keep this plan.',{exact:true}).waitFor();a.equal(await q(x,'planner-summary').isVisible(),false);
await q(x,'enable-planner').tap();await q(x,'planner-summary').getByText('Ranger',{exact:true}).waitFor();
a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),1);
a.equal(await q(x,'planner-draft-status').innerText(),'The saved draft changed while you were away. Copy this build link before closing to keep this plan.');await q(y,'planner-draft-status').getByText('Draft saved in this browser.',{exact:true}).waitFor();
await q(x,'planner-copy-build').tap();const share=await q(x,'planner-build-url').inputValue();a.match(share,/#build=/);await y.close();await x.close();const z=await c.newPage();await z.goto(url);await q(z,'planner-summary').getByText('Witch',{exact:true}).waitFor();a.equal(await q(z,'planner-summary').locator('.planner-pick').count(),1);const linked=await c.newPage();await linked.goto(share);await q(linked,'planner-summary').getByText('Ranger',{exact:true}).waitFor();a.equal(await q(linked,'planner-ascendancy').inputValue(),'Ranger1');a.equal(await q(linked,'planner-summary').locator('.planner-pick').count(),1);console.log('PASS cross-tab warning, latest draft recovery, and copied older build preserves class, Ascendancy and pick');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
