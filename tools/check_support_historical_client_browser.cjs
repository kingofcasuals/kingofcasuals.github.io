const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const id='p100-sup-2-dreamer-s-toll', armour='p100-sup-rem-armour-break-iii';
const armourSuffix=createHash('sha256').update(armour).digest('hex')[0];
const armourURL=new RegExp('/0\\.5\\.5\\.10-'+armourSuffix+'\\.[a-f0-9]{64}\\.json$');
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(10000);
  const statuses=[];
  const isShard=u=>u.includes('/data/client-numerics/');
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  p.on('response',r=>{if(isShard(r.url()))statuses.push([r.url(),r.status()]);});
  const global=p.locator('#page-search-roadmap.active');
  const row=(i,qualifier='')=>p.locator('.page-view.active .entry-row'+qualifier+'[data-eid="'+i+'"]');
  async function checkHistorical(r,text){
   const d=r.locator('details[data-client-build="0.5.5.10"]');
   const summary=d.locator('summary');
   await summary.waitFor({state:'visible'});
   assert.equal(await d.evaluate(el=>el.open),false,'history starts closed');
   await summary.press('Enter');
   assert.equal(await summary.evaluate(el=>document.activeElement===el),true,'keyboard disclosure keeps its focus');
   assert.equal(await d.evaluate(el=>el.open),true,'trusted Enter opens the exact drawer');
   await d.getByText(text).waitFor();
   assert.match(await d.innerText(),/not from 1\.0/);
   assert.match(await d.getByRole('link',{name:'Numerical data'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skills\.json$/);
  }
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  const scope=global.locator('#source-global'), search=global.locator('#search-global');
  await search.fill("Dreamer's Knell");await scope.selectOption('NUMERIC');
  assert.equal(await row(id).count(),0,'client-backed record must not count for official numerical-profile filter');
  await scope.selectOption('ALL_NUMBERS');
  const r=row(id);
  await r.getByRole('button',{name:/Details for Dreamer/}).press('Enter');
  assert.equal(statuses.length,0,'entry Details must not fetch any historical payload');
  assert.equal(await r.locator('details[data-client-build="1.0.0.2"]').count(),1,'current linked Bell evidence does not replace the historical drawer');
  assert.equal(await r.locator('.gem-number-drawer').count(),0);
  await checkHistorical(r,/Bell lasts 8 seconds.*1-metre radius/);
  await global.getByRole('button',{name:'1.0 loot-filter changes'}).press('Enter');
  await p.goBack();await r.getByText(/Bell lasts 8 seconds/).waitFor();assert.equal(await scope.inputValue(),'ALL_NUMBERS');
  async function verifyTier(page,steps){
   for(let n=0;n<steps;n++){
    await page.goto(base+'#'+armour);
    // The row can be present before the router's next animation frame. Wait
    // for *both* its opened/highlighted state and the public focus destination.
    const tier=page.locator('.page-view.active .entry-row.open.highlight[data-eid="'+armour+'"]');
    const trigger=tier.getByRole('button',{name:'Details for Armour Break III',exact:true});
    await trigger.waitFor({state:'visible'});
    const focusHandle=await trigger.elementHandle();
    await page.waitForFunction(el=>document.activeElement===el&&el.getAttribute('aria-expanded')==='true',focusHandle);
    await checkHistorical(tier,/equal to 20% of Physical Damage dealt.*20% chance to grant/);
    assert.equal(await tier.locator('details[data-client-build="1.0.0.2"]').count(),0,'historical tier is not evidence of current availability');
    if(n+1<steps){await page.goto(base+'#page=archive');await page.locator('#page-archive.active').waitFor();}
   }
  }
  const repeatedRequestCount=statuses.filter(([url])=>armourURL.test(url)).length;
  await verifyTier(p,3);
  assert.equal(statuses.filter(([url,status])=>armourURL.test(url)&&status===200).length,repeatedRequestCount+1,'exact first-tier response; repeat visits use immutable cached response');
  for(const rename of ['p100-checked-nova-projectiles-ii-burst-nova','p100-sup-3-brutality-iii-brute-force']){
   await p.goto(base+'#'+rename);
   const x=row(rename);await x.waitFor();
   assert.equal(await x.locator('details[data-client-build="0.5.5.10"]').count(),0,'unresolved rename must have no false historical attachment');
  }
  assert.ok(statuses.length>=1&&statuses.every(([u,s])=>s===200&&/\/0\.5\.5\.10-[a-f0-9]\.[a-f0-9]{64}\.json$/.test(u)),JSON.stringify(statuses));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.close();
  const fresh=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await fresh.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await Promise.all([fresh.waitForResponse(r=>armourURL.test(r.url())&&r.status()===200),verifyTier(fresh,1)]);
  await fresh.close();
  console.log('PASS',engine,width,'Dreamer’s Knell historical/current separation and correct Search/Back, Armour Break III cold + 3 same-tab visits, trusted keyboard focus, two identity-uncertain renames held, exact shard HTTP 200');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
