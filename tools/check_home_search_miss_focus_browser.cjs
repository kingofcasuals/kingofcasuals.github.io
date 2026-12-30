'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const pwt=require(process.env.PLAYWRIGHT_MODULE||'playwright'),url=new URL('/',process.argv[2]).href;
(async()=>{const b=await pwt[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:e==='chromium'?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});try{
for(const [width,height] of [[320,568],[390,700],[568,320]]){
 const p=await b.newPage({viewport:{width,height},isMobile:e!=='firefox',hasTouch:true,reducedMotion:'reduce'});
 await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.goto(url+'#page=overview');const home=p.locator('#home-build-query');await home.fill('zzkocnomatch');await home.press('Enter');
 const miss=p.locator('#container-global .search-miss'),label=miss.locator('strong');await label.waitFor();
 a.match(await label.innerText(),/No matching patch changes/);
 a.equal(await miss.locator('[data-search-coverage-note]').innerText(),'This guide may not cover every change.');
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const snap=await label.evaluate(n=>{const b=n.getBoundingClientRect();const header=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;return {f:document.activeElement===n,active:document.activeElement.id,y:b.top,b:b.bottom,header,h:visualViewport.height,hit:n.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))};});
 a.ok(snap.f&&snap.y>=snap.header-1&&snap.b<=snap.h+1&&snap.hit,JSON.stringify(snap));
 await p.keyboard.press('Tab');a.ok(await miss.getByRole('button',{name:'Search all items',exact:true}).evaluate(n=>n===document.activeElement));
 await p.goBack({waitUntil:'commit'});await home.waitFor();a.equal(await home.inputValue(),'zzkocnomatch');
 a.ok(await home.evaluate(n=>document.activeElement===n));
 const submit=p.locator('#home-build-search button[type=submit]');
 for(const key of ['Enter','Space']){
  await home.fill('zzkocnomatch');
  await home.focus();
  await p.keyboard.press('Tab');
  a.ok(await submit.evaluate(n=>n===document.activeElement));
  await p.keyboard.press(key);
  await label.waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const viaButton=await label.evaluate(n=>{
   const r=n.getBoundingClientRect(),edge=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;
   return {focused:document.activeElement===n,top:r.top,bottom:r.bottom,edge,height:visualViewport.height,
    hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
  a.ok(viaButton.focused&&viaButton.hit&&viaButton.top>=viaButton.edge-1&&viaButton.bottom<=viaButton.height+1,JSON.stringify({key,viaButton}));
  await p.keyboard.press('Tab');
  a.ok(await miss.getByRole('button',{name:'Search all items',exact:true}).evaluate(n=>n===document.activeElement));
  await p.goBack({waitUntil:'commit'});
  await home.waitFor();
  a.equal(await home.inputValue(),'zzkocnomatch');
  a.ok(await home.evaluate(n=>document.activeElement===n));
 }
 // Normal successful query still uses the editable field, not an unrelated result.
 await home.fill('Arc');await home.press('Enter');const search=p.locator('#search-global');
 await search.waitFor();a.equal(await search.inputValue(),'Arc');a.ok(await search.evaluate(n=>n===document.activeElement));
 a.equal(await p.locator('#container-global [data-search-coverage-note]').count(),0);
 // Pointer submission keeps its existing focus behavior.
 await p.goBack({waitUntil:'commit'});await home.waitFor();await home.fill('zzkocnomatch');
 await p.locator('#home-build-search button[type=submit]').tap();
 await label.waitFor();a.ok(await search.evaluate(n=>n===document.activeElement));
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const tapField=await search.evaluate(n=>{
  const r=n.getBoundingClientRect(),edge=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;
  return {top:r.top,bottom:r.bottom,edge,height:visualViewport.height,
   hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
 });
 a.ok(tapField.hit&&tapField.top>=tapField.edge-.5&&tapField.bottom<=tapField.height+.5,JSON.stringify(tapField));
 // This exact casual question has an existing Tips answer, not a patch row.
 await p.goBack({waitUntil:'commit'});await home.waitFor();
 const homeHash=new URL(p.url()).hash,question=width===390?'HOW TO GET ASCENDANCY POINTS?':'How to get Ascendancy points';
 await home.fill(question);
 if(width===390)await submit.tap();else await home.press('Enter');
 const tip=p.locator('#page-search-roadmap.active #global-first-ascendancy-tip');
 await tip.waitFor();a.equal(await tip.innerText(),'Unlock your first Ascendancy →');
 a.equal(await tip.getAttribute('href'),'#first-ascendancy-tip');
 const exactMiss=async()=>{
  a.equal(new URL(p.url()).hash,'#page=search-roadmap');
  a.equal(await search.inputValue(),question);
  a.equal(await p.locator('#count-global').innerText(),'0 matches');
  a.equal(await p.locator('#cat-global').inputValue(),'ALL');a.equal(await p.locator('#source-global').inputValue(),'ALL');
  a.equal(await p.locator('#container-global .entry-row').count(),0);
  a.match(await miss.innerText(),/No matching patch changes\./);
 };
 const visibleFocus=sel=>p.waitForFunction(s=>{
  const el=document.querySelector(s);if(!el||el!==document.activeElement)return false;
  const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
  return r.top>=edge-.5&&r.bottom<=(window.visualViewport?.height||innerHeight)+.5&&r.left>=-.5&&r.right<=innerWidth+.5&&r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
 },sel);
 await exactMiss();
 if(width===390){
  a.ok(await search.evaluate(el=>el===document.activeElement));
  await tip.scrollIntoViewIfNeeded();
 }else{
  await visibleFocus('#page-search-roadmap.active .search-miss strong');
  await p.keyboard.press('Tab');await visibleFocus('#page-search-roadmap.active #global-first-ascendancy-tip');
 }
 const hit=await tip.evaluate(el=>{
  const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
  return {h:r.height,w:r.width,top:r.top,bottom:r.bottom,edge,viewport:innerHeight,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
 });
 a.ok(hit.h>=44&&hit.w>=44&&hit.top>=hit.edge-.5&&hit.bottom<=hit.viewport+.5&&hit.hit,JSON.stringify(hit));
 const depth=await p.evaluate(()=>history.length);
 if(width===390)await tip.tap();else await p.keyboard.press('Enter');
 const first=p.locator('#page-tips.active #tip-first-ascendancy');
 const assertTip=async()=>{
  await first.waitFor();await visibleFocus('#page-tips.active #tip-first-ascendancy > h3');
  a.equal(new URL(p.url()).hash,'#first-ascendancy-tip');
  a.equal(await first.locator('h3').innerText(),'Unlock your first Ascendancy');
  a.match(await first.innerText(),/Balbala’s Barya for Ascent to Power/);a.match(await first.innerText(),/get your first two Ascendancy points/);
  a.equal(await first.locator('a').count(),3);
 };
 await assertTip();a.equal(await p.evaluate(()=>history.length),depth+1);
 await p.goBack({waitUntil:'commit'});await tip.waitFor();await exactMiss();
 await visibleFocus('#page-search-roadmap.active #global-first-ascendancy-tip');
 await p.goForward({waitUntil:'commit'});await assertTip();
 await p.goBack({waitUntil:'commit'});await tip.waitFor();await exactMiss();
 await visibleFocus('#page-search-roadmap.active #global-first-ascendancy-tip');
 a.equal(await p.evaluate(()=>history.length),depth+1);
 await p.goBack({waitUntil:'commit'});await home.waitFor();a.equal(await home.inputValue(),question);
 a.equal(new URL(p.url()).hash,homeHash);a.ok(await home.evaluate(el=>el===document.activeElement));
 // The remaining exact practical questions use the same native history pair.
 for(const intent of [
  {question:width===390?'I KEEP DYING?':'I keep dying',id:'global-death-recap-tip',hash:'#death-recap-tip',heading:'#tips-death-recap',title:'Same boss keeps killing you?',label:'Check your Death Recap →',summary:'Combat, controls and travel shortcuts',source:'https://www.pathofexile.com/forum/view-thread/4021629'},
  {question:width===390?'ENGLISH ITEM NAMES?':'English item names',id:'global-english-item-names-tip',hash:'#english-item-names-tip',heading:'#tips-english-item-names',title:'Keep your language, use English item names',label:'Use English item names →',summary:'New player? First session',source:'https://www.youtube.com/watch?v=QMb8xzK6GP0'},
  {question:width===390?'RESET INSTANCE?':'How to reset an instance',id:'global-reset-instance-tip',hash:'#fresh-instance-tip',heading:'#tip-fresh-campaign-instance > h3',title:'Need a fresh campaign area?',label:'Reset a campaign instance →',summary:'New player? First session',source:'https://allthings.how/path-of-exile-2-how-to-reset-instance/'}
 ]){
  const from=new URL(p.url()).hash;
  await home.fill(intent.question);
  if(width===390)await submit.tap();else await home.press('Enter');
  const selector='#page-search-roadmap.active #'+intent.id,action=p.locator(selector);
  await action.waitFor();
  const assertMiss=async()=>{
   a.equal(new URL(p.url()).hash,'#page=search-roadmap');
   a.equal(await search.inputValue(),intent.question);a.equal(await p.locator('#count-global').innerText(),'0 matches');
   a.equal(await p.locator('#cat-global').inputValue(),'ALL');a.equal(await p.locator('#source-global').inputValue(),'ALL');
   a.equal(await p.locator('#page-search-roadmap.active [data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
   a.equal(await p.locator('#container-global .entry-row').count(),0);
   a.equal(await p.locator('#container-global [data-global-search-tip]').count(),1);
   a.equal(await action.getAttribute('href'),intent.hash);a.equal(await action.innerText(),intent.label);
   a.match(await miss.innerText(),/No matching patch changes\./);
  };
  await assertMiss();
  if(width===390){
   a.ok(await search.evaluate(el=>el===document.activeElement));
   await action.scrollIntoViewIfNeeded();
  }else{
   await visibleFocus('#page-search-roadmap.active .search-miss strong');
   await p.keyboard.press('Tab');await visibleFocus(selector);
  }
  const bounds=await action.evaluate(el=>{
   const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return {w:r.width,h:r.height,top:r.top,bottom:r.bottom,edge,viewport:innerHeight,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
  a.ok(bounds.w>=44&&bounds.h>=44&&bounds.top>=bounds.edge-.5&&bounds.bottom<=bounds.viewport+.5&&bounds.hit,JSON.stringify(bounds));
  const before=await p.evaluate(()=>history.length);
  if(width===390)await action.tap();else await p.keyboard.press('Enter');
  const target='#page-tips.active '+intent.heading,heading=p.locator(target);
  const assertAnswer=async()=>{
   await heading.waitFor();await visibleFocus(target);a.equal(new URL(p.url()).hash,intent.hash);
   a.equal(await heading.innerText(),intent.title);
   a.equal(await heading.evaluate(el=>el.closest('details[open]')?.querySelector(':scope > summary span').textContent),intent.summary);
   a.ok(await heading.evaluate((el,source)=>[...el.closest('article').querySelectorAll('a')].some(a=>a.href===source),intent.source));
  };
  await assertAnswer();a.equal(await p.evaluate(()=>history.length),before+1);
  await p.goBack({waitUntil:'commit'});await action.waitFor();await assertMiss();await visibleFocus(selector);
  await p.goForward({waitUntil:'commit'});await assertAnswer();
  await p.goBack({waitUntil:'commit'});await action.waitFor();await assertMiss();await visibleFocus(selector);
  a.equal(await p.evaluate(()=>history.length),before+1);
  await p.goBack({waitUntil:'commit'});await home.waitFor();a.equal(await home.inputValue(),intent.question);
  a.equal(new URL(p.url()).hash,from);a.ok(await home.evaluate(el=>el===document.activeElement));
 }
 await p.close();console.log('PASS',e,width,height,'empty keyboard target + next action, Back, working query and pointer controls; exact first-Ascendancy, Death Recap, English item-name and reset-instance questions, native tip Back/Forward');
}
// The Home search box can deliberately mean a broad unique item category.
// Each actual category journey still has one native Back/Forward entry.
for(const [width,height,phone] of [[320,700,true],[1920,900,false]]){
 const p=await b.newPage({viewport:{width,height},isMobile:phone&&e!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
 try{
  await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
  await p.goto(url);
  const home=p.locator('#page-overview.active #home-build-query'),submit=p.locator('#home-build-search button[type=submit]');
  const view=p.locator('#page-search-roadmap.active'),search=view.locator('#search-global');
  const catalog=view.locator('[data-item-scope] button[value=items]'),patch=view.locator('[data-item-scope] button[value=patch]');
  const status=view.locator('[data-item-status]'),version=view.getByRole('combobox',{name:'Version',exact:true});
  const entryDepth=await p.evaluate(()=>history.length);
  async function catalogue(term,count){
   await home.fill(term);
   if(phone)await submit.tap();else await home.press('Enter');
   await p.waitForFunction(count=>document.querySelector('#page-search-roadmap.active [data-item-status]')?.textContent==='Showing 1–25 of '+count+' matching items.',count);
   a.equal(new URL(p.url()).hash,'#items');
   a.equal(await search.getAttribute('aria-label'),'Search item catalogue');
   a.equal(await search.inputValue(),term);
   a.equal(await catalog.getAttribute('aria-pressed'),'true');
   a.equal(await version.inputValue(),'current');
   a.equal(await search.evaluate(el=>el===document.activeElement),true);
   a.equal(await p.evaluate(()=>history.length),entryDepth+1);
   a.equal(await view.locator('[data-item-list] button[data-item-id]').count(),25);
  }
  await catalogue('unique rings',39);
  await view.getByRole('button',{name:'Details for Dream Fragments',exact:true}).waitFor();
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  a.equal(await home.inputValue(),'unique rings');a.equal(await home.evaluate(el=>el===document.activeElement),true);
  await p.goForward({waitUntil:'commit'});await p.waitForFunction(()=>document.querySelector('#page-search-roadmap.active [data-item-status]')?.textContent==='Showing 1–25 of 39 matching items.');
  a.equal(await search.inputValue(),'unique rings');a.equal(await search.evaluate(el=>el===document.activeElement),true);
  a.equal(await p.evaluate(()=>history.length),entryDepth+1);
  // Repeat the native cycle: Back clears generic Home ownership; Forward must re-arm it.
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  a.equal(await home.inputValue(),'unique rings');a.equal(await home.evaluate(el=>el===document.activeElement),true);
  await p.goForward({waitUntil:'commit'});await p.waitForFunction(()=>document.querySelector('#page-search-roadmap.active [data-item-status]')?.textContent==='Showing 1–25 of 39 matching items.');
  a.equal(await search.inputValue(),'unique rings');a.equal(await search.evaluate(el=>el===document.activeElement),true);
  a.equal(await p.evaluate(()=>history.length),entryDepth+1);
  // The player's explicit Patch changes scope has authority even for this phrase.
  if(phone)await patch.tap();else await patch.press('Enter');
  await p.waitForFunction(()=>location.hash==='#page=search-roadmap'&&document.querySelector('#page-search-roadmap.active [data-item-scope] button[value=patch]')?.getAttribute('aria-pressed')==='true'&&/matches/.test(document.getElementById('count-global')?.textContent||''));
  a.equal(new URL(p.url()).hash,'#page=search-roadmap');a.equal(await search.inputValue(),'unique rings');
  a.equal(await patch.getAttribute('aria-pressed'),'true');
  await search.fill('unique gloves');
  a.equal(new URL(p.url()).hash,'#page=search-roadmap');a.equal(await patch.getAttribute('aria-pressed'),'true');
  await p.goBack({waitUntil:'commit'});await status.waitFor();
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  await catalogue('unique gloves',77);
  await view.locator('button[data-item-id="unique:atziri-s-acuity:regular"]').waitFor();
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  await home.fill('Fragmentation Rounds');await home.press('Enter');
  await view.locator('#container-global [data-eid="p100-sk-6-fragmentation-rounds"]').waitFor();
  a.equal(new URL(p.url()).hash,'#page=search-roadmap');a.equal(await search.inputValue(),'Fragmentation Rounds');
  a.equal(await patch.getAttribute('aria-pressed'),'true');
  console.log('PASS',e,width,'Home explicit Unique category, exact current scope, Back/Forward, manual Patch and skill negative');
 }finally{await p.close();}
}
}finally{await b.close()}})().catch(err=>{console.error(err);process.exitCode=1});
