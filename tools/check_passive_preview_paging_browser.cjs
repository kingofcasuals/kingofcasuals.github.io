'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const onScreen=locator=>locator.evaluate(el=>{
 const r=el.getBoundingClientRect();
 const edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
   .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 return r.top>=edge-.5&&r.bottom<=(window.visualViewport?.height||innerHeight)+.5&&
  el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
});
(async()=>{
 // Isolate native browser processes across viewport cases: WebKit's network
 // process can fail during a context teardown, before the next case mounts.
 for(const [width,height,touch] of [[320,640,false],[390,844,true],[1920,1080,false]]){
  const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
  try{
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<600,isMobile:width<600&&engine!=='firefox',reducedMotion:'reduce'});
   try{
    const engage=locator=>touch?locator.tap():locator.press('Enter');
    await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await page.goto(base+'#page=overview');
    await page.goto(base+'#page=classes');
    const panel=page.locator('#page-classes.active #passive-export-viewer');
    await panel.waitFor();
    await engage(panel.locator(':scope > summary'));
    const query=panel.getByRole('searchbox',{name:'Search names or effects'});
    const choices=panel.locator('[data-export-choice]'),first=choices.first();
    const selected=panel.getByRole('region',{name:'Selected passive',exact:true});
    const count=panel.locator('[data-export-count]');
    await query.fill('Accuracy');
    await choices.nth(9).waitFor();
    const pageOne=await first.getAttribute('data-export-choice'),oldCount=await count.innerText();
    assert.match(oldCount,/^1–10 of \d+ matching passives\.$/);
    const unchanged=()=>page.evaluate(()=>({hash:location.hash,depth:history.length}));
    const original=await unchanged();
    await engage(choices.last());
    await selected.waitFor();
    await engage(panel.getByRole('button',{name:'Next results',exact:true}));
    await settle(page);
    const pageTwo=await first.getAttribute('data-export-choice');
    assert.notEqual(pageTwo,pageOne);
    assert.equal(await count.innerText(),oldCount.replace(/^1–10/,'11–20'));
    assert.equal(await query.inputValue(),'Accuracy');
    assert.deepEqual(await unchanged(),original);
    assert.equal(await selected.isVisible(),false,'Previous page’s selected passive cannot appear next to new matches');
    assert.equal(await first.evaluate(el=>el===document.activeElement),true);
    assert.ok(await onScreen(first));
    assert.equal(await first.getAttribute('aria-current'),null,'Landing focus does not open a passive');
    if(!touch){
     await page.keyboard.press('Tab');
     assert.equal(await choices.nth(1).evaluate(el=>el===document.activeElement),true,'Tab proceeds to the second result, not off the preview');
    }
    await engage(first);
    await selected.waitFor();
    await selected.getByText('Technical details',{exact:true}).waitFor();
    const link=selected.locator('a[href="#passive-node='+pageTwo+'"]');
    assert.equal(await link.count(),1);
    await engage(panel.getByRole('button',{name:'Previous results',exact:true}));
    await settle(page);
    assert.equal(await count.innerText(),oldCount);
    assert.equal(await first.getAttribute('data-export-choice'),pageOne);
    assert.equal(await first.evaluate(el=>el===document.activeElement),true);
    assert.ok(await onScreen(first));
    assert.equal(await selected.isVisible(),false);
    assert.equal(await query.inputValue(),'Accuracy');
    assert.deepEqual(await unchanged(),original);
    await page.goBack();
    await page.locator('#page-overview.active').waitFor();
    await page.goto(base+'#passive-node=34463');
    await selected.getByRole('heading',{name:'Passive Points',exact:true}).waitFor();
    assert.match(await selected.innerText(),/Grants 1 Passive Skill Point/);
    assert.equal(await panel.locator(':scope > summary').innerText(),'Browse the official 1.0 passive-tree preview');
    assert.equal(await panel.locator('[data-passive-preview-scope] > strong').innerText(),'GGG’s 1.0 preview, not the final tree.');
    assert.equal(new URL(page.url()).hash,'#passive-node=34463');
    console.log('PASS',engine,width,touch?'touch':'keyboard','focused, visible Next/Previous matches; same count/query/history and exact 1.0 preview link');
   }catch(error){
    console.error('Passive preview paging failed',engine,width,touch?'touch':'keyboard',page.url());
    throw error;
   }finally{await page.close();}
  }finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
