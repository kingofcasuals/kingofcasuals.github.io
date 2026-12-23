'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(10000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#items');
  const textbox=p.getByRole('textbox',{name:'Search item catalogue'});
  const scope=p.getByRole('combobox',{name:'Version'});
  await scope.selectOption('historic');
  await textbox.fill('Golden Charm');
  await p.getByText('No match in the item catalogue.').waitFor();
  await scope.selectOption('current');
  const open=p.getByRole('button',{name:'Details for Golden Charm',exact:true});
  await open.press('Enter');
  assert.match(await open.locator('..').locator(':scope > p').first().innerText(),/^Charm · 1\.0 · From the game files/);
  const current=async (pane, max, cost)=>{
   const charges=pane.locator('[data-item-charge-observation]');
   await charges.getByRole('heading',{name:'Base charges from the 1.0.0.2 game files',exact:true}).waitFor();
   assert.deepEqual(await charges.locator('dt').allTextContents(),['Maximum charges','Charges used per use']);
   assert.deepEqual(await charges.locator('dd').allTextContents(),[max,cost]);
   assert.equal(await charges.locator('> p').count(),0,'The charge values need no separate disclaimer');
   await pane.locator('[data-reviewed-properties]').getByText('From the 1.0 game files',{exact:false}).waitFor();
  };
  const check=async(name,expected)=>{
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   await current(pane,expected['Maximum charges'],expected['Charges used per use']);
   const hist=pane.locator('[data-item-historical-ranges]');
   const summary=hist.getByText('Older base stats (0.5.5.10)',{exact:true});
   await summary.waitFor();
   assert.equal(await hist.getAttribute('open'),null);
   await summary.click();
   for(const [term,value] of Object.entries(expected)){
    assert.equal(await hist.getByText(term,{exact:true}).locator('+ dd').innerText(),value);
   }
   assert.equal(await hist.getByText('See the 1.0 charges above.',{exact:true}).count(),1);
   assert.match(await hist.getByRole('link',{name:'Source for the older stats ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
   assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation]').count(),0);
   assert.equal(await pane.getByText(/New name in the 1\.0 loot filter/).count(),0);
  };
  await check('Golden Charm',{'Maximum charges':'80','Charges used per use':'80'});
  await p.goto(base+'#item='+encodeURIComponent('flask:ultimate-mana-flask:regular'));
  await check('Ultimate Mana Flask',{'Mana recovered per use':'310','Maximum charges':'75','Charges used per use':'10'});
  await p.goto(base+'#item='+encodeURIComponent('flask:lesser-life-flask:regular'));
  await check('Lesser Life Flask',{'Life recovered per use':'50','Maximum charges':'60','Charges used per use':'10'});
  await p.goto(base+'#item='+encodeURIComponent('flask:anemic-flask:regular'));
  const anemic=p.getByRole('region',{name:'Anemic Flask item details',exact:true});
  const anemicNote=anemic.locator('p').filter({hasText:/^New name in the 1\.0 loot filter: Mana Flasks\./});
  await anemicNote.waitFor();assert.equal(await anemicNote.count(),1);
  assert.equal(await anemicNote.innerText(),'New name in the 1.0 loot filter: Mana Flasks. Read GGG filter notice ↗');
  assert.equal(await anemicNote.getByRole('link',{name:'Read GGG filter notice ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1420#:~:text=Anemic%20Flask');
  const card=p.getByRole('button',{name:'Details for Anemic Flask',exact:true}).locator('..');
  assert.equal(await card.locator(':scope > p').filter({hasText:/new name in the 1\.0 loot filter|not stat, loot or drop evidence/i}).count(),0);
  assert.doesNotMatch(await anemic.innerText(),/GGG lists this as a new filter name|not stat, loot or drop evidence/i);
  await current(anemic,'50','10');
  assert.equal(await anemic.locator('[data-item-historical-ranges],[data-item-base-observation]').count(),0);
  await p.goto(base+'#item='+encodeURIComponent('unique:olroth-s-resolve:regular'));
  const unique=p.getByRole('region',{name:'Olroth’s Resolve item details',exact:false}).or(p.getByRole('region',{name:"Olroth's Resolve item details",exact:true}));
  await unique.locator('[data-item-before-comparison]').waitFor();
  assert.equal(await unique.locator('[data-item-historical-ranges],[data-item-charge-observation]').count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.close();
 }
 }finally{await browser.close();}
 console.log('PASS',engine,'390/1920: 1.0.0.2 charges only, separate 0.5.5.10 recovery, current vs archive scope and stable links, no Unique leakage');
})().catch(e=>{console.error(e);process.exitCode=1;});
