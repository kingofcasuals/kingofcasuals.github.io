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
  // Vaal 1.0.1 records #258/#259/#260: one grouped card, exact variants stay
  // separately described in its detail; search aliases are index-only.
  const grandID='unique:grand-spectrum:regular',grand=unique.find(r=>r.id===grandID);
  assert.equal(unique.filter(r=>r.name==='Grand Spectrum').length,1);
  assert.equal(grand.detail.sha256,'58fbd926ca7c72968f449b51f0582a20b38d1f9b124e4e5fe2905ea0ef81d5ba');
  assert.deepEqual(grand.aliases,['Grand Spectrum (Ruby)','Grand Spectrum (Emerald)','Grand Spectrum (Sapphire)']);
  assert.equal(grand.historical_identity,undefined);
  assert.equal(unique.filter(r=>/^unique:grand-spectrum[-:]/.test(r.id)).length,1);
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
   // A complete name without "The" is still the standard named Unique,
   // above its partial-match upgrade or base rows; explicit variants stay separate.
   const ordered=async(query,expected)=>{
    await search.fill(query);
    await page.waitForFunction(({query,expected})=>{
     const actual=[...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].map(el=>el.dataset.itemId);
     return document.getElementById('search-global').value===query&&lookupSearchState().itemCatalogueQuery===query&&JSON.stringify(actual)===JSON.stringify(expected);
    },{query,expected});
    assert.deepEqual(await buttons.evaluateAll(es=>es.map(e=>e.dataset.itemId)),expected,query);
    const status=page.locator('[data-item-status]');
    const text=expected.length?'Showing 1–'+expected.length+' of '+expected.length+(expected.length===1?' matching item.':' matching items.'):'No match in the item catalogue.';
    await status.getByText(text,{exact:true}).waitFor();
   };
   const articleCore=[
    ["Brass Dome",["unique:the-brass-dome:regular","unique:the-brass-dome:runeforged"]],
    ["Sentry",["unique:the-sentry:regular","socketable:legacy-of-the-sentry:regular","unique:the-sentry:runeforged","unique:the-sentry:runemastered"]],
   ];
   for(const [query,expected] of articleCore)await ordered(query,expected);
   for(const query of ['Grand Spectrum','Grand Spectrum Ruby','Grand Spectrum (Ruby)','Grand Spectrum Emerald','Grand Spectrum (Emerald)','Grand Spectrum Sapphire','Grand Spectrum (Sapphire)'])await ordered(query,[grandID]);
   for(const query of ['Grand Spectrum Topaz','Grand Spectrum Diamond','Runemastered Grand Spectrum','Runeforged Grand Spectrum','Legacy Grand Spectrum'])await ordered(query,[]);
   await ordered('Grand Spectrum Ruby',[grandID]);
   await buttons.first().press('Enter');
   const group=page.getByRole('region',{name:'Grand Spectrum item details',exact:true});
   const refs=group.getByRole('heading',{name:'1.0 item references',exact:true}).locator('xpath=following-sibling::dl[1]');
   await refs.waitFor();
   assert.deepEqual(await refs.locator('dt').evaluateAll(nodes=>nodes.map(x=>[x.textContent,x.nextElementSibling.firstChild.textContent.trim(),x.nextElementSibling.querySelector('a').href])),[
    ['Ruby variant','2% increased Maximum Life per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_ruby/'],
    ['Emerald variant','2% increased Spirit per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_emerald/'],
    ['Sapphire variant','+6% to all Elemental Resistances per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_sapphire/']
   ]);
   await page.goBack();
   await page.waitForFunction(id=>{
    const rows=[...document.querySelectorAll('#item-catalogue-list button[data-item-id]')];
    return document.getElementById('search-global')?.value==='Grand Spectrum Ruby'&&lookupSearchState().itemCatalogueQuery==='Grand Spectrum Ruby'&&
     rows.length===1&&rows[0].dataset.itemId===id&&rows[0].getAttribute('aria-expanded')==='false';
   },grandID);
   assert.deepEqual(await buttons.evaluateAll(es=>es.map(e=>e.dataset.itemId)),[grandID]);
   await version.selectOption('historic');
   for(const query of ['Grand Spectrum Ruby','Grand Spectrum Emerald','Grand Spectrum Sapphire'])await ordered(query,[]);
   await version.selectOption('all');
   for(const query of ['Grand Spectrum Ruby','Grand Spectrum Emerald','Grand Spectrum Sapphire'])await ordered(query,[grandID]);
   await version.selectOption('current');
   for(const [query,,expected] of [
    ["The Brass Dome","current",["unique:the-brass-dome:regular","unique:the-brass-dome:runeforged"]],
    ["Runeforged Brass Dome","current",["unique:the-brass-dome:runeforged"]],
    ["Runeforged The Brass Dome","current",["unique:the-brass-dome:runeforged"]],
    ["Runeforged Sentry","current",["unique:the-sentry:runeforged"]],
    ["Runemastered Sentry","current",["unique:the-sentry:runemastered"]],
    ["Brass","current",["unique:the-brass-dome:runeforged","unique:the-brass-dome:regular"]],
    ["Splinter of Loratta","current",["unique:the-splinter-of-lorrata:regular"]],
    ["Vow of Naoma","current",["unique:vow-of-noama:runemastered","unique:vow-of-noama:regular"]],
    ["Runemastered Vow of Naoma","current",["unique:vow-of-noama:runemastered"]],
    ["Sanguar Resin","current",["currency:sanguar-resin:regular"]],
    ["Sanguar Thread","current",["currency:sanguar-thread:regular"]],
    ["Sanguar Oil","current",["currency:sanguar-oil:regular"]],
   ])await ordered(query,expected);
   if(width===1920){
    // Freeze all other affected full-name omissions against the actual index.
    for(const [query,expected] of [
    ["Adorned",["unique:the-adorned:regular","base:adorned-coat:regular","base:adorned-gloves:regular","unclassified:adorned-wraps:regular"]],
    ["Anvil",["unique:the-anvil:regular","base:anvil-maul:regular"]],
    ["Auspex",["unique:the-auspex:regular","unique:the-auspex:runemastered"]],
    ["Barrow Dweller",["unique:the-barrow-dweller:regular","unique:the-barrow-dweller:runemastered"]],
    ["Biting Gale",["unique:the-biting-gale:regular","unique:the-biting-gale:runemastered"]],
    ["Black Doubt",["unique:the-black-doubt:regular","unique:the-black-doubt:runemastered"]],
    ["Black Insignia",["unique:the-black-insignia:regular","unique:the-black-insignia:runemastered"]],
    ["Blood Thorn",["unique:the-blood-thorn:regular","unique:the-blood-thorn:runeforged"]],
    ["Bringer of Rain",["unique:the-bringer-of-rain:regular","unique:the-bringer-of-rain:runemastered"]],
    ["Celestial Brace",["unique:the-celestial-brace:regular","unique:the-celestial-brace:runemastered"]],
    ["Coming Calamity",["unique:the-coming-calamity:regular","unique:the-coming-calamity:runemastered"]],
    ["Covenant",["unique:the-covenant:regular","unique:the-covenant:runemastered"]],
    ["Devouring Diadem",["unique:the-devouring-diadem:regular","unique:the-devouring-diadem:runemastered"]],
    ["Empty Roar",["unique:the-empty-roar:regular","unique:the-empty-roar:runeforged"]],
    ["Eternal Spark",["unique:the-eternal-spark:regular","unique:the-eternal-spark:runemastered"]],
    ["Fallen Formation",["unique:the-fallen-formation:regular","socketable:legacy-of-the-fallen-formation:regular","unique:the-fallen-formation:runemastered"]],
    ["Flesh Poppet",["unique:the-flesh-poppet:regular","unique:the-flesh-poppet:runeforged"]],
    ["Hallowed Monarch",["unique:the-hallowed-monarch:regular","unique:the-hallowed-monarch:runemastered"]],
    ["Hollow Mask",["unique:the-hollow-mask:regular","unique:the-hollow-mask:runemastered"]],
    ["Honoured Dead",["unique:the-honoured-dead:regular","unique:the-honoured-dead:runemastered"]],
    ["Infinite Pursuit",["unique:the-infinite-pursuit:regular","unique:the-infinite-pursuit:runemastered"]],
    ["Knight-errant",["unique:the-knight-errant:regular","socketable:legacy-of-the-knight-errant:regular","unique:the-knight-errant:runemastered"]],
    ["Leviathan",["unique:the-leviathan:regular","unique:the-leviathan:runemastered"]],
    ["Mutable Star",["unique:the-mutable-star:regular","unique:the-mutable-star:runemastered"]],
    ["Prisoner's Manacles",["unique:the-prisoner-s-manacles:regular","unique:the-prisoner-s-manacles:runemastered"]],
    ["Rat Cage",["unique:the-rat-cage:regular","unique:the-rat-cage:runemastered"]],
    ["River",["unique:the-river:regular","unclassified:river-raiment:regular"]],
    ["Smiling Knight",["unique:the-smiling-knight:regular","unique:the-smiling-knight:runemastered"]],
    ["Splinter of Lorrata",["unique:the-splinter-of-lorrata:regular","unique:the-splinter-of-lorrata:runeforged"]],
    ["Sunken Vessel",["unique:the-sunken-vessel:regular","unique:the-sunken-vessel:runemastered"]],
    ["Surrender",["unique:the-surrender:regular","unique:the-surrender:runemastered"]],
    ["Three Dragons",["unique:the-three-dragons:regular","unique:the-three-dragons:runemastered"]],
    ["Unleashed",["unique:the-unleashed:regular","unique:the-unleashed:runemastered"]],
    ["Vertex",["unique:the-vertex:regular","unique:the-vertex:runemastered"]],
    ["Vile Knight",["unique:the-vile-knight:regular","socketable:legacy-of-the-vile-knight:regular","unique:the-vile-knight:runemastered"]],
    ["Wanderer",["unique:the-wanderer:regular","unique:the-wanderer:runemastered","base:wanderer-armour:regular","base:wanderer-shoes:regular"]],
    ])await ordered(query,expected);
    await version.selectOption('historic');
    for(const [query,,expected] of [
    ["Road Warrior","historic",["unique:the-road-warrior:regular"]],
    ["The Road Warrior","historic",["unique:the-road-warrior:regular"]],
    ["Brass Dome","historic",[]],
    ])await ordered(query,expected);
    await version.selectOption('all');
    for(const [query,expected] of articleCore)await ordered(query,expected);
    await version.selectOption('current');
   }
   await search.fill('daggers');assert(await buttons.evaluateAll(es=>es.some(e=>e.dataset.itemId.startsWith('base:'))));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,slots.length,'canonical slots, 28 alias/scope cases, fast typing, named and ordinary searches');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
