'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const hash='#history-grip-of-kulemak-100c',source='https://pathofexile2.com/community/post/12865/comment/16738#:~:text=Fixed%20a%20bug%20where%20the%20Grip%20of%20Kulemak';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:780},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
 try{
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const path='#page=search-roadmap';await p.goto(base+path);
 const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global');
 const cat=search.locator('#cat-global'),origin=search.locator('#source-global');
 const link=search.locator('[data-history-hotfix-note] a');
 for(const text of ['Grip of Kulemak','1.0.0c Grip of Kulemak']){
  await q.fill(text);
  await link.waitFor();
  a.equal(await link.count(),1);a.equal(await link.getAttribute('href'),hash);
  a.match(await link.innerText(),/1\.0\.0c patch note/);
  a.doesNotMatch(await link.innerText(),/Hotfix/i);
  await link.scrollIntoViewIfNeeded();let y=await p.evaluate(()=>scrollY);
  await link.press('Enter');
  const note=p.locator('section[aria-labelledby="history-patch-100c-12865"] '+hash);
  await note.waitFor();
  a.equal(new URL(p.url()).hash,hash);
  a.match(await note.innerText(),/randomly roll a Volatility-related modifier/);
  a.equal(await note.getByRole('link').getAttribute('href'),source);
  a.doesNotMatch(await note.innerText(),/existing copies|retroactiv|divine/i);
  await p.waitForFunction(id=>document.activeElement?.id===id,idFor(hash));
  await p.goBack();await link.waitFor();a.equal(await q.inputValue(),text);
  await p.waitForFunction(y=>Math.abs(scrollY-y)<=2&&document.activeElement?.id==='search-global',y);
 }
 for(const text of ['1.0.0b Grip of Kulemak','0.5.5 Grip of Kulemak','Grip of Kulemak II','Volatility']){
  await q.fill(text);a.equal(await link.count(),0,text);
 }
 await q.fill('Grip of Kulemak');await cat.selectOption('Support Gems');a.equal(await link.count(),0);
 await cat.selectOption('Unique Items');await origin.selectOption('CHECKED');await link.waitFor();
 a.equal(await link.getAttribute('href'),hash);await origin.selectOption('DRAFT');a.equal(await link.count(),0);
 console.log('PASS',engine,width,'exact Grip history source, current patch scope, Back, and negative search controls');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
function idFor(hash){return hash.slice(1);}
