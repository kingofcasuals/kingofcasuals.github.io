'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:driver}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const topic='Feeding Frenzy II',id='p100-sup-12-feeding-frenzy-ii',key='emp1241-poe2-watchlist-v1';
(async()=>{const browser=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(storage=>{if(!localStorage.getItem(storage))localStorage.setItem(storage,JSON.stringify(Array.from({length:20},(_,i)=>({label:'Spare topic '+(i+1),entryId:''}))));},key);
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const announcement=p.locator('#watch-result-announcement'),toast=p.locator('#toast.show');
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
  a.equal(await watch.getAttribute('aria-pressed'),'false');
  await watch.press('Enter');await toast.waitFor();
  const cap='Watchlist is full (20 topics). Remove one before adding another.';
  a.equal(await toast.innerText(),cap);a.equal(await announcement.textContent(),cap);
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
  a.equal(await resumed.getAttribute('aria-pressed'),'true');
  a.equal(await resumed.evaluate(n=>document.activeElement===n),true);
  const saved=await read();a.equal(saved.length,20);a.equal(saved.filter(x=>x.entryId===id&&x.label===topic).length,1);
  await resumed.press('Enter');
  a.equal(await announcement.textContent(),'Removed from watchlist.');a.equal((await read()).length,19);
  await p.close();console.log('PASS',e,width,'single Global Search watchlist result status, cap, save and remove');
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
