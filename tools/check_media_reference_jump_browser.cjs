'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const engine=process.env.GUIDE_BROWSER||'chromium';
const widths=process.env.GUIDE_TEST_WIDTHS?.split(',').map(Number)||[320,390,1440];
(async()=>{for(const width of widths){
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  const mobile=width<400;
  const p=await browser.newPage({viewport:{width,height:width===320?720:850},isMobile:mobile,hasTouch:mobile,reducedMotion:width===390?'no-preference':'reduce'});
  p.setDefaultTimeout(25000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(()=>{
   Object.defineProperty(window,'mediaTestDocumentId',{value:crypto.randomUUID()});
   window.referenceJumps=[];
   window.latePointerRailScrolls=0;
   window.mediaActivation=null;
   // Failure-only route ownership witness. No layout/style reads beyond the
   // original marker observer, no navigation, scheduling or product mutation.
   const mediaRoutePinTrail=[];let mediaRoutePinInstalled=false,mediaRoutePinInstallInfo=null;
   const mediaRoutePinNum=value=>Number.isFinite(value)?value:null;
   const mediaRoutePinHash=value=>['#page=media','#items','#page=p100'].includes(value)?value:null;
   const mediaRoutePinPage=value=>['media','p100','search-roadmap'].includes(value)?value:null;
   const mediaRoutePinStage=stage=>['activation','init-capture','init-bubble','late-capture','late-bubble','marker-capture-after-ready','destination-ready','state-read'].includes(stage);
   const mediaRoutePinSnapshot=(stage,event=null,sampleY=null)=>{
    try{
     if(!window.mediaActivation||!mediaRoutePinStage(stage)||!mediaRoutePinHash(location.hash))return;
     const from=new URL('#page=media',location.href).href,to=new URL('#page=p100',location.href).href;
     const targets=[...document.querySelectorAll('#page-media .media-foot-links a[href="#page=p100"]')];
     const activeTargets=[...document.querySelectorAll('#page-media.active .media-foot-links a[href="#page=p100"]')];
     const historyMarker=history.state?.mediaVisit||null,eventMarker=event?.type==='popstate'?event.state?.mediaVisit||null:null;
     const original=window.mediaNativeReturnMotion?.at(-1);
     const row={stage,t:mediaRoutePinNum(performance.now()),hash:mediaRoutePinHash(location.hash),originY:mediaRoutePinNum(window.mediaActivation.y),sampleY:mediaRoutePinNum(sampleY),
      event:event&&['pointerdown','keydown','popstate','hashchange'].includes(event.type)?event.type:null,
      phase:mediaRoutePinNum(event?.eventPhase),trusted:event?event.isTrusted===true:null,
      oldMedia:event?.type==='hashchange'?event.oldURL===from:null,oldHistory:event?.type==='hashchange'?event.oldURL===to:null,
      newMedia:event?.type==='hashchange'?event.newURL===from:null,newHistory:event?.type==='hashchange'?event.newURL===to:null,
      historyPresent:!!historyMarker,historyKey:mediaRoutePinNum(historyMarker?.key),
      eventStatePresent:event?.type==='popstate'?event.state!==null&&event.state!==undefined:null,
      eventMarkerPresent:event?.type==='popstate'?!!eventMarker:null,eventKey:mediaRoutePinNum(eventMarker?.key),
      eventHistorySame:event?.type==='popstate'?Number.isInteger(eventMarker?.key)&&typeof eventMarker?.documentId==='string'&&eventMarker.key===historyMarker?.key&&eventMarker.documentId===historyMarker?.documentId:null,
      targetCount:targets.length,activeTargetCount:activeTargets.length,targetConnected:targets.length===1&&targets[0].isConnected,
      marker:document.documentElement.hasAttribute('data-media-patch-native-return'),
      originalCount:window.mediaNativeReturnMotion?.length||0,
      originalMarker:typeof original?.marker==='boolean'?original.marker:null,
      originalBehavior:['auto','smooth'].includes(original?.behavior)?original.behavior:null,lateInstalled:mediaRoutePinInstalled,lateInstall:mediaRoutePinInstallInfo,lexical:false};
     // Init scripts execute before the classic guide's lexical declarations.
     // A TDZ or absent binding must not affect native dispatch or the fixture.
     try{
      const pending=mediaPatchReturnDeparture,motion=mediaPatchReturnMotion,seq=guideViewSequence;
      const key=activeMediaVisit??pending?.visit??motion?.visit??historyMarker?.key;
      const saved=mediaVisits.get(key);
      const owner=value=>value?{visit:mediaRoutePinNum(value.visit),sequence:mediaRoutePinNum(value.sequence),
       fromExact:value.from===from,toExact:value.to===to,atFrom:location.href===value.from,atTo:location.href===value.to,
       targetExact:targets.length===1&&value.target===targets[0],targetConnected:value.target?.isConnected===true,
       claimed:value.claimed===true,restoring:value.restoring===true,sequenceExact:value.sequence===seq,
       markerExact:historyMarker?.key===value.visit,eventKeyExact:eventMarker?.key===value.visit}:null;
      Object.assign(row,{lexical:true,page:mediaRoutePinPage(currentPage),sequence:mediaRoutePinNum(seq),
       activeVisit:mediaRoutePinNum(activeMediaVisit),activeRoute:mediaRoutePinHash(activeMediaRouteHash),
       historyDocExact:historyMarker?.documentId===mediaDocumentId,eventDocExact:event?.type==='popstate'?eventMarker?.documentId===mediaDocumentId:null,
       savedKey:mediaRoutePinNum(key),savedPresent:!!saved,savedYFinite:Number.isFinite(saved?.y),savedY:mediaRoutePinNum(saved?.y),
       savedPointerTarget:targets.length===1&&saved?.referencePointerOpener===targets[0],savedKeyboardTarget:targets.length===1&&saved?.referenceOpener===targets[0],
       pending:owner(pending),motion:owner(motion)});
     }catch{}
     mediaRoutePinTrail.push(row);if(mediaRoutePinTrail.length>28)mediaRoutePinTrail.shift();
    }catch{}
   };
   window.mediaRoutePinTrace=mediaRoutePinTrail;
   window.mediaRoutePinSnapshot=mediaRoutePinSnapshot;
   window.mediaRoutePinInstall=()=>{
    if(mediaRoutePinInstalled)return;
    // The first existing state read follows actual Media readiness. At that
    // point the guide's own capture listener has already been registered.
    try{
     if(currentPage!=='media'||!Number.isInteger(guideViewSequence)||!document.querySelector('#page-media.active')||
       typeof mediaPatchReturnMotion==='undefined'||typeof mediaPatchReturnDeparture==='undefined')return;
     mediaRoutePinInstallInfo={t:mediaRoutePinNum(performance.now()),sequence:mediaRoutePinNum(guideViewSequence),page:mediaRoutePinPage(currentPage)};
    }catch{return;}
    mediaRoutePinInstalled=true;
    for(const type of ['popstate','hashchange']){
     window.addEventListener(type,event=>mediaRoutePinSnapshot('late-capture',event),{capture:true,passive:true});
     window.addEventListener(type,event=>mediaRoutePinSnapshot('late-bubble',event),{passive:true});
    }
    // Observe the same trusted native event in the app's capture phase,
    // after its earlier listener. No microtask, RAF or resampled marker.
    window.addEventListener('popstate',observeMediaNativeReturnMotion,{capture:true,passive:true});
   };
   for(const type of ['popstate','hashchange'])
    window.addEventListener(type,event=>mediaRoutePinSnapshot('init-capture',event),{capture:true,passive:true});
   const captureActivation=event=>{
    if(location.hash!=='#page=media'||!event.isTrusted||
      (event.type==='keydown'&&event.key!=='Enter'))return;
    const link=event.target.closest('#page-media.active .media-foot-links a');
    const hash=link?.getAttribute('href');
    if(!['#items','#page=p100'].includes(hash))return;
    window.mediaActivation={hash,y:scrollY,rails:[...document.querySelectorAll('#page-media.active .media-strip')].map(r=>r.scrollLeft)};
    mediaRoutePinTrail.length=0;mediaRoutePinSnapshot('activation',event,window.mediaActivation.y);
   };
   window.addEventListener('pointerdown',captureActivation,true);
   window.addEventListener('keydown',captureActivation,true);
   window.mediaNativeReturnMotion=[];
   const observeMediaNativeReturnMotion=event=>{
    if(!event.isTrusted||location.hash!=='#page=media'||!window.mediaActivation)return;
    if(window.mediaNativeReturnMotion.length>=4)return;
    window.mediaNativeReturnMotion.push({
     marker:document.documentElement.hasAttribute('data-media-patch-native-return'),
     behavior:getComputedStyle(document.documentElement).scrollBehavior
    });
    mediaRoutePinSnapshot('marker-capture-after-ready',event);
   };
   // Retain the early registration stage for diagnosis only; it must never
   // supply the strict marker/behavior assertion.
   window.addEventListener('popstate',event=>mediaRoutePinSnapshot('init-bubble',event),{passive:true});

   const original=Element.prototype.scrollIntoView;
   Element.prototype.scrollIntoView=function(options){
    if(this.id==='media-resources-title')window.referenceJumps.push(options);
    return original.call(this,options);
   };
  });
  if(width===390)await p.addInitScript(()=>{
   // Failure diagnostics only: retain a short passive event history for each
   // real reference-pointer round trip. No layout reads in event callbacks.
   const ring=[],calls=[];let recording=false,callSerial=0;
   const identity=element=>element?.getAttribute?.('href')||element?.id||element?.tagName||null;
   const record=event=>{
    if(event.type==='pointerdown'){
     const href=event.target.closest?.('#page-media.active .media-foot-links a')?.getAttribute('href');
     if(location.hash==='#page=media'&&event.isTrusted&&['#items','#page=p100'].includes(href)){
      ring.length=0;calls.length=0;recording=true;
     }
    }
    if(!recording||!['#page=media','#items','#page=p100'].includes(location.hash))return;
    const target=event.target;
    const nav=event.type==='popstate'||event.type==='hashchange'||event.type==='pointerdown'||event.type==='click';
    ring.push({type:event.type,t:performance.now(),trusted:event.isTrusted,hash:location.hash,
     y:scrollY,active:identity(document.activeElement),target:identity(target),
     ...(target?.matches?.('.media-strip')?{railX:target.scrollLeft}:{}),
     ...(nav?{entry:history.state?.mediaVisit||null}:{}),
     ...(event.type==='hashchange'?{oldHash:new URL(event.oldURL).hash}:{}),
     ...(target===visualViewport?{vvTop:visualViewport.offsetTop,vvY:visualViewport.pageTop,vvHeight:visualViewport.height}:{})});
    if(ring.length>64)ring.shift();
   };
   for(const type of ['pointerdown','click','popstate','hashchange','focusin','focusout','scroll'])
    window.addEventListener(type,record,{capture:true,passive:true});
   for(const type of ['scroll','resize'])visualViewport?.addEventListener(type,record,{passive:true});
   window.mediaBackScrollTrace=ring;
   window.mediaBackScrollCalls=calls;
   window.latePointerVerticalDrifts=[];
   const sequence=()=>{try{return guideViewSequence;}catch{return null;}};
   const snapshot=target=>({t:performance.now(),hash:location.hash,y:scrollY,
    x:target?.matches?.('.media-strip')?target.scrollLeft:null,active:identity(document.activeElement),
    entry:history.state?.mediaVisit||null,sequence:sequence()});
   const wrap=(owner,name,scope,accept)=>{
    const original=owner[name];
    owner[name]=function(...args){
     let sample=null;
     // Only record the exact active pointer round-trip; native dispatch and
     // native return/throw semantics are untouched, even if diagnostics fail.
     try{
      if(recording&&['#page=media','#items','#page=p100'].includes(location.hash)&&accept(this)){
       const arg=args.map(value=>value&&typeof value==='object'?
        {top:value.top,left:value.left,behavior:value.behavior,preventScroll:value.preventScroll}:value);
       sample={id:++callSerial,scope,method:name,arg,target:scope==='window'?null:
        this.getAttribute('aria-labelledby')||identity(this),before:snapshot(this)};
      }
     }catch{}
     try{return Reflect.apply(original,this,args);}
     finally{if(sample)try{
      sample.after=snapshot(this);calls.push(sample);if(calls.length>48)calls.shift();
     }catch{}}
    };
   };
   for(const name of ['scrollTo','scrollBy']){
    wrap(window,name,'window',()=>true);
    wrap(Element.prototype,name,'rail',el=>el?.matches?.('#page-media.active .media-strip'));
   }
   for(const name of ['focus','blur'])wrap(HTMLElement.prototype,name,'reference',
    el=>el?.matches?.('#page-media.active .media-foot-links a:is([href="#items"],[href="#page=p100"])'));
   window.addEventListener('hashchange',event=>{
    if(location.hash!=='#page=media'||!['#items','#page=p100'].includes(new URL(event.oldURL).hash))return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     const rail=document.querySelector('#page-media.active .media-strip[aria-labelledby="media-resources-title media-scrollable-region-label"]');
     if(!rail||rail.scrollLeft<100)return;
     rail.scrollTo({left:rail.scrollLeft-90,behavior:'instant'});
     window.latePointerRailScrolls++;
     const before=scrollY;
     // The native Back viewport can still be at the top on this frame.
     // Keep the original upward displacement whenever reachable; otherwise
     // use the same size real downward displacement only with native room.
     const scrolling=document.scrollingElement;
     const max=scrolling?scrolling.scrollHeight-scrolling.clientHeight:0,room=max-before;
     const direction=before>=120?-1:room>=120?1:0,target=direction?before+direction*120:null;
     if(direction)window.scrollTo({top:target,behavior:'instant'});
     window.latePointerVerticalDrifts.push({hash:new URL(event.oldURL).hash,before,after:scrollY,direction,target,max,room});
    }));
   });
  });
  const media=p.locator('#page-media.active');
  const jump=media.getByRole('button',{name:'Recent event & sources',exact:true});
  const heading=media.getByRole('heading',{name:'Developer panels & reference links',exact:true});
  const counts=()=>media.locator('.media-strip').evaluateAll(rr=>rr.map(r=>r.querySelectorAll(':scope > .media-card').length));
  const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const state=()=>p.evaluate(()=>{
   const sample={hash:location.hash,length:history.length,documentId:window.mediaTestDocumentId,y:scrollY,t:performance.now(),
   rails:[...document.querySelectorAll('#page-media .media-strip')].map(r=>r.scrollLeft),width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth};
   // First existing state read is after the guide Media view is ready.
   try{window.mediaRoutePinInstall();window.mediaRoutePinSnapshot('state-read',null,sample.y);}catch{}
   return sample;
  });
  async function exactExternal(container,name,url){
   const link=container.getByRole('link',{name,exact:true});
   assert.equal(await link.getAttribute('href'),url);
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.match(await link.getAttribute('rel'),/\bnoopener\b/);
  }
  await p.goto(base+'#page=media',{waitUntil:'domcontentloaded'});
  await media.waitFor();
  assert.deepEqual(await counts(),[9,23,4]);
  const mac=media.locator('#media-mac-client');
  await exactExternal(mac,'Path of Exile 2: Mac Client ↗','https://www.youtube.com/watch?v=0fK8QAPmvBI');
  await exactExternal(mac,'Official Mac requirements ↗','https://www.pathofexile.com/forum/view-thread/4022317');
  const music=media.getByRole('region',{name:'Listen to Path of Exile 2 music',exact:true});
  await exactExternal(music,'Listen on Spotify ↗','https://open.spotify.com/album/6QMawMNLCXSBigApUcdNOI');
  await exactExternal(music,'Tracklist and other platforms ↗','https://www.pathofexile.com/forum/view-thread/4019372');
  assert.match(await music.innerText(),/Tales of Oriath.*four-track/);
  assert.deepEqual(await media.getByRole('link',{name:'Patch notes on PoE2DB ↗',exact:true}).evaluateAll(es=>es.map(e=>e.getAttribute('href'))),[
   'https://poe2db.tw/us/Version_1.0.0#:~:text=Conquerors%20of%20Wraeclast%20League',
   'https://poe2db.tw/us/Version_1.0.0#:~:text=The%20Complete%20Six%2DAct%20Campaign',
   'https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Class%3A%20The%20Shadow'
  ]);
  assert.equal(await media.locator('[role=alert]').count(),0,'Media does not add a recurring warning');
  assert.equal(await jump.getAttribute('aria-controls'),'media-resources-title');
  assert.equal(await heading.getAttribute('tabindex'),'-1');
  if(mobile){
   await media.evaluate(async e=>{
    // Measure the actual hit box after the route entrance transform ends.
    await Promise.all(e.getAnimations().map(animation=>animation.finished));
   });
   const height=await jump.evaluate(e=>e.getBoundingClientRect().height);
   assert.ok(height>=44,`Media reference jump must have a native 44px hit box, got ${height}px`);
  }
  await media.locator('.media-strip').first().evaluate(r=>r.scrollLeft=256);
  await settle();const before=await state();
  assert.match(before.documentId,/^[0-9a-f-]{36}$/i);
  if(width===390)await jump.tap();else await jump.press('Enter');
  await p.waitForFunction(()=>document.activeElement?.id==='media-resources-title');
  await settle();
  const landing=await state();
  assert.ok(landing.y>before.y+200);
  assert.ok(landing.scrollWidth<=landing.width);
  assert.deepEqual([landing.hash,landing.length,landing.documentId,landing.rails],[before.hash,before.length,before.documentId,before.rails]);
  const box=await heading.evaluate(e=>{
   const r=e.getBoundingClientRect(),chrome=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return [r.top,r.bottom,chrome,innerHeight];
  });
  assert.ok(box[0]>box[2]&&box[1]<box[3],JSON.stringify(box));
  assert.deepEqual(await p.evaluate(()=>referenceJumps),[{block:'center',inline:'nearest',behavior:'instant'}]);
  const event=media.locator('#media-castle-event-24689');
  assert.equal(await event.count(),1);
  await exactExternal(event,'GGG’s event announcement ↗','https://pathofexile2.com/en/news/24689');
  assert.equal(await event.locator('time').getAttribute('datetime'),'2026-12-26T19:00:00Z');
  assert.match(await event.innerText(),/Weapons of Mass Corruption.*Dec 26, 1 p\.m\. Central/s);
  assert.equal(await event.locator('img,iframe,video').count(),0);
  assert.equal(await media.locator('a[href="https://pathofexile2.com/en/news/24689"]').count(),1);
  assert.ok((await event.innerText()).includes('In Conquerors of Wraeclast, GGG scheduled the weapon unlock for whoever controlled the featured Karui castle.'));
  const result=event.locator('#media-castle-event-result-30150');
  assert.ok((await result.innerText()).includes('GGG confirmed the Karui won control of the weapon. The Ezomyte-held Weylin Acropolis was destroyed, leaving a corruption zone with 100% monster effectiveness: tougher monsters, better rewards and more experience.'));
  await exactExternal(result,'GGG’s event result ↗','https://pathofexile2.com/community/post/30150');
  assert.equal(await media.locator('a[href="https://pathofexile2.com/community/post/30150"]').count(),1);
  assert.equal(await event.locator('a[href*="reddit.com"]').count(),0);
  await p.keyboard.press('Tab');
  const eventLink=event.getByRole('link',{name:'GGG’s event announcement ↗',exact:true});
  assert.equal(await eventLink.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')),true);
  if(mobile)assert.ok((await eventLink.boundingBox()).height>=44);
  await p.keyboard.press('Tab');
  const officialResult=result.getByRole('link',{name:'GGG’s event result ↗',exact:true});
  assert.equal(await officialResult.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')),true);
  assert.equal(await officialResult.getAttribute('rel'),'noopener noreferrer');
  if(mobile)assert.ok((await officialResult.boundingBox()).height>=44);
  const api=media.locator('#media-conquerors-api');
  for(const [label,url] of [
   ['GGG’s announcement ↗','https://pathofexile2.com/news/13210'],
   ['See raw castle data ↗','https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast']
  ]){
   await exactExternal(api,label,url);
   await p.keyboard.press('Tab');
   const link=api.getByRole('link',{name:label,exact:true});
   assert.equal(await link.evaluate(el=>el===document.activeElement),true,label+' is next after the reference jump');
  }
  const wallpapers=media.locator('#media-ggg-wallpapers');
  const wallpaper=wallpapers.getByRole('link',{name:'Get the wallpapers from GGG ↗',exact:true});
  await exactExternal(wallpapers,'Get the wallpapers from GGG ↗','https://pathofexile2.com/community/post/14762');
  assert.match(await wallpaper.getAttribute('rel'),/\bnoreferrer\b/);
  assert.match(await wallpapers.innerText(),/Acts 1–6 desktop wallpapers/);
  assert.equal(await wallpapers.locator('img,iframe,[download]').count(),0);
  await p.keyboard.press('Tab');
  assert.equal(await wallpaper.evaluate(el=>el===document.activeElement && el.matches(':focus-visible')),true);
  if(mobile) assert.ok((await wallpaper.boundingBox()).height>=44);
  const gallery=media.locator('#media-exilecon-behind-scenes');
  assert.equal(await gallery.count(),1);
  const photoLink=gallery.getByRole('link',{name:'See the photos on GGG’s site ↗',exact:true});
  await exactExternal(gallery,'See the photos on GGG’s site ↗','https://pathofexile2.com/news/19932');
  assert.equal(await gallery.locator('img,iframe,video').count(),0,'gallery links out without reusing photos');
  assert.equal(await media.locator('a[href="https://pathofexile2.com/news/19932"]').count(),1);
  await p.keyboard.press('Tab');
  assert.equal(await photoLink.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')),true);
  if(mobile)assert.ok((await photoLink.boundingBox()).height>=44);
  await p.keyboard.press('Tab');
  assert.equal(await media.locator('.media-strip').last().evaluate(el=>el===document.activeElement),true);
  assert.deepEqual(await state().then(x=>[x.hash,x.length,x.documentId,x.rails]),[landing.hash,landing.length,landing.documentId,landing.rails]);
  const card=media.locator('.media-card').filter({has:p.getByRole('link',{name:'Conquerors of Wraeclast on PoE2DB ↗',exact:true})});
  assert.equal(await card.getByRole('link',{name:'Conquerors of Wraeclast on PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/Conquerors_of_Wraeclast_league');
  assert.equal(await card.getByRole('link',{name:'Open Source Page ↗',exact:true}).count(),0);
  for(const [name,hash,view] of [
   ['Browse items →','#items','#page-search-roadmap.active'],
   ['1.x Patch History →','#page=p100','#page-p100.active']
  ]){
   const link=card.getByRole('link',{name,exact:true});
   assert.equal(await link.getAttribute('href'),hash);
   await link.scrollIntoViewIfNeeded();await settle();
   if(mobile)await link.tap();else await link.press('Enter');
   const destination=p.locator(view);await destination.waitFor();
   assert.equal((await state()).hash,hash);
   // Playwright's trusted tap/Enter can scroll before dispatch. Compare with the
   // reader's exact departure position, not the earlier automation sample.
   const position=await p.evaluate(()=>{const sample=window.mediaActivation;try{window.mediaRoutePinSnapshot('destination-ready');}catch{}return sample;});
   assert.equal(position?.hash,hash,'capture the exact activating trusted event');
   if(width===390&&hash==='#page=p100'){
    // The exact pointer departure must not start a smooth trip to the top
    // that can outlive the destination and compete with native Back.
    const motion=await p.evaluate(hash=>({
     y:scrollY,calls:window.mediaBackScrollCalls.filter(c=>c.scope==='window'&&c.method==='scrollTo'&&
      c.before.hash===hash&&c.arg[0]?.top===0).map(c=>({behavior:c.arg[0].behavior,after:c.after.y}))
    }),hash);
    assert.deepEqual(motion,{y:0,calls:[{behavior:'instant',after:0}]});
   }

   if(hash==='#items'){
    await destination.getByRole('combobox',{name:'Search item catalogue',exact:true}).fill('Bladed Spear');
    await destination.getByRole('button',{name:'Details for Bladed Spear',exact:true}).waitFor();
   }
   await p.goBack({waitUntil:'commit'});await media.waitFor();await settle();
   const back=await state();
   assert.equal(back.hash,'#page=media');
   assert.equal(back.documentId,before.documentId);
   try{
   if(width===390){
    const late=await p.evaluate(()=>({rails:window.latePointerRailScrolls,vertical:window.latePointerVerticalDrifts}));
    assert.equal(late.rails,hash==='#items'?1:2,'late rail motion is a tested condition');
    assert.equal(late.vertical.length,late.rails,'each late rail injection also displaced the viewport');
    const drift=late.vertical.at(-1);
    assert.equal(drift.hash,hash,'late vertical displacement belongs to this exact return');
    assert.ok(drift.direction===-1?drift.before>=120:drift.direction===1&&drift.before<120&&drift.room>=120,
     'native room for exact 120px late displacement: '+JSON.stringify(drift));
    assert.equal(drift.target,drift.before+drift.direction*120,'exact commanded distance and direction');
    assert.ok((drift.after-drift.before)*drift.direction>=100,'actual late vertical displacement toward the command: '+JSON.stringify(drift));
   }
   assert.ok(Math.abs(back.y-position.y)<=8,`Back restores Media document on ${hash} at ${width}px: expected ${position.y}, got ${back.y}`);
    const motion=await p.evaluate(()=>({returns:window.mediaNativeReturnMotion.slice(),
     marker:document.documentElement.hasAttribute('data-media-patch-native-return')}));
    assert.equal(motion.returns.length,hash==='#items'?1:2);
    assert.equal(motion.returns.at(-1).marker,hash==='#page=p100');
    if(hash==='#page=p100')assert.equal(motion.returns.at(-1).behavior,'auto');
    if(hash==='#items')assert.equal(motion.marker,false);
   }catch(error){
    let mediaRoutePinTimer;
    try{
     const trail=await Promise.race([p.evaluate(()=>window.mediaRoutePinTrace?.slice()||null),
      new Promise(done=>{mediaRoutePinTimer=setTimeout(()=>done(null),1000);})]);
     console.error('Media route ownership failure',JSON.stringify({engine,width,route:hash,trail}));
    }catch{console.error('Media route ownership diagnostic unavailable');}
    finally{if(mediaRoutePinTimer!==undefined)clearTimeout(mediaRoutePinTimer);}
    if(width===390)try{
     const diagnostic=await p.evaluate(async hash=>{
      const rect=e=>e?.getBoundingClientRect().toJSON()||null;
      const active=document.activeElement;
      const opener=[...document.querySelectorAll('#page-media.active .media-foot-links a')].find(e=>e.getAttribute('href')===hash);
      const bar=[...document.querySelectorAll('.mobile-bar,.top-chrome')].map(e=>({rect:rect(e),position:getComputedStyle(e).position}));
      const vv=window.visualViewport;
      const now={hash:location.hash,y:scrollY,t:performance.now(),length:history.length,
       entry:history.state?.mediaVisit||null,active:active?.getAttribute('href')||active?.id||active?.tagName,
       activeRect:rect(active),opener:rect(opener),card:rect(opener?.closest('.media-card')),
       rails:[...document.querySelectorAll('#page-media.active .media-strip')].map(e=>({x:e.scrollLeft,rect:rect(e)})),
       viewport:{width:innerWidth,height:innerHeight,offsetTop:vv?.offsetTop,pageTop:vv?.pageTop,visualHeight:vv?.height},
       bar,latePointerRailScrolls:window.latePointerRailScrolls};
      const atFailure={trace:window.mediaBackScrollTrace.slice(),calls:window.mediaBackScrollCalls.slice(),now};
      const frames=[];
      // Failure-only extra observations cannot change the immediate assertion.
      for(let i=0;i<4;i++){
       await new Promise(done=>requestAnimationFrame(done));
       frames.push({t:performance.now(),hash:location.hash,y:scrollY,
        active:document.activeElement?.getAttribute('href')||document.activeElement?.id||document.activeElement?.tagName,
        entry:history.state?.mediaVisit||null,sequence:typeof guideViewSequence==='number'?guideViewSequence:null,
        x:[...document.querySelectorAll('#page-media.active .media-strip')].map(e=>e.scrollLeft),
        vvY:window.visualViewport?.pageTop,vvTop:window.visualViewport?.offsetTop});
      }
      return {...atFailure,frames,afterFrames:{trace:window.mediaBackScrollTrace.slice(),calls:window.mediaBackScrollCalls.slice()}};
     },hash);
     console.error('Media Back vertical drift',JSON.stringify({engine,width,route:hash,position,back,diagnostic}));
    }catch(diagnosticError){console.error('Media Back diagnostic unavailable',String(diagnosticError));}
    throw error;
   }
   const railDrift=back.rails.map((left,i)=>left-position.rails[i]);
   if(railDrift.some(delta=>Math.abs(delta)>8)){
    const focused=await p.evaluate(()=>document.activeElement?.getAttribute('href')||document.activeElement?.tagName);
    await settle();
    console.error(JSON.stringify({engine,width,route:hash,from:position.rails,returned:back.rails,settled:(await state()).rails,focused}));
   }
   back.rails.forEach((x,i)=>assert.ok(Math.abs(x-position.rails[i])<=8,
    `Back restores rail ${i} on ${hash} at ${width}px: expected ${position.rails[i]}, got ${x}`));
  }
  assert.deepEqual(await counts(),[9,23,4]);
  await p.reload({waitUntil:'domcontentloaded'});await media.waitFor();
  const cold=await state();assert.equal(cold.hash,'#page=media');assert.match(cold.documentId,/^[0-9a-f-]{36}$/i);
  assert.notEqual(cold.documentId,before.documentId,'a full reload creates a different document witness');
  assert.deepEqual(await p.evaluate(()=>({marker:document.documentElement.hasAttribute('data-media-patch-native-return'),behavior:getComputedStyle(document.documentElement).scrollBehavior})),{marker:false,behavior:width===390?'smooth':'auto'});
  // A separate cold Home visit after the full Media regression. Link only: never fetch external map data.
  await p.goto(base,{waitUntil:'domcontentloaded'});
  const home=p.locator('#page-overview.active');await home.waitFor();
  const eventPanel=home.locator('section[aria-labelledby="home-castle-event-title"]');await eventPanel.waitFor();
  assert.equal(await eventPanel.getByRole('heading',{name:'Weapons of Mass Corruption',exact:true}).count(),1);
  assert.equal(await eventPanel.locator('time').getAttribute('datetime'),'2026-12-26T19:00:00Z');
  const homeMedia=eventPanel.getByRole('link',{name:'Event details in Media →',exact:true});
  assert.equal(await homeMedia.getAttribute('href'),'#media-castle-event-24689');
  assert.ok((await eventPanel.innerText()).includes('GGG’s scheduled weapon unlock. GGG confirmed the Karui won control of the weapon. Weylin Acropolis was destroyed, leaving a corruption zone with 100% monster effectiveness: tougher monsters, better rewards and more experience.'));
  assert.equal(await eventPanel.locator('#home-weapon-event-art + figcaption').innerText(),'Original illustration · not an in-game screenshot');
  assert.equal(await eventPanel.locator('a[href*="reddit.com"]').count(),0);
  const atlas=eventPanel.getByRole('link',{name:'Open War Atlas →',exact:true});
  assert.equal(await atlas.count(),1);
  assert.equal(await atlas.getAttribute('id'),'home-war-atlas');
  assert.equal(await atlas.getAttribute('href'),'./war-atlas/');
  assert.equal(await atlas.getAttribute('target'),null);
  assert.equal(await eventPanel.locator('[aria-labelledby="home-war-atlas-title"] a').count(),1);
  assert.equal(await home.locator('#home-war-atlas-link,a[href="https://exilenexus.com/poe2/conquerors"]').count(),0);
  // These exact original same-origin banners are deliberately visible; no third-party embed or copied screenshot.
  assert.equal(await eventPanel.locator('iframe,video,script,object,embed').count(),0);
  assert.equal(await eventPanel.locator('img').count(),2);
  for(const [id,path,alt] of [
   ['home-weapon-event-art','assets/home-illustrations/weapons-of-mass-corruption.162ccfbf10f318d277237daece230fb20589f88234be1f11928de8ca246eb088.svg','Original illustration of a dark fortress overlooking a glowing corruption fissure'],
   ['home-war-atlas-art','assets/home-illustrations/war-atlas.4be6f5d7c25dcf30e57ed5b83eb7e9dc368d0a6cc7fa095df541ab865c8d53b6.svg','Original schematic illustration of map contours, a river and colorful fortress markers']
  ]){
   const image=eventPanel.locator('#'+id);await image.scrollIntoViewIfNeeded();
   // Lazy SVG source selection is asynchronous after Home mounts. Require the actual current image
   // to load from its exact immutable URL before asking the native decoder to confirm it.
   const ready=await p.waitForFunction(({id,url,relative})=>{
    const el=document.querySelector('#page-overview.active #'+id);
    return el instanceof HTMLImageElement&&el.isConnected&&el.getAttribute('src')===relative&&el.currentSrc===url&&el.complete&&el.naturalWidth===1200&&el.naturalHeight===600;
   },{id,url:base+path,relative:'./'+path});
   assert.equal(await ready.jsonValue(),true);await ready.dispose();
   const witness=await image.evaluate(async (el,{id,url,relative})=>{
    const selector='#page-overview.active #'+id;
    const same=()=>el instanceof HTMLImageElement&&el.isConnected&&document.querySelector(selector)===el&&el.getAttribute('src')===relative&&el.currentSrc===url&&el.complete&&el.naturalWidth===1200&&el.naturalHeight===600;
    const state=()=>({connected:el.isConnected,sameNode:document.querySelector(selector)===el,currentSrc:el.currentSrc,complete:el.complete,width:el.naturalWidth,height:el.naturalHeight});
    await new Promise(requestAnimationFrame);
    const before=state();
    if(!same())throw Error('Home illustration not ready '+id+': '+JSON.stringify(before));
    try{await el.decode()}catch(e){throw Error('Home illustration native decode '+id+': '+JSON.stringify({name:e.name,message:e.message,before,after:state()}));}
    if(!same())throw Error('Home illustration changed during decode '+id+': '+JSON.stringify({before,after:state()}));
    const r=el.getBoundingClientRect();const c=el.closest('.home-event-art-card').getBoundingClientRect();
    return {dimensions:[el.currentSrc,el.naturalWidth,el.naturalHeight],layout:r.width>=220&&r.height>=100&&r.left>=c.left-1&&r.right<=c.right+1&&r.right<=innerWidth+1};
   },{id,url:base+path,relative:'./'+path});
   assert.equal(await image.getAttribute('src'),'./'+path);
   assert.equal(await image.getAttribute('alt'),alt);
   assert.deepEqual(witness.dimensions,[base+path,1200,600]);
   assert.ok(witness.layout,id+' responsive layout');
  }
  assert.equal(await eventPanel.locator('#home-war-atlas').getAttribute('href'),'./war-atlas/');
  assert.equal(await eventPanel.getByRole('heading',{name:'War Atlas',exact:true}).count(),1);
  await homeMedia.focus();await p.keyboard.press('Tab');
  assert.equal(await atlas.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')),true);
  await settle();
  assert.ok(await atlas.evaluate(el=>{const r=el.getBoundingClientRect(),card=el.closest('section').getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=card.left&&r.right<=card.right&&document.documentElement.scrollWidth<=innerWidth+1}));
  // The Home event card must open the event itself, not the trailer gallery.
  const eventHash='#media-castle-event-24689';
  const eventTitle=media.locator('#media-castle-event-title');
  const reachable=el=>{
   const top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   const fragments=[...el.getClientRects()].filter(r=>r.width&&r.height);
   return fragments.length>0&&fragments.every(r=>r.top>=top-.5&&r.bottom<=innerHeight+.5&&
    el.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)));
  };
  const assertHomeEventTarget=async phase=>{
   const witness=await homeMedia.evaluate(el=>{
    const rects=[...el.getClientRects()].filter(r=>r.width&&r.height);
    const r=el.getBoundingClientRect(),card=el.closest('.home-event-art-card').getBoundingClientRect();
    const top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
     .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    return {viewport:[innerWidth,innerHeight],fragments:rects.length,rect:[r.left,r.top,r.width,r.height],top,
     hit:hit?.id||hit?.tagName||null,inside:el.contains(hit),bounds:r.left>=card.left-.5&&r.right<=card.right+.5&&r.left>=0&&r.right<=innerWidth+.5,
     visible:r.top>=top-.5&&r.bottom<=innerHeight+.5,documentWidth:document.documentElement.scrollWidth};
   });
   assert.ok(witness.fragments===1&&witness.rect[2]>=44&&witness.rect[3]>=44&&witness.inside&&witness.bounds&&
    witness.visible&&witness.documentWidth<=witness.viewport[0]+1,phase+' exact Home event click target '+JSON.stringify(witness));
  };
  const assertEventLanding=async(phase)=>{
   const assertReachable=async(locator,label)=>{
    if(await locator.evaluate(reachable))return;
    const geometry=await locator.evaluate(el=>{
     const rect=[...el.getClientRects()].map(r=>{
      const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
      return {box:[r.left,r.top,r.right,r.bottom],hit:hit?.id||hit?.tagName||null};
     });
     return {rect,y:scrollY,viewport:[innerWidth,innerHeight],visualViewport:window.visualViewport&&[visualViewport.offsetTop,visualViewport.height],
      focus:document.activeElement?.id,hash:location.hash,header:[...document.querySelectorAll('.mobile-bar,.top-chrome')].map(n=>[n.getBoundingClientRect().bottom,getComputedStyle(n).position]),
      motion:getComputedStyle(document.documentElement).scrollBehavior,scope:document.documentElement.hasAttribute('data-home-event-native-forward'),pointerScope:document.documentElement.hasAttribute('data-home-event-pointer-arrival'),trace:window.eventForwardTrace||[],pointerTrace:window.eventPointerTrace||[],pointerMotion:window.eventPointerMotion||[]};
    });
    assert.fail(label+' '+JSON.stringify({engine,width,phase,geometry}));
   };
   await eventTitle.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='media-castle-event-title');
   await settle();
   assert.equal(new URL(p.url()).hash,eventHash);
   assert.equal(await eventTitle.innerText(),'Weapons of Mass Corruption');
   await assertReachable(eventTitle,'event title is actually visible and hit-testable');
   await assertReachable(event.locator('time'),'event start time is visible');
   await assertReachable(eventLink,'official event source is visible');
   assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute('data-home-event-native-forward')),false,'native Forward motion scope does not persist');
   assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute('data-home-event-pointer-arrival')),false,'pointer arrival motion scope does not persist');
  };
  await homeMedia.focus();await settle();
  await assertHomeEventTarget("before Enter");
  const departure=await state();
  await homeMedia.press('Enter');await assertEventLanding('Enter');
  assert.equal((await state()).length,departure.length+1,'one keyboard history entry');
  await p.keyboard.press('Tab');assert.equal(await eventLink.evaluate(el=>el===document.activeElement),true);
  await p.goBack({waitUntil:'commit'});await home.waitFor();
  await p.waitForFunction(()=>document.activeElement?.id==='home-castle-event-media');await settle();
  assert.equal((await state()).hash,departure.hash);
  assert.equal((await state()).documentId,departure.documentId);
  assert.ok(await homeMedia.evaluate(reachable),'keyboard Back restores the exact visible Home opener');
  await assertHomeEventTarget('keyboard Back');
  // Record passive, bounded event/geometry evidence only on this exact
  // native traversal. Do not change its history action or settling window.
  await p.evaluate(()=>{
   const trace=window.eventForwardTrace=[];
   const sample=type=>{
    const title=document.getElementById('media-castle-event-title'),r=title?.getBoundingClientRect();
    trace.push({type,t:Math.round(performance.now()),hash:location.hash,y:scrollY,focus:document.activeElement?.id,
     title:r&&[r.top,r.bottom],motion:getComputedStyle(document.documentElement).scrollBehavior,
     scope:document.documentElement.hasAttribute('data-home-event-native-forward'),
     sticky:document.querySelector('.mobile-bar')?.getBoundingClientRect().bottom,
     arrival:history.state?.rolloutArrival?.key});
    if(trace.length>64)trace.shift();
   };
   for(const type of ['popstate','hashchange','scroll','focusin','resize'])
    window.addEventListener(type,()=>sample(type),{capture:true,passive:true});
   sample('before Forward');
  });
  await p.goForward({waitUntil:'commit'});await assertEventLanding('Forward');
  assert.ok(await p.evaluate(()=>eventForwardTrace.some(x=>x.type==='popstate'&&x.scope&&x.motion==='auto')),'exact native Forward takes the transient instant-motion scope');
  await p.reload({waitUntil:'domcontentloaded'});await assertEventLanding('reload');
  assert.notEqual((await state()).documentId,departure.documentId,'direct event reload has a fresh document');
  await p.goto(base,{waitUntil:'domcontentloaded'});await home.waitFor();
  const pointerDeparture=await state();
  await p.evaluate(({forceLate})=>{
   window.eventPointerTrace=[];
   const motion=window.eventPointerMotion=[];
   const sample=type=>{
    const title=document.getElementById('media-castle-event-title'),r=title?.getBoundingClientRect();
    motion.push({type,t:Math.round(performance.now()),hash:location.hash,y:scrollY,focus:document.activeElement?.id,title:r&&[r.top,r.bottom],scope:document.documentElement.hasAttribute('data-home-event-pointer-arrival'),motion:getComputedStyle(document.documentElement).scrollBehavior});
    if(motion.length>64)motion.shift();
   };
   for(const type of ['scroll','focusin','hashchange','pointerdown','touchstart'])
    window.addEventListener(type,()=>sample(type),{capture:true,passive:true});
   sample('before pointer');
   window.addEventListener('click',event=>{
    if(!event.target.closest?.('#home-castle-event-media[href="#media-castle-event-24689"]'))return;
    window.eventPointerTrace.push({type:'click',trusted:event.isTrusted,detail:event.detail,prevented:event.defaultPrevented,hash:location.hash,length:history.length,scope:document.documentElement.hasAttribute('data-home-event-pointer-arrival'),motion:getComputedStyle(document.documentElement).scrollBehavior});
   },{once:true});
   if(forceLate){const lateTitle=event=>{
    const title=event.target;
    if(title.id!=='media-castle-event-title')return;
    document.removeEventListener('focusin',lateTitle);
    // Reproduce a first-paint native adjustment and then the original late
    // native scroll, both before the app's exact guarded correction.
    const displace=(type,offset)=>{
     if(document.activeElement!==title||location.hash!=='#media-castle-event-24689')return;
     const edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
      .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     const before=title.getBoundingClientRect().top;
     window.scrollBy({top:before-edge+offset,behavior:'instant'});
     window.eventPointerTrace.push({type,before,after:title.getBoundingClientRect().top,edge,scope:document.documentElement.hasAttribute('data-home-event-pointer-arrival'),motion:getComputedStyle(document.documentElement).scrollBehavior});
    };
    requestAnimationFrame(()=>{
     displace('early-displacement',14);
     requestAnimationFrame(()=>displace('late-displacement',28));
    });
   };document.addEventListener('focusin',lateTitle);}
  },{forceLate:width===390});
  if(mobile)await homeMedia.tap();else await homeMedia.click();
  await assertEventLanding('pointer');
  const pointerArrival=await state();
  assert.equal(pointerArrival.documentId,pointerDeparture.documentId);
  assert.equal(pointerArrival.length,pointerDeparture.length+1,'one ordinary pointer history entry');
  const pointerTrace=await p.evaluate(()=>window.eventPointerTrace);
  const pointerClick=pointerTrace.find(x=>x.type==='click');
  assert.ok(pointerClick?.trusted&&pointerClick.detail>0&&pointerClick.prevented,JSON.stringify(pointerTrace));
  assert.equal(pointerClick.hash,eventHash);assert.equal(pointerClick.length,pointerArrival.length);
  assert.ok(pointerClick.scope&&pointerClick.motion==='auto',JSON.stringify(pointerTrace));
  if(width===390){
   const early=pointerTrace.find(x=>x.type==='early-displacement');
   assert.ok(early&&early.after<early.edge-.5&&early.scope&&early.motion==='auto',JSON.stringify(pointerTrace));
   const late=pointerTrace.find(x=>x.type==='late-displacement');
   assert.ok(late&&late.before>=late.edge+4&&late.after<late.edge-.5&&late.scope&&late.motion==='auto',JSON.stringify(pointerTrace));
  }
  assert.equal(await p.evaluate(()=>history.state?.rolloutArrival?.to===location.hash),false,'pointer link does not take keyboard ownership');
  // The public 1363×936 desktop previously split the event link into two fragments.
  // Reuse the existing desktop browser, retaining the original 1440 and 390 journeys.
  if(width===1440){
   await p.setViewportSize({width:1363,height:936});
   await p.goto(base,{waitUntil:'domcontentloaded'});await home.waitFor();
   await homeMedia.scrollIntoViewIfNeeded();await settle();
   await assertHomeEventTarget('1363 desktop before pointer');
   const exactDeparture=await state();
   await homeMedia.click();await assertEventLanding('pointer-1363');
   const exactArrival=await state();
   assert.equal(exactArrival.documentId,exactDeparture.documentId);
   assert.equal(exactArrival.length,exactDeparture.length+1);
   assert.equal(await p.evaluate(()=>history.state?.rolloutArrival?.to===location.hash),false);
   await p.goBack({waitUntil:'commit'});await home.waitFor();
   assert.equal((await state()).documentId,exactDeparture.documentId);
   assert.equal((await state()).hash,exactDeparture.hash);
  }
  console.log('PASS',engine,width,'exact Mac/EP links, 36 cards, focused instant Media Jump, native Back from catalogue and History, exact Home event route');
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
