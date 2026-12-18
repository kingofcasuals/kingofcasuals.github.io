const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await browserType.launch({executablePath});
 try{
  for(const width of [390,2048]){
   const ctx=await b.newContext({viewport:{width,height:900}});
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(9000);
   await p.goto(base+'#page=analytics',{waitUntil:'domcontentloaded'});
   const upcoming=p.locator('.momentum-change-group').filter({hasText:'New in 1.0'});
   const history=p.getByRole('heading',{name:'Who changed in 1.0?'});
   const chart=p.locator('#chart-ascendancy');
   const lab=p.locator('#momentum-lab');
   await history.waitFor();
   assert.equal((await p.locator('.nav-link[data-page="analytics"] > span').first().textContent()).trim(),'2. Patch Analysis');
   assert.match(await p.locator('.page-tab[data-page="analytics"]').textContent(),/Patch Analysis$/);
   assert.match(await p.locator('#pagerInfo').textContent(),/ — Patch Analysis$/);
   await p.getByRole('heading',{name:/^Patch Analysis\b/}).waitFor();
   assert.equal(await p.getByRole('heading',{name:'Optional Momentum Score',exact:true}).count(),1);
   const summary=upcoming.locator('summary');
   assert.match(await summary.textContent(),/Assassin.*Infiltrator.*Knight.*Master at Arms/);
   assert.match(await p.locator('.momentum-change-group').filter({has:p.locator('summary strong').getByText('Buffed',{exact:true})}).locator('summary').textContent(),/Titan/);
   await summary.press('Enter');
   assert.match(await upcoming.locator('ul').innerText(),/Assassin/);
   assert.equal(await chart.isVisible(),false);
   assert.equal(await lab.getByText(/does not mean a stronger or more popular build/).isVisible(),false);
   await lab.locator(':scope > summary').click();
   await chart.waitFor();
   assert.match(await lab.innerText(),/does not mean a stronger or more popular build, cheaper or more expensive gear, or an easier playstyle/);
   assert.equal(await chart.getByRole('link',{name:/Assassin patch history/}).count(),0);
   assert.match(await lab.innerText(),/Open “View Ascendancy score calculations” to see how each score was calculated/);
   const calculations=lab.locator('details.chart-data-fallback > summary').filter({hasText:/^View Ascendancy score calculations$/});
   await calculations.press('Enter');
   assert.equal(await calculations.locator('xpath=..').getAttribute('open'),'');
   await calculations.press('Enter');
   const titan=chart.getByRole('link',{name:/Titan patch history/});
   const defaultTitan=await titan.getAttribute('aria-label');
   const buff=lab.getByRole('slider',{name:'Score points per listed buff'});
   await buff.fill('25');
   assert.notEqual(await titan.getAttribute('aria-label'),defaultTitan);
   await lab.getByRole('button',{name:'Reset to defaults'}).click();
   assert.equal(await titan.getAttribute('aria-label'),defaultTitan);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await upcoming.getByRole('link',{name:'Shadow patch history'}).first().click();
   await p.locator('#page-classes.active #cls-shadow').waitFor();
   assert.doesNotMatch(await p.locator('#cls-shadow').innerText(),/\d+\/100/);
   await p.goBack();await history.waitFor();
   assert.equal(await upcoming.getAttribute('open'),'');
   console.log('PASS '+engine+' '+width+'px: names first, no debut score, optional math, keyboard control and native history');
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
