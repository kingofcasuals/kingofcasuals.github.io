'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,844],[667,375],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700&&e!=='firefox',reducedMotion:'reduce'});p.setDefaultTimeout(16000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=p100');
  const page=p.locator('#page-p100.active'),start=page.locator('#history-search-jump');
  const latest=page.locator('#history-101-hotfix4-jump'),prior3=page.locator('#history-101-hotfix3-jump'),prior2=page.locator('#history-101-hotfix2-jump'),prior101=page.locator('#history-101-hotfix-jump'),patch=page.locator('#history-current-patch-jump'),hotfix=page.locator('#history-latest-hotfix-jump'),previousPatch=page.locator('#history-100c-patch-jump');
  const focus=locator=>locator.evaluate(el=>el===document.activeElement);
  const hit=locator=>locator.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
  await start.waitFor();await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  await start.focus();await p.keyboard.press('Tab');assert.equal(await focus(latest),true);
  assert.ok(await latest.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior3.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior2.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior101.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await patch.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await hotfix.evaluate(el=>el.getBoundingClientRect().height>=44));
  for(const [link,hash] of [[latest,'#history-hotfix-101-25389'],[prior3,'#history-hotfix-101-25208'],[prior2,'#history-hotfix-101-24659'],[prior101,'#history-hotfix-101-24401'],[patch,'#history-patch-101-24252'],[hotfix,'#history-hotfix-100c-15409'],[previousPatch,'#history-patch-100c-12865']]){
   const dest=page.locator(hash);
   assert.equal(await link.getAttribute('href'),hash);
   await link.focus();await p.keyboard.press('Enter');
   await p.waitForFunction(id=>document.activeElement?.id===id,hash.slice(1));
   assert.ok(await hit(dest),hash);
   assert.equal(new URL(p.url()).hash,hash);
   await p.goBack();await p.waitForFunction(id=>document.activeElement?.id===id,await link.getAttribute('id'));
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.ok(await hit(link),hash);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.goto(base+'#history-hotfix-101-25389');
  await p.locator('#history-hotfix-101-25389').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-25389').innerText(),'1.0.1 Hotfix 4');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25389"] a[href="https://pathofexile2.com/community/post/25389"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25389"] [data-hotfix4-entry]').count(),2);
  await p.goto(base+'#history-hotfix-101-25208');
  await p.locator('#history-hotfix-101-25208').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-25208').innerText(),'1.0.1 Hotfix 3');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25208"] a[href="https://pathofexile2.com/community/post/25208"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25208"] [data-hotfix3-entry]').count(),13);
  await p.goto(base+'#history-hotfix-101-24659');
  await p.locator('#history-hotfix-101-24659').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-24659').innerText(),'1.0.1 Hotfix 2');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-24659"] a[href="https://pathofexile2.com/community/post/24659"]').count(),1);
  await p.goto(base+'#history-hotfix-101-24401');
  await p.locator('#history-hotfix-101-24401').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-24401').innerText(),'1.0.1 Hotfix');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-24401"] a[href="https://pathofexile2.com/community/post/24401"]').count(),1);
  await p.goto(base+'#history-patch-100c-12865');
  await p.locator('#history-patch-100c-12865').waitFor();
  assert.equal(await p.locator('#history-patch-100c-12865').innerText(),'1.0.0c patch notes');
  await p.close();console.log('PASS',e,width,'current patch and latest hotfix exact keyboard jumps, focus and Back at 200%');
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
