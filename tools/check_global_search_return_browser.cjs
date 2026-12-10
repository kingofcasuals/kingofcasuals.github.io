const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;

// WebKit's locator auto-scroll can miss a freshly rendered offscreen row.
// Verify a stable, unobstructed hit in the actual viewport, then send a real
// pointer click (never force or invoke the button handler in JavaScript).
async function clickResultControl(page,control,width){
 await control.waitFor({state:'visible'});
 const target=await control.evaluate(async el=>{
  let stable=0,prior='',last;
  for(let i=0;i<90;i++){
   if(i===0||!last?.hit)el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   await new Promise(resolve=>requestAnimationFrame(resolve));
   const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   const hit=x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
   last={x,y,hit,scrollX,scrollY,documentWidth:document.documentElement.scrollWidth,viewport:[innerWidth,innerHeight],element:document.elementFromPoint(x,y)?.tagName};
   const key=[x,y,scrollX,scrollY].join(',');
   stable=hit&&key===prior?stable+1:0;
   if(stable>=2)return {...last,stable:true};
   prior=key;
  }
  return {...last,stable:false};
 });
 assert.ok(target.hit&&target.stable,engine+' '+width+'px: no visible Arc Details hit target: '+JSON.stringify(target));
 assert.ok(target.documentWidth<=target.viewport[0],engine+' '+width+'px: unexpected horizontal overflow: '+JSON.stringify(target));
 await page.mouse.click(target.x,target.y);
}
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(10000);
   const search=p.locator('#page-search-roadmap.active'),arc=search.locator('[data-eid="p100-checked-arc"]'),control=arc.getByRole('button',{name:'Details for Arc',exact:true});
   const scroll=()=>p.evaluate(()=>window.scrollY);
   async function nav(id){
    const mobile=p.locator('#mobile-pages-toggle');
    if(await mobile.isVisible())await mobile.click();
    const departure=await scroll();
    await p.locator('#sidebar [data-page="'+id+'"]').first().click();
    await p.locator('#page-'+id+'.active').waitFor();
    return departure;
   }
   await p.goto(base,{waitUntil:'domcontentloaded'});const home=p.locator('#home-build-query');
   await home.fill('1.0.0 Arc');await home.press('Enter');
   await search.locator('#cat-global').selectOption('Skills');await search.locator('#source-global').selectOption('CHECKED');
   const length=await p.evaluate(()=>history.length);
   await clickResultControl(p,control,width);await arc.locator('details[data-gem-id]').waitFor();
   assert.equal(await p.evaluate(()=>history.length),length,'details disclosure must not add history');
   await p.evaluate(()=>window.scrollBy({top:260,behavior:'instant'}));
   assert.ok(await scroll()>100);
   const before=await nav('archive');assert.ok(before>0);
   await p.goBack();await search.waitFor();
   assert.equal(await search.locator('#search-global').inputValue(),'1.0.0 Arc');
   assert.equal(await search.locator('#cat-global').inputValue(),'Skills');
   assert.equal(await search.locator('#source-global').inputValue(),'CHECKED');
   assert.equal(await control.getAttribute('aria-expanded'),'true');
   assert.equal(await control.evaluate(e=>document.activeElement===e),true);
   await p.waitForFunction(y=>Math.abs(window.scrollY-y)<=2,before);
   await nav('archive');await nav('search-roadmap');
   assert.equal(await control.getAttribute('aria-expanded'),'false','new tab visit does not apply an older search history snapshot');
   await p.waitForFunction(()=>window.scrollY===0);
   await search.locator('#cat-global').selectOption('ALL');
   await search.locator('#source-global').selectOption('ALL');
   await search.locator('#search-global').fill('Infernoclasp');
   await search.locator('[data-eid="p100-gear-unique-infernoclasp"]').waitFor();
   await p.goBack();await p.locator('#page-archive.active').waitFor();
   await p.goBack();await search.waitFor();
   assert.equal(await search.locator('#search-global').inputValue(),'1.0.0 Arc','do not reuse a different Search visit’s query');
   assert.equal(await search.locator('#cat-global').inputValue(),'Skills');
   assert.equal(await search.locator('#source-global').inputValue(),'CHECKED');
   assert.equal(await control.getAttribute('aria-expanded'),'true');
   await p.goto(base+'#p100-checked-arc',{waitUntil:'domcontentloaded'});
   await p.locator('#page-p100.active [data-eid="p100-checked-arc"].highlight.open').waitFor();
   console.log('PASS '+engine+' '+width+'px: Back restores exact Search visit and scroll, new tab visit and direct Arc link unchanged');
  } finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
