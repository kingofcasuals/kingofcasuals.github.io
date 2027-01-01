'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const olderSource='https://github.com/repoe-fork/poe2/commit/1905f2adc28e07848cb925605c24e2c8bbf82197';
const generic='These records don’t establish 1.0 stats or availability.';
const cases=[
 {key:'base:bladed-spear:regular',name:'Bladed Spear',old:'base stats',past:/30–56/,now:/33–62/,current:'[data-item-base-observation]',note:generic},
 {key:'charm:golden-charm:regular',name:'Golden Charm',old:'base stats',past:/Maximum charges\s*80/,now:/Maximum charges\s*80/,current:'[data-item-charge-observation]',note:'See the 1.0 charges above.'},
 {key:'base:iron-ring:regular',name:'Iron Ring',old:'built-in modifiers',past:/Adds 1 to 4 Physical Damage to Attacks/,now:/Adds 1 to 4 Physical Damage to Attacks/,current:'[data-reviewed-properties]',note:generic},
 {key:'socketable:perfect-vision-rune:regular',name:'Perfect Vision Rune',old:'socket effects',past:/20% increased Life and Mana Recovery from Flasks/,archived:true,note:generic},
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width<500,reducedMotion:'reduce'});
  p.setDefaultTimeout(16000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const c of cases){
   await p.goto('about:blank');
   const hash='#item='+encodeURIComponent(c.key);
   await p.goto(base+hash,{waitUntil:'domcontentloaded'});
   const row=p.locator('[data-item-id='+JSON.stringify(c.key)+']').locator('..');
   const pane=row.getByRole('region',{name:c.name+' item details',exact:true});
   const hist=pane.locator('[data-item-historical-ranges]');
   const summary=hist.getByText('Older '+c.old+' (0.5.5.10)',{exact:true});
   await summary.waitFor();
   assert.match(await row.locator(':scope > p').first().innerText(),c.archived?/Older version/:/· 1\.0/);
   const link=hist.getByRole('link',{name:'Source for the older stats ↗',exact:true});
   assert.equal(await link.count(),0,'closed historical sources should not be accessible yet');
   if(c.current)assert.match(await pane.locator(c.current).innerText(),c.now,c.name+' current stats remain separate');
   if(c.key==='base:iron-ring:regular'){
    const current=pane.locator(c.current), exact=current.getByRole('link',{name:'Vaal item data ↗',exact:true});
    assert.equal(await exact.getAttribute('href'),'https://vaal.tools/items/ring_iron_ring/');
   }
   await summary.press('Enter');
   assert.ok(await summary.evaluate(el=>el===document.activeElement));
   assert.match(await hist.innerText(),c.past);
   assert.equal(await hist.getByText(c.note,{exact:true}).count(),1);
   assert.deepEqual((await hist.innerText()).match(/0\.5\.5\.10/g),['0.5.5.10'],c.name+' only the summary names the pinned version');
   assert.doesNotMatch(await hist.innerText(),/These (numbers are from|older base stats are from)/);
   assert.equal(await link.getAttribute('href'),olderSource);
   await p.keyboard.press('Tab');
   await p.waitForFunction(()=>document.activeElement?.textContent==='Source for the older stats ↗');
   await summary.press('Space');
   assert.equal(await hist.getAttribute('open'),null);
   assert.ok(await summary.evaluate(el=>el===document.activeElement));
   if(c.archived)assert.equal(await pane.locator('[data-item-base-observation],[data-item-charge-observation],[data-item-current-socket-effects]').count(),0);
   if(c.key==='charm:golden-charm:regular')assert.equal(await pane.locator('[data-item-charge-observation] > p').count(),0,'no caution added to verified charges');
   assert.equal(new URL(p.url()).hash,hash,'disclosure keyboard interaction preserves direct link');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  // The exact reviewed summaries are visible before opening Details.
  // Do not fetch their shards to paint the summaries, or copy to parent/older items.
  await p.goto('about:blank');
  const requested=[]; p.on('request',r=>requested.push(r.url()));
  await p.goto(base+'#items',{waitUntil:'domcontentloaded'});
  const q=p.getByRole('combobox',{name:'Search item catalogue'}),version=p.getByRole('combobox',{name:'Version'});
  const card=id=>p.locator('[data-item-id='+JSON.stringify(id)+']').locator('..');
  const detail=id=>p.locator('[data-item-id='+JSON.stringify(id)+']');
  const effect=id=>card(id).locator(':scope > [data-item-effect-hint]');
  const status=p.locator('[data-item-status]');
  const gold='unique:goldrim:regular',rm='unique:goldrim:runemastered',iron='base:iron-ring:regular';
  const expected={ [gold]:'+25–35% to all Elemental Resistances',[iron]:'Adds 1–4 Physical Damage to Attacks · Level 1',
   "unique:lifesprig:regular": "+1–3 to Level of all Spell Skills",
   "unique:wanderlust:regular": "20% increased Movement Speed · Speed unaffected by Slows",
   "unique:quill-rain:regular": "100% increased Attack Speed · 40% less Attack Damage",
   "unique:blackheart:regular": "25% chance to Intimidate Enemies for 4 seconds on Hit",
   "base:bloodstone-amulet:regular": "+30–40 to maximum Life",
   'base:prismatic-ring:regular': '+7–10% to all Elemental Resistances',
   'base:ruby-ring:regular': '+20–30% Fire Resistance',
   'base:sapphire-ring:regular': '+20–30% Cold Resistance',
   'base:topaz-ring:regular': '+20–30% Lightning Resistance',
   'base:amethyst-ring:regular': '+7–13% Chaos Resistance',
   "base:enriched-bloodstone-amulet:regular": "5–7% increased maximum Life.",
   "base:enriched-crimson-amulet:regular": "Regenerates 1.5–3% of maximum Life per second.",
   "unique:gloomform:regular": "Shadow Illusion triggers without a cooldown when you’re hit while sprinting.",
   "unique:zerphi-s-serape:regular": "On the current version, lose 1% of maximum Life per second while you have a Soul.",
   "unique:gatecrasher:regular": "Physical hit damage also counts toward your chance to Shock.",
   "unique:goldshaper:regular": "Heavy Stun a target, then hit within 10 seconds to apply Molten Gold.",
   "unique:winter-s-bite:regular": "It can guarantee Freeze only once per enemy.",
   "unique:caged-mammoth:regular": "Regular: Slam Aftershocks have a 10–20% chance to create Jagged Ground.",
   "unique:zalatl-s-ire:regular": "Skills treat Electrocuted targets as Frozen and can consume Electrocution as Freeze.",
   "unique:the-last-lament:regular": "Requiem fix: Life sacrifice starts on the last bolt, not the one before it.",
   "unique:blueflame-bracers:regular": "With Frostflame active, Igniting an enemy triggers Volatile Ice.",
   "unique:keelhaul:regular": "Using a Flask triggers Geyser on a nearby enemy.",
   "unique:adonia-s-ego:regular": "Maximum Power Charge modifier roll: −1 to +1.",
   "unique:candlemaker:regular": "Candlemaker’s granted Incinerate builds one stage every 0.25 seconds while channelling.",
   "unique:the-whispering-ice:regular": "Heart of Ice chills enemies in your Presence and makes them easier to Freeze.",
  };
  const checkClosed=async(id)=>{
   await detail(id).waitFor();
   assert.equal(await detail(id).getAttribute('aria-expanded'),'false');
   await effect(id).scrollIntoViewIfNeeded();
   assert.equal(await effect(id).innerText(),expected[id]);
   assert.ok(await effect(id).isVisible());
   assert.equal(await effect(id).count(),1);
   assert.ok(await effect(id).evaluate(n=>{const r=n.getBoundingClientRect(),a=n.closest('article').getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=a.left-1&&r.right<=a.right+1&&document.documentElement.scrollWidth<=innerWidth+1;}));
  };
  await q.fill('Goldrim');
  await checkClosed(gold);
  await detail(rm).waitFor();
  assert.equal(await status.innerText(),'Showing 1–2 of 2 matching items.');
  assert.equal(await effect(rm).count(),0);
  assert.equal(await card(gold).locator('[data-item-equip-hint]').count(),1);
  assert.equal(await card(gold).locator('[data-item-card-art]').count(),1);
  assert.equal(await card(rm).locator('[data-standard-item-image-reference]').count(),1);
  assert.equal(requested.filter(u=>u.includes('/unique--goldrim--regular.')||u.includes('/unique--goldrim--runemastered.')).length,0);
  await detail(gold).press('Enter');
  const goldPane=card(gold).getByRole('region',{name:'Goldrim item details',exact:true});
  await goldPane.locator('[data-current-unique-reference]').waitFor();
  assert.match(await goldPane.locator('[data-current-unique-reference]').innerText(),/\+\(25–35\)% to all Elemental Resistances/);
  await p.goBack();
  await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,gold);
  await checkClosed(gold);
  assert.equal(await q.inputValue(),'Goldrim');
  await version.selectOption('all');await checkClosed(gold);assert.equal(await effect(rm).count(),0);
  await version.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  await version.selectOption('current');await q.fill('Iron Ring');
  await checkClosed(iron);
  assert.equal(await status.innerText(),'Showing 1–1 of 1 matching item.');
  assert.equal(await card(iron).locator('[data-item-card-art]').count(),1);
  assert.equal(requested.filter(u=>u.includes('/base--iron-ring--regular.')).length,0);
  await detail(iron).press('Enter');
  const ironPane=card(iron).getByRole('region',{name:'Iron Ring item details',exact:true});
  await ironPane.locator('[data-reviewed-properties]').waitFor();
  assert.match(await ironPane.locator('[data-reviewed-properties]').innerText(),/Adds 1 to 4 Physical Damage to Attacks/);
  assert.equal(await ironPane.locator('[data-reviewed-properties]').getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/ring_iron_ring/');
  await p.goBack();await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,iron);await checkClosed(iron);
  assert.equal(await q.inputValue(),'Iron Ring');
  await version.selectOption('all');await checkClosed(iron);
  await version.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  await version.selectOption('current');
  for(const [query,id] of [['Felt Cap','base:felt-cap:regular'],['Prized Pain','unique:prized-pain:regular'],['Two-Stone Ring','base:two-stone-ring-cold-and-lightning-resistance:regular']]){
   await q.fill(query);await detail(id).waitFor();assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  }
  const extra=[
   ['Lifesprig','unique:lifesprig:regular','[data-current-weapon-tooltip="1.0.0b"]',/1–3\) to Level of all Spell Skills/,[]],
   ['Wanderlust','unique:wanderlust:regular','[data-current-unique-reference]',/20% increased Movement Speed[\s\S]*Your speed is unaffected by Slows/,['unique:wanderlust:runemastered']],
   ['Quill Rain','unique:quill-rain:regular','[data-current-unique-reference]',/100% increased Attack Speed[\s\S]*40% less Attack Damage/,['unique:quill-rain:runeforged','socketable:legacy-of-quill-rain:regular']],
   ['Blackheart','unique:blackheart:regular','[data-named-ring-native]',/25% chance to Intimidate Enemies for 4 seconds on Hit/,[]],
   ['Bloodstone Amulet','base:bloodstone-amulet:regular','[data-item-current-implicits]',/\+30–40 Maximum Life/,['base:enriched-bloodstone-amulet:regular']]
  ];
  for(const [name,id,marker,pattern,siblings] of extra){
   await version.selectOption('current');await q.fill(name);
   await checkClosed(id);
   const art=card(id).locator('[data-item-card-art]');
   assert.equal(await art.count(),1);assert.ok(await art.isVisible());
   assert.ok(await art.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0;}));
   assert.equal(await status.innerText(),'Showing 1–'+(siblings.length+1)+' of '+(siblings.length+1)+' matching '+(siblings.length?'items.':'item.'));
   assert.equal(await p.locator('[data-item-effect-hint]').count(),1+siblings.filter(sibling=>Object.hasOwn(expected,sibling)).length,name+' only independently reviewed exact items have a closed effect');
   for(const sibling of siblings){await detail(sibling).waitFor();if(Object.hasOwn(expected,sibling))await checkClosed(sibling);else assert.equal(await effect(sibling).count(),0);}
   const detailPrefix='/'+id.replaceAll(':','--')+'.';
   assert.equal(requested.filter(u=>u.includes(detailPrefix)).length,0,name+' no eager detail fetch');
   await detail(id).press('Enter');
   const pane=card(id).getByRole('region',{name:name+' item details',exact:true});
   const source=pane.locator(marker);
   await source.waitFor();await source.scrollIntoViewIfNeeded();
   await p.waitForFunction(({id,marker,source,flags})=>{
    const card=document.querySelector('[data-item-id="'+id+'"]')?.parentElement,section=card?.querySelector(marker);
    return section?.getBoundingClientRect().height>0&&new RegExp(source,flags).test(section.innerText);
   },{id,marker,source:pattern.source,flags:pattern.flags});
   assert.match(await source.innerText(),pattern);
   await p.goBack();await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,id);
   await checkClosed(id);assert.equal(await q.inputValue(),name);
   assert.ok(await detail(id).evaluate(el=>el===document.activeElement));
   await version.selectOption('all');await checkClosed(id);
   for(const sibling of siblings){if(Object.hasOwn(expected,sibling))await checkClosed(sibling);else assert.equal(await effect(sibling).count(),0);}
   await version.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
   assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  }
  await version.selectOption('current');
  // These exact current defining cues remain lazy. Each has its own detail and native Back origin.
  const currentCues=[
   ["Enriched Bloodstone Amulet", "base:enriched-bloodstone-amulet:regular", "[data-item-current-native101]",/5–7% increased maximum Life/],
   ["Enriched Crimson Amulet", "base:enriched-crimson-amulet:regular", "[data-item-current-native101]",/Regenerates 1[.]5–3% of maximum Life every second/],
   ["Gloomform", "unique:gloomform:regular", "[data-item-patch101]",/no cooldown/],
   ["Zerphi's Serape", "unique:zerphi-s-serape:regular", "[data-zerphi101]",/Lose 1% of maximum Life per second while you have a Soul/],
   ["Gatecrasher", "unique:gatecrasher:regular", "[data-item-current-named101]",/Physical Damage from Hits also contributes to Shock Chance/],
   ["Goldshaper", "unique:goldshaper:regular", "[data-item-current-named101]",/Inflicts Molten Gold on Hit if you Heavy Stunned a target in the past 10 seconds/],
   ["Winter's Bite", "unique:winter-s-bite:regular", "[data-item-patch101]",/guaranteed Freeze once per enemy/],
   ["Caged Mammoth", "unique:caged-mammoth:regular", "[data-item-current-named101] [data-item-named101-regular]",/Slam Aftershocks have a 10–20% chance to create Jagged Ground/],
   ["Zalatl's Ire", "unique:zalatl-s-ire:regular", "[data-item-current-named101] [data-item-named101-regular]",/Skills treat Electrocuted targets as though Frozen[\s\S]*Can consume Electrocution from targets as though it was Freeze/],
   ["The Last Lament", "unique:the-last-lament:regular", "[data-item-patch101]",/Requiem now ends even if the ammo swap fails[\s\S]*Life sacrifice starts on the last bolt, not the one before it/],
   ["Blueflame Bracers", "unique:blueflame-bracers:regular", "[data-item-patch101] [data-named-granted-effect101=\"frostflame\"]",/With Frostflame active, Igniting an enemy triggers Volatile Ice/],
   ["Keelhaul", "unique:keelhaul:regular", "[data-item-patch101] [data-named-granted-effect101=\"geyser\"]",/Geyser triggered by flask use pulses/],
   ["Adonia's Ego", "unique:adonia-s-ego:regular", "[data-item-adonia-power-charge-roll]",/Maximum Power Charges: −1 to \+1[.]/],
   ["Candlemaker", "unique:candlemaker:regular", "[data-item-granted-skill-101=\"candlemaker-incinerate\"]",/Candlemaker’s granted Incinerate now builds one stage every 0[.]25 seconds while channelling/],
   ["The Whispering Ice", "unique:the-whispering-ice:regular", "[data-item-patch101] [data-named-heart-of-ice101]",/Heart of Ice chills enemies in your Presence and makes them easier to Freeze/],
  ];
  for(const [name,id,marker,pattern] of currentCues){
   try{
   await version.selectOption('current');await q.fill(name);
   await checkClosed(id);
   const shown=await p.locator('[data-item-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.itemId));
   assert.ok(shown.includes(id));
   const variantPeer={
    'unique:gloomform:regular':'unique:gloomform:runemastered',
    'unique:zerphi-s-serape:regular':'unique:zerphi-s-serape:runemastered',
    'unique:gatecrasher:regular':'unique:gatecrasher:runeforged',
    'unique:winter-s-bite:regular':'unique:winter-s-bite:runeforged',
    'unique:caged-mammoth:regular':'unique:caged-mammoth:runemastered',
    'unique:blueflame-bracers:regular':'unique:blueflame-bracers:runemastered',
    'unique:candlemaker:regular':'unique:candlemaker:runemastered'
   }[id];
   if(variantPeer){assert.ok(shown.includes(variantPeer),variantPeer);assert.equal(await effect(variantPeer).count(),0);}
   for(const peer of shown.filter(key=>key!==id)){
    if(Object.hasOwn(expected,peer))await checkClosed(peer);
    else assert.equal(await effect(peer).count(),0,peer+' no inherited current effect');
   }
   assert.equal(await p.locator('[data-item-effect-hint]').count(),shown.filter(key=>Object.hasOwn(expected,key)).length);
   const prefix='/'+id.replaceAll(':','--')+'.';
   assert.equal(requested.filter(u=>u.includes(prefix)).length,0,id+' no eager detail fetch');
   await detail(id).press('Enter');
   const source=card(id).getByRole('region',{name:name+' item details',exact:true}).locator(marker);
   await source.waitFor();
   const patchDetails=id==='unique:the-last-lament:regular'?source.locator(':scope > details'):null;
   const patchSummary=patchDetails?.locator(':scope > summary');
   if(patchDetails){
    assert.equal(await patchDetails.count(),1);
    assert.equal(await patchSummary.count(),1);
    assert.equal(await patchSummary.innerText(),'Patch details');
    assert.equal(await patchDetails.getAttribute('open'),null);
    await patchSummary.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
    await patchSummary.press('Enter');
    await p.waitForFunction(id=>{
     const summary=document.getElementById('item-panel-'+id)?.querySelector('[data-item-patch101] > details > summary');
     if(!summary?.isConnected||summary.parentElement.open!==true||document.activeElement!==summary)return false;
     const r=summary.getBoundingClientRect(),vv=window.visualViewport;
     const top=Math.max(vv?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
     return r.width>0&&r.height>0&&r.top>=top&&r.bottom<=(vv?.offsetTop||0)+(vv?.height||innerHeight)&&r.left>=(vv?.offsetLeft||0)&&r.right<=(vv?.offsetLeft||0)+(vv?.width||innerWidth)&&summary.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },id);
    assert.equal(await source.getByText('The crossbow’s Requiem skill, not the Unique sword.',{exact:true}).count(),1);
    const note=patchDetails.getByRole('link',{name:"GGG’s note for The Last Lament's Requiem skill had infinite duration",exact:true});
    assert.equal(await note.count(),1);
    assert.equal(await note.getAttribute('href'),'https://pathofexile2.com/community/post/24252#:~:text='+encodeURIComponent("The Last Lament's Requiem skill had infinite duration"));
    assert.equal(await note.getAttribute('target'),'_blank');assert.equal(await note.getAttribute('rel'),'noopener noreferrer');
   }
   await source.scrollIntoViewIfNeeded();
   await p.waitForFunction(({id,marker,source,flags})=>{
    const section=document.getElementById('item-panel-'+id)?.querySelector(marker);
    return section?.getBoundingClientRect().height>0&&new RegExp(source,flags).test(section.innerText);
   },{id,marker,source:pattern.source,flags:pattern.flags});
   assert.match(await source.innerText(),pattern,id);
   if(id==='unique:candlemaker:regular'||id==='unique:the-whispering-ice:regular'){
    const expectedSources=id==='unique:candlemaker:regular'?['https://vaal.tools/skills/candlemaker_s_incinerate/','https://pathofexile2.com/community/post/24252']:['https://vaal.tools/skills/heart_of_ice/','https://poe2db.tw/us/Heart_of_Ice'];
    assert.deepEqual(await source.locator('a').evaluateAll(es=>es.map(e=>[e.getAttribute('href'),e.target,e.rel])),expectedSources.map(href=>[href,'_blank','noopener noreferrer']));
   }
   if(patchDetails){
    await patchSummary.press('Enter');
    assert.equal(await patchDetails.getAttribute('open'),null);
    assert.ok(await patchSummary.evaluate(el=>el===document.activeElement));
   }
   await p.goBack();await p.waitForFunction(key=>document.activeElement?.dataset.itemId===key,id);
   await checkClosed(id);assert.equal(await q.inputValue(),name);assert.equal(await version.inputValue(),'current');
   }catch(error){console.error('CURRENT_CUE_CASE '+JSON.stringify({id,width}));throw error;}
  }
  // Exact ordinary bases and the unrelated Requiem sword never inherit these cues.
  for(const [query,id] of [['Titan Mitts','base:titan-mitts:regular'],['Condemned Talisman','base:condemned-talisman:regular'],['Desolate Crossbow','base:desolate-crossbow:regular'],['Requiem','unique:requiem:regular']]){
   await q.fill(query);await detail(id).waitFor();assert.equal(await effect(id).count(),0,id);
  }
  // Exact ordinary parent bases never inherit the two current granted-effect cues.
  for(const [query,id] of [['Goldcast Cuffs','base:goldcast-cuffs:regular'],['Linen Belt','base:linen-belt:regular']]){
   await q.fill(query);await detail(id).waitFor();assert.equal(await effect(id).count(),0,id);
  }
  // Exact ordinary base and distinct Legacy socketable never inherit the current Adonia roll.
  for(const [query,id] of [['Siphoning Wand','base:siphoning-wand:regular'],["Legacy of Adonia's Ego",'socketable:legacy-of-adonia-s-ego:regular']]){
   await q.fill(query);await detail(id).waitFor();assert.equal(await effect(id).count(),0,id);
  }
  // Regular current grants must never be copied to an ordinary glove/staff, a Legacy fragment or the other named Heart of Ice item.
  for(const [query,id] of [['Sombre Gloves','base:sombre-gloves:regular'],['Legacy of Candlemaker','socketable:legacy-of-candlemaker:regular'],['Gelid Staff','base:gelid-staff:regular'],['The Pandemonius','unique:the-pandemonius:regular']]){
   await q.fill(query);await detail(id).waitFor();assert.equal(await effect(id).count(),0,id);
  }
  // Every selected phrase finds only its exact reviewed summary rows; ordinary name/slot/related
  // matching still has priority. No eagerly fetched detail shard for the five rings.
  const selectedEffects={"elemental resistances":["unique:goldrim:regular","base:prismatic-ring:regular"],"fire resistance":["base:ruby-ring:regular"],"cold resistance":["base:sapphire-ring:regular"],"lightning resistance":["base:topaz-ring:regular"],"chaos resistance":["base:amethyst-ring:regular"],"maximum life":["base:bloodstone-amulet:regular"],"movement speed":["unique:wanderlust:regular"],"attack speed":["unique:quill-rain:regular"],"spell skills":["unique:lifesprig:regular"],"intimidate":["unique:blackheart:regular"],"physical damage to attacks":["base:iron-ring:regular"]};
  const relatedEffects={"fire resistance":["base:two-stone-ring-fire-and-cold-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"],"cold resistance":["base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-cold-resistance:regular","base:veridical-chain-maximum-cold-resistance:runemastered"],"lightning resistance":["base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]};
  for(const [query,ids] of Object.entries(selectedEffects)){
   await q.fill(query);
   for(const id of ids)await checkClosed(id);
   const related=relatedEffects[query]||[];
   for(const id of related){await detail(id).waitFor();assert.equal(await effect(id).count(),0,query+' preserved related identity without inherited hint');}
   assert.deepEqual((await p.locator('[data-item-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.itemId))).sort(),[...ids,...related].sort(),query);
   assert.equal(await p.locator('[data-item-effect-hint]').count(),ids.length);
  }
  for(const id of ["base:prismatic-ring:regular", "base:ruby-ring:regular", "base:sapphire-ring:regular", "base:topaz-ring:regular", "base:amethyst-ring:regular"]){
   assert.equal(requested.filter(u=>u.includes('/'+id.replaceAll(':','--')+'.')).length,0,id+' no eager detail fetch');
  }
  await q.fill('elemental resistances');await checkClosed('base:prismatic-ring:regular');
  await detail('base:prismatic-ring:regular').press('Enter');
  const prismatic=card('base:prismatic-ring:regular').getByRole('region',{name:'Prismatic Ring item details',exact:true});
  await prismatic.locator('[data-item-current-implicits]').waitFor();
  assert.match(await prismatic.locator('[data-item-current-implicits]').innerText(),/\+7–10% to all Elemental Resistances/);
  await p.goBack();
  await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='base:prismatic-ring:regular');
  assert.equal(await q.inputValue(),'elemental resistances');
  await checkClosed('base:prismatic-ring:regular');await checkClosed(gold);
  assert.equal(await version.inputValue(),'current');
  await version.selectOption('historic');
  await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  await version.selectOption('all');await checkClosed(gold);await checkClosed('base:prismatic-ring:regular');
  assert.equal(await p.locator('[data-item-effect-hint]').count(),2);
  await version.selectOption('current');await q.fill('elemental resistance invented');
  await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  // The original old-copy question uses one existing catalogue filter, not a new route.
  const copyHelp=p.locator('.item-catalogue-help'),copyStart=copyHelp.getByRole('button',{name:'Will my old Unique change?',exact:true});
  assert.equal(await copyHelp.getAttribute('open'),null);
  await copyHelp.locator('summary').press('Enter');await copyStart.waitFor();
  assert.equal(await copyStart.isEnabled(),true);
  const copyLength=await p.evaluate(()=>history.length);
  await copyStart.scrollIntoViewIfNeeded();
  // Observe only this initial native activation. No tracing action can focus, scroll, or
  // cancel input; the original action and exact focusedHit oracle remain authoritative.
  const startCopyFocusTrace=()=>{
   const name=node=>{
    if(node===document.body)return 'body';
    if(node===document.documentElement)return 'html';
    if(!(node instanceof Element))return 'other';
    if(node.closest('[data-existing-copy-query]'))return 'copy-start';
    if(node.closest('.item-catalogue-help > summary'))return 'copy-summary';
    if(node.closest('button[data-item-id="unique:bloodbarrier:regular"]'))return 'bloodbarrier';
    if(node.closest('[data-item-id]'))return 'other-item';
    if(node.closest('.mobile-bar,.top-chrome'))return 'sticky';
    if(node.closest('#search-global'))return 'search';
    if(node.closest('[data-item-list]'))return 'item-list';
    return 'other';
   };
   const number=n=>Number.isFinite(n)?n:null;
   const rect=n=>{
    if(!n)return null;
    const r=n.getBoundingClientRect();
    return [r.x,r.y,r.width,r.height,r.top,r.bottom].map(number);
   };
   const snapshot=()=>{
    const target=document.querySelector('button[data-item-id="unique:bloodbarrier:regular"]');
    const r=target?.getBoundingClientRect();
    const bars=[...document.querySelectorAll('.mobile-bar,.top-chrome')]
     .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
    const edge=Math.max(0,...bars.map(n=>n.getBoundingClientRect().bottom));
    const hit=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    const ids=[...document.querySelectorAll('[data-item-id]')].map(n=>n.dataset.itemId);
    const vv=window.visualViewport;
    return {t:number(performance.now()),y:number(scrollY),viewport:[innerWidth,innerHeight].map(number),
     visual:vv?[vv.offsetTop,vv.height,vv.scale].map(number):null,edge:number(edge),bars:bars.map(rect),
     target:rect(target),opener:rect(document.querySelector('[data-existing-copy-query]')),active:name(document.activeElement),focused:!!target&&document.activeElement===target,
     hit:name(hit),centerHit:!!target&&target.contains(hit),expanded:target?.getAttribute('aria-expanded')==='true',
     route:location.hash==='#items',query:document.getElementById('search-global')?.value==='existing unique copies',
     current:document.querySelector('[data-item-results] > label > select')?.value==='current',
     group:ids.length===3&&ids[0]==='unique:bloodbarrier:regular'&&ids[1]==='unique:igniferis:regular'&&ids[2]==='unique:thunderstep:regular',
     helpOpen:!!document.querySelector('.item-catalogue-help[open]')};
   };
   const initial=snapshot(),events=[],frames=[];
   let dropped=0,raf=0,started=false,stopped=false;
   const types=['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel','keydown','click','focusin','focusout','scroll'];
   const capture=e=>{
    if(stopped)return;
    if(events.length<48)events.push({type:e.type,t:number(performance.now()),trusted:e.isTrusted,
     target:name(e.target),active:name(document.activeElement),y:number(scrollY),prevented:e.defaultPrevented,
     button:number(e.button),detail:number(e.detail),x:number(e.changedTouches?.[0]?.clientX??e.clientX),cy:number(e.changedTouches?.[0]?.clientY??e.clientY),
     pointer:['mouse','touch','pen'].includes(e.pointerType)?e.pointerType:null,key:e.type==='keydown'?(e.key==='Enter'?'Enter':'other'):null});
    else dropped++;
    if(e.type==='click'&&name(e.target)==='copy-start'&&!started){
     started=true;
     const sample=()=>{
      if(stopped)return;
      frames.push(snapshot());
      if(frames.length<6)raf=requestAnimationFrame(sample);
     };
     raf=requestAnimationFrame(sample);
    }
   };
   for(const type of types)window.addEventListener(type,capture,{capture:true,passive:true});
   window.__kocCopyFocusTrace=()=>{
    stopped=true;
    for(const type of types)window.removeEventListener(type,capture,true);
    if(raf)cancelAnimationFrame(raf);
    delete window.__kocCopyFocusTrace;
    return {initial,events,dropped,frames,final:snapshot()};
   };
  };
  let copyTrace=false;
  try{await p.evaluate(startCopyFocusTrace);copyTrace=true;}catch{}
  const finishCopyTrace=async failed=>{
   if(!copyTrace)return;
   let record=null;
   let timer;
   try{
    const read=p.evaluate(()=>window.__kocCopyFocusTrace?.()??null);
    record=failed?await Promise.race([read,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})]):await read;
   }catch{}finally{if(timer!==undefined)clearTimeout(timer);}
   copyTrace=false;
   if(failed)console.error('INITIAL_EXISTING_COPY_FOCUS',JSON.stringify({engine,width,record}));
  };
  try{
  if(width===390)await copyStart.tap();else await copyStart.press('Enter');
  }catch(error){await finishCopyTrace(true);throw error;}
  const groupQuery='existing unique copies';
  const group=[
   ['unique:bloodbarrier:regular','Bloodbarrier','1.0: Existing copies get the new Corrupted Blood on Block. Only new copies deal extra damage when you inflict Parried.',
    'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Bloodbarrier',
    ['This change also applies to older copies.','Only new copies gain the separate modifier']],
   ['unique:igniferis:regular','Igniferis','1.0.0c: Recovery correction applies to existing copies.',
    'https://pathofexile2.com/community/post/12865',['This affects existing copies.']],
   ['unique:thunderstep:regular','Thunderstep','1.0: Older copies do not gain Thunderous Impact; you need a new copy for that skill.',
    'https://pathofexile2.com/community/post/683/comment/1831#unique-items:~:text=Reworked%20Unique%20Item%3A%20Thunderstep',
    ['Existing copies are unaffected by this rework.','Thunderous Impact requires a new copy.']]
  ];
  const groupIds=group.map(row=>row[0]);
  const assertGroup=async expectedVersion=>{
   await status.getByText('Showing 1–3 of 3 matching items.',{exact:true}).waitFor();
   assert.deepEqual(await p.locator('[data-item-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.itemId)),groupIds);
   assert.equal(await q.inputValue(),groupQuery);
   assert.equal(await version.inputValue(),expectedVersion);
   assert.equal(new URL(p.url()).hash,'#items');
   assert.equal(await p.evaluate(()=>history.length),copyLength);
  };
  const focusedHit=id=>p.waitForFunction(id=>{
   const el=document.querySelector('button[data-item-id="'+id+'"]');
   if(el!==document.activeElement||!el)return false;
   const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return r.top>=edge-1&&r.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  },id);
  try{
  await assertGroup('current');await focusedHit(groupIds[0]);
  }catch(error){await finishCopyTrace(true);throw error;}
  await finishCopyTrace(false);
  for(const [id,name,copy,href,claims] of group){
   const cue=card(id).locator(':scope > [data-item-existing-copy-cue]');
   await cue.scrollIntoViewIfNeeded();
   assert.equal(await cue.count(),1);assert.equal(await cue.getAttribute('data-item-existing-copy-cue'),id);
   assert.equal(await cue.innerText(),copy);assert.ok(await cue.isVisible());
   assert.equal(await detail(id).getAttribute('aria-expanded'),'false');
   assert.equal(requested.filter(u=>u.includes('/'+id.replaceAll(':','--')+'.')).length,0,id+' no eager detail fetch');
   await detail(id).press('Enter');
   const pane=card(id).getByRole('region',{name:name+' item details',exact:true});
   const link=pane.locator('a[href='+JSON.stringify(href)+']').first();
   await link.waitFor();await link.scrollIntoViewIfNeeded();
   await p.waitForFunction(({id,claims})=>{
    const box=document.querySelector('button[data-item-id="'+id+'"]')?.parentElement?.querySelector('[role=region]');
    return !!box&&claims.every(claim=>box.innerText.includes(claim));
   },{id,claims});
   assert.equal(await link.getAttribute('href'),href);
   for(const claim of claims)assert.ok((await pane.innerText()).includes(claim));
   assert.equal(decodeURIComponent(new URL(p.url()).hash.slice(6)),id);
   await p.goBack();await focusedHit(id);
   assert.equal(await q.inputValue(),groupQuery);assert.equal(await version.inputValue(),'current');
   assert.equal(new URL(p.url()).hash,'#items');
   assert.equal(await detail(id).getAttribute('aria-expanded'),'false');
   assert.deepEqual(await p.locator('[data-item-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.itemId)),groupIds);
   // A Back restores the same group; native forward entries outlive a Back.
   if(id===groupIds[0]){
    await p.goForward();await pane.waitFor();await link.waitFor();
    assert.equal(decodeURIComponent(new URL(p.url()).hash.slice(6)),id);
    await p.goBack();await focusedHit(id);
   }
  }
  const groupHistoryLength=await p.evaluate(()=>history.length);
  await version.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-existing-copy-cue]').count(),0);
  await version.selectOption('all');await status.getByText('Showing 1–3 of 3 matching items.',{exact:true}).waitFor();
  assert.deepEqual(await p.locator('[data-item-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.itemId)),groupIds);
  assert.equal(await p.locator('[data-item-existing-copy-cue]').count(),3);
  await version.selectOption('current');
  for(const [name,id] of [['Runemastered Bloodbarrier','unique:bloodbarrier:runemastered'],
    ['Runemastered Thunderstep','unique:thunderstep:runemastered'],['Goldrim','unique:goldrim:regular']]){
   await q.fill(name);await detail(id).waitFor();
   assert.equal(await p.locator('[data-item-existing-copy-cue]').count(),0);
  }
  await q.fill(groupQuery+' invented');
  await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-existing-copy-cue]').count(),0);
  assert.equal(await p.evaluate(()=>history.length),groupHistoryLength);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('PASS',engine,width,'current/history scope, distinct old evidence, exact citation, keyboard and direct links; twelve exact closed-card effects, selected effect search and no eager detail request');
  await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
