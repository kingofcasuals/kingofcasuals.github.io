async function checkVersion(archive){
const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const link='#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.WyI0IixudWxsLG51bGwsWyI1MzUiLCI0MzQ2IiwiNDUxOSIsIjg5NzUiLCIxMDM2NCIsIjExNjA0IiwiMTM3MjQiLCIxNjM4NyIsIjE2NzA1IiwiMTcwODgiLCIxNzI0OCIsIjIwNjc3IiwiMzQ2MjEiLCI1Mzk2MCIsIjU1MzQyIiwiNTYwNDUiLCI2MTE5NiJdLFtbIjg5NzUiLCJzIl0sWyIxMTYwNCIsInMiXSxbIjE2Mzg3IiwicyJdLFsiMTY3MDUiLCJzIl0sWyIxNzA4OCIsInMiXSxbIjE3MjQ4IiwicyJdLFsiNTM5NjAiLCJzIl0sWyI1NTM0MiIsInMiXSxbIjU2MDQ1IiwicyJdLFsiNjExOTYiLCJzIl1dLCJzIl0';
return (async()=>{const b=await pw[process.env.GUIDE_ENGINE||'chromium'].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,proxy:process.env.GUIDE_PROXY?{server:process.env.GUIDE_PROXY}:undefined});try{
for(const width of [390,1440]){
 const phone=width===390,p=await b.newPage({viewport:{width,height:phone?640:900},isMobile:phone,hasTouch:phone,ignoreHTTPSErrors:!!process.env.GUIDE_PROXY});
 const prefix=archive?'#passive-node=':'#passive-node-101=',q=id=>p.locator('#'+id),picked=q('planner-summary').locator('[data-key="picked"]');
 await p.goto(new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href+link);
 await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();
 a.equal(await q('planner-summary').getByText(archive?'These are the points you’ve spent here. Quest rewards and weapon set points aren’t counted. This preview allows up to 8 Ascendancy points.':'These are the points you’ve spent here. Quest rewards and weapon set points aren’t counted.',{exact:true}).count(),1);
 if(!archive)a.equal(await q('planner-summary').locator('#planner-ascendancy-budget-note').count(),0,'no Ascendancy chosen, no cap caveat');
 await picked.locator('summary').click();a.equal(await picked.locator('.planner-pick').count(),17);
 for(const [id,keyboard] of [['8975',false],['13724',true]]){
  const row=picked.locator('[data-planner-focus="node:'+id+'"]');if(phone&&!keyboard)await row.tap();else await row.press('Enter');
  a.equal(await q('node').locator('a[href*="'+prefix+'"]').getAttribute('href'),'../'+prefix+id);
  a.ok(await p.evaluate(()=>document.activeElement===document.querySelector('#node h2')));
  const back=q('planner-show-selected-map'),canvas=q('map');
  if(!phone){a.ok(!await back.isVisible());continue;}
  a.ok((await canvas.boundingBox()).y+(await canvas.boundingBox()).height<0,'reproduces offscreen canvas with 17 chosen nodes');
  const zoom=await q('zoom-level').textContent(),before=p.url();
  if(keyboard){await p.keyboard.press('Tab');a.equal(await p.evaluate(()=>document.activeElement.id),'planner-show-selected-map');await p.keyboard.press('Enter');}else await back.tap();
  const bounds=await canvas.boundingBox();a.ok(bounds.y>=0&&bounds.y+bounds.height<=640);a.equal(await p.evaluate(()=>document.activeElement.id),'map');a.equal(await q('zoom-level').textContent(),zoom);a.equal(p.url(),before);a.equal(await picked.locator('.planner-pick').count(),17);
  a.equal(await q('node').locator('a[href*="'+prefix+'"]').getAttribute('href'),'../'+prefix+id);
 }
 console.log('PASS',width,phone?'17-node ledger keeps exact Details, touch and keyboard reveal map without changing zoom or plan':'original Highlight→Details focus unchanged and Show on map hidden');await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
