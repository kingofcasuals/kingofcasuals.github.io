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
   for(const id of ids){assert(!seen.has(id));seen.add(id);assert((await results.locator('[data-node-id="'+id+'"]').textContent()).includes('Node '+id));}
   const next=results.getByRole('button',{name:'Next results'});
   if(await next.isDisabled())break;
   if(width===390)await next.tap();else await next.press('Enter');
  }
  assert.equal(seen.size,total);
  await results.getByRole('button',{name:'Previous results'}).click();
  await submit(first);assert.equal(await rows.count(),1);assert.equal(await rows.first().getAttribute('data-node-id'),first);
  await p.keyboard.press('Tab');assert(await rows.first().evaluate(e=>e===document.activeElement));await p.keyboard.press('Enter');
  assert(await p.locator('#node').evaluate(e=>e.contains(document.activeElement)));
  await submit('sangui');assert((await rows.allTextContents()).some(s=>s.startsWith('Sanguimancy')));
  await submit('Attribute');assert.equal(await rows.first().getAttribute('data-node-id'),first);
  await q.fill('');
  assert.equal(await rows.count(),0);
  assert.equal(await results.locator('nav').count(),0);
  assert.equal(await results.locator('h3').textContent(),'Type a name or effect to find a node.');
  assert(await q.evaluate(e=>e===document.activeElement));
  await submit('Attribute');assert.equal(await rows.first().getAttribute('data-node-id'),first);
  console.log('PASS',width,total,'unique reachable results; numeric ID, partial search, focus, reset');await p.close();
 }
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
