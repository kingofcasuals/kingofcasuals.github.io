const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [320,390,1280,1920]){
  const p=await b.newPage({viewport:{width,height:800},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=search-roadmap');
  const scope=p.getByRole('combobox',{name:'Record scope'});
  const count=p.locator('#count-global'),summary=p.locator('#global-scope-summary');
  const search=p.locator('#search-global'),category=p.locator('#cat-global');
  const broaden=p.getByRole('button',{name:'Show documented records',exact:true});
  const result=p.locator('#container-global');
  await scope.waitFor();
  const coverage=p.locator('#global-coverage-details'),coverageTitle=coverage.locator(':scope > summary'),stats=coverage.locator('#global-scope-copy');
  const hint=p.locator('#global-scope-hint');
  assert.equal(await scope.count(),1);
  assert.equal(await scope.getAttribute('aria-describedby'),'global-scope-hint');
  assert.equal(await p.locator('#scope-global').count(),0,'no duplicated indexed-total heading');
  const closedCoverage=async()=>{
   assert.ok(await coverageTitle.isVisible());assert.equal(await coverage.evaluate(e=>e.open),false);
   assert.equal(await stats.isVisible(),false);
   assert.doesNotMatch(await summary.innerText(),/patch records total|gem records with numbers from any version|\d+ partial, \d+ complete/);
  };
  const readCoverage=async()=>{
   await closedCoverage();
   const before=await p.evaluate(()=>({hash:location.hash,depth:history.length,count:document.getElementById('count-global').innerText}));
   await coverageTitle.press('Enter');
   assert.ok(await coverage.evaluate(e=>e.open&&e.firstElementChild===document.activeElement));
   assert.ok(await stats.isVisible());const text=await stats.innerText();
   assert.equal(text,await coverage.evaluate(e=>e.parentElement.dataset.fullCopy));
   await coverageTitle.press('Space');await closedCoverage();
   assert.ok(await coverageTitle.evaluate(e=>e===document.activeElement));
   assert.deepEqual(await p.evaluate(()=>({hash:location.hash,depth:history.length,count:document.getElementById('count-global').innerText})),before);
   return text;
  };
  const totals=(await readCoverage()).match(/^(\d+) patch records total · (\d+) documented · (\d+) gem records with GGG patch-note values/);
  assert.ok(totals,'scope summary should distinguish all three populations');
  const [,all,checked,gem]=totals;
  assert.ok(+all>=+checked&&+checked>+gem&&+gem>0);
  if(process.env.EXPECT_SCOPE_COUNTS)assert.equal([all,checked,gem].join(','),process.env.EXPECT_SCOPE_COUNTS);
  assert.ok((await count.innerText()).endsWith('of '+all+' matches'));
  await scope.selectOption({label:'Documented records'});assert.ok((await count.innerText()).endsWith('of '+checked+' matches'));await closedCoverage();
  await scope.selectOption({label:'Gems with GGG patch-note values'});assert.ok((await count.innerText()).endsWith('of '+gem+' matches'));
  await closedCoverage();
  assert.match(await hint.innerText(),/Patch notes cover changes only\. Across the guide, 583 named gems have selected current 1\.0\.1 numbers\. Choose “Gems with numbers \(any version\)” for more\./);
  const numericTotals=await readCoverage();
  assert.deepEqual(await p.evaluate(()=>DATA.entries.filter(e=>e.ver==='1.0.1'&&currentGemBinding(e)&&anyVersionGemNumbers(e)).map(e=>e.id).sort()),['p101-index-sup-multitrap','p101-sup-new-scattered-fragments','p101-sup-new-toxic-residue']);
  assert.equal(await p.evaluate(()=>DATA.entries.some(e=>e.ver==='1.0.1'&&currentGemBinding(e)&&checkedGemNumbers(e))),false);
  assert.match(numericTotals,/selected current 1\.0\.1 game stats are available for 583 named gems\./);
  assert.doesNotMatch(numericTotals,/Patch-note number profiles:|\d+ partial, \d+ complete/);
  assert.match(numericTotals,new RegExp('(?:^| · )'+gem+' gem records with GGG patch-note values · '));
  const broadTotal=numericTotals.match(/(\d+) gem records with numbers from any version/);
  assert.ok(broadTotal&&+broadTotal[1]>+gem);
  await scope.selectOption({label:'Gems with numbers (any version)'});
  assert.ok((await count.innerText()).endsWith('of '+broadTotal[1]+' matches'));
  await closedCoverage();
  assert.equal(await hint.innerText(),'Across the guide, 583 named gems have selected current numbers. Open “Current gem stats · 1.0.1” in Details. This filter also includes older numbers.');
  // Exact real ordinary query from the public audit; deliberate evidence
  // selectors must not change routing, version labels or exact row identity.
  await scope.selectOption('ALL');await search.fill('Rapid Attacks');
  const rapidIds=['p100-support-review-rapid-attacks-ii','sg-b8f5b742bd8b615a','p100-sup-rem-rapid-attacks-iii','p100-gemling-quality-rapid-shot'];
  const rapidStates=[['ALL',rapidIds],['CHECKED',[rapidIds[0],rapidIds[3]]],['NUMERIC',[rapidIds[0]]],['ALL',rapidIds]];
  const rapidVisit=await p.evaluate(()=>({hash:location.hash,depth:history.length}));
  for(const [value,ids] of rapidStates){
   await scope.focus();await scope.selectOption(value);
   assert.equal(await scope.evaluate(e=>e===document.activeElement),true);
   assert.equal(await scope.inputValue(),value);assert.equal(await search.inputValue(),'Rapid Attacks');
   assert.deepEqual(await result.locator('.entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),ids);
   assert.equal(await count.innerText(),'Showing 1–'+ids.length+' of '+ids.length+' matches');
   assert.deepEqual(await result.locator('.patch-header .ver-pill').allTextContents(),['1.0.0']);
   assert.equal(await stats.isVisible(),false);
   if(value==='ALL'&&width<=680){
    assert.equal(await coverage.isVisible(),false);
    assert.equal(await hint.innerText(),'Patch notes and 1.0 game-file records are labeled separately.');
   }else await closedCoverage();
   if(value==='NUMERIC'){
    assert.match(await hint.innerText(),/Open Details, then the patch-note numbers\./);
    assert.ok(await broaden.isVisible());
   }
   assert.deepEqual(await p.evaluate(()=>({hash:location.hash,depth:history.length})),rapidVisit);
  }
  for(const [query,ids] of [
   ['Rapid Attacks 1.0.0',rapidIds],['Rapid Attacks I',[rapidIds[1]]],['Rapid Attacks II',[rapidIds[0]]],
   ['Rapid Attacks III',[rapidIds[2]]],['Frantic Rapid Attacks',[rapidIds[2]]],['Rapid Attacks 1.0.1',[]],['Rapid Attacks IV',[]]
  ]){
   await search.fill(query);
   await p.waitForFunction(({query,ids})=>document.querySelector('#search-global')?.value===query&&JSON.stringify([...document.querySelectorAll('#container-global .entry-row')].map(e=>e.dataset.eid))===JSON.stringify(ids),{query,ids});
   assert.deepEqual(await result.locator('.entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),ids);
   assert.equal(await count.innerText(),ids.length?'Showing 1–'+ids.length+' of '+ids.length+' matches':'0 matches');
   assert.deepEqual(await p.evaluate(()=>({hash:location.hash,depth:history.length})),rapidVisit);
  }
  await search.fill('Rapid Attacks III');
  const unresolved=result.locator('[data-eid="'+rapidIds[2]+'"]');
  await unresolved.locator('.toggle-label').press('Enter');
  const unresolvedCopy=unresolved.locator('.entry-detail .plain-take');
  await unresolvedCopy.waitFor();assert.match(await unresolvedCopy.innerText(),/Availability unclear; notes also name Frantic Rapid Attacks/);
  assert.equal(await unresolved.locator('.source-tag.draft').count(),1);
  await unresolved.locator('.toggle-label').press('Enter');
  await scope.selectOption('ALL_NUMBERS');
  await search.fill('1.0.0 Escalating Totems');
  const observation=result.locator('[data-eid="p100-sup-new-escalating-totems"]');
  await observation.waitFor();
  await observation.locator('.toggle-label').click();
  await observation.getByText('From the 1.0.0.2 game files',{exact:true}).waitFor();
  await scope.selectOption('NUMERIC');
  assert.equal(await observation.count(),0,'patch-note profile scope must not count the client-only observation');
  await search.fill('');
  await broaden.waitFor();
  assert.equal(await result.locator('.entry-row').evaluateAll(ns=>ns.every(n=>['Skills','Support Gems'].includes(n.querySelector('.e-cat')?.textContent.trim()))),true);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width<=390)assert.ok(await scope.evaluate(n=>n.getBoundingClientRect().height>=44));
  await search.fill('1.0.0 Infernoclasp');await category.selectOption('Unique Items');
  assert.equal(await count.innerText(),'0 matches');
  const historyLength=await p.evaluate(()=>history.length);
  await broaden.press('Enter');
  assert.equal(await p.evaluate(()=>history.length),historyLength);
  assert.equal(await scope.inputValue(),'CHECKED');
  assert.equal(await scope.evaluate(e=>e===document.activeElement),true);
  assert.equal(await search.inputValue(),'1.0.0 Infernoclasp');
  assert.equal(await category.inputValue(),'Unique Items');
  await result.locator('[data-eid="p100-gear-unique-infernoclasp"]').waitFor();
  await scope.selectOption('NUMERIC');
  await result.getByRole('button',{name:'Clear filters',exact:true}).press('Enter');
  assert.equal(await search.inputValue(),'1.0.0 Infernoclasp');
  assert.equal(await category.inputValue(),'ALL');assert.equal(await scope.inputValue(),'ALL');
  assert.equal(await search.evaluate(e=>document.activeElement===e),true);
  await result.locator('[data-eid="p100-gear-unique-infernoclasp"]').waitFor();
  await search.fill('1.0.0 Feeding Frenzy II');await category.selectOption('Support Gems');await scope.selectOption('NUMERIC');
  const row=result.locator('[data-eid="p100-sup-12-feeding-frenzy-ii"]');
  const detail=row.getByRole('button',{name:'Details for Feeding Frenzy II',exact:true});
  const numerical=row.locator('details[data-gem-id]');
  await detail.press('Enter');assert.equal(await row.locator('[data-current-gem-owner]').count(),0);await numerical.locator('summary').press('Enter');
  await numerical.getByRole('table',{name:/Gem stat comparison for Feeding Frenzy II in patch 1\.0\.0/}).waitFor();
  const modes=p.getByRole('group',{name:'Search scope',exact:true});
  for(const tab of ['Item catalogue','1.0 loot-filter changes']){
   await modes.getByRole('button',{name:tab,exact:true}).press('Enter');
   await summary.waitFor({state:'hidden'});
   await p.goBack();await scope.waitFor();
   assert.equal(await scope.inputValue(),'NUMERIC');
   assert.equal(await search.inputValue(),'1.0.0 Feeding Frenzy II');assert.equal(await category.inputValue(),'Support Gems');
   await closedCoverage();assert.match(await hint.innerText(),/Patch notes cover changes only\. Across the guide, 583 named gems have selected current 1\.0\.1 numbers/);
   assert.equal(await numerical.evaluate(n=>n.open),true);
   await numerical.getByRole('table',{name:/Gem stat comparison for Feeding Frenzy II in patch 1\.0\.0/}).waitFor();
  }
  await category.selectOption('ALL');
  const entry=id=>result.locator('[data-eid="'+id+'"]');
  const now=card=>card.locator('details[data-client-build="1.0.0.2"]');
  const sum=drawer=>drawer.locator(':scope > summary');
  const clientLabels=card=>card.locator('.client-observation > summary').allTextContents();
  const currentLabel='From the 1.0.0.2 game files';
  const openDetails=card=>card.locator('.toggle-label').press('Enter');
  const openNumber=async drawer=>{
   assert.equal(await drawer.evaluate(d=>d.open),false);
   await sum(drawer).press('Enter');
   assert.equal(await drawer.evaluate(d=>d.open),true);
   assert.ok(await sum(drawer).evaluate(n=>n===document.activeElement));
  };
  const snipe=entry('p100-sk-5'), mark=entry('p100-support-review-mark-for-death-ii'),
   herald=entry('p100-sk-15-herald-of-ash'), longshot=entry('p020-sup-longshot');
  await search.fill('Snipe');
  assert.equal(await snipe.count(),0,'the patch-note filter excludes the distinct client observation');
  await scope.selectOption('ALL_NUMBERS');
  await openDetails(snipe);
  assert.deepEqual(await clientLabels(snipe),[currentLabel,'From older game files (0.5.5.10)']);
  const oldSnipe=snipe.locator('details.client-observation:not([data-client-build])');
  assert.ok(await sum(now(snipe)).evaluate(n=>!!(n.compareDocumentPosition(n.closest('.entry-detail').querySelector('.client-observation:not([data-client-build]) > summary'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  await openNumber(now(snipe));
  await now(snipe).getByText(/ordinary explosion has a base radius of 2\.5 metres/).waitFor();
  assert.match(await now(snipe).innerText(),/Frozen Explosion .*3 metres/s);
  assert.equal(await oldSnipe.evaluate(n=>n.open),false);
  await openNumber(oldSnipe);
  assert.match(await oldSnipe.innerText(),/from the 0\.5\.5\.10 game files, not this card’s patch or 1\.0/s);

  await search.fill('Mark for Death II');await scope.selectOption('NUMERIC');
  assert.equal(await mark.count(),0);
  await scope.selectOption('ALL_NUMBERS');await openDetails(mark);
  assert.deepEqual(await clientLabels(mark),[currentLabel,'From older game files (0.5.5.10)']);
  await openNumber(now(mark));
  await now(mark).getByText(/40% increased Armour Break/).waitFor();

  await search.fill('Herald of Ash');await openDetails(herald);
  assert.deepEqual(await clientLabels(herald),[currentLabel]);
  const heraldSources=herald.locator('.skill-patch-scope');
  await heraldSources.getByText('From the 1.0.0.2 game files:',{exact:true}).waitFor();
  assert.match(await heraldSources.innerText(),/30–49% of overkill damage as Fire damage at gem levels 4–20/);
  assert.match(await heraldSources.innerText(),/At gem level 4, the game files show 33% of overkill damage, but the patch notes give 30%\. Both give 49% at level 20\. No full range from the game files is shown\./);
  await openNumber(now(herald));
  await now(herald).getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();

  await search.fill('Longshot');await scope.selectOption('NUMERIC');await openDetails(longshot);
  assert.deepEqual(await clientLabels(longshot),[]);
  const oldLongshot=longshot.locator('details.gem-number-drawer');
  await openNumber(oldLongshot);
  await oldLongshot.getByText(/Official 0\.2\.0 patch-note values only\. Historical, not current 1\.0 values/).waitFor();
  const table=oldLongshot.getByRole('table',{name:/Gem stat comparison for Longshot in patch 0\.2\.0/});
  await table.getByRole('row',{name:/Maximum Attack Damage bonus.*35% more 30% more/}).waitFor();
  console.log('PASS',engine,width,'source scope, unchanged counts, Back, current Snipe/Mark for Death II/Herald of Ash and historical Longshot');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
