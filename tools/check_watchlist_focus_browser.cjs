const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
if(!process.argv[2])throw Error('Usage: node tools/check_watchlist_focus_browser.cjs PREVIEW_URL');
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const one='Feeding Frenzy II',two='Gas Grenade',hero='#home-build-watchlist',second='#home-watchlist-link',summary='#build-watchlist[open] > summary';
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
    const visible=async selector=>assert.ok(await p.locator(selector).evaluate(el=>{
     const r=el.getBoundingClientRect(),m=document.querySelector('.mobile-bar');
     return Math.ceil(r.top)>=Math.floor(m?.offsetHeight?m.getBoundingClientRect().bottom:0)&&r.bottom<=innerHeight;
    }));
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await p.locator(hero).waitFor();
    const length=await p.evaluate(()=>history.length);
    await p.locator(hero).press('Enter');await active(summary);await visible(summary);
    assert.equal(p.url(),base+'#watchlist');assert.equal(await p.evaluate(()=>history.length),length+1);
    await p.keyboard.press('Tab');await active('#watchlist-input');
    const input=watch.getByRole('textbox',{name:'What do you want to watch?',exact:true});
    for(const term of [one,two]){await input.fill(term);await input.press('Enter');await topic(term).waitFor();}
    const filter=watch.locator('#watchlist-filter');
    await filter.scrollIntoViewIfNeeded();await filter.tap();
    await p.waitForFunction(()=>document.getElementById('watchlist-filter').getAttribute('aria-pressed')==='true');
    await search.fill(one);
    await results.locator('[data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
    await p.getByRole('combobox',{name:'Patch category',exact:true}).selectOption('Weapons');
    const reset=results.getByRole('button',{name:'Reset',exact:true});
    await reset.waitFor();
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    assert.equal(await stored(one).count(),1,'temporary result filter must not erase saved topics');
    await reset.press('Enter');await active('#search-p100');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    assert.equal(await stored(one).count(),1);
    await topic(two).press('Enter');await active('#watchlist-topics button[aria-label="Remove '+one+' from watchlist"]');
    assert.match(await status.textContent(),/Removed Gas Grenade/);
    await search.fill(one);
    const category=p.getByRole('combobox',{name:'Patch category',exact:true});
    await category.selectOption('Support Gems');
    await p.goto(base+'#page=classes',{waitUntil:'commit'});
    await p.locator('#page-classes.active').waitFor();
    await p.goBack();await active(summary);
    assert.equal(await search.inputValue(),one);
    assert.equal(await category.inputValue(),'Support Gems');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await p.goBack();await active(hero);await visible(hero);assert.equal(p.url(),base);
    await p.goForward();await active(summary);await visible(summary);
    assert.equal(await p.evaluate(()=>history.length),length+2);
    assert.equal(await search.inputValue(),one);
    assert.equal(await category.inputValue(),'Support Gems');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    const cleanState=await p.evaluate(()=>JSON.stringify(history.state));
    assert.doesNotMatch(cleanState,/Feeding Frenzy|Support Gems/,'history must not retain private filter text');
    const cold=await ctx.newPage();await cold.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});
    await cold.locator(summary).waitFor();
    assert.equal(await cold.locator(summary).evaluate(e=>document.activeElement===e),false,'cold URLs must not take focus');
    await cold.locator('#watchlist-topics [aria-label="Remove '+one+' from watchlist"]').waitFor();
    await cold.close();
    await p.goBack();await active(hero);
    await p.locator(second).scrollIntoViewIfNeeded();await p.locator(second).tap();
    await active(summary);
    assert.equal(await search.inputValue(),'');
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    await p.goBack();await active(second);await visible(second);
    const query=p.locator('#home-build-query');
    await query.fill('Arc');await query.press('Enter');await active('#search-p100');
    assert.equal(await search.inputValue(),'Arc');
    assert.equal(await stored(one).count(),1,'full patch search must not erase watchlist');
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await p.goBack();await active('#home-build-query');
    await p.locator(hero).press('Enter');await active(summary);
    await topic(one).press('Enter');await active(summary);
    assert.match(await status.textContent(),/Removed Feeding Frenzy II/);
    assert.equal(await filter.isDisabled(),true);
    assert.equal(await filter.getAttribute('aria-pressed'),'false');
    await input.fill('Contagion');await input.press('Enter');await topic('Contagion').waitFor();
    await watch.getByRole('button',{name:'Clear saved topics',exact:true}).press('Enter');await active(summary);
    assert.match(await status.textContent(),/Watchlist cleared/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'×'+height+': Watchlist Back/Forward, retained topics with search and filters, removal/clear focus, cold link and no overflow.');
   }finally{await ctx.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
