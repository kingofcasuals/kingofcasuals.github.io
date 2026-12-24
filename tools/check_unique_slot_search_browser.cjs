'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const aliases=Object.entries({'staves':'Staff','warstaves':'Warstaff','quarterstaves':'Quarterstaff','foci':'Focus','focuses':'Focus','body armor':'Body armour','body armors':'Body armour','scepters':'Sceptre','helms':'Helmet','1h swords':'One Hand Sword','2h swords':'Two Hand Sword','rings':'Ring','bows':'Bow','daggers':'Dagger'});
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  const rows=(await (await fetch(base+'data/item-catalogue/index.json')).json()).items;
  require('./named_upgrade_catalogue_scope.cjs').assertFixedUpgradeIndex(rows);
  const unique=rows.filter(r=>r.kind==='unique');
  // The search normalizer treats the exact older hyphenated Mace slot spelling
  // identically to the canonical new spelling. Do not split their expected IDs.
  const slotFor=r=>{const s=r.search_slot||r.slot;return s==='One-Hand Mace'?'One Hand Mace':s;};
  assert.deepEqual(unique.filter(r=>slotFor(r)==='One Hand Mace'&&!r.historical_identity).map(r=>r.id).sort(),
   ['unique:goldshaper:regular','unique:nebuloch:regular']);
  const slots=[...new Set(unique.map(slotFor))].sort();
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:width===320?568:900},reducedMotion:'reduce'});
   page.setDefaultTimeout(9000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#items');
   const search=page.locator('#search-global'),buttons=page.locator('#item-catalogue-list button[data-item-id]');
   const version=page.getByRole('combobox',{name:'Version',exact:true});
   await search.waitFor();
   await search.fill('dagger');
   await buttons.first().waitFor();
   async function verify(query,slot,history){
    const ids=unique.filter(r=>slotFor(r)===slot&&!!r.historical_identity===history).map(r=>r.id).sort();
    await search.fill(query);
    // Read all pages: same-count near misses must also fail on exact ID membership.
    let found=[];
    for(;;){
     found.push(...await buttons.evaluateAll(items=>items.map(e=>e.dataset.itemId)));
     const next=page.getByRole('button',{name:'Next results',exact:true}).first();
     if(!await next.isVisible()||!await next.isEnabled())break;
     await next.click();
    }
    assert.deepEqual(found.sort(),ids,query+' ('+(history?'older':'current')+')');
   }
   await version.selectOption('current');
   for(const slot of slots)await verify('uniq '+slot,slot,false);
   await verify('uniq One-Hand Mace','One Hand Mace',false);
   for(const [query,slot] of aliases)await verify(query+' unique',slot,false);
   await search.fill('unique quarterstaves');await search.fill('unique bow');await verify('uniq dagger','Dagger',false);
   await version.selectOption('historic');
   for(const [query,slot] of aliases)await verify('uniq '+query,slot,true);
   await verify('uniq One-Hand Mace','One Hand Mace',true);
   await version.selectOption('current');
   for(const [query,name] of [['Viper’s Pledge','viper-s-pledge'],['Winter’s Bite','winter-s-bite'],['Dream Fragments','dream-fragments']]){
    await search.fill(query);assert.equal(await buttons.first().getAttribute('data-item-id'),'unique:'+name+':regular');
   }
   await search.fill('daggers');assert(await buttons.evaluateAll(es=>es.some(e=>e.dataset.itemId.startsWith('base:'))));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,slots.length,'canonical slots, 28 alias/scope cases, fast typing, named and ordinary searches');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
