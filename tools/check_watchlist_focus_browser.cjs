const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
if(!process.argv[2])throw Error('Usage: node tools/check_watchlist_focus_browser.cjs PREVIEW_URL');
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const one='Feeding Frenzy II',two='Gas Grenade',hero='#home-build-watchlist',second='#home-build-watchlist',summary='#build-watchlist[open] > summary';
(async()=>{
 const b=await browser.launch({executablePath});try{
  for(const [width,height] of [[320,568],[390,600]]){
   const ctx=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
   try{
    await ctx.route('**/*',req=>req.request().url().startsWith(base)?req.continue():req.abort());
    const p=await ctx.newPage();p.setDefaultTimeout(12000);
    const watch=p.locator('#build-watchlist'), search=p.getByRole('textbox',{name:'Search patch changes'});
    const results=p.getByRole('region',{name:'Patch search results'});
    const status=watch.locator('#watchlist-status'), active=selector=>p.waitForFunction(s=>document.activeElement?.matches(s),selector);
    const topic=term=>watch.getByRole('button',{name:'Remove '+term+' from watchlist',exact:true});
    const stored=term=>p.locator('#watchlist-topics button[aria-label="Remove '+term+' from watchlist"]');
    const watchControls=async (page,saved)=>{
     const state=await page.locator('#build-watchlist').evaluate(el=>{
      const actions=el.querySelector('#watchlist-saved-actions'),count=el.querySelector('#watchlist-count');
      const buttons=[...actions.querySelectorAll('button')];
      return {hidden:actions.hidden,rects:actions.getClientRects().length>0,
       buttons:buttons.map(b=>({disabled:b.disabled,rects:b.getClientRects().length>0,
        height:b.getBoundingClientRect().height})),
       count:count.textContent,live:count.getAttribute('aria-live'),countHidden:count.hidden,
       emptyText:el.querySelector('#watchlist-topics').textContent,
       storage:el.querySelector('#watchlist-storage').textContent};
     });
     assert.equal(state.hidden,!saved);assert.equal(state.rects,saved);
     assert.equal(state.buttons.length,2);
     for(const control of state.buttons){
      assert.equal(control.disabled,!saved);assert.equal(control.rects,saved);
      if(saved)assert.ok(control.height>=44);else assert.equal(control.height,0);
     }
     assert.equal(state.live,'polite');assert.equal(state.countHidden,false);
     assert.equal(state.storage,'Saved on this browser only. No account or tracking.');
     if(saved)assert.match(state.count,/indexed matches in .*Other filters may narrow the results\.$/);
     else{
      assert.equal(state.count,'');
      assert.equal(state.emptyText,'Add a skill, item or Ascendancy here, or save it from a patch entry, to see changes that mention it.');
     }
    };
    const visible=async selector=>assert.ok(await p.locator(selector).evaluate(el=>{
     const r=el.getBoundingClientRect(),m=document.querySelector('.mobile-bar');
     return Math.ceil(r.top)>=Math.floor(m?.offsetHeight?m.getBoundingClientRect().bottom:0)&&r.bottom<=innerHeight;
    }));
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await p.locator(hero).waitFor();
    const length=await p.evaluate(()=>history.length);
    await p.locator(hero).press('Enter');await active(summary);await visible(summary);
    assert.equal(p.url(),base+'#watchlist');assert.equal(await p.evaluate(()=>history.length),length+1);
    assert.equal(await p.locator('#ver-p100').inputValue(),'1.0.0','new Watchlist retains the complete release');
    await watchControls(p,false);
    await p.keyboard.press('Tab');await active('#watchlist-input');
    const input=watch.getByRole('textbox',{name:'What do you want to watch?',exact:true});
    for(const term of [one,two]){
     await input.fill(term);await input.press('Enter');await topic(term).waitFor();
     await watchControls(p,true);
    }
    const filter=watch.locator('#watchlist-filter');
    await filter.scrollIntoViewIfNeeded();await filter.tap();
    await p.waitForFunction(()=>document.getElementById('watchlist-filter').getAttribute('aria-pressed')==='true');
    const filterLabel='Only show watchlist matches';
    assert.equal(await filter.innerText(),filterLabel);
    await search.fill(one);
    await results.locator('[data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
    const watchPatch=p.locator('#ver-p100');
    const watchCategory=p.getByRole('combobox',{name:'Patch category',exact:true});
    await watchPatch.selectOption('1.0.0');
    await watchCategory.selectOption('Support Gems');
    await filter.press('Space');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    assert.equal(await filter.innerText(),filterLabel);
    assert.equal(await watchPatch.inputValue(),'1.0.0');
    assert.equal(await watchCategory.inputValue(),'Support Gems');
    assert.equal(await search.inputValue(),one);
    await filter.press('Space');
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    assert.equal(await filter.innerText(),filterLabel);
    assert.equal(await watchPatch.inputValue(),'1.0.0');
    assert.equal(await watchCategory.inputValue(),'Support Gems');
    const checkedGems=p.getByRole('checkbox',{name:'Only gems with numbers from patch notes',exact:true});
    await checkedGems.check();
    assert.equal(await checkedGems.isChecked(),true);
    await p.getByRole('combobox',{name:'Patch category',exact:true}).selectOption('Weapons');
    assert.equal(await checkedGems.isChecked(),false);assert.ok(await checkedGems.isDisabled());
    assert.equal(await p.locator('#checked-gems-status-p100').innerText(),'Choose Skills or Support Gems to use numbers-only.');
    assert.equal(await search.inputValue(),one);assert.equal(await watchPatch.inputValue(),'1.0.0');
    assert.equal(await p.locator('#source-p100').inputValue(),'ALL');
    const reset=results.getByRole('button',{name:'Reset',exact:true});
    await reset.waitFor();
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    assert.equal(await stored(one).count(),1,'temporary result filter must not erase saved topics');
    await reset.press('Enter');await active('#search-p100');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    assert.equal(await stored(one).count(),1);
    assert.equal(await watchPatch.inputValue(),'ALL','ordinary filter Reset browses all indexed full-release patches');
    assert.ok(await checkedGems.isEnabled());assert.equal(await checkedGems.isChecked(),false);
    await topic(two).press('Enter');await active('#watchlist-topics button[aria-label="Remove '+one+' from watchlist"]');
    assert.match(await status.textContent(),/Removed Gas Grenade/);
    await search.fill(one);
    const category=p.getByRole('combobox',{name:'Patch category',exact:true});
    await category.selectOption('Support Gems');
    await checkedGems.check();
    await p.goto(base+'#page=classes',{waitUntil:'commit'});
    await p.locator('#page-classes.active').waitFor();
    await p.goBack();await active(summary);
    assert.equal(await search.inputValue(),one);
    assert.equal(await category.inputValue(),'Support Gems');
    assert.equal(await checkedGems.isChecked(),true);
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await p.goBack();await active(hero);await visible(hero);assert.equal(p.url(),base);
    await p.goForward();await active(summary);await visible(summary);
    assert.equal(await p.evaluate(()=>history.length),length+2);
    assert.equal(await search.inputValue(),one);
    assert.equal(await category.inputValue(),'Support Gems');
    assert.equal(await checkedGems.isChecked(),true);
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    assert.equal(await watchPatch.inputValue(),'ALL','saved Watchlist visit restores its deliberately reset scope');
    const cleanState=await p.evaluate(()=>JSON.stringify(history.state));
    assert.doesNotMatch(cleanState,/Feeding Frenzy|Support Gems|checkedGems/i,'history must not retain private filter text');
    await category.selectOption('Weapons');
    assert.equal(await checkedGems.isChecked(),false);assert.ok(await checkedGems.isDisabled());
    assert.equal(await search.inputValue(),one);
    assert.equal(await watchPatch.inputValue(),'ALL');
    assert.equal(await p.locator('#source-p100').inputValue(),'ALL');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await p.goBack();await active(hero);
    await p.goForward();await active(summary);
    assert.equal(await p.evaluate(()=>history.length),length+2);
    assert.equal(await search.inputValue(),one);
    assert.equal(await category.inputValue(),'Weapons');
    assert.equal(await watchPatch.inputValue(),'ALL');
    assert.equal(await p.locator('#source-p100').inputValue(),'ALL');
    assert.equal(await checkedGems.isChecked(),false);assert.ok(await checkedGems.isDisabled());
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    assert.equal(await stored(one).count(),1);
    const cold=await ctx.newPage();await cold.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});
    await cold.locator(summary).waitFor();
    assert.equal(await cold.locator('#ver-p100').inputValue(),'1.0.0','cold Watchlist retains the complete release');
    assert.equal(await cold.locator(summary).evaluate(e=>document.activeElement===e),false,'cold URLs must not take focus');
    await cold.locator('#watchlist-topics [aria-label="Remove '+one+' from watchlist"]').waitFor();
    await watchControls(cold,true);
    await cold.close();
    await p.goBack();await active(hero);
    await p.locator(second).scrollIntoViewIfNeeded();await p.locator(second).tap();
    await active(summary);
    assert.equal(await search.inputValue(),'');
    assert.equal(await checkedGems.isChecked(),false);
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    await p.goBack();await active(second);await visible(second);
    const query=p.locator('#home-build-query');
    await query.fill('Arc');await query.press('Enter');await active('#search-global');
    assert.equal(await p.locator('#search-global').inputValue(),'Arc');
    assert.equal(await stored(one).count(),1,'global search must not erase watchlist');
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    await p.goBack();await active('#home-build-query');
    await p.locator(hero).press('Enter');await active(summary);
    await topic(one).press('Enter');await active(summary);
    assert.match(await status.textContent(),/Removed Feeding Frenzy II/);
    assert.equal(await filter.isDisabled(),true);
    await watchControls(p,false);
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await input.fill('Contagion');await input.press('Enter');await topic('Contagion').waitFor();
    await watchControls(p,true);
    await watch.getByRole('button',{name:'Clear saved topics',exact:true}).press('Enter');await active(summary);
    assert.match(await status.textContent(),/Watchlist cleared/);
    await watchControls(p,false);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'×'+height+': Watchlist Back/Forward, retained topics with search and filters, removal/clear focus, cold link and no overflow.');
    // A second open tab must never silently overwrite a newer saved list.
    const sharedKey='emp1241-poe2-watchlist-v1',staleMessage='Saved topics may have changed. Reload this page before editing your watchlist.';
    const savedRows=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),sharedKey);
    const rows=names=>names.map(label=>({label,entryId:''}));
    await input.fill('Arc');await input.press('Enter');await topic('Arc').waitFor();
    const stale=await ctx.newPage();
    try{
     stale.setDefaultTimeout(12000);
     await stale.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await stale.locator(summary).waitFor();
     const staleInput=stale.locator('#watchlist-input'),staleTopic=label=>stale.locator('#watchlist-topics button[aria-label="Remove '+label+' from watchlist"]'),staleStatus=stale.locator('#watchlist-status'),staleClear=stale.locator('#watchlist-clear');
     await staleTopic('Arc').waitFor();assert.deepEqual(await savedRows(stale),rows(['Arc']));
     const stableContext=()=>stale.evaluate(()=>({href:location.href,depth:history.length,state:JSON.stringify(history.state),query:document.getElementById('search-p100').value,watchOnly:document.getElementById('watchlist-filter').getAttribute('aria-pressed')}));
     const visit=await stableContext();
     await input.fill('Spark');await input.press('Enter');await topic('Spark').waitFor();
     const untouched=rows(['Arc','Spark']);
     const blocked=async control=>{
      assert.equal(await staleStatus.textContent(),staleMessage);
      assert.deepEqual(await savedRows(stale),untouched);
      assert.deepEqual(await stableContext(),visit);
      assert.equal(await control.evaluate(el=>el===document.activeElement),true);
      assert.equal(await staleTopic('Arc').count(),1);assert.equal(await staleTopic('Spark').count(),0);
     };
     await staleInput.fill('Fireball');await staleInput.press('Enter');await blocked(staleInput);assert.equal(await staleInput.inputValue(),'Fireball');
     await staleTopic('Arc').press('Enter');await blocked(staleTopic('Arc'));
     await staleClear.press('Enter');await blocked(staleClear);
     await stale.reload({waitUntil:'domcontentloaded'});await staleTopic('Spark').waitFor();
     await staleInput.fill('Fireball');await staleInput.press('Enter');await staleTopic('Fireball').waitFor();
     assert.deepEqual(await savedRows(stale),rows(['Arc','Spark','Fireball']));
     const third=await ctx.newPage();try{
      await third.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await third.locator('#watchlist-topics button[aria-label="Remove Fireball from watchlist"]').waitFor();
      assert.deepEqual(await savedRows(third),rows(['Arc','Spark','Fireball']));
      assert.deepEqual(await third.locator('#watchlist-topics button').evaluateAll(es=>es.map(e=>e.dataset.watchLabel)),['Arc','Spark','Fireball']);
     }finally{await third.close();}
     await staleTopic('Spark').press('Enter');await staleTopic('Fireball').evaluate(el=>el===document.activeElement).then(value=>assert.equal(value,true));
     assert.deepEqual(await savedRows(stale),rows(['Arc','Fireball']));
     await staleClear.press('Enter');assert.deepEqual(await savedRows(stale),[]);
     await watchControls(stale,false);assert.equal(await stale.locator(summary).evaluate(el=>el===document.activeElement),true);
    }finally{await stale.close();}
    console.log('PASS '+engine+' '+width+'×'+height+': stale ordinary Watchlist edits preserve newer storage; reload, exact removal and deliberate clear work.');
   }finally{await ctx.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
