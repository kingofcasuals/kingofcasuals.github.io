'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;

async function visible(target,finishResize=false){
 const box=await target.evaluate((el,finish)=>{
  const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const header=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
  const calls=finish?window.searchRecoveryScrollRequests:undefined;
  return {top:r.top,bottom:r.bottom,x,y,height:innerHeight,header,scrollY,calls,
   focused:el===document.activeElement,hit:el.contains(document.elementFromPoint(x,y))};
 },finishResize);
 assert.ok(box.hit&&box.top>=box.header-.5&&box.bottom<=box.height+.5,JSON.stringify(box));
 return box;
}
async function tabToClear(p,clear){
 for(let i=0;i<18&&!await clear.evaluate(e=>e===document.activeElement);i++)await p.keyboard.press('Tab');
 assert.ok(await clear.evaluate(e=>e===document.activeElement));
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
   const phone=width<500;
   const p=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const ledger='**/assets/ledger.*.js';
   let release;
   const gate=new Promise(done=>{release=done;});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.route(ledger,async r=>{await gate;await r.continue();},{times:1});
   const pending=p.waitForRequest(ledger);
   await p.goto(base+'#page=search-roadmap',{waitUntil:'commit'});
   await pending;
   const count=p.locator('#count-global'),query=p.locator('#search-global');
   assert.doesNotMatch(await p.locator('body').innerText(),/\b0 matches\b/);
   release();
   await p.waitForFunction(()=>document.getElementById('count-global')?.textContent.startsWith('Showing 1'));
   assert.equal(await count.count(),1);
   assert.equal(await count.getAttribute('aria-live'),'polite');
   await visible(count);
   const scope=p.locator('#source-global');
   await scope.selectOption('NUMERIC');
   assert.match(await count.innerText(),/of [1-9]\d* matches/);
   await visible(count);
   const reset=p.locator('#page-search-roadmap .toolbar-row').getByRole('button',{name:'Reset',exact:true});
   const before=(await visible(query)).top;
   await query.focus();await p.keyboard.insertText('Infernoclasp');
   await p.waitForFunction(()=>document.getElementById('count-global').textContent==='0 matches');
   assert.equal(await p.evaluate(()=>scrollY),0);
   assert.equal(await query.evaluate(e=>document.activeElement===e),true);
   assert.ok(Math.abs((await visible(query)).top-before)<2);
   const clear=p.getByRole('button',{name:'Clear filters',exact:true});
   const message=await visible(count),target=await visible(clear);
   await visible(reset);
   if(phone)await p.touchscreen.tap(target.x,target.y);
   else {
    await tabToClear(p,clear);
    await p.keyboard.press('Enter');
   }
   await p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]').waitFor();
   assert.equal(await query.inputValue(),'Infernoclasp');
   assert.equal(await scope.inputValue(),'ALL');
   assert.ok(await query.evaluate(e=>e===document.activeElement));
   assert.equal(await clear.count(),0);
   if(!phone)assert.equal(await count.evaluate(e=>e.parentElement.dataset.vgroup),'global');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'count',message.top,message.bottom,'Clear filters',target.top,target.bottom);
   // A breakpoint move must not turn the next keyboard Enter into a no-op.
   const sizes=width===390?[[844,390],[390,844]]:width===320?[[1920,1080]]:[[320,568]];
   await p.evaluate(()=>{
    // Native scroll anchoring can change scrollY while keeping the button visible.
    // Check the app's own scroll requests separately from that browser behavior.
    const requests=[];
    const record=(method,y,target)=>{
     const control=document.querySelector('#container-global .filtered-search-miss button:focus');
     const r=control?.getBoundingClientRect();
     const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
     const height=visualViewport?.height||innerHeight;
     requests.push({method,y,scrollY,top,height,exactTarget:target===control,control:r?{top:r.top,bottom:r.bottom}:null});
    };
    for(const method of ['scrollBy','scrollTo','scroll']){
     const scroll=window[method];
     window[method]=function(...args){
      const y=typeof args[0]==='object'?args[0]?.top:args[1];
      record(method,y);
      return scroll.apply(this,args);
     };
    }
    const intoView=Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView=function(...args){
     record('scrollIntoView',null,this);
     return intoView.apply(this,args);
    };
    window.searchRecoveryScrollRequests=requests;
   });
   for(const [w,h] of sizes){
    await scope.selectOption('NUMERIC');
    await query.focus();
    await tabToClear(p,clear);
    const button=await clear.elementHandle(),beforeResize=await visible(clear);
    await p.evaluate(()=>{window.searchRecoveryScrollRequests.length=0;});
    await p.setViewportSize({width:w,height:h});
    await p.waitForFunction(phone=>!!document.querySelector('.toolbar-row > #container-global')===phone,w<=680);
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const after=await visible(button,true),moved=after.scrollY-beforeResize.scrollY,requests=after.calls;
    assert.ok(after.focused,'same Clear filters focused at '+w);
    assert.ok(requests.length<=1,JSON.stringify(requests));
    for(const {method,y,scrollY,top,height,control,exactTarget} of requests){
     assert.ok(control,'only reveal the focused Clear filters button');
     const needed=control.top<top?control.top-top:Math.max(0,control.bottom-height);
     assert.ok(Math.abs(needed)>.5,'no unnecessary scripted scroll');
     if(method==='scrollIntoView')assert.ok(exactTarget,'only reveal Clear filters');
     else assert.ok(Math.abs((method==='scrollBy'?y:y-scrollY)-needed)<2,'only scroll enough to reveal Clear filters');
    }
    await p.keyboard.press('Enter');
    await p.locator('#container-global [data-eid="p100-gear-unique-infernoclasp"]').waitFor();
    assert.equal(await query.inputValue(),'Infernoclasp');
    assert.equal(await scope.inputValue(),'ALL');
    assert.ok(await query.evaluate(e=>e===document.activeElement));
    console.log('PASS',engine,w,h,'same button, Enter, query, focus; scroll delta',moved,'scripted reveals',requests.length);
   }
   // The same real index request can complete after a query/filter change.
   // Hold it, remove its original rendering, then prove only the later exact
   // eligible name can reveal a shortcut when the shared index resolves.
   const heldIndex=/\/data\/item-catalogue\/index(?:\.[a-f0-9]{64})?\.json$/;
   let releaseHeld;
   const heldGate=new Promise(done=>{releaseHeld=done;});
   await p.route(heldIndex,async r=>{await heldGate;await r.continue();},{times:1});
   try{
    const pendingIndex=p.waitForRequest(heldIndex);
    await query.fill('Divine Orb');await pendingIndex;
    await p.waitForFunction(()=>document.getElementById('count-global')?.textContent==='Showing 1–25 of 28 matches');
    await scope.selectOption('NUMERIC');
    await query.fill('Arc');
    // A generated candidate also becomes stale before the shared index arrives.
    await scope.selectOption('ALL');
    await query.fill('Aegis Aurora');
    await p.locator('#container-global .patch-current-item-shortcut').waitFor({state:'attached'});
    await query.fill('Arc');
    assert.equal(await p.locator('#container-global .patch-current-item-shortcut').count(),0);
    releaseHeld();
    await scope.selectOption('ALL');
    await query.fill('Ultimate Mana Flask');
    const freshShortcut=p.locator('[data-patch-current-item-shortcut="flask:ultimate-mana-flask:regular"]');
    await freshShortcut.waitFor();
    assert.equal(await p.locator('[data-patch-current-item-shortcut]').count(),1);
    assert.equal(await p.locator('[data-patch-current-item-shortcut="currency:divine-orb:regular"]').count(),0);
    assert.equal(await query.inputValue(),'Ultimate Mana Flask');
   }finally{releaseHeld();}
   await p.close();
   const items=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   try{
    items.setDefaultTimeout(10000);
    const manifests=[],details=[];
    items.on('request',r=>{
     const u=r.url();if(/\/data\/item-catalogue\/index(?:\.[a-f0-9]{64})?\.json$/.test(u))manifests.push(u);
     if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(u))details.push(u);
    });
    const artUrl='https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Snakebite.webp',artRequests=[];
    await items.route('**/*',r=>{
     if(r.request().url().startsWith(base))return r.continue();
     if(r.request().url()===artUrl&&r.request().resourceType()==='image'){
      artRequests.push(r.request().headers().referer);
      return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="212" height="212"><rect width="212" height="212" fill="#c59b59"/></svg>'});
     }
     return r.abort();
    });
    await items.goto(base+'#page=overview');
    const home=items.locator('#home-build-query');await home.fill('Snakebite gloves');
    assert.deepEqual(manifests,[]);
    await home.press('Enter');
    const field=items.locator('#search-global');
    const exact=items.getByRole('button',{name:/View item: Snakebite, Gloves, upgrade options/});
    await exact.waitFor();
    assert.equal(await exact.getAttribute('data-exact-catalogue-match'),'unique:snakebite:regular');
    assert.match(await exact.innerText(),/Snakebite[\s\S]*Gloves[\s\S]*Upgrade options[\s\S]*View item/);
    assert.equal(await field.inputValue(),'Snakebite gloves');assert.equal(manifests.length,1);assert.deepEqual(details,[]);
    await exact.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await exact.focus();assert.ok((await visible(exact)).focused);
    const icon=exact.locator('.card-art-thumb img');await icon.waitFor();
    await items.waitForFunction(url=>{const im=document.querySelector('[data-exact-catalogue-match="unique:snakebite:regular"] .card-art-thumb img');return im?.complete&&im.currentSrc===url&&im.naturalWidth===212&&im.naturalHeight===212;},artUrl);
    assert.equal(await icon.getAttribute('referrerpolicy'),'no-referrer');assert.equal(await icon.getAttribute('loading'),'lazy');
    assert.equal(await exact.locator('.card-art-badge').count(),0);assert.deepEqual(artRequests,[undefined]);assert.deepEqual(details,[]);
    assert.ok(await items.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await items.keyboard.press('Enter');
    await items.waitForURL('**/#item=unique%3Asnakebite%3Aregular');
    const card=items.getByRole('region',{name:'Snakebite item details',exact:true});await card.waitFor();
    const caption=card.locator('.item-catalogue-art figcaption');await caption.waitFor();
    assert.match(await caption.innerText(),/Artwork matched to 1[.]0[.]1 item.*Grinding Gear Games/);
    assert.equal(await caption.getByRole('link',{name:'1.0.1 item reference ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/snakebite/');
    assert.equal(await caption.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Snakebite');
    assert.equal(await field.inputValue(),'Snakebite gloves');assert.equal(manifests.length,1);
    await items.goBack();await exact.waitFor();
    assert.equal(new URL(items.url()).hash,'#page=search-roadmap');assert.equal(await field.inputValue(),'Snakebite gloves');
    await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),'Snakebite gloves');assert.ok(await home.evaluate(el=>document.activeElement===el));
    await items.goto(base+'#page=search-roadmap');await field.fill('Snakebite');await exact.waitFor();
    assert.equal(await exact.getAttribute('data-exact-catalogue-match'),'unique:snakebite:regular');
    if(phone){
     await exact.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     const target=await visible(exact);await items.touchscreen.tap(target.x,target.y);
     await items.waitForURL('**/#item=unique%3Asnakebite%3Aregular');await card.waitFor();
     await items.goBack();await exact.waitFor();assert.equal(await field.inputValue(),'Snakebite');
    }
    await field.fill('Runemastered Snakebite');
    const variant=items.getByRole('button',{name:/View item: Runemastered Snakebite, Gloves, 1 matching upgrade/});await variant.waitFor();
    assert.equal(await variant.getAttribute('data-exact-catalogue-match'),'unique:snakebite:runemastered');
    assert.equal(await variant.locator('.card-art-thumb img').count(),0);
    await variant.click();await items.waitForURL('**/#item=unique%3Asnakebite%3Arunemastered');
    await items.getByRole('region',{name:'Runemastered Snakebite item details',exact:true}).locator('[data-current-named-upgrade]').waitFor();
    await items.goBack();await variant.waitFor();assert.equal(await field.inputValue(),'Runemastered Snakebite');
    for(const [name,id,slot] of [['Forgotten By Time','unique:forgotten-by-time:regular','Tablet'],['The Remembered Tales','unique:the-remembered-tales:regular','Sanctum Relic']]){
     await field.fill(name);
     const older=items.getByRole('button',{name:'View item: '+name+', '+slot+', older drop-disabled item',exact:true});
     await older.waitFor();assert.equal(await older.getAttribute('data-exact-catalogue-match'),id);
     await older.click();await items.waitForURL('**/#item='+encodeURIComponent(id));
     await items.getByRole('region',{name:name+' item details',exact:true}).locator('[data-historical-disabled101]').waitFor();
     assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'historic');
     await items.goBack();await older.waitFor();assert.equal(await field.inputValue(),name);
    }
    for(const [name,id,slot,category,label] of [["Demigod's Virtue",'unique:demigod-s-virtue:regular','Helmet','race_prize','past race prize'],['The Dancing Dervish','unique:the-dancing-dervish:regular','One Hand Sword','drop_disabled_report','older drop-disabled item']]){
     await field.fill(name);
     const older=items.getByRole('button',{name:'View item: '+name+', '+slot+', '+label,exact:true});
     await older.waitFor();assert.equal(await older.getAttribute('data-exact-catalogue-match'),id);
     await older.click();await items.waitForURL('**/#item='+encodeURIComponent(id));
     await items.getByRole('region',{name:name+' item details',exact:true}).locator('[data-historical-special-lookup="'+category+'"]').waitFor();
     assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'historic');
     await items.goBack();await older.waitFor();assert.equal(await field.inputValue(),name);
    }
    await field.fill('Andvarius');
    const ring=items.getByRole('button',{name:/View item: Andvarius, Ring, 1 catalogue match/});await ring.waitFor();
    assert.equal(await ring.getAttribute('data-exact-catalogue-match'),'unique:andvarius:regular');
    await field.fill('Arc');await items.locator('#container-global .entry-row').first().waitFor();
    assert.equal(await items.locator('[data-exact-catalogue-match]').count(),0);
    await field.fill('zzkocnomatch');
    const generic=items.locator('#container-global .search-miss').getByRole('button',{name:'Search all items',exact:true});
    await generic.waitFor();assert.equal(await items.locator('[data-exact-catalogue-match]').count(),0);
    await field.fill('unique daggers');await items.getByRole('button',{name:'View Unique daggers in Item catalogue',exact:true}).waitFor();
    assert.equal(await items.locator('[data-exact-catalogue-match]').count(),0);
    await field.fill('Snakebite');await exact.waitFor();
    await items.locator('#source-global').selectOption('NUMERIC');
    await items.locator('#container-global .filtered-search-miss').waitFor();
    assert.equal(await items.locator('[data-exact-catalogue-match]').count(),0);
    // Exact ordinary current-item misses retain both native Home Back entries.
    // Use only names that have no patch, client-gem or Ascendancy matches.
    await items.goto(base+'#page=overview');await home.waitFor();
    for(const [name,id,slot,stack,charges] of [
     ['Orb of Alchemy','currency:orb-of-alchemy:regular','Orb',20,null],
     ["Artificer's Orb",'currency:artificer-s-orb:regular','Orb',20,null],
     ['Orb of Transmutation','currency:orb-of-transmutation:regular','Orb',40,null],
     ['Ruby Charm','charm:ruby-charm:regular','Charm',null,['40','20']],
     ['Lesser Life Flask','flask:lesser-life-flask:regular','Life Flask',null,['60','10']]
    ]){
     const beforeDetails=details.length;
     await home.fill(name);await home.press('Enter');
     const direct=items.getByRole('button',{name:'View item: '+name+', '+slot+', 1 catalogue match',exact:true});
     await direct.waitFor();assert.equal(new URL(items.url()).hash,'#page=search-roadmap');
     assert.match(await items.locator('#container-global .search-miss strong').innerText(),/No matching patch changes/);
     assert.equal(await field.inputValue(),name);assert.equal(await direct.getAttribute('data-exact-catalogue-match'),id);
     if(stack!==null)assert.equal(await direct.locator('.card-art-thumb img').count(),0);
     assert.equal(details.length,beforeDetails,'miss does not fetch item detail');
     await direct.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     await direct.focus();assert.ok((await visible(direct)).focused);await items.keyboard.press('Enter');
     await items.waitForURL('**/#item='+encodeURIComponent(id));
     const pane=items.getByRole('region',{name:name+' item details',exact:true});
     if(stack!==null){
      const current=pane.locator('[data-current-basic-currency101]');
      await current.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).waitFor();
      assert.equal(await current.locator('p').nth(1).innerText(),'Maximum stack size: '+stack+'.');
     }else{
      const current=pane.locator('[data-item-charge-observation]');
      await current.getByRole('heading',{name:'Base charges from the 1.0.0.2 game files',exact:true}).waitFor();
      assert.deepEqual(await current.locator('dt').allTextContents(),['Maximum charges','Charges used per use']);
      assert.deepEqual(await current.locator('dd').allTextContents(),charges);
      await pane.locator('[data-reviewed-properties]').getByText('From the 1.0 game files',{exact:false}).waitFor();
      const older=pane.locator('[data-item-historical-ranges]');
      await older.getByText('Older base stats (0.5.5.10)',{exact:true}).waitFor();
      assert.equal(await older.getAttribute('open'),null);
      if(name==='Ruby Charm')assert.equal(await pane.locator('[data-practical-item-use]').innerText(),'The extra Fire Resistance only applies while the Charm is active, not all the time.');
     }
     assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
     assert.equal(await field.inputValue(),name);
     await items.goBack();await direct.waitFor();assert.equal(new URL(items.url()).hash,'#page=search-roadmap');
     assert.equal(await field.inputValue(),name);
     await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),name);
     assert.ok(await home.evaluate(el=>el===document.activeElement),'Home query regains focus after native Back');
    }
    // Exact current-item shortcuts never supersede actual patch hits.
    for(const [name,knownId] of [['Divine Orb',null],['Ultimate Mana Flask','p100-gear-unique-midnight-braid']]){
     await home.fill(name);await home.press('Enter');
     await items.locator('#container-global .entry-row').first().waitFor();
     assert.equal(await field.inputValue(),name);
     assert.equal(await items.locator('#container-global .search-miss').count(),0);
     assert.equal(await items.locator('[data-exact-catalogue-match]').count(),0);
     if(knownId)await items.locator('#container-global [data-eid="'+knownId+'"]').waitFor();
     else await items.waitForFunction(()=>document.getElementById('count-global')?.textContent==='Showing 1–25 of 28 matches');
     const expectedId=knownId?'flask:ultimate-mana-flask:regular':'currency:divine-orb:regular';
     const shortcut=items.getByRole('button',{name:'View current item: '+name+' →',exact:true});
     const patchSnapshot=()=>items.evaluate(()=>({
      count:document.getElementById('count-global').textContent,
      rows:[...document.querySelectorAll('#container-global .entry-row')].map(el=>el.dataset.eid),
      pagers:[...document.querySelectorAll('#container-global .result-pager')].map(el=>el.innerText)
     }));
     const original=await patchSnapshot(),beforeDetails=details.length;
     assert.equal(original.count,knownId?'Showing 1–1 of 1 matches':'Showing 1–25 of 28 matches');
     await shortcut.waitFor();assert.equal(await shortcut.getAttribute('data-patch-current-item-shortcut'),expectedId);
     assert.equal(await items.locator('[data-patch-current-item-shortcut]').count(),1);
     assert.deepEqual(await patchSnapshot(),original);
     assert.equal(details.length,beforeDetails,'positive patch shortcut does not fetch item detail');
     assert.ok(await items.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(!knownId){
      const next=items.locator('#container-global .result-pager').first().getByRole('button',{name:'Next results →',exact:true});
      await next.click();await items.waitForFunction(()=>document.getElementById('count-global').textContent==='Showing 26–28 of 28 matches');
      assert.equal(await items.locator('[data-patch-current-item-shortcut]').count(),0);
      await items.locator('#container-global .result-pager').first().getByRole('button',{name:'← Previous results',exact:true}).click();
      await shortcut.waitFor();assert.deepEqual(await patchSnapshot(),original);
     }
     await shortcut.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     await shortcut.focus();assert.ok((await visible(shortcut)).focused);await items.keyboard.press('Enter');
     await items.waitForURL('**/#item='+encodeURIComponent(expectedId));
     const pane=items.getByRole('region',{name:name+' item details',exact:true});
     if(knownId){
      const current=pane.locator('[data-item-charge-observation]');
      await current.getByRole('heading',{name:'Base charges from the 1.0.0.2 game files',exact:true}).waitFor();
      assert.deepEqual(await current.locator('dd').allTextContents(),['75','10']);
     }else{
      const current=pane.locator('[data-current-basic-currency101]');
      await current.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).waitFor();
      assert.equal(await current.locator('p').nth(1).innerText(),'Maximum stack size: 10.');
     }
     assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
     await items.goBack();await shortcut.waitFor();assert.equal(new URL(items.url()).hash,'#page=search-roadmap');
     assert.equal(await field.inputValue(),name);assert.deepEqual(await patchSnapshot(),original);
     await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),name);
     assert.ok(await home.evaluate(el=>el===document.activeElement),'Home query regains focus after positive patch shortcut Back');
    }
    // Vaal Orb has two genuine patch mentions about other items. Keep both while offering the exact current currency.
    const beforeVaalDetails=details.length;
    await home.fill('Vaal Orb');await home.press('Enter');
    const vaalShortcut=items.getByRole('button',{name:'View current item: Vaal Orb →',exact:true});
    await vaalShortcut.waitFor();
    const vaalSnapshot=()=>items.evaluate(()=>[document.getElementById('count-global').textContent,[...document.querySelectorAll('#container-global .entry-row')].map(el=>el.dataset.eid)]);
    const vaalRows=await vaalSnapshot();
    assert.deepEqual(vaalRows,['Showing 1–2 of 2 matches',['p100-gear-unique-redflare-conduit','p050-uni-1-atziri-s-acuity']]);
    assert.equal(await vaalShortcut.getAttribute('data-patch-current-item-shortcut'),'currency:vaal-orb:regular');
    assert.equal(details.length,beforeVaalDetails,'Vaal Orb shortcut does not fetch item detail');
    await vaalShortcut.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await vaalShortcut.focus();assert.ok((await visible(vaalShortcut)).focused);await items.keyboard.press('Enter');
    await items.waitForURL('**/#item='+encodeURIComponent('currency:vaal-orb:regular'));
    const vaalPane=items.getByRole('region',{name:'Vaal Orb item details',exact:true}).locator('[data-current-basic-currency101]');
    await vaalPane.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).waitFor();
    assert.equal(await vaalPane.locator('p').first().innerText(),"Corrupt an item with an unpredictable result. It can improve or worsen the item; most regular crafting stops working once corrupted. Finish your crafting first, and don’t risk gear you can’t replace.");
    assert.equal(await vaalPane.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
    assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
    await items.goBack();await vaalShortcut.waitFor();assert.deepEqual(await vaalSnapshot(),vaalRows);
    assert.equal(await field.inputValue(),'Vaal Orb');
    await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),'Vaal Orb');
    assert.ok(await home.evaluate(el=>el===document.activeElement));
    // Exact Lifesprig is a separate current catalogue route, not the Legacy of Lifesprig patch.
    const beforeLifeDetails=details.length;
    await home.fill('Lifesprig');await home.press('Enter');
    const life=items.locator('[data-patch-current-item-shortcut="unique:lifesprig:regular"]');
    await life.waitFor();
    assert.equal(await life.innerText(),'View current item: Lifesprig →');
    const lifeRows=await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid));
    assert.deepEqual(lifeRows,['p100-gear-unique-lifesprig','p100-rev1210-legacy-of-lifesprig']);
    assert.equal(details.length,beforeLifeDetails);
    await life.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await life.focus();
    assert.ok((await visible(life)).focused);await items.keyboard.press('Enter');
    await items.waitForURL('**/#item='+encodeURIComponent('unique:lifesprig:regular'));
    const lifePane=items.getByRole('region',{name:'Lifesprig item details',exact:true});
    const lifeNative=lifePane.locator('[data-current-weapon-tooltip]');
    await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
    assert.equal(await lifeNative.getByText('Mana Drain',{exact:true}).count(),1);
    assert.equal(await lifeNative.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/lifesprig/');
    assert.match(await lifePane.innerText(),/After spending 200 Mana/);
    assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
    await items.goBack();await life.waitFor();
    assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),lifeRows);
    assert.equal(await field.inputValue(),'Lifesprig');
    await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),'Lifesprig');
    assert.ok(await home.evaluate(el=>el===document.activeElement));
    // Diagnostic-only: capture a small passive event ring for the existing
    // exact Close. No layout measurements or timers in event listeners.
    await items.evaluate(()=>{
     const ring={armed:false,first:null,entries:[],dropped:0};
     window.__kocShortcutCloseTrace=ring;
     const brief=el=>el instanceof Element?{tag:el.tagName,id:el.id,aria:el.getAttribute('aria-label')}:null;
     const sample=event=>{
      if(!ring.armed)return;
      const pending=typeof patchShortcutClosePending!=='undefined'?patchShortcutClosePending:null;
      const owner=typeof patchShortcutCloseOwner!=='undefined'?patchShortcutCloseOwner:null;
      const marker=history.state?.globalSearchVisit;
      const entry={type:event.type,surface:event.currentTarget===window.visualViewport?'visualViewport':'window',t:performance.now(),trusted:event.isTrusted,hash:location.hash,
       oldHash:event.oldURL?new URL(event.oldURL).hash:null,detail:event.type==='click'?event.detail:null,
       active:brief(document.activeElement),target:brief(event.target),
       searchMarker:!!marker,targetToken:!!history.state?.patchShortcutCloseToken,
       pending:!!pending,owner:!!owner,sourceKeyMatches:!!(pending&&marker?.key===pending.sourceKey),sourceEntryKeyMatches:pending?.sourceEntryKey?window.navigation?.currentEntry?.key===pending.sourceEntryKey:null,targetTokenMatches:!!(owner&&history.state?.patchShortcutCloseToken===owner.token)};
      if(ring.entries.length===64){ring.entries.shift();ring.dropped++;}
      ring.entries.push(entry);
      if(!ring.first)ring.first=entry;
      if(event.type==='hashchange'&&!['#page=search-roadmap','#item='+encodeURIComponent('unique:lifesprig:regular')].includes(location.hash))ring.armed=false;
     };
     window.addEventListener('click',event=>{
      if(location.hash!=='#item='+encodeURIComponent('unique:lifesprig:regular')||
         !event.target.closest?.('.entry-rail-close'))return;
      ring.armed=true;ring.first=null;ring.entries=[];ring.dropped=0;sample(event);
     },{capture:true,passive:true});
     for(const type of ['popstate','hashchange','focusin','focusout','scroll'])
      window.addEventListener(type,sample,{capture:true,passive:true});
     for(const type of ['scroll','resize'])
      window.visualViewport?.addEventListener(type,event=>{sample(event);},{passive:true});
    });
    // Rail Close on an uninterrupted exact positive shortcut returns to the
    // two original patch rows without creating a catalogue-close entry.
    for(const keyboard of [true,false]){
     await home.fill('Lifesprig');await home.press('Enter');await life.waitFor();
     if(keyboard)await life.press('Enter');else if(phone){
      await life.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));const hit=await visible(life);
      await items.touchscreen.tap(hit.x,hit.y);
     }else await life.click();
     await items.waitForURL('**/#item='+encodeURIComponent('unique:lifesprig:regular'));
     const originLength=await items.evaluate(()=>history.length);
     await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
     const close=lifePane.getByRole('button',{name:'Close item details',exact:true});
     if(keyboard)await close.press('Enter');else if(phone){
      await close.evaluate(el=>el.scrollIntoView({block:'nearest',behavior:'instant'}));const hit=await visible(close);
      await items.touchscreen.tap(hit.x,hit.y);
     }else await close.click();
     await items.waitForURL('**/#page=search-roadmap');await life.waitFor();
     assert.equal(await items.evaluate(()=>history.length),originLength);
     assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),lifeRows);
     assert.equal(await field.inputValue(),'Lifesprig');
     assert.equal(await items.locator('#count-global').innerText(),'Showing 1–2 of 2 matches');
     const settledAt=await items.evaluate(()=>performance.now()+200);
     // Check after the existing final 180ms guarded return adjustment, not
     // merely at the first synchronous focus. No change to action deadlines.
     try{
     await items.waitForFunction(when=>{const el=document.getElementById('search-global'),r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},settledAt);
     }catch(error){
      // Report facts only on failure. Keep the exact original predicate,
      // default 10-second deadline, and original thrown error.
      try{
       const witness=await items.evaluate(when=>{
        const el=document.getElementById('search-global'),r=el?.getBoundingClientRect();
        const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].map(e=>({
         id:e.id,cls:e.className,position:getComputedStyle(e).position,offsetHeight:e.offsetHeight,rect:e.getBoundingClientRect().toJSON()}));
        const top=Math.max(0,...sticky.filter(e=>e.offsetHeight&&e.position==='sticky').map(e=>e.rect.bottom));
        const hit=r?document.elementFromPoint(r.left+r.width/2,r.top+r.height/2):null;
        const brief=e=>e instanceof Element?{tag:e.tagName,id:e.id,cls:String(e.className),aria:e.getAttribute('aria-label')}:null;
        const hitChain=[];for(let e=hit;e&&hitChain.length<6;e=e.parentElement)hitChain.push(brief(e));
        const vv=window.visualViewport,page=document.querySelector('#page-search-roadmap'),style=page&&getComputedStyle(page);
        const marker=history.state?.globalSearchVisit;
        const saved=typeof globalSearchVisits!=='undefined'&&marker?globalSearchVisits.get(marker.key):null;
        const pending=typeof patchShortcutClosePending!=='undefined'?patchShortcutClosePending:null;
        const owner=typeof patchShortcutCloseOwner!=='undefined'?patchShortcutCloseOwner:null;
        const homeOwner=typeof patchShortcutHomeOwner!=='undefined'?patchShortcutHomeOwner:null;
        const clock=performance.now();
        return {predicates:{elapsed:clock>=when,focus:document.activeElement===el,top:!!r&&r.top>=top-.5,
         bottom:!!r&&r.bottom<=innerHeight+.5,hit:!!el&&el.contains(hit)},clock,when,
         active:brief(document.activeElement),field:brief(el),rect:r?.toJSON(),top,hitChain,sticky,
         viewport:{width:innerWidth,height:innerHeight,visual:vv?{width:vv.width,height:vv.height,offsetLeft:vv.offsetLeft,offsetTop:vv.offsetTop,pageLeft:vv.pageLeft,pageTop:vv.pageTop,scale:vv.scale}:null},
         scroll:{y:scrollY,x:scrollX,height:document.documentElement.scrollHeight,clientHeight:document.documentElement.clientHeight,max:document.documentElement.scrollHeight-innerHeight},
         page:{active:page?.classList.contains('active'),opacity:style?.opacity,transform:style?.transform,
          scrollBehavior:getComputedStyle(document.documentElement).scrollBehavior,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
          animations:typeof page?.getAnimations==='function'?page.getAnimations().slice(0,12).map(a=>({state:a.playState,time:a.currentTime})):null},
         hash:location.hash,historyLength:history.length,query:el?.value,count:document.getElementById('count-global')?.textContent,
         rows:[...document.querySelectorAll('#container-global .entry-row')].map(e=>e.dataset.eid),
         state:{searchMarker:!!marker,parent:!!marker?.parent,targetToken:!!history.state?.patchShortcutCloseToken,
          homeToken:!!history.state?.patchShortcutHomeToken,localSaved:!!saved,savedY:saved?.scrollY,
          savedQuery:saved?.values?.[0],savedOffset:saved?.page?.offset,
          savedFilterMatches:typeof rowPages!=='undefined'&&saved?rowPages.global?.key===saved.page?.key:null,
          pending:!!pending,owner:!!owner,homeOwner:!!homeOwner,sourceKeyMatches:!!(pending&&marker?.key===pending.sourceKey)},
         ring:window.__kocShortcutCloseTrace||null};
       },settledAt);
       console.error('SHORTCUT_CLOSE_SETTLED_FAILURE',JSON.stringify({engine,width,height,keyboard,witness}));
      }catch(diagnosticError){console.error('SHORTCUT_CLOSE_DIAGNOSTIC_UNAVAILABLE',String(diagnosticError));}
      throw error;
     }
     assert.ok((await visible(field)).focused);
     await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),'Lifesprig');
     assert.ok(await home.evaluate(el=>el===document.activeElement),'Close then Back returns Home, not the closed item');
    }
    // Forward is deliberately an ordinary catalogue arrival. Its Close stays
    // on the catalogue rather than trusting old paired history after traversal.
    await items.goForward();await life.waitFor();await items.goForward();
    await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
    await lifePane.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
    await items.waitForURL('**/#items');
    assert.equal(await field.inputValue(),'Lifesprig');
    await items.goBack();await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
    await items.goBack();await life.waitFor();await items.goBack();await home.waitFor();
    assert.equal(await home.inputValue(),'Lifesprig');
    // Keep existing Home search history checks above intact; use the same
    // Search document for exact filtered/versioned/generic negatives.
    await home.fill('Divine Orb');await home.press('Enter');
    await items.locator('[data-patch-current-item-shortcut="currency:divine-orb:regular"]').waitFor();
    const noShortcut=async()=>assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
    await items.locator('#source-global').selectOption('NUMERIC');await noShortcut();
    await items.locator('#source-global').selectOption('ALL');
    await items.locator('#cat-global').selectOption('Weapons');await noShortcut();
    await items.locator('#cat-global').selectOption('ALL');
    await items.locator('[data-vgroup="global"] [data-v="BUFF"]').click();await noShortcut();
    await items.locator('[data-vgroup="global"] [data-v="ALL"]').click();
    for(const term of ['Divine Orb 0.5.0','Orb','Mana Flask','Runemastered Divine Orb','Lifesprigg','Lifesprig 0.5.0','Legacy of Lifesprig','Runemastered Lifesprig','zzkocnomatch']){
     await field.fill(term);await noShortcut();
    }
    assert.equal(manifests.length,1,'one lazy manifest across miss and catalogue routes');
    if(width===1920){
     const itemHash='#item='+encodeURIComponent('unique:lifesprig:regular');
     const enterHome=async(query='Lifesprig')=>{await items.goto(base);await home.fill(query);await home.press('Enter');};
     const loadedLife=async()=>{await items.waitForURL('**/'+itemHash);await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();};
     const ordinaryClose=async()=>{await lifePane.getByRole('button',{name:'Close item details',exact:true}).press('Enter');await items.waitForURL('**/#items');};
     // The old Home token can survive a catalogue-to-patch scope switch:
     // this is not a direct Home patch search and may not own native Close.
     await enterHome('unique gloves');await items.waitForURL('**/#items');
     await items.getByRole('button',{name:'Patch changes',exact:true}).click();
     await field.fill('Lifesprig');await life.waitFor();await life.press('Enter');await loadedLife();await ordinaryClose();
     assert.equal(await field.inputValue(),'Lifesprig');
     // Even on a genuine Home predecessor, a changed filter then restored
     // exact query may not recover the original shortcut Close owner.
     await enterHome();await life.waitFor();
     await items.locator('#source-global').selectOption('NUMERIC');
     await life.waitFor({state:'detached'});
     assert.equal(await field.inputValue(),'Lifesprig');
     await items.locator('#source-global').selectOption('ALL');
     await life.waitFor();assert.equal(await field.inputValue(),'Lifesprig');
     assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),lifeRows);
     await life.press('Enter');await loadedLife();await ordinaryClose();
     // Modified button activation still follows its ordinary navigation,
     // but cannot mint the trusted unmodified shortcut Close owner.
     await enterHome();await life.waitFor();await life.click({modifiers:['Shift']});await loadedLife();await ordinaryClose();
     // A real list toggle is not the explicit rail Close, and Back cannot rearm.
     await enterHome();await life.waitFor();await life.press('Enter');await loadedLife();
     await items.getByRole('button',{name:'Details for Lifesprig',exact:true}).press('Enter');await items.waitForURL('**/#items');
     await items.goBack();await loadedLife();await ordinaryClose();
     // A catalogue edit replaces the selected route. The newly opened list
     // item may not retain the old exact shortcut receipt.
     await enterHome();await life.waitFor();await life.press('Enter');await loadedLife();
     await field.fill('Lifesprig ');await items.waitForURL('**/#items');
     const editedDetails=items.getByRole('button',{name:'Details for Lifesprig',exact:true});
     await items.waitForFunction(()=>{const field=document.getElementById('search-global'),b=document.querySelector('[data-item-id="unique:lifesprig:regular"][aria-expanded="false"]');return field?.value==='Lifesprig '&&b?.getClientRects().length>0;});
     assert.equal(await editedDetails.getAttribute('aria-expanded'),'false');
     assert.equal(await field.inputValue(),'Lifesprig ');assert.equal(await lifePane.count(),0);
     await editedDetails.press('Enter');await loadedLife();await ordinaryClose();
     assert.equal(await field.inputValue(),'Lifesprig ');
     // A fresh cold direct item has no local owner. Use the already
     // launched browser, a fresh isolated page/context, no prior hash entry.
     const coldClose=await browser.newPage({viewport:{width,height},isMobile:false,hasTouch:false,reducedMotion:'reduce'});
     try{
      coldClose.setDefaultTimeout(10000);
      await coldClose.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await coldClose.goto(base+itemHash);await coldClose.waitForURL('**/'+itemHash);
      const coldPane=coldClose.getByRole('region',{name:'Lifesprig item details',exact:true});
      await coldPane.locator('[data-current-weapon-tooltip] [data-lifesprig-grant-scaling]').waitFor();
      const coldVersion=coldClose.getByRole('combobox',{name:'Version',exact:true});
      const coldPager=coldClose.locator('.item-catalogue-pager');
      const coldBefore={...await coldClose.evaluate(()=>({length:history.length,token:history.state?.patchShortcutCloseToken||null,q:document.getElementById('search-global').value})),version:await coldVersion.inputValue(),pager:await coldPager.getAttribute('aria-label')};
      assert.equal(coldBefore.token,null);
      assert.equal(coldBefore.q,'');assert.equal(coldBefore.version,'current');
      // The cold direct item is on page 40 of the unfiltered pinned
      // catalogue, not page 1. Ordinary Close stays on its actual list page.
      assert.equal(coldBefore.pager,'Item catalogue pages: Page 40 of 90');
      const coldRows=coldClose.locator('[data-item-list] button[data-item-id]');
      const coldStatus=coldClose.locator('[data-item-status]');
      assert.deepEqual(await coldRows.evaluateAll(rows=>rows.map(row=>row.dataset.itemId)),['unique:lifesprig:regular']);
      assert.equal(await coldPager.isVisible(),false);
      assert.equal(await coldStatus.innerText(),'Showing the requested item. Close details to browse the catalogue.');
      await coldPane.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
      await coldClose.waitForURL('**/#items=40');await coldPane.waitFor({state:'detached'});
      const closedRow=coldClose.locator('[data-item-id="unique:lifesprig:regular"][aria-expanded="false"]');
      await closedRow.waitFor();assert.equal(await closedRow.count(),1);
      assert.equal(await coldRows.count(),25);assert.equal(await coldPager.isVisible(),true);
      assert.equal(await coldPager.getAttribute('aria-label'),coldBefore.pager);
      assert.equal(await coldClose.evaluate(()=>history.length),coldBefore.length+1);
      assert.equal(await coldClose.evaluate(()=>history.state?.patchShortcutCloseToken||null),null);
      assert.equal(await coldClose.locator('#search-global').inputValue(),coldBefore.q);
      assert.equal(await coldVersion.inputValue(),coldBefore.version);
      await coldClose.goBack();await coldClose.waitForURL('**/'+itemHash);
      await coldPane.locator('[data-current-weapon-tooltip] [data-lifesprig-grant-scaling]').waitFor();
      assert.equal(await coldPager.getAttribute('aria-label'),coldBefore.pager);
      assert.equal(await coldClose.evaluate(()=>history.state?.patchShortcutCloseToken||null),null);
      assert.equal(await coldClose.locator('#search-global').inputValue(),coldBefore.q);
      assert.equal(await coldVersion.inputValue(),coldBefore.version);
      assert.deepEqual(await coldRows.evaluateAll(rows=>rows.map(row=>row.dataset.itemId)),['unique:lifesprig:regular']);
      assert.equal(await coldPager.isVisible(),false);
      await coldClose.goForward();await coldClose.waitForURL('**/#items=40');await closedRow.waitFor();
      assert.equal(await coldRows.count(),25);assert.equal(await coldPager.isVisible(),true);
      assert.equal(await coldClose.evaluate(()=>history.length),coldBefore.length+1);
     }finally{await coldClose.close();}
     // A reloaded newly armed route has its stale destination token but no local owner.
     await enterHome();await life.waitFor();await life.press('Enter');await loadedLife();
     const reloadToken=await items.evaluate(()=>history.state?.patchShortcutCloseToken||null);assert.ok(reloadToken);
     await items.reload();await loadedLife();
     assert.equal(await items.evaluate(()=>history.state?.patchShortcutCloseToken||null),reloadToken);
     await ordinaryClose();assert.equal(await field.inputValue(),'Lifesprig');
     // Native document departure must clear even a BFCache-preserved owner.
     await enterHome();await life.waitFor();await life.press('Enter');await loadedLife();
     await items.goto(base+'?close-return-probe=1');await home.waitFor();
     await items.goBack();await loadedLife();await ordinaryClose();
    }
    if(width===320){
     // Real native history without Navigation API, reusing this page only
     // after all original lazy request/negative assertions have completed.
     await items.addInitScript(()=>Object.defineProperty(window,'navigation',{value:undefined,configurable:true}));
     await items.goto(base);await items.reload();assert.equal(await items.evaluate(()=>typeof window.navigation),'undefined');
     await home.fill('Lifesprig');await home.press('Enter');await life.waitFor();await life.press('Enter');
     await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
     const length=await items.evaluate(()=>history.length);
     const noNavFirstToken=await items.evaluate(()=>history.state?.patchShortcutCloseToken);assert.ok(noNavFirstToken);
     await lifePane.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
     await items.waitForURL('**/#page=search-roadmap');await life.waitFor();
     assert.equal(await items.evaluate(()=>history.length),length);
     assert.equal(await field.inputValue(),'Lifesprig');
     assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),lifeRows);
     await items.waitForFunction(when=>{const el=document.getElementById('search-global'),r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},await items.evaluate(()=>performance.now()+200));
     assert.ok((await visible(field)).focused);
     // Close restores the search field, not an offscreen result. Reach the
     // exact current-item shortcut through the real keyboard tab order.
     const reachLifeByTab=async()=>{
      const snapshot=()=>items.evaluate(()=>({
       hash:location.hash,length:history.length,q:document.getElementById('search-global').value,
       category:document.getElementById('cat-global').value,source:document.getElementById('source-global').value,
       scope:document.querySelector('[data-item-scope] [aria-pressed=true]')?.value,
       verdict:document.querySelector('[data-vgroup="global"] [aria-pressed=true]')?.dataset.v,
       count:document.getElementById('count-global').textContent,
       rows:[...document.querySelectorAll('#container-global .entry-row')].map(e=>e.dataset.eid),
       token:history.state?.patchShortcutCloseToken||null
      }));
      const before=await snapshot();
      assert.ok((await visible(field)).focused);
      for(let i=0;i<18&&!await life.evaluate(el=>el===document.activeElement);i++)await items.keyboard.press('Tab');
      assert.ok(await life.evaluate(el=>el===document.activeElement),'native Tab reaches the exact Lifesprig shortcut');
      await items.waitForFunction(()=>{
       const el=document.querySelector('[data-patch-current-item-shortcut="unique:lifesprig:regular"]');
       if(!el||document.activeElement!==el)return false;
       const r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
       return r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      });
      assert.ok((await visible(life)).focused);
      assert.deepEqual(await snapshot(),before);
     };
     await reachLifeByTab();await items.keyboard.press('Enter');await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
     const noNavSecondToken=await items.evaluate(()=>history.state?.patchShortcutCloseToken);
     assert.ok(noNavSecondToken&&noNavSecondToken!==noNavFirstToken);
     assert.equal(await items.evaluate(()=>history.length),length);
     await lifePane.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
     await items.waitForURL('**/#page=search-roadmap');await life.waitFor();
     assert.equal(await items.evaluate(()=>history.length),length);assert.equal(await field.inputValue(),'Lifesprig');
     assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),lifeRows);
     await items.waitForFunction(when=>{const el=document.getElementById('search-global'),r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},await items.evaluate(()=>performance.now()+200));
     assert.ok((await visible(field)).focused);await reachLifeByTab();
     await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),'Lifesprig');
     assert.ok(await home.evaluate(el=>el===document.activeElement));
     await items.goForward();await life.waitFor();await items.goForward();
     await lifeNative.locator('[data-lifesprig-grant-scaling]').waitFor();
     await lifePane.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
     await items.waitForURL('**/#items');assert.equal(await field.inputValue(),'Lifesprig');
    }
    if(width===1920){
     // Reuse this browser page in a fresh document: do not add history traffic
     // to the long preceding series of independent native journeys.
     await items.goto(base);
     // Independently reconstruct exact eligibility from actual loaded records.
     // The compiler's projection is metadata, not a second source of item stats.
     for(const [name,id,entry,marker,level,official] of [
      ['Aegis Aurora','unique:aegis-aurora:regular','p100-uni-2-aegis-aurora','[data-current-weapon-tooltip]'],
      ['Aegis Quarterstaff','base:aegis-quarterstaff:regular','p100-gear-weapon-aegis-quarterstaff','[data-item-base-observation]'],
      ['Corvus Mantle','base:corvus-mantle:regular','p100-gear-base-corvus-mantle','[data-item-base-observation]',67,'https://pathofexile2.com/community/post/683#:~:text=The%20Conqueror%20Plate%2C%20Corvus%20Mantle'],
      ['Death Mask','base:death-mask:regular','p100-gear-base-death-mask','[data-item-base-observation]',61,'https://pathofexile2.com/community/post/683#:~:text=The%20following%20base%20types%20now%20have%20a%20level%20requirement%20of%2061']
     ]){
      const before=details.length;
      await home.fill(name);await home.press('Enter');
      const button=items.locator('[data-patch-current-item-shortcut="'+id+'"]');
      await button.waitFor();
      assert.equal(await button.innerText(),'View current item: '+name+' →');
      assert.equal(await items.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
      assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),[entry]);
      assert.equal(details.length,before);
      await button.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await button.focus();
      assert.ok((await visible(button)).focused);
      await items.keyboard.press('Enter');await items.waitForURL('**/#item='+encodeURIComponent(id));
      const panel=items.getByRole('region',{name:name+' item details',exact:true});
      await panel.locator(marker).waitFor();
      assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
      assert.equal(await field.inputValue(),name);
      if(level){
       // These existing base cards have separate official launch requirements
       // and 1.0.0.2 game-file base stats, not a complete 1.0.1 profile.
       assert.equal(await panel.locator(marker+' h4').innerText(),'Base stats from the 1.0.0.2 game files');
       const required=panel.getByText('Required level',{exact:true}).locator('+ dd');
       assert.equal(await required.count(),1);
       assert.equal(await required.innerText(),level+' Read official source ↗');
       assert.equal(await required.locator('a').getAttribute('href'),official);
       assert.equal(await panel.locator('[data-item-historical-ranges]').count(),1);
       assert.equal(await panel.locator('[data-item-historical-ranges] > summary').innerText(),'Older base stats (0.5.5.10)');
      }
      const length=await items.evaluate(()=>history.length);
      let visitToken=await items.evaluate(()=>history.state?.patchShortcutCloseToken);assert.ok(visitToken);
      if(name==='Aegis Aurora'||name==='Corvus Mantle')await items.goBack();
      else await panel.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
      await items.waitForURL('**/#page=search-roadmap');await button.waitFor();
      assert.equal(await items.evaluate(()=>history.length),length);
      assert.equal(await field.inputValue(),name);
      assert.equal(await items.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
      assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),[entry]);
      // Both native Back and owned Close restore the Search input, not the
      // asynchronously recreated shortcut. Check the final guarded layout.
      const returnedAt=await items.evaluate(()=>performance.now()+200);
      await items.waitForFunction(when=>{
       const el=document.getElementById('search-global'),r=el.getBoundingClientRect();
       const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
       return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      },returnedAt);
      assert.ok((await visible(field)).focused,'exact restored Search input is visible, hit-testable and focused: '+name);
      await visible(button);
      if(name==='Aegis Aurora'){
       // A native Back restores a genuine Home-authored source, not an old
       // item receipt. Each fresh trusted CTA activation gets a fresh token.
       // Repeat after an owned Close as well as after the first native Back.
       for(let i=0;i<2;i++){
        await button.press('Enter');await items.waitForURL('**/#item='+encodeURIComponent(id));
        await panel.locator(marker).waitFor();
        const freshToken=await items.evaluate(()=>history.state?.patchShortcutCloseToken);
        assert.ok(freshToken&&freshToken!==visitToken);visitToken=freshToken;
        assert.equal(await items.evaluate(()=>history.length),length);
        assert.equal(await field.inputValue(),name);
        await panel.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
        await items.waitForURL('**/#page=search-roadmap');await button.waitFor();
        assert.equal(await items.evaluate(()=>history.length),length);
        assert.equal(await field.inputValue(),name);assert.equal(await items.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
        assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),[entry]);
        assert.equal(await items.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
        const afterClose=await items.evaluate(()=>performance.now()+200);
        await items.waitForFunction(when=>{const el=document.getElementById('search-global'),r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},afterClose);
        assert.ok((await visible(field)).focused);await visible(button);
       }
       // Forward is not a new authorized CTA. Even after Back again from its
       // deliberately unowned target, a new click cannot recover an old token.
       await items.goForward();await panel.locator(marker).waitFor();
       assert.equal(await items.evaluate(()=>history.state?.patchShortcutCloseToken),visitToken);
       assert.equal(await items.evaluate(()=>history.length),length);
       await items.goBack();await items.waitForURL('**/#page=search-roadmap');await button.waitFor();
       assert.equal(await items.evaluate(()=>history.length),length);assert.equal(await field.inputValue(),name);
       assert.equal(await items.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
       assert.equal(await items.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
       assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),[entry]);
       const afterForwardBack=await items.evaluate(()=>performance.now()+200);
       await items.waitForFunction(when=>{const el=document.getElementById('search-global'),r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},afterForwardBack);
       assert.ok((await visible(field)).focused);await visible(button);
       await button.press('Enter');await items.waitForURL('**/#item='+encodeURIComponent(id));await panel.locator(marker).waitFor();
       assert.equal(await items.evaluate(()=>history.state?.patchShortcutCloseToken||null),null);
       assert.equal(await items.evaluate(()=>history.length),length);assert.equal(await field.inputValue(),name);
       assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
       await panel.getByRole('button',{name:'Close item details',exact:true}).press('Enter');
       await items.waitForURL('**/#items');assert.equal(await field.inputValue(),name);
       assert.equal(await items.evaluate(()=>history.length),length+1);
       assert.equal(await items.locator('[data-item-scope] button[value="items"]').getAttribute('aria-pressed'),'true');
       await items.goBack();await panel.locator(marker).waitFor();
       assert.equal(await items.evaluate(()=>history.state?.patchShortcutCloseToken||null),null);
       await items.goBack();await items.waitForURL('**/#page=search-roadmap');await button.waitFor();
       assert.equal(await field.inputValue(),name);
       assert.equal(await items.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
       assert.equal(await items.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
       assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),[entry]);
      }
      await items.goBack();await home.waitFor();
      assert.equal(await home.inputValue(),name);assert.ok(await home.evaluate(el=>el===document.activeElement));
     }
     await home.fill('Aegis Aurora');await home.press('Enter');
     const generated=items.locator('[data-patch-current-item-shortcut="unique:aegis-aurora:regular"]');
     await generated.waitFor();
     await generated.press('Enter');
     const rearmPanel=items.getByRole('region',{name:'Aegis Aurora item details',exact:true});
     await rearmPanel.locator('[data-current-weapon-tooltip]').waitFor();
     await items.goBack();await generated.waitFor();
     await field.fill('Aegis Aurora ');await field.fill('Aegis Aurora');await generated.waitFor();
     await generated.press('Enter');await rearmPanel.locator('[data-current-weapon-tooltip]').waitFor();
     assert.equal(await items.evaluate(()=>history.state?.patchShortcutCloseToken||null),null);
     await rearmPanel.getByRole('button',{name:'Close item details',exact:true}).press('Enter');await items.waitForURL('**/#items');
     await items.goBack();await rearmPanel.locator('[data-current-weapon-tooltip]').waitFor();await items.goBack();await generated.waitFor();
     for(const [selector,value] of [['#source-global','NUMERIC'],['#cat-global','Weapons']]){
      await items.locator(selector).selectOption(value);await generated.waitFor({state:'detached'});
      assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
      await items.locator(selector).selectOption('ALL');await generated.waitFor();
     }
     await items.locator('[data-vgroup="global"] [data-v="BUFF"]').click();await generated.waitFor({state:'detached'});
     assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
     await items.locator('[data-vgroup="global"] [data-v="ALL"]').click();await generated.waitFor();
     await field.fill('Corvus Mantle');
     const armourShortcut=items.locator('[data-patch-current-item-shortcut="base:corvus-mantle:regular"]');await armourShortcut.waitFor();
     for(const [selector,value] of [['#source-global','NUMERIC'],['#cat-global','Weapons']]){
      await items.locator(selector).selectOption(value);await armourShortcut.waitFor({state:'detached'});
      assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
      await items.locator(selector).selectOption('ALL');await armourShortcut.waitFor();
     }
     for(const term of ['Aegis Aurora 0.5.0','Legacy of Aegis Aurora','Runemastered Aegis Aurora','Wyrm Quarterstaff','Two-Stone Ring','Aegis Aurorra','Corvus Mantle 0.5.0','Runeforged Corvus Mantle','Runemastered Corvus Mantle','Corvus Mantlle','Death Mask 0.5.0','Runemastered Death Mask','Death Maks']){
      await field.fill(term);assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
     }
     // All emitted names resolve to their exact identity against the verified
     // runtime index+ledger; ambiguity, variant, and old source invalidate it.
     const projection=await items.evaluate(async()=>{
      const {items}=await loadCatalogueManifest();
      const expected=Object.entries(GUIDE_PATCH_ITEM_PROJECTION);
      const armourNames=['conqueror plate','corvus mantle','death mask','engraved bracers','enlightened robe','exquisite vest','havoc raiment','heroic armour','magus tiara','ornate gauntlets','revered vestments','utility wraps'];
      const armour=expected.filter(([term])=>armourNames.includes(term));
      const previous=Object.fromEntries(expected.filter(([term])=>!armourNames.includes(term)));
      const previousDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(previous)))),b=>b.toString(16).padStart(2,'0')).join('');
      const invalid=expected.filter(([term,id])=>exactProjectedCurrentItem(items,term,id)?.id!==id);
      const armourTerm='corvus mantle',armourId='base:corvus-mantle:regular',armourRow=items.find(r=>r.id===armourId);
      const armReject=override=>exactProjectedCurrentItem(items.map(r=>r===armourRow?{...r,...override}:r),armourTerm,armourId)===null;
      const armEntry=DATA.entries.find(e=>e.id==='p100-gear-base-corvus-mantle');
      const armOldSource=exactProjectedCurrentItem(items,armourTerm,armourId,DATA.entries.map(e=>e===armEntry?{...e,ver:'0.5.0'}:e))===null;
      const armWrongCategory=exactProjectedCurrentItem(items,armourTerm,armourId,DATA.entries.map(e=>e===armEntry?{...e,cat:'Skills'}:e))===null;
      const armWrongKind=exactProjectedCurrentItem(items,armourTerm,armourId,DATA.entries.map(e=>e===armEntry?{...e,gear_kind:'unique'}:e))===null;
      const armCollision=exactProjectedCurrentItem([...items,{...armourRow,id:'base:other-corvus:regular'}],armourTerm,armourId)===null;
      const term='aegis quarterstaff',id='base:aegis-quarterstaff:regular';
      const row=items.find(r=>r.id===id);
      const reject=override=>exactProjectedCurrentItem(items.map(r=>r===row?{...r,...override}:r),term,id)===null;
      const collision=exactProjectedCurrentItem([...items,{...row,id:'base:other:regular'}],term,id)===null;
      return {n:expected.length,invalid,collision,armour,previousDigest,curated:Object.entries(patchCurrentItemNames),armOldSource,armWrongCategory,armWrongKind,armCollision,
       armOld:armReject({historical_identity:true}),armVariant:armReject({variant:'runemastered'}),armAlias:armReject({aliases:['Former Corvus Mantle']}),armRemoved:armReject({filter_statuses:['removed']}),
       old:reject({historical_identity:true}),
       variant:reject({variant:'runemastered'}),alias:reject({aliases:['Old alias']}),
       removed:reject({filter_statuses:['removed']}),join:reject({ledger_ids:[]}),
       names:['Legacy of Aegis Aurora','Runemastered Aegis Aurora','Two-Stone Ring','Wyrm Quarterstaff','Molten Tenet','Aegis Aurorra','Aegis Aurora 0.5.0'].map(q=>patchCurrentItemId(q))};
     });
     assert.equal(projection.n,159);assert.deepEqual(projection.invalid,[]);
     const expectedArmour=['conqueror plate','corvus mantle','death mask','engraved bracers','enlightened robe','exquisite vest','havoc raiment','heroic armour','magus tiara','ornate gauntlets','revered vestments','utility wraps'];
     assert.deepEqual(projection.armour,expectedArmour.map(term=>[term,'base:'+term.replaceAll(' ','-')+':regular']));
     assert.equal(projection.previousDigest,'bbf772325f26221a925a5ecc26b0713deb6614d5c56b444e69e0df19bf392d21');
     assert.deepEqual(projection.curated,[['chaos orb','currency:chaos-orb:regular'],['divine orb','currency:divine-orb:regular'],['vaal orb','currency:vaal-orb:regular'],['exalted orb','currency:exalted-orb:regular'],['regal orb','currency:regal-orb:regular'],['ultimate mana flask','flask:ultimate-mana-flask:regular'],['lifesprig','unique:lifesprig:regular']]);
     for(const k of ['collision','old','variant','alias','removed','join','armOldSource','armWrongCategory','armWrongKind','armCollision','armOld','armVariant','armAlias','armRemoved'])assert.equal(projection[k],true,k);
     assert.deepEqual(projection.names,Array(7).fill(null));
     // Exact source-name pair: keep the old announcement and current hotfix
     // as separate patch results; both names open the same regular Jewel.
     await items.goto(base);
     const sovereignId='unique:conqueror-s-demand:regular';
     const sovereign=items.locator('[data-patch-current-item-shortcut='+JSON.stringify(sovereignId)+']');
     const sovereignPanel=items.getByRole('region',{name:"Conqueror's Demand item details",exact:true});
     const sovereignFacts=sovereignPanel.locator('[data-current-projected-tooltip="1.0.0b"]');
     const verifySovereign=async(name)=>{
      await sovereignFacts.waitFor();
      assert.equal(await items.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
      assert.equal(await field.inputValue(),name);
      assert.match(await sovereignFacts.innerText(),/1\.0\.0b · Diamond/);
      assert.match(await sovereignFacts.innerText(),/listed as Pale Sovereign's Demand/);
      for(const value of ['Limited to: 1','Grants a random Lesser Affinity','Grants a random Moderate Affinity'])assert.match(await sovereignFacts.innerText(),new RegExp(value));
      assert.doesNotMatch(await sovereignFacts.innerText(),/Greater Affinity/);
      for(const [marker,href] of [['[data-item-official-followup="24401"]','https://pathofexile2.com/community/post/24401'],['[data-item-official-followup="25208"]','https://pathofexile2.com/community/post/25208'],['[data-item-patch-announcement="1.0.0c"]','https://pathofexile2.com/community/post/12865'],['[data-pale-sovereign-greater-count="1.0.0c"]','https://vaal.tools/uniques/pale_sovereign_s_demand/#:~:text=Greater%20Affinity']]){
       assert.equal(await sovereignPanel.locator(marker+' a').getAttribute('href'),href);
      }
     };
     for(const [name,rows] of [
      ['Pale Sovereign’s Demand',['p101-hf3-pale-sovereign-affinities']],
      ['Conqueror’s Demand',['p101-hf3-pale-sovereign-affinities','p100-uni-2-conqueror-s-demand']]
     ]){
      const before=details.length,count='Showing 1–'+rows.length+' of '+rows.length+' matches';
      await home.fill(name);await home.press('Enter');await sovereign.waitFor();
      const verifySearch=async()=>{
       assert.equal(await field.inputValue(),name);
       assert.equal(await items.locator('#count-global').innerText(),count);
       assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),rows);
       assert.equal(await items.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
       assert.equal(await sovereign.innerText(),'View current item: Pale Sovereign’s Demand (Conqueror’s Demand) →');
      };
      await verifySearch();assert.equal(details.length,before,'no item detail prefetch');
      assert.equal(await sovereign.count(),1);assert.ok(await items.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await tabToClear(items,sovereign);assert.ok((await visible(sovereign)).focused);
      await items.keyboard.press('Enter');await items.waitForURL('**/#item='+encodeURIComponent(sovereignId));
      await verifySovereign(name);
      const depth=await items.evaluate(()=>history.length);
      let token=await items.evaluate(()=>history.state?.patchShortcutCloseToken);assert.ok(token);
      const settledReturn=async()=>{
       await items.waitForURL('**/#page=search-roadmap');await sovereign.waitFor();await verifySearch();
       assert.equal(await items.evaluate(()=>history.length),depth);
       const when=await items.evaluate(()=>performance.now()+200);
       await items.waitForFunction(when=>{const el=document.getElementById('search-global'),r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));return performance.now()>=when&&document.activeElement===el&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},when);
       assert.ok((await visible(field)).focused);
      };
      await items.goBack();await settledReturn();
      for(let i=0;i<2;i++){
       await tabToClear(items,sovereign);assert.ok((await visible(sovereign)).focused);
       await items.keyboard.press('Enter');await items.waitForURL('**/#item='+encodeURIComponent(sovereignId));await verifySovereign(name);
       const next=await items.evaluate(()=>history.state?.patchShortcutCloseToken);assert.ok(next&&next!==token);token=next;
       await sovereignPanel.getByRole('button',{name:'Close item details',exact:true}).press('Enter');await settledReturn();
      }
      await items.goForward();await verifySovereign(name);
      await sovereignPanel.getByRole('button',{name:'Close item details',exact:true}).press('Enter');await items.waitForURL('**/#items');
      assert.equal(await field.inputValue(),name);assert.equal(await items.evaluate(()=>history.length),depth+1);
      await items.goBack();await verifySovereign(name);await items.goBack();await sovereign.waitFor();await verifySearch();
      await items.goBack();await home.waitFor();assert.equal(await home.inputValue(),name);assert.ok(await home.evaluate(el=>el===document.activeElement));
     }
     await home.fill('Pale Sovereign’s Demand');await home.press('Enter');await sovereign.waitFor();
     for(const [selector,value] of [['#source-global','NUMERIC'],['#cat-global','Weapons']]){
      await items.locator(selector).selectOption(value);await sovereign.waitFor({state:'detached'});
      assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
      await items.locator(selector).selectOption('ALL');await sovereign.waitFor();
     }
     const aliasModel=await items.evaluate(async()=>{
      const {items}=await loadCatalogueManifest(),id='unique:conqueror-s-demand:regular',r=items.find(x=>x.id===id),term='pale sovereigns demand';
      const reject=override=>exactSovereignDemandItem(items.map(x=>x===r?{...r,...override}:x),term)===null;
      const eReject=(id,override)=>exactSovereignDemandItem(items,term,DATA.entries.map(x=>x.id===id?{...x,...override}:x))===null;
      const negatives=['Pale Sovereign’s Demand 1.0.0','Conqueror’s Demand 0.5.0','Runemastered Pale Sovereign’s Demand','Runeforged Conqueror’s Demand','Pale Sovereign’s Demmand','Pale Sovereign','Conqueror’s Demand Jewel'];
      return {positive:['Pale Sovereign’s Demand',"Conqueror's Demand"].map(q=>[patchCurrentItemId(q),exactSovereignDemandItem(items,normalizeLedgerSearch(q))?.id]),
       negative:negatives.map(q=>patchCurrentItemId(q)),rejects:[reject({name:'Other'}),reject({kind:'base'}),reject({slot:'Ring'}),reject({variant:'runemastered'}),reject({aliases:[]}),reject({aliases:["Pale Sovereign's Demand","Other"]}),reject({patch101:false}),reject({historical_identity:true}),reject({renamed_to:'Other'}),reject({withdrawn_filter_notice:true}),reject({ledger_ids:[]}),reject({filter_statuses:['removed']}),exactSovereignDemandItem([...items,{...r,id:'unique:other:regular'}],term)===null,eReject('p100-uni-2-conqueror-s-demand',{ver:'0.5.0'}),eReject('p101-hf3-pale-sovereign-affinities',{source_url:'https://example.invalid'}),exactSovereignDemandItem(items,term,DATA.entries,{'p101-hf3-pale-sovereign-affinities':true})===null]};
     });
     assert.deepEqual(aliasModel.positive,[[sovereignId,sovereignId],[sovereignId,sovereignId]]);
     assert.deepEqual(aliasModel.negative,Array(7).fill(null));assert.deepEqual(aliasModel.rejects,Array(16).fill(true));
     for(const [term,id] of [['Conqueror’s Demand 1.0.0','p100-uni-2-conqueror-s-demand'],['Pale Sovereign’s Demand 1.0.1','p101-hf3-pale-sovereign-affinities']]){
      await field.fill(term);await items.locator('#container-global [data-eid='+JSON.stringify(id)+']').waitFor();
      assert.deepEqual(await items.locator('#container-global .entry-row').evaluateAll(es=>es.map(e=>e.dataset.eid)),[id]);
      assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
     }
     for(const term of ['Pale Sovereign’s Demand 1.0.0','Conqueror’s Demand 1.0.0','Conqueror’s Demand 0.5.0','Runemastered Pale Sovereign’s Demand','Runeforged Conqueror’s Demand','Pale Sovereign’s Demmand','Pale Sovereign']){
      await field.fill(term);assert.equal(await items.locator('#container-global .patch-current-item-shortcut').count(),0);
     }

    }
    console.log('PASS',engine,width,'exact named catalogue recovery, query and Home Back, broad and filtered controls');
   }finally{await items.close();}
   const jewels=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   try{
    jewels.setDefaultTimeout(10000);
    const detailRequests=[],errors=[];jewels.on('pageerror',e=>errors.push(e.message));
    jewels.on('request',r=>{if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(r.url()))detailRequests.push(r.url());});
    await jewels.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await jewels.goto(base);
    const home=jewels.locator('#home-build-query'),field=jewels.locator('#search-global');
    for(const [name,id,query,n] of [["Lesser Jeweller's Orb","currency:lesser-jeweller-s-orb:regular","Lesser Jeweller’s Orb",3],["Greater Jeweller's Orb","currency:greater-jeweller-s-orb:regular","Greater Jeweler's Orb",4],["Perfect Jeweller's Orb","currency:perfect-jeweller-s-orb:regular","Perfect Jewellers Orb",5]]){
     const before=detailRequests.length;
     await home.fill(query);await home.press('Enter');
     const direct=jewels.getByRole('button',{name:'View item: '+name+', Orb, 1 catalogue match',exact:true});
     await direct.waitFor();
     assert.equal(await direct.getAttribute('data-exact-catalogue-match'),id);
     assert.equal(await field.inputValue(),query);
     assert.equal(await direct.locator('img').count(),0);
     assert.equal(detailRequests.length,before,'exact current hint is index-only');
     await direct.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await direct.focus();
     assert.ok((await visible(direct)).focused);
     await jewels.keyboard.press('Enter');await jewels.waitForURL('**/#item='+encodeURIComponent(id));
     const detail=jewels.getByRole('region',{name:name+' item details',exact:true}).locator('[data-current-basic-currency101]');
     await detail.waitFor();
     assert.equal(await detail.locator('p').first().innerText(),'Set a Skill Gem to '+n+' support sockets total. Use it only on a gem with fewer than '+n+' support sockets. Right-click the orb, then left-click the Skill Gem.');
     assert.equal(await detail.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
     assert.equal(await jewels.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
     await jewels.goBack();await direct.waitFor();
     assert.equal(await field.inputValue(),query);
     await jewels.goBack();await home.waitFor();
     assert.equal(await home.inputValue(),query);assert.ok(await home.evaluate(el=>el===document.activeElement));
    }
    // Observe the real scheduled exact-hint function after its actual query guard.
    // No timer replacement, forced result, or sleep-only negative: the original stays authoritative.
    await jewels.evaluate(()=>{
     const native=exactCurrentCatalogueHint;
     window.__jewellerHintReceipts=[];
     exactCurrentCatalogueHint=function(...args){
      const result=Reflect.apply(native,this,args);
      window.__jewellerHintReceipts.push({query:args[1],id:result?.id??null});
      return result;
     };
    });
    const miss=jewels.locator('#container-global .search-miss');
    for(const term of ['Jeweller','Jeweler','Lesser Jeweller','Runemastered Lesser Jeweller’s Orb']){
     const before=await jewels.evaluate(()=>window.__jewellerHintReceipts.length);
     if(term==='Jeweller'){await home.fill(term);await home.press('Enter');}
     else await field.fill(term);
     await jewels.waitForFunction(({term,before})=>{
      const search=document.querySelector('#page-search-roadmap.active #search-global');
      return search?.value===term&&window.__jewellerHintReceipts.slice(before).some(r=>r.query===term);
     },{term,before});
     const receipt=await jewels.evaluate(({term,before})=>window.__jewellerHintReceipts.slice(before).filter(r=>r.query===term),{term,before});
     assert.ok(receipt.length>0&&receipt.every(r=>r.id===null),JSON.stringify(receipt));
     await miss.waitFor();
     assert.equal(await field.inputValue(),term);
     assert.equal(await miss.getByRole('button',{name:'Search all items',exact:true}).count(),1);
     assert.equal(await miss.locator('[data-exact-catalogue-match]').count(),0);
    }
    assert.deepEqual(errors,[]);
   }finally{await jewels.close();}
   // A rejected lookup while the immutable index is still downloading
   // must not publish results from controls that never committed to history.
   const cold=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
   let releaseCold,seenCold;
   const coldGate=new Promise(r=>releaseCold=r),coldStarted=new Promise(r=>seenCold=r);
   try{
    cold.setDefaultTimeout(10000);
    const coldErrors=[];cold.on('pageerror',e=>coldErrors.push(e.message));
    const sourceHash='#item='+encodeURIComponent('socketable:jiquani-s-thesis:regular');
    await cold.addInitScript(({sourceHash})=>{
     window.__rejectCatalogueHistory=true;
     window.__catalogueQuotaAttempts=0;
     window.__coldIndexDigestResolved=0;
     const nativeReplace=History.prototype.replaceState;
     History.prototype.replaceState=function(state,title,url){
      if(window.__rejectCatalogueHistory&&location.hash===sourceHash&&url==='#items'){
       window.__catalogueQuotaAttempts++;
       throw new DOMException('Attempt to use history.replaceState() more than 100 times per 10 seconds','SecurityError');
      }
      return nativeReplace.apply(this,arguments);
     };
     // Observe the actual digest completion, not just network arrival.
     const nativeDigest=SubtleCrypto.prototype.digest;
     SubtleCrypto.prototype.digest=function(algorithm,bytes){
      return nativeDigest.apply(this,arguments).then(result=>{
       if(bytes?.byteLength>100000){
        const text=new TextDecoder().decode(bytes);
        if(text.includes('"items"')&&text.includes('socketable:jiquani-s-thesis:regular')&&text.includes('socketable:legacy-of-aegis-aurora:regular'))window.__coldIndexDigestResolved++;
       }
       return result;
      });
     };
    },{sourceHash});
    let indexRequests=0,detailRequests=0;
    await cold.route('**/*',async r=>{
     const url=r.request().url();
     if(!url.startsWith(base))return r.abort();
     if(/\/data\/item-catalogue\/index\.[a-f0-9]{64}\.json$/.test(url)){
      indexRequests++;seenCold();await coldGate;
     }else if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(url))detailRequests++;
     return r.continue();
    });
    await cold.goto(base+sourceHash,{waitUntil:'commit'});await coldStarted;
    const coldField=cold.getByRole('combobox',{name:'Search item catalogue',exact:true});
    const coldVersion=cold.getByRole('combobox',{name:'Version',exact:true});
    await coldVersion.waitFor();
    const depth=await cold.evaluate(()=>history.length);
    await coldVersion.selectOption('all');
    const historyRetry=cold.getByRole('button',{name:'Retry item search',exact:true});
    await historyRetry.waitFor();
    await coldField.fill('Legacy of Aegis Aurora');
    await coldVersion.selectOption('current');
    assert.equal(await cold.evaluate(()=>window.__catalogueQuotaAttempts),1,'newest draft must not spam rejected History');
    assert.equal(new URL(cold.url()).hash,sourceHash);
    assert.equal(await coldField.inputValue(),'Legacy of Aegis Aurora');
    assert.equal(await coldVersion.inputValue(),'current');
    const wrapper=cold.locator('#item-catalogue-list'),disclosure=cold.locator('button[aria-controls="item-catalogue-list"]'),pager=cold.locator('.item-catalogue-pager'),oldStatus=cold.locator('[data-item-status]');
    for(const loc of [wrapper,disclosure,pager,oldStatus])assert.ok(await loc.evaluate(el=>el.hidden&&el.inert));
    assert.equal(await disclosure.isVisible(),false);assert.equal(await wrapper.isVisible(),false);
    const received=cold.waitForResponse(r=>/\/data\/item-catalogue\/index\.[a-f0-9]{64}\.json$/.test(r.url()));
    releaseCold();const response=await received;assert.ok(response.ok());await response.finished();
    await cold.waitForFunction(()=>window.__coldIndexDigestResolved===1);
    await cold.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.equal(await cold.locator('[data-item-list] button[data-item-id]').count(),0,'late old index must not render under uncommitted controls');
    assert.equal(detailRequests,0,'pending cold exact link must not load a stale detail');
    assert.equal(await historyRetry.isVisible(),true);
    for(const loc of [wrapper,disclosure,pager,oldStatus])assert.ok(await loc.evaluate(el=>el.hidden&&el.inert));
    assert.equal(await disclosure.isVisible(),false);assert.equal(await wrapper.isVisible(),false);
    assert.equal(new URL(cold.url()).hash,sourceHash);
    assert.equal(await cold.evaluate(()=>history.length),depth);
    await cold.evaluate(()=>{window.__rejectCatalogueHistory=false;});
    await historyRetry.press('Enter');
    const exactCurrent=cold.getByRole('button',{name:'Details for Legacy of Aegis Aurora',exact:true});
    await exactCurrent.waitFor();
    assert.equal(await exactCurrent.getAttribute('data-item-id'),'socketable:legacy-of-aegis-aurora:regular');
    assert.equal(await exactCurrent.getAttribute('aria-expanded'),'false');
    assert.equal(new URL(cold.url()).hash,'#items');
    assert.equal(await coldField.inputValue(),'Legacy of Aegis Aurora');
    assert.equal(await coldVersion.inputValue(),'current');
    assert.equal(await cold.evaluate(()=>history.length),depth);
    assert.equal(await historyRetry.count(),0);
    assert.equal(await wrapper.evaluate(el=>el.hidden||el.inert),false);
    assert.deepEqual(await disclosure.evaluate(el=>[el.hidden,el.inert,el.getAttribute('aria-expanded'),getComputedStyle(el).display]),[true,false,'true','none']);
    assert.ok(await wrapper.isVisible(),'exact recovered result is visible after native Retry');
    assert.equal(await cold.getByRole('button',{name:"Details for Jiquani's Thesis",exact:true}).count(),0);
    assert.equal(indexRequests,1,'reuse the one genuinely completed index');
    assert.equal(detailRequests,0,'no expanded detail before explicit activation');
    assert.deepEqual(coldErrors,[]);
    console.log('PASS',engine,width,'rejected cold-index lookup retains newest draft, old async render cancelled, exact native Retry');
   }finally{releaseCold();await cold.close();}
   if(width===390){
    const moduleHeld=await browser.newPage({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'reduce'});
    let releaseModule,seenModule;
    const moduleGate=new Promise(r=>releaseModule=r),moduleStarted=new Promise(r=>seenModule=r);
    try{
     moduleHeld.setDefaultTimeout(10000);
     const moduleErrors=[];moduleHeld.on('pageerror',e=>moduleErrors.push(e.message));
     const sourceHash='#item='+encodeURIComponent('socketable:jiquani-s-thesis:regular');
     await moduleHeld.addInitScript(({sourceHash})=>{
      window.__rejectModuleHistory=true;window.__moduleQuotaAttempts=0;
      const nativeReplace=History.prototype.replaceState;
      History.prototype.replaceState=function(state,title,url){
       if(window.__rejectModuleHistory&&location.hash===sourceHash&&url==='#items'){
        window.__moduleQuotaAttempts++;
        throw new DOMException('Attempt to use history.replaceState() more than 100 times per 10 seconds','SecurityError');
       }
       return nativeReplace.apply(this,arguments);
      };
     },{sourceHash});
     let moduleRequests=0,indexRequests=0,detailRequests=0;
     await moduleHeld.route('**/*',async r=>{
      const url=r.request().url();
      if(!url.startsWith(base))return r.abort();
      if(/\/assets\/item-catalogue\.[a-f0-9]{64}\.js$/.test(url)){
       moduleRequests++;seenModule(url);await moduleGate;
      }else if(/\/data\/item-catalogue\/index\.[a-f0-9]{64}\.json$/.test(url))indexRequests++;
      else if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(url))detailRequests++;
      return r.continue();
     });
     await moduleHeld.goto(base+sourceHash,{waitUntil:'commit'});
     const moduleURL=await moduleStarted;
     const field=moduleHeld.getByRole('combobox',{name:'Search item catalogue',exact:true});
     await field.waitFor();
     const depth=await moduleHeld.evaluate(()=>history.length);
     await field.fill('Legacy of Aegis Aurora');
     const retry=moduleHeld.getByRole('button',{name:'Retry item search',exact:true});await retry.waitFor();
     assert.equal(await moduleHeld.evaluate(()=>window.__moduleQuotaAttempts),1);
     assert.equal(new URL(moduleHeld.url()).hash,sourceHash);
     assert.ok(await moduleHeld.locator('[data-item-status]').evaluate(e=>e.hidden&&e.inert));
     assert.ok(await moduleHeld.locator('[data-item-list]').evaluate(e=>e.hidden&&e.inert));
     // Observe the actual guide's existing promise, not a second import()
     // call. Concurrent dynamic imports can issue separate WebKit requests.
     assert.match(new URL(moduleURL).pathname,/\/assets\/item-catalogue\.[a-f0-9]{64}\.js$/);
     const evaluated=moduleHeld.evaluate(async()=>{
      const pending=itemCatalogueModule;
      if(!pending||typeof pending.then!=='function')throw Error('The guide did not start its catalogue module import');
      return typeof (await pending).mountItemCatalogue==='function';
     });
     releaseModule();assert.equal(await evaluated,true);
     assert.equal(moduleRequests,1,'the original guide import was the sole transport before Retry');
     await moduleHeld.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
     assert.equal(await moduleHeld.getByRole('combobox',{name:'Version',exact:true}).count(),0,'abandoned cold import must not mount');
     assert.equal(await moduleHeld.locator('[data-item-list] button[data-item-id]').count(),0);
     assert.equal(await field.inputValue(),'Legacy of Aegis Aurora');
     assert.equal(await retry.isVisible(),true);
     assert.equal(indexRequests,0,'abandoned import must not start the catalogue index');
     assert.equal(detailRequests,0);
     await moduleHeld.evaluate(()=>{window.__rejectModuleHistory=false;});
     await retry.press('Enter');
     const exact=moduleHeld.getByRole('button',{name:'Details for Legacy of Aegis Aurora',exact:true});
     await exact.waitFor();
     assert.equal(await exact.getAttribute('data-item-id'),'socketable:legacy-of-aegis-aurora:regular');
     assert.equal(await exact.getAttribute('aria-expanded'),'false');
     assert.equal(new URL(moduleHeld.url()).hash,'#items');
     assert.equal(await field.inputValue(),'Legacy of Aegis Aurora');
     assert.equal(await moduleHeld.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
     assert.equal(await moduleHeld.evaluate(()=>history.length),depth);
     assert.equal(moduleRequests,1,'exactly one guide module transport');
     assert.equal(indexRequests,1,'exactly one catalogue index transport');
     assert.equal(detailRequests,0,'closed recovered result did not request details');
     assert.equal(await retry.count(),0);assert.deepEqual(moduleErrors,[]);
     assert.deepEqual(await moduleHeld.locator('button[aria-controls="item-catalogue-list"]').evaluate(el=>[el.hidden,el.inert,el.getAttribute('aria-expanded'),getComputedStyle(el).display]),[true,false,'true','none']);
     assert.ok(await moduleHeld.locator('#item-catalogue-list').isVisible());
     console.log('PASS',engine,width,'rejected cold module import does not mount before explicit exact Retry');
    }finally{releaseModule();await moduleHeld.close();}
   }
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
