const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const id='p100-sup-new-amplification',path=/\/data\/client-numerics\//;
const historicalId='p100-sup-3';
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [320,1280]){
  const p=await b.newPage({viewport:{width,height:840},reducedMotion:'reduce'});
  p.setDefaultTimeout(9000);
  let requests=[],failOnce=true,hold=false,resolveFetch,held,corrupt=false;
  await p.route('**/*',async r=>{
   const url=r.request().url();
   if(!url.startsWith(base))return r.abort();
   if(!path.test(url))return r.continue();
   requests.push(url);
   if(failOnce){failOnce=false;return r.fulfill({status:503,body:'wait'});}
   if(corrupt)return r.fulfill({status:200,contentType:'application/json',body:'{"schema_version":1,"build":"1.0.0.2","records":{}}'});
   if(hold){
    held=true;
    await new Promise(resolve=>{resolveFetch=resolve;});
    return r.continue();
   }
   return r.continue();
  });
  const getDrawer=(entry,build='1.0.0.2')=>p.locator('.page-view.active .entry-row.open[data-eid="'+entry+'"] details[data-client-build="'+build+'"]');
  await p.goto(base);await p.locator('#page-overview.active').waitFor();
  assert.equal(requests.length,0);
  await p.goto(base+'#'+id);
  let d=getDrawer(id);await d.waitFor();
  assert.equal(requests.length,0,'opening ledger Details alone must not fetch client data');
  await d.locator('summary').press('Enter');
  const retry=d.getByRole('button',{name:'Try client numbers again',exact:true});
  await retry.waitFor();
  await retry.press('Enter');
  await d.getByText('Shocks from supported skills have 30% increased magnitude.').waitFor();
  assert.equal(requests.length,2);
  assert.ok(await d.locator('summary').evaluate(n=>document.activeElement===n),'keyboard Retry returns focus to summary');
  assert.equal(await d.getByRole('link',{name:'English gem descriptions'}).getAttribute('href'),'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/25/statdescriptions.bundle.bin');
  assert.equal(await d.locator('..').locator('.gem-number-drawer').count(),0,'client notes do not turn source coverage into patch numbers');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  await p.goto(base+'#p100-checked-arc');d=getDrawer('p100-checked-arc');await d.waitFor();
  await d.locator('summary').press('Enter');
  const mana=d.getByRole('table',{name:'Arc: Base Mana cost in client build 1.0.0.2',exact:true});
  const damage=d.getByRole('table',{name:'Arc: Base Lightning Damage in client build 1.0.0.2',exact:true});
  await mana.waitFor();await damage.waitFor();
  assert.equal(await mana.getByRole('row').nth(1).getByRole('cell').innerText(),'8');
  assert.deepEqual(await damage.getByRole('row').last().getByRole('cell').allTextContents(),['31','585']);
  assert.ok(await d.locator('..').locator('.gem-number-drawer').count(),'official profile remains a distinct drawer');

  await p.goto(base+'#'+historicalId);d=getDrawer(historicalId,'0.5.5.10');await d.waitFor();
  hold=true;await d.locator('summary').press('Enter');
  await d.getByText('Loading client numbers…').waitFor();
  while(!held)await new Promise(done=>setTimeout(done,10));
  const detached=await d.elementHandle();
  // Replace the result while the request is pending. A response cannot write into this old card or steal focus.
  await p.goto(base+'#page=archive');await p.locator('#page-archive.active').waitFor();
  // WebKit can activate Archive before it blurs the hidden summary.
  // Keep the response blocked until the browser has actually released focus.
  await p.waitForFunction(n=>!n.getClientRects().length&&document.activeElement===document.body,detached);
  assert.equal(await detached.evaluate(n=>n.dataset.loadState),'loading');
  const settled=await p.evaluateHandle(()=>document.activeElement);
  hold=false;resolveFetch();await detached.evaluate(n=>new Promise(res=>{
   const step=()=>n.dataset.loadState===''?res():setTimeout(step,20);step();
  }));
  assert.equal(await detached.evaluate(n=>n.querySelector('table')||n.querySelector('[data-client-content]').textContent),'');
  assert.equal(await p.evaluate(n=>document.activeElement===n,settled),true);
  await p.goto(base+'#'+historicalId);d=getDrawer(historicalId,'0.5.5.10');await d.locator('summary').press('Enter');
  await d.getByText('Supported skills deal 25% more Physical damage; they deal no Chaos or Elemental damage.').waitFor();
  assert.match(await d.innerText(),/not 1\.0 values/);
  assert.match(await d.getByRole('link',{name:'Gem identities'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skill_gems\.json$/);

  corrupt=true;await p.goto(base+'#p100-sup-new-glorious-carnage');
  d=getDrawer('p100-sup-new-glorious-carnage');await d.waitFor();await d.locator('summary').press('Enter');
  await d.getByRole('button',{name:'Refresh guide',exact:true}).waitFor();
  await d.getByRole('button',{name:'Refresh guide',exact:true}).press('Enter');
  await p.waitForURL(u=>u.searchParams.has('_guide_refresh')&&u.hash==='#p100-sup-new-glorious-carnage');
  await getDrawer('p100-sup-new-glorious-carnage').waitFor();
  console.log('PASS',engine,width,'lazy load, 503 keyboard retry, source links and exact values, historical separation, late response, digest mismatch and exact refresh');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
