'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const channel='https://www.twitch.tv/emp1241';
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,680,681,700,1920]){
   const p=await b.newPage({viewport:{width,height:720},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const mobile=p.locator('.mobile-bar'),watch=mobile.getByRole('link',{name:'Watch EMP1241 on Twitch',exact:true});
   await p.goto(base+'#page=classes',{waitUntil:'load'});
   // The lazy Classes view can introduce a scrollbar after document load.
   // Measure the actual mounted page and its layout together at the breakpoint.
   await p.locator('#page-classes.active').waitFor({state:'visible'});
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   const desktopWatch=p.locator('.top-chrome .soc-twitch');
   const social=[['twitch',channel],['yt','https://www.youtube.com/@EMP1241onTTV'],['x','https://x.com/EMPTTV'],['discord','https://discord.com/invite/ve6M6gVjzy']];
   for(const region of ['.sidebar-socials','.ribbon-socials']){
    assert.deepEqual(await p.locator(region+' > a').evaluateAll(els=>els.map(e=>[e.className,e.getAttribute('href'),e.getAttribute('target'),e.getAttribute('rel')])),
     social.map(([name,url])=>['soc-btn soc-'+name,url,'_blank','noopener']));
   }
   // Use the same layout-first observation as boxes() at the scrollbar boundary.
   const ribbonSnapshot=({onlyReady=false,expectedCompact=null}={})=>{
    const doc=document.documentElement;void doc.offsetWidth;
    const measure=el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {rect:[r.left,r.top,r.right,r.bottom,r.width,r.height],display:c.display,visibility:c.visibility,shown:r.width>0&&r.height>0&&c.visibility==='visible'};};
    const rows=[...document.querySelectorAll('.ribbon-socials > a')],ribbon=rows.map(measure),side=[...document.querySelectorAll('.sidebar-socials > a')].map(measure),header=measure(document.querySelector('.top-chrome'));
    const state={compact:matchMedia('(max-width:680px)').matches,desktop:matchMedia('(min-width:1081px)').matches,
     shown:ribbon.map(x=>x.shown),sidebar:side.map(x=>x.shown),ribbon,side,header,width:innerWidth,client:doc.clientWidth,height:innerHeight,
     focused:rows.indexOf(document.activeElement),active:document.activeElement?.tagName,hash:location.hash,depth:history.length};
    const wanted=state.compact?[false,false,false,false]:state.desktop?[true,false,false,false]:[true,true,true,true];
    state.ready=state.shown.length===wanted.length&&state.shown.every((x,i)=>x===wanted[i])&&(!state.desktop||(state.sidebar.length===4&&state.sidebar.every(Boolean)));
    return onlyReady?state.compact===expectedCompact&&state.ready:state;
   };
   const ribbonState=()=>p.evaluate(ribbonSnapshot);
   const focusedHit=sel=>p.evaluate(sel=>{
    const e=document.querySelector(sel),r=e?.getBoundingClientRect();
    return e===document.activeElement&&e.matches(':focus-visible')&&r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   },sel);
   const boxes=()=>mobile.evaluate(el=>{
    const size=n=>{const r=n.getBoundingClientRect(),c=getComputedStyle(n);
     return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,display:c.display,visibility:c.visibility,
      visible:r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.visibility!=='collapse'};};
    const doc=document.documentElement;void doc.offsetWidth; // Flush layout before reading the breakpoint.
    return {compact:matchMedia('(max-width:680px)').matches,width:innerWidth,client:doc.clientWidth,
     gutter:innerWidth-doc.clientWidth,scrollHeight:doc.scrollHeight,height:innerHeight,hash:location.hash,
     classesReady:!!document.querySelector('#page-classes.active'),
     brand:size(el.querySelector('.mobile-brand')),watch:size(el.querySelector('.mobile-watch')),
     pages:size(el.querySelector('#mobile-pages-toggle')),bar:size(el),desktopWatch:size(document.querySelector('.top-chrome .soc-twitch')),
     horizontal:doc.scrollWidth>innerWidth};
   });
   const initial=await boxes(),compact=initial.compact;
   // At the boundary, some desktop engines reserve a scrollbar gutter and
   // evaluate the media query against the narrower layout viewport.
   if(width<=680)assert.equal(compact,true,'phone widths use the compact header '+JSON.stringify({width,initial}));
   if(width>=700)assert.equal(compact,false,'widths beyond the gutter use the full ribbon '+JSON.stringify({width,initial}));
   const consistent=v=>{
    const message='actual mounted header changed or disagrees with its media query '+JSON.stringify({width,initial,current:v});
    assert.equal(v.classesReady,true,message);
    assert.equal(v.compact,compact,message);
    assert.equal(v.watch.visible,compact,message);
    assert.equal(v.desktopWatch.visible,!compact,message);
   };
   consistent(initial);
   let initialRibbon=await ribbonState();
   // A viewport-boundary sample may disagree before native layout is ready.
   // Wait only for the original exact visibility predicate; never change layout.
   if(initialRibbon.compact!==compact||!initialRibbon.ready){
    const before=initialRibbon;
    try{
     await p.waitForFunction(ribbonSnapshot,{onlyReady:true,expectedCompact:compact});
     initialRibbon=await ribbonState();
    }catch(error){
     let after=null,timer;
     try{after=await Promise.race([ribbonState(),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})]);}
     catch{}finally{clearTimeout(timer);}
     console.error('responsive ribbon readiness: '+JSON.stringify({width,before,after}));
     throw error;
    }
   }
   assert.equal(initialRibbon.compact,compact,JSON.stringify(initialRibbon));
   assert.deepEqual(initialRibbon.shown,initialRibbon.compact?[false,false,false,false]:initialRibbon.desktop?[true,false,false,false]:[true,true,true,true],JSON.stringify(initialRibbon));
   if(initialRibbon.desktop)assert.deepEqual(initialRibbon.sidebar,[true,true,true,true],'all desktop social destinations remain in sidebar');
   if(compact){
    assert.equal(await desktopWatch.isVisible(),false,JSON.stringify({width,initial,current:await boxes()}));
    assert.equal(await watch.getAttribute('href'),channel);
    assert.equal(await watch.innerText(),'Watch EMP');
    assert.equal(await watch.getAttribute('target'),'_blank');
    const readable=v=>{
     for(const part of ['brand','watch','pages']){
      const r=v[part];
      assert.ok(r.x>=v.bar.x&&r.right<=v.bar.right&&r.y>=v.bar.y&&r.bottom<=v.bar.bottom,JSON.stringify(v));
     }
     for(const part of ['watch','pages'])assert.ok(v[part].w>=44&&v[part].h>=44,JSON.stringify(v));
     assert.equal(v.horizontal,false,JSON.stringify(v));
    };
    const normal=await boxes(); consistent(normal); readable(normal);
    assert.ok(Math.abs(normal.watch.y-normal.pages.y)<2&&normal.brand.y<normal.watch.bottom&&normal.brand.bottom>normal.watch.y,JSON.stringify(normal));
    assert.ok(normal.bar.h<=55,JSON.stringify(normal));
    await p.evaluate(()=>document.documentElement.style.fontSize='200%');
    const enlarged=await boxes(); consistent(enlarged); readable(enlarged);
    if(width===320)assert.ok(enlarged.bar.h>normal.bar.h,'320px enlarged layout wraps instead of clipping');
    if(width===390){
     await p.evaluate(()=>document.documentElement.style.fontSize='');
     const pages=mobile.locator('#mobile-pages-toggle');
     await pages.click();
     await p.locator('#sidebar.open .nav-link[data-page="overview"]').click();
     await p.locator('#page-overview.active #home-build-query').waitFor();
     assert.equal(await p.locator('.page-tabs-bar').isVisible(),false,'compact Home still uses Pages');
     await pages.click();
     assert.equal(await pages.getAttribute('aria-expanded'),'true');
     await p.locator('#sidebar.open .nav-link[data-page="classes"]').click();
     await p.locator('#page-classes.active').waitFor();
    }
    console.log('PASS',engine,width,'Watch EMP and Pages ≥44px; normal single row; reflow at 200%');
   }else{
    assert.equal(await mobile.locator('.mobile-watch').isVisible(),false,JSON.stringify({width,initial,current:await boxes()}));
    assert.ok(await desktopWatch.isVisible(),JSON.stringify({width,initial,current:await boxes()}));
    assert.equal(await desktopWatch.getAttribute('href'),channel);
    consistent(await boxes());
    if(width===700){
     // All four existing ribbon links are available when the drawer is needed.
     // A native focused link must not disappear if the viewport becomes desktop.
     const origin=await ribbonState();
     await desktopWatch.press('Tab');
     assert.ok(await focusedHit('.ribbon-socials .soc-yt'),'native Tab reaches YouTube');
     await p.keyboard.press('Tab');assert.ok(await focusedHit('.ribbon-socials .soc-x'),'native Tab reaches X');
     await p.keyboard.press('Tab');assert.ok(await focusedHit('.ribbon-socials .soc-discord'),'native Tab reaches Discord');
     await p.setViewportSize({width:1363,height:936});
     await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
     const kept=await ribbonState();
     assert.equal(kept.desktop,true);
     assert.deepEqual(kept.shown,[true,false,false,true],'retain only the already focused duplicate until blur');
     assert.equal(kept.focused,3);
     assert.ok(await focusedHit('.ribbon-socials .soc-discord'),'resized native focus remains visible and hittable');
     assert.equal(kept.hash,origin.hash);assert.equal(kept.depth,origin.depth);
     assert.deepEqual(p.viewportSize(),{width:1363,height:936});
     // Observe only the existing native resize. Never focus, scroll, resize or
     // wait for a different route. The original focus invariants already passed.
     const resizedSidebar=({onlyReady=false,hash,depth}={})=>{
      const doc=document.documentElement;void doc.offsetWidth;
      const sidebar=document.querySelector('#sidebar'),discord=document.querySelector('.ribbon-socials .soc-discord');
      const measure=el=>{
       if(!el)return null;
       const r=el.getBoundingClientRect(),c=getComputedStyle(el);
       return {rect:[r.left,r.top,r.right,r.bottom,r.width,r.height],display:c.display,visibility:c.visibility,transform:c.transform,
        hidden:el.hidden,inert:el.inert,shown:r.width>0&&r.height>0&&c.visibility==='visible'&&c.display!=='none'&&!el.hidden&&!el.inert};
      };
      const aside=measure(sidebar),children=[...document.querySelectorAll('#sidebar .sidebar-socials > a')].map(measure);
      const ribbon=[...document.querySelectorAll('.ribbon-socials > a')].map(measure);
      const r=discord?.getBoundingClientRect(),vv=window.visualViewport;
      const state={width:innerWidth,height:innerHeight,client:[doc.clientWidth,doc.clientHeight],visual:vv?[vv.width,vv.height,vv.offsetLeft,vv.offsetTop]:null,
       desktop:matchMedia('(min-width:1081px)').matches,narrow:matchMedia('(max-width:1080px)').matches,
       reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,aside,children,ribbon,
       focus:discord===document.activeElement,hash:location.hash,depth:history.length,
       hit:!!r&&discord.matches(':focus-visible')&&r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&discord.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
      state.same=state.width===1363&&state.height===936&&state.desktop&&!state.narrow&&state.reduced&&state.focus&&state.hit&&state.hash===hash&&state.depth===depth&&
       ribbon.length===4&&ribbon.every((v,i)=>v.shown===[true,false,false,true][i]);
      state.ready=state.same&&aside?.shown===true&&sidebar.closest('[hidden],[inert]')===null&&children.length===4&&children.every(v=>v.shown);
      if(onlyReady&&!state.same)throw new Error('resized sidebar protected state lost: '+JSON.stringify(state));
      return onlyReady?state.ready:state;
     };
     const wanted={hash:origin.hash,depth:origin.depth};
     const before=await p.evaluate(resizedSidebar,wanted);
     assert.equal(before.same,true,JSON.stringify(before));
     let observed=before;
     if(!kept.sidebar.every(Boolean)){
      const start=Date.now();
      try{
       await p.waitForFunction(resizedSidebar,{...wanted,onlyReady:true},{timeout:1000});
       observed=await p.evaluate(resizedSidebar,wanted);
      }catch(error){
       let after=null,timer;
       try{after=await Promise.race([p.evaluate(resizedSidebar,wanted),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})]);}
       catch{}finally{clearTimeout(timer);}
       console.error('resized sidebar readiness: '+JSON.stringify({before,after,elapsedMs:Date.now()-start,requested:p.viewportSize()}));
       throw error;
      }
      console.log('resized sidebar readiness: '+JSON.stringify({before,after:observed,elapsedMs:Date.now()-start,requested:p.viewportSize()}));
     }
     assert.equal(observed.ready,true,JSON.stringify(observed));
     const finalKept=await ribbonState();
     assert.equal(finalKept.desktop,true);
     assert.deepEqual(finalKept.shown,[true,false,false,true],'retain only the already focused duplicate until blur');
     assert.deepEqual(finalKept.sidebar,[true,true,true,true]);
     assert.equal(finalKept.focused,3);
     assert.ok(await focusedHit('.ribbon-socials .soc-discord'),'resized native focus remains visible and hittable');
     assert.equal(finalKept.hash,origin.hash);assert.equal(finalKept.depth,origin.depth);
     await p.keyboard.press('Tab');assert.ok(await focusedHit('.page-tabs-bar [data-page="overview"]'),'native Tab reaches P1');
     assert.deepEqual((await ribbonState()).shown,[true,false,false,false],'blur hides the last duplicate');
     await p.keyboard.press('Shift+Tab');assert.ok(await focusedHit('.ribbon-socials .soc-twitch'),'native reverse Tab reaches Twitch, not a hidden sibling');
     assert.deepEqual((await ribbonState()).shown,[true,false,false,false]);
     await p.keyboard.press('Tab');assert.ok(await focusedHit('.page-tabs-bar [data-page="overview"]'),'native forward Tab returns to P1');
     const final=await ribbonState();
     assert.equal(final.hash,origin.hash);assert.equal(final.depth,origin.depth);
    }
   }
   await p.close();
  }
  // Desktop Home must keep the same navigation as every other guide page, even
  // after a player leaves the tab strip's focus or uses browser Back.
  for(const [width,height] of [[1152,540],[1363,936],[1920,720]]){
   const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
   try{
    p.setDefaultTimeout(10000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const bar=p.locator('nav.page-tabs-bar');
    const home=bar.locator('[data-page="overview"]'),analysis=bar.locator('[data-page="analytics"]');
    const field=p.locator('#page-overview.active #home-build-query');
    const state=()=>bar.evaluate(el=>{
     const rect=el.getBoundingClientRect(),nodes=[...el.querySelectorAll('.page-tab')];
     const witness=node=>{
      const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      return {page:node.dataset.page,rect:[r.left,r.top,r.right,r.bottom],
       visible:r.width>0&&r.height>0,hit:node.contains(document.elementFromPoint(x,y))};
     };
     return {width:innerWidth,height:innerHeight,doc:document.documentElement.scrollWidth,
      hash:location.hash,x:scrollX,y:scrollY,display:getComputedStyle(el).display,rect:[rect.left,rect.top,rect.right,rect.bottom],
      scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,scrollLeft:el.scrollLeft,active:document.activeElement?.dataset.page,
      focus:document.activeElement?.id,tabs:nodes.map(witness)};
    });
    const verify=async label=>{
     const s=await state(),msg=label+' '+JSON.stringify(s);
     assert.equal(s.display,'flex',msg);
     assert.equal(s.tabs.length,8,msg);
     assert.ok(s.rect[2]<=s.width+1&&s.rect[1]>=-1&&s.rect[3]<=s.height+1,msg);
     assert.ok(s.tabs.every(x=>x.visible),msg);
     // At narrower desktop widths the existing horizontal strip scrolls; do
     // not require all eight tabs to fit at once.
     assert.ok(s.tabs[0].hit&&s.tabs[1].hit,msg);
     if(s.width>=1363){
      assert.ok(s.tabs.every(x=>x.hit),msg);
      assert.ok(s.scrollWidth<=s.clientWidth+1,msg);
      assert.ok(s.tabs.every(x=>x.rect[0]>=s.rect[0]-1&&x.rect[2]<=s.rect[2]+1),msg);
     }
     assert.ok(s.doc<=s.width+1,msg);
    };
    const homeArt=async()=>{
     await p.waitForFunction(()=>{
      const stage=document.querySelector('#guide-backdrop[data-view="overview"]'),im=stage?.querySelector('img[src]');
      return stage&&!stage.hidden&&im?.getAttribute('src')==='assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp'&&im.complete&&im.naturalWidth===1920&&im.naturalHeight===1080;
     });
     const a=await p.evaluate(()=>{
      const stage=document.querySelector('#guide-backdrop'),im=stage.querySelector('img[src]'),r=stage.getBoundingClientRect(),q=im.getBoundingClientRect(),c=getComputedStyle(im);
      return {stage:[r.x,r.y,r.width,r.height],image:[q.x,q.y,q.width,q.height],fit:c.objectFit,position:c.objectPosition,positioning:getComputedStyle(stage).position,overflow:document.documentElement.scrollWidth>innerWidth+1};
     });
     assert.equal(a.fit,'cover');assert.equal(a.position,'57% 50%');assert.equal(a.positioning,'fixed');assert.equal(a.overflow,false);
     assert.ok(a.stage.every((n,i)=>Math.abs(n-a.image[i])<=1.5),JSON.stringify(a));
     return a;
    };
    await p.goto(base);await field.waitFor();
    await verify('canonical cold Home');
    const originalArt=width===1363?await homeArt():null;
    await home.press('Tab');
    assert.equal(await analysis.evaluate(el=>el===document.activeElement),true);
    await p.keyboard.press('Enter');
    await p.locator('#page-analytics.active').waitFor();
    await p.keyboard.press('End');
    await home.click();await field.waitFor();
    assert.equal(new URL(p.url()).hash,'#page=overview');
    await field.click();
    assert.equal(await field.evaluate(el=>el===document.activeElement),true);
    await verify('Home after top page tab and focus leaves navigation');
    await p.goBack({waitUntil:'commit'});await p.locator('#page-analytics.active').waitFor();
    await p.goBack({waitUntil:'commit'});await field.waitFor();
    assert.equal(new URL(p.url()).hash,'');
    await verify('canonical Home native Back');
    if(originalArt){
     const art=await homeArt();
     assert.ok(art.stage.every((n,i)=>Math.abs(n-originalArt.stage[i])<=1.5),'Home art framing remains stable through navigation and native Back');
    }
    // Real sidebar Home activation must not depend on focus inside the strip.
    await analysis.click();await p.locator('#page-analytics.active').waitFor();
    await p.locator('#sidebar .nav-link[data-page="overview"]').click();await field.waitFor();
    await verify('Home from sidebar');
    // The existing tab strip remains keyboard reachable when horizontally
    // clipped. Native Tab scrolls its final route into the viewport.
    const routes=['overview','analytics','classes','p100','tips','archive','search-roadmap','media'];
    const beforeTabs=await state();
    const verifyFocused=async page=>{
     const s=await state(),tab=s.tabs.find(x=>x.page===page),msg='native tab '+page+' '+JSON.stringify(s);
     assert.equal(s.active,page,msg);
     assert.equal(await bar.locator('[data-page="'+page+'"]').evaluate(el=>el===document.activeElement),true,msg);
     assert.ok(tab?.visible&&tab.hit,msg);
     assert.ok(tab.rect[0]>=Math.max(0,s.rect[0])-1&&tab.rect[2]<=Math.min(s.width,s.rect[2])+1,msg);
     assert.ok(tab.rect[1]>=Math.max(0,s.rect[1])-1&&tab.rect[3]<=Math.min(s.height,s.rect[3])+1,msg);
     assert.equal(s.x,beforeTabs.x,msg);assert.ok(s.doc<=s.width+1,msg);
    };
    await home.press('Tab');
    if(width===1152){
     await verifyFocused(routes[1]);
     for(const page of routes.slice(2)){await p.keyboard.press('Tab');await verifyFocused(page);}
     for(const page of routes.slice(0,-1).reverse()){await p.keyboard.press('Shift+Tab');await verifyFocused(page);}
     for(const page of routes.slice(1)){await p.keyboard.press('Tab');await verifyFocused(page);}
    }else for(let i=0;i<6;i++)await p.keyboard.press('Tab');
    const media=bar.locator('[data-page="media"]');
    assert.equal(await media.evaluate(el=>el===document.activeElement),true);
    const last=await state();
    assert.ok(last.tabs.at(-1).hit,JSON.stringify(last));
    const mediaRect=last.tabs.at(-1).rect;
    assert.ok(mediaRect[0]>=last.rect[0]-1&&mediaRect[2]<=Math.min(last.rect[2],last.width)+1,JSON.stringify(last));
    await p.keyboard.press('Enter');
    await p.locator('#page-media.active').waitFor();
    if(width===1152){
     await p.goBack({waitUntil:'commit'});await field.waitFor();
     assert.equal(new URL(p.url()).hash,'#page=overview');
     const returned=await state();assert.equal(returned.x,beforeTabs.x);assert.ok(returned.doc<=returned.width+1);
    }
    console.log('PASS',engine,width+'×'+height,'desktop Home tabs visible without focus, Back, sidebar and horizontal keyboard navigation');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
