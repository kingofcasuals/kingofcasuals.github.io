const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const {assertSnipeHerald}=require('./snipe_herald_numeric_assertions.cjs');
const reviewed=['p100-sk-5','p100-sk-15-herald-of-ash'];
// Verify the same saved drawer wins a real pointer hit, not just focus or geometry.
async function checkSnipeReturn(browser,width,isCurrent){
 const phone=width<900;
 const p=await browser.newPage({viewport:{width,height:({320:720,390:844,1920:1080})[width]},
  hasTouch:phone,isMobile:phone&&engine==='chromium',reducedMotion:'reduce'});
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const search=p.locator('#page-search-roadmap.active');
  const row=search.locator('#container-global [data-eid="p100-sk-5"]');
  const type=isCurrent?'[data-client-build="1.0.0.2"]':':not([data-client-build])';
  const drawer=row.locator('details.client-observation'+type), summary=drawer.locator('summary');
  const loaded=()=>drawer.getByText(isCurrent?/ordinary explosion has a base radius of 2\.5 metres/:/Historical client data from a version-pinned RePoE extract/, {exact:false}).waitFor();
  const menu=p.locator('#mobile-pages-toggle'), archive=p.locator('#sidebar [data-page="archive"]');
  const observe=async(target,phase,waitForFocus=false)=>{
   await target.waitFor();
   const selector=await target.evaluate(e=>e.matches('summary')
    ?'#container-global [data-eid="p100-sk-5"] details.client-observation'+(e.parentElement.dataset.clientBuild?'[data-client-build="1.0.0.2"]':':not([data-client-build])')+' > summary'
    :e.id?'#'+e.id:'#sidebar [data-page="archive"]');
   try{
    await p.waitForFunction(({selector,waitForFocus})=>{
     const el=document.querySelector(selector), r=el?.getBoundingClientRect();
     return !!r&&(!waitForFocus||document.activeElement===el)&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },{selector,waitForFocus},{timeout:5000});
   }catch(error){
    const found=await target.evaluate(e=>{
     const r=e.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
     return {top:r.top,bottom:r.bottom,hit:hit?.closest('[data-eid]')?.dataset.eid,kind:hit?.tagName,focused:document.activeElement===e,open:e.parentElement.open};
    });
    throw new Error(engine+' '+width+' '+(isCurrent?'current':'old')+' '+phase+' missed its exact pointer target: '+JSON.stringify(found),{cause:error});
   }
   return target.evaluate(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];});
  };
  const click=coords=>phone?p.touchscreen.tap(...coords):p.mouse.click(...coords);
  const verifyTap=async phase=>{
   await loaded();
   const coords=await observe(summary,phase,true);
   await summary.evaluate(el=>{
    window.snipeReturnPointer=null;
    document.addEventListener('pointerdown',event=>{
     window.snipeReturnPointer={trusted:event.isTrusted,type:event.pointerType,exact:el.contains(event.target)};
    },{capture:true,once:true});
   });
   await click(coords);
   assert.deepEqual(await p.evaluate(()=>window.snipeReturnPointer),{trusted:true,type:phone?'touch':'mouse',exact:true},phase+' input must reach the selected summary');
   assert.equal(await drawer.evaluate(el=>el.open),false,phase+' native disclosure closes on the tap');
  };
  await p.goto(base+'#page=search-roadmap');
  await search.locator('#source-global').selectOption('ALL_NUMBERS');
  await search.locator('#search-global').fill('Snipe');
  await row.locator('.toggle-label').press('Enter');
  await summary.waitFor();
  await summary.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await summary.press('Enter');
  await loaded();
  await observe(summary,'setup',true);
  await p.waitForFunction(()=>Number.isInteger(history.state?.globalSearchVisit?.saved?.numberIndex)&&history.state.globalSearchVisit.saved.numberIndex>=0);
  await p.reload();
  await verifyTap('reload');
  await summary.press('Enter');
  await loaded();
  await observe(summary,'prior to Archive',true);
  if(phone)await click(await observe(menu,'Pages'));
  await click(await observe(archive,'Archive'));
  await p.locator('#page-archive.active').waitFor();
  await p.goBack({waitUntil:'commit'});
  await verifyTap('Archive Back');
  assert.equal(await search.locator('#search-global').inputValue(),'Snipe');
  assert.equal(await search.locator('#source-global').inputValue(),'ALL_NUMBERS');
  console.log('PASS',engine,width,isCurrent?'current':'historical','exact Search focus and trusted pointer after reload and Archive Back');
 }finally{await p.close();}
}
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(30000);
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   for(const id of reviewed){
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const details=row.locator('details[data-client-build="1.0.0.2"]'),summary=details.locator('summary');
    await summary.waitFor(); assert.equal(await details.count(),1);assert.equal(await details.getAttribute('open'),null);
    await summary.press('Enter');
    await assertSnipeHerald(details,id);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await p.close();
   console.log('PASS',engine,width,'exact Snipe and regular Herald observations; no held numbers');
  }
  for(const width of [320,390,1920])for(const isCurrent of [true,false])
   await checkSnipeReturn(b,width,isCurrent);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
