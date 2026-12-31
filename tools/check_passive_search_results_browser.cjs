const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width===390});
  await p.goto(new URL('/passive-map/',process.argv[2]).href);
  const dialog=p.getByRole('dialog',{name:'Choose your class'});
  await dialog.waitFor();await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  const q=p.locator('#query'),results=p.locator('#results'),rows=results.locator('.item');
  const submit=async s=>{await q.fill(s);await q.press('Enter');assert(await results.locator('h3').evaluate(e=>e===document.activeElement));};
  await submit('Attribute');const total=Number((await results.locator('h3').textContent()).match(/Matches: (\d+)/)[1]);assert(total>10);
  const seen=new Set();let first;
  for(;;){
   const ids=await rows.evaluateAll(es=>es.map(e=>e.dataset.nodeId));first??=ids[0];assert(ids.length<=10);
   for(const id of ids){assert(!seen.has(id));seen.add(id);const row=results.locator('[data-node-id="'+id+'"]');assert.equal(await row.count(),1);assert.match(await row.locator('small').first().textContent(),/^(?:Main tree|[^·]+)(?: · (?:Map neighbor: |2 map links: ).+)?$/);assert(!(await row.textContent()).includes('Node '+id));}
   const next=results.getByRole('button',{name:'Next results'});
   if(await next.isDisabled())break;
   if(width===390)await next.tap();else await next.press('Enter');
  }
  assert.equal(seen.size,total);
  await results.getByRole('button',{name:'Previous results'}).click();
  await submit(first);assert.equal(await rows.count(),1);assert.equal(await rows.first().getAttribute('data-node-id'),first);
  await p.keyboard.press('Tab');assert(await rows.first().evaluate(e=>e===document.activeElement));await p.keyboard.press('Enter');
  assert(await p.locator('#node').evaluate(e=>e.contains(document.activeElement)));
  assert.match(await p.locator('#node > p').first().textContent(),new RegExp('GGG 1[.]0[.]1 tree export · Node '+first+'$'));
  await submit('sangui');assert((await rows.allTextContents()).some(s=>s.startsWith('Sanguimancy')));
  await submit('Attribute');assert.equal(await rows.first().getAttribute('data-node-id'),first);
  await q.fill('');
  assert.equal(await rows.count(),0);
  assert.equal(await results.locator('nav').count(),0);
  assert.equal(await results.locator('h3').textContent(),'Type a name or effect to find a node.');
  assert(await q.evaluate(e=>e===document.activeElement));
  await submit('Attribute');assert.equal(await rows.first().getAttribute('data-node-id'),first);
  // The default no-plan / All trees behaviour above remains exhaustive.
  const scope=p.locator('#planner-search-scope'),heading=results.locator('h3');
  assert.equal(await scope.isVisible(),false);assert.equal(await scope.inputValue(),'all');
  await p.locator('#planner-choose').click();await p.locator('#planner-class').selectOption('7');
  await p.locator('#planner-ascendancy').selectOption('Sorceress1');await p.locator('#planner-apply').press('Enter');
  await scope.waitFor();assert.equal(await scope.inputValue(),'all');
  assert.equal(await p.getByRole('combobox',{name:'Search in',exact:true}).count(),1);
  assert.deepEqual(await scope.locator('option').allTextContents(),['All trees','Main tree + Stormweaver']);
  assert.ok((await scope.boundingBox()).height>=44);
  const currentRows=()=>rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.nodeId));
  const planWitness=()=>p.evaluate(()=>({hash:location.hash,state:history.state,
   draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'),
   view:document.querySelector('#view').value,picks:document.querySelectorAll('#planner-summary .planner-pick').length}));
  const before=await planWitness();
  const lifeAll=['3165','7793','8854','13311','19482','33141','36696','38489','46016','50192'];
  const lifeMine=['13311','38489','55613','16330','4295','6681','2226','11572','32923','12661'];
  await submit('life');assert.equal(await heading.textContent(),'Matches: 479 · Showing 1–10');assert.deepEqual(await currentRows(),lifeAll);
  await results.getByRole('button',{name:'Next results'}).press('Enter');assert.equal(await heading.textContent(),'Matches: 479 · Showing 11–20');
  // Observe actual native select changes, not synthetic selectOption input.
  await scope.evaluate(el=>{el.addEventListener('change',event=>{window.__searchScopeChange={value:el.value,trusted:event.isTrusted};});});
  const change=async(key,value)=>{
   await scope.press(key);assert.equal(await scope.inputValue(),value);
   assert.ok(await scope.evaluate(el=>{
    const r=el.getBoundingClientRect();return el===document.activeElement&&r.width>0&&r.height>=44&&
     r.top>=-.5&&r.bottom<=innerHeight+.5&&r.left>=-.5&&r.right<=innerWidth+.5&&
     el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   assert.deepEqual(await p.evaluate(()=>window.__searchScopeChange),{value,trusted:true});
  };
  await change('ArrowDown','mine');
  assert.equal(await q.inputValue(),'life');assert.equal(await heading.textContent(),'Matches: 422 · Showing 1–10');
  assert.deepEqual(await currentRows(),lifeMine);assert.deepEqual(await planWitness(),before);
  await change('ArrowUp','all');assert.equal(await heading.textContent(),'Matches: 479 · Showing 1–10');
  assert.deepEqual(await currentRows(),lifeAll);assert.deepEqual(await planWitness(),before);
  await change('ArrowDown','mine');await submit('Energy Shield Recharge');
  assert.equal(await heading.textContent(),'Matches: 95 · Showing 1–10');
  assert.deepEqual(await currentRows(),['42045','10824','25648','26592','31290','43077','45736','60332','869','44213']);
  await change('ArrowUp','all');assert.equal(await heading.textContent(),'Matches: 99 · Showing 1–10');
  assert.deepEqual(await planWitness(),before);
  const comparison=results.locator('#planner-compare-routes'),comparisonStatus=results.locator('#planner-compare-status');
  const compared=()=>rows.locator('[data-route-comparison]:not([hidden])');
  assert.equal(await compared().count(),0);
  assert.equal(await comparison.getAttribute('aria-controls'),'planner-compare-status');
  assert.equal(await comparisonStatus.getAttribute('role'),'status');
  const exactPage=await currentRows(),originalSelection=await p.locator('#node h2').textContent();
  await comparison.press('Enter');
  await p.waitForFunction(()=>document.getElementById('planner-compare-status')?.textContent==='Compared this page. No points spent.');
  assert.equal(await compared().count(),10);assert.deepEqual(await currentRows(),exactPage);
  assert.match(await results.locator('[data-node-id="10824"] [data-route-comparison]').textContent(),/^19 passive points(?: · Full tree needed)?$/);
  assert.match(await results.locator('[data-node-id="44213"] [data-route-comparison]').textContent(),/^14 passive points(?: · Full tree needed)?$/);
  assert.equal(await p.locator('#node h2').textContent(),originalSelection);
  assert.ok(await comparison.evaluate(el=>document.activeElement===el));assert.ok((await comparison.boundingBox()).height>=44);
  assert.deepEqual(await planWitness(),before);assert.equal(await p.locator('#planner-route').isVisible(),false);
  await results.locator('[data-node-id="10824"]').press('Enter');
  await p.locator('#planner-preview-route').press('Enter');
  assert.match(await p.locator('#planner-route-cost').textContent(),/^19 passives · 19 passive points/);
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);
  await p.locator('#planner-cancel-route').press('Enter');
  assert.equal(await p.locator('#planner-route').isVisible(),false);
  await submit('Energy Shield Recharge');
  await comparison.press('Enter');await q.fill('Life');
  assert.equal(await comparison.isVisible(),false);assert.equal(await compared().count(),0);
  await q.press('Enter');assert.deepEqual(await currentRows(),lifeAll);
  assert.equal(await results.locator('[data-node-id="3165"] [data-route-eligibility]').textContent(),'Different Ascendancy');
  assert.equal(await results.locator('[data-node-id="3165"] small').first().textContent(),'Blood Mage · Map neighbor: Grasping Wounds, Sanguimancy');
  assert.equal(await results.locator('[data-route-comparison]:not([hidden])').count(),0);
  await results.getByRole('button',{name:'Next results'}).press('Enter');
  assert.equal(await heading.textContent(),'Matches: 479 · Showing 11–20');
  assert.equal(await comparisonStatus.isVisible(),false);assert.equal(await compared().count(),0);
  // Return to the exact state used by the original checks; comparison never edited the plan.
  await submit('Energy Shield Recharge');
  assert.deepEqual(await planWitness(),before);
  await change('ArrowDown','mine');
  await submit('Shaper of Storms');assert.deepEqual(await currentRows(),['39640']);
  assert.equal(await rows.first().locator('small').first().textContent(),'Stormweaver · 2 map links: Heavy Snows, Strike Twice');
  await p.keyboard.press('Tab');assert.ok(await rows.first().evaluate(el=>el===document.activeElement));await p.keyboard.press('Enter');
  assert.equal(await p.locator('#node h2').innerText(),'Shaper of Storms');assert.ok(await p.locator('#node').evaluate(el=>el.contains(document.activeElement)));
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);
  const selected=await planWitness();
  await q.fill('3165');await q.press('Enter');assert.equal(await rows.count(),0);assert.equal(await heading.textContent(),'No matching passives');
  assert.equal(await p.locator('#planner-search-status').textContent(),'No matching passives in this search scope. Choose All trees to look elsewhere.');
  await change('ArrowUp','all');assert.deepEqual(await currentRows(),['3165']);assert.deepEqual(await planWitness(),selected);
  await change('ArrowDown','mine');assert.equal(await rows.count(),0);
  await q.fill('');assert.equal(await scope.inputValue(),'mine');assert.equal(await rows.count(),0);
  await q.fill('3165');await q.press('Enter');assert.equal(await rows.count(),0);
  // A deliberate scope follows the new plan; inspect-only resets to All trees.
  await p.locator('#planner-choose').click();await p.locator('#planner-ascendancy').selectOption('');await p.locator('#planner-apply').press('Enter');
  assert.equal(await scope.inputValue(),'mine');assert.deepEqual(await scope.locator('option').allTextContents(),['All trees','Main tree']);
  assert.equal(await rows.count(),0);
  await p.locator('#planner-inspect').press('Enter');assert.equal(await scope.isVisible(),false);assert.equal(await scope.inputValue(),'all');
  assert.deepEqual(await currentRows(),['3165']);assert.equal(await comparison.count(),0);
  await p.locator('#enable-planner').press('Enter');await scope.waitFor();assert.equal(await scope.inputValue(),'all');
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);
  await submit('4739');
  await comparison.press('Enter');
  await p.waitForFunction(()=>document.getElementById('planner-compare-status')?.textContent==='Compared this page. No points spent.');
  assert.equal(await results.locator('[data-route-comparison]').textContent(),'1 passive point');
  await rows.first().press('Enter');await p.locator('#planner-allocate').press('Enter');
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),1);
  assert.equal(await compared().count(),0);assert.equal(await comparisonStatus.isVisible(),false);
  await comparison.press('Enter');
  await p.waitForFunction(()=>document.getElementById('planner-compare-status')?.textContent==='Compared this page. No points spent.');
  assert.equal(await results.locator('[data-route-comparison]').textContent(),'Already in your plan');
  await p.locator('#planner-refund').press('Enter');
  assert.equal(await p.locator('#planner-summary .planner-pick').count(),0);assert.equal(await compared().count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const landmarksBefore=await planWitness();
  for(const [id,context] of [['13326','Main tree · 2 map links: Flamekeeper'],['11433','Main tree · Map neighbor: Fulmination, One With Flame +1 more'],['39515','Main tree · 2 map links: Attribute']]){
   await submit(id);assert.deepEqual(await currentRows(),[id]);
   assert.equal(await rows.first().locator('small').first().innerText(),context);
   assert.match(await rows.first().locator('small').nth(1).innerText(),/12% increased Fire Damage/);
   assert(!(await rows.first().innerText()).includes('Node '+id));
   assert.deepEqual(await planWitness(),landmarksBefore);
  }
  await p.keyboard.press('Tab');assert.ok(await rows.first().evaluate(el=>el===document.activeElement));await p.keyboard.press('Enter');
  assert.equal(await p.locator('#node h2').innerText(),'Fire Damage');
  assert.match(await p.locator('#node > p').first().innerText(),/GGG 1[.]0[.]1 tree export · Node 39515$/);
  assert.equal(await p.locator('#node a[title="1.0.1 text export"]').getAttribute('href'),'../#passive-node-101=39515');
  assert.ok(await p.locator('#node').evaluate(el=>el.contains(document.activeElement)));
  assert.deepEqual(await planWitness(),landmarksBefore);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('PASS',width,total,'unique reachable results; numeric ID, partial search, focus, reset, exact optional scope');await p.close();
 }
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
