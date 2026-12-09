const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright').chromium;
const assert=require('node:assert/strict');
if(!process.argv[2])throw Error('Usage: node tools/check_gem_retry_focus_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href, id='p100-sup-12-feeding-frenzy-ii';
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await ctx.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  let fail=true, gate=null;
  await ctx.route(/\/data\//,async route=>{
   if(gate){gate.started();await gate.release;}
   if(fail)await route.fulfill({status:503,body:'temporary failure fixture'});
   else await route.continue();
  });
  const page=await ctx.newPage();page.setDefaultTimeout(10000);
  await page.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
  const drawer=page.locator('details[data-gem-id="'+id+'"]'), summary=drawer.locator('summary');
  const retry=drawer.getByRole('button',{name:'Try again'});
  const focused=element=>element.evaluate(el=>el===document.activeElement);
  await summary.tap();await retry.waitFor();
  await retry.focus();await retry.press('Enter');
  await retry.waitFor();
  assert.ok(await focused(retry),'another failed retry should retain retry focus');
  let started, release;
  const began=new Promise(r=>started=r);
  gate={started,release:new Promise(r=>release=r)};
  await retry.press('Enter');
  try{
   await began;
   assert.ok(await focused(summary),'loading should retain a position in the drawer');
   const detail=page.locator('[data-eid="'+id+'"]').getByRole('button',{name:/Details for/});
   await detail.focus();
   release();
   await retry.waitFor();
   assert.ok(await focused(detail),'late retry failure must not steal moved focus');
  }finally{release();gate=null;}
  await retry.tap();
  await retry.waitFor();
  assert.equal(await focused(summary),false,'touch retry should not move focus to disclosure');
  assert.equal(await focused(retry),false,'touch failure should not move focus to replacement retry');
  let closedStarted, closeRelease;
  const closedBegan=new Promise(r=>closedStarted=r);
  gate={started:closedStarted,release:new Promise(r=>closeRelease=r)};
  await retry.focus();await retry.press('Enter');
  try{
   await closedBegan;
   await summary.press('Enter');
   assert.equal(await drawer.getAttribute('open'),null);
   closeRelease();
   await drawer.locator('[type=button]').waitFor({state:'attached'});
   assert.equal(await drawer.evaluate(el=>el.querySelector('button')===document.activeElement),false,'closed disclosure must not focus hidden retry');
  }finally{closeRelease();gate=null;}
  await page.reload({waitUntil:'domcontentloaded'});await summary.tap();await retry.waitFor();
  let routeStarted, routeRelease;
  const routeBegan=new Promise(r=>routeStarted=r);
  gate={started:routeStarted,release:new Promise(r=>routeRelease=r)};
  await retry.focus();await retry.press('Enter');
  try{
   await routeBegan;
   await page.evaluate(()=>{location.hash='page=analytics';});
   await page.locator('#page-analytics.active').waitFor();
   routeRelease();
   await drawer.locator('[type=button]').waitFor({state:'attached'});
   assert.equal(await drawer.evaluate(el=>el.contains(document.activeElement)),false,
    'a retry must not bring focus back to the former route');
  }finally{routeRelease();gate=null;}
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
  await summary.tap();await retry.waitFor();
  fail=false;
  await retry.focus();await retry.press('Enter');
  await drawer.locator('tbody tr').first().waitFor();
  assert.equal(await drawer.locator('tbody tr').count(),2);
  assert.ok(await focused(summary),'successful retry should leave focus at numerical details');
  await page.keyboard.press('Tab');
  assert.ok(await focused(drawer.getByRole('link',{name:/Feeding Frenzy II on PoE2DB/})),
   'next Tab should start inside recovered details');
  console.log('PASS: 390px repeated failure, successful retry, touch, focus move, closed drawer and route navigation.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
