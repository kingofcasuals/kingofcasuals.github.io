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
    await p.goto(base);await field.waitFor();
    await verify('canonical cold Home');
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
