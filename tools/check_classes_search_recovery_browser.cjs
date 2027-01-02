'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,700],[568,360],[720,820],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900&&engine!=='firefox',reducedMotion:'reduce'});
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.goto(base+'#page=classes');
  const classes=page.locator('#page-classes.active'),search=classes.getByRole('textbox',{name:'Search classes and ascendancies'});
  const count=classes.locator('#classResultCount'),grid=classes.locator('#class-grid-container');
  const clear=grid.getByRole('button',{name:'Clear class filter',exact:true});
  await search.waitFor();
  const future=grid.locator('#class-future-roadmap'),futureSummary=future.locator(':scope > summary');
  const playable=grid.locator(':scope > .class-card');
  const placeholder=future.locator('#cls-unreleased');
  assert.equal(await count.innerText(),'Showing 10 / 10 playable classes');
  assert.deepEqual(await playable.evaluateAll(es=>es.map(e=>e.id)),['cls-duelist','cls-shadow','cls-witch','cls-monk','cls-mercenary','cls-sorceress','cls-warrior','cls-ranger','cls-huntress','cls-druid']);
  assert.equal(await playable.locator('.asc-head').count(),26);
  assert.equal(await future.count(),1);assert.equal(await future.getAttribute('open'),null);assert.equal(await placeholder.isVisible(),false);
  assert.equal(await futureSummary.innerText(),'Future classes · Marauder & Templar');
  await futureSummary.scrollIntoViewIfNeeded();
  const futureHit=await futureSummary.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,width:r.width,height:r.height,hit:e.contains(document.elementFromPoint(x,y))}});
  assert.ok(futureHit.hit&&futureHit.width>=44&&futureHit.height>=44,JSON.stringify(futureHit));
  if(width===320)await page.touchscreen.tap(futureHit.x,futureHit.y);
  else await futureSummary.press('Enter');
  await placeholder.waitFor();
  assert.equal(await future.getAttribute('open'),'');
  assert.deepEqual(await placeholder.locator('.asc-head').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label'))),['History for Marauder (3 Ascendancies TBD)','History for Templar (3 Ascendancies TBD)']);
  assert.match(await placeholder.innerText(),/not among the announced 1.0 starting classes/);
  await futureSummary.press('Enter');assert.equal(await future.getAttribute('open'),null);assert.equal(await placeholder.isVisible(),false);
  const ordinaryDepth=await page.evaluate(()=>history.length);
  for(const name of ['Marauder','Templar']){
   await search.fill(name);await placeholder.waitFor();
   assert.equal(await future.getAttribute('open'),'');assert.match(await count.innerText(),/playable classes · Future roadmap match$/);
   assert.equal(await page.evaluate(()=>history.length),ordinaryDepth);
  }
  await classes.getByRole('button',{name:'New in 1.0',exact:true}).press('Enter');
  assert.equal(await future.count(),0,'future placeholders are not new playable classes');
  await grid.getByRole('button',{name:'Clear class filter',exact:true}).press('Enter');
  await placeholder.waitFor();assert.equal(await search.inputValue(),'Templar');assert.ok(await search.evaluate(e=>e===document.activeElement));
  await search.fill('Abyssal Lich');await grid.locator('#cls-witch #class-abyssal-lich-match').waitFor();
  assert.equal(await future.count(),0);assert.equal(await grid.locator('.asc-head[aria-label="History for Abyssal Lich"]').count(),0);
  await search.clear();assert.equal(await future.getAttribute('open'),null);assert.equal(await playable.count(),10);
  const context=grid.locator('.class-search-match'),queryDepth=await page.evaluate(()=>history.length);
  assert.equal(await context.count(),0);
  const checkCue=async(id,copy,marks)=>{
   const card=grid.locator('#'+id),cue=card.locator('.class-search-match');
   await cue.scrollIntoViewIfNeeded();await cue.waitFor();
   await page.waitForFunction(({id,copy})=>document.querySelector('#'+id+' .class-search-match')?.innerText===copy,{id,copy});
   assert.equal(await cue.innerText(),copy);
   assert.deepEqual(await cue.locator('mark').allTextContents(),marks);
   assert.equal(await cue.locator('a,button,input,select,[tabindex]').count(),0);
   assert.equal(await card.locator('.asc-head[aria-expanded="true"],details[data-class-core-kit][open]').count(),0);
  };
  await search.fill('Muster');
  assert.deepEqual(await playable.evaluateAll(es=>es.map(e=>e.id)),['cls-witch','cls-mercenary','cls-sorceress']);
  assert.equal(await context.count(),3);
  await checkCue('cls-witch','Matches: Mechanics & patch changes · Muster Support now benefits only Undead Minions.',['Muster']);
  await checkCue('cls-mercenary','Matches: Tactician · 1.0.0 · Separately, Muster’s old damage bonus no longer applies to non-Undead minions.',['Muster’s']);
  await checkCue('cls-sorceress','Matches: Disciple of Varashta · 1.0.0 · Separate nerfs: Djinns lose the old Muster damage and Archon of Undeath damage and command recovery bonuses because those now apply only to Undead.',['Muster']);
  await search.fill('Instruments of Power');
  assert.deepEqual(await playable.evaluateAll(es=>es.map(e=>e.id)),['cls-sorceress']);
  await checkCue('cls-sorceress','Matches: Disciple of Varashta · 1.0.0 · Instruments of Power modifiers now apply to socketed augments; previously failing Detonators can detonate Ruzhan’s Brand.',['Instruments','Power']);
  await search.fill('Glory');
  assert.deepEqual(await playable.evaluateAll(es=>es.map(e=>e.id)),['cls-shadow','cls-mercenary','cls-warrior']);
  assert.equal(await context.count(),1);
  await checkCue('cls-shadow','Matches: Assassin · 1.0.0b · Dark Fortune’s Darkness regeneration gives Eclipse Glory.',['Glory']);
  await search.fill('Knight');assert.equal(await context.count(),0);
  await search.clear();assert.equal(await context.count(),0);assert.equal(await playable.count(),10);
  assert.equal(await future.getAttribute('open'),null);assert.equal(await page.evaluate(()=>history.length),queryDepth);
  assert.equal(new URL(page.url()).hash,'#page=classes');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.evaluate(()=>document.documentElement.style.zoom='2');
  await search.fill('Infernalist');
  const witch=grid.locator('#cls-witch');
  await witch.waitFor();
  const history=await page.evaluate(()=>history.length);
  const filter=classes.getByRole('button',{name:'New in 1.0',exact:true});
  await filter.press('Enter');
  await grid.getByText('Your search matches classes outside this filter. Choose All classes to see them.',{exact:true}).waitFor();
  assert.equal(await count.getAttribute('role'),'status');assert.equal(await count.getAttribute('aria-atomic'),'true');
  assert.match(await count.innerText(),/Showing 0 /);
  assert.equal(await filter.getAttribute('aria-pressed'),'true');
  for(let i=0;i<10&&!await clear.evaluate(x=>x===document.activeElement);i++)await page.keyboard.press('Tab');
  assert.ok(await clear.evaluate(x=>x===document.activeElement));
  await page.keyboard.press('Enter');
  await witch.waitFor();
  assert.equal(await clear.count(),0);
  assert.equal(await search.inputValue(),'Infernalist');
  assert.ok(await search.evaluate(x=>{const r=x.getBoundingClientRect();return x===document.activeElement&&x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  assert.equal(await classes.getByRole('button',{name:'All classes',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>history.length),history);
  assert.equal(new URL(page.url()).hash,'#page=classes');
  await search.fill('zznotaclass314159');
  await grid.getByText('No classes match your search.',{exact:true}).waitFor();
  assert.equal(await clear.count(),0);
  assert.equal(await grid.locator('.class-card').count(),0);
  const clearSearch=grid.getByRole('button',{name:'Clear search',exact:true});
  await clearSearch.waitFor();
  await filter.press('Enter');
  assert.equal(await filter.getAttribute('aria-pressed'),'true');
  assert.equal(await search.inputValue(),'zznotaclass314159');
  await clearSearch.waitFor();
  if(width===320){
   await clearSearch.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   const point=await clearSearch.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y))};
   });
   assert.ok(point.hit,JSON.stringify(point));
   await page.touchscreen.tap(point.x,point.y);
   assert.equal(await search.evaluate(el=>document.activeElement===el),false,'touch recovery must not open the keyboard');
  }else{
   for(let i=0;i<10&&!await clearSearch.evaluate(el=>el===document.activeElement);i++)await page.keyboard.press('Tab');
   assert.ok(await clearSearch.evaluate(el=>el===document.activeElement));
   await page.keyboard.press('Enter');
   assert.ok(await search.evaluate(el=>{const r=el.getBoundingClientRect();return el===document.activeElement&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  }
  assert.equal(await search.inputValue(),'');
  assert.equal(await clearSearch.count(),0);
  assert.equal(await filter.getAttribute('aria-pressed'),'true','clearing search keeps the selected chip');
  assert.ok(await grid.locator('.class-card').count()>0);
  assert.equal(await page.evaluate(()=>history.length),history);
  assert.equal(new URL(page.url()).hash,'#page=classes');
  await classes.getByRole('button',{name:'All classes',exact:true}).press('Enter');
  await search.fill('Knight');
  await grid.getByRole('button',{name:'History for Knight',exact:true}).waitFor();
  const layout=await page.evaluate(()=>{
   const root=document.documentElement;
   const controls=[...document.querySelectorAll('.classes-roster-toolbar .toolbar-row .btn')].map(x=>{
    const r=x.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(x);
    const lines=[...range.getClientRects()];
    return {label:x.textContent.trim(),width:r.width,height:r.height,contained:lines.every(t=>t.left>=r.left-1&&t.right<=r.right+1)};
   });
   return {vw:root.clientWidth,scroll:root.scrollWidth,controls};
  });
  assert.ok(layout.scroll<=layout.vw+1,JSON.stringify({width,...layout}));
  assert.deepEqual(layout.controls.map(x=>x.label),['Open shown class details','Close shown class details']);
  assert.ok(layout.controls.every(x=>x.height>=44&&x.width>0&&x.contained),JSON.stringify({width,...layout}));
  console.log('PASS',engine,width,'clear only masking filter, keyboard focus, query/history and no-results distinction at 200%');
  await page.evaluate(()=>document.documentElement.style.zoom='1');await search.clear();
  // A hash commit is not completion of the delayed class jump. The generic
  // Classes Back route can leave the prior highlighted/open card in the DOM;
  // require the newly rendered card and its genuinely visible route state.
  const awaitFreshRoadmap=async(previous)=>{
   try{
    await page.waitForFunction(old=>{
     if(location.hash!=='#cls-unreleased')return false;
     const el=document.querySelector('#page-classes.active #class-future-roadmap[open] #cls-unreleased.highlight');
     if(!el||el===old||!el.isConnected)return false;
     const r=el.getBoundingClientRect(),style=getComputedStyle(el);
     return r.width>0&&r.height>0&&style.display!=='none'&&style.visibility==='visible'&&
      [...el.querySelectorAll('.asc-head')].map(e=>e.getAttribute('aria-expanded')).join(',')==='true,true';
    },previous);
    assert.equal(await placeholder.isVisible(),true);
   }finally{await previous.dispose();}
  };
  await futureSummary.waitFor();
  const beforeDirect=await placeholder.elementHandle();
  await page.goto(base+'#cls-unreleased');
  await awaitFreshRoadmap(beforeDirect);
  assert.deepEqual(await placeholder.locator('.asc-head').evaluateAll(es=>es.map(e=>e.getAttribute('aria-expanded'))),['true','true']);
  assert.equal(await placeholder.locator('.asc-timeline').count(),2);
  assert.match(await placeholder.innerText(),/Not yet released in 1.0.0/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goBack();await page.waitForURL(base+'#page=classes');
  await classes.waitFor();
  assert.equal(await search.inputValue(),'');
  assert.equal(await playable.count(),10);
  const beforeForward=await placeholder.elementHandle();
  await page.goForward();await page.waitForURL(base+'#cls-unreleased');
  await awaitFreshRoadmap(beforeForward);
  assert.deepEqual(await placeholder.locator('.asc-head').evaluateAll(es=>es.map(e=>e.getAttribute('aria-expanded'))),['true','true']);
  assert.equal(await placeholder.locator('.asc-timeline').count(),2);
  // Previously generated direct future-history hashes must reveal the
  // enclosing optional group before the original exact heading focus.
  const futureHistoryNames=['Marauder (3 Ascendancies TBD)','Templar (3 Ascendancies TBD)'];
  // Failure-only bounded witness. No action, text, URL or browser identity is logged.
  const futureHistoryFailure=async(stage,id)=>{
   let timer;
   try{
    const snapshot=await Promise.race([
     page.evaluate(id=>{
      const panel=document.getElementById(id),box=panel?.closest('.asc-box'),e=box?.querySelector('.asc-head');
      const r=e?.getBoundingClientRect();
      const finite=n=>Number.isFinite(n)?n:null;
      const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
      const hit=!!r&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      const road=document.querySelector('#page-classes.active #class-future-roadmap');
      const flags=road?[...road.querySelectorAll('#cls-unreleased .asc-head')].slice(0,2).map(x=>x.getAttribute('aria-expanded')==='true'):[];
      return {routeMatches:location.hash==='#'+id,roadmapOpen:!!road?.open,flags,
       panelPresent:!!panel,headingPresent:!!e,connected:!!e?.isConnected,focus:!!e&&document.activeElement===e,
       positiveWidth:!!r&&r.width>0,positiveHeight:!!r&&r.height>0,topClear:!!r&&r.top>=header-.5,bottomClear:!!r&&r.bottom<=innerHeight+.5,hit,
       rect:r?[r.left,r.top,r.right,r.bottom,r.width,r.height].map(finite):null,
       stickyBottom:finite(header),viewport:[innerWidth,innerHeight].map(finite),scroll:[scrollX,scrollY].map(finite),
       documentHeight:finite(document.documentElement.scrollHeight),
       activeIsBody:document.activeElement===document.body,
       activeIsPanel:!!panel&&document.activeElement===panel,
       activeIsOtherHeading:!!document.activeElement?.matches('.asc-head')&&document.activeElement!==e};
     },id).catch(()=>null),
     new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})
    ]);
    console.log('CLASS_FUTURE_HISTORY_FAILURE',stage,JSON.stringify(snapshot));
   }catch{/* Diagnostic must not replace the original failure. */}
   finally{clearTimeout(timer);}
  };
  const checkFutureHistory=async(name,stage)=>{
   const id='asc-history-cls-unreleased-'+encodeURIComponent(name);
   await page.waitForURL(base+'#'+id);
   const panel=placeholder.locator('[id='+JSON.stringify(id)+']');
   await panel.waitFor();assert.equal(await future.getAttribute('open'),'');
   const opener=placeholder.getByRole('button',{name:'History for '+name,exact:true});
   assert.equal(await opener.getAttribute('aria-expanded'),'true');
   try{
   await page.waitForFunction(id=>{
    const e=document.getElementById(id)?.closest('.asc-box')?.querySelector('.asc-head');if(!e)return false;
    const r=e.getBoundingClientRect(),header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
    return document.activeElement===e&&r.width>0&&r.height>0&&r.top>=header-.5&&r.bottom<=innerHeight+.5&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   },id);
   }catch(error){await futureHistoryFailure(stage,id);throw error;}
   assert.match(await panel.innerText(),/Not yet released in 1.0.0/);
   assert.deepEqual(await placeholder.locator('.asc-head').evaluateAll(es=>es.map(e=>e.getAttribute('aria-expanded'))),futureHistoryNames.map(n=>n===name?'true':'false'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  for(const name of futureHistoryNames){
   await page.goBack();await page.waitForURL(base+'#page=classes');
   await search.fill('Knight');await search.clear();assert.equal(await future.getAttribute('open'),null);
   await page.goto(base+'#asc-history-cls-unreleased-'+encodeURIComponent(name));await checkFutureHistory(name,name===futureHistoryNames[0]?'warm-marauder':'warm-templar');
  }
  if(width===1920){
   // Same existing browser/page, separate cold direct visit with no stale
   // disclosure state or prior class renderer.
   await page.goto('about:blank');await page.goto(base+'#asc-history-cls-unreleased-'+encodeURIComponent(futureHistoryNames[0]));await checkFutureHistory(futureHistoryNames[0],'cold-marauder');
   // Fresh Home entry, same browser/page. The persistent top P3 keyboard
   // route is independent of the Home playstyle and sidebar owner paths.
   await page.goto('about:blank');await page.goto(base);
   const p3=page.locator('nav.page-tabs-bar a[data-page="classes"][href="#page=classes"]');
   const home=page.locator('#page-overview.active');
   await home.waitFor();
   const focusP3=async()=>{
    for(let i=0;i<40&&!await p3.evaluate(e=>document.activeElement===e);i++)await page.keyboard.press('Tab');
    assert.equal(await p3.evaluate(e=>document.activeElement===e),true);
   };
   const topHit=()=>p3.evaluate(e=>{const r=e.getBoundingClientRect();return document.activeElement===e&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
   await focusP3();assert.ok(await topHit());
   const origin=await page.evaluate(()=>({url:location.href,y:scrollY,depth:history.length}));
   await page.keyboard.press('Enter');await page.waitForURL(base+'#page=classes');await classes.waitFor();
   await search.fill('Ranger');await grid.locator('#cls-ranger').waitFor();
   assert.equal(await count.innerText(),'Showing 1 / 10 playable classes');
   assert.equal(await page.evaluate(()=>history.length),origin.depth+1);
   const back=async()=>{
    await page.goBack();await page.waitForURL(origin.url);await home.waitFor();
    await page.waitForFunction(()=>document.activeElement===document.querySelector('nav.page-tabs-bar a[data-page="classes"][href="#page=classes"]'));
    assert.ok(await topHit());assert.ok(Math.abs(await page.evaluate(()=>scrollY)-origin.y)<=2);
    assert.equal(await page.evaluate(()=>history.length),origin.depth+1);
   };
   await back();await page.goForward();await page.waitForURL(base+'#page=classes');await classes.waitFor();
   assert.equal(await search.inputValue(),'Ranger');await grid.locator('#cls-ranger').waitFor();await back();
   // Ordinary pointer navigation uses the existing unowned path. The
   // previous keyboard pair must not be inherited by this new destination.
   await p3.click();await page.waitForURL(base+'#page=classes');await classes.waitFor();
   await search.fill('Witch');await grid.locator('#cls-witch').waitFor();
   assert.equal(await page.evaluate(()=>Object.hasOwn(history.state||{},'homeTopClassesArrival')),false);
   await page.goBack();await page.waitForURL(origin.url);await home.waitFor();
   assert.equal(await page.evaluate(()=>Object.hasOwn(history.state||{},'homeTopClassesArrival')),false);
   // Direct route has no keyboard receipt, even after a prior keyboard pair.
   await page.goto(base+'#page=classes');await classes.waitFor();
   assert.equal(await page.evaluate(()=>Object.hasOwn(history.state||{},'homeTopClassesArrival')),false);
   await page.goBack();await page.waitForURL(origin.url);await home.waitFor();
   assert.equal(await page.evaluate(()=>Object.hasOwn(history.state||{},'homeTopClassesArrival')),false);
   // Cold Home: deliberately hold the actual Classes view response, then
   // navigate elsewhere with a new trusted input. No late focus or receipt.
   await page.goto('about:blank');await page.goto(base);await home.waitFor();
   let finish,settled,started;const delayed=new Promise(resolve=>{finish=resolve;}),handled=new Promise(resolve=>{settled=resolve;}),held=new Promise(resolve=>{started=resolve;});
   const classesPath=/\/views\/classes\.[a-f0-9]{64}\.html$/;
   const hold=async route=>{started();await delayed;try{await route.continue();}catch{/* superseded request */}finally{settled();}};
   await page.route(classesPath,hold);
   try{
    await focusP3();
    const pending=page.waitForRequest(classesPath);await page.keyboard.press('Enter');await pending;await held;
    const tips=page.locator('nav.page-tabs-bar a[data-page="tips"]');
    await tips.click();await page.waitForURL(base+'#page=tips');await page.locator('#page-tips.active').waitFor();
    finish();await handled;await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.waitForFunction(()=>!document.getElementById('page-classes')&&document.querySelector('#page-tips.active')&&
     !Object.hasOwn(history.state||{},'homeTopClassesArrival')&&!Object.hasOwn(history.state||{},'homeTopClassesOrigin'));
   }finally{finish();await page.unroute(classesPath,hold);}
  }
  console.log('PASS',engine,width,'ten playable groups, optional exact future roadmap, search and direct history');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
