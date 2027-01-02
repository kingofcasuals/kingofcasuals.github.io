'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,844],[667,375],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700&&e!=='firefox',reducedMotion:'reduce'});p.setDefaultTimeout(16000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=p100');
  const page=p.locator('#page-p100.active'),start=page.locator('#history-search-jump');
  const latest=page.locator('#history-101-hotfix10-jump'),prior9=page.locator('#history-101-hotfix9-jump'),prior8=page.locator('#history-101-hotfix8-jump'),prior7=page.locator('#history-101-hotfix7-jump'),prior6=page.locator('#history-101-hotfix6-jump'),prior5=page.locator('#history-101-hotfix5-jump'),prior4=page.locator('#history-101-hotfix4-jump'),prior3=page.locator('#history-101-hotfix3-jump'),prior2=page.locator('#history-101-hotfix2-jump'),prior101=page.locator('#history-101-hotfix-jump'),patch=page.locator('#history-current-patch-jump'),hotfix=page.locator('#history-latest-hotfix-jump'),previousPatch=page.locator('#history-100c-patch-jump');
  const earlier=page.locator('#history-earlier-101-hotfixes'),earlierSummary=earlier.locator(':scope > summary');
  const olderLinks=[prior9,prior8,prior7,prior6,prior5,prior4,prior3,prior2,prior101];
  const focus=locator=>locator.evaluate(el=>el===document.activeElement);
  const hit=locator=>locator.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
  await start.waitFor();await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  await start.focus();await p.keyboard.press('Tab');assert.equal(await focus(latest),true);
  assert.ok(await latest.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.equal(await earlier.evaluate(el=>el.open),false);
  assert.equal(await page.locator(':scope > nav.history-upcoming-actions > a').count(),4);
  assert.equal(await page.locator('#history-hotfix-101-39171').isVisible(),true);
  assert.equal(await page.locator('#history-hotfix-101-36526').isVisible(),false);
  assert.equal(await page.locator('#history-patch-101-24252').isVisible(),true);
  // A closed native details can retain descendant ClientRects in Firefox.
  // Require actual hidden/non-hittable descendants and compact occupied space.
  const noClosedHit=el=>{
   const group=el.closest('#history-earlier-101-hotfixes');
   if(!group||group.open||el.closest('details')!==group)return false;
   return [...el.getClientRects()].every(r=>{
    const left=Math.max(0,r.left),right=Math.min(innerWidth,r.right),top=Math.max(0,r.top),bottom=Math.min(innerHeight,r.bottom);
    if(!(right>left&&bottom>top))return true;
    return !el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2));
   });
  };
  for(const link of olderLinks){
   assert.equal(await link.count(),1);assert.equal(await link.isVisible(),false);
   assert.ok(await link.evaluate(el=>el.parentElement.matches('nav.history-upcoming-actions')&&el.parentElement.parentElement.id==='history-earlier-101-hotfixes'));
   assert.ok(await link.evaluate(noClosedHit));
  }
  const sections=earlier.locator(':scope > section');
  assert.equal(await sections.count(),9);
  for(const section of await sections.all()){
   assert.equal(await section.isVisible(),false);assert.ok(await section.evaluate(noClosedHit));
  }
  const collapsed=await earlier.evaluate(group=>{
   const summary=group.querySelector(':scope > summary'),s=getComputedStyle(group),t=getComputedStyle(summary);
   const px=x=>parseFloat(x)||0;
   const expected=summary.getBoundingClientRect().height+px(s.borderTopWidth)+px(s.borderBottomWidth)+px(s.paddingTop)+px(s.paddingBottom)+px(t.marginTop)+px(t.marginBottom);
   return {actual:group.getBoundingClientRect().height,expected,open:group.open};
  });
  assert.equal(collapsed.open,false);
  assert.ok(collapsed.expected>=44&&Math.abs(collapsed.actual-collapsed.expected)<=1,JSON.stringify(collapsed));
  await p.keyboard.press('Tab');assert.equal(await focus(patch),true);
  await earlierSummary.scrollIntoViewIfNeeded();await earlierSummary.focus();
  assert.ok(await earlierSummary.evaluate(el=>el.getBoundingClientRect().height>=44));assert.ok(await hit(earlierSummary));
  // A real Tab skips the entire closed group, not just a synthetic rect check.
  const nextCurrentSource=page.locator(':scope > section[aria-labelledby="history-patch-101-24252"] a[href="https://pathofexile2.com/community/post/24252"]');
  assert.equal(await nextCurrentSource.count(),1);assert.equal(await nextCurrentSource.isVisible(),true);
  await p.keyboard.press('Tab');assert.equal(await focus(nextCurrentSource),true);
  await p.keyboard.press('Shift+Tab');assert.equal(await focus(earlierSummary),true);
  assert.equal(await earlier.evaluate(el=>el.open),false);assert.ok(await hit(earlierSummary));
  await p.keyboard.press('Enter');assert.equal(await earlier.evaluate(el=>el.open),true);
  await p.keyboard.press('Tab');assert.equal(await focus(prior9),true);assert.ok(await hit(prior9));assert.ok(await prior9.evaluate(el=>el.getBoundingClientRect().height>=44));
  await p.keyboard.press('Tab');assert.equal(await focus(prior8),true);assert.ok(await hit(prior8));
  assert.ok(await prior8.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior7.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior6.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior5.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior4.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior3.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior2.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await prior101.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await patch.evaluate(el=>el.getBoundingClientRect().height>=44));
  assert.ok(await hotfix.evaluate(el=>el.getBoundingClientRect().height>=44));
  for(const [link,hash] of [[latest,'#history-hotfix-101-39171'],[prior9,'#history-hotfix-101-36526'],[prior8,'#history-hotfix-101-35082'],[prior7,'#history-hotfix-101-33665'],[prior6,'#history-hotfix-101-33477'],[prior5,'#history-hotfix-101-26966'],[prior4,'#history-hotfix-101-25389'],[prior3,'#history-hotfix-101-25208'],[prior2,'#history-hotfix-101-24659'],[prior101,'#history-hotfix-101-24401'],[patch,'#history-patch-101-24252'],[hotfix,'#history-hotfix-100c-15409'],[previousPatch,'#history-patch-100c-12865']]){
   const dest=page.locator(hash);
   assert.equal(await link.getAttribute('href'),hash);
   const openerId=await link.getAttribute('id');
   const remaining=deadline=>{const ms=Math.floor(deadline-performance.now());assert.ok(ms>0,'History shortcut readiness deadline '+hash);return ms;};
   const bounded=async (task,ms)=>{
    let timer;
    try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('History shortcut observation deadline '+hash)),ms);})]);}
    finally{clearTimeout(timer);}
   };
   const paintWithin=deadline=>bounded(p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))),remaining(deadline));
   const geometry=()=>p.evaluate(id=>{
    const el=document.getElementById(id),r=el?.getBoundingClientRect(),vv=window.visualViewport;
    const label=n=>n&&({tag:n.tagName||null,id:n.id||null,cls:String(n.className||'').slice(0,120)});
    const rect=b=>b&&({top:b.top,bottom:b.bottom,left:b.left,right:b.right,width:b.width,height:b.height});
    const target=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),ancestors=[];
    for(let n=target;n&&ancestors.length<6;n=n.parentElement)ancestors.push(label(n));
    const marker=m=>m&&({key:m.key,page:m.page??null,from:m.from??null,to:m.to??null,openerId:m.openerId??null,y:m.y??null});
    return {hash:location.hash,y:scrollY,rect:rect(r),focus:document.activeElement===el,active:label(document.activeElement),
     hit:!!r&&r.top>=0&&r.bottom<=innerHeight&&el.contains(target),ancestors,
     viewport:[innerWidth,innerHeight],visual:[vv?.offsetTop,vv?.offsetLeft,vv?.height,vv?.width,vv?.scale],
     sticky:[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>({node:label(n),rect:rect(n.getBoundingClientRect())})),
     origin:marker(history.state?.rolloutOrigin),arrival:marker(history.state?.rolloutArrival)};
   },openerId);
   let before=null,stage='origin';
   try{
    await link.focus();
    const originDeadline=performance.now()+16000;
    await paintWithin(originDeadline);
    before=await bounded(geometry(),remaining(originDeadline));
    assert.ok(before.focus&&before.hit&&before.hash==='#page=p100',JSON.stringify({width,height,hash,before}));
    stage='destination';
    await p.keyboard.press('Enter');
    await p.waitForFunction(id=>document.activeElement?.id===id,hash.slice(1));
    assert.ok(await hit(dest),hash);
    assert.equal(new URL(p.url()).hash,hash);
    if(link===prior8){
     await earlierSummary.press('Enter');assert.equal(await earlier.evaluate(el=>el.open),false);
     assert.equal(await link.isVisible(),false);
    }
    stage='back';
    await p.goBack();
    // The original focus wait and the existing two-frame restore share one
    // 16-second deadline. A genuinely obscured returned link still fails.
    const returnDeadline=performance.now()+16000;
    await p.waitForFunction(id=>document.activeElement?.id===id,openerId,{timeout:remaining(returnDeadline)});
    assert.equal(new URL(p.url()).hash,'#page=p100');
    await paintWithin(returnDeadline);
    await p.waitForFunction(id=>{
     const el=document.getElementById(id),r=el?.getBoundingClientRect();
     return location.hash==='#page=p100'&&document.activeElement===el&&r&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },openerId,{timeout:remaining(returnDeadline)});
    assert.ok(await hit(link),hash);
    if(olderLinks.includes(link))assert.equal(await earlier.evaluate(el=>el.open),true);
    if(link===prior8){
     // Revisit the exact old heading and return to the same opener once more.
     await p.goForward();await p.waitForFunction(id=>document.activeElement?.id===id,hash.slice(1));
     assert.equal(new URL(p.url()).hash,hash);assert.ok(await hit(dest),hash);
     await p.goBack();
     const secondReturnDeadline=performance.now()+16000;
     await p.waitForFunction(id=>document.activeElement?.id===id,openerId,{timeout:remaining(secondReturnDeadline)});
     assert.equal(new URL(p.url()).hash,'#page=p100');await paintWithin(secondReturnDeadline);
     await p.waitForFunction(id=>{const el=document.getElementById(id),r=el?.getBoundingClientRect();return location.hash==='#page=p100'&&document.activeElement===el&&r&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},openerId,{timeout:remaining(secondReturnDeadline)});
     assert.ok(await hit(link),hash);assert.equal(await earlier.evaluate(el=>el.open),true);
    }
   }catch(error){
    try{
     const after=await bounded(geometry(),1000);
     console.error('History shortcut native geometry failure',JSON.stringify({engine:e,width,height,hash,stage,before,after}));
    }catch(diagnosticError){console.error('History shortcut diagnostic unavailable',String(diagnosticError.message).slice(0,160));}
    throw error;
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.goto(base+'#history-hotfix-101-39171');
  await p.locator('#history-hotfix-101-39171').waitFor();assert.equal(await p.locator('#history-hotfix-101-39171').innerText(),'1.0.1 Hotfix 10');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-39171"] a[href="https://pathofexile2.com/community/post/39171"]').count(),1);
  await p.goto(base+'#history-hotfix-101-36526');
  await p.locator('#history-hotfix-101-36526').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-36526').innerText(),'1.0.1 Hotfix 9');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-36526"] a[href="https://pathofexile2.com/community/post/36526"]').count(),1);
  await earlierSummary.press('Enter');assert.equal(await earlier.evaluate(el=>el.open),false);
  await p.goto(base+'#history-hotfix-101-35082');
  await p.locator('#history-hotfix-101-35082').waitFor();
  await p.waitForFunction(id=>document.activeElement?.id===id,'history-hotfix-101-35082');
  assert.equal(await earlier.evaluate(el=>el.open),true);assert.ok(await hit(p.locator('#history-hotfix-101-35082')));
  if(width===320){
   // Same existing page, fresh document and deferred History at the exact old hash.
   await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='200%';},{once:true}));
   await p.reload({waitUntil:'commit'});
   await p.waitForFunction(id=>document.activeElement?.id===id,'history-hotfix-101-35082');
   assert.equal(await p.evaluate(()=>document.documentElement.style.fontSize),'200%');
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(new URL(p.url()).hash,'#history-hotfix-101-35082');
   assert.equal(await earlier.evaluate(el=>el.open),true);assert.ok(await hit(p.locator('#history-hotfix-101-35082')));
  }
  assert.equal(await p.locator('#history-hotfix-101-35082').innerText(),'1.0.1 Hotfix 8');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-35082"] a[href="https://pathofexile2.com/community/post/35082"]').count(),1);
  assert.deepEqual(await p.locator('section[aria-labelledby="history-hotfix-101-35082"] [data-hotfix8-entry]').evaluateAll(es=>es.map(e=>e.dataset.hotfix8Entry)),["p101-hf8-sevira-first-kill-level","p101-hf8-oriana-eldra-fight-damage","p101-hf8-augment-stash-search","p101-hf8-dreamers-wrath-controller-set","p101-hf8-controller-gemcutting-popups","p101-hf8-disabled-skills-weapon-sets"]);
  await p.goto(base+'#history-hotfix-101-33665');
  await p.locator('#history-hotfix-101-33665').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-33665').innerText(),'1.0.1 Hotfix 7');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-33665"] a[href="https://pathofexile2.com/community/post/33665"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-33665"] [data-hotfix7-entry="p101-hf7-zalatl-s-ire-login-crash"]').count(),1);
  await p.goto(base+'#history-hotfix-101-33477');
  await p.locator('#history-hotfix-101-33477').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-33477').innerText(),'1.0.1 Hotfix 6');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-33477"] a[href="https://pathofexile2.com/community/post/33477"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-33477"] [data-hotfix6-entry="p101-hf6-ritual-couch-coop-reroll"]').count(),1);
  await p.goto(base+'#history-hotfix-101-26966');
  await p.locator('#history-hotfix-101-26966').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-26966').innerText(),'1.0.1 Hotfix 5');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-26966"] a[href="https://pathofexile2.com/community/post/26966"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-26966"] [data-hotfix5-entry]').count(),1);
  await p.goto(base+'#history-hotfix-101-25389');
  await p.locator('#history-hotfix-101-25389').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-25389').innerText(),'1.0.1 Hotfix 4');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25389"] a[href="https://pathofexile2.com/community/post/25389"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25389"] [data-hotfix4-entry]').count(),2);
  await p.goto(base+'#history-hotfix-101-25208');
  await p.locator('#history-hotfix-101-25208').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-25208').innerText(),'1.0.1 Hotfix 3');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25208"] a[href="https://pathofexile2.com/community/post/25208"]').count(),1);
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-25208"] [data-hotfix3-entry]').count(),13);
  await p.goto(base+'#history-hotfix-101-24659');
  await p.locator('#history-hotfix-101-24659').waitFor();
  assert.equal(await p.locator('#history-hotfix-101-24659').innerText(),'1.0.1 Hotfix 2');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-24659"] a[href="https://pathofexile2.com/community/post/24659"]').count(),1);
  await earlierSummary.press('Enter');assert.equal(await earlier.evaluate(el=>el.open),false);
  await p.goto(base+'#history-hotfix-101-24401');
  await p.locator('#history-hotfix-101-24401').waitFor();
  await p.waitForFunction(id=>document.activeElement?.id===id,'history-hotfix-101-24401');
  assert.equal(await earlier.evaluate(el=>el.open),true);assert.ok(await hit(p.locator('#history-hotfix-101-24401')));
  if(width===1920){
   // Same existing page, fresh document and deferred History at the exact old hash.
   await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='200%';},{once:true}));
   await p.reload({waitUntil:'commit'});
   await p.waitForFunction(id=>document.activeElement?.id===id,'history-hotfix-101-24401');
   assert.equal(await p.evaluate(()=>document.documentElement.style.fontSize),'200%');
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(new URL(p.url()).hash,'#history-hotfix-101-24401');
   assert.equal(await earlier.evaluate(el=>el.open),true);assert.ok(await hit(p.locator('#history-hotfix-101-24401')));
  }
  assert.equal(await p.locator('#history-hotfix-101-24401').innerText(),'1.0.1 Hotfix');
  assert.equal(await p.locator('section[aria-labelledby="history-hotfix-101-24401"] a[href="https://pathofexile2.com/community/post/24401"]').count(),1);
  await p.goto(base+'#history-patch-100c-12865');
  await p.locator('#history-patch-100c-12865').waitFor();
  assert.equal(await p.locator('#history-patch-100c-12865').innerText(),'1.0.0c patch notes');
  await p.goto(base+'#history-patch-101-24252');
  const atlas=page.locator('#history-101-general-2'),atlasSummary=atlas.locator('summary');
  await atlasSummary.waitFor();await atlasSummary.focus();await p.keyboard.press('Enter');
  const status=atlas.locator('#history-secrets-hotfix5-link');
  await status.waitFor({state:'visible'});
  assert.match(await atlas.innerText(),/each Terraforming Research Room obtained from defeating the Architect permits one additional Restricted Room placement/);
  assert.match(await atlas.innerText(),/This extra placement effect is temporarily disabled/);
  assert.equal(await status.getAttribute('href'),'#history-hotfix-101-26966');
  const paint=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const statusGeometry=()=>status.evaluate(el=>{
   const rs=[...el.getClientRects()].filter(r=>r.width>0&&r.height>0);
   const vv=window.visualViewport,sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
   const fragments=rs.map(r=>{const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,hit:el.contains(hit),hitElement:hit?.tagName,hitId:hit?.id,hitClass:String(hit?.className||'')};});
   return {ok:rs.length>0&&fragments.every(r=>r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1&&r.hit),fragments,scrollY:scrollY,viewport:[innerWidth,innerHeight],visual:[vv?.offsetTop,vv?.height,vv?.width],sticky:sticky.map(n=>({cls:n.className,top:n.getBoundingClientRect().top,bottom:n.getBoundingClientRect().bottom})),focus:document.activeElement?.id,hash:location.hash,open:el.closest('details')?.open};
  });
  await status.focus();await paint();
  const before=await statusGeometry();
  assert.ok(before.ok,'Atlas status before Enter '+JSON.stringify({width,height,...before}));
  await p.keyboard.press('Enter');
  await p.waitForFunction(()=>document.activeElement?.id==='history-hotfix-101-26966');
  assert.equal(new URL(p.url()).hash,'#history-hotfix-101-26966');
  await p.goBack();await p.waitForFunction(()=>document.activeElement?.id==='history-secrets-hotfix5-link');
  assert.equal(new URL(p.url()).hash,'#history-patch-101-24252');
  assert.equal(await atlas.getAttribute('open'),'');
  await paint();
  const after=await statusGeometry();
  assert.ok(after.ok,'Atlas status after Back '+JSON.stringify({width,height,before,after}));
  await p.close();console.log('PASS',e,width,'current patch and latest hotfix exact keyboard jumps, focus and Back at 200%');
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
