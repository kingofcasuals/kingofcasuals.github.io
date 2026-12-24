'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const regularIds=['belmund-s-bane','seske-s-spoon','viper-s-pledge','winter-s-bite'].map(name=>'unique:'+name+':regular');
const upgradeIds=['seske-s-spoon','viper-s-pledge','winter-s-bite'].map(name=>'unique:'+name+':runeforged');
const ids=[...regularIds,...upgradeIds].sort();
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#page=search-roadmap');
   const search=page.locator('#search-global'), rows=page.locator('#item-catalogue-list button[data-item-id]');
   const version=page.getByRole('combobox',{name:'Version',exact:true});
   const catalogue=page.getByRole('button',{name:'View Unique daggers in Item catalogue',exact:true});
   await search.fill('uniq daggers');
   await catalogue.press('Enter');
   await page.waitForURL(base+'#items');
   await page.getByRole('button',{name:"Details for Viper's Pledge",exact:true}).waitFor();
   const assertIds=async()=>assert.deepEqual((await rows.evaluateAll(buttons=>buttons.map(x=>x.dataset.itemId))).sort(),ids);
   await assertIds();
   assert.equal(await search.inputValue(),'uniq daggers');
   assert.equal(await version.inputValue(),'current');
   await page.getByRole('button',{name:"Details for Viper's Pledge",exact:true}).press('Enter');
   const item=page.getByRole('region',{name:"Viper's Pledge item details",exact:true});
   await item.waitFor();
   await page.goBack();
   await rows.first().waitFor();
   assert.equal(await search.inputValue(),'uniq daggers');
   await page.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:viper-s-pledge:regular');
   await page.goBack();
   await catalogue.waitFor();
   assert.equal(await search.inputValue(),'uniq daggers');
   await catalogue.click();
   for(const query of ['unique dagger','unique daggers','daggers unique','uniques daggers','dagger uniq']){
    await search.fill(query);
    await rows.first().waitFor();
    await assertIds();
   }
   await search.fill("Viper’s Pledge");
   const viperIds=['unique:viper-s-pledge:regular','unique:viper-s-pledge:runeforged'];
   await page.waitForFunction(expected=>JSON.stringify([...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].map(x=>x.dataset.itemId))===JSON.stringify(expected),viperIds);
   assert.deepEqual(await rows.evaluateAll(xs=>xs.map(x=>x.dataset.itemId)),viperIds);
   assert.equal(await page.getByRole('button',{name:"Details for Viper's Pledge",exact:true}).getAttribute('data-item-id'),viperIds[0]);
   assert.equal(await page.getByRole('button',{name:"Details for Runeforged Viper's Pledge",exact:true}).getAttribute('data-item-id'),viperIds[1]);
   await search.fill("Runeforged Viper's Pledge");
   await page.waitForFunction(expected=>JSON.stringify([...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].map(x=>x.dataset.itemId))===JSON.stringify(expected),[viperIds[1]]);
   assert.deepEqual(await rows.evaluateAll(xs=>xs.map(x=>x.dataset.itemId)),[viperIds[1]]);
   await search.fill('daggers');
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('#item-catalogue-list button[data-item-id]')).some(x=>x.dataset.itemId.startsWith('base:')));
   await search.fill('unique daggers');
   await version.selectOption('historic');
   await rows.first().waitFor({state:'hidden'});
   await version.selectOption('current');
   await rows.first().waitFor();
   await assertIds();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',engine,width,'catalogue handoff, four exact regular Unique daggers and three distinct upgrades, ordinary daggers, versions, names and Back');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
