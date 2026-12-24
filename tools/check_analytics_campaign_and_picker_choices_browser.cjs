'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE}); try{
for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=analytics');const ana=p.locator('#page-analytics.active');
  const draw=ana.locator('.coverage-drawer');await draw.locator('summary').press('Enter');
  const card=draw.locator('.kpi').filter({has:p.getByText('Campaign Scope',{exact:true})});
  await card.getByText('Early Access 0.1.0 → 1.0.0 launch',{exact:true}).waitFor();
  A.equal((await card.locator('.kpi-val').innerText()).trim(),'3 → 6 Acts');
  const counts=draw.locator('.kpi').filter({has:p.getByText('Patches Tracked',{exact:true})});A.equal((await counts.locator('.kpi-val').innerText()).trim(),'12');
  // Selected 1.0.1 entries count as a tracked patch, not an expansion.
  A.equal(await p.evaluate(()=>DATA.patches.filter(q=>q.ver==='1.0.1'&&q.partial_index===true).length),1);
  await p.goto(base+'#skill-synergy');
  const picker=p.locator('#page-p100.active #skill-synergy-picker[open]'); const summary=picker.locator('summary');await summary.waitFor();
  const main=picker.locator('#synergy-weapon'), swap=picker.locator('#synergy-swap'), skill=picker.locator('#synergy-skill');
  await main.selectOption('bow');await swap.selectOption('crossbow');await skill.selectOption('picker-glacial-bolt');
  const result=picker.locator('#synergy-result');A.match(await result.innerText(),/set 2 only: switch to crossbow/i);
  const link=picker.locator('#synergy-browse-classes');await link.press('Enter');
  await p.locator('#page-classes.active').waitFor();A.equal(new URL(p.url()).hash,'#page=classes');
  await p.goBack();await summary.waitFor();A.equal(new URL(p.url()).hash,'#skill-synergy');
  A.deepEqual([await main.inputValue(),await swap.inputValue(),await skill.inputValue()],['bow','crossbow','picker-glacial-bolt']);
  A.match(await result.innerText(),/set 2 only: switch to crossbow/i);
  console.log('PASS',e,width,'explicit Analytics endpoints and exact Picker choices preserved through Browse classes + Back');
 }finally{await p.close()}
}
}finally{await b.close()}})().catch(x=>{console.error(x);process.exitCode=1});
