const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:850}});const base=new URL('/',process.argv[2]).href;
 await p.goto(base+'#filter-records');const rows=p.locator('[data-filter-records] ul>li');
 await rows.first().waitFor();assert.equal(await rows.count(),35);
 await p.locator('[data-filter-more]').press('Enter');await rows.nth(69).waitFor();
 const origin=rows.nth(45).getByRole('link');const href=await origin.getAttribute('href');
 await origin.press('Enter');await p.getByRole('textbox',{name:'Search item catalogue'}).waitFor();
 await p.goBack();await rows.nth(69).waitFor();assert.equal(await origin.getAttribute('href'),href);assert(await origin.evaluate(e=>e===document.activeElement));assert(await origin.evaluate(e=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const r=e.getBoundingClientRect();resolve(r.top>=0&&r.bottom<=innerHeight)})))));
 const query=p.getByRole('textbox',{name:'Search item filter records'});
 await query.fill('Vaal Crest Shield');await rows.first().waitFor();assert.equal(await rows.count(),1);
 await query.fill('');await rows.nth(34).waitFor();assert.equal(await rows.count(),35);
 console.log('PASS',width,'filter visit retains 70 rows and exact origin focus; new query resets');
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
