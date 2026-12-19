'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const canonical='#item='+encodeURIComponent('unique:molten-tenet:regular');
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:e==='chromium'?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});try{
for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
 await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.goto(base);const home=p.locator('#home-build-query');await home.fill('Infernoclasp');await home.press('Enter');
 const search=p.locator('#search-global'),row=p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]');
 await row.waitFor();assert.equal(await search.inputValue(),'Infernoclasp');
 const cta=row.locator('[data-patch-stats-link]');
 if(!await cta.isVisible())await row.getByRole('button',{name:'Details for Molten Tenet'}).press('Enter');
 await cta.waitFor();assert.equal(await cta.getAttribute('href'),canonical);assert.equal(await cta.innerText(),'Open the 1.0 Molten Tenet card →');
 assert.ok(await row.locator('a[href*="Infernoclasp"]').count(),'former-name source still present');
 assert.match(await row.innerText(),/Existing copies are unchanged|Your old Infernoclasp won’t gain these changes/);
 const current=async()=>{
  assert.equal(new URL(p.url()).hash,canonical);
  const item=p.getByRole('region',{name:'Molten Tenet item details',exact:true});
  await item.getByRole('heading',{name:'Molten Tenet item details',exact:true}).waitFor();
  await item.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
  assert.match(await item.innerText(),/Plated Belt|Plate Belt/i);
 };
 const openedSelector='.item-catalogue-open > button[data-item-id="unique:molten-tenet:regular"]';
 const opened=p.locator(openedSelector);
 await cta.press('Enter');await p.waitForURL(base+canonical);await current();
 await p.waitForFunction(sel=>document.activeElement.matches(sel),openedSelector);
 assert.ok(await opened.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
 await p.keyboard.press('Tab');
 assert.ok(await p.getByRole('region',{name:'Molten Tenet item details',exact:true}).getByRole('button',{name:'Close item details',exact:true}).evaluate(el=>el===document.activeElement));
 await p.goBack();await cta.waitFor();await p.waitForFunction(()=>document.activeElement?.matches('[data-patch-stats-link]'));
 assert.equal(await search.inputValue(),'Infernoclasp');assert.equal(await row.evaluate(x=>x.classList.contains('open')),true);
 assert.equal(await p.locator('[data-item-scope] [value=patch]').getAttribute('aria-pressed'),'true');
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.ok(await cta.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
 await p.goForward();await p.waitForURL(base+canonical);await current();
 assert.ok(!await opened.evaluate(el=>el===document.activeElement),'Forward did not reuse keyboard arrival');
 await p.goBack();await cta.waitFor();
 const newTab=p.context().waitForEvent('page');
 await cta.click({modifiers:['Control']});
 const otherTab=await newTab;
 await otherTab.waitForURL(base+canonical);
 assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
 await otherTab.close();
 await cta.waitFor();await cta.click();await p.waitForURL(base+canonical);await current();
 assert.ok(!await opened.evaluate(el=>el===document.activeElement),'Pointer did not reuse keyboard arrival');
 await p.goBack();await row.waitFor();
 assert.equal(await p.evaluate(()=>document.activeElement?.matches('[data-patch-stats-link]')),false);
 await search.fill('Foxshade');await p.locator('#container-global .entry-row').first().waitFor();
 assert.equal(await p.locator('#container-global [data-patch-stats-link]').count(),0);
 await p.goto(base+'#page=classes');const cs=p.locator('#classSearch');await cs.fill('Abyssal Lich');
 const lich=p.getByRole('button',{name:'History for Lich',exact:true}), hint=p.locator('#class-abyssal-lich-match');
 await hint.waitFor();assert.equal(await hint.innerText(),'Matches Abyssal Lich, a Lich variant');
 assert.equal(await lich.getAttribute('aria-describedby'),'class-abyssal-lich-match');
 assert.equal(await lich.getAttribute('aria-expanded'),'false');
 for(const term of ['abyssal','abyssal li']){
  await cs.fill(term);await hint.waitFor();
  assert.equal(await lich.getAttribute('aria-describedby'),'class-abyssal-lich-match');
  assert.equal(await lich.getAttribute('aria-expanded'),'false');
  assert.equal(await cs.inputValue(),term);
 }
 for(const term of ['lich','Witch','abyssal life']){
  await cs.fill(term);assert.equal(await hint.count(),0,term);
 }
 await p.close();console.log('PASS',e,width,'exact Molten Tenet link, Back, Forward, pointer/other item negatives, collapsed Abyssal Lich match');
}
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
