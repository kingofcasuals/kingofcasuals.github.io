'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const engine=require(process.env.PLAYWRIGHT_MODULE||'playwright')[name];
const fs=require('node:fs');
const path=require('node:path');
const localRoot=process.argv[2]?.startsWith('/')?path.resolve(process.argv[2]):null;
const preview=localRoot?null:new URL('/',process.argv[2]).href;
const localOfficial='https://kingofcasuals.github.io';
(async()=>{
 const browser=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try{
  const page=await browser.newPage({viewport:{width:568,height:320},isMobile:name!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  let playerRequests=0;
  const promoRequests=[];
  page.on('request',r=>{if(/\/assets\/promos\/support-a-streamer\.[0-9a-f]{64}\.(?:png|webm)$/.test(new URL(r.url()).pathname))promoRequests.push(r.url());});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===localOfficial){
    if(localRoot){
     const file=path.join(localRoot,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
     return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
    }
    const response=await fetch(new URL(url.pathname+url.search,preview));
    return route.fulfill({status:response.status,contentType:response.headers.get('content-type')||undefined,
     body:Buffer.from(await response.arrayBuffer())});
   }
   if(url.hostname==='player.twitch.tv')playerRequests++;
   return route.abort();
  });
  await page.clock.setFixedTime(new Date('2026-12-16T01:15:00Z'));
  await page.goto(localOfficial+'/#page=media',{waitUntil:'domcontentloaded'});
  const media=page.locator('#page-media.active'),promo=page.locator('#release-streamer-promo-template,.release-streamer-promo');
  await media.waitFor();assert.equal(await promo.count(),0);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const top=page.locator('main footer').getByText('↑ Back to Top',{exact:true});
  const heading=media.locator('h2').first(),watch=page.locator('#twitch-watch-fallback');
  const expectedTwitch='https://www.twitch.tv/emp1241';
  assert.equal(await watch.getAttribute('href'),expectedTwitch);
  assert.ok(await watch.isVisible());
  const depth=await page.evaluate(()=>history.length);
  await top.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>scrollY===0);
  assert.ok(await heading.evaluate(e=>document.activeElement===e));
  const paint=el=>el.evaluate(e=>{
   const r=e.getBoundingClientRect();
   // Native scrolling can leave a fraction of one CSS pixel at the viewport edge. Require a painted center.
   return [...e.getClientRects()].some(q=>q.width&&q.height&&e.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2)))&&r.top>=0&&r.bottom<=visualViewport.height+0.5;
  });
  assert.ok(await paint(heading));
  const first=media.locator('.media-faq-small');
  await page.keyboard.press('Tab');
  assert.ok(await first.evaluate(e=>e===document.activeElement));
  assert.ok(await paint(first));
  await top.scrollIntoViewIfNeeded();
  const size=await top.boundingBox();
  assert.equal(await top.evaluate(e=>e.tagName),'BUTTON');
  assert.ok(size.height>=44&&size.width>=44);
  await top.tap();
  assert.ok(await heading.evaluate(e=>document.activeElement===e&&scrollY===0));
  assert.equal(new URL(page.url()).hash,'#page=media');
  assert.equal(await page.evaluate(()=>history.length),depth);
  assert.equal(await promo.count(),0);
  assert.deepEqual(promoRequests,[]);
  assert.equal(await page.locator('#twitch-watch iframe').count(),0);
  assert.equal(playerRequests,0);
  console.log('PASS',name,'controlled return week, footer keyboard/phone tap, exact next focus, retired promo and Twitch fallback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
