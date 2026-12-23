'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[name];
const base=new URL('/',process.argv[2]).href;
const width=Number(process.argv[3]||568),height=width===320?640:320;
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try{
  const page=await browser.newPage({viewport:{width,height},isMobile:name!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(30000);
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+'#page=analytics',{waitUntil:'domcontentloaded'});
  const analytics=page.locator('#page-analytics.active');
  const list=analytics.locator('#momentum-changes-list');
  await list.locator('details').first().waitFor();
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const snapshot=link=>link.evaluate(e=>{
   const chrome=[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
   const top=Math.max(0,...chrome.map(n=>n.getBoundingClientRect().bottom));
   const hit=[...e.getClientRects()].some(r=>r.width&&r.height&&r.top>=top&&
    r.bottom<=visualViewport.height&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
   return {active:e===document.activeElement,y:scrollY,hit,open:e.closest('details').open,hash:location.hash};
  });
  const returned=async title=>{
   await page.locator('#page-classes.active').waitFor();
   assert.equal(new URL(page.url()).hash,'#asc-history-cls-duelist-'+encodeURIComponent(title));
   const target=page.getByRole('button',{name:'History for '+title,exact:true});
   await target.waitFor();await settle();
   assert.equal(await target.getAttribute('aria-expanded'),'true');
   assert.equal(await target.evaluate(e=>e===document.activeElement),true);
   assert.equal(await target.evaluate(e=>{const r=e.getBoundingClientRect();
    return r.top>=0&&r.bottom<=visualViewport.height&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),true);

   await page.goBack({waitUntil:'commit'});await analytics.waitFor();await settle();
  };
  let last;
  for(const title of ['Knight','Master at Arms']){
   const row=list.locator('li').filter({has:page.getByText(title,{exact:true})});
   const group=row.locator('xpath=ancestor::details');
   const summary=group.locator('summary');
   if(!await group.evaluate(e=>e.open))await summary.press('Enter');
   const link=row.getByRole('link',{name:title+' patch history',exact:true});
   await summary.focus();
   for(let i=0;i<12&&!await link.evaluate(e=>e===document.activeElement);i++)await page.keyboard.press('Tab');
   await settle();
   // Require a settled native Tab target, not a transient pre-paint hit.
   const until=Date.now()+800;let prior=null,stable=0,before;
   do{
    before=await snapshot(link);
    const key=JSON.stringify(before);
    stable=before.active&&before.hit&&key===prior?stable+1:0;prior=key;
    if(stable>=2)break;
    await settle();
   }while(Date.now()<until);
   assert.ok(before.active&&before.hit&&stable>=2,JSON.stringify({title,before,stable}));
   await page.keyboard.press('Enter');await returned(title);
   const after=await snapshot(link);
   assert.ok(after.active&&after.hit&&after.open,JSON.stringify({title,after}));
   assert.equal(after.hash,'#page=analytics');
   // Browser scroll anchoring can quantize adjacent fractional positions to different CSS pixels.
   assert.ok(Math.abs(after.y-before.y)<=1,JSON.stringify([before,after]));
   await page.keyboard.press('Tab');
   assert.ok(await list.evaluate(e=>e.contains(document.activeElement)));
   last=link;
  }
  // A later touch of the same row must not reuse the keyboard return marker.
  await last.tap();await returned('Master at Arms');
  assert.ok(!(await snapshot(last)).active);
  assert.equal(await page.evaluate(()=>Object.hasOwn(history.state||{},'momentumChangeOrigin')),false);
  const fresh=await browser.newPage({viewport:{width,height}});
  await fresh.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await fresh.goto(base+'#asc-history-cls-duelist-Master%20at%20Arms');
  await fresh.locator('#page-classes.active').waitFor();
  assert.equal(await fresh.getByRole('button',{name:'History for Master at Arms',exact:true}).getAttribute('aria-expanded'),'true');
  assert.equal(await fresh.getByRole('button',{name:'History for Knight',exact:true}).getAttribute('aria-expanded'),'false');
  await fresh.close();
  console.log('PASS',name,width,height,'exact Analytics group Back, exact distinct Ascendancy destinations, touch guard');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
