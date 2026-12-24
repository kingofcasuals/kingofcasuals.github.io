async function checkVersion(archive){
const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
return (async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
const c=await b.newContext({viewport:{width:390,height:640},isMobile:true,hasTouch:true});const url=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href,x=await c.newPage();
const q=(p,id)=>p.locator('#'+id);
const choose=async(p,name,asc)=>{await q(p,'planner-class').selectOption({label:name});if(asc)await q(p,'planner-ascendancy').selectOption({label:asc});await q(p,'planner-apply').tap();};
const tap=async(p,id)=>{await q(p,'query').fill(id);await q(p,'query').press('Enter');await q(p,'results').locator('button').first().tap();await q(p,'map').scrollIntoViewIfNeeded();const r=await q(p,'map').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);};
const share=url+'#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.'+Buffer.from(JSON.stringify(['1','Witch2',null,['44871','56216'],[['56216','i']],'i'])).toString('base64url');
await x.goto(url,{waitUntil:'domcontentloaded'});await q(x,'planner-class').waitFor({timeout:60000});await q(x,'planner-choose-cancel').tap();a.equal(await q(x,'planner-identity').evaluate(d=>d.open),false);a.equal(x.url(),url);await q(x,'planner-choose').tap();await choose(x,'Ranger','Deadeye');await tap(x,'56651');await q(x,'planner-summary').getByText('Ranger',{exact:true}).waitFor();a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),1);
await q(x,'planner-focus').tap();a.equal(await q(x,'planner-focus').getAttribute('aria-pressed'),'true');
await q(x,'planner-focus').tap();a.equal(await q(x,'planner-focus').getAttribute('aria-pressed'),'false');a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),1);
await x.goto(share);await q(x,'planner-summary').getByText('Witch',{exact:true}).waitFor();a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),2);await x.goBack();await q(x,'planner-summary').getByText('Ranger',{exact:true}).waitFor();a.equal(x.url(),url);a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),1);
await x.goForward();await q(x,'planner-summary').getByText('Witch',{exact:true}).waitFor();a.equal(x.url(),share);await x.goBack();await x.reload({waitUntil:'domcontentloaded'});await q(x,'planner-summary').getByText('Ranger',{exact:true}).waitFor({timeout:60000});a.equal(await q(x,'planner-summary').locator('.planner-pick').count(),1);
const fresh=await c.newPage();await fresh.goto(url);await q(fresh,'planner-summary').getByText('Ranger',{exact:true}).waitFor();await fresh.goto(share);await q(fresh,'planner-summary').getByText('Witch',{exact:true}).waitFor();await fresh.goBack();await q(fresh,'planner-summary').getByText('Ranger',{exact:true}).waitFor();a.equal(fresh.url(),url);a.equal(await q(fresh,'planner-summary').locator('.planner-pick').count(),1);
console.log('PASS touch Focus exit, initial chooser cancel/reopen, bare Back/Forward, reload, and fresh resumed draft history');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
