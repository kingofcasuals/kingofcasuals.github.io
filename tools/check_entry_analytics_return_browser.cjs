'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:driver}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const id='p100-sup-12-feeding-frenzy-ii',row='#page-p100.active [data-eid="'+id+'"]';
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,zoom,drift] of [[320,700,1],[568,380,2],[1920,1000,1],[1920,1000,1,true]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.addInitScript(z=>document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.zoom=String(z)}),zoom);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  if(drift)await p.addInitScript(()=>{
   const descriptor=Object.getOwnPropertyDescriptor(Performance.prototype,'timeOrigin');
   if(typeof descriptor?.get!=='function')throw Error('Cannot observe native timeOrigin');
   const nativeTimeOrigin=descriptor.get.bind(performance);
   window.__entryAnalyticsClockOverride=null;
   Object.defineProperty(performance,'timeOrigin',{configurable:true,get:()=>window.__entryAnalyticsClockOverride??nativeTimeOrigin()});
  });
  await p.goto(base+'#page=p100');
  const result=p.locator(row),toggle=result.locator('.toggle-label'),search=p.locator('#page-p100.active #search-p100');
  await p.locator('#page-p100.active #ver-p100').selectOption('1.0.0');
  await search.fill('Feeding Frenzy II');
  const length=await p.evaluate(()=>history.length);
  await toggle.press('Enter');
  const link=result.getByRole('link',{name:/Patch Analysis/});
  const initial=drift?await p.evaluate(()=>{
   window.__entryAnalyticsClockOverride=performance.timeOrigin;
   return {clock:performance.timeOrigin,owner:entryAnalyticsDocumentId};
  }):null;
  await link.scrollIntoViewIfNeeded();await link.press('Enter');
  await p.locator('#page-analytics.active').waitFor();
  a.equal(new URL(p.url()).hash,'#page=analytics');a.equal(await p.evaluate(()=>history.length),length+1);
  a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin),undefined);
  if(drift){
   a.equal(typeof initial.owner,'string');a.ok(initial.owner.length>0);
   await p.evaluate(()=>{window.__entryAnalyticsClockOverride+=1;});
   a.equal(await p.evaluate(()=>performance.timeOrigin),initial.clock+1);
  }
  const back=async()=>{try{
   await p.goBack();await p.locator('#page-p100.active').waitFor();
   a.equal(new URL(p.url()).hash,'#page=p100');
   a.equal(await search.inputValue(),'Feeding Frenzy II');
   // A mounted History panel can still precede the exact row's history restore.
   await result.locator('.toggle-label[aria-expanded="true"]').waitFor({state:'attached'});
   a.equal(await toggle.getAttribute('aria-expanded'),'true');
   a.equal(await link.getAttribute('href'),'#page=analytics');
   await p.waitForFunction(s=>document.activeElement===document.querySelector(s),row+' [data-entry-analytics-link]');
   await p.waitForFunction(s=>{
    const el=document.querySelector(s);if(!el)return false;
    const rs=[...el.getClientRects()];return rs.length>0&&rs.every(r=>r.top>=0&&r.bottom<=visualViewport.height&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
   },row+' [data-entry-analytics-link]');
   if(drift){
    a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin?.documentId),initial.owner);
    a.equal(await p.evaluate(()=>performance.timeOrigin),initial.clock+1);
    a.equal(await p.evaluate(()=>history.length),length+1);
   }
  }catch(error){
   const diagnostic=await Promise.race([
    p.evaluate(s=>{
     const el=document.querySelector(s),link=el?.querySelector('[data-entry-analytics-link]');
     return {hash:location.hash,page:document.querySelector('.page-view.active')?.id,
      historyLength:history.length,origin:history.state?.entryAnalyticsOrigin,
      documentId:typeof entryAnalyticsDocumentId==='string'?entryAnalyticsDocumentId:null,
      timeOrigin:performance.timeOrigin,query:document.getElementById('search-p100')?.value,
      version:document.getElementById('ver-p100')?.value,
      selected:el?.querySelector('.toggle-label')?.getAttribute('aria-expanded'),
      focus:document.activeElement?.outerHTML?.slice(0,350),linkRect:link?.getBoundingClientRect().toJSON(),y:scrollY};
    },row).catch(e=>String(e)),new Promise(resolve=>setTimeout(()=>resolve('Diagnostic timed out'),500))
   ]);
   console.error('History Analysis Back failed',engine,width,height,zoom,{drift:Boolean(drift),diagnostic});
   throw error;
  }};

  await back();await p.keyboard.press('Tab');a.equal(await link.evaluate(n=>n===document.activeElement),false);
  await p.goForward();await p.locator('#page-analytics.active').waitFor();await back();
  if(drift){
   // The receipt is retained on the old history entry, but a new document must not own it.
   await p.reload();await p.locator('#page-p100.active').waitFor();
   a.notEqual(await p.evaluate(()=>entryAnalyticsDocumentId),initial.owner);
   a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin?.documentId),initial.owner);
   await p.locator('#page-p100.active #ver-p100').selectOption('1.0.0');
   await search.fill('Feeding Frenzy II');await toggle.waitFor();
   a.equal(await toggle.getAttribute('aria-expanded'),'false');
   await p.goForward();await p.locator('#page-analytics.active').waitFor();
   await p.goBack();await p.locator('#page-p100.active').waitFor();
   a.equal(new URL(p.url()).hash,'#page=p100');
   a.equal(await search.inputValue(),'Feeding Frenzy II');
   a.equal(await toggle.getAttribute('aria-expanded'),'false');
   a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin?.documentId),initial.owner);
   a.equal(await p.evaluate(s=>document.activeElement===document.querySelector(s),row+' [data-entry-analytics-link]'),false);
   a.equal(await p.evaluate(()=>history.length),length+1);
   await p.close();console.log('PASS',engine,width,height,zoom,'History Analysis exact keyboard Back and Forward survive forced +1ms; reload rejects old owner');
   continue;
  }
  await link.click();await p.locator('#page-analytics.active').waitFor();
  await p.goBack();await p.locator('#page-p100.active').waitFor();
  a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin),undefined);a.equal(await toggle.getAttribute('aria-expanded'),'false');
  await p.goto(base+'#'+id);await p.locator(row+'.highlight').waitFor();
  await link.press('Enter');await p.locator('#page-analytics.active').waitFor();await p.goBack();await p.locator(row+'.highlight').waitFor();
  a.equal(await p.evaluate(()=>history.state?.entryAnalyticsOrigin),undefined);a.equal(await toggle.getAttribute('aria-expanded'),'true');
  await p.close();console.log('PASS',engine,width,height,zoom,'History Analysis exact keyboard Back and separate pointer/cold behavior');
 }
 // Global Search must retain the exact nested link across the same native
 // traversal for both inline historical and docked current result cards.
 for(const [width,height,selectedId,otherId,rail] of [
  [1920,1000,'p050-sk-2-lightning-arrow','p100-sk-lightning-arrow',false],
  [1920,1000,'p100-sk-lightning-arrow','p050-sk-2-lightning-arrow',true],
  [320,700,'p050-sk-2-lightning-arrow','p100-sk-lightning-arrow',false]
 ]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base);
  const home=p.locator('#home-build-query');await home.fill('Lightning Arrow');await home.press('Enter');
  const scope='#page-search-roadmap.active #container-global';
  const result=p.locator(scope+' [data-eid="'+selectedId+'"]');
  const sibling=p.locator(scope+' [data-eid="'+otherId+'"] .toggle-label');
  const toggle=result.locator('.toggle-label'),link=result.locator('[data-entry-analytics-link]');
  await p.locator('#cat-global').selectOption('Skills');
  await toggle.waitFor();await sibling.waitFor();
  a.equal(await result.getAttribute('data-entry-rail')!==null,rail);
  await toggle.press('Enter');
  a.equal(await toggle.getAttribute('aria-expanded'),'true');
  a.equal(await sibling.getAttribute('aria-expanded'),'false');
  const drawer=result.locator('.gem-number-drawer > summary,.client-observation > summary').first();
  if(await drawer.count())await drawer.press('Enter');
  const drawerState=await result.evaluate(row=>searchNumberDrawers(row).map(drawer=>drawer.open));
  const start=await p.evaluate(()=>({length:history.length,values:GLOBAL_SEARCH_FILTERS.map(id=>document.getElementById(id).value),verdict:pageVerdicts.global,page:rowPages.global,documentId:entryAnalyticsDocumentId}));
  await link.scrollIntoViewIfNeeded();await link.evaluate(el=>el.focus({preventScroll:true}));
  const departure=await result.evaluate(row=>({y:scrollY,railScroll:row.querySelector('.entry-detail')?.scrollTop}));
  await link.press('Enter');
  await p.locator('#page-analytics.active').waitFor();
  a.equal(new URL(p.url()).hash,'#page=analytics');a.equal(await p.evaluate(()=>history.length),start.length+1);
  a.equal(await p.evaluate(()=>history.state?.searchEntryAnalyticsOrigin),undefined);
  const arrival=await p.evaluate(()=>history.state?.searchEntryAnalyticsArrival);
  a.equal(arrival?.documentId,start.documentId);a.equal(arrival?.id,selectedId);
  const back=async()=>{
   await p.goBack();await p.locator('#page-search-roadmap.active').waitFor();
   await p.waitForFunction(s=>document.activeElement===document.querySelector(s),scope+' [data-eid="'+selectedId+'"] [data-entry-analytics-link]');
   a.equal(new URL(p.url()).hash,'#page=search-roadmap');
   const actual=await p.evaluate(()=>({length:history.length,values:GLOBAL_SEARCH_FILTERS.map(id=>document.getElementById(id).value),verdict:pageVerdicts.global,page:rowPages.global,documentId:entryAnalyticsDocumentId,origin:history.state?.searchEntryAnalyticsOrigin}));
   a.deepEqual(actual.values,start.values);a.equal(actual.verdict,start.verdict);a.deepEqual(actual.page,start.page);
   a.equal(actual.length,start.length+1);a.equal(actual.documentId,start.documentId);a.equal(actual.origin?.documentId,start.documentId);a.equal(actual.origin?.id,selectedId);a.equal(actual.origin?.key,arrival.key);
   a.ok(Math.abs(actual.origin.y-departure.y)<=2);a.ok(Math.abs(actual.origin.railScroll-departure.railScroll)<=2);
   a.equal(await toggle.getAttribute('aria-expanded'),'true');a.equal(await sibling.getAttribute('aria-expanded'),'false');
   a.deepEqual(await result.evaluate(row=>searchNumberDrawers(row).map(drawer=>drawer.open)),drawerState);
   a.deepEqual(actual.origin?.openNumbers,drawerState);
   await p.waitForFunction(s=>{
    const el=document.querySelector(s);if(!el)return false;
    const r=el.getBoundingClientRect();
    return r.width>0&&r.top>=0&&r.bottom<=visualViewport.height&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   },scope+' [data-eid="'+selectedId+'"] [data-entry-analytics-link]');
   // If layout permitted the original reading point, retain it instead of
   // centering every return. Visibility still wins if the layout changed.
   const point=await result.evaluate(row=>({y:scrollY,railScroll:row.querySelector('.entry-detail')?.scrollTop}));
   a.ok(Math.abs(point.y-departure.y)<=height,'Return moved farther than one viewport');
   if(rail)a.ok(Math.abs(point.railScroll-departure.railScroll)<=height,'Return lost its rail reading point');
  };
  await back();await p.keyboard.press('Tab');a.equal(await link.evaluate(el=>document.activeElement===el),false);
  // The real next Tab must remain owned by the player through the last
  // scheduled 180ms reveal correction, not be reclaimed by the old link.
  const nextFocus=await p.evaluateHandle(()=>document.activeElement);
  await p.waitForTimeout(220);
  a.equal(await nextFocus.evaluate(el=>el===document.activeElement),true);
  a.equal(await link.evaluate(el=>document.activeElement===el),false);
  await nextFocus.dispose();
  await p.goForward();await p.locator('#page-analytics.active').waitFor();await back();
  // A pair belongs to the selected link, not any subsequent Analytics visit.
  if(!rail&&width===1920){
   const nav=p.locator('#sidebar [data-page="analytics"]'),field=p.locator('#search-global');
   const focusVisible=()=>p.waitForFunction(()=>{
    const input=document.getElementById('search-global'),r=input.getBoundingClientRect();
    return document.activeElement===input&&r.width>0&&r.top>=globalSearchViewportTop()&&
     r.bottom<=visualViewport.height&&input.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
   const ordinaryBack=async query=>{
    await p.goBack();await p.locator('#page-search-roadmap.active').waitFor();
    a.equal(await field.inputValue(),query);a.equal(await p.locator('#cat-global').inputValue(),'Skills');
    a.equal(await p.evaluate(()=>document.activeElement?.matches('[data-entry-analytics-link]')),false);
    await focusVisible();
   };
   // Depart from a nonzero reading position with the input above the viewport.
   if(await field.evaluate(input=>input.getBoundingClientRect().bottom>=globalSearchViewportTop())){
    await p.keyboard.press('PageDown');
   }
   await p.waitForFunction(()=>document.getElementById('search-global').getBoundingClientRect().bottom<globalSearchViewportTop());
   const ordinaryLength=await p.evaluate(()=>history.length);
   await nav.press('Enter');await p.locator('#page-analytics.active').waitFor();
   a.equal(await p.evaluate(()=>history.state?.searchEntryAnalyticsArrival),undefined);
   a.equal(await p.evaluate(()=>history.length),ordinaryLength);
   const fieldArrival=await p.evaluate(()=>history.state?.searchSidebarAnalyticsArrival);
   a.equal(fieldArrival?.documentId,start.documentId);
   await ordinaryBack('Lightning Arrow');
   await p.keyboard.press('Tab');a.equal(await field.evaluate(el=>el===document.activeElement),false);
   const ordinaryTab=await p.evaluateHandle(()=>document.activeElement);
   await p.waitForTimeout(220);a.equal(await ordinaryTab.evaluate(el=>el===document.activeElement),true);await ordinaryTab.dispose();
   await p.goForward();await p.locator('#page-analytics.active').waitFor();
   a.deepEqual(await p.evaluate(()=>history.state?.searchSidebarAnalyticsArrival),fieldArrival);
   await ordinaryBack('Lightning Arrow');
   if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.press('Enter');
   await link.press('Enter');await p.locator('#page-analytics.active').waitFor();
   await p.goBack();await p.waitForFunction(s=>document.activeElement===document.querySelector(s),scope+' [data-eid="'+selectedId+'"] [data-entry-analytics-link]');
   await field.fill('Ice Strike');await field.scrollIntoViewIfNeeded();
   await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await p.waitForFunction(()=>scrollY<=2);
   await nav.press('Enter');await p.locator('#page-analytics.active').waitFor();
   a.equal(await p.evaluate(()=>history.state?.searchEntryAnalyticsArrival),undefined);
   await ordinaryBack('Ice Strike');
   a.ok(await p.evaluate(()=>scrollY)<=2,'Already visible changed query must retain the top reading position');
   await p.locator('#search-global').fill('Lightning Arrow');await toggle.waitFor();
   if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.press('Enter');
   await link.press('Enter');await p.locator('#page-analytics.active').waitFor();await p.goBack();
   await p.waitForFunction(s=>document.activeElement===document.querySelector(s),scope+' [data-eid="'+selectedId+'"] [data-entry-analytics-link]');
  }
  // A new document cannot use an old document's exact keyboard receipt.
  if(!rail&&width===1920){
   await p.reload();await p.locator('#page-search-roadmap.active').waitFor();
   a.notEqual(await p.evaluate(()=>entryAnalyticsDocumentId),start.documentId);
   await p.goForward();await p.locator('#page-analytics.active').waitFor();await p.goBack();await p.locator('#page-search-roadmap.active').waitFor();
   a.equal(await p.evaluate(()=>document.activeElement?.matches('[data-entry-analytics-link]')),false);
   await p.locator('#search-global').fill('Lightning Arrow');await p.locator('#cat-global').selectOption('Skills');await toggle.waitFor();
   if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.press('Enter');
  }
  await link.scrollIntoViewIfNeeded();const pointerY=await p.evaluate(()=>scrollY);
  await link.click();await p.locator('#page-analytics.active').waitFor();
  a.equal(await p.evaluate(()=>history.state?.searchSidebarAnalyticsArrival),undefined);
  await p.goBack();await p.locator('#page-search-roadmap.active').waitFor();
  if(!rail&&width===1920)await p.waitForFunction(y=>Math.abs(scrollY-y)<=2,pointerY);
  a.equal(await p.evaluate(()=>history.state?.searchEntryAnalyticsOrigin),undefined);
  a.equal(await p.evaluate(()=>document.activeElement?.matches('[data-entry-analytics-link]')),false);
  await p.close();console.log('PASS',engine,width,height,selectedId,'Search Analysis exact keyboard Back/Forward and separate pointer/cold behavior');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
