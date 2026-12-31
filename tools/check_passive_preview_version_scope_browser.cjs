'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const hash='#p100-rev1211-dance-with-death';
async function exactVisibleLink(link,context){
 const geometry=await link.evaluate(el=>{
  const check=r=>{
   const target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
   return {rect:r.toJSON(),inViewport:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,
    hit:el.contains(target),target:target?.outerHTML?.slice(0,260)};
  };
  return {focused:document.activeElement===el,hash:location.hash,scrollY,viewport:[innerWidth,innerHeight],
   origin:history.state?.rolloutOrigin,union:check(el.getBoundingClientRect()),
   fragments:[...el.getClientRects()].filter(r=>r.width>0&&r.height>0).map(check),
   stickyTop:Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom))};
 });
 // The enclosing box of a multiline inline link may contain non-link space.
 // Require every actual text fragment to be visible and receive native hits.
 a.ok(geometry.focused&&geometry.fragments.length>0&&geometry.fragments.every(r=>r.inViewport&&r.hit),JSON.stringify({context,geometry}));
}
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [w,h] of [[320,568],[1920,1080]]){
  const p=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=classes');
   const cue=p.locator('#page-classes.active #classes-101-tree-notice');
   const topLink=cue.getByRole('link',{name:'Read the 1.0.1 changes ↗',exact:true});
   await topLink.waitFor();
   a.match(await cue.innerText(),/1[.]0[.]1: Find passive or Ascendancy points[.] Older 1[.]0 preview below[.]/);
   a.equal(await topLink.getAttribute('href'),'#history-patch-101-24252');
   await topLink.focus();
   const topY=await p.evaluate(()=>scrollY);
   await topLink.press('Enter');
   const target=p.locator('#page-p100.active #history-patch-101-24252');
   await target.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='history-patch-101-24252');
   a.equal(new URL(p.url()).hash,'#history-patch-101-24252');
   await p.goBack();
   await topLink.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='classes-101-tree-link');
   a.equal(new URL(p.url()).hash,'#page=classes');
   // restoreRolloutOrigin has a guarded two-frame native fragment correction.
   // Measure the restored position at that existing handoff, not before it.
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await exactVisibleLink(topLink,{engine,w,h,opener:'top',beforeY:topY});
   // The current viewer owns a distinct link to the same History section.
   const currentViewer=p.locator('#page-classes.active #passive-export-viewer-101');
   // Verify current-version loading and failure text through a real Retry.
   let releaseCurrentTree,currentRequests=0;
   const currentTreeHeld=new Promise(resolve=>releaseCurrentTree=resolve);
   await p.route('**/data/passive-tree-1.0.1.*.json',async route=>{
    if(++currentRequests===1){await currentTreeHeld;return route.fulfill({status:503,body:'temporary error'});}
    return route.continue();
   });
   const currentStatus=currentViewer.locator('[data-export-status]');
   try{
    await currentViewer.locator(':scope > summary').press('Enter');
    await currentStatus.getByText('Loading the 1.0.1 passive tree…',{exact:true}).waitFor();
   }finally{releaseCurrentTree();}
   await currentStatus.getByText('Couldn’t load the 1.0.1 passive tree.',{exact:true}).waitFor();
   await currentViewer.getByRole('button',{name:'Retry loading the tree',exact:true}).press('Enter');
   const currentQuery=currentViewer.locator('[data-export-query]');await currentQuery.waitFor();
   a.equal(currentRequests,2,'current tree loads after one genuine Retry');
   await currentQuery.fill('Avatar of Fire');
   await currentViewer.locator('[data-export-choice="18684"]').waitFor();
   const nested=currentViewer.getByRole('link',{name:'Read the 1.0.1 passive changes ↗',exact:true});
   a.equal(await nested.getAttribute('id'),'classes-101-text-history-link');
   a.equal(await nested.getAttribute('href'),'#history-patch-101-24252');
   await nested.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await nested.focus();
   a.ok(await nested.evaluate(el=>document.activeElement===el));
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const nestedY=await p.evaluate(()=>scrollY);
   await p.keyboard.press('Enter');
   await target.waitFor();await p.waitForFunction(()=>document.activeElement?.id==='history-patch-101-24252');
   a.equal(new URL(p.url()).hash,'#history-patch-101-24252');
   await p.goBack();await nested.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='classes-101-text-history-link');
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   a.equal(new URL(p.url()).hash,'#page=classes');
   a.equal(await currentViewer.evaluate(el=>el.open),true);
   a.equal(await currentQuery.inputValue(),'Avatar of Fire');
   await exactVisibleLink(nested,{engine,w,h,opener:'nested',beforeY:nestedY});
   a.ok(Math.abs((await p.evaluate(()=>scrollY))-nestedY)<=1,'return to the open current viewer link without jumping to the top notice');
   // Top-of-page search shortcut opens the existing exact current viewer.
   // Run after the original failure/Retry and nested Back tests so their
   // cold request and original focus ownership are unchanged.
   const searchPassives=cue.getByRole('link',{name:'Find passive or Ascendancy points',exact:true});
   a.equal(await searchPassives.getAttribute('id'),'classes-search-passives-link');
   a.equal(await searchPassives.getAttribute('href'),'#passive-export-viewer-101');
   await searchPassives.focus();
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await exactVisibleLink(searchPassives,{engine,w,h,opener:'search-current-passives'});
   const searchY=await p.evaluate(()=>scrollY);
   await searchPassives.press('Enter');
   a.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
   a.equal(await currentViewer.evaluate(el=>el.open),true);
   a.equal(await p.locator('#passive-export-viewer').evaluate(el=>el.open),false);
   const currentSummary=currentViewer.locator(':scope > summary');
   await p.waitForFunction(()=>document.activeElement?.matches('#passive-export-viewer-101 > summary'));
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await exactVisibleLink(currentSummary,{engine,w,h,opener:'current-summary'});
   await currentQuery.fill('Shaper of Storms');
   await currentViewer.locator('[data-export-choice="39640"]').waitFor();
   await currentViewer.locator('[data-export-choice="39640"]').press('Enter');
   a.equal(await currentViewer.locator('[data-export-detail] h3').innerText(),'Shaper of Storms');
   a.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
   await p.goBack();await searchPassives.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='classes-search-passives-link');
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   a.equal(new URL(p.url()).hash,'#page=classes');
   await exactVisibleLink(searchPassives,{engine,w,h,opener:'search-current-passives-back',beforeY:searchY});
   a.equal(await currentQuery.inputValue(),'Shaper of Storms');
   await p.goForward();
   await p.waitForFunction(()=>document.activeElement?.matches('#passive-export-viewer-101 > summary'));
   a.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
   a.equal(await currentQuery.inputValue(),'Shaper of Storms');
   await p.goBack();await p.waitForFunction(()=>document.activeElement?.id==='classes-search-passives-link');
   a.equal(new URL(p.url()).hash,'#page=classes');
   const viewer=p.locator('#page-classes.active #passive-export-viewer');
   await viewer.locator(':scope > summary').press('Enter');
   const note=viewer.locator('[data-passive-preview-scope]');await note.waitFor();
   a.match(await note.innerText(),/GGG’s 1[.]0 preview, not the final tree[.].*Dance with Death or Parry[.]/);
   const updated=viewer.locator('[data-passive-preview-101]');await updated.waitFor();
   a.match(await updated.innerText(),/Archived 1[.]0 preview[.] Use the current 1[.]0[.]1 tree above for current records[.]/);
   a.equal(await updated.getByRole('link').count(),0);
   const about=viewer.locator('details').filter({has:p.getByText('About this preview',{exact:true})});
   await about.locator('summary').waitFor();a.equal(await about.getAttribute('open'),null);
   const link=note.getByRole('link',{name:'Dec. 11 correction',exact:true});
   a.equal(await link.getAttribute('href'),hash);
   const search=viewer.locator('[data-export-query]');await search.fill('Bleeding');
   await viewer.locator('[data-export-results] li').first().waitFor();
   await about.locator('summary').press('Enter');
   await about.getByText(/removed Dance with Death and withdrew its announced Parry rework/).waitFor();
   a.match(await about.getByRole('link',{name:/preview tree data/}).getAttribute('href'),/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/);
   await link.press('Enter');
   await p.locator('#page-p100.active [data-eid="p100-rev1211-dance-with-death"].highlight').waitFor();
   a.equal(new URL(p.url()).hash,hash);
   await p.goto(base+'#passive-node=27417');
   const old=p.locator('#passive-export-viewer [data-export-detail]');
   await old.getByRole('heading',{name:"Prospero's Pact",exact:true}).waitFor();
   a.equal(await old.getByRole('link',{name:'Link to this preview record',includeHidden:true}).getAttribute('href'),'#passive-node=27417');
   await p.goto(base+'#passive-node-101=27417');
   const now=p.locator('#passive-export-viewer-101 [data-export-detail]');
   await now.getByRole('heading',{name:'Explosives Expert',exact:true}).waitFor();
   a.equal(await now.getByRole('link',{name:'Link to this 1.0.1 passive',includeHidden:true}).getAttribute('href'),'#passive-node-101=27417');
   a.match(await now.innerText(),/15% reduced.*Detonation Time/);
   await p.goBack();await old.getByRole('heading',{name:"Prospero's Pact",exact:true}).waitFor();
   await p.goForward();await now.getByRole('heading',{name:'Explosives Expert',exact:true}).waitFor();
   await p.goto(base+'#passive-node-101=9609');await now.getByRole('heading',{name:"Prospero's Pact",exact:true}).waitFor();
   await p.goto(base+'#passive-node=18849');await old.getByRole('heading',{name:'Shaper of Winter',exact:true}).waitFor();
   await p.goto(base+'#passive-node-101=18849');
   const currentPanel=p.locator('#passive-export-viewer-101');
   await currentPanel.locator('[data-export-status]').getByText('This record is not in the 1.0.1 tree.',{exact:true}).waitFor();
   a.equal(await currentPanel.getByRole('heading',{name:'Shaper of Winter',exact:true}).count(),0);
   a.equal(await now.isVisible(),false);
   a.equal(new URL(p.url()).hash,'#passive-node-101=18849');
   await p.goto(base+'passive-map/');
   const planner=p.locator('.preview-source'),plannerLink=planner.getByRole('link',{name:'Read 1.0.1 passive and Ascendancy changes',exact:true});
   await plannerLink.waitFor();
   a.equal(await planner.innerText(),'Official 1.0.1 tree export. Open archived 1.0 drafts. Read 1.0.1 passive and Ascendancy changes.');
   a.equal(await planner.getByRole('link',{name:'Open archived 1.0 drafts',exact:true}).getAttribute('href'),'./preview-1.0.0.html');
   a.doesNotMatch(await planner.innerText(),/eight-point|not a verified 1[.]0[.]1 limit/);
   a.equal(await plannerLink.getAttribute('href'),'../#history-patch-101-24252');
   const dialog=p.locator('#planner-identity');
   const routeTrace=[];
   p.on('framenavigated',frame=>{if(frame===p.mainFrame()&&routeTrace.length<8)routeTrace.push(['commit',frame.url()]);});
   let phase='cold chooser';
   try{
    // The cold planner automatically opens a modal after importing its controller.
    // A visible background link can still be inert until the real chooser closes.
    await p.locator('#planner-identity[open] #planner-class').waitFor();
    await p.waitForFunction(()=>document.activeElement?.id==='planner-class');
    const cancel=dialog.getByRole('button',{name:'Cancel',exact:true});
    await cancel.focus();
    a.ok(await cancel.evaluate(el=>document.activeElement===el));
    await p.keyboard.press('Enter');
    await p.locator('#planner-identity[open]').waitFor({state:'hidden'});
    a.ok(!await p.locator('#planner-summary').isVisible());
    a.equal(await p.locator('#planner-ascendancy-budget-note').count(),0,'no selected plan, no budget caveat');
    phase='source link focus';
    await plannerLink.focus();
    a.ok(await plannerLink.evaluate(el=>document.activeElement===el&&!document.querySelector('dialog[open]')));
    const destination=new URL('../#history-patch-101-24252',p.url()).href;
    a.equal(await plannerLink.evaluate(el=>el.href),destination);
    phase='native link navigation';
    await Promise.all([p.waitForURL(destination,{waitUntil:'commit'}),p.keyboard.press('Enter')]);
    phase='exact history target';
    const history=p.locator('#page-p100.active #history-patch-101-24252');
    await history.waitFor();
    a.equal(new URL(p.url()).hash,'#history-patch-101-24252');
    a.match(await history.innerText(),/^1[.]0[.]1 Patch Notes$/);
    const source=p.locator('#page-p100.active section[aria-labelledby="history-patch-101-24252"] a[href="https://pathofexile2.com/community/post/24252"]');
    a.equal(await source.count(),1);
    await source.waitFor();
   }catch(err){
    const state=await p.evaluate(()=>({url:location.href,focused:document.activeElement?.id||document.activeElement?.outerHTML?.slice(0,200),dialogOpen:!!document.querySelector('#planner-identity[open]'),launch:document.querySelector('#planner-launch-status')?.textContent,activePages:[...document.querySelectorAll('.page-view.active')].map(el=>el.id),historyExists:!!document.querySelector('#history-patch-101-24252')})).catch(e=>({inspectionError:String(e)}));
    console.error('Planner history navigation failure',JSON.stringify({engine,w,h,phase,routeTrace,state}));
    throw err;
   }
   // A delayed current export may not steal focus from the archived route.
   const late=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
   let release,seen;const started=new Promise(r=>seen=r),gate=new Promise(r=>release=r);
   try{
    await late.route('**/*',async route=>{
     const u=route.request().url();
     if(!u.startsWith(base))return route.abort();
     if(/\/data\/passive-tree-1[.]0[.]1[.][a-f0-9]{64}[.]json$/.test(u)){seen();await gate;}
     return route.continue();
    });
    await late.goto(base+'#passive-node-101=27417',{waitUntil:'commit'});await started;
    await late.goto(base+'#passive-node=27417');
    const old=late.locator('#passive-export-viewer [data-export-detail]');
    const oldHeading=old.getByRole('heading',{name:"Prospero's Pact",exact:true});await oldHeading.waitFor();
    await late.waitForFunction(()=>document.activeElement?.innerText==="Prospero's Pact");
    const res=late.waitForResponse(r=>/\/data\/passive-tree-1[.]0[.]1[.][a-f0-9]{64}[.]json$/.test(r.url()));
    release();a.ok((await res).ok());
    await late.locator('#passive-export-viewer-101 [data-export-controls]').waitFor({state:'attached'});
    await late.waitForFunction(()=>!document.querySelector('#passive-export-viewer-101 [data-export-controls]').hidden);
    // Two frames to observe the applied async response, not merely the HTTP receipt.
    await late.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    a.equal(new URL(late.url()).hash,'#passive-node=27417');
    a.ok(await oldHeading.evaluate(el=>document.activeElement===el));
    a.equal(await late.locator('#passive-export-viewer-101').evaluate(el=>el.open),false);
    a.equal(await late.locator('#passive-export-viewer-101 [data-export-detail]').isVisible(),false);
   }finally{release();await late.close();}
   // Manual archive choice owns the view even without a hash change.
   const manual=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
   let releaseManual,seenManual;const manualStarted=new Promise(r=>seenManual=r),manualGate=new Promise(r=>releaseManual=r);
   const delayedCurrent=/\/data\/passive-tree-1[.]0[.]1[.][a-f0-9]{64}[.]json$/;
   try{
    await manual.route('**/*',async route=>{
     const u=route.request().url();if(!u.startsWith(base))return route.abort();
     if(delayedCurrent.test(u)){seenManual();await manualGate;}
     return route.continue();
    });
    await manual.goto(base+'#passive-node-101=27417',{waitUntil:'commit'});await manualStarted;
    const archive=manual.locator('#passive-export-viewer'),current=manual.locator('#passive-export-viewer-101');
    const openArchive=archive.locator(':scope > summary');await openArchive.focus();
    a.ok(await openArchive.evaluate(el=>document.activeElement===el));
    await manual.keyboard.press('Enter');
    const query=archive.locator('[data-export-query]');await query.waitFor();
    a.equal(await archive.evaluate(el=>el.open),true);
    a.equal(await current.evaluate(el=>el.open),false);
    await query.fill('27417');
    const row=archive.locator('[data-export-choice="27417"]');await row.waitFor();await row.press('Enter');
    const heading=archive.locator('[data-export-detail]').getByRole('heading',{name:"Prospero's Pact",exact:true});await heading.waitFor();
    a.ok(await heading.evaluate(el=>document.activeElement===el));
    await manual.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const y=await manual.evaluate(()=>scrollY);
    const response=manual.waitForResponse(r=>delayedCurrent.test(r.url()));releaseManual();a.ok((await response).ok());
    await manual.waitForFunction(()=>!document.querySelector('#passive-export-viewer-101 [data-export-controls]').hidden);
    await manual.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    a.equal(new URL(manual.url()).hash,'#passive-node-101=27417');
    a.equal(await current.evaluate(el=>el.open),false);
    a.equal(await current.locator('[data-export-detail]').isVisible(),false);
    a.ok(await heading.evaluate(el=>document.activeElement===el));
    a.equal(await query.inputValue(),'27417');
    a.ok(Math.abs((await manual.evaluate(()=>scrollY))-y)<=1,'late hidden tree must not move archived reading position');
   }finally{releaseManual();await manual.close();}
   // Additional exact current-only inspector arms, with no existing plan.
   // The original saved-plan fixture separately proves real native new tabs.
   await p.goto(base+'#passive-node=27417');await old.getByRole('heading',{name:"Prospero's Pact",exact:true}).waitFor();
   a.equal(await old.getByRole('link',{name:'Show this passive on map (opens in a new tab)',exact:true}).count(),0);
   await p.goto(base+'#passive-node-101=root');await now.getByRole('heading',{name:'Tree connector',exact:true}).waitFor();
   a.equal(await now.getByRole('link',{name:'Show this passive on map (opens in a new tab)',exact:true}).count(),0);
   const key='kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
   for(const [id,mode,stat] of [['38105','core','15% increased maximum Energy Shield'],['64223','whole','20% increased maximum Energy Shield']]){
    await p.goto(base+'#passive-node-101='+id);await now.getByRole('heading',{name:'Energy Shield',exact:true}).waitFor();
    const show=now.getByRole('link',{name:'Show this passive on map (opens in a new tab)',exact:true});
    const dest=base+'passive-map/?inspect='+id;
    await now.locator('a[href="./passive-map/?inspect='+id+'"]').waitFor();
    a.deepEqual(await show.evaluate(el=>[el.href,el.target,el.rel]),[dest,'_blank','noopener']);
    a.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    await p.goto(dest);await p.locator('#node').getByRole('heading',{name:'Energy Shield',exact:true}).waitFor();
    a.equal(await p.locator('#view').inputValue(),mode);
    a.match(await p.locator('#node > p').first().innerText(),new RegExp('GGG 1[.]0[.]1 tree export · Node '+id+'$'));
    a.equal(await p.locator('#node ul').first().innerText(),stat);
    a.equal(await p.locator('#enable-planner').innerText(),'Enable planner');
    a.ok(!await p.locator('#planner-identity').evaluate(el=>el.open));
    a.ok(!await p.locator('#planner-summary').isVisible());a.ok(!await p.locator('#planner-actions').isVisible());
    a.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
    await p.waitForFunction(()=>{const e=document.querySelector('#node h2'),r=e.getBoundingClientRect();return e===document.activeElement&&r.height>0&&r.top>=0&&r.bottom<=innerHeight+.5&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
   }
   await p.goto(base+'passive-map/?inspect=65535');
   await p.locator('#planner-identity[open] #planner-class').waitFor();
   // Unknown numeric inspection follows the ordinary chooser. The detail is
   // deliberately closed; its authored idle heading must not become a node.
   const idleDetails=p.locator('#planner-passive-details'),idleHeading=idleDetails.locator('#node h2');
   a.equal(await idleDetails.evaluate(el=>el.open),false);
   a.equal(await idleHeading.textContent(),'Read a passive');
   a.equal(await idleDetails.locator('#planner-show-selected-map').count(),0);
   a.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
   await p.locator('#planner-choose-cancel').press('Enter');
   a.equal(await p.locator('#planner-identity').evaluate(el=>el.open),false);
   const idleSummary=idleDetails.locator(':scope > summary');
   await idleSummary.scrollIntoViewIfNeeded();
   await idleSummary.focus();
   await p.waitForFunction(()=>{
    const el=document.querySelector('#planner-passive-details:not([open]) > summary'),r=el?.getBoundingClientRect();
    return !!r&&el===document.activeElement&&r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
     el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
   await p.keyboard.press('Enter');
   a.equal(await idleDetails.evaluate(el=>el.open),true);
   await idleHeading.waitFor();
   a.equal(await p.locator('#node h2').innerText(),'Read a passive');
   a.equal(await idleDetails.locator('#planner-show-selected-map').count(),0);
   a.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
   console.log('PASS',engine,w,'visible preview scope, exact current correction, pinned source in optional details and working search');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
