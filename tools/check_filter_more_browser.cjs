const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const phone=width<600;
   const p=await browser.newPage({viewport:{width,height:phone?810:1080},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#filter-records');
   const panel=p.locator('[data-filter-records]'),more=panel.locator('[data-filter-more]'),rows=panel.locator('li'),search=p.locator('#search-global');
   async function exhausted(){
    await more.waitFor({state:'attached'});
    const state=await more.evaluate(el=>({hidden:el.hidden,boxes:el.getClientRects().length,focused:document.activeElement===el}));
    assert.deepEqual(state,{hidden:true,boxes:0,focused:false},'exhausted control has no hit box or focus');
   }
   await rows.nth(34).waitFor();
   const total=Number((await panel.getByRole('status').innerText()).match(/of (\d+)/)?.[1]);
   assert.ok(total>35);
   for(let count=35;count<total;count+=35){
    assert.equal(await rows.count(),count);
    assert.ok(await more.isVisible());
    if(phone)await more.tap();else await more.press('Enter');
    const next=Math.min(total,count+35);
    await rows.nth(next-1).waitFor();
    assert.equal(await rows.count(),next);
   }
   await exhausted();
   await search.fill('zzzznomatch987654');
   await panel.getByRole('status').and(panel.getByText('No matches in GGG’s loot-filter changes. To look up an item and its stats, choose Item catalogue.', {exact:true})).waitFor();
   assert.equal(await rows.count(),0,'true miss shows no loot-filter results');
   await p.keyboard.press('Tab');await exhausted();
   await search.fill('');await rows.nth(34).waitFor();
   assert.equal(await rows.count(),35);assert.ok(await more.isVisible());
   assert.match(await panel.getByRole('status').innerText(),/^Showing 35 of \d+ filter records\.$/);
   console.log('PASS',engine,width,total,'exhaustion, no matches and reset');
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
