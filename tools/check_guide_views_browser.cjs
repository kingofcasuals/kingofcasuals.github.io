const engine=process.env.GUIDE_BROWSER ?? 'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error(`Unknown GUIDE_BROWSER: ${engine}`);
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const assert=require('node:assert/strict');
if(!process.argv[2])throw Error('Usage: node tools/check_guide_views_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href, exact='p100-sup-12-feeding-frenzy-ii';
const visibleAmendmentSummary=p=>p.waitForFunction(()=>{
 const summary=document.querySelector('.page-view.active .note-revision-roll[open] > summary');
 if(!summary)return false;
 const r=summary.getBoundingClientRect();
 const chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .find(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky');
 const chromeBottom=chrome?.getBoundingClientRect().bottom??0;
 // Require the final scrolled position, not a pre-scroll frame while the panel is briefly in view.
 return r.top>=chromeBottom && r.top<=chromeBottom+35 && r.bottom<=innerHeight
  &&summary.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
});
// A view swap moves controls below the patch list and can leave the last auto-scroll
// in flight. Wait for its real hit target before sending a trusted pointer click.
async function clickStableButton(page,id){
 const button=page.locator(id.startsWith('#')?id:'#'+id);
 await button.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 let previous=null,stable=0;
 for(let frame=0;frame<90;frame++){
  const sample=await button.evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>{
   const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   if(!el.contains(document.elementFromPoint(x,y))){
    el.scrollIntoView({block:'center',behavior:'instant'});
    resolve(null);
   }else resolve([x,y,scrollY,document.documentElement.scrollHeight].join(','));
  })));
  stable=sample!==null&&sample===previous?stable+1:0;
  if(stable>=3){await button.click();return;}
  previous=sample;
 }
 throw Error('Button never became a stable pointer target: '+id);
}
async function emitSearchHintFailure(page,wide,stage){
 // Diagnostic only after the original assertion has already failed. No new input or layout changes.
 let timer;
 try{
  const host=page.viewportSize();
  const pending=page.evaluate(()=>{
   const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
   const hit=e=>{if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
   const box=e=>{if(!e)return null;const s=getComputedStyle(e);return {connected:e.isConnected,hidden:e.hidden===true,inert:e.inert===true,
    display:s.display,visibility:s.visibility,opacity:s.opacity,contentVisibility:s.contentVisibility||null,rect:rect(e),hit:hit(e),
    client:[e.clientWidth,e.clientHeight],scroll:[e.scrollWidth,e.scrollHeight,e.scrollLeft,e.scrollTop]};};
   const bar=document.querySelector('nav.page-tabs-bar'),tab=bar?.querySelector('[data-page="search-roadmap"]'),hint=tab?.querySelector('kbd.search-shortcut-hint');
   const top=document.querySelector('.top-chrome'),wrap=document.querySelector('.page-wrap'),side=document.querySelector('#sidebar .nav-link[data-page="search-roadmap"]');
   const label=tab&&[...tab.childNodes].find(x=>x.nodeType===Node.TEXT_NODE&&x.textContent.includes('Global Search'));
   const range=label?document.createRange():null;if(range)range.selectNode(label);
   const route=(document.querySelector('.page-view.active')?.id||'').replace(/^page-/,'');
   const validPage=x=>['overview','analytics','classes','p100','tips','archive','search-roadmap','media'].includes(x)?x:null;
   const v=window.visualViewport,focused=document.activeElement;
   const knownFocus=focused===document.body?'body':focused===document.getElementById('guide-content')?'main':focused===tab?'tab':
    focused===side?'sidebar-search':focused===document.getElementById('search-global')?'field':focused===hint?'hint':'other';
   const ancestors=[];for(let e=hint?.parentElement;e&&ancestors.length<8;e=e.parentElement){
    const kind=e===tab?'tab':e===bar?'bar':e===top?'top':e===wrap?'page-wrap':e===document.body?'body':e===document.documentElement?'html':'other';
    ancestors.push({kind,...box(e)});
   }
   return {viewport:{inner:[innerWidth,innerHeight],outer:[outerWidth,outerHeight],client:[document.documentElement.clientWidth,document.documentElement.clientHeight],
    visual:v?[v.width,v.height,v.scale]:null,dpr:devicePixelRatio,scroll:[scrollX,scrollY],documentScroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
    visibility:document.visibilityState},media:{min1081:matchMedia('(min-width:1081px)').matches,min1363:matchMedia('(min-width:1363px)').matches,
    max1536:matchMedia('(max-width:1536px)').matches},route:validPage(route),focus:knownFocus,
    hint:box(hint),hintIsSlash:hint?.textContent==='/',tab:box(tab),bar:box(bar),top:box(top),wrap:box(wrap),label:rect(range),ancestors,
    tabs:[...bar?.querySelectorAll('.page-tab')||[]].slice(0,8).map(e=>({page:validPage(e.dataset.page),...box(e)}))};
  }).catch(()=>null);
  const sample=await Promise.race([pending,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})]);
  console.error('SEARCH_HINT_DIAG '+JSON.stringify({requested:{width:wide,height:936},host,stage,sample}));
 }catch{}finally{clearTimeout(timer);}
}
(async()=>{
let b;
try{
 for(const width of [320,390,1280]){
 b=await browserType.launch({executablePath});
 const ctx=await b.newContext({viewport:{width,height:900}});
 // Keep the strict page-error gate; collect observer/route evidence if WebKit reports an undelivered notification.
 await ctx.addInitScript(()=>{
  const Native=window.ResizeObserver;if(typeof Native!=='function')return;
  const trail=[];
  window.ResizeObserver=new Proxy(Native,{construct(Target,args,NewTarget){
   const [cb,...rest]=args,origin=(new Error().stack||'').slice(0,700);
   const wrapped=function(entries,observer){
    trail.push({t:performance.now(),url:location.href,origin,targets:entries.map(e=>({tag:e.target.tagName,id:e.target.id,cls:String(e.target.className).slice(0,80),w:e.contentRect.width,h:e.contentRect.height})).slice(0,8)});
    if(trail.length>16)trail.shift();return cb.apply(this,arguments);
   };
   return Reflect.construct(Target,[wrapped,...rest],NewTarget);
  }});
  addEventListener('error',e=>{
   if(/ResizeObserver loop/i.test(e.message||''))console.error('RO_DIAG '+JSON.stringify({url:location.href,active:document.querySelector('.page-view.active')?.id,trail}));
  });
 });
 ctx.on('console',message=>{if(message.text().startsWith('RO_DIAG '))console.error('guide views '+width+' '+message.text());});

 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const p=await ctx.newPage();p.setDefaultTimeout(12000);
 const errors=[],requests=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error('guide views pageerror',width,p.url(),e.stack||e.message)});p.on('request',r=>{if(r.url().startsWith(base+'views/'))requests.push(r.url())});
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.locator('#page-overview.active').waitFor();
 assert.equal(requests.length,1);
 assert.ok(requests[0].includes('/views/overview.'));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const originalInfo=await p.locator('#pagerInfo').textContent();
 assert.match(originalInfo,/Page 1 of 8/);
 const navLabels=[["overview","Home"],["analytics","Patch Analysis"],["classes","Classes & Ascendancies"],["p100","1.x Patch History"],["tips","Tips"],["archive","Early Access Archive"],["search-roadmap","Global Search"],["media","Media"]];
 const navState=()=>p.evaluate(()=>{
  const read=(node,top)=>[node.dataset.page,top?[...node.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim():node.firstElementChild.textContent.trim(),node.classList.contains('active'),node.getAttribute('aria-current')];
  return {side:[...document.querySelectorAll('#sidebar .nav-link[data-page]')].map(n=>read(n,false)),
   top:[...document.querySelectorAll('.page-tab[data-page]')].map(n=>read(n,true)),
   topLinks:[...document.querySelectorAll('.page-tabs-bar > .page-tab')].map(n=>[n.tagName,n.getAttribute('href'),n.getAttribute('role'),n.getAttribute('target')]),
   pills:[...document.querySelectorAll('#sidebar .nav-link .nav-pill')].map(e=>[e.parentElement.dataset.page,e.textContent.trim()]),
   pager:document.getElementById('pagerInfo').textContent};
 });
 async function verifyNav(activeIndex){
  const state=await navState(),row=(id,label,index,top)=>[id,top?label:(index+1)+'. '+label,index===activeIndex,index===activeIndex?'page':null];
  assert.deepEqual(state.side,navLabels.map(([id,label],index)=>row(id,label,index,false)));
  assert.deepEqual(state.top,navLabels.map(([id,label],index)=>row(id,label,index,true)));
  assert.deepEqual(state.topLinks,navLabels.map(([id])=>['A','#page='+id,null,null]));
  assert.deepEqual(state.pills,[['overview','START'],['analytics','CHANGES']]);
  assert.equal(state.pager,'Page '+(activeIndex+1)+' of 8 — '+navLabels[activeIndex][1]);
 }
 await verifyNav(0);
 const ids=['analytics','classes','p100','tips','archive','search-roadmap','media'];
 for(let i=0;i<ids.length;i++){
  await clickStableButton(p,'btnNextPage');
  await p.locator('#page-'+ids[i]+'.active').waitFor();
  const view=p.locator('#page-'+ids[i]+'.active');
  if(ids[i]==='p100'){
   assert.match(await view.locator('#reviewed-amendments-summary').textContent(),/amendments? to review/);
   await clickStableButton(p,'reviewed-amendments-mark');
   assert.match(await view.locator('#reviewed-amendments-summary').textContent(),/caught up/);
  }
  if(ids[i]==='p100'||ids[i]==='archive')assert.equal(await view.getByRole('combobox',{name:'Patch category',exact:true}).count(),1);
  if(ids[i]==='archive')assert.equal(await view.getByRole('combobox',{name:'Patch version',exact:true}).count(),1);
  assert.match(await p.locator('#pagerInfo').textContent(),new RegExp('Page '+(i+2)+' of 8'));
  await verifyNav(i+1);
  const viewport=await p.evaluate(()=>({actual:document.documentElement.scrollWidth,expected:innerWidth}));
  assert.ok(viewport.actual<=viewport.expected,`page ${ids[i]} scrolls horizontally at ${width}px: ${viewport.actual} > ${viewport.expected}`);
  if(ids[i]==='classes'){
   const roster=view.locator('#classes-ascendancy-roster');
   await roster.getByRole('heading',{name:'All 26 announced Ascendancies',exact:true}).waitFor();
   assert.equal(await roster.locator('summary:visible').count(),10);
   assert.equal(await roster.locator('li > strong').count(),26);
   assert.equal(await roster.locator('li > strong:visible').count(),0);
   const archive=view.locator('#historical-ascendancy-trees');
   const historical=archive.locator('details[data-historical-tree]');
   assert.equal(await historical.count(),22);
   assert.equal(await archive.locator('details[data-historical-tree][open]').count(),0);
   assert.equal(await archive.locator('article.historical-ascendancy-card').count(),22);
   assert.equal(await archive.locator('article img[loading=lazy]').count(),25);
   assert.equal(await archive.locator('img[src*="/ascendancy-0.5.5/"]').count(),0);
   assert.equal(await archive.locator('#asc-historical-disciple-of-varashta [data-varashta-panel]').count(),4);
   const corrections=archive.locator('details.asc-reveal-corrections');
   assert.equal(await corrections.count(),27);
   assert.equal(await archive.locator('details.asc-reveal-corrections[open]').count(),0,'all corrections start collapsed');
   const infernalist=archive.locator('#asc-historical-infernalist');
   assert.equal(await infernalist.locator('img').isVisible(),true,'reveal image remains visible');
   const summary=infernalist.locator('.asc-reveal-corrections > summary');
   await summary.focus();
   await summary.press('Enter');
   assert.match(await infernalist.locator('details[open].asc-reveal-corrections').innerText(),/twice as much Maximum Infernal Flame/);
   assert.equal(await archive.locator('details.asc-reveal-corrections[open]').count(),1,'opening one correction does not expand neighboring cards');
   await summary.press('Enter');
   assert.equal(await archive.locator('details.asc-reveal-corrections[open]').count(),0);
   for(const label of await archive.locator('article h3').allTextContents())assert.match(label,/0[.]5[.]5 historical/);
   const previews=view.locator('#ascendancy-preview-list section[data-preview-tree]');
   assert.equal(await previews.count(),4);
   assert.equal(await previews.locator('img[loading=lazy]').count(),11,'automatically show every official preview as lazy image cards');
   const nodePreviews=view.locator('details.asc-preview-stats');
   assert.equal(await nodePreviews.count(),26,'each standard Ascendancy has its own official preview');
   assert.equal(await nodePreviews.filter({has:p.getByText('Preview node stats loaded.',{exact:true})}).count(),0);
   assert.equal(await view.locator('details.asc-preview-stats[open]').count(),0,'source previews start closed');
   const currentNodePreviews=view.locator('details.asc-preview-stats-current');
   assert.equal(await currentNodePreviews.count(),26,'all standard Ascendancies have current export stats');
   assert.equal(await currentNodePreviews.filter({has:p.getByText('Preview node stats loaded.',{exact:true})}).count(),0);
   assert.equal(await view.locator('details.asc-preview-stats-current[open]').count(),0);
   const currentMartial=archive.locator('#asc-historical-martial-artist .asc-preview-stats-current');
   const currentSummary=currentMartial.locator('summary');
   await currentSummary.press('Enter');
   await currentMartial.getByText('Preview node stats loaded.',{exact:true}).waitFor();
   assert.match(await currentMartial.innerText(),/Grants Skill: Hollow Form/);
   assert.doesNotMatch(await currentMartial.innerText(),/<underline>|not final launch data/);
   assert.match(await currentMartial.getByRole('link',{name:/GGG.s 1.0.1 tree export/}).getAttribute('href'),/1a72b08b75823aae3110523a81f164a99511e7e7/);
   assert.ok(await currentSummary.evaluate(e=>e===document.activeElement));
   await currentSummary.press('Enter');
   assert.equal(await view.locator('details.asc-preview-stats-current[open]').count(),0);
   const martial=archive.locator('#asc-historical-martial-artist .asc-preview-stats');
   const martialSummary=martial.locator('summary');
   await martialSummary.press('Enter');
   await martial.getByText('Preview node stats loaded.',{exact:true}).waitFor();
   assert.match(await martial.innerText(),/Grants Skill: Hollow Form/);
   assert.doesNotMatch(await martial.innerText(),/<underline>/);
   assert.match(await martial.innerText(),/not final launch data/);
   assert.match(await martial.getByRole('link',{name:/GGG.s 1.0 preview export/}).getAttribute('href'),/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/);
   assert.ok(await martialSummary.evaluate(e=>e===document.activeElement));
   assert.equal(await archive.locator('article img[loading=lazy]').count(),25,'preserve original historical artwork and add two annotated cards');
   await martialSummary.press('Enter');
   assert.equal(await view.locator('details.asc-preview-stats[open]').count(),0);

  }
  if(ids[i]==='p100'){
   assert.equal(await view.locator('.media-card,.media-drawer').count(),0);
   assert.equal(await view.getByRole('link',{name:'Watch trailers and view artwork → Media'}).getAttribute('href'),'#page=media');
  }
  if(['analytics','classes','archive'].includes(ids[i]))assert.equal(await view.locator('.media-drawer').count(),0);
  if(ids[i]==='media'){
   const mediaCardCount=await view.locator('.media-card').count();
   assert.equal(await view.locator('iframe,video[autoplay]').count(),0);
   assert.equal(await view.locator('.media-credit').count(),mediaCardCount);
   const rows=view.locator('.media-strip[role=region]');
   assert.equal(await rows.count(),3);
   assert.deepEqual(await Promise.all((await rows.all()).map(row=>row.locator('.media-card').count())),[9,23,4]);
   assert.deepEqual(await rows.evaluateAll(rr=>rr.map(r=>[...r.querySelectorAll(':scope > .media-card a.media-title-link')].map(a=>a.getAttribute('href')))),[
    [
     "https://www.youtube.com/watch?v=mqC-WetT0Yo",
     "https://www.youtube.com/watch?v=8bxlHscVJLk",
     "https://www.youtube.com/watch?v=QMb8xzK6GP0",
     "https://www.youtube.com/watch?v=DIvu2oVc7jY",
     "https://www.youtube.com/watch?v=izk8UgMAtaQ",
     "https://www.youtube.com/watch?v=0fK8QAPmvBI",
     "https://www.youtube.com/watch?v=NVLdP41VBfk",
     "https://www.youtube.com/watch?v=G8qaLROgcC8",
     "https://www.youtube.com/watch?v=DxPKg25nyac"
    ],
    [
     "https://www.youtube.com/watch?v=NpK-q2hoazc",
     "https://www.youtube.com/watch?v=OMZWxGkBE2w",
     "https://www.youtube.com/watch?v=GiJ_2QdjoWg",
     "https://www.youtube.com/watch?v=FD-lo79LtAM",
     "https://www.youtube.com/watch?v=EbDVFY13mvw",
     "https://www.youtube.com/watch?v=WMo3RYyr4vY",
     "https://www.reddit.com/r/PathOfExile2/comments/1yh8ac6/path_of_exile_2_the_master_at_arms_ascendancy/",
     "https://www.youtube.com/watch?v=Tx7VaE47_Rc",
     "https://www.youtube.com/watch?v=XdfmZydfO0Y",
     "https://www.pathofexile.com/forum/view-thread/4000864",
     "https://www.youtube.com/watch?v=vxgYGGFNs98",
     "https://www.youtube.com/watch?v=7nH1hHyzUSk",
     "https://www.youtube.com/watch?v=zXLzXS4I2ak",
     "https://www.youtube.com/watch?v=J6RGbL4MtBs",
     "https://www.youtube.com/watch?v=86MS6GHBAOg",
     "https://www.youtube.com/watch?v=cOZJcWgntiM",
     "https://drive.google.com/file/d/154hAjeyQsWf8ksK8IRjDf2jTshxPztCO/view",
     "https://drive.google.com/file/d/1ey9h0_QJX_1WsqFAaIsY_N2j2EL9YmKv/view",
     "https://www.youtube.com/watch?v=HUsjULYd2q8",
     "https://drive.google.com/file/d/1YTjl2znrYLYe24MNfik9C-VuYb1LlFOv/view",
     "https://drive.google.com/file/d/1akGLyBP4j3Sv7uZc6jFBfI6TMbhJYeDJ/view",
     "https://www.youtube.com/watch?v=xIhIXv9b7Qo",
     "https://www.youtube.com/watch?v=0VZsq_vJjGk"
    ],
    [
     "https://store.steampowered.com/news/app/2694490/view/698781869448103483",
     "https://store.steampowered.com/news/app/2694490",
     "https://poe2db.tw/Conquerors_of_Wraeclast_league",
     "https://www.youtube.com/watch?v=1l_XWh5Weac"
    ]
   ],'practical and dated league extras first; original release/EA and source cards keep exact identities and order');
   assert.deepEqual(await view.locator(':scope > section.media-drawer').evaluateAll(ss=>ss.map(s=>s.getAttribute('aria-labelledby'))),
    ['media-gallery-title','media-early-access-title','media-resources-title','media-soundtrack-title']);
   assert.deepEqual(await view.locator('[aria-labelledby="media-resources-title"] > .launch-strip > div').evaluateAll(ds=>ds.map(d=>d.id)),
    ['media-castle-event-24689','media-conquerors-api','media-ggg-wallpapers','media-exilecon-behind-scenes']);
   const mac=rows.first().locator('#media-mac-client');
   assert.equal(await mac.count(),1);
   assert.equal(await mac.locator('.media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=0fK8QAPmvBI');
   assert.equal(await mac.locator('.media-foot-links a').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/4022317');
   assert.equal(await mac.locator('img').getAttribute('loading'),'lazy');
   assert.equal(await mac.locator('iframe,video').count(),0);
   assert.equal(await view.locator('a[href*="Y-fMjfXnBUM"]').count(),0);
   const mystery=view.locator('#media-conquerors-mystery-box');
   assert.equal(await rows.first().locator('#media-conquerors-mystery-box').count(),1);
   assert.match(await mystery.innerText(),/GGG shows the cosmetics in the Mystery Box\. These are not Twitch Drops or league challenge rewards\./);
   const holidayOffer=mystery.locator('#media-holiday-box-23006');
   assert.equal(await holidayOffer.count(),1);
   assert.match(await holidayOffer.innerText(),/Dec 24, 2026 holiday offer.*one free box per account created before Dec 24, 2026.*open the in-game PoE 2 shop \(not the website\), no purchase needed\./s);
   assert.equal(await holidayOffer.locator('time').getAttribute('datetime'),'2027-01-07');
   assert.match(await holidayOffer.innerText(),/To be safe, claim by Jan 7, 2027 \(Central\)\. GGG lists two different cutoff times on Jan 8\..*PC, Mac, PlayStation and Xbox.*around 30 minutes.*two Midnight Pact Mystery Boxes instead/s);
   assert.doesNotMatch(await holidayOffer.innerText(),/Offer deadline: Jan 8|4:59 a\.m\. Central/);
   const holidaySource=mystery.getByRole('link',{name:'GGG’s Dec 24 holiday offer ↗',exact:true});
   assert.equal(await holidaySource.getAttribute('href'),'https://pathofexile2.com/news/23006');
   assert.equal(await holidaySource.getAttribute('target'),'_blank');
   assert.equal(await holidaySource.getAttribute('rel'),'noopener noreferrer');
   const holidaySteam=mystery.getByRole('link',{name:'GGG’s Steam announcement ↗',exact:true});
   assert.equal(await holidaySteam.getAttribute('href'),'https://steamcommunity.com/games/2694490/announcements/detail/295712334915045370');
   assert.equal(await holidaySteam.getAttribute('target'),'_blank');
   assert.equal(await holidaySteam.getAttribute('rel'),'noopener noreferrer');
   assert.equal(await mystery.locator('.media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=DxPKg25nyac');
   const englishNames=view.locator('#media-english-item-names');
   assert.equal(await englishNames.locator('img').count(),1);
   assert.equal(await englishNames.locator('iframe,video').count(),0);
   assert.equal(await englishNames.locator('.media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=QMb8xzK6GP0');
   assert.equal(await englishNames.locator('.media-foot-links a').getAttribute('href'),'https://store.steampowered.com/news/app/2694490/view/561424071056687119');
   assert.equal(await view.locator('#media-master-at-arms a[href^="#asc-preview-"]').getAttribute('href'),'#asc-preview-master-at-arms');
   assert.equal(await view.locator('#media-input-hotswap .media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=DIvu2oVc7jY');
   for(const row of await rows.all()){
    // Card hover lifts one tile by two pixels without moving it to another row.
    const layout=await row.evaluate(el=>({tops:[...el.children].map(card=>card.offsetTop),direction:getComputedStyle(el).flexDirection,wrap:getComputedStyle(el).flexWrap,scrollable:el.scrollWidth>el.clientWidth,tabIndex:el.tabIndex}));
    assert.equal(layout.direction,'row');
    assert.equal(layout.wrap,'nowrap');
    assert.equal(new Set(layout.tops).size,1,'each Media section stays on one row');
    assert.equal(layout.tabIndex,0,'keyboard users can focus the strip and scroll');
    if(width<=390)assert.equal(layout.scrollable,true,'small phones scroll the row, not the whole page');
   }
   const shadowUniques=view.locator('#media-shadow-uniques');
   assert.equal(await shadowUniques.getByRole('link',{name:/^New Shadow-Themed Uniques/}).getAttribute('href'),'https://www.youtube.com/watch?v=EbDVFY13mvw');
   assert.equal(await shadowUniques.getByRole('link',{name:/^Official announcement on Steam/}).getAttribute('href'),'https://store.steampowered.com/news/app/2694490/view/698783771464302688');
   assert.match(await shadowUniques.innerText(),/Nightwalker, Fidelio, and Belmund’s Bane/);
   assert.equal(await shadowUniques.locator('iframe,video').count(),0);
   const shadowLink=shadowUniques.locator('a.media-unified-video');
   assert.equal(await shadowLink.getAttribute('href'),'https://www.youtube.com/watch?v=EbDVFY13mvw');
   assert.equal(await shadowLink.locator('.media-img-link img').count(),1);
   assert.match(await shadowUniques.locator('img').getAttribute('src'),/^https:\/\/i[.]ytimg[.]com\/vi\/EbDVFY13mvw\/(?:maxresdefault|hqdefault)[.]jpg$/);
   assert.equal(await shadowUniques.locator('img').getAttribute('loading'),'lazy');
   assert.equal(await view.locator('.media-faq-small').isVisible(),width<=600);
   assert.equal(await p.locator('#btnNextPage').isDisabled(),true);
  }
  if(ids[i]==='tips'){
   assert.equal(await view.locator('details[open]').count(),0,'all Tips disclosures start collapsed');
   const gemTip=view.locator('#gem-reshaping-details');
   await gemTip.locator('summary').press('Enter');
   const socketWarning=gemTip.getByRole('link',{name:'GGG: 1.0.0c socket warning ↗',exact:true});
   await socketWarning.waitFor();
   assert.equal(await socketWarning.getAttribute('href'),'https://pathofexile2.com/en/community/post/12865#:~:text=Reshaping%20a%20Skill%20Gem%20with%20added%20Support%20Gem%20Sockets');
   assert.match(await socketWarning.locator('xpath=..').innerText(),/^Added support sockets to a Skill Gem\? Check the warning before you confirm: reshaping that gem takes it back to two sockets\./);
   const originalNote=gemTip.getByRole('link',{name:'Read the official 1.0 patch note ↗',exact:true});
   const screenshot=gemTip.getByRole('link',{name:'Open the full-size Gem Reshaping screenshot',exact:true});
   assert.equal(await socketWarning.getAttribute('target'),'_blank');
   for(const next of [socketWarning,originalNote,screenshot]){
    await p.keyboard.press('Tab');
    assert.ok(await next.evaluate(el=>el===document.activeElement),'Gem Reshaping controls in visible order');
   }
   await gemTip.locator('img').waitFor();
   await gemTip.locator('summary').press('Enter');
   assert.equal(await view.locator('details[open]').count(),0);
  }
  if(ids[i]==='archive'){
   const versions=await view.locator('#ver-archive option:not([hidden])').evaluateAll(options=>options.map(option=>option.value).filter(value=>value!=='ALL'));
   assert.equal(await view.locator('.patch-header .ver-pill').first().textContent(),'0.5.5');
   assert.deepEqual(versions.slice(0,4),['0.5.5','0.5.1','0.5.0','0.4.0']);
   assert.equal(versions.at(-1),'0.1.0');
   assert.ok(versions.every(v=>v.startsWith('0.')),'full releases must not appear in the Early Access Archive');
   const fit=await view.locator('#ver-archive').evaluate(el=>({select:el.getBoundingClientRect().width,toolbar:el.parentElement.getBoundingClientRect().width}));
   assert.ok(fit.select<=fit.toolbar,`archive version selector exceeds its toolbar at ${width}px: ${fit.select} > ${fit.toolbar}`);
  }
 }
 assert.equal(requests.length,8);
 assert.equal(new Set(requests).size,8);
 await clickStableButton(p,'btnPrevPage');
 await p.locator('#page-search-roadmap.active').waitFor();
 assert.equal(requests.length,8);
 const historyPage=await ctx.newPage();
 historyPage.on('pageerror',e=>{errors.push(e.message);console.error('guide views pageerror',width,historyPage.url(),e.stack||e.message)});
 await historyPage.goto(base+'#trailer-gallery');
 await historyPage.locator('#page-media.active #official-media').waitFor();
 assert.equal(await historyPage.locator('#official-media').evaluate(el=>el===document.activeElement),true);
 await historyPage.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});
 const historyArchive=historyPage.locator('#page-archive.active');
 await historyArchive.waitFor();
 assert.equal(new URL(historyPage.url()).hash,'#page=p050','old Deep Dive URL must stay shareable');
 assert.equal(await historyArchive.locator('#ver-archive').inputValue(),'LEGACY050');
 assert.equal(await historyArchive.locator('.patch-header .ver-pill').first().textContent(),'0.5.5');
 for(const version of ['0.5.5','0.5.1','0.5.0','0.1.0']){
  await historyPage.goto(base+'#patch='+version,{waitUntil:'domcontentloaded'});
  await historyPage.waitForFunction(v=>document.querySelector('#page-archive.active #ver-archive')?.value===v,version);
  assert.equal(new URL(historyPage.url()).hash,'#patch='+version);
  assert.deepEqual(await historyArchive.locator('.patch-header .ver-pill').allTextContents(),[version]);
 }
 const oldExact='p050-sk-2-snipe';
 await historyPage.goto(base+'#'+oldExact,{waitUntil:'domcontentloaded'});
 await historyArchive.locator('[data-eid="'+oldExact+'"].highlight').waitFor();
 assert.equal(new URL(historyPage.url()).hash,'#'+oldExact);
 const tip='#gem-reshaping-tip',gemDetails='#gem-reshaping-details';
 await historyPage.goto(base+tip,{waitUntil:'domcontentloaded'});
 const tips=historyPage.locator('#page-tips.active');
 await tips.locator(gemDetails+'[open] summary').waitFor();
 assert.equal(new URL(historyPage.url()).hash,tip);
 assert.deepEqual(await tips.locator('details[open]').evaluateAll(els=>els.map(el=>el.id)),['gem-reshaping-details']);
 assert.ok(await tips.locator(gemDetails+' summary').evaluate(el=>el===document.activeElement));
 await historyPage.goBack();
 await historyArchive.locator('[data-eid="'+oldExact+'"].highlight').waitFor();
 await historyPage.goForward();
 await tips.locator(gemDetails+'[open] summary').waitFor();
 await historyPage.close();
 await p.goto(base+'/#watchlist',{waitUntil:'domcontentloaded'});
 const wp=p.locator('#build-watchlist');
 await wp.locator('#watchlist-input').fill('Graveturn Bell');
 await clickStableButton(p,'#watchlist-form button[type=submit]');
 await wp.locator('#watchlist-topics').getByRole('button',{name:/Graveturn Bell/}).waitFor();
 assert.equal(await wp.locator('#watchlist-input').evaluate(el=>el===document.activeElement),true);
 assert.equal(await wp.locator('#watchlist-status').textContent(),'Added Graveturn Bell.');
 await p.reload({waitUntil:'domcontentloaded'});
 await wp.locator('#watchlist-topics').getByRole('button',{name:/Graveturn Bell/}).waitFor();
 assert.match(await p.locator('#page-p100.active #reviewed-amendments-summary').textContent(),/caught up/);
 const incoming=await ctx.newPage();
 const starts=[],numericTraffic=[];
 const noteNumeric=(kind,r,extra)=>{if(r.url().startsWith(base+'data/')){numericTraffic.push({kind,url:r.url(),extra});if(numericTraffic.length>32)numericTraffic.shift();}};
 incoming.on('request',r=>{if(r.url().startsWith(base+'views/'))starts.push(r.url());noteNumeric('request',r);});
 incoming.on('response',r=>noteNumeric('response',r,r.status()));
 incoming.on('requestfailed',r=>noteNumeric('failed',r,r.failure()?.errorText));
 incoming.on('pageerror',e=>{errors.push(e.message);console.error('guide views pageerror',width,incoming.url(),e.stack||e.message)});
 await incoming.goto(base+'#'+exact,{waitUntil:'domcontentloaded'});
 const drawer=incoming.locator('details[data-gem-id="'+exact+'"]');
 const exactControlBeforeInteraction=incoming.locator('[data-eid="'+exact+'"].highlight .toggle-label');
 await exactControlBeforeInteraction.waitFor();
 await incoming.waitForFunction(id=>{
  const control=document.querySelector('[data-eid="'+id+'"].highlight .toggle-label');
  if(!control||document.activeElement!==control)return false;
  const bounds=control.getBoundingClientRect();
  return bounds.top>=0&&bounds.bottom<=innerHeight;
 },exact);
 try{
  await clickStableButton(incoming,'#page-p100.active details[data-gem-id="'+exact+'"] > summary');
  await drawer.locator('table tbody tr').first().waitFor();
 }catch(err){
  const state=await Promise.race([incoming.evaluate(id=>{
   const d=document.querySelector('details[data-gem-id="'+id+'"]'),summary=d?.querySelector('summary');
   const r=summary?.getBoundingClientRect();
   return {url:location.href,active:document.activeElement?.outerHTML?.slice(0,300),open:d?.open,loadState:d?.dataset.loadState,pane:d?.querySelector('.gem-number-content')?.innerText.slice(0,500),summary:r&&{x:r.x,y:r.y,width:r.width,height:r.height,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)},scroll:scrollY};
  },exact).catch(e=>({error:String(e)})),new Promise(resolve=>setTimeout(()=>resolve({error:'diagnostic unavailable after 1000ms'}),1000))]);
  console.error('COLD_GEM_DRAWER_DIAG',JSON.stringify({engine,width,starts,numericTraffic,errors,state}));
  throw err;
 }
 assert.equal(starts.length,1);assert.ok(starts[0].includes('/views/p100.'));
 await incoming.goto(base+'#cls-witch',{waitUntil:'domcontentloaded'});
 await incoming.locator('#page-classes.active #cls-witch.highlight').waitFor();
 assert.deepEqual(errors,[]);
 // New ordinary page in this already launched browser/context, not a new launch.
 // Avoid accumulated-history caps from the long pre-existing route journey.
 const shortcut=await ctx.newPage();shortcut.setDefaultTimeout(12000);
 const shortcutErrors=[];shortcut.on('pageerror',e=>shortcutErrors.push(e.message));
 try{
  await shortcut.goto(base+'#page=classes',{waitUntil:'domcontentloaded'});
  const classView=shortcut.locator('#page-classes.active'),classInput=classView.locator('#classSearch');
  const searchView=shortcut.locator('#page-search-roadmap.active'),field=searchView.locator('#search-global');
  const staticFocus=async view=>{
   await view.waitFor();
   // Establish the existing static main focus precondition; the tested key
   // itself is a genuine trusted keyboard event, not dispatchEvent.
   await shortcut.locator('main#guide-content').focus();
   assert.equal(await shortcut.evaluate(()=>document.activeElement===document.getElementById('guide-content')),true);
  };
  const state=()=>shortcut.evaluate(()=>({url:location.href,depth:history.length,query:document.getElementById('search-global')?.value,scope:document.querySelector('[data-item-scope] [aria-pressed="true"]')?.value}));
  const focusHit=async()=>{
   await shortcut.waitForFunction(()=>{
    const e=document.querySelector('#page-search-roadmap.active #search-global');if(!e)return false;
    const r=e.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
    return document.activeElement===e&&r.width>0&&r.height>0&&(innerWidth>760||r.height>=44)&&r.top>=top&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
  };
  await classInput.waitFor();assert.equal(await shortcut.evaluate(()=>document.activeElement===document.body),true);
  const bodyOrigin=await state();await shortcut.keyboard.press('/');await shortcut.waitForURL(base+'#page=search-roadmap');await focusHit();assert.equal((await state()).depth,bodyOrigin.depth+1);
  await shortcut.goBack();await classView.waitFor();assert.equal((await state()).depth,bodyOrigin.depth+1);await classInput.fill('Ranger');await classInput.press('/');
  assert.equal(await classInput.inputValue(),'Ranger/');assert.equal(new URL(shortcut.url()).hash,'#page=classes');
  await classInput.fill('Ranger');await staticFocus(classView);
  const before=await state();await shortcut.keyboard.press('Control+/');assert.deepEqual(await state(),before);
  await shortcut.keyboard.press('/');await shortcut.waitForURL(base+'#page=search-roadmap');await focusHit();
  assert.equal((await state()).depth,before.depth,'new shortcut branch replaces the forward entry');
  await field.fill('Feeding Frenzy II');await searchView.locator('[data-eid="'+exact+'"]').waitFor();await staticFocus(searchView);
  const patch=await state();await shortcut.keyboard.press('/');await focusHit();assert.deepEqual(await state(),patch);
  await field.press('/');assert.equal(await field.inputValue(),'Feeding Frenzy II/');assert.equal(new URL(shortcut.url()).hash,'#page=search-roadmap');
  await field.fill('Feeding Frenzy II');await searchView.locator('[data-eid="'+exact+'"]').waitFor();await shortcut.goBack();await classView.waitFor();assert.equal(await classInput.inputValue(),'Ranger');
  await shortcut.goForward();await searchView.waitFor();assert.equal(await field.inputValue(),'Feeding Frenzy II');
  // Existing alternate Search scopes keep exact state (no hash, query or
  // history changes merely to focus their shared field).
  for(const [scope,label] of [['items','Search item catalogue'],['filters','Search loot-filter names']]){
   await searchView.locator('[data-item-scope] button[value="'+scope+'"]').click();
   await field.waitFor();await shortcut.waitForFunction(s=>document.querySelector('[data-item-scope] [aria-pressed="true"]')?.value===s,scope);
   await staticFocus(searchView);const prior=await state();assert.equal(prior.scope,scope);
   await shortcut.keyboard.press('/');await focusHit();assert.deepEqual(await state(),prior);
  }
  // A genuine focused scope control and selected details rail keep the key native.
  const patchScope=searchView.locator('[data-item-scope] button[value="patch"]');
  await patchScope.click();await field.fill('Feeding Frenzy II');
  const rail=searchView.locator('[data-eid="'+exact+'"]');await rail.waitFor();
  await patchScope.focus();assert.equal(await patchScope.evaluate(e=>e===document.activeElement),true);const controlBefore=await state();await shortcut.keyboard.press('/');assert.deepEqual(await state(),controlBefore);
  await rail.locator('.toggle-label').press('Enter');
  await rail.locator('.entry-detail').waitFor();assert.ok(await rail.evaluate(e=>e.classList.contains('entry-rail-selected')&&e.classList.contains('open')));
  await staticFocus(searchView);const railBefore=await state();await shortcut.keyboard.press('/');
  assert.deepEqual(await state(),railBefore);assert.equal(await field.evaluate(e=>e===document.activeElement),false);
  const top=shortcut.locator('nav.page-tabs-bar a[data-page="search-roadmap"]'),side=shortcut.locator('#sidebar .nav-link[data-page="search-roadmap"]');
  assert.equal(await top.getAttribute('aria-keyshortcuts'),'/');assert.equal(await side.getAttribute('aria-keyshortcuts'),'/');
  const hint=top.locator('kbd.search-shortcut-hint');assert.equal(await hint.getAttribute('aria-hidden'),'true');assert.equal(await hint.getAttribute('tabindex'),null);
  assert.equal(await hint.isVisible(),false);
  if(width===1280){
   for(const wide of [1363,1920]){
    let stage='resize';
    try{
    await shortcut.setViewportSize({width:wide,height:936});stage='hint-visible';await hint.waitFor();stage='hint-label';assert.equal(await hint.innerText(),'/');
    stage='all-eight-geometry';await shortcut.waitForFunction(()=>{
     const bar=document.querySelector('.page-tabs-bar'),nodes=[...bar.querySelectorAll('.page-tab')],bounds=bar.getBoundingClientRect();
     const tab=bar.querySelector('[data-page="search-roadmap"]'),kbd=tab.querySelector('kbd'),kr=kbd.getBoundingClientRect();
     const text=[...tab.childNodes].find(x=>x.nodeType===Node.TEXT_NODE&&x.textContent.includes('Global Search')),range=document.createRange();range.selectNode(text);
     const label=range.getBoundingClientRect(),r=tab.getBoundingClientRect();
     return nodes.length===8&&bar.scrollWidth<=bar.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1&&
      nodes.every(e=>{const q=e.getBoundingClientRect();return q.width>0&&q.height>0&&q.left>=bounds.left-1&&q.right<=bounds.right+1&&e.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2));})&&
      kr.width>0&&kr.height>0&&kr.left>=label.right&&kr.right<=r.right&&kr.top>=r.top&&kr.bottom<=r.bottom;
    });
    }catch(error){await emitSearchHintFailure(shortcut,wide,stage);throw error;}
   }
   await shortcut.setViewportSize({width,height:900});
   // Exact existing Media→P100 owner must survive a native slash while
   // still on that paired destination. Existing old Media tests remain intact.
   await shortcut.goto(base+'#page=media');const media=shortcut.locator('#page-media.active');await media.waitFor();
   const patchLink=media.locator('.media-foot-links a[href="#page=p100"]');await patchLink.scrollIntoViewIfNeeded();
   await patchLink.evaluate(link=>link.addEventListener('click',e=>{if(e.isTrusted)window.r3n1MediaY=scrollY;},{capture:true,once:true}));
   await patchLink.click();await shortcut.locator('#page-p100.active').waitFor();
   const mediaY=await shortcut.evaluate(()=>window.r3n1MediaY);assert.ok(Number.isFinite(mediaY));
   await staticFocus(shortcut.locator('#page-p100.active'));const paired=await state();await shortcut.keyboard.press('/');
   assert.deepEqual(await state(),paired);
   await shortcut.evaluate(()=>window.addEventListener('popstate',event=>{if(event.isTrusted&&location.hash==='#page=media')window.r3n1MediaMarker=document.documentElement.hasAttribute('data-media-patch-native-return');},{capture:true,once:true}));
   await shortcut.goBack();await media.waitFor();
   assert.equal(await shortcut.evaluate(()=>window.r3n1MediaMarker),true);await shortcut.waitForFunction(y=>Math.abs(scrollY-y)<=8,mediaY);
   // Cold deferred Search. A competing genuine edit while the request is
   // held cancels the whole shortcut commit; the loaded view stays inactive.
   await shortcut.goto('about:blank');await shortcut.goto(base+'#page=classes');await classView.waitFor();
   let release,started,done;const response=new Promise(r=>release=r),held=new Promise(r=>started=r),settled=new Promise(r=>done=r);
   const path='**/views/search-roadmap.*.html';
   const hold=async route=>{started();await response;try{await route.continue();}catch{}finally{done();}};
   await shortcut.route(path,hold);
   try{
    await staticFocus(classView);const prior=await state();
    await shortcut.keyboard.press('/');await held;
    await classInput.fill('Witch');release();await settled;
    await shortcut.locator('#page-search-roadmap').waitFor({state:'attached'});
    await shortcut.locator('#guide-view-status').waitFor({state:'hidden'});
    assert.equal(await classView.count(),1);assert.equal(await classInput.inputValue(),'Witch');
    assert.equal(await classInput.evaluate(e=>e===document.activeElement),true);assert.deepEqual(await state().then(x=>[x.url,x.depth]),[prior.url,prior.depth]);
   }finally{release();await shortcut.unroute(path,hold);}
   // Explicit existing Retry succeeds as ordinary P7 navigation, not a
   // replay of a canceled shortcut focus transfer.
   await shortcut.goto('about:blank');await shortcut.goto(base+'#page=classes');await classView.waitFor();
   let fail=true;const one=route=>fail?route.fulfill({status:503,body:'Unavailable'}):route.continue();
   await shortcut.route(path,one);
   try{
    await staticFocus(classView);await shortcut.keyboard.press('/');
    const retry=shortcut.locator('#guide-view-retry');await retry.waitFor();
    assert.equal(await classView.count(),1);fail=false;await retry.click();
    await searchView.waitFor();assert.equal(new URL(shortcut.url()).hash,'#page=search-roadmap');
    assert.equal(await field.evaluate(e=>e===document.activeElement),false);
   }finally{await shortcut.unroute(path,one);}
  }
  assert.deepEqual(shortcutErrors,[]);
 }finally{await shortcut.close();}
 console.log('PASS '+width+'px: eight separate views, one request per first visit, exact gem drawer, class link, watchlist persistence and no page errors');
 await ctx.close();
 await b.close();b=null;
 }
 b=await browserType.launch({executablePath});
 const ctx=await b.newContext({viewport:{width:390,height:900}});
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const p=await ctx.newPage();let unavailable=true;
 let markFailureRequest,releaseFailure;
 const failureRequested=new Promise(resolve=>{markFailureRequest=resolve;});
 const heldFailure=new Promise(resolve=>{releaseFailure=resolve;});
 await p.route('**/views/analytics.*.html',async r=>{
  if(!unavailable){await r.continue();return;}
  markFailureRequest();
  await heldFailure;
  await r.fulfill({status:503,body:'fixture'});
 });
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.locator('#page-overview.active').waitFor();
 await clickStableButton(p,'btnNextPage');
 try{
  await failureRequested;
  assert.match(await p.locator('#guide-view-message').textContent(),/Loading Patch Analysis/);
  assert.equal(await p.locator('#guide-view-message').textContent(),'Loading Patch Analysis… Still on Home.');
  assert.deepEqual(await p.locator('.page-view.active').evaluateAll(els=>els.map(e=>e.id)),['page-overview']);
  assert.equal(await p.title(),'King of Casuals | PoE 2 Companion');
  assert.equal(await p.locator('#guide-view-retry').isVisible(),false,'Retry must be hidden while the view is loading');
 }finally{releaseFailure();}
 await p.locator('#guide-view-message').filter({hasText:/Couldn’t load/}).waitFor();
 await p.getByRole('button',{name:'Try again'}).waitFor();
 assert.equal(await p.locator('#page-overview.active').count(),1);
 assert.equal(await p.title(),'King of Casuals | PoE 2 Companion');
 unavailable=false;
 await p.getByRole('button',{name:'Try again'}).click();
 await p.locator('#page-analytics.active').waitFor();
 assert.equal(await p.getByRole('button',{name:'Try again'}).isVisible(),false);
 let settle, marked;const pending=new Promise(r=>settle=r),start=new Promise(r=>marked=r);
 await p.route('**/views/classes.*.html',async r=>{marked();await pending;try{await r.continue();}catch{}});
 await clickStableButton(p,'btnNextPage');await start;
 assert.equal(await p.locator('#guide-view-message').textContent(),'Loading Classes & Ascendancies… Still on Patch Analysis.');
 assert.deepEqual(await p.locator('.page-view.active').evaluateAll(els=>els.map(e=>e.id)),['page-analytics']);
 await clickStableButton(p,'btnPrevPage'); await p.locator('#page-overview.active').waitFor();
 settle();
 assert.equal(await p.locator('#guide-view-status').isVisible(),false);
 assert.equal(await p.locator('#page-classes.active').count(),0);
 assert.equal(await p.title(),'King of Casuals | PoE 2 Companion');
 await p.goto(base+'#updates=1.0.0',{waitUntil:'domcontentloaded'});
 await p.locator('#note-revisions-1\\.0\\.0[open]').waitFor();
 console.log('PASS 503 retry, stale navigation, and existing amendments link');
 for(const width of [390,1280]){
  const nav=await ctx.newPage();
  await nav.setViewportSize({width,height:850});
  // Passive native event evidence only; retain the same focus assertion and timeout.
  const amendmentRequests=[],amendmentErrors=[];
  for(const type of ['request','requestfinished','requestfailed'])nav.on(type,request=>{
   const url=request.url();
   if(!url.startsWith(base+'views/'))return;
   amendmentRequests.push({type,url,failure:type==='requestfailed'?request.failure()?.errorText:null});
   if(amendmentRequests.length>40)amendmentRequests.shift();
  });
  nav.on('pageerror',error=>{amendmentErrors.push(error.message);if(amendmentErrors.length>12)amendmentErrors.shift();});
  await nav.addInitScript(()=>{
   const trail=window.__guideAmendmentTrail=[];
   const ident=el=>el?.tagName?{tag:el.tagName,id:el.id,cls:String(el.className).slice(0,120),href:el.getAttribute?.('href')}:null;
   const record=(e,phase)=>{
    const link=e.target?.closest?.('a');
    if((e.type==='click'||e.type==='keydown')&&!link?.getAttribute('href')?.startsWith('#updates='))return;
    trail.push({at:performance.now(),type:e.type,phase,trusted:e.isTrusted,prevented:e.defaultPrevented,key:e.key,detail:e.detail,button:e.button,
     target:ident(e.target),active:ident(document.activeElement),hash:location.hash,page:document.querySelector('.page-view.active')?.id,
     oldURL:e.oldURL,newURL:e.newURL});
    if(trail.length>40)trail.shift();
   };
   for(const type of ['keydown','click','focusin','hashchange','popstate'])window.addEventListener(type,e=>record(e,'capture'),true);
   for(const type of ['keydown','click'])window.addEventListener(type,e=>record(e,'bubble'));
  });
  const cold=await ctx.newPage();
  await cold.setViewportSize({width,height:850});
  await cold.goto(base+'#updates=1.0.0',{waitUntil:'domcontentloaded'});
  await visibleAmendmentSummary(cold);
  await cold.close();
  await nav.goto(base,{waitUntil:'domcontentloaded'});
  await nav.locator('#page-overview.active').waitFor();
  const count=await nav.evaluate(()=>history.length);
  const amended=nav.locator('details.note-revision-roll[open]');
  const homeAmendments=nav.getByRole('link',{name:/1\.0\.0 launch-note amendments/});
  if(width===1280)await homeAmendments.press('Enter');else await homeAmendments.click();
  try{
   await nav.waitForFunction(()=>document.activeElement?.matches("details.note-revision-roll[open] > summary"));
  }catch(error){
   let timer;const diagnostic=await Promise.race([
    nav.evaluate(()=>{
     const info=el=>{if(!el?.tagName)return null;const r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,cls:String(el.className).slice(0,120),
      href:el.getAttribute?.('href'),text:el.innerText?.slice(0,180),rect:[r.x,r.y,r.width,r.height]};};
     return {url:location.href,visibility:document.visibilityState,viewport:[innerWidth,innerHeight],active:info(document.activeElement),
      page:document.querySelector('.page-view.active')?.id,historyLength:history.length,scrollY,
      opener:[...document.querySelectorAll('a[href^="#updates="]')].slice(0,8).map(info),
      summaries:[...document.querySelectorAll('details.note-revision-roll')].slice(0,8).map(el=>({id:el.id,open:el.open,summary:info(el.querySelector('summary'))})),
      message:document.getElementById('guide-view-message')?.innerText?.slice(0,200),trail:window.__guideAmendmentTrail||[]};
    }).catch(e=>({error:e.message})),
    new Promise(resolve=>{timer=setTimeout(()=>resolve({error:'diagnostic evaluation unavailable after 1 second'}),1000);})
   ]).finally(()=>clearTimeout(timer));
   console.error('Home amendments focus diagnostic',JSON.stringify({engine,width,url:nav.url(),requests:amendmentRequests,errors:amendmentErrors,...diagnostic}));
   throw error;
  }
  await amended.waitFor();
  await visibleAmendmentSummary(nav);
  assert.equal(await amended.locator(':scope > summary').evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Hide ▴');
  assert.equal(new URL(nav.url()).hash,'#updates=1.0.0');
  assert.equal(await nav.evaluate(()=>history.length),count+1);
  await nav.goBack();
  await nav.locator('#page-overview.active').waitFor();
  assert.equal(nav.url(),base);
  await nav.goForward();
  await amended.waitFor();
  assert.equal(new URL(nav.url()).hash,'#updates=1.0.0');
  const snapId='p100-rev1208-gemling-snap';
  const selected=amended.locator('a[href="#'+snapId+'"]');
  const exactSnap=nav.locator('#page-p100.active [data-eid="'+snapId+'"].highlight');
  await selected.click();
  await exactSnap.waitFor();
  assert.equal(new URL(nav.url()).hash,'#'+snapId);
  assert.equal(await nav.evaluate(()=>history.length),count+2);
  await nav.goBack();
  await amended.waitFor();
  assert.equal(new URL(nav.url()).hash,'#updates=1.0.0');
  await nav.goForward();
  await exactSnap.waitFor();
  assert.equal(new URL(nav.url()).hash,'#'+snapId);
  const datedSection='https://pathofexile2.com/community/post/683#updated-patch-notes';
  const entries=[
   [snapId,'Gemling Legionnaire','Snap: Now has 20% more Area of Effect',null],
   ['p100-rev1208-supercharged-slam-stages','Bug Fixes — Skill Gems','Supercharged Slam was gaining stages three times as fast as intended','https://pathofexile2.com/community/post/683/comment/1831#bug-fixes-skill-gems:~:text=Fixed%20a%20bug%20where%20Supercharged%20Slam%20was%20gaining%20stages'],
   ['p100-rev1208-contagion','Occult Skill Changes','Spreading behaviour for other Chaos damage over time debuffs is unchanged','https://pathofexile2.com/community/post/683/comment/1831#occult-skill-changes:~:text=Contagion%3A%20Now%20spreads%20each%20Poison%20affecting%20the%20killed%20target']
  ];
  for(const [id,section,passage,exact] of entries){
   await nav.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
   const row=nav.locator('#page-p100.active [data-eid="'+id+'"].open');
   const dated=row.locator('.source-line').filter({hasText:'Note revision:'});
   const source=dated.getByRole('link',{name:/Official update section/});
   await source.waitFor();
   assert.equal(await source.getAttribute('href'),datedSection,id);
   const revision=await dated.innerText();
   assert.ok(revision.includes('2026-12-08 · '+section),id);
   assert.ok(revision.includes('Expand the dated dropdown. Verified official passage: '+passage+'.'),id);
   const links=row.locator('.entity-refs');
   assert.equal(await links.locator('a[href*="poecaddy.com"],a[href*="#updated-patch-notes"]').count(),0,id);
   if(!exact){
    // The real Caddy-only Snap record remains a negative, not a link-shaped claim.
    assert.doesNotMatch(await row.innerText(),/Find this change in the patch notes|Patch links try to jump/);
    continue;
   }
   const jump=links.getByRole('link',{name:'Find this change in the patch notes',exact:true});
   assert.equal(await jump.count(),1,id);
   assert.ok(await jump.isVisible(),id);
   assert.equal(await jump.getAttribute('href'),exact,id);
   assert.doesNotMatch(await links.innerText(),/Patch links try to jump|Browser support and source wording/);
   if(id==='p100-rev1208-supercharged-slam-stages'){
    assert.match(await row.locator('.entry-detail-inner').innerText(),/Absolute charge timing and overall damage are not stated\. The separate ability to charge while moving is not affected by this correction\./);
    assert.equal(await row.locator('details[data-gem-id]').count(),0,'No GGG numeric panel for the stage-only bug fix');
   }else{
    assert.match(await links.innerText(),/PoE2DB stats may not match this patch\./);
    assert.equal(await row.locator('details[data-gem-id="p100-rev1208-contagion"]').count(),1);
   }
  }
  console.log('PASS '+width+'px: Home amendments Back/Forward, dated sources, exact integrated jumps, and Caddy-only suppression');
  await nav.close();
 }
 await ctx.close();
}finally{await b?.close();}
})().catch(e=>{console.error(e);process.exit(1)});
