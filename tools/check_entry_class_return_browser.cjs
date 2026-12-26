const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const id='p100-sup-12-feeding-frenzy-ii', row='#page-p100.active [data-eid="'+id+'"]', link=row+' [data-entry-classes-link]';
(async()=>{
 // Isolate the two actual browser-level popup tests: closing a previous
 // context/process must not leave the next opener in a background target.
 for(const width of [320,1280]){
  // Use full Chrome for native background-tab handling, not the reduced
  // Chromium headless shell. Keep the trusted middle-click and child checks.
  const b=await browser.launch({executablePath,...(engine==='chromium'&&!executablePath?{channel:'chromium'}:{})});try{
  const c=await b.newContext({viewport:{width,height:800},reducedMotion:'reduce'});
  try{
   // Context routing can pause the initial network request in a freshly opened
   // browser target. Prove the native link without intercepting that navigation.
   // Give the actual modifier-click its own cold History visit. This avoids
   // carrying transient Home transition state into the separate-tab witness.
   const source=await c.newPage();
   await source.goto(base+'#page=p100');
   await source.locator('#search-p100').fill('Feeding Frenzy II');
   const sourceToggle=source.locator(row+' .toggle-label');
   await sourceToggle.press('Enter');
   const newTabLink=source.locator(link);
   assert.equal(await newTabLink.getAttribute('href'),'#page=classes');
   // Observe real browser gestures after the guide's handlers, without
   // scripting a popup or changing the link's target.
   await source.bringToFront();
   await source.evaluate(()=>{
    window.__classesGestures=[];
    const log=ev=>{
     const anchor=ev.target.closest('[data-entry-classes-link]');
     if(anchor)window.__classesGestures.push({type:ev.type,trusted:ev.isTrusted,button:ev.button,
      ctrl:ev.ctrlKey,shift:ev.shiftKey,blocked:ev.defaultPrevented,href:anchor.href});
    };
    document.addEventListener('click',log);
    document.addEventListener('auxclick',log);
   });
   const destination=base+'#page=classes', originalHash=base+'#page=p100';
   const opened=[], failed=[];
   c.on('page',child=>{
    if(child===source)return;
    const receipt={initial:child.url(),navigations:[],errors:[]};opened.push(receipt);
    child.on('framenavigated',frame=>{if(frame===child.mainFrame())receipt.navigations.push(frame.url());});
    child.on('pageerror',error=>receipt.errors.push(error.message));
   });
   c.on('requestfailed',req=>{if(req.isNavigationRequest())failed.push([req.url(),req.failure()?.errorText]);});
   const pending=c.waitForEvent('page',{timeout:15000});
   let tab;
   try{[tab]=await Promise.all([pending,newTabLink.click({button:'middle'})]);}
   catch(error){
    console.error('Native Classes tab did not open',JSON.stringify({engine,width,expected:destination,opener:source.url(),opened,failed,gesture:await source.evaluate(()=>window.__classesGestures?.at(-1)).catch(()=>null)}));
    throw error;
   }
   assert.deepEqual(await source.evaluate(()=>window.__classesGestures.at(-1)),
    {type:'auxclick',trusted:true,button:1,ctrl:false,shift:false,blocked:false,href:destination});
   try{
    // Wait for the real navigation before foregrounding the native child.
    await tab.waitForURL(destination,{waitUntil:'commit',timeout:15000});
    await tab.bringToFront();
    await tab.locator('#page-classes.active').waitFor();
    assert.equal(tab.url(),destination);
   }catch(error){
    const current=await tab.evaluate(()=>({href:location.href,readyState:document.readyState,active:document.querySelector('.page-view.active')?.id??null})).catch(()=>null);
    console.error('Native Classes tab did not reach the exact route',JSON.stringify({engine,width,expected:destination,opener:source.url(),child:tab.url(),current,opened,failed}));
    throw error;
   }
   assert.equal(source.url(),originalHash);
   assert.equal(await source.locator('#search-p100').inputValue(),'Feeding Frenzy II');
   assert.equal(await sourceToggle.getAttribute('aria-expanded'),'true');
   await tab.close();

   // Separately protect the Ctrl+Shift convention: the page must not intercept it.
   // Exact new-tab delivery is already proven above with a trusted native middle click.
   await source.bringToFront();
   await newTabLink.click({modifiers:['Control','Shift']});
   assert.deepEqual(await source.evaluate(()=>window.__classesGestures.at(-1)),
    {type:'click',trusted:true,button:0,ctrl:true,shift:true,blocked:false,href:destination});
   assert.equal(source.url(),originalHash);
   for(const extra of c.pages())if(extra!==source)await extra.close();
   await source.close();
   const p=await c.newPage();
   const focused=async selector=>{
    try{await p.waitForFunction(s=>document.activeElement?.matches(s),selector);}
    catch(error){
     const observation=await p.evaluate(({selector,row})=>{
      const receipt=history.state?.entryClassesOrigin,target=document.querySelector(selector),r=target?.getBoundingClientRect();
      const entry=document.querySelector(row),active=document.activeElement;
      return {hash:location.hash,page:document.querySelector('.page-view.active')?.id,
       receipt:receipt?{documentId:receipt.documentId,serial:receipt.serial,id:receipt.id,documentTime:receipt.documentTime,from:receipt.from,to:receipt.to}:null,
       currentDocument:typeof entryClassesDocumentId==='string'?entryClassesDocumentId:null,currentTimeOrigin:performance.timeOrigin,
       clockDelta:receipt?.documentTime!=null?performance.timeOrigin-receipt.documentTime:null,
       query:document.querySelector('#search-p100')?.value,open:entry?.classList.contains('open'),target:!!target,
       active:{tag:active?.tagName,id:active?.id,href:active?.getAttribute('href')},scrollY,
       rect:r?[r.x,r.y,r.width,r.height]:null,hit:!!(r&&target.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))};
     },{selector,row}).catch(()=>null);
     console.error('Exact History-to-Classes native Back focus',engine,width,JSON.stringify(observation));
     throw error;
    }
   };
   await p.goto(base);const count=await p.evaluate(()=>history.length);
   const result=p.locator(row),toggle=result.locator('.toggle-label');
   // Enter History through its real Home link. The specific patch shortcut
   // goes to #patch=1.0.0, not to the result-list origin being tested.
   const historyLink=p.locator('#home-launch-hotfix-history[href="#page=p100"]');
   await historyLink.press('Enter');
   await p.waitForURL(base+'#page=p100');
   await p.locator('#page-p100.active').waitFor();
   await p.locator('#search-p100').fill('Feeding Frenzy II');
   await toggle.press('Enter');
   const classLink=result.getByRole('link',{name:/Classes Page/});
   assert.equal(await classLink.getAttribute('href'),'#page=classes');
   assert.equal(new URL(p.url()).hash,'#page=p100');
   await classLink.press('Enter');
   await p.locator('#page-classes.active').waitFor();
   assert.equal(new URL(p.url()).hash,'#page=classes');
   assert.equal(await p.evaluate(()=>history.state?.entryClassesOrigin),undefined);
   await p.goBack();await focused(link);
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.equal(await p.locator('#search-p100').inputValue(),'Feeding Frenzy II');
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   assert.ok(await p.locator(link).evaluate(el=>el.contains(document.elementFromPoint(el.getBoundingClientRect().left+1,el.getBoundingClientRect().top+1))));
   await p.goForward();await p.locator('#page-classes.active').waitFor();
   await p.goBack();await focused(link);
   await p.goBack();await p.locator('#page-overview.active').waitFor();
   assert.equal(p.url(),base);
   assert.equal(await p.evaluate(()=>history.length),count+2);
   assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(history.state)),/Feeding Frenzy/i,'does not store query text');
   const cold=await c.newPage();
   await cold.goto(base+'#'+id);await cold.locator(row+'.highlight .toggle-label').waitFor();
   assert.equal(await cold.locator(row+'.highlight .toggle-label').getAttribute('aria-expanded'),'true');
   assert.equal(new URL(cold.url()).hash,'#'+id);
   await cold.locator(row).getByRole('link',{name:/Classes Page/}).press('Enter');
   await cold.locator('#page-classes.active').waitFor();
   assert.equal(await cold.evaluate(()=>history.state?.entryClassesOrigin),undefined);
   await cold.goBack();await cold.locator(row+'.highlight .toggle-label').waitFor();
   assert.equal(new URL(cold.url()).hash,'#'+id);
   assert.equal(await cold.locator(row+'.highlight .toggle-label').getAttribute('aria-expanded'),'true');
   console.log('PASS '+engine+' '+width+'px: Back restores exact patch row and then Home; no extra history or altered cold exact links');
   // Reverse route: exact nested change inside one expanded history.
   await cold.goto(base+'#page=classes');
   const classes=cold.locator('#page-classes.active');
   const classQuery=classes.getByRole('textbox',{name:'Search classes and ascendancies'});
   await classQuery.fill('Warbringer');
   const war=classes.getByRole('button',{name:'History for Warbringer',exact:true}),titan=classes.getByRole('button',{name:'History for Titan',exact:true});
   if(await war.getAttribute('aria-expanded')!=='true')await war.press('Enter');
   assert.equal(await titan.getAttribute('aria-expanded'),'false');
   const to='#p100-checked-warbringer-turtle-charm',openerId='class-patch-change-cls-warrior-warbringer-'+to.slice(1);
   const selector='#page-classes.active #asc-history-cls-warrior-Warbringer .asc-tree-nodes a[data-class-patch-change-link][href="'+to+'"]';
   const opener=cold.locator(selector);
   assert.equal(await opener.getAttribute('id'),openerId);
   const target=cold.locator('#page-p100.active [data-eid="'+to.slice(1)+'"].highlight'),targetToggle=target.locator('.toggle-label');
   const readFocus=()=>opener.evaluate(a=>{
    const r=a.getBoundingClientRect(),h=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
     .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return {focus:document.activeElement===a,visible:r.top>=h-.5&&r.bottom<=(window.visualViewport?.height||innerHeight)+.5,
     hit:a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),y:scrollY};
   });
   const awaitHit=()=>cold.waitForFunction(s=>{
    const a=document.querySelector(s),r=a?.getBoundingClientRect();
    return r&&document.activeElement===a&&a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   },selector);
   await opener.focus();await awaitHit();
   const before=await readFocus(),nestedDepth=await cold.evaluate(()=>history.length);
   assert.ok(before.focus&&before.visible&&before.hit&&before.y>0,JSON.stringify(before));
   await cold.keyboard.press('Enter');await targetToggle.waitFor();
   await cold.waitForFunction(s=>document.activeElement?.matches(s),'#page-p100.active [data-eid="'+to.slice(1)+'"].highlight .toggle-label');
   assert.equal(new URL(cold.url()).hash,to);assert.equal(await targetToggle.getAttribute('aria-expanded'),'true');
   assert.match(await target.innerText(),/Damage taken through block 20% → 15%/);
   const arrival=await cold.evaluate(()=>history.state?.rolloutArrival);
   assert.equal(arrival.to,to);assert.equal(arrival.classPatchOpener,openerId);
   assert.equal(await cold.evaluate(()=>history.length),nestedDepth+1);
   const nestedBack=async()=>{
    await cold.goBack();await opener.waitFor();await awaitHit();
    const after=await readFocus();
    assert.ok(after.focus&&after.visible&&after.hit,JSON.stringify(after));
    assert.ok(Math.abs(after.y-before.y)<=2,JSON.stringify({before,after}));
    assert.equal(new URL(cold.url()).hash,'#page=classes');assert.equal(await classQuery.inputValue(),'Warbringer');
    assert.equal(await war.getAttribute('aria-expanded'),'true');assert.equal(await titan.getAttribute('aria-expanded'),'false');
    const origin=await cold.evaluate(()=>history.state?.rolloutOrigin);
    assert.equal(origin.classPatchOpener,openerId);assert.equal(origin.key,arrival.key);
   };
   await nestedBack();await cold.goForward();await targetToggle.waitFor();
   assert.equal(await targetToggle.getAttribute('aria-expanded'),'true');
   assert.deepEqual(await cold.evaluate(()=>history.state?.rolloutArrival),arrival);
   await nestedBack();await cold.keyboard.press('Tab');
   await cold.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert.equal(await opener.evaluate(a=>document.activeElement===a),false,'new keyboard focus is not reclaimed');
   // Native pointer departure to the same href cannot inherit an earlier receipt.
   await opener.click();await targetToggle.waitFor();
   assert.equal(await cold.evaluate(()=>history.state?.rolloutArrival),undefined);
   await cold.goBack();await opener.waitFor();
   assert.equal(await opener.evaluate(a=>document.activeElement===a),false);
   const nestedCold=await c.newPage();
   try{
    await nestedCold.goto(base+to);
    await nestedCold.locator('#page-p100.active [data-eid="'+to.slice(1)+'"].highlight .toggle-label').waitFor();
    assert.equal(await nestedCold.evaluate(()=>history.state?.rolloutArrival),undefined);
    assert.equal(new URL(nestedCold.url()).hash,to);
   }finally{await nestedCold.close();}
   console.log('PASS '+engine+' '+width+'px: exact Warbringer nested launch change, one keyboard history pair, visible Back/Forward/Back and unowned pointer/cold routes');
   if(width===320){
    // A native History-to-Classes trip under controlled same-document timer
    // precision drift. The ordinary native trip above remains unchanged.
    const drift=await c.newPage();drift.setDefaultTimeout(12000);
    try{
     await drift.addInitScript(()=>{
      const descriptor=Object.getOwnPropertyDescriptor(Performance.prototype,'timeOrigin');
      if(typeof descriptor?.get!=='function')throw Error('Cannot observe native timeOrigin');
      const nativeTimeOrigin=descriptor.get.bind(performance);
      window.__entryClassesClockOverride=null;
      Object.defineProperty(performance,'timeOrigin',{configurable:true,get:()=>window.__entryClassesClockOverride??nativeTimeOrigin()});
     });
     await drift.goto(base);
     await drift.locator('#home-launch-hotfix-history[href="#page=p100"]').press('Enter');
     await drift.locator('#page-p100.active').waitFor();
     await drift.locator('#search-p100').fill('Feeding Frenzy II');
     await drift.locator(row+' .toggle-label').press('Enter');
     const entryLink=drift.locator(link);
     const initial=await drift.evaluate(()=>{
      window.__entryClassesClockOverride=performance.timeOrigin;
      return {time:performance.timeOrigin,depth:history.length,documentId:entryClassesDocumentId};
     });
     await entryLink.press('Enter');await drift.locator('#page-classes.active').waitFor();
     const receipt=await drift.evaluate(()=>history.state?.entryClassesArrival);
     assert.equal(receipt.documentId,initial.documentId);assert.equal(receipt.id,id);assert.equal(receipt.from,'#page=p100');assert.equal(receipt.to,'#page=classes');
     assert.equal(await drift.evaluate(()=>history.state?.entryClassesOrigin),undefined);
     assert.equal(await drift.evaluate(()=>history.length),initial.depth+1);
     await drift.evaluate(()=>{window.__entryClassesClockOverride+=1;});
     assert.equal(await drift.evaluate(()=>performance.timeOrigin),initial.time+1);
     const exactBack=async()=>{
      await drift.goBack();await drift.locator('#page-p100.active').waitFor();
      await drift.waitForFunction(s=>{
       const a=document.querySelector(s),r=a?.getBoundingClientRect();
       return r&&document.activeElement===a&&a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      },link);
      assert.equal(await drift.locator('#search-p100').inputValue(),'Feeding Frenzy II');
      assert.equal(await drift.locator(row+' .toggle-label').getAttribute('aria-expanded'),'true');
      const source=await drift.evaluate(()=>history.state?.entryClassesOrigin);
      assert.equal(source.documentId,initial.documentId);assert.equal(source.serial,receipt.serial);assert.equal(source.documentTime,initial.time);
     };
     await exactBack();await drift.goForward();await drift.locator('#page-classes.active').waitFor();
     assert.deepEqual(await drift.evaluate(()=>history.state?.entryClassesArrival),receipt);
     await exactBack();
     // A later ordinary departure to Classes from this same History entry
     // must not reuse the saved result-link receipt.
     await drift.locator('#btnPrevPage').press('Enter');
     await drift.locator('#page-classes.active').waitFor();
     assert.equal(new URL(drift.url()).hash,'#page=classes');
     assert.equal(await drift.evaluate(()=>history.state?.entryClassesArrival),undefined);
     await drift.goBack();await drift.locator('#page-p100.active').waitFor();
     assert.equal(await drift.evaluate(()=>activeEntryClassesArrival),null);
     assert.equal(await entryLink.evaluate(a=>document.activeElement===a),false,'ordinary departure must not restore stale result-link focus');
     const again=drift.locator(row+' .toggle-label');
     if(await again.getAttribute('aria-expanded')!=='true')await again.press('Enter');
     await entryLink.press('Enter');await drift.locator('#page-classes.active').waitFor();
     const beforeReload=await drift.evaluate(()=>history.state?.entryClassesArrival);
     assert.equal(beforeReload.documentId,initial.documentId);assert.notEqual(beforeReload.serial,receipt.serial);
     await drift.reload();await drift.locator('#page-classes.active').waitFor();
     const refreshed=await drift.evaluate(()=>({id:entryClassesDocumentId,active:activeEntryClassesArrival}));
     assert.notEqual(refreshed.id,initial.documentId);assert.equal(refreshed.active,null,'cold reload cannot reuse previous document arrival');
     console.log('PASS',engine,width,'History-to-Classes forced +1ms clock drift, exact native Back/Forward/Back, cold reload refuses old owner');
    }finally{await drift.close();}
   }
  }finally{await c.close();}
  }finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exit(1)});
