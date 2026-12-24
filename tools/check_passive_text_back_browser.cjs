async function checkVersion(archive){
const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium';
const sourceLink='#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.WyI0IixudWxsLG51bGwsWyI1MzUiLCI0MzQ2IiwiNDUxOSIsIjg5NzUiLCIxMDM2NCIsIjExNjA0IiwiMTM3MjQiLCIxNjM4NyIsIjE2NzA1IiwiMTcwODgiLCIxNzI0OCIsIjIwNjc3IiwiMzQ2MjEiLCI1Mzk2MCIsIjU1MzQyIiwiNTYwNDUiLCI2MTE5NiJdLFtbIjg5NzUiLCJzIl0sWyIxMTYwNCIsInMiXSxbIjE2Mzg3IiwicyJdLFsiMTY3MDUiLCJzIl0sWyIxNzA4OCIsInMiXSxbIjE3MjQ4IiwicyJdLFsiNTM5NjAiLCJzIl0sWyI1NTM0MiIsInMiXSxbIjU2MDQ1IiwicyJdLFsiNjExOTYiLCJzIl1dLCJzIl0';
return (async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,proxy:process.env.GUIDE_PROXY?{server:process.env.GUIDE_PROXY}:undefined});try{
for(const w of [390,1440]){
const phone=w===390,p=await b.newPage({viewport:{width:w,height:phone?640:900},isMobile:phone&&engine!=='firefox',hasTouch:phone,ignoreHTTPSErrors:!!process.env.GUIDE_PROXY});
const url=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href,prefix=archive?'#passive-node=':'#passive-node-101=',hash=prefix+'8975',q=id=>p.locator('#'+id),picked=q('planner-summary').locator('[data-key="picked"]');
const count=()=>picked.locator('.planner-pick').count(),getLink=()=>q('node').locator('a[href*="'+prefix+'"]'),selected=async()=>a.equal(await getLink().getAttribute('href'),'../'+hash);
await p.goto(url+sourceLink);await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();
await picked.locator('summary').click();a.equal(await count(),17);
await picked.locator('[data-planner-focus="node:13724"]').click();await q('planner-refund').click();a.equal(await count(),16);a.equal(p.url(),url);
await p.evaluate(()=>history.replaceState({...history.state,sentinel:'keep'},''));
await picked.locator('[data-planner-focus="node:8975"]').click();await selected();
const draft=await p.evaluate(()=>localStorage.getItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
const leave=async()=>{const link=getLink();a.equal(await link.getAttribute('target'),null);if(phone)await link.tap();else await link.click();await p.waitForURL('**/'+hash);await p.getByRole('link',{name:archive?'Link to this preview record':'Link to this 1.0.1 passive',includeHidden:true}).waitFor({state:'attached'});a.equal(await p.getByRole('link',{name:archive?'Link to this preview record':'Link to this 1.0.1 passive',includeHidden:true}).getAttribute('href'),hash);};
const back=async()=>{await p.goBack({waitUntil:'domcontentloaded'});await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();a.equal(p.url(),url);await selected();a.equal(await count(),16);a.ok(await picked.evaluate(el=>el.open));a.equal(await p.evaluate(()=>history.state.sentinel),'keep');a.equal(await p.evaluate(()=>localStorage.getItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')),draft);a.equal(await p.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'back_forward');};
await leave();await back();await p.goForward({waitUntil:'domcontentloaded'});a.equal(new URL(p.url()).hash,hash);await back();await leave();await back();
await p.reload();await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();a.equal(await q('node').locator('h2').textContent(),'Shadow starting point');a.ok(!await picked.evaluate(el=>el.open));a.equal(await count(),16);
await p.goto(url);await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();a.equal(await q('node').locator('h2').textContent(),'Shadow starting point');a.equal(await count(),16);
console.log('PASS',w,'cold text detail Back/Forward, repeated link, exact view and draft preservation, reload/fresh URL');
await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
