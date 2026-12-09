const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
if(!process.argv[2])throw Error('Usage: node tools/check_gem_catalogue_focus_browser.cjs PREVIEW_URL');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const catalogue='#gem-catalogue=0.5.0', historical='#p050-sk-2-snipe';
const manifest=require('../docs/poe2/numeric-manifest.json');
(async()=>{
 const b=await browser.launch({executablePath});try{
  for(const [width,height] of [[360,680],[390,600],[412,720]]){
   const ctx=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
   try{
    await ctx.route('**/*',req=>req.request().url().startsWith(base)?req.continue():req.abort());
    const p=await ctx.newPage();p.setDefaultTimeout(12000);
    const active=selector=>p.waitForFunction(target=>document.activeElement?.matches(target),selector);
    const summarySel='#gem-catalogue[open] > summary';
    const archiveSel='#page-p050.active #archive-gem-catalogue-link';
    const exactSel='#gem-catalogue[open] [data-catalogue-entry="p050-sk-2-snipe"]';
    const assertVisible=async selector=>assert.ok(await p.locator(selector).evaluate(n=>{
     const r=n.getBoundingClientRect(),m=document.querySelector('.mobile-bar');
     return Math.ceil(r.top)>=Math.floor(m?.offsetHeight?m.getBoundingClientRect().bottom:0)&&r.bottom<=innerHeight;
    }),selector+' focus must be visible outside sticky header');
    await p.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});
    const originLength=await p.evaluate(()=>history.length);
    const link=p.locator(archiveSel);
    assert.equal(await link.getAttribute('href'),catalogue);
    await link.press('Enter');await active(summarySel);await assertVisible(summarySel);
    assert.equal(new URL(p.url()).hash,catalogue);
    assert.equal(await p.evaluate(()=>history.length),originLength+1);
    const panel=p.locator('#gem-catalogue[open]'), version=panel.getByRole('combobox',{name:'Catalogue patch',exact:true});
    const search=panel.getByRole('searchbox',{name:'Find an indexed gem',exact:true});
    assert.equal(await version.inputValue(),'0.5.0');
    await p.keyboard.press('Tab');await active('#gem-catalogue-version');
    await p.keyboard.press('Tab');await active('#gem-catalogue-search');
    await search.fill('no scheduled historical value should match 334433');
    assert.match(await panel.getByRole('status').innerText(),/No matching gems for this search/);
    await active('#gem-catalogue-search');
    await search.fill('snipe');await active('#gem-catalogue-search');
    assert.match(await panel.getByRole('status').innerText(),/Patch 0\.5\.0 \(historical\).+1 search match/);
    const exact=p.locator(exactSel);
    await p.keyboard.press('Tab');await active('#gem-catalogue-patch-search');
    await p.keyboard.press('Tab');await active(exactSel);await exact.press('Enter');
    await active('#page-p050.active [data-eid="p050-sk-2-snipe"].highlight button[aria-label="Details for Snipe"]');
    assert.equal(new URL(p.url()).hash,historical);
    assert.equal(await p.evaluate(()=>history.length),originLength+2);
    await p.goBack();await active(exactSel);await assertVisible(exactSel);
    assert.equal(await search.inputValue(),'snipe');
    await p.goBack();await active(archiveSel);await assertVisible(archiveSel);
    await p.goForward();await active(exactSel);
    await p.goForward();await active('#page-p050.active [data-eid="p050-sk-2-snipe"].highlight button[aria-label="Details for Snipe"]');
    assert.equal(await p.evaluate(()=>history.length),originLength+2);
    const cold=await ctx.newPage(); cold.setDefaultTimeout(12000);
    await cold.goto(base+catalogue,{waitUntil:'domcontentloaded'});
    await cold.locator(summarySel).waitFor();
    assert.equal(await cold.locator(summarySel).evaluate(n=>n===document.activeElement),false,'a cold bookmark must not take keyboard focus');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===360){
     const coldVersion=cold.getByRole('combobox',{name:'Catalogue patch',exact:true});
     for(const v of ['1.0.0','0.5.5','0.5.0']){
      await coldVersion.selectOption(v);
      const actual=await cold.locator('#gem-catalogue-results a').evaluateAll(links=>links.map(l=>l.getAttribute('href')).sort());
      const wanted=Object.keys(manifest[v]?.records||{}).map(id=>'#'+encodeURIComponent(id)).sort();
      assert.deepEqual(actual,wanted,'each version shows only exact profile links');
     }
     const deepOrigin=await ctx.newPage();deepOrigin.setDefaultTimeout(12000);
     await deepOrigin.goto(base+historical,{waitUntil:'domcontentloaded'});
     await deepOrigin.locator('#page-p050.active [data-eid="p050-sk-2-snipe"].highlight').waitFor();
     await deepOrigin.locator(archiveSel).press('Enter');
     await deepOrigin.locator(summarySel).waitFor();
     await deepOrigin.goBack();
     await deepOrigin.waitForFunction(sel=>document.activeElement?.matches(sel),archiveSel);
     assert.equal(new URL(deepOrigin.url()).hash,historical);
     const pending=await ctx.newPage();pending.setDefaultTimeout(12000);
     let seen, release, settled;
     const waiting=new Promise(r=>{seen=r;});
     const gate=new Promise(r=>{release=r;});
     const finished=new Promise(r=>{settled=r;});
     await pending.route('**/views/p100.*.html',async route=>{
      seen(); await gate;
      try{await route.continue();}catch{} finally{settled();}
     });
     await pending.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});
     const before=await pending.evaluate(()=>history.length);
     await pending.locator(archiveSel).press('Enter');
     await waiting;
     await pending.goto(base+'#page=classes',{waitUntil:'commit'});
     await pending.locator('#page-classes.active').waitFor();
     release(); await finished;
     await pending.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     assert.equal(new URL(pending.url()).hash,'#page=classes');
     assert.equal(await pending.evaluate(()=>history.length),before+1);
     assert.equal(await pending.locator(summarySel).count(),0,'aborted catalogue fetch cannot steal focus or commit its view');
    }
    console.log('PASS '+engine+' '+width+'px: catalogue labels, zero-match focus, archive entry, exact gem, Back/Forward, cold bookmark.');
   }finally{await ctx.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
