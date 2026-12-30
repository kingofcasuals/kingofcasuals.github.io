const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),eng=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[eng].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{for(const width of [320,390,760,761,1280]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'#items');const version=p.getByRole('combobox',{name:'Version'});await version.waitFor();
 const scope=p.getByRole('group',{name:'Search scope'}), search=p.getByRole('combobox',{name:'Search item catalogue'});
 const extras=p.locator('#page-search-roadmap.active > #search-extras');
 const roadmap=extras.locator('#untouched-grid'),community=extras.locator('#follow-emp1241'),extrasSummary=extras.locator(':scope > summary');
 const credits=p.locator('#page-search-roadmap.active > details.roll-box').filter({hasText:'Image Credits & Primary Patch Note Sources'});
 const closedExtras=async()=>{
  assert.equal(await extras.count(),1);
  assert.equal(await extras.evaluate(el=>el.open),false);
  assert.equal(await extrasSummary.innerText(),'Roadmap & community');
  assert.ok(await extrasSummary.isVisible());
  assert.equal(await roadmap.isVisible(),false);assert.equal(await community.isVisible(),false);
  const otherGames=community.locator('#community-other-games');
  assert.equal(await otherGames.count(),1);assert.equal(await otherGames.isVisible(),false);
  assert.equal(await credits.count(),1);assert.equal(await credits.evaluate(el=>el.open),false);
 };
 await closedExtras();
 const catalogueScope=scope.getByRole('button',{name:'Item catalogue',exact:true});
 const filterScope=scope.getByRole('button',{name:'1.0 loot-filter changes',exact:true});
 const filterMiss='No matches in GGG’s loot-filter changes. To look up an item and its stats, choose Item catalogue.';

 const metrics=await p.locator('[data-item-scope] button,#search-global,[data-item-results] select').evaluateAll(ns=>ns.map(n=>[n.getBoundingClientRect().height,getComputedStyle(n).fontSize]));
 assert.equal(metrics.length,5);
 if(await p.evaluate(()=>matchMedia("(max-width:760px)").matches)){assert.ok(metrics.every(([h])=>h>=44));assert.deepEqual(metrics.slice(3).map(x=>x[1]),['16px','16px']);}
 else if(process.env.GUIDE_BASELINE){
  const before=await b.newPage({viewport:{width,height:850}});await before.goto(process.env.GUIDE_BASELINE+'#items');
  await before.getByRole('combobox',{name:'Version'}).waitFor();
  const original=await before.locator('[data-item-scope] button,#search-global,[data-item-results] select').evaluateAll(ns=>ns.map(n=>[n.getBoundingClientRect().height,getComputedStyle(n).fontSize]));
  assert.ok(metrics.every(([h,font],i)=>font===original[i][1]&&Math.abs(h-original[i][0])<.05),'desktop sizing must match the release (allowing subpixel browser rounding)');await before.close();
 }
 await scope.getByRole('button',{name:'1.0 loot-filter changes'}).press('Enter');
 const filterSearch=p.getByRole('combobox',{name:'Search item filter records'});await filterSearch.waitFor();
 await closedExtras();
 await p.keyboard.press('Tab');assert.ok(await filterSearch.evaluate(n=>n===document.activeElement));assert.equal(await filterSearch.evaluate(n=>getComputedStyle(n).outlineStyle),'solid');
 if(width<=390){
  const filterStatus=p.getByRole('region',{name:'Official 1.0 item filter records'}).getByRole('status');
  const len=await p.evaluate(()=>history.length);
  await filterSearch.fill('Ingenuity');
  const noMatch=filterStatus.filter({hasText:filterMiss});
  await noMatch.waitFor();
  assert.equal(await filterScope.getAttribute('aria-pressed'),'true');
  assert.ok(await filterSearch.evaluate(n=>n===document.activeElement));
  assert.equal(await p.evaluate(()=>history.length),len);
  await p.keyboard.press('Shift+Tab');
  assert.ok(await filterScope.evaluate(n=>n===document.activeElement));
  await p.keyboard.press('Shift+Tab');
  assert.ok(await catalogueScope.evaluate(n=>n===document.activeElement));
  await p.keyboard.press('Enter');
  await p.waitForURL(/#items$/);
  await search.waitFor();
  assert.equal(await search.inputValue(),'Ingenuity');
  await p.getByRole('region',{name:'Item catalogue',exact:true}).getByRole('button',{name:'Details for Ingenuity',exact:true}).waitFor();
  await p.goBack();
  await p.waitForURL(/#filter-records$/);
  await noMatch.waitFor();
  assert.equal(await filterSearch.inputValue(),'Ingenuity');
  assert.equal(await filterScope.getAttribute('aria-pressed'),'true');
  await p.goForward();
  await search.waitFor();
  assert.equal(await search.inputValue(),'Ingenuity');
  await search.fill('');
 }else{
  await catalogueScope.press('Enter');await search.waitFor();
 }
 if(width<=390){
  const feedback=p.locator('[data-item-status]');
  for(const [query,text] of [['zzzzzzz','No match'],['Kaom','Showing']]){
   await search.fill(query);
   await feedback.filter({hasText:text}).waitFor();
   const gap=await feedback.evaluate(n=>n.getBoundingClientRect().top-document.getElementById('search-global').getBoundingClientRect().bottom);
   assert.ok(gap>=0&&gap<=44,`Catalogue feedback is ${gap}px from the query at ${width}px`);
  }
  await search.fill('');
 }
 await version.selectOption('all');await p.getByRole('button',{name:'Hide items',exact:true}).waitFor();
 const panel=p.getByRole('region',{name:'Item catalogue',exact:true}),status=panel.getByRole('status');
 const next=panel.getByRole('button',{name:'Next results'});await next.press('Enter');
 await p.waitForURL(/#items=2$/);
 await p.waitForFunction(()=>document.activeElement?.closest('[aria-label*="Page 2 of"]')!==null && document.activeElement?.closest('[aria-label*="Page 2 of"]')!==undefined);
 assert.match(await status.innerText(),/Showing 26–50/);
 const previous=panel.getByRole('button',{name:'Previous results'});await previous.press('Enter');
 await p.waitForURL(/#items$/);await p.waitForFunction(()=>document.querySelector('[data-item-status]')?.textContent.includes('Showing 1–25'));
 // Use a trusted keyboard activation and real browser history, not the Close button.
 await version.selectOption('historic');await search.fill('Forbidden Gaze');
 const row=panel.getByRole('button',{name:'Details for Forbidden Gaze',exact:true});
 await row.waitFor();
 // Simulate an existing earlier-release entry that saved a nonempty query with Hide selected.
 // Use the actual current-entry draft writer and verify its value; native Details/Back reads it.
 await p.evaluate(()=>rememberLookupSearchInput({...lookupSearchState(),itemCatalogueOpen:false}));
 assert.equal(await p.evaluate(()=>lookupSearchState().itemCatalogueOpen),false);
 await row.press('Enter');await p.getByRole('region',{name:'Forbidden Gaze item details',exact:true}).waitFor();
 await p.waitForURL(/#item=/);
 await p.goBack();await p.waitForURL(/#items$/);
 const returned=await row.elementHandle();
 await p.waitForFunction(el=>document.activeElement===el && el.matches(':focus-visible'),returned);
 assert.equal(await row.getAttribute('aria-expanded'),'false');
 assert.equal(await search.inputValue(),'Forbidden Gaze');
 assert.equal(await version.inputValue(),'historic');
 assert.equal(await p.evaluate(()=>lookupSearchState().itemCatalogueOpen),false,'native Back reused the saved older Hide state');
 assert.ok(await p.locator('#item-catalogue-list').isVisible());
 assert.deepEqual(await p.locator('button[aria-controls="item-catalogue-list"]').evaluate(el=>[el.hidden,el.inert,el.getAttribute('aria-expanded'),getComputedStyle(el).display]),[true,false,'true','none']);
 assert.equal(await status.innerText(),'Showing 1–1 of 1 matching item.');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow after browser Back');
 const scrollTop=p.getByRole('button',{name:/Back to Top/i});await scrollTop.click();await p.waitForFunction(()=>scrollY<=1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Non-search material is optional. Native keyboard toggle changes no query, scope, rows, or history.
 await closedExtras();
 const lookupSnapshot=()=>p.evaluate(()=>({
  hash:location.hash,depth:history.length,q:document.getElementById('search-global').value,
  version:document.querySelector('[data-item-results] select').value,status:document.querySelector('[data-item-status]').textContent,
  rows:[...document.querySelectorAll('[data-item-list] button[data-item-id]')].map(b=>[b.dataset.itemId,b.getAttribute('aria-expanded')])
 }));
 const beforeExtras=await lookupSnapshot();
 await extrasSummary.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
 assert.ok(await extrasSummary.evaluate(el=>{
  const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  return r.height>=44&&r.width>=44&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
 }),'optional summary has a real hit target');
 await extrasSummary.press('Enter');assert.equal(await extras.evaluate(el=>el.open),true);
 assert.ok(await roadmap.isVisible());assert.ok(await community.isVisible());
 assert.deepEqual(await roadmap.locator('h4').allTextContents(),['Marauder Class & Axe Weapon Suite','Templar Class & Flail Weapon Suite','3rd Ascendancies for Ranger, Druid, Duelist & Shadow','Abyssal Lich']);
 assert.deepEqual(await community.locator('.follow-card').evaluateAll(as=>as.map(a=>[a.getAttribute('href'),a.target,a.rel])),[
  ['https://www.twitch.tv/emp1241','_blank','noopener'],['https://www.youtube.com/@EMP1241onTTV','_blank','noopener'],
  ['https://x.com/EMPTTV','_blank','noopener'],['https://discord.com/invite/ve6M6gVjzy','_blank','noopener']
 ]);
 const official=community.locator('#community-official-support');
 const support=official.getByRole('link',{name:'GGG’s official support ↗',exact:true});
 assert.equal(await official.count(),1);
 assert.equal(await official.innerText(),'Can’t sign in or missing a purchase? Open a ticket with GGG’s official support ↗.');
 assert.deepEqual(await support.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),['https://pathofexile2.com/en/support','_blank','noopener noreferrer']);
 assert.ok(await support.isVisible());
 const otherGames=community.locator('#community-other-games');
 assert.equal(await otherGames.count(),1);assert.ok(await otherGames.isVisible());
 assert.equal(await otherGames.locator('strong').innerText(),'Other games:');
 assert.equal(await otherGames.locator('small').innerText(),'Different game, same casual-first approach.');
 assert.deepEqual(await otherGames.locator('a').evaluateAll(as=>as.map(a=>[a.textContent.trim(),a.getAttribute('href'),a.target,a.rel,a.tabIndex])),[
  ['Icy Veins — my older Last Epoch work ↗','https://www.icy-veins.com/last-epoch/emp1241-last-epoch-guide-hub','_blank','noopener noreferrer',0],
  ['Icy Veins — other gaming news ↗','https://www.icy-veins.com/','_blank','noopener noreferrer',0]
 ]);
 assert.deepEqual(await community.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),[
  'https://pathofexile2.com/en/support','https://www.twitch.tv/emp1241','https://www.youtube.com/@EMP1241onTTV','https://x.com/EMPTTV','https://discord.com/invite/ve6M6gVjzy',
  'https://www.icy-veins.com/last-epoch/emp1241-last-epoch-guide-hub','https://www.icy-veins.com/'
 ]);
 assert.ok(await extrasSummary.evaluate(e=>e===document.activeElement));
 await p.keyboard.press('Tab');
 assert.ok(await support.evaluate(e=>e===document.activeElement),'official support comes before community social links');
 await p.keyboard.press('Tab');
 assert.ok(await community.locator('.follow-card.fc-twitch').evaluate(e=>e===document.activeElement),'community gameplay link remains next');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'optional content fits when opened');
 assert.equal(await credits.evaluate(el=>el.open),false);
 assert.deepEqual(await lookupSnapshot(),beforeExtras);
 await extrasSummary.press('Space');await closedExtras();
 assert.deepEqual(await lookupSnapshot(),beforeExtras);
 await scope.getByRole('button',{name:'Patch changes',exact:true}).press('Enter');
 await p.waitForURL('**/#page=search-roadmap');
 await p.getByRole('combobox',{name:'Search patch changes'}).fill('Restricted Room');
 await p.locator('#container-global [data-eid="p101-hf5-secrets-of-the-ancients-restricted-room"]').waitFor();
 assert.equal(await p.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
 if(width===390||width===1280){
  const temple=p.locator('#container-global [data-eid="p101-hf5-secrets-of-the-ancients-restricted-room"]');
  const text=temple.locator('.entry-main .e-delta'),toggle=temple.locator('.toggle-label');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  // Deliberately put the actual selectable text below the sticky header; the
  // following pointer input, not a script-created selection, is the witness.
  await text.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  const drag=await text.evaluate(el=>{
   const node=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.includes('Restricted Room'));
   if(!node)return null;
   const box=i=>{const r=document.createRange();r.setStart(node,i);r.setEnd(node,i+1);return r.getBoundingClientRect();};
   const s=box(0),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   const candidates=Array.from({length:Math.min(node.length-1,24)},(_,i)=>box(i+1)).filter(r=>r.width>0&&Math.abs(r.top-s.top)<1&&r.right-s.left>35);
   const e=candidates.at(-1);
   if(!e||!s.width||!s.height)return null;
   const start={x:s.left+s.width/2,y:s.top+s.height/2},end={x:e.left+e.width/2,y:e.top+e.height/2};
   const hit=[start,end].every(v=>v.x>=0&&v.x<innerWidth&&v.y>=edge&&v.y<innerHeight&&el.contains(document.elementFromPoint(v.x,v.y)));
   if(hit){
    // Passive evidence only for the existing native drag. Keep the same
    // glyph endpoints and action sequence; do not construct a Selection.
    const stop=new AbortController(),events=[];
    const owner=el.closest('[data-eid]'),main=el.closest('.entry-main');
    const desc=n=>n&&({tag:n.nodeName,id:n.id||null,row:n.closest?.('[data-eid]')?.dataset?.eid||null,
     inText:n===el||!!(n.nodeType&&el.contains(n)),originalNode:n===node});
    const rect=r=>[r.left,r.top,r.right,r.bottom,r.width,r.height];
    const selection=()=>{
     const s=document.getSelection();
     if(!s)return null;
     return {collapsed:s.isCollapsed,length:s.toString().length,rangeCount:s.rangeCount,
      anchor:desc(s.anchorNode),anchorOffset:s.anchorOffset,focus:desc(s.focusNode),focusOffset:s.focusOffset,
      ranges:Array.from({length:Math.min(s.rangeCount,4)},(_,i)=>{
       const r=s.getRangeAt(i);
       return {start:desc(r.startContainer),startOffset:r.startOffset,end:desc(r.endContainer),endOffset:r.endOffset,
        intersectsText:el.isConnected&&r.intersectsNode(el)};
      })};
    };
    const state=()=>({hash:location.hash,history:history.length,y:scrollY,active:desc(document.activeElement),
     originalConnected:el.isConnected,nodeConnected:node.isConnected,nodeStillChild:node.parentNode===el,
     sameText:document.querySelector('#container-global [data-eid="p101-hf5-secrets-of-the-ancients-restricted-room"] .entry-main .e-delta')===el,
     open:owner.classList.contains('open'),expanded:owner.querySelector('.toggle-label')?.getAttribute('aria-expanded'),
     selection:selection()});
    const geometry=()=>({
     text:rect(el.getBoundingClientRect()),first:node.isConnected&&node.length>0?rect(box(0)):null,
     hit:[start,end].map(v=>desc(document.elementFromPoint(v.x,v.y))),
     edge:Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom)),
     viewport:[innerWidth,innerHeight,window.visualViewport?.offsetTop,window.visualViewport?.height,window.visualViewport?.scale],
     ancestry:[el,main,owner,...(()=>{const nodes=[];for(let n=owner.parentElement;n&&nodes.length<8;n=n.parentElement)nodes.push(n);return nodes;})()]
      .filter(Boolean).map(n=>({tag:n.nodeName,id:n.id||null,userSelect:getComputedStyle(n).userSelect,
       webkitUserSelect:getComputedStyle(n).webkitUserSelect,cursor:getComputedStyle(n).cursor,touchAction:getComputedStyle(n).touchAction}))
    });
    const initial={state:state(),geometry:geometry()};
    const capture=(phase,e)=>{
     try{
     const xy=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)?[e.clientX,e.clientY]:null;
     const record={phase,type:e.type,t:performance.now(),trusted:e.isTrusted,prevented:e.defaultPrevented,
      target:desc(e.target),xy,button:e.button,buttons:e.buttons,pointerType:e.pointerType,detail:e.detail,
      ...state()};
     if(xy)record.atPoint=desc(document.elementFromPoint(xy[0],xy[1]));
     // Endpoints, geometry, and original identity at the decisive events.
     if(['pointerdown','mousedown','selectstart','pointerup','mouseup','click','dragstart','dragend'].includes(e.type))record.geometry=geometry();
     if(events.length===96)events.splice(32,1);
     events.push(record);
     }catch{
      if(events.length===96)events.splice(32,1);
      events.push({phase,type:e.type,t:performance.now(),unavailable:'Passive event snapshot failed'});
     }
    };
    for(const type of ['pointerdown','mousedown','pointermove','mousemove','selectstart','selectionchange','pointerup','mouseup','click','dragstart','dragend','focusin','focusout','scroll'])
     for(const phase of ['capture','bubble'])
      window.addEventListener(type,e=>capture(phase,e),{capture:phase==='capture',passive:true,signal:stop.signal});
    window.__kocR4N9SelectionDiagnostic={stop:()=>stop.abort(),snapshot:()=>({initial,events:events.slice(),final:{state:state(),geometry:geometry()}})};
   }
   return {start,end,hit};
  });
  assert.ok(drag?.hit,JSON.stringify({width,drag}));
  assert.match(await text.innerText(),/extra Restricted Room placement.*temporarily disabled/);
  const origin=await p.evaluate(()=>({hash:location.hash,history:history.length,y:scrollY}));
  await p.mouse.move(drag.start.x,drag.start.y);await p.mouse.down();
  await p.mouse.move(drag.end.x,drag.end.y,{steps:8});await p.mouse.up();
  const selected=await text.evaluate(el=>{
   const s=document.getSelection(),value=s?.toString().trim()||'';
   const result={value,actual:!!s&&!s.isCollapsed&&s.rangeCount>0&&s.getRangeAt(0).intersectsNode(el)&&el.textContent.includes(value)};
   const trace=window.__kocR4N9SelectionDiagnostic;
   if(trace){
    try{if(!(result.actual&&result.value.length>=5))result.diagnostic=trace.snapshot();}
    catch{if(!(result.actual&&result.value.length>=5))result.diagnostic={unavailable:'Passive drag snapshot failed'};}
    finally{trace.stop();delete window.__kocR4N9SelectionDiagnostic;}
   }else if(!(result.actual&&result.value.length>=5))result.diagnostic={unavailable:'No passive drag trace'};
   return result;
  });
  assert.ok(selected.actual&&selected.value.length>=5,JSON.stringify({width,selected}));
  assert.equal(await toggle.getAttribute('aria-expanded'),'false','selecting summary text does not expand the result');
  assert.equal(await temple.evaluate(el=>el.classList.contains('open')),false);
  const after=await p.evaluate(()=>({hash:location.hash,history:history.length,y:scrollY}));
  assert.deepEqual([after.hash,after.history],[origin.hash,origin.history]);assert.ok(Math.abs(after.y-origin.y)<=2,JSON.stringify({origin,after}));
  await toggle.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await toggle.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'selection and explicit detail controls fit');
 }
 await closedExtras();
 await p.goBack();await p.waitForURL('**/#items');await row.waitFor();
 assert.equal(await search.inputValue(),'Forbidden Gaze');assert.equal(await version.inputValue(),'historic');
 assert.deepEqual((await lookupSnapshot()).rows,beforeExtras.rows);
 await closedExtras();
 const retry=await b.newPage({viewport:{width,height:850}});let attempts=0;
 await retry.route('**/*',r=>!r.request().url().startsWith(base)?r.abort():/item-catalogue\/index\.[a-f0-9]+\.json/.test(r.request().url())&&++attempts===1?r.fulfill({status:503,body:'offline'}):r.continue());
 await retry.goto(base+'#items');
 const retryBtn=retry.getByRole('button',{name:'Retry item catalogue'});await retryBtn.press('Enter');
 await retry.getByRole('combobox',{name:'Version'}).waitFor();
 assert.equal(attempts,2); await retryBtn.waitFor({state:"detached"});
 await retry.close();
 console.log('PASS',eng,width,'touch/desktop sizing, keyboard focus, scope, pagination, Details Back focus, Back to Top and Retry; no overflow');await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
