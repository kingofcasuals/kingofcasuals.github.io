'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:driver}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const topic='Feeding Frenzy II',id='p100-sup-12-feeding-frenzy-ii',key='emp1241-poe2-watchlist-v1';
(async()=>{const browser=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1920]){
  // browser.newPage owns an implicit one-page context. Use an explicit
  // context for these two genuine same-origin tabs and their shared storage.
  const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
  const p=await ctx.newPage();p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(storage=>{if(!localStorage.getItem(storage))localStorage.setItem(storage,JSON.stringify(Array.from({length:20},(_,i)=>({label:'Spare topic '+(i+1),entryId:''}))));},key);
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const announcement=p.locator('#watch-result-announcement'),toast=p.locator('#toast.show'),guideStatus=p.locator('#guide-toast-announcement');
  const openSearch=async()=>{
   await p.goto(base+'#page=search-roadmap');
   const input=p.locator('#page-search-roadmap.active #search-global');await input.waitFor();await input.fill(topic);
   const row=p.locator('#container-global [data-eid="'+id+'"]');await row.getByRole('button',{name:/^Details for /}).press('Enter');
   return row.locator('button[data-watch-entry="'+id+'"]');
  };
  const watch=await openSearch();
  a.equal(await announcement.getAttribute('role'),'status');
  a.equal(await announcement.getAttribute('aria-atomic'),'true');
  a.equal(await announcement.getAttribute('aria-hidden'),null);
  a.equal(await announcement.textContent(),'');
  a.equal(await guideStatus.textContent(),'');
  a.equal(await watch.getAttribute('aria-pressed'),'false');
  await watch.press('Enter');await toast.waitFor();
  const cap='Watchlist is full (20 topics). Remove one before adding another.';
  a.equal(await toast.innerText(),cap);a.equal(await announcement.textContent(),cap);
  a.equal(await toast.getAttribute('aria-hidden'),'true');a.equal(await guideStatus.textContent(),'');
  a.equal(await watch.getAttribute('aria-pressed'),'false');
  a.equal(await watch.evaluate(n=>document.activeElement===n),true);
  a.equal((await read()).length,20);
  await p.goto(base+'#watchlist');
  const panel=p.locator('#build-watchlist[open]');
  await panel.getByRole('button',{name:'Remove Spare topic 1 from watchlist',exact:true}).press('Enter');
  a.match(await panel.locator('#watchlist-status').textContent(),/Removed Spare topic 1/);
  a.equal((await read()).length,19);
  const resumed=await openSearch();
  await resumed.press('Enter');await toast.waitFor();
  a.equal(await announcement.textContent(),'Saved to your build watchlist.');
  a.equal(await toast.innerText(),'Saved to your build watchlist.');
  a.equal(await guideStatus.textContent(),'');
  a.equal(await resumed.getAttribute('aria-pressed'),'true');
  a.equal(await resumed.evaluate(n=>document.activeElement===n),true);
  const saved=await read();a.equal(saved.length,20);a.equal(saved.filter(x=>x.entryId===id&&x.label===topic).length,1);
  await resumed.press('Enter');
  a.equal(await announcement.textContent(),'Removed from watchlist.');a.equal((await read()).length,19);
  a.equal(await guideStatus.textContent(),'');

  // A stale result can neither add nor remove from an older saved snapshot.
  const staleMessage='Saved topics may have changed. Reload this page before editing your watchlist.';
  const other=await ctx.newPage();
  try{
   other.setDefaultTimeout(12000);
   await other.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await other.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});
   const otherInput=other.locator('#watchlist-input');
   await other.locator('#watchlist-topics button[aria-label="Remove Spare topic 2 from watchlist"]').waitFor();
   await otherInput.fill('Crossbows');await otherInput.press('Enter');
   await other.locator('#watchlist-topics button[aria-label="Remove Crossbows from watchlist"]').waitFor();
   const newer=await read(),before=p.url(),depth=await p.evaluate(()=>history.length);
   await resumed.press('Enter');a.equal(await announcement.textContent(),staleMessage);a.equal(await toast.innerText(),staleMessage);
   a.equal(await resumed.getAttribute('aria-pressed'),'false');a.equal(await resumed.evaluate(el=>document.activeElement===el),true);
   a.deepEqual(await read(),newer);a.equal(p.url(),before);a.equal(await p.evaluate(()=>history.length),depth);
   await p.reload({waitUntil:'domcontentloaded'});
   const fresh=await openSearch();a.equal(await fresh.getAttribute('aria-pressed'),'false');
   // Make room through the same visible ordinary UI, then save this exact entry.
   await p.goto(base+'#watchlist');await p.locator('#build-watchlist[open]').getByRole('button',{name:'Remove Spare topic 2 from watchlist',exact:true}).press('Enter');
   const pressed=await openSearch();await pressed.press('Enter');a.equal(await pressed.getAttribute('aria-pressed'),'true');
   await other.reload({waitUntil:'domcontentloaded'});
   const crossbows=other.locator('#watchlist-topics button[aria-label="Remove Crossbows from watchlist"]');await crossbows.waitFor();await crossbows.press('Enter');
   const freshest=await read(),pressedURL=p.url(),pressedDepth=await p.evaluate(()=>history.length);
   await pressed.press('Enter');a.equal(await announcement.textContent(),staleMessage);a.equal(await toast.innerText(),staleMessage);
   a.equal(await pressed.getAttribute('aria-pressed'),'true');a.equal(await pressed.evaluate(el=>document.activeElement===el),true);
   a.deepEqual(await read(),freshest);a.equal(p.url(),pressedURL);a.equal(await p.evaluate(()=>history.length),pressedDepth);
  }finally{await other.close();}
  await p.close();console.log('PASS',e,width,'single Global Search watchlist result status, cap, save and remove');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
