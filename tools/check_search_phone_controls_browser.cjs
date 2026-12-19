const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),eng=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[eng].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{for(const width of [320,390,760,761,1280]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'#items');const version=p.getByRole('combobox',{name:'Version'});await version.waitFor();
 const scope=p.getByRole('group',{name:'Search scope'}), search=p.getByRole('textbox',{name:'Search item catalogue'});
 const catalogueScope=scope.getByRole('button',{name:'Item catalogue',exact:true});
 const filterScope=scope.getByRole('button',{name:'1.0 loot-filter changes',exact:true});
 const filterMiss='No matches in GGG’s loot-filter changes. To look up an item and its stats, choose Item catalogue.';

 const metrics=await p.locator('[data-item-scope] button,#search-global,[data-item-results] select').evaluateAll(ns=>ns.map(n=>[n.getBoundingClientRect().height,getComputedStyle(n).fontSize]));
 assert.equal(metrics.length,5);
 if(await p.evaluate(()=>matchMedia("(max-width:760px)").matches)){assert.ok(metrics.every(([h])=>h>=44));assert.deepEqual(metrics.slice(3).map(x=>x[1]),['16px','16px']);}
 else if(process.env.GUIDE_BASELINE){
  const before=await b.newPage({viewport:{width,height:850}});await before.goto(process.env.GUIDE_BASELINE+'#items');
  await before.getByRole('combobox',{name:'Version'}).waitFor();
  const original=await before.locator('[data-item-scope] button,#search-global,[data-item-results] select').evaluateAll(ns=>ns.map(n=>[n.getBoundingClientRect().height,getComputedStyle(n).fontSize]));
  assert.ok(metrics.every(([h,font],i)=>font===original[i][1]&&Math.abs(h-original[i][0])<.05),'desktop sizing must match the release (allowing subpixel browser rounding)');await before.close();
 }
 await scope.getByRole('button',{name:'1.0 loot-filter changes'}).press('Enter');
 const filterSearch=p.getByRole('textbox',{name:'Search item filter records'});await filterSearch.waitFor();
 await p.keyboard.press('Tab');assert.ok(await filterSearch.evaluate(n=>n===document.activeElement));assert.equal(await filterSearch.evaluate(n=>getComputedStyle(n).outlineStyle),'solid');
 if(width<=390){
  const filterStatus=p.getByRole('region',{name:'Official 1.0 item filter records'}).getByRole('status');
  const len=await p.evaluate(()=>history.length);
  await filterSearch.fill('Ingenuity');
  const noMatch=filterStatus.filter({hasText:filterMiss});
  await noMatch.waitFor();
  assert.equal(await filterScope.getAttribute('aria-pressed'),'true');
  assert.ok(await filterSearch.evaluate(n=>n===document.activeElement));
  assert.equal(await p.evaluate(()=>history.length),len);
  await p.keyboard.press('Shift+Tab');
  assert.ok(await filterScope.evaluate(n=>n===document.activeElement));
  await p.keyboard.press('Shift+Tab');
  assert.ok(await catalogueScope.evaluate(n=>n===document.activeElement));
  await p.keyboard.press('Enter');
  await p.waitForURL(/#items$/);
  await search.waitFor();
  assert.equal(await search.inputValue(),'Ingenuity');
  await p.getByRole('region',{name:'Item catalogue',exact:true}).getByRole('button',{name:'Details for Ingenuity',exact:true}).waitFor();
  await p.goBack();
  await p.waitForURL(/#filter-records$/);
  await noMatch.waitFor();
  assert.equal(await filterSearch.inputValue(),'Ingenuity');
  assert.equal(await filterScope.getAttribute('aria-pressed'),'true');
  await p.goForward();
  await search.waitFor();
  assert.equal(await search.inputValue(),'Ingenuity');
  await search.fill('');
 }else{
  await catalogueScope.press('Enter');await search.waitFor();
 }
 if(width<=390){
  const feedback=p.locator('[data-item-status]');
  for(const [query,text] of [['zzzzzzz','No match'],['Kaom','Showing']]){
   await search.fill(query);
   await feedback.filter({hasText:text}).waitFor();
   const gap=await feedback.evaluate(n=>n.getBoundingClientRect().top-document.getElementById('search-global').getBoundingClientRect().bottom);
   assert.ok(gap>=0&&gap<=44,`Catalogue feedback is ${gap}px from the query at ${width}px`);
  }
  await search.fill('');
 }
 await version.selectOption('all');await p.getByRole('button',{name:'Hide items',exact:true}).waitFor();
 const panel=p.getByRole('region',{name:'Item catalogue',exact:true}),status=panel.getByRole('status');
 const next=panel.getByRole('button',{name:'Next results'});await next.press('Enter');
 await p.waitForURL(/#items=2$/);
 await p.waitForFunction(()=>document.activeElement?.closest('[aria-label*="Page 2 of"]')!==null && document.activeElement?.closest('[aria-label*="Page 2 of"]')!==undefined);
 assert.match(await status.innerText(),/Showing 26–50/);
 const previous=panel.getByRole('button',{name:'Previous results'});await previous.press('Enter');
 await p.waitForURL(/#items$/);await p.waitForFunction(()=>document.querySelector('[data-item-status]')?.textContent.includes('Showing 1–25'));
 // Use a trusted keyboard activation and real browser history, not the Close button.
 await version.selectOption('historic');await search.fill('Forbidden Gaze');
 const row=panel.getByRole('button',{name:'Details for Forbidden Gaze',exact:true});
 await row.press('Enter');await p.getByRole('region',{name:'Forbidden Gaze item details',exact:true}).waitFor();
 await p.waitForURL(/#item=/);
 await p.goBack();await p.waitForURL(/#items$/);
 const returned=await row.elementHandle();
 await p.waitForFunction(el=>document.activeElement===el && el.matches(':focus-visible'),returned);
 assert.equal(await row.getAttribute('aria-expanded'),'false');
 assert.equal(await search.inputValue(),'Forbidden Gaze');
 assert.equal(await version.inputValue(),'historic');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow after browser Back');
 const scrollTop=p.getByRole('button',{name:/Back to Top/i});await scrollTop.click();await p.waitForFunction(()=>scrollY<=1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const retry=await b.newPage({viewport:{width,height:850}});let attempts=0;
 await retry.route('**/*',r=>!r.request().url().startsWith(base)?r.abort():/item-catalogue\/index\.[a-f0-9]+\.json/.test(r.request().url())&&++attempts===1?r.fulfill({status:503,body:'offline'}):r.continue());
 await retry.goto(base+'#items');
 const retryBtn=retry.getByRole('button',{name:'Retry item catalogue'});await retryBtn.press('Enter');
 await retry.getByRole('combobox',{name:'Version'}).waitFor();
 assert.equal(attempts,2); await retryBtn.waitFor({state:"detached"});
 await retry.close();
 console.log('PASS',eng,width,'touch/desktop sizing, keyboard focus, scope, pagination, Details Back focus, Back to Top and Retry; no overflow');await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
