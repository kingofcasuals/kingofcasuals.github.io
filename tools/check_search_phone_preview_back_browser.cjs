'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const settle=(page,frames=22)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},frames);
const position=target=>target.evaluate(el=>{
 const r=el.getBoundingClientRect(),y=r.top+r.height/2,x=r.left+r.width/2;
 const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 return {y:scrollY,top:r.top,bottom:r.bottom,viewport:innerHeight,header,hit:el.contains(document.elementFromPoint(x,y)),focus:el===document.activeElement};
});
const isVisible=r=>r.hit&&r.top>=r.header-1&&r.bottom<=r.viewport+1;
// Failure-only passive telemetry for the exact Search -> current tree -> Back pair.
// Never intercept History, focus, geometry, events, or native navigation.
const startTreeTrace=p=>p.evaluate(()=>{
 const trace=[],controller=new AbortController(),signal=controller.signal;
 function record(stage,e){
  const link=document.getElementById('global-current-tree-link'),r=link?.getBoundingClientRect(),state=history.state,origin=state?.rolloutOrigin,arrival=state?.rolloutArrival;
  const v=window.visualViewport,header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
  const active=document.activeElement;
  // Read only on the existing event/checkpoint trace. projectedSavedY is the
  // saved-y arithmetic estimate from this frame, not a second scroll or a hit witness.
  const visualTop=v?.offsetTop??0,visualBottom=visualTop+(v?.height||innerHeight),visualLeft=v?.offsetLeft??0,visualRight=visualLeft+(v?.width||innerWidth);
  const safeTop=Math.max(header,visualTop),safeBottom=Math.min(innerHeight,visualBottom),safeLeft=Math.max(0,visualLeft),safeRight=Math.min(innerWidth,visualRight);
  const fragments=link?[...link.getClientRects()].filter(box=>box.width>0&&box.height>0):[];
  const hitFragment=box=>{const x=box.left+box.width/2,y=box.top+box.height/2;
   return x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&link.contains(document.elementFromPoint(x,y));};
  const savedY=Number.isFinite(origin?.y)?origin.y:null;
  const projected=box=>savedY===null?null:[box.top+scrollY-savedY,box.bottom+scrollY-savedY];
  const geometry=r?{docTop:r.top+scrollY,docBottom:r.bottom+scrollY,visualBounds:[visualLeft,visualTop,visualRight,visualBottom],
   safeBounds:[safeLeft,safeTop,safeRight,safeBottom],genericCenter:r.top<header+8||r.bottom>(v?.height||innerHeight)-8,
   fragmentCount:fragments.length,fragments:fragments.slice(0,8).map(box=>({rect:[box.left,box.top,box.right,box.bottom],
    hit:hitFragment(box),full:box.left>=safeLeft&&box.right<=safeRight&&box.top>=safeTop&&box.bottom<=safeBottom,
    projectedSavedY:projected(box)}))}:null;
  const owner={originDocument:origin?.document===performance.timeOrigin,arrivalDocument:arrival?.document===performance.timeOrigin,
   sameKey:!!origin&&!!arrival&&origin.key===arrival.key,searchTree:origin?.page==='search-roadmap'&&origin?.from==='#page=search-roadmap'&&origin?.to==='#passive-export-viewer-101'&&origin?.openerId==='global-current-tree-link',
   activeLink:!!link&&link===active&&!!link.closest('#page-search-roadmap.active')};
  const routeTag=value=>{if(typeof value!=='string')return null;try{const u=new URL(value,location.href);return u.origin===location.origin&&['#page=search-roadmap','#passive-export-viewer-101'].includes(u.hash)?u.hash:'other';}catch{return 'invalid';}};
  trace.push({stage,t:Math.round(performance.now()*10)/10,hash:location.hash,y:scrollY,viewport:[innerWidth,innerHeight],visual:v?[v.offsetTop,v.height,v.scale]:null,
   behavior:getComputedStyle(document.documentElement).scrollBehavior,header,link:r?[r.top,r.bottom,r.width,link.getClientRects().length]:null,
   focus:active?.id||active?.tagName||null,activeView:document.querySelector('.page-view.active')?.id||null,
   origin:origin?{key:origin.key,from:origin.from,to:origin.to,openerId:origin.openerId,y:origin.y}:null,
   arrival:arrival?{key:arrival.key,to:arrival.to}:null,
   visit:state?.globalSearchVisit?.key||null,
   geometry,owner,event:e?{trusted:e.isTrusted,target:e.target?.id||e.target?.tagName||null,key:e.type==='keydown'?e.key:undefined,prevented:e.defaultPrevented,oldRoute:routeTag(e.oldURL),newRoute:routeTag(e.newURL)}:null});
  if(trace.length>192)trace.shift();
 }
 for(const type of ['keydown','click','focusin','focusout','popstate','hashchange','scroll','resize']){
  window.addEventListener(type,e=>record(type+':capture',e),{capture:true,passive:true,signal});
  if(type==='click'||type==='hashchange')window.addEventListener(type,e=>record(type+':bubble',e),{passive:true,signal});
 }
 for(const type of ['scroll','resize'])window.visualViewport?.addEventListener(type,e=>record('visual:'+type,e),{passive:true,signal});
 window.treeBackDiagnostic={record,trace,stop:()=>controller.abort()};record('before-enter');
});
const treeTraceMark=(p,stage)=>p.evaluate(s=>window.treeBackDiagnostic?.record(s),stage);
const takeTreeTrace=p=>p.evaluate(()=>{const d=window.treeBackDiagnostic;if(!d)return [];d.stop();return d.trace;});
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const [width,height] of [[320,568],[390,844],[1280,900]])for(const motion of ['no-preference','reduce']){
   if(width===1280&&motion==='reduce')continue;
   const phone=width<=680,touch=phone&&engine!=='firefox';
   const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:motion});
   p.setDefaultTimeout(11000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const scrollBehavior=()=>p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior);
    const expected=motion==='reduce'?'auto':'smooth';
    await p.goto(base);await p.locator('#page-overview.active #home-build-query').waitFor();assert.equal(await scrollBehavior(),expected,'Home motion preference');
    await p.goto(base+'#page=classes');await p.locator('#page-classes.active').waitFor();
    assert.equal(await scrollBehavior(),expected,'Classes without an open preview');
    await p.goto(base+'#page=search-roadmap');
    const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global');
    for(const [asc,name,id] of [['Master at Arms','Avalanche','26959'],['Infiltrator','Perfect Crime','1226']]){
     const text=asc+' '+name;
     await q.fill(text);
     const opener=search.getByRole('link',{name:'View '+name+' · '+asc+' · #'+id,exact:true});
     await opener.waitFor();
     await opener.scrollIntoViewIfNeeded();
     await settle(p);
     const before=await position(opener);
     assert.ok(isVisible(before),JSON.stringify(before));
     if(touch)await opener.tap();else await opener.click();
     const viewer=p.locator('#page-classes.active #passive-export-viewer-101');
     const detail=viewer.locator('[data-export-detail]');
     const heading=detail.getByRole('heading',{name,exact:true});
     await heading.waitFor();await settle(p);
     assert.equal(new URL(p.url()).hash,'#passive-node-101='+id);
     assert.match(await viewer.locator('summary').first().innerText(),/official 1[.]0[.]1 passive tree/i);
     const headingPosition=await position(heading);
     assert.ok(headingPosition.focus);
     if(phone){
      const firstEffect=await position(detail.locator(':scope > ul').first().locator('li').first());
      assert.ok(isVisible(headingPosition)&&isVisible(firstEffect),JSON.stringify({headingPosition,firstEffect}));
     }
     const previewBehavior=await scrollBehavior();
     await p.goBack();
     await search.waitFor();await opener.waitFor();await settle(p,75);
     const after=await position(opener);
     assert.equal(await q.inputValue(),text);
     assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
     assert.ok(after.focus&&isVisible(after)&&Math.abs(after.y-before.y)<=1&&Math.abs(after.top-before.top)<=1,
      'Back failed to keep the preview opener visible: '+JSON.stringify({engine,width,motion,asc,before,after}));
     assert.equal(previewBehavior,phone&&engine==='firefox'?'auto':expected,'only Firefox phone previews should activate the motion override');
    }
    await p.goForward();
    const viewer=p.locator('#page-classes.active #passive-export-viewer-101');
    await viewer.locator('[data-export-detail]').getByRole('heading',{name:'Perfect Crime',exact:true}).waitFor();
    const summary=viewer.locator(':scope > summary');
    assert.equal(await viewer.evaluate(el=>el.open),true);
    if(touch)await summary.tap();else await summary.click();
    await p.waitForFunction(()=>!document.querySelector('#passive-export-viewer-101').open);
    assert.equal(await scrollBehavior(),expected,'closing the preview must release the motion override');
    // An ordinary Global Search miss can lead directly to the current passive tree,
    // without eagerly indexing all standard passives or sending the player to the archive.
    await p.goto(base+'#page=search-roadmap');
    const passiveName="Hinekora's Fury";
    await q.fill(passiveName);
    const treeLink=search.locator('#container-global .search-miss #global-current-tree-link');
    await treeLink.waitFor();
    assert.equal(await treeLink.getAttribute('href'),'#passive-export-viewer-101');
    await treeLink.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await treeLink.focus();await settle(p);
    const treeBefore=await position(treeLink);
    assert.ok(treeBefore.focus&&isVisible(treeBefore),JSON.stringify(treeBefore));
    await startTreeTrace(p);
    await p.keyboard.press('Enter');
    await summary.waitFor();
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101 > summary'));
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
    assert.equal(await viewer.evaluate(el=>el.open),true);
    await treeTraceMark(p,'summary-focused');
    assert.equal(await p.locator('#passive-export-viewer').evaluate(el=>el.open),false);
    const passiveQuery=viewer.locator('[data-export-query]');
    await passiveQuery.waitFor();await passiveQuery.fill(passiveName);
    const node=viewer.locator('[data-export-choice="23935"]');
    await node.waitFor();await node.press('Enter');
    const passiveDetail=viewer.locator('[data-export-detail]');
    const passiveHeading=passiveDetail.getByRole('heading',{name:passiveName,exact:true});
    await passiveHeading.waitFor();
    assert.ok(await passiveHeading.evaluate(el=>document.activeElement===el));
    assert.match(await passiveDetail.innerText(),/Enemies killed by your Melee Totems have a 10% chance to Explode, dealing 25% of their maximum Life as Fire Damage/);
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101','choosing a passive in the viewer does not replace the owner route');
    await treeTraceMark(p,'before-back');
    await p.goBack();await treeLink.waitFor();await settle(p,75);
    await treeTraceMark(p,'after-original-settle');
    const treeAfter=await position(treeLink);
    assert.equal(await q.inputValue(),passiveName);
    assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
    assert.ok(treeAfter.focus&&isVisible(treeAfter)&&Math.abs(treeAfter.y-treeBefore.y)<=1,
     'Current tree shortcut Back lost its exact visible opener: '+JSON.stringify({engine,width,motion,treeBefore,treeAfter}));
    await p.goForward();await summary.waitFor();
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101 > summary'));
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
    assert.equal(await viewer.evaluate(el=>el.open),true);
    // The exact Ascendancy name can open its existing overview without
    // changing any of the original 22 search results or the prior node flow.
    if(motion==='reduce'||!phone){
    const home=p.locator('#page-overview.active #home-build-query');
    const storm=search.locator('#global-stormweaver-overview');
    const stormHash='#asc-history-cls-sorceress-Stormweaver';
    const stormPanel=p.locator('#page-classes.active '+stormHash);
    const stormHead=p.locator('#page-classes.active .asc-head[aria-controls="asc-history-cls-sorceress-Stormweaver"]');
    const stormIds=['point-13673','point-29398','point-8867','point-39204','point-61985','point-7246','point-64789','point-38578','point-42522','point-12488','point-44484','point-39640','point-7998','point-49759','point-25618','point-65413','point-49189','point-2857','point-12882','p100-rev1210-elemental-storm','p040-asc-1-stormweaver','p010-base-1-stormweaver'];
    const exactRows=async()=>{
     assert.equal(await q.inputValue(),'Stormweaver');
     assert.equal(await p.locator('#count-global').innerText(),'Showing 1–22 of 22 matches');
     assert.deepEqual(await search.locator('#container-global .entry-row').evaluateAll(rows=>rows.map(r=>r.dataset.eid)),stormIds);
    };
    const visibleFocus=async locator=>p.waitForFunction(sel=>{
     const el=document.querySelector(sel);if(!el||el!==document.activeElement)return false;
     const r=el.getBoundingClientRect(),header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return r.height>0&&r.top>=header-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },locator);
    for(const mode of ['keyboard','pointer']){
     await p.goto(base);await home.waitFor();
     await home.fill('Stormweaver');await home.press('Enter');await storm.waitFor();
     await exactRows();
     assert.equal(await storm.innerText(),'View Stormweaver · Ascendancy changes →');
     assert.equal(await storm.getAttribute('href'),stormHash);
     await storm.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await settle(p);
     const before=await position(storm),depth=await p.evaluate(()=>history.length);
     assert.ok(isVisible(before)&&before.bottom-before.top>=44,JSON.stringify({width,motion,mode,before}));
     if(mode==='keyboard')await storm.press('Enter');else if(touch)await storm.tap();else await storm.click();
     await stormPanel.waitFor();await settle(p);
     assert.equal(new URL(p.url()).hash,stormHash);
     assert.equal(await stormHead.getAttribute('aria-expanded'),'true');
     await visibleFocus('#page-classes.active .asc-head[aria-controls="asc-history-cls-sorceress-Stormweaver"]');
     assert.match(await stormPanel.innerText(),/Shaper of Storms now lets all hit damage help both Chill strength and Shock chance in one passive\. Reallocate points if you had either old Shaper\./);
     assert.match(await stormPanel.innerText(),/\[1\.0\.0\].*Elemental Storm deals 20% more damage/s);
     assert.equal(await stormPanel.getByRole('link',{name:'Current 1.0.1 tree',exact:true}).getAttribute('href'),'#passive-ascendancy-101=stormweaver');
     assert.equal(await stormPanel.getByRole('link',{name:'Open the original reveal and 0.5.5 node stats',exact:true}).getAttribute('href'),'#asc-historical-stormweaver');
     const arrival=await p.evaluate(()=>[history.length,history.state?.rolloutArrival?.to]);
     assert.deepEqual(arrival,[depth+1,stormHash]);
     await p.goBack();await storm.waitFor();await settle(p);
     assert.equal(new URL(p.url()).hash,'#page=search-roadmap');await exactRows();
     await visibleFocus('#page-search-roadmap.active #global-stormweaver-overview');
     const after=await position(storm);
     assert.ok(isVisible(after)&&after.focus&&Math.abs(after.y-before.y)<=2,JSON.stringify({width,motion,mode,before,after}));
     assert.equal(await p.evaluate(()=>history.length),depth+1);
     await p.goBack();await home.waitFor();assert.equal(await home.inputValue(),'Stormweaver');
     await visibleFocus('#page-overview.active #home-build-query');
     assert.equal(new URL(p.url()).hash,'');
    }
    // Explicit old/current version, point-specific, partial and filtered inputs
    // continue to show their original results without the unversioned shortcut.
    await home.fill('Stormweaver');await home.press('Enter');await storm.waitFor();
    const category=search.locator('#cat-global');
    await category.selectOption('Classes & Ascendancies');await p.waitForFunction(()=>!document.getElementById('global-stormweaver-overview'));
    assert.ok(await search.locator('[href="#passive-node-101=39640"]').isVisible());
    await category.selectOption('ALL');await storm.waitFor();
    const source=search.locator('#source-global');await source.selectOption('NUMERIC');
    await p.waitForFunction(()=>!document.getElementById('global-stormweaver-overview'));
    await source.selectOption('ALL');await storm.waitFor();
    await q.fill('Stormweaver 1.0.0');await search.locator('[href="#passive-node=18849"]').waitFor();
    assert.equal(await p.locator('#count-global').innerText(),'Showing 1–21 of 21 matches');assert.equal(await storm.count(),0);
    await q.fill('Stormweaver 1.0.1');await search.locator('[href="#passive-node-101=39640"]').waitFor();assert.equal(await storm.count(),0);
    await q.fill('Stormweaver Shaper of Storms');
    const shaper=search.locator('[href="#passive-node-101=39640"]');await shaper.waitFor();assert.equal(await storm.count(),0);
    await shaper.press('Enter');const shaperHeading=viewer.locator('[data-export-detail]').getByRole('heading',{name:'Shaper of Storms',exact:true});await shaperHeading.waitFor();
    assert.match(await viewer.locator('[data-export-detail]').innerText(),/All Damage from Hits Contributes to Chill Magnitude/);
    assert.match(await viewer.locator('[data-export-detail]').innerText(),/All Damage from Hits Contributes to Shock Chance/);
    await p.goBack();await shaper.waitFor();await settle(p);assert.equal(await q.inputValue(),'Stormweaver Shaper of Storms');
    assert.ok((await position(shaper)).focus);assert.equal(await storm.count(),0);
    await q.fill('Stormweav');assert.equal(await storm.count(),0);
    await q.fill('Chronomancer');await search.locator('.asc-point').first().waitFor();assert.equal(await storm.count(),0);
    }
    if(!phone){
     // Normal-motion desktop, exact plain-language help and deliberate scope
     // negatives. No change to the existing patch, class or tree search rows.
     await p.goto(base);
     const home=p.locator('#page-overview.active #home-build-query'),question='How to get Ascendancy points';
     await home.waitFor();await home.fill(question);await home.press('Enter');
     const tip=search.locator('#global-first-ascendancy-tip');
     await tip.waitFor();assert.equal(await q.inputValue(),question);
     assert.equal(await p.locator('#count-global').innerText(),'0 matches');
     assert.equal(await search.locator('#container-global .entry-row').count(),0);
     await tip.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await settle(p);
     const beforeTip=await position(tip),depth=await p.evaluate(()=>history.length);
     assert.ok(isVisible(beforeTip)&&beforeTip.bottom-beforeTip.top>=44,JSON.stringify(beforeTip));
     await tip.click();
     const first=p.locator('#page-tips.active #tip-first-ascendancy'),heading=first.locator('h3');
     const exactTip=async()=>{
      await heading.waitFor();await settle(p);
      assert.equal(new URL(p.url()).hash,'#first-ascendancy-tip');
      assert.equal(await heading.innerText(),'Unlock your first Ascendancy');
      const geometry=await position(heading);assert.ok(geometry.focus&&isVisible(geometry),JSON.stringify(geometry));
      assert.deepEqual(await first.locator('a').evaluateAll(es=>es.map(a=>a.href)),[
       'https://poe2db.tw/us/Ascent_to_Power','https://allthings.how/path-of-exile-2-trial-of-the-sekhemas/','https://mobalytics.gg/poe-2/guides/how-to-ascend'
      ]);
     };
     const returnToTipSearch=async()=>{
      await tip.waitFor();await settle(p,75);
      assert.equal(new URL(p.url()).hash,'#page=search-roadmap');assert.equal(await q.inputValue(),question);
      assert.equal(await p.locator('#count-global').innerText(),'0 matches');
      assert.equal(await search.locator('#cat-global').inputValue(),'ALL');assert.equal(await search.locator('#source-global').inputValue(),'ALL');
      const after=await position(tip);assert.ok(after.focus&&isVisible(after)&&Math.abs(after.y-beforeTip.y)<=2,JSON.stringify({beforeTip,after}));
      assert.equal(await p.evaluate(()=>history.length),depth+1);
     };
     await exactTip();assert.equal(await p.evaluate(()=>history.length),depth+1);
     await p.goBack();await returnToTipSearch();
     await p.goForward();await exactTip();await p.goBack();await returnToTipSearch();
     for(const value of ['HOW TO GET ASCENDANCY POINTS?',"How to get Ascendancy point's?",'How to get Ascendancy point’s?','Unlock your first Ascendancy']){
      await q.fill(value);await tip.waitFor();assert.equal(await q.inputValue(),value);
     }
     for(const value of ['Ascendancy points','How to get all Ascendancy points','Trial of the Sekhemas','How to get Ascendancy points 0.5.0','How to get Ascendancy points 1.0.1','How to get Ascendancy’s points?','Stormweaver','Arc']){
      await q.fill(value);assert.equal(await tip.count(),0,value+' is not a first-Ascendancy question');
     }
     await q.fill(question);await tip.waitFor();
     const category=search.locator('#cat-global'),scope=search.locator('#source-global');
     await category.selectOption('Classes & Ascendancies');assert.equal(await tip.count(),0);
     await category.selectOption('ALL');await tip.waitFor();
     for(const value of ['CHECKED','NUMERIC','ALL_NUMBERS']){
      await scope.selectOption(value);assert.equal(await tip.count(),0);
     }
     await scope.selectOption('ALL');await tip.waitFor();
     await search.locator('[data-vgroup="global"] button[data-v="BUFF"]').press('Enter');assert.equal(await tip.count(),0);
     await search.locator('[data-vgroup="global"] button[data-v="ALL"]').press('Enter');await tip.waitFor();
     await search.locator('[data-item-scope] button[value="items"]').press('Enter');
     await p.waitForFunction(()=>document.querySelector('#page-search-roadmap.active [data-item-scope] button[value="items"]')?.getAttribute('aria-pressed')==='true');
     assert.equal(await tip.isVisible(),false);
     await search.locator('[data-item-scope] button[value="patch"]').press('Enter');await tip.waitFor();
     await search.locator('[data-item-scope] button[value="filters"]').press('Enter');
     await p.waitForFunction(()=>document.querySelector('#page-search-roadmap.active [data-item-scope] button[value="filters"]')?.getAttribute('aria-pressed')==='true');
     assert.equal(await tip.isVisible(),false);
     await search.locator('[data-item-scope] button[value="patch"]').press('Enter');await tip.waitFor();
     await p.goto(base+'#patch=0.5.0');const archive=p.locator('#page-archive.active');await archive.waitFor();
     await archive.locator('#search-archive').fill(question);assert.equal(await archive.locator('#global-first-ascendancy-tip').count(),0);
     await p.goto(base+'#patch=1.0.0');const current=p.locator('#page-p100.active');await current.waitFor();
     await current.locator('#search-p100').fill(question);assert.equal(await current.locator('#global-first-ascendancy-tip').count(),0);
     // A direct cold bookmark is the same authored card without a fake search origin.
     await p.goto('about:blank');await p.goto(base+'#first-ascendancy-tip',{waitUntil:'domcontentloaded'});
     await exactTip();assert.ok(await p.evaluate(()=>history.state?.rolloutArrival==null&&history.state?.rolloutOrigin==null));
     // The other exact practical questions are help, not ledger records.
     const intents=[
      {question:'I keep dying',aliases:['I KEEP DYING?','“I keep dying”'],negatives:['death','Death Recap','I keep dyin','I keep dying to Poison','I keep dying 0.5.0','I keep dying 1.0','I keep dying 1.0.1'],id:'global-death-recap-tip',hash:'#death-recap-tip',heading:'#tips-death-recap',title:'Same boss keeps killing you?',summary:'Combat, controls and travel shortcuts',text:/Look at the damage types you took/,urls:['https://pathofexile2.com/community/post/2941#:~:text=Fixed%20a%20bug%20where%20some%20skills%20in%20the%20Lumerius','https://www.pathofexile.com/forum/view-thread/4021629']},
      {question:'English item names',aliases:['ENGLISH ITEM NAMES?',"English item name's?",'English item name’s?'],negatives:['English','English item name','English skill names','English item names 0.5.0','English item names 1.0','English item names 1.0.1'],id:'global-english-item-names-tip',hash:'#english-item-names-tip',heading:'#tips-english-item-names',title:'Keep your language, use English item names',summary:'New player? First session',text:/On PC with mouse and keyboard, go to Options → UI → Items\. Tick the English item-name option and save; its label may be translated\. This works in 1\.0 without switching the rest of the game to English\. In Global Search, choose Item catalogue and type the English name you see in-game\./,urls:['https://www.youtube.com/watch?v=QMb8xzK6GP0','https://pixeltwelve.com/guides/path-of-exile-2-english-item-names']},
      {question:'How to reset an instance',aliases:['HOW TO RESET AN INSTANCE?','How to reset instance','Reset instance','Instance Manager'],negatives:['instance','reset','fresh campaign area','reset instance manager','how to reset an instanc','reset instance 0.5.0','reset instance 1.0','reset instance 1.0.1'],id:'global-reset-instance-tip',hash:'#fresh-instance-tip',heading:'#tip-fresh-campaign-instance > h3',title:'Need a fresh campaign area?',summary:'New player? First session',text:/On mouse and keyboard, Ctrl-click the area on the waypoint map or Ctrl-click its entrance\. In Instance Manager, choose NEW for a fresh area with new layout and monsters\. ENTER returns to an existing copy if it’s still available\./,urls:['https://allthings.how/path-of-exile-2-how-to-reset-instance/']},
      {question:'Goblin Drummer',aliases:['GOBLIN DRUMMER?','Wardrum Kin','Jade Spearwoman'],negatives:['troops','Wardrum','Goblin Drummers','Wardrum Kinn','Jade Spearwoman 1.0','Goblin Drummer 1.0.1','Wardrum Kin 0.5.0'],id:'global-conquerors-troop-tip',hash:'#conquerors-troop-tip',heading:'#tip-conquerors-troops > h3',title:'Which troops should I bring?',summary:'Atlas maps and league bosses',text:/Wardrum Kin \(Goblin Drummer in the patch notes\) helps aligned allies deal more damage\. In Act 4, finish The Blind Beast on the Isle of Kin to unlock Drums of Valour recruitment\. Look for Wardrum Kin\.[\s\S]*Jade Spearwoman: She throws spears from a distance but still counts as melee\./,urls:['https://pathofexile2.com/community/post/24252','https://pathofexile2.th.gl/db/troops/troop_factionless_goblindrummerconqueors','https://pathofexile2.th.gl/db/troops/recruitment_g4_conquerors_quest_recruit2','https://pathofexile2.th.gl/db/troops/troop_karui_karuijadespearspiritfemale']},
      {question:'stash affinity',aliases:['STASH AFFINITY?','stash affinities','stash tab affinity','stash tab affinities'],negatives:['stash','affinity','stash affinit','guild stash affinity','waystone stash affinity','stash affinity 0.5.0','stash tab affinity 1.0','stash affinity 1.0.1'],id:'global-stash-affinity-tip',hash:'#stash-affinity-tip',heading:'#tips-stash-affinity',title:'Fight on controller, sort loot with the mouse',summary:'Combat, controls and travel shortcuts',text:/Stash affinity: With your personal stash open on PC, right-click the tab you want to use, tick an item type offered under Affinity and confirm\. Ctrl\+left-click matching items from inventory to send them there\. Not sorting\? Open the stash’s gear menu and check Enable Tab Affinities\./,urls:['https://www.youtube.com/watch?v=DIvu2oVc7jY','https://exiletown.com/stash-tabs#how-to-set-up-affinities--folders-for-stash-tabs','https://mobalytics.gg/poe-2/guides/stash-tabs']}
     ];
     const exerciseIntent=async(p,intent,fresh=false)=>{
      const home=p.locator('#page-overview.active #home-build-query');
      const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global');
      const category=search.locator('#cat-global'),scope=search.locator('#source-global');
      const archive=p.locator('#page-archive.active'),current=p.locator('#page-p100.active');
      await p.goto(base);await home.waitFor();
      const homeDepth=fresh?await p.evaluate(()=>history.length):null;
      if(fresh){assert.equal(p.url(),base);assert.ok(homeDepth===1||homeDepth===2,'fresh Home history must only contain its own initial navigation');}
      await home.fill(intent.question);await home.press('Enter');
      const action=search.locator('#'+intent.id),target=p.locator('#page-tips.active '+intent.heading);
      const assertMiss=async(value=intent.question)=>{
       await action.waitFor();assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
       assert.equal(await q.inputValue(),value);assert.equal(await p.locator('#count-global').innerText(),'0 matches');
       assert.equal(await search.locator('#container-global .entry-row').count(),0);
       assert.equal(await search.locator('#container-global [data-global-search-tip]').count(),1);
       assert.equal(await category.inputValue(),'ALL');assert.equal(await scope.inputValue(),'ALL');
       assert.equal(await search.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
       assert.equal(await search.locator('[data-vgroup="global"] button[data-v="ALL"]').getAttribute('aria-pressed'),'true');
       assert.equal(await action.getAttribute('href'),intent.hash);
       assert.match(await search.locator('.search-miss').innerText(),/No matching patch changes\./);
      };
      await assertMiss();
      await action.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await settle(p);
      const before=await position(action),depth=await p.evaluate(()=>history.length);
      if(fresh)assert.equal(depth,homeDepth+1,'fresh Home search adds one entry before opening the exact help');
      assert.ok(isVisible(before)&&before.bottom-before.top>=44,JSON.stringify(before));
      await action.click();
      const assertAnswer=async(cold=false)=>{
       await target.waitFor();await settle(p);
       assert.equal(new URL(p.url()).hash,intent.hash);assert.equal(await target.innerText(),intent.title);
       const geometry=await position(target);assert.ok(geometry.focus&&isVisible(geometry),JSON.stringify(geometry));
       const disclosure=await target.evaluate(el=>{
        const box=el.closest('details');return {open:box.open,summary:box.querySelector(':scope > summary span').textContent,
         openCount:[...box.parentElement.querySelectorAll(':scope > details')].filter(x=>x.open).length};
       });
       assert.equal(disclosure.open,true);assert.equal(disclosure.summary,intent.summary);
       if(cold)assert.equal(disclosure.openCount,1);
       const article=target.locator('..');assert.match(await article.innerText(),intent.text);
       assert.deepEqual(await article.locator('a').evaluateAll(es=>es.map(a=>a.href)),intent.urls);
      };
      const assertReturn=async()=>{
       await assertMiss();await settle(p,75);const after=await position(action);
       assert.ok(after.focus&&isVisible(after)&&Math.abs(after.y-before.y)<=2,JSON.stringify({before,after}));
       assert.equal(await p.evaluate(()=>history.length),depth+1);
      };
      await assertAnswer();assert.equal(await p.evaluate(()=>history.length),depth+1);
      await p.goBack();await assertReturn();await p.goForward();await assertAnswer();await p.goBack();await assertReturn();
      await p.goBack();await home.waitFor();assert.equal(await home.inputValue(),intent.question);
      assert.ok(await home.evaluate(el=>el===document.activeElement));
      await home.press('Enter');await assertMiss();
      for(const value of intent.aliases){await q.fill(value);await assertMiss(value);}
      for(const value of intent.negatives){
       await q.fill(value);assert.equal(await search.locator('#container-global [data-global-search-tip]').count(),0,value+' is not an exact current intent');
       if(value==='troops'){
        const rows=await search.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid));
        assert.deepEqual(rows,['p101-hf3-castle-attacks','p101-hf10-enemy-veteran-elite-bonuses','p100-lg-1']);
       }
       if(value==='stash'){
        const rows=await search.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid));
        assert.deepEqual(rows,['p101-hf8-augment-stash-search','p050-qol-1']);
       }
       if(value==='Death Recap'){
        const real=search.locator('#container-global .entry-row[data-eid="p100-qol-death-recap"]');await real.waitFor();assert.equal(await real.count(),1);
       }
      }
      await q.fill(intent.question);await assertMiss();
      await category.selectOption('Skills');assert.equal(await action.count(),0);
      await category.selectOption('ALL');await assertMiss();
      for(const value of ['CHECKED','NUMERIC','ALL_NUMBERS']){await scope.selectOption(value);assert.equal(await action.count(),0);}
      await scope.selectOption('ALL');await assertMiss();
      await search.locator('[data-vgroup="global"] button[data-v="BUFF"]').press('Enter');assert.equal(await action.count(),0);
      await search.locator('[data-vgroup="global"] button[data-v="ALL"]').press('Enter');await assertMiss();
      for(const value of ['items','filters']){
       await search.locator('[data-item-scope] button[value="'+value+'"]').press('Enter');
       await p.waitForFunction(v=>document.querySelector('#page-search-roadmap.active [data-item-scope] button[value="'+v+'"]')?.getAttribute('aria-pressed')==='true',value);
       assert.equal(await action.isVisible(),false);
       await search.locator('[data-item-scope] button[value="patch"]').press('Enter');await assertMiss();
      }
      await p.goto(base+'#patch=0.5.0');await archive.waitFor();await archive.locator('#search-archive').fill(intent.question);
      assert.equal(await archive.locator('[data-global-search-tip]').count(),0);
      await p.goto(base+'#patch=1.0.0');await current.waitFor();await current.locator('#search-p100').fill(intent.question);
      assert.equal(await current.locator('[data-global-search-tip]').count(),0);
      await p.goto(base+'#watchlist');await current.locator('#build-watchlist[open]').waitFor();
      assert.equal(await current.locator('#ver-p100').inputValue(),'1.0.0');
      await current.locator('#search-p100').fill(intent.question);assert.equal(await current.locator('[data-global-search-tip]').count(),0);
      await p.goto('about:blank');await p.goto(base+intent.hash,{waitUntil:'domcontentloaded'});
      await assertAnswer(true);assert.ok(await p.evaluate(()=>history.state?.rolloutArrival==null&&history.state?.rolloutOrigin==null));
     };
     assert.equal(intents.length,5);assert.equal(intents[3].id,'global-conquerors-troop-tip');assert.equal(intents[4].id,'global-stash-affinity-tip');
     for(const intent of intents.slice(0,3))await exerciseIntent(p,intent);
     // Each independent player task must start in its own history context.
     // Do not waive a single-entry assertion at any history size.
     for(const intent of intents.slice(3)){
      const isolated=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:motion});
      isolated.setDefaultTimeout(11000);
      isolated.on('pageerror',e=>errors.push(e.message));
      try{
       assert.notEqual(isolated.context(),p.context());
       assert.equal(isolated.url(),'about:blank');
       assert.equal(await isolated.evaluate(()=>history.length),1);
       await isolated.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
       await exerciseIntent(isolated,intent,true);
      }catch(error){
       console.error('SEARCH_FRESH_PRACTICAL_INTENT '+JSON.stringify({engine,width,height,motion,id:intent.id}));
       throw error;
      }finally{await isolated.close();}
     }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',engine,width,motion,'2 official preview links, visible mobile stats, exact visible Back, unaltered motion outside the preview');
   }catch(error){
    // Capture only on failure; an unavailable/closed page cannot erase the original error.
    let timer;try{
     const trace=await Promise.race([takeTreeTrace(p),new Promise(resolve=>{timer=setTimeout(()=>resolve(['trace unavailable after 500ms']),500);})]);
     if(trace.length)console.error('SEARCH_CURRENT_TREE_BACK_TRACE '+JSON.stringify({engine,width,height,motion,trace}));
    }catch(diagnostic){console.error('SEARCH_CURRENT_TREE_BACK_TRACE unavailable: '+diagnostic.message);}
    finally{clearTimeout(timer);}
    throw error;
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
