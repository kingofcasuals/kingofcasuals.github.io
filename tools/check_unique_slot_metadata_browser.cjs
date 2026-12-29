#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const seed=require('../docs/poe2/data/item-catalogue-1.0.0.json');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const tagRows=Object.entries(seed.index_slots);
assert.equal(tagRows.length,40);
const daggerIds=[...['belmund-s-bane','seske-s-spoon','viper-s-pledge','winter-s-bite'].map(name=>'unique:'+name+':regular'),...['seske-s-spoon','viper-s-pledge','winter-s-bite'].map(name=>'unique:'+name+':runeforged')].sort();
const holds=['hand-of-the-lords','reach-of-night','the-river'].map(name=>'unique:'+name+':regular');
(async()=>{
 require('./named_upgrade_catalogue_scope.cjs').assertFixedUpgradeIndex((await (await fetch(base+'data/item-catalogue/index.json')).json()).items);
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#items');
   const search=page.locator('#search-global'), rows=page.locator('#item-catalogue-list button[data-item-id]');
   const status=page.locator('[data-item-status]');
   const version=page.getByRole('combobox',{name:'Version',exact:true});
   await search.fill('uniq daggers');
   await status.getByText('Showing 1–7 of 7 matching items.',{exact:true}).waitFor();
   assert.deepEqual((await rows.evaluateAll(es=>es.map(x=>x.dataset.itemId))).sort(),daggerIds);
   for(const [id,{slot}] of tagRows){
    const item=seed.items[id], slotQuery=slot.endsWith('s')||slot==='Body armour'?slot:slot+'s';
    await search.fill('uniq '+slotQuery+' '+item.name);
    const result=page.getByRole('button',{name:'Details for '+item.name,exact:true});
    await result.waitFor();
    assert.equal(await result.getAttribute('data-item-id'),id);
   }
   // Protect externally visible cardinality and the shield vs buckler distinction.
   for(const [q,n] of [['uniq crossbows',15],['uniq swords',22],['uniq one hand swords',10],['uniq two hand swords',12],
      ['uniq wands',13],['uniq quivers',10],['uniq bucklers',4],['uniq shields',55],['uniq talismans',13]]) {
    await search.fill(q);
    await status.getByText('Showing 1–'+Math.min(n,25)+' of '+n+' matching items.',{exact:true}).waitFor();
   }
   for(const id of holds){
    const name=seed.items[id].name;
    await search.fill(name);
    const exact=page.getByRole('button',{name:'Details for '+name,exact:true});
    await exact.waitFor();
    assert.equal(await exact.getAttribute('data-item-id'),id);
   }
   await search.fill('uniq bucklers Stalwart Ode');
   await page.getByRole('button',{name:'Details for Stalwart Ode',exact:true}).waitFor();
   await version.selectOption('historic');
   await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
   await version.selectOption('current');
   await page.getByRole('button',{name:'Details for Stalwart Ode',exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',engine,width,'all 40 searched class tags, fixed dagger group, shield/buckler separation and three exact-name holds');
   await page.close();
   // A fresh page keeps the alias cohort below native History write quotas.
   const aliases=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    aliases.setDefaultTimeout(10000);
    await aliases.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await aliases.goto(base);
    const home=aliases.locator('#home-build-query');
    const typed='unique cross-bows';
    await home.fill(typed);await home.press('Enter');
    await aliases.waitForURL('**/#items');
    const field=aliases.locator('#search-global'),results=aliases.locator('#item-catalogue-list button[data-item-id]');
    const state=aliases.getByRole('combobox',{name:'Version',exact:true}),count=aliases.locator('[data-item-status]');
    await count.getByText('Showing 1–15 of 15 matching items.',{exact:true}).waitFor();
    assert.equal(await field.inputValue(),typed);assert.equal(await state.inputValue(),'current');
    async function ordered(q){
     const version=await state.inputValue();
     await field.fill(q);
     await aliases.waitForFunction(({q,version})=>{const s=lookupSearchState();return s.itemCatalogueQuery===q&&s.itemCataloguePage===1&&s.itemCatalogueVersion===version&&document.querySelector('[data-item-status]')?.textContent.startsWith('Showing 1–');},{q,version});
     const broadCurrent=version==='current'&&/^cross(?:[- ]?)bows?$/.test(q);
     const removal=aliases.locator('[data-crossbow-removed-hidden]'),comparison=aliases.locator('[data-crossbow-reload-comparison]');
     assert.equal(await removal.isVisible(),broadCurrent,q+' exact broad removal note visibility');
     assert.equal(await comparison.isVisible(),broadCurrent,q+' exact broad comparison visibility');
     if(broadCurrent){
      assert.equal(await removal.innerText(),'Removed items hidden. Choose All items to see them.');
      assert.equal(await comparison.locator(':scope > summary').innerText(),'Compare base reload times · 1.0.0.2');
      assert.equal(await comparison.getAttribute('open'),null);
     }
     const ids=[];let page=1;
     for(;;){
      ids.push(...await results.evaluateAll(es=>es.map(e=>e.dataset.itemId)));
      const next=aliases.getByRole('button',{name:'Next results',exact:true}).first();
      if(!await next.isVisible()||!await next.isEnabled())break;
      await next.click();
      await aliases.waitForFunction(wanted=>lookupSearchState().itemCataloguePage===wanted&&document.querySelector('[data-item-status]')?.textContent.startsWith('Showing '+((wanted-1)*25+1)+'–'),++page);
     }
     assert.equal(new Set(ids).size,ids.length,q+' duplicates');
     assert.equal(await field.inputValue(),q);
     assert.equal(Number((await count.innerText()).match(/of (\d+) matching items?\./)?.[1]),ids.length,q+' complete pagination');
     return ids;
    }
    for(const v of ['current','all']){
     await state.selectOption(v);
     for(const [canonical,variants] of [['crossbow',['cross-bow','cross bow']],['crossbows',['cross-bows','cross bows']],['unique crossbows',['unique cross-bows','unique cross bows']]]){
      const expected=await ordered(canonical);assert.ok(expected.length>0,canonical);
      if(canonical.startsWith('unique '))assert.ok(expected.every(id=>id.startsWith('unique:')));
      else assert.ok(expected.some(id=>id.startsWith('base:')));
      for(const q of variants)assert.deepEqual(await ordered(q),expected,v+' '+q);
     }
    }
    for(const wrong of ['unique cross-bowler','zzkocnomatch cross-bows']){
     await field.fill(wrong);
     await count.getByText('No match in the item catalogue.',{exact:true}).waitFor();
     assert.equal(await results.count(),0);
    }
    await field.fill(typed);
    const target=aliases.getByRole('button',{name:'Details for Gatecrasher',exact:true});
    await target.waitFor();assert.equal(await target.getAttribute('data-item-id'),'unique:gatecrasher:regular');
    await target.press('Enter');
    await aliases.waitForURL('**/#item=unique%3Agatecrasher%3Aregular');
    await aliases.getByRole('region',{name:'Gatecrasher item details',exact:true}).waitFor();
    await aliases.goBack();
    await aliases.waitForURL('**/#items');
    await aliases.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:gatecrasher:regular');
    assert.equal(await field.inputValue(),typed);assert.equal(await state.inputValue(),'all');
    assert.equal(await target.getAttribute('aria-expanded'),'false');
    assert.ok(await aliases.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS',engine,width,'crossbow search aliases: exact ordered IDs, Home scope, typed query and Back focus');
   }finally{await aliases.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
