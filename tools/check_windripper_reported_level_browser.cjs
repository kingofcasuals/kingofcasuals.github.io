'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const open=async id=>{await p.goto(base+'#item='+encodeURIComponent(id));return p.locator('[id="item-panel-'+id+'"]');};
  const named=await open('unique:windripper:regular'),report=named.locator('[data-item-reported-grant-level="perfect_squall"]');
  await report.waitFor();a.equal(await report.count(),1);
  a.match(await report.innerText(),/^Reported skill level: 14\./);
  a.deepEqual(await report.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://poe2db.tw/us/Windripper','https://mobalytics.gg/poe-2/database/weapons/windripper']);
  a.match(await named.locator('[data-item-manual-weapon-skill="perfect_squall"]').innerText(),/Perfect Timing.*Whirlwind/);
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const regular=await open('base:greatbow:regular');
  await regular.waitFor();a.doesNotMatch(await regular.innerText(),/Perfect Squall/);
  a.equal(await regular.locator('[data-item-reported-grant-level]').count(),0);
  await p.close();
  console.log('PASS',engine,width,'Windripper reported tooltip and ordinary Greatbow control');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
