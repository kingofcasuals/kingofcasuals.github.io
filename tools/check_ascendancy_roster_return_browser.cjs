const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,cdn='https://web.poecdn.com/public/news/';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="563"/>';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
for(const width of [320,390,1280]){
 const context=await b.newContext({viewport:{width,height:680},reducedMotion:'reduce'}),page=await context.newPage();page.setDefaultTimeout(8000);
 await context.route('**/*',r=>{
  const url=r.request().url();
  if(url.startsWith(cdn))return r.fulfill({contentType:'image/svg+xml',body:svg});
  return url.startsWith(base)?r.continue():r.abort();
 });
 const cls=page.locator('#page-classes.active'),roster=cls.locator('#classes-ascendancy-roster');
 const focus=async locator=>page.waitForFunction(el=>document.activeElement===el,await locator.elementHandle());
 const scroll=()=>page.evaluate(()=>scrollY),hash=()=>new URL(page.url()).hash;
 const upcoming=[
  ['Duelist','Master at Arms: official 1.0 preview','#asc-preview-master-at-arms',cdn+'2026-12-10/Master1.png'],
  ['Warrior','Titan: original reveal and 0.5.5 stats','#asc-historical-titan',cdn+'2024-12-04/Titan.png']
 ];
 try{
  for(const [name,label,dest,expectedImage] of upcoming){
   await page.goto(base+'#page=classes');const origin=roster.locator('summary').getByText(name,{exact:true});
   await origin.press('Enter');const link=roster.getByRole('link',{name:label,exact:true});
   await link.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await link.focus();
   const before=await scroll();assert.ok(before>0);
   const section=cls.locator(dest),heading=section.getByRole('heading',{level:3});
   const historyLength=await page.evaluate(()=>history.length);
   await link.press('Enter');await focus(heading);assert.equal(hash(),dest);
   assert.equal(await page.evaluate(()=>history.length),historyLength+1);
   await page.goBack();await focus(link);assert.equal(hash(),'#page=classes');
   assert.ok(Math.abs(await scroll()-before)<=2,'previous roster scroll should be restored');
   assert.ok(await origin.evaluate(e=>e.closest('details').open));
   await page.goForward();await focus(heading);assert.equal(hash(),dest);
   const image=section.locator('figure > a').first();
   const actual=await image.evaluate(e=>e.href);
   assert.equal(actual,await image.locator('img').evaluate(e=>e.src));
   if(expectedImage)assert.equal(actual,expectedImage);
   else assert.ok(actual.startsWith(base+'assets/ascendancy-0.5.5/'));
   await image.focus();const original=await scroll();
   const popup=context.waitForEvent('page');await image.press('Enter');
   const full=await popup;await full.waitForURL(actual);await full.close();await focus(image);
   assert.ok(Math.abs(await scroll()-original)<=2);assert.equal(hash(),dest);
   await page.goBack();await focus(link);assert.ok(Math.abs(await scroll()-before)<=2);
   // Pointer revisit from the same history origin must clear the earlier keyboard marker.
   await link.click();await focus(heading);
   await page.goBack();await link.waitFor();
   assert.equal(await link.evaluate(e=>e===document.activeElement),false,'do not force focus on Pointer Back');
   await page.waitForFunction(()=>scrollY===0);
   await page.goto(base+dest);await focus(heading);assert.equal(hash(),dest);
  }
  console.log('PASS',width,'exact official/historical roster Back focus and offset, pointer default, direct fragments, original image tabs');
 }finally{await context.close();}
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
