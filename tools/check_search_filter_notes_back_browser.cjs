'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const sizes=process.argv[3]?[+process.argv[3]]:[320,1920];
const opener='#page-search-roadmap.active a[href="#item-filter-1-0"]';
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of sizes){
   const page=await browser.newPage({viewport:{width,height:width===320?568:900},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   try{
    // Passive same-document trace; only printed if the original Back assertion fails.
    await page.addInitScript(()=>{
     const ring=[];window.__kocFilterNotesTrace=ring;
     const label=e=>e&&{tag:e.tagName||null,id:e.id||null,href:e.getAttribute?.('href')||null};
     const safeHash=u=>{try{return new URL(u,location.href).hash;}catch{return null;}};
     const record=(event,extra={})=>{
      try{
       const nav=window.navigation,entry=nav?.currentEntry,m=history.state?.searchFilterNotesOrigin;
       ring.push({type:event.type,t:Math.round(performance.now()),trusted:event.isTrusted,hash:location.hash,
        active:label(document.activeElement),target:label(event.target),y:scrollY,
        marker:m?{documentTime:m.documentTime,y:m.y,sameDocument:m.documentTime===performance.timeOrigin}:null,
        historyLength:history.length,entry:entry&&{key:entry.key,index:entry.index},...extra});
       if(ring.length>32)ring.shift();
      }catch{/* Diagnostics must not affect the native actions. */}
     };
     for(const type of ['keydown','keyup','click','pointerdown','focusin','focusout','popstate','hashchange','pagehide','pageshow'])
      window.addEventListener(type,e=>record(e,{key:type==='keydown'||type==='keyup'?e.key:null,
       detail:type==='click'?e.detail:null,defaultPrevented:e.defaultPrevented,
       oldHash:type==='hashchange'?safeHash(e.oldURL):null,newHash:type==='hashchange'?safeHash(e.newURL):null,
       persisted:e.persisted??null}),{capture:true,passive:true});
     window.navigation?.addEventListener('navigate',e=>record(e,{navigationType:e.navigationType,
      to:safeHash(e.destination?.url),destinationKey:e.destination?.key,source:label(e.sourceElement)}),{passive:true});
     window.navigation?.addEventListener('currententrychange',e=>record(e,{navigationType:e.navigationType,
      from:e.from&&{key:e.from.key,index:e.from.index}}),{passive:true});
    });
    await page.goto(base+'#page=search-roadmap');
    const query=page.locator('#search-global'),link=page.locator(opener);
    const history=page.locator('#page-p100.active #item-filter-1-0');
    let returnVisit=0;
    const checkReturn=async()=>{
     returnVisit++;
     try{
     await link.waitFor();await page.waitForFunction(sel=>document.activeElement.matches(sel),opener);
     assert.equal(await query.inputValue(),'Arc');
     await page.waitForFunction(sel=>{
      const el=document.querySelector(sel);
      return [...el.getClientRects()].some(r=>el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
     },opener);
     }catch(error){
      try{
       const final=await Promise.race([page.evaluate(sel=>{
        const label=e=>e&&{tag:e.tagName||null,id:e.id||null,href:e.getAttribute?.('href')||null};
        const el=document.querySelector(sel),nav=window.navigation,entry=nav?.currentEntry;
        return {hash:location.hash,active:label(document.activeElement),query:document.getElementById('search-global')?.value,
         page:document.querySelector('.page-view.active')?.id,ready:document.readyState,
         marker:history.state?.searchFilterNotesOrigin??null,documentTime:performance.timeOrigin,
         historyLength:history.length,entry:entry&&{key:entry.key,index:entry.index},
         viewport:{width:innerWidth,height:innerHeight,y:scrollY},rects:el&&[...el.getClientRects()].map(r=>({rect:r.toJSON(),
          hit:label(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})),
         trace:window.__kocFilterNotesTrace||[]};
       },opener),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
       console.error('Filter notes native Back failure',JSON.stringify({engine,width,returnVisit,final}));
      }catch(diagnosticError){console.error('Filter notes Back diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
      throw error;
     }
    };
    await query.fill('Arc');await link.press('Enter');await history.waitFor();
    assert.equal(new URL(page.url()).hash,'#item-filter-1-0');
    assert.match(await history.locator('summary').innerText(),/^1\.0 loot filter: item names and classes/);
    assert.match(await history.innerText(),/not loot rules or an item stat table/);
    assert.equal(await history.getByRole('link',{name:/Source: GGG/}).getAttribute('href'),'https://pathofexile2.com/news/1420');
    await page.goBack();await checkReturn();
    await page.keyboard.press('Tab');
    const next=await page.evaluateHandle(()=>document.activeElement);
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,180)));
    assert.ok(await next.evaluate(el=>el===document.activeElement&&!el.matches('#page-search-roadmap.active a[href="#item-filter-1-0"]')));
    await next.dispose();
    await page.goForward();await history.waitFor();
    assert.equal(new URL(page.url()).hash,'#item-filter-1-0');
    await page.goBack();await checkReturn();
    await link.click();await history.waitFor();await page.goBack();await link.waitFor();
    assert.equal(await query.inputValue(),'Arc');
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,180)));
    assert.equal(await link.evaluate(el=>el===document.activeElement),false);
    console.log('PASS',engine,width,'exact keyboard opener, query, Forward, moved-focus and pointer control');
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
