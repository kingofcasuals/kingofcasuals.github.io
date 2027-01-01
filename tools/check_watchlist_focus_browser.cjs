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
   const ctx=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',acceptDownloads:true});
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
    // Private file portability: actual download, import preview and deliberate merge.
    const backup=p.locator('#watchlist-backup'),backupSummary=backup.locator(':scope > summary');
    const focusedBackupControl=async control=>assert.ok(await control.evaluate(el=>{
     const r=el.getBoundingClientRect(),m=document.querySelector('.mobile-bar'),sticky=m?.offsetHeight?m.getBoundingClientRect().bottom:0;
     return el===document.activeElement&&r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1&&Math.ceil(r.top)>=Math.floor(sticky)&&r.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),'native backup control focus and complete visible hit');
    assert.equal(await backup.getAttribute('open'),null);assert.ok(await backup.locator('#watchlist-backup-download').isHidden());
    await input.fill(one);await input.press('Enter');await topic(one).waitFor();
    await input.fill(two);await input.press('Enter');await topic(two).waitFor();
    const backupKey='emp1241-poe2-watchlist-v1';
    const saved=await p.evaluate(key=>localStorage.getItem(key),backupKey);
    const beforeBackupURL=p.url(),beforeBackupHistory=await p.evaluate(()=>history.length);
    await backupSummary.press('Enter');assert.ok(await backup.locator('#watchlist-backup-download').isVisible());
    await p.keyboard.press('Tab');await focusedBackupControl(backup.locator('#watchlist-backup-download'));
    const [download]=await Promise.all([p.waitForEvent('download'),backup.locator('#watchlist-backup-download').press('Enter')]);
    assert.equal(download.suggestedFilename(),'king-of-casuals-watchlist.json');
    const bytes=await require('node:fs/promises').readFile(await download.path());
    assert.deepEqual(JSON.parse(bytes.toString('utf8')),['king-of-casuals-watchlist',1,[[one,''],[two,'']]]);
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),backupKey),saved);
    assert.equal(p.url(),beforeBackupURL);assert.equal(await p.evaluate(()=>history.length),beforeBackupHistory);
    const freshCtx=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
    try{
     const offOrigin=[];let originRequests=0;
     await freshCtx.route('**/*',req=>{if(req.request().url().startsWith(base)){originRequests++;return req.continue();}offOrigin.push(1);return req.abort();});
     const fresh=await freshCtx.newPage();fresh.setDefaultTimeout(12000);
     await fresh.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await fresh.locator(summary).waitFor();
     const freshBackup=fresh.locator('#watchlist-backup'),freshSummary=freshBackup.locator(':scope > summary');
     const file=freshBackup.locator('#watchlist-backup-file'),add=freshBackup.locator('#watchlist-backup-add'),feedback=freshBackup.locator('#watchlist-backup-status');
     const raw=()=>fresh.evaluate(key=>localStorage.getItem(key),backupKey);
     const waitBackupStatus=message=>fresh.waitForFunction(text=>document.getElementById('watchlist-backup-status').textContent===text,message);
     const choose=buffer=>file.setInputFiles({name:'backup.json',mimeType:'application/json',buffer});
     const encode=rows=>Buffer.from(JSON.stringify(['king-of-casuals-watchlist',1,rows]));
     const noWrite=async previous=>assert.equal(await raw(),previous);
     const backupAddVisibility=async visible=>assert.deepEqual(await add.evaluate(el=>({
      open:el.closest('#watchlist-backup')?.open===true,
      hidden:el.hasAttribute('hidden'),disabled:el.disabled,displayNone:getComputedStyle(el).display==='none',
      rects:el.getClientRects().length>0
     })),{open:true,hidden:!visible,disabled:!visible,displayNone:!visible,rects:visible});
     await watchControls(fresh,false);assert.equal(await raw(),null);
     await freshSummary.press('Enter');assert.ok(await freshBackup.locator('#watchlist-backup-download').isDisabled());
     await backupAddVisibility(false);
     await fresh.keyboard.press('Tab');await focusedBackupControl(file);
     const beforeLocalIO=[originRequests,offOrigin.length];await choose(bytes);
     await fresh.waitForFunction(()=>!document.getElementById('watchlist-backup-add').disabled);
     assert.equal(await add.innerText(),'Add 2 topics');assert.equal(await feedback.innerText(),'2 new · 0 already saved · 2 total. Existing topics stay. Add: '+one+', '+two+'.');await noWrite(null);
     await backupAddVisibility(true);
     const fitBackup=()=>freshBackup.evaluate(panel=>{const controls=[panel.querySelector('summary'),panel.querySelector('#watchlist-backup-download'),panel.querySelector('#watchlist-backup-file'),panel.querySelector('#watchlist-backup-add')];return document.documentElement.scrollWidth<=innerWidth&&controls.every(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1;});});
     assert.ok(await fitBackup());const enlarged=await fresh.addStyleTag({content:'html{font-size:200%!important}'});assert.ok(await fitBackup());await enlarged.evaluate(el=>el.remove());
     assert.ok(await file.evaluate(el=>el===document.activeElement),'choosing a backup retains the native file control');
     await fresh.keyboard.press('Tab');await focusedBackupControl(add);
     await add.press('Enter');assert.equal(await feedback.innerText(),'Added 2 topics. Existing topics kept.');
     assert.deepEqual(JSON.parse(await raw()),[{label:one,entryId:''},{label:two,entryId:''}]);await watchControls(fresh,true);
     assert.ok(await file.evaluate(e=>{const r=e.getBoundingClientRect();return e===document.activeElement&&r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}));assert.ok(await add.isDisabled());
     const initial=await raw();await choose(bytes);await waitBackupStatus('No new topics to add. Nothing changed.');await noWrite(initial);assert.ok(await add.isDisabled());
     const next=encode([[one,''],['Boneshatter','p100-sk-13'],['Boneshatter current','p100-sk-sys3-boneshatter'],['Crossbows',''],['Future marker','future-item']]);
     await choose(next);await fresh.waitForFunction(()=>!document.getElementById('watchlist-backup-add').disabled);
     assert.equal(await add.innerText(),'Add 3 topics');assert.equal(await feedback.innerText(),'3 new · 2 already saved · 5 total. Existing topics stay. Add: Boneshatter, Crossbows, Future marker.');await noWrite(initial);
     await freshSummary.press('Enter');assert.ok(await file.isHidden());await noWrite(initial);
     await freshSummary.press('Enter');assert.ok(await add.isDisabled());assert.equal(await feedback.innerText(),'');await noWrite(initial);
     await choose(next);await fresh.waitForFunction(()=>!document.getElementById('watchlist-backup-add').disabled);
     await add.press('Enter');assert.deepEqual(JSON.parse(await raw()),[{label:one,entryId:''},{label:two,entryId:''},{label:'Boneshatter',entryId:'p100-sk-13'},{label:'Crossbows',entryId:''},{label:'Future marker',entryId:'future-item'}]);
     const merged=await raw();assert.deepEqual([originRequests,offOrigin.length],beforeLocalIO);
     for(const [buffer,message] of [[Buffer.from('{invalid'),'This is not a valid Watchlist backup. Nothing changed.'],[encode([['bad','has:colon']]),'This is not a valid Watchlist backup. Nothing changed.'],[Buffer.alloc(32769,65),'Choose a Watchlist backup under 32 KiB. Nothing changed.'],[encode(Array.from({length:20},(_,i)=>['Extra topic '+i,''])),'This would exceed 20 saved topics. Remove some first. Nothing changed.']]){
      await choose(buffer);await waitBackupStatus(message);assert.ok(await add.isDisabled());await noWrite(merged);
     }
     // A bulk close immediately discards the staged file, and bulk open
     // opens the old Watchlist but never the optional private restore panel.
     await choose(encode([['Bulk pending','bulk-pending']]));await fresh.waitForFunction(()=>!document.getElementById('watchlist-backup-add').disabled);
     const menu=fresh.locator('#mobile-pages-toggle'),sidebar=fresh.locator('#sidebar');
     await menu.press('Enter');assert.equal(await menu.getAttribute('aria-expanded'),'true');
     await sidebar.getByRole('button',{name:'Close all sections',exact:true}).press('Enter');
     assert.equal(await fresh.locator('#build-watchlist').getAttribute('open'),null);assert.equal(await freshBackup.getAttribute('open'),null);assert.ok(await add.isDisabled());await noWrite(merged);
     await sidebar.getByRole('button',{name:'Open all sections',exact:true}).press('Enter');
     assert.notEqual(await fresh.locator('#build-watchlist').getAttribute('open'),null);assert.equal(await freshBackup.getAttribute('open'),null);await noWrite(merged);
     await menu.press('Enter');assert.equal(await menu.getAttribute('aria-expanded'),'false');
     await freshSummary.press('Enter');assert.ok(await add.isDisabled());assert.ok(await add.isHidden());assert.equal(await feedback.innerText(),'');await noWrite(merged);
     await backupAddVisibility(false);
     await choose(encode([['Future topic','future-second']]));await fresh.waitForFunction(()=>!document.getElementById('watchlist-backup-add').disabled);
     await backupAddVisibility(true);
     // A second tab's saved write must not be replaced by staged data.
     const other=await freshCtx.newPage();try{
      await other.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await other.locator(summary).waitFor();
      const otherInput=other.locator('#watchlist-input');await otherInput.fill('Other topic');await otherInput.press('Enter');
      await other.getByRole('button',{name:'Remove Other topic from watchlist',exact:true}).waitFor();
      await fresh.waitForFunction(()=>document.getElementById('watchlist-backup-add').disabled);
      assert.equal(await feedback.innerText(),'Browser storage changed. Reload this page before restoring a backup.');
      assert.deepEqual(JSON.parse(await raw()),[...JSON.parse(merged),{label:'Other topic',entryId:''}]);
     }finally{await other.close();}
     const changed=await raw();await choose(encode([['Future topic','future-second']]));
     await waitBackupStatus('Saved topics changed or browser storage is unavailable. Nothing was imported.');await noWrite(changed);assert.ok(await add.isDisabled());
     // Fresh entry may stage again; route navigation clears without adding a topic.
     await fresh.reload({waitUntil:'domcontentloaded'});await fresh.locator(summary).waitFor();await freshSummary.press('Enter');
     await choose(encode([['Future topic','future-second']]));await fresh.waitForFunction(()=>!document.getElementById('watchlist-backup-add').disabled);
     await fresh.goto(base+'#page=classes',{waitUntil:'commit'});await fresh.locator('#page-classes.active').waitFor();await fresh.goBack();await fresh.locator(summary).waitFor();
     assert.equal(await freshBackup.getAttribute('open'),null);await freshSummary.press('Enter');assert.ok(await add.isDisabled());await noWrite(changed);
     assert.ok(await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     assert.equal(await fresh.evaluate(()=>JSON.stringify(history.state).includes('Future topic')),false);
    }finally{await freshCtx.close();}
    await watch.getByRole('button',{name:'Clear saved topics',exact:true}).press('Enter');await active(summary);await watchControls(p,false);
    console.log('PASS '+engine+' '+width+'×'+height+': local Watchlist file roundtrip, explicit merge, duplicates, cancel, invalid and overcap, stale and route privacy.');
   }finally{await ctx.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
