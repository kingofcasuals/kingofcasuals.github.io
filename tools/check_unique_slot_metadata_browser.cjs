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
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
