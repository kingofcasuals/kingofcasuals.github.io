const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE);
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:850}});await p.goto(new URL('/#page=analytics',process.argv[2]).href);
 const expansion=p.locator('#chart-growth + details');await expansion.waitFor();a.equal(await expansion.getAttribute('open'),null);
 await expansion.locator('summary').press('Enter');a.equal(await expansion.locator('thead th[scope=col]').count(),4);a.ok(await expansion.locator('tbody th[scope=row]').count()>5);
 await p.locator('#momentum-lab>summary').press('Enter');const score=p.locator('#momentum-score-table');
 a.equal(await score.evaluate(d=>d.nextElementSibling===document.getElementById('chart-ascendancy')),width<=680);
 await score.locator('summary').press('Space');a.equal(await score.locator('thead th[scope=col]').count(),4);a.ok(await score.locator('tbody th[scope=row]').count()>10);a.equal(await score.getByText('Infiltrator').count(),0);
 const first=await score.locator('tbody').innerText();await p.locator('#sl-buff').press('End');a.notEqual(await score.locator('tbody').innerText(),first);a.equal(await score.getAttribute('open'),'');
 a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);console.log('PASS',width,'closed native disclosures; column/row headers; keyboard; slider updates without closing; no page overflow');
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
