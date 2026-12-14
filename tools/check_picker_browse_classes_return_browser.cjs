const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const width of [320,390,1280]){
 const ctx=await b.newContext({viewport:{width,height:820},reducedMotion:'reduce'});
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 try{const p=await ctx.newPage(), l=s=>p.locator(s); p.setDefaultTimeout(8000);
 const browse=l('#synergy-browse-classes'), picker=l('#page-p100.active #skill-synergy-picker[open]'), result=l('#synergy-result');
 const classes=l('#page-classes.active'), hash=()=>new URL(p.url()).hash;
 const focused=async()=>p.waitForFunction(()=>document.activeElement.id==='synergy-browse-classes');
 const snapshot=async()=>Promise.all(['#synergy-weapon','#synergy-swap','#synergy-skill'].map(s=>l(s).inputValue()).concat(result.innerText()));
 await p.goto(base+'#skill-synergy');await picker.waitFor();
 assert.notEqual(await p.evaluate(()=>document.activeElement.id),'synergy-browse-classes','cold starts with no stolen focus');
 await l('#synergy-weapon').selectOption('bow');await l('#synergy-swap').selectOption('armoured-shield');await l('#synergy-skill').selectOption('picker-shield-wall');
 const before=await snapshot(), history=await p.evaluate(()=>window.history.length);
 await browse.press('Enter');await classes.waitFor();assert.equal(hash(),'#page=classes');assert.equal(await p.evaluate(()=>window.history.length),history+1);
 await p.goBack();await focused();assert.deepEqual(await snapshot(),before);assert.equal(hash(),'#skill-synergy');
 await p.goForward();await classes.waitFor();await p.goBack();await focused();
 await browse.click();await classes.waitFor();await p.goBack();await picker.waitFor();assert.notEqual(await p.evaluate(()=>document.activeElement.id),'synergy-browse-classes','pointer same entry does not inherit stale marker');
 // Use the visible Pages control at phone widths; desktop still exercises its tab.
 if(width<=680){
  const menu=l('#mobile-pages-toggle');assert.equal(await menu.getAttribute('aria-expanded'),'false');
  await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'true');
  await l('#sidebar .nav-link[data-page="search-roadmap"]').click();
 }else await p.getByRole('button',{name:/P7 Global Search/}).first().click();
 await l('#page-search-roadmap.active').waitFor();assert.equal(hash(),'#page=search-roadmap');
 if(width<=680)await p.waitForFunction(()=>document.querySelector('#mobile-pages-toggle').getAttribute('aria-expanded')==='false');
 await p.goBack();await picker.waitFor();
 assert.deepEqual(await snapshot(),before);assert.notEqual(await p.evaluate(()=>document.activeElement.id),'synergy-browse-classes');
 await p.goto(base+'#page=p100');await l('#page-p100.active').waitFor();const summary=l('#skill-synergy-picker summary'); if(!await picker.count())await summary.press('Enter');await browse.press('Enter');await classes.waitFor();await p.goBack();await focused();assert.equal(hash(),'#page=p100');
 console.log('PASS',width,'keyboard exact focus on ordinary Back/Forward, variant hash, preserved selection, no pointer/cold/Search takeover');
 }finally{await ctx.close()}
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
