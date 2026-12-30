const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_item_catalogue_source_seeds_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const width of [390,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(8000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const net=[];p.on('request',r=>{if(r.url().includes('item-catalogue'))net.push(r.url());});
 await p.goto(base);await p.locator('#home-build-query').waitFor();assert.equal(net.length,0);
 const home=p.locator('#home-build-query');
 await home.fill('1.0.0 Arc');await home.press('Enter');
 const global=p.locator('#page-search-roadmap.active');await global.waitFor();
 await global.locator('[data-eid="p100-checked-arc"]').waitFor();
 assert.equal(net.length,0);
 await global.locator('#cat-global').selectOption('Skills');
 await global.getByRole('button',{name:'Item catalogue',exact:true}).click();
 const itemSearch=global.getByRole('combobox',{name:'Search item catalogue'});await itemSearch.waitFor();
 await itemSearch.fill('Spiked Club');
 await global.getByRole('button',{name:'Details for Spiked Club',exact:true}).waitFor();
 const indexURL=net.find(url=>/\/item-catalogue\/index(?:\.[a-f0-9]{64})?\.json$/.test(new URL(url).pathname));
 assert.ok(indexURL,'expected the published item index to load');
 const indexResponse=await p.request.get(indexURL);assert.equal(indexResponse.status(),200);
 const index=(await indexResponse.json()).items;assert.ok(Array.isArray(index));
 const guideArt=require('node:fs').readdirSync(require('node:path').join(__dirname,'../docs/poe2/assets/currency-guide'));assert.equal(guideArt.length,20);
 require('./named_upgrade_catalogue_scope.cjs').assertFixedUpgradeIndex(index);
 const expected=Number(process.argv[3]||index.filter(item=>!item.historical_identity).length);
 assert.ok(Number.isInteger(expected)&&expected>=25);
 await p.goBack();
 const patchSearch=global.getByRole('combobox',{name:'Search patch changes'});
 await patchSearch.waitFor();
 assert.equal(await patchSearch.inputValue(),'1.0.0 Arc');
 assert.equal(await global.locator('#cat-global').inputValue(),'Skills');
 await global.locator('[data-eid="p100-checked-arc"]').waitFor();
 net.length=0;
 await p.goto(base+'#items');await p.getByRole('combobox',{name:'Search item catalogue'}).fill('');
 const show=p.getByRole('button',{name:'Show items',exact:true});
 await show.or(p.getByRole('button',{name:'Hide items',exact:true})).waitFor();
 if(await show.isVisible())await show.press('Enter');
 await p.locator('[data-item-status]').getByText('Showing 1–25 of '+expected+' matching items.',{exact:true}).waitFor();
 assert.equal(net.length,0); // Returning to this mounted scope reuses its module and index.
 const search=p.getByRole('combobox',{name:'Search item catalogue'});
 await search.fill('spiked club');
 const details=p.getByRole('button',{name:'Details for Runeforged Spiked Club',exact:true});
 await p.getByRole('button',{name:'Details for Spiked Club',exact:true}).waitFor();
 await details.press('Enter');
 const actual=p.getByRole('region',{name:'Runeforged Spiked Club item details'});
 await actual.getByText(/^1\.4/).waitFor();
 assert.match(await actual.innerText(),/25% increased melee strike range/);
 assert.match(await actual.innerText(),/Existing copies do not gain the new implicit/);
 assert.equal(await actual.evaluate(x=>getComputedStyle(x).position),width===1920?'fixed':'static');
 assert.equal(await p.getByRole('link',{name:'Find this item in the 1.0 patch notes',exact:true}).last().getAttribute('href'),'#p100-gear-weapon-runeforged-spiked-club');
 const open=async(id,name)=>{
  await p.goto(base+'#item='+encodeURIComponent(id));const panel=p.getByRole('region',{name:name+' item details'});
  const typed={
   'unique:killjoy:regular':'[data-current-armour-coexist]',
   'unique:beetlebite:regular':'[data-current-armour-coexist]',
   'unique:doryani-s-prototype:regular':'[data-current-armour-coexist]',
   'unique:legionstride:regular':'[data-current-armour-next]',
   'unique:decree-of-loyalty:regular':'[data-current-armour-next]',
   'unique:quatl-s-molt:regular':'[data-current-armour-next]',
   'unique:rathpith-globe:regular':'[data-current-weapon-tooltip]',
  }[id];
  await panel.locator(typed||'.entry-detail-inner [aria-live="polite"] > dl:not([data-current-base-trait])').waitFor();
  return panel;
 };
 const text=async(id,name)=>await (await open(id,name)).innerText();
 assert.match(await text('base:varnished-crossbow:regular','Varnished Crossbow'),/Reload time\s+0\.6 s/);
 assert.match(await text('base:heavy-bow:regular','Heavy Bow'),/Required level\s+61/);
 const carnage=await text('unique:carnage-heart:regular','Carnage Heart');
 assert.match(carnage,/25% Physical Attack Damage leech is on new copies only/);
 assert.match(carnage,/Check your old copy for increased Damage while Leeching before spending a Divine Orb.*If it already has that modifier, a Divine can update it to 50%/s);
 assert.match(carnage,/It won’t add the new 25% Physical Attack Damage life leech; that requires a new copy/);
 assert.match(await text('unique:killjoy:regular','Killjoy'),/Existing copies can Divine the 70–100% increased Evasion and Energy Shield and \+60–90 maximum Life rolls/);
 assert.match(await text('unique:foxshade:regular','Foxshade'),/Added Evasion Rating\s+80–120/);
 assert.match(await text('unique:beetlebite:regular','Beetlebite'),/low endpoint 5–7 · high endpoint 10–14/);
 assert.match(await text('base:fine-belt:regular','Fine Belt'),/0\.25–0\.33 flask charges per second/);
 assert.match(await text('base:rawhide-belt:regular','Rawhide Belt'),/30–40% increased Life recovery from Flasks/);
 assert.match(await text('base:dueling-wand:regular','Dueling Wand'),/Required level\s+61/);
 assert.match(await text('base:winged-spear:runeforged','Runeforged Winged Spear'),/Attacks per second\s+1\.6/);
 assert.match(await text('base:absent-amulet:regular','Absent Amulet'),/Rarest of the three/);
 assert.doesNotMatch(await text('base:corona-amulet:regular','Corona Amulet'),/Relative genesis tree weight/);
 await p.goto(base+'#items');
 await p.getByRole('combobox',{name:'Search item catalogue'}).fill('Sword Spear');
 await p.getByRole('button',{name:'Details for Bladed Spear',exact:true}).waitFor();
 assert.match(await text('unique:legionstride:regular','Legionstride'),/100% increased Block Chance while Sprinting/);
 assert.match(await text('unique:rathpith-globe:regular','Rathpith Globe'),/Non-Channelling Skills/);
 assert.match(await text('unique:decree-of-loyalty:regular','Decree of Loyalty'),/100–200%/);
 assert.match(await text('unique:quatl-s-molt:regular',"Quatl's Molt"),/cannot grant Serpent Bearer/);
 const negative=await text('unique:doryani-s-prototype:regular',"Doryani's Prototype");
 assert.match(negative,/−40% to −20% Lightning Resistance/);
 assert.doesNotMatch(negative,/Lightning Resistance%/);
 await p.goto(base+'#items');
 await p.getByRole('combobox',{name:'Search item catalogue'}).fill('Runeforged Winged Spear');
 await p.getByRole('button',{name:'Details for Runeforged Winged Spear',exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'Details for Winged Spear',exact:true}).count(),0);
 // Keep punctuation variants equivalent without broadening quoted queries or changing item identity.
 const rune="Saqawal's Rune of the Sky";
 const runeDetails=p.getByRole('button',{name:'Details for '+rune,exact:true});
 for(const apostrophe of ["'",'‘','’']){
  await search.fill('Saqawal'+apostrophe+'s Rune of the Sky');
  await runeDetails.waitFor();
  assert.equal(await runeDetails.getAttribute('data-item-id'),'socketable:saqawal-s-rune-of-the-sky:regular');
 }
 await search.fill('Saqaw');
 await runeDetails.waitFor();
 await runeDetails.press('Enter');
 const runePanel=p.getByRole('region',{name:rune+' item details',exact:true});
 await runePanel.locator('.entry-detail-inner [aria-live="polite"] > dl').waitFor();
 assert.equal(new URL(p.url()).hash,'#item=socketable%3Asaqawal-s-rune-of-the-sky%3Aregular');
 await p.goBack();
 await p.getByRole('combobox',{name:'Search item catalogue'}).waitFor();
 assert.equal(await search.inputValue(),'Saqaw');
 await search.fill('"'+rune+'"');
 await p.getByText('No match in the item catalogue.',{exact:true}).waitFor();
 for(const spelling of ['Sceptre','Scepter']){
  await search.fill(spelling);
  await p.getByRole('button',{name:'Details for Guiding Palm of the Eye',exact:true}).waitFor();
  await p.getByRole('button',{name:'Details for Hand of Weeping Black',exact:true}).waitFor();
 }
 const orb=await text('currency:fracturing-orb:regular','Fracturing Orb');
 assert.match(orb,/at least four Fracturable Modifiers/);
 assert.doesNotMatch(orb,/Strength requirement|Required level/);

 // Actual current-only currency cards: exact name, distinct operation, stack, source and return.
 await p.goto(base+'#items');
 const ver=global.getByRole('combobox',{name:'Version',exact:true});
 await ver.selectOption('current');
 const basicCurrencyUses={"currency:orb-of-alchemy:regular":"White or blue → Rare; replaces existing rolls with four random modifiers.","currency:regal-orb:regular":"Blue → Rare; keeps existing rolls and adds one.","currency:orb-of-transmutation:regular":"White → Magic; adds one modifier.","currency:orb-of-augmentation:regular":"Adds one random modifier to Magic item with room (max 2).","currency:exalted-orb:regular":"Adds one random modifier to Rare item with room (max 6).","currency:chaos-orb:regular":"Replaces one random Rare modifier; you may lose a good roll.","currency:divine-orb:regular":"Rerolls existing modifier values; they may improve or worsen.","currency:vaal-orb:regular":"Corrupts an item unpredictably; finish crafting first.","currency:lesser-jeweller-s-orb:regular":"Sets a Skill Gem to 3 support sockets if it has fewer.","currency:greater-jeweller-s-orb:regular":"Sets a Skill Gem to 4 support sockets if it has fewer.","currency:perfect-jeweller-s-orb:regular":"Sets a Skill Gem to 5 support sockets if it has fewer."};
 for(const [name,id,copy,vaal,db,stack] of [
  ['Orb of Alchemy','currency:orb-of-alchemy:regular','Turn a Normal (white) or Magic (blue) item into a Rare (yellow) item with four random modifiers. It replaces the item’s existing rolls, so use it only if you are willing to reroll them.','orb_of_alchemy','Orb_of_Alchemy',20],
  ['Regal Orb','currency:regal-orb:regular','Turn a Magic (blue) item into a Rare (yellow) item, keeping its existing modifiers and adding one. Use it when you want to keep a Magic item’s existing rolls.','regal_orb','Regal_Orb',20],
  ["Orb of Transmutation","currency:orb-of-transmutation:regular","Turn a Normal (white) item into a Magic (blue) item with one modifier. Use it to start crafting a plain item.","orb_of_transmutation","Orb_of_Transmutation",40],
  ["Orb of Augmentation","currency:orb-of-augmentation:regular","Add one random modifier to a Magic (blue) item. Magic items can hold up to two random modifiers, so use it on an item with room for another one.","orb_of_augmentation","Orb_of_Augmentation",30],
  ["Exalted Orb","currency:exalted-orb:regular","Add one random modifier to a Rare (yellow) item. Rare items can hold up to six random modifiers, so use it on an item with room for another one.","exalted_orb","Exalted_Orb",20],
  ["Chaos Orb","currency:chaos-orb:regular","Replace one random modifier on a Rare (yellow) item with a new random modifier. You could lose a roll you wanted to keep.","chaos_orb","Chaos_Orb",20],
  ["Divine Orb","currency:divine-orb:regular","Reroll the numbers on an item’s existing modifiers. The new rolls can be better or worse, so check the current values before spending it.","divine_orb","Divine_Orb",10],
  ["Lesser Jeweller's Orb","currency:lesser-jeweller-s-orb:regular","Set a Skill Gem to 3 support sockets total. Use it only on a gem with fewer than 3 support sockets. Right-click the orb, then left-click the Skill Gem.","lesser_jeweller_s_orb","Lesser_Jewellers_Orb",20],
  ["Greater Jeweller's Orb","currency:greater-jeweller-s-orb:regular","Set a Skill Gem to 4 support sockets total. Use it only on a gem with fewer than 4 support sockets. Right-click the orb, then left-click the Skill Gem.","greater_jeweller_s_orb","Greater_Jewellers_Orb",20],
  ["Vaal Orb","currency:vaal-orb:regular","Corrupt an item with an unpredictable result. It can improve or worsen the item; most regular crafting stops working once corrupted. Finish your crafting first, and don’t risk gear you can’t replace.","vaal_orb","Vaal_Orb",20],
  ["Perfect Jeweller's Orb","currency:perfect-jeweller-s-orb:regular","Set a Skill Gem to 5 support sockets total. Use it only on a gem with fewer than 5 support sockets. Right-click the orb, then left-click the Skill Gem.","perfect_jeweller_s_orb","Perfect_Jewellers_Orb",20]
 ]){
  await search.fill(name);
  const opener=global.getByRole('button',{name:'Details for '+name,exact:true});
  await opener.waitFor();assert.equal(await opener.getAttribute('data-item-id'),id);
  assert.equal(await opener.evaluate(e=>e.closest('article').querySelector('.item-result-meta').innerText),'Currency · Orb · 1.0.1');
  assert.equal(await opener.getAttribute('aria-expanded'),'false');
  const use=opener.locator('..').locator(':scope > [data-item-effect-hint]');
  assert.equal(await use.count(),1,id+' exactly one closed practical use');
  assert.equal(await use.innerText(),basicCurrencyUses[id]);assert.equal(await use.isVisible(),true);
  assert.ok(await use.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.closest('article').getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=c.left-.5&&b.right<=c.right+.5&&e.scrollWidth<=e.clientWidth+1;}),id+' closed-use text fits its card');
  const entry=index.find(r=>r.id===id);
  assert.equal(entry.card_effect_hint.kind,'currency_use');assert.equal(entry.card_effect_hint.version,'1.0.1');
  assert.equal(net.filter(url=>url.includes(entry.detail.url)).length,0,id+' no detail fetch to show effect');
  const slug=id.split(':')[1],matches=guideArt.filter(n=>n.startsWith(slug+'.')&&/\.[a-f0-9]{64}\.svg$/.test(n));
  assert.equal(matches.length,1,'exact authored illustration for '+id);
  const illustration=opener.locator('..').locator('[data-currency-guide-illustration="'+id+'"]');
  const image=illustration.locator('img');
  await illustration.scrollIntoViewIfNeeded();await image.evaluate(im=>im.decode());
  assert.equal(await illustration.count(),1);
  assert.equal(await image.getAttribute('src'),'./assets/currency-guide/'+matches[0]);
  assert.equal(await image.getAttribute('alt'),'');
  assert.equal(await illustration.locator('.card-art-badge').innerText(),'Guide art');
  assert.equal(await illustration.getAttribute('role'),'img');
  assert.equal(await illustration.getAttribute('aria-label'),'Guide illustration, not game art');
  assert.equal(await illustration.locator('..').getAttribute('aria-describedby'),'guide-illustration-'+id);
  assert.equal(await opener.getAttribute('aria-expanded'),'false');
  assert.equal(await opener.locator('..').locator('[data-item-card-art]').count(),0,'no game-art claim for original symbol');
  const layout=await illustration.evaluate(e=>{
   const im=e.querySelector('img'),label=e.querySelector('.card-art-badge'),card=e.closest('article'),box=im.getBoundingClientRect(),lb=label.getBoundingClientRect(),cb=card.getBoundingClientRect();
   return {decoded:im.complete&&im.naturalWidth===64&&im.naturalHeight===64,contained:box.left>=cb.left-.5&&box.right<=cb.right+.5&&box.left>=0&&box.right<=innerWidth+.5&&lb.bottom<=cb.bottom+.5&&label.scrollHeight<=label.clientHeight+1,fit:getComputedStyle(im).objectFit,box:[box.width,box.height],viewport:[document.documentElement.scrollWidth,innerWidth]};
  });
  assert.ok(layout.decoded&&layout.contained&&layout.fit==='contain'&&layout.box[0]>=44&&layout.box[1]>=44&&layout.viewport[0]<=layout.viewport[1]+1,JSON.stringify(layout));
  await opener.press('Enter');
  const pane=global.getByRole('region',{name:name+' item details',exact:true});
  const current=pane.locator('[data-current-basic-currency101]');await current.waitFor();
  assert.equal(await current.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).count(),1);
  assert.equal(await current.locator('p').nth(0).innerText(),copy);
  assert.equal(await current.locator('p').nth(1).innerText(),'Maximum stack size: '+stack+'.');
  assert.deepEqual(await current.locator('a').evaluateAll(links=>links.map(a=>a.href)),['https://vaal.tools/currency/'+vaal+'/','https://poe2db.tw/us/'+db]);
  assert.doesNotMatch(await pane.innerText(),/Required level|Minimum Modifier Level|1\.0\.0 patch notes/);
  assert.equal(await pane.locator('[data-item-current-crafting101], [data-current-named-upgrade]').count(),0);
  await p.goBack();await opener.waitFor();
  await p.waitForFunction(itemId=>{
   const button=[...document.querySelectorAll('#page-search-roadmap.active button[data-item-id]')].find(e=>e.dataset.itemId===itemId);
   return button?.getAttribute('aria-expanded')==='false'&&document.activeElement===button;
  },id,{timeout:8000});
  assert.equal(await search.inputValue(),name);assert.equal(await ver.inputValue(),'current');
  await ver.selectOption('historic');await global.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  await ver.selectOption('current');await opener.waitFor();
  if(id==='currency:vaal-orb:regular'){
   await ver.selectOption('all');await opener.waitFor();
   assert.deepEqual(await global.locator('[data-item-results] button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),[id]);
   await ver.selectOption('current');await opener.waitFor();
  }
  if(id.includes('-jeweller-s-orb:')){
   for(const spelling of [name.replace('Jeweller','Jeweler'),name.replace("'","’"),name.replace("'","")]){
    await p.evaluate(()=>{window.__priorJewellerRow=document.querySelector('#page-search-roadmap.active [data-item-results] button[data-item-id]');});
    await search.fill(spelling);
    await p.waitForFunction(({spelling,id})=>document.querySelector('#search-global')?.value===spelling&&
     !window.__priorJewellerRow?.isConnected&&document.querySelector('#page-search-roadmap.active [data-item-results] button[data-item-id]')?.dataset.itemId===id,{spelling,id});
    await opener.waitFor();
    assert.equal(await opener.getAttribute('data-item-id'),id);
    assert.deepEqual(await global.locator('[data-item-results] button[data-item-id]').evaluateAll(nodes=>nodes.map(e=>e.dataset.itemId)),[id]);
   }
   await p.evaluate(()=>{window.__priorJewellerRow=document.querySelector('#page-search-roadmap.active [data-item-results] button[data-item-id]');});
   await ver.selectOption('all');
   await p.waitForFunction(id=>!window.__priorJewellerRow?.isConnected&&
    document.querySelector('#page-search-roadmap.active [data-item-results] button[data-item-id]')?.dataset.itemId===id,id);
   await opener.waitFor();
   assert.equal(await opener.getAttribute('data-item-id'),id);
   await ver.selectOption('current');
  }
 }
 const currencyUses={"currency:artificer-s-orb:regular":"Adds an Augment Socket to martial weapons, wands, staves or armour.","currency:gemcutter-s-prism:regular":"Improves Skill Gem quality, not support sockets.","currency:blacksmith-s-whetstone:regular":"Improves martial weapon quality.","currency:arcanist-s-etcher:regular":"Improves quality of wands, staves or sceptres.","currency:armourer-s-scrap:regular":"Improves armour quality.","currency:glassblower-s-bauble:regular":"Improves flask quality."};
 // Three exact shared-table rows: source is the table, not an unverified individual tooltip.
 for(const [name,id,slot,copy] of [["Artificer's Orb","currency:artificer-s-orb:regular","Orb","Add an Augment Socket to a martial weapon, wand, staff or armour."],["Gemcutter's Prism","currency:gemcutter-s-prism:regular","Stackable Currency","Improve the quality of a Skill Gem. This is different from adding support sockets."],["Blacksmith's Whetstone","currency:blacksmith-s-whetstone:regular","Stackable Currency","Improve the quality of a martial weapon."]]){
  await search.fill(name);
  const opener=global.getByRole('button',{name:'Details for '+name,exact:true});
  await opener.waitFor();
  assert.equal(await opener.getAttribute('data-item-id'),id);
  assert.deepEqual(await global.locator('[data-item-results] button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),[id]);
  assert.equal(await opener.evaluate(e=>e.closest('article').querySelector('.item-result-meta').innerText),'Currency · '+slot+' · 1.0.1');
  assert.equal(await opener.getAttribute('aria-expanded'),'false');
  const use=opener.locator('..').locator(':scope > [data-item-effect-hint]');
  assert.equal(await use.count(),1,id+' exactly one closed practical use');
  assert.equal(await use.innerText(),currencyUses[id]);assert.equal(await use.isVisible(),true);
  assert.ok(await use.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.closest('article').getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=c.left-.5&&b.right<=c.right+.5&&e.scrollWidth<=e.clientWidth+1;}),id+' closed-use text fits its card');
  const entry=index.find(r=>r.id===id);
  assert.equal(entry.card_effect_hint.kind,'currency_use');assert.equal(entry.card_effect_hint.version,'1.0.1');
  assert.equal(net.filter(url=>url.includes(entry.detail.url)).length,0,id+' no detail fetch to show effect');
  const slug=id.split(':')[1],matches=guideArt.filter(n=>n.startsWith(slug+'.')&&/\.[a-f0-9]{64}\.svg$/.test(n));
  assert.equal(matches.length,1,'exact authored illustration for '+id);
  const illustration=opener.locator('..').locator('[data-currency-guide-illustration="'+id+'"]');
  const image=illustration.locator('img');
  await illustration.scrollIntoViewIfNeeded();await image.evaluate(im=>im.decode());
  assert.equal(await illustration.count(),1);
  assert.equal(await image.getAttribute('src'),'./assets/currency-guide/'+matches[0]);
  assert.equal(await image.getAttribute('alt'),'');
  assert.equal(await illustration.locator('.card-art-badge').innerText(),'Guide art');
  assert.equal(await illustration.getAttribute('role'),'img');
  assert.equal(await illustration.getAttribute('aria-label'),'Guide illustration, not game art');
  assert.equal(await illustration.locator('..').getAttribute('aria-describedby'),'guide-illustration-'+id);
  assert.equal(await opener.getAttribute('aria-expanded'),'false');
  assert.equal(await opener.locator('..').locator('[data-item-card-art]').count(),0,'no game-art claim for original symbol');
  const layout=await illustration.evaluate(e=>{
   const im=e.querySelector('img'),label=e.querySelector('.card-art-badge'),card=e.closest('article'),box=im.getBoundingClientRect(),lb=label.getBoundingClientRect(),cb=card.getBoundingClientRect();
   return {decoded:im.complete&&im.naturalWidth===64&&im.naturalHeight===64,contained:box.left>=cb.left-.5&&box.right<=cb.right+.5&&box.left>=0&&box.right<=innerWidth+.5&&lb.bottom<=cb.bottom+.5&&label.scrollHeight<=label.clientHeight+1,fit:getComputedStyle(im).objectFit,box:[box.width,box.height],viewport:[document.documentElement.scrollWidth,innerWidth]};
  });
  assert.ok(layout.decoded&&layout.contained&&layout.fit==='contain'&&layout.box[0]>=44&&layout.box[1]>=44&&layout.viewport[0]<=layout.viewport[1]+1,JSON.stringify(layout));
  await opener.press('Enter');
  const pane=global.getByRole('region',{name:name+' item details',exact:true});
  const current=pane.locator('[data-current-basic-currency101]');await current.waitFor();
  assert.equal(await current.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).count(),1);
  assert.equal(await current.locator('p').nth(0).innerText(),copy);
  assert.equal(await current.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
  assert.deepEqual(await current.locator('a').evaluateAll(links=>links.map(a=>a.href)),['https://vaal.tools/crafting/?tab=soulcores']);
  assert.doesNotMatch(await pane.innerText(),/Required level|Minimum Modifier Level|1\.0\.0 patch notes/);
  assert.equal(await pane.locator('[data-item-current-crafting101], [data-current-named-upgrade]').count(),0);
  await p.goBack();await opener.waitFor();
  await p.waitForFunction(itemId=>{
   const button=[...document.querySelectorAll('#page-search-roadmap.active button[data-item-id]')].find(e=>e.dataset.itemId===itemId);
   return button?.getAttribute('aria-expanded')==='false'&&document.activeElement===button;
  },id,{timeout:8000});
  assert.equal(await search.inputValue(),name);assert.equal(await ver.inputValue(),'current');
  await ver.selectOption('historic');await global.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  await ver.selectOption('current');await opener.waitFor();
 }
 // Additional exact quality currencies: no borrowed or unverified art.
 for(const [name,id,slot,copy] of [["Arcanist's Etcher","currency:arcanist-s-etcher:regular","Stackable Currency","Improve the quality of a wand, staff or sceptre."],["Armourer's Scrap","currency:armourer-s-scrap:regular","Stackable Currency","Improve the quality of armour."],["Glassblower's Bauble","currency:glassblower-s-bauble:regular","Stackable Currency","Improve the quality of a flask."]]){
  await search.fill(name);
  const opener=global.getByRole('button',{name:'Details for '+name,exact:true});
  await opener.waitFor();
  assert.equal(await opener.getAttribute('data-item-id'),id);
  assert.deepEqual(await global.locator('[data-item-results] button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),[id]);
  assert.equal(await opener.evaluate(e=>e.closest('article').querySelector('.item-result-meta').innerText),'Currency · '+slot+' · 1.0.1');
  assert.equal(await opener.getAttribute('aria-expanded'),'false');
  const use=opener.locator('..').locator(':scope > [data-item-effect-hint]');
  assert.equal(await use.count(),1,id+' exactly one closed practical use');
  assert.equal(await use.innerText(),currencyUses[id]);assert.equal(await use.isVisible(),true);
  assert.ok(await use.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.closest('article').getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=c.left-.5&&b.right<=c.right+.5&&e.scrollWidth<=e.clientWidth+1;}),id+' closed-use text fits its card');
  const entry=index.find(r=>r.id===id);
  assert.equal(entry.card_effect_hint.kind,'currency_use');assert.equal(entry.card_effect_hint.version,'1.0.1');
  assert.equal(net.filter(url=>url.includes(entry.detail.url)).length,0,id+' no detail fetch to show effect');
  const slug=id.split(':')[1],matches=guideArt.filter(n=>n.startsWith(slug+'.')&&/\.[a-f0-9]{64}\.svg$/.test(n));
  assert.equal(matches.length,1,'exact authored illustration for '+id);
  const illustration=opener.locator('..').locator('[data-currency-guide-illustration="'+id+'"]');
  const image=illustration.locator('img');
  await illustration.scrollIntoViewIfNeeded();await image.evaluate(im=>im.decode());
  assert.equal(await illustration.count(),1);
  assert.equal(await image.getAttribute('src'),'./assets/currency-guide/'+matches[0]);
  assert.equal(await image.getAttribute('alt'),'');
  assert.equal(await illustration.locator('.card-art-badge').innerText(),'Guide art');
  assert.equal(await illustration.getAttribute('role'),'img');
  assert.equal(await illustration.getAttribute('aria-label'),'Guide illustration, not game art');
  assert.equal(await illustration.locator('..').getAttribute('aria-describedby'),'guide-illustration-'+id);
  assert.equal(await opener.getAttribute('aria-expanded'),'false');
  assert.equal(await opener.locator('..').locator('[data-item-card-art]').count(),0,'no game-art claim for original symbol');
  const layout=await illustration.evaluate(e=>{
   const im=e.querySelector('img'),label=e.querySelector('.card-art-badge'),card=e.closest('article'),box=im.getBoundingClientRect(),lb=label.getBoundingClientRect(),cb=card.getBoundingClientRect();
   return {decoded:im.complete&&im.naturalWidth===64&&im.naturalHeight===64,contained:box.left>=cb.left-.5&&box.right<=cb.right+.5&&box.left>=0&&box.right<=innerWidth+.5&&lb.bottom<=cb.bottom+.5&&label.scrollHeight<=label.clientHeight+1,fit:getComputedStyle(im).objectFit,box:[box.width,box.height],viewport:[document.documentElement.scrollWidth,innerWidth]};
  });
  assert.ok(layout.decoded&&layout.contained&&layout.fit==='contain'&&layout.box[0]>=44&&layout.box[1]>=44&&layout.viewport[0]<=layout.viewport[1]+1,JSON.stringify(layout));
  await opener.press('Enter');
  const pane=global.getByRole('region',{name:name+' item details',exact:true});
  const current=pane.locator('[data-current-basic-currency101]');await current.waitFor();
  assert.equal(await current.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).count(),1);
  assert.equal(await current.locator('p').nth(0).innerText(),copy);
  assert.equal(await current.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
  assert.deepEqual(await current.locator('a').evaluateAll(links=>links.map(a=>a.href)),['https://vaal.tools/crafting/?tab=soulcores']);
  assert.doesNotMatch(await pane.innerText(),/Required level|Minimum Modifier Level|1\.0\.0 patch notes/);
  assert.equal(await pane.locator('[data-item-current-crafting101], [data-current-named-upgrade]').count(),0);
  await p.goBack();await opener.waitFor();
  await p.waitForFunction(itemId=>{
   const button=[...document.querySelectorAll('#page-search-roadmap.active button[data-item-id]')].find(e=>e.dataset.itemId===itemId);
   return button?.getAttribute('aria-expanded')==='false'&&document.activeElement===button;
  },id,{timeout:8000});
  assert.equal(await search.inputValue(),name);assert.equal(await ver.inputValue(),'current');
  await ver.selectOption('historic');await global.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  await ver.selectOption('current');await opener.waitFor();
 }
 for(const version of ['current','all']){
  await ver.selectOption(version);
  for(const term of ['Jeweller','Jeweler']){
   await p.evaluate(()=>{window.__priorJewellerRow=document.querySelector('#page-search-roadmap.active [data-item-results] button[data-item-id]');});
   await search.fill(term);
   const want=["currency:greater-jeweller-s-orb:regular","currency:lesser-jeweller-s-orb:regular","currency:perfect-jeweller-s-orb:regular"];
   await p.waitForFunction(({want,term})=>document.querySelector('#search-global')?.value===term&&
    !window.__priorJewellerRow?.isConnected&&JSON.stringify([...document.querySelectorAll('#page-search-roadmap.active [data-item-results] button[data-item-id]')].map(e=>e.dataset.itemId).sort())===JSON.stringify(want),{want,term});
  }
 }
 await ver.selectOption('all');
 assert.match(await text('crafting:ancient-liquid-despair:regular','Ancient Liquid Despair'),/Sapphires\. Amount not listed in the 1\.0\.0 patch notes/);
 assert.match(await p.locator('[data-item-current-crafting101]').innerText(),/Sapphire: 3–5% increased Skill Effect Duration/);
 assert.match(await text('socketable:idol-of-maxarius:regular','Idol of Maxarius'),/0\.30 Flask Charges per Second when socketed into a Sceptre/);
 assert.match(await text('fragment:origin-cradle:regular','Origin Cradle'),/No drop rate was published/);
 // Linen Wraps now has sourced 1.0 defences; verify the exact card without assuming requirements.
 await p.goto(base+'#items');await search.fill('Linen Wraps');
 const linenDetails=p.getByRole('button',{name:'Details for Linen Wraps',exact:true});
 await linenDetails.waitFor();
 assert.equal(await linenDetails.getAttribute('data-item-id'),'base:linen-wraps:regular');
 await linenDetails.press('Enter');
 const linen=p.getByRole('region',{name:'Linen Wraps item details',exact:true});
 const facts=linen.locator('[data-reviewed-properties]');
 await facts.waitFor();
 assert.deepEqual(await facts.locator('dl dt, dl dd').allTextContents(),['Evasion','23','Energy Shield','10']);
 assert.doesNotMatch(await linen.innerText(),/Required level|Strength requirement|Dexterity requirement|Intelligence requirement/);
 await p.goto(base+'#items');await search.fill('Uncatalogued Velvet Meteor Wraps');
 await p.getByText('No match in the item catalogue.',{exact:true}).waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('PASS',width,expected,'exact catalogue names; reliable evidence and variants; percent/damage formatting; old copy policies; sourced glove defences without assumed requirements');
 await p.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
