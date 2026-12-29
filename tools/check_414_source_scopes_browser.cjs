'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[["unique:dionadair:regular",{"name":"Dionadair","slot":"Shield","base":"Splintered Tower Shield","forged":"Runemastered Splintered Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Splintered_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_splintered_tower_shield/","source":"https://vaal.tools/uniques/dionadair/","shared":"This separate forged base grants Raise Shield.","currentId":119,"grants":["Raise Shield"],"outcomes":[[5583]]}],["unique:wulfsbane:regular",{"name":"Wulfsbane","slot":"Shield","base":"Painted Tower Shield","forged":"Runemastered Painted Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Painted_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_painted_tower_shield/","source":"https://vaal.tools/uniques/wulfsbane/","shared":"This separate forged base grants Raise Shield.","currentId":120,"grants":["Raise Shield"],"outcomes":[[5584]]}],["unique:doomgate:regular",{"name":"Doomgate","slot":"Shield","base":"Braced Tower Shield","forged":"Runemastered Braced Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Braced_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_braced_tower_shield/","source":"https://vaal.tools/uniques/doomgate/","shared":"This separate forged base grants Raise Shield.","currentId":121,"grants":["Raise Shield"],"outcomes":[[5585]]}],["unique:window-to-paradise:regular",{"name":"Window to Paradise","slot":"Shield","base":"Barricade Tower Shield","forged":"Runemastered Barricade Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Barricade_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_barricade_tower_shield/","source":"https://vaal.tools/uniques/window_to_paradise/","shared":"This separate forged base grants Raise Shield.","currentId":316,"grants":["Raise Shield"],"outcomes":[[5586]]}],["unique:lycosidae:regular",{"name":"Lycosidae","slot":"Shield","base":"Rampart Tower Shield","forged":"Runemastered Rampart Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Rampart_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_rampart_tower_shield/","source":"https://vaal.tools/uniques/lycosidae/","shared":"This separate forged base grants Raise Shield.","currentId":123,"grants":["Raise Shield"],"outcomes":[[5588]]}],["unique:redblade-banner:regular",{"name":"Redblade Banner","slot":"Shield","base":"Heraldric Tower Shield","forged":"Runemastered Heraldric Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Heraldric_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_heraldric_tower_shield/","source":"https://vaal.tools/uniques/redblade_banner/","shared":"This separate forged base grants Raise Shield.","currentId":317,"grants":["Raise Shield"],"outcomes":[[5589]]}],["unique:chernobog-s-pillar:regular",{"name":"Chernobog's Pillar","slot":"Shield","base":"Blacksteel Tower Shield","forged":"Runemastered Blacksteel Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Blacksteel_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_blacksteel_tower_shield/","source":"https://vaal.tools/uniques/chernobog_s_pillar/","shared":"This separate forged base grants Raise Shield.","currentId":318,"grants":["Raise Shield"],"outcomes":[[5595]]}],["unique:the-surrender:regular",{"name":"The Surrender","slot":"Shield","base":"Vaal Tower Shield","forged":"Runemastered Vaal Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Vaal_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_vaal_tower_shield/","source":"https://vaal.tools/uniques/the_surrender/","shared":"This separate forged base grants Raise Shield.","currentId":124,"grants":["Raise Shield"],"outcomes":[[5596]]}],["unique:nightfall:regular",{"name":"Nightfall","slot":"Shield","base":"Glacial Fortress Tower Shield","forged":"Runemastered Glacial Fortress","recipe":"https://poe2db.tw/us/Runemastered_Glacial_Fortress","href":"https://vaal.tools/items/tower_shield_runemastered_glacial_fortress/","source":"https://vaal.tools/uniques/nightfall/","shared":"This separate forged base grants Raise Shield.","currentId":419,"grants":["Raise Shield","Soaring Midnight"],"outcomes":[[5597]]}],["unique:alkem-eira:regular",{"name":"Alkem Eira","slot":"Shield","base":"Blazon Crest Shield","forged":"Runemastered Blazon Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Blazon_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_blazon_crest_shield/","source":"https://vaal.tools/uniques/alkem_eira/","shared":"This separate forged base grants Raise Shield.","currentId":128,"grants":["Raise Shield"],"outcomes":[[5600]]}],["unique:oaksworn:regular",{"name":"Oaksworn","slot":"Shield","base":"Sigil Crest Shield","forged":"Runemastered Sigil Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Sigil_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_sigil_crest_shield/","source":"https://vaal.tools/uniques/oaksworn/","shared":"This separate forged base grants Raise Shield.","currentId":129,"grants":["Raise Shield"],"outcomes":[[5601]]}],["unique:saffell-s-frame:regular",{"name":"Saffell's Frame","slot":"Shield","base":"Emblem Crest Shield","forged":"Runemastered Emblem Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Emblem_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_emblem_crest_shield/","source":"https://vaal.tools/uniques/saffell_s_frame/","shared":"This separate forged base grants Raise Shield.","currentId":130,"grants":["Raise Shield"],"outcomes":[[5602]]}],["unique:crest-of-ardura:regular",{"name":"Crest of Ardura","slot":"Shield","base":"Jingling Crest Shield","forged":"Runemastered Jingling Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Jingling_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_jingling_crest_shield/","source":"https://vaal.tools/uniques/crest_of_ardura/","shared":"This separate forged base grants Raise Shield.","currentId":131,"grants":["Raise Shield"],"outcomes":[[5603]]}],["unique:rise-of-the-phoenix:regular",{"name":"Rise of the Phoenix","slot":"Shield","base":"Omen Crest Shield","forged":"Runemastered Omen Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Omen_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_omen_crest_shield/","source":"https://vaal.tools/uniques/rise_of_the_phoenix/","shared":"This separate forged base grants Raise Shield.","currentId":132,"grants":["Raise Shield"],"outcomes":[[5604]]}],["unique:prism-guardian:regular",{"name":"Prism Guardian","slot":"Shield","base":"Intricate Crest Shield","forged":"Runemastered Intricate Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Intricate_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_intricate_crest_shield/","source":"https://vaal.tools/uniques/prism_guardian/","shared":"This separate forged base grants Raise Shield.","currentId":315,"grants":["Raise Shield"],"outcomes":[[5617]]}],["unique:arvil-s-wheel:regular",{"name":"Arvil's Wheel","slot":"Shield","base":"Hardwood Targe","forged":"Runemastered Hardwood Targe","recipe":"https://poe2db.tw/us/Runemastered_Hardwood_Targe","href":"https://vaal.tools/items/targe_runemastered_hardwood_targe/","source":"https://vaal.tools/uniques/arvil_s_wheel/","shared":"This separate forged base grants Parry.","currentId":125,"grants":["Parry"],"outcomes":[[5598]]}],["unique:feathered-fortress:regular",{"name":"Feathered Fortress","slot":"Shield","base":"Crescent Targe","forged":"Runemastered Crescent Targe","recipe":"https://poe2db.tw/us/Runemastered_Crescent_Targe","href":"https://vaal.tools/items/targe_runemastered_crescent_targe/","source":"https://vaal.tools/uniques/feathered_fortress/","shared":"This separate forged base grants Parry.","currentId":127,"grants":["Parry"],"outcomes":[[5599]]}],["unique:nocturne:regular",{"name":"Nocturne","slot":"Shield","base":"Wooden Buckler","forged":"Runemastered Wooden Buckler","recipe":"https://poe2db.tw/us/Runemastered_Wooden_Buckler","href":"https://vaal.tools/items/buckler_runemastered_wooden_buckler/","source":"https://vaal.tools/uniques/nocturne/","shared":"This separate forged base grants Parry.","currentId":320,"grants":["Parry"],"outcomes":[[5606]]}],["unique:bloodbarrier:regular",{"name":"Bloodbarrier","slot":"Buckler","base":"Iron Buckler","forged":"Runemastered Iron Buckler","recipe":"https://poe2db.tw/us/Runemastered_Iron_Buckler","href":"https://vaal.tools/items/buckler_runemastered_iron_buckler/","source":"https://vaal.tools/uniques/bloodbarrier/","shared":"This separate forged base grants Parry.","currentId":322,"grants":["Parry"],"outcomes":[[5608]]}],["unique:kaltenhalt:regular",{"name":"Kaltenhalt","slot":"Shield","base":"Ridged Buckler","forged":"Runemastered Ridged Buckler","recipe":"https://poe2db.tw/us/Runemastered_Ridged_Buckler","href":"https://vaal.tools/items/buckler_runemastered_ridged_buckler/","source":"https://vaal.tools/uniques/kaltenhalt/","shared":"This separate forged base grants Parry.","currentId":380,"grants":["Parry"],"outcomes":[[5609]]}],["unique:silverthorne:regular",{"name":"Silverthorne","slot":"Shield","base":"Spiked Buckler","forged":"Runemastered Spiked Buckler","recipe":"https://poe2db.tw/us/Runemastered_Spiked_Buckler","href":"https://vaal.tools/items/buckler_runemastered_spiked_buckler/","source":"https://vaal.tools/uniques/silverthorne/","shared":"This separate forged base grants Parry.","currentId":323,"grants":["Parry"],"outcomes":[[5610]]}]];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [320,1920]){
   const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const open=async(id,name)=>{
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const card=p.getByRole('region',{name:name+' item details',exact:true});
    await card.waitFor();return card;
   };
   for(const [id,input] of rows){
    const card=await open(id,input.name),d=card.locator('[data-named-forge-outcomes]');
    await d.waitFor();assert.equal(await d.count(),1,id);assert.equal(await d.getAttribute('open'),null,id);
    await d.locator('summary').press('Enter');
    assert.equal(await d.locator('a').count(),2,id);
    assert.equal(await d.locator('p a').getAttribute('href'),input.recipe,id);
    assert.equal(await d.locator('li').getAttribute('data-named-forged-base-id'),String(input.outcomes[0][0]),id);
    assert.equal(await d.locator('li a').getAttribute('href'),input.href,id);
    assert.match(await d.innerText(),new RegExp('separate forged base grants '+input.grants[0]),id);
    if(input.name==='Nightfall')assert.match(await card.locator('[data-item-weapon-granted]').innerText(),/Soaring Midnight/);
    if(input.name==="Saffell's Frame")assert.match(await card.locator('[data-item-weapon-native]').innerText(),/Cannot Block/);
   }
   // Exact regular Saffell tradeoff is visible before Details and not inherited by the named upgrade or ordinary base.
   await p.goto(base+'#items',{waitUntil:'commit'});
   const search=p.getByRole('combobox',{name:'Search item catalogue'});
   const status=p.locator('[data-item-status]');
   const scope=p.getByRole('combobox',{name:'Version'});await scope.waitFor();
   assert.equal(await scope.inputValue(),'current');
   await search.fill("Saffell's Frame");
   await status.getByText('Showing 1–2 of 2 matching items.',{exact:true}).waitFor();
   const normal=p.locator('button[data-item-id="unique:saffell-s-frame:regular"]');
   const upgraded=p.locator('button[data-item-id="unique:saffell-s-frame:runemastered"]');
   const cue=normal.locator('..').locator(':scope > [data-item-effect-hint]');
   await cue.waitFor();
   assert.equal(await normal.getAttribute('aria-expanded'),'false');
   assert.equal(await upgraded.getAttribute('aria-expanded'),'false');
   assert.equal(await cue.innerText(),'Cannot Block. Modifiers to Maximum Block Chance instead apply to Maximum Resistances.');
   assert.equal(await cue.count(),1);
   assert.equal(await upgraded.locator('..').locator('[data-item-effect-hint]').count(),0);
   assert.ok(await cue.evaluate(el=>{const a=el.closest('article').getBoundingClientRect(),r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=a.left-1&&r.right<=a.right+1;}));
   await normal.press('Enter');
   const saffell=p.getByRole('region',{name:"Saffell's Frame item details",exact:true});
   await saffell.locator('[data-item-weapon-native]').waitFor();
   assert.match(await saffell.locator('[data-item-weapon-native]').innerText(),/Cannot Block/);
   assert.match(await saffell.locator('[data-item-weapon-native]').innerText(),/Modifiers to Maximum Block Chance instead apply to Maximum Resistances/);
   await p.goBack({waitUntil:'commit'});await p.waitForURL(/#items$/);
   await cue.waitFor();await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:saffell-s-frame:regular');
   assert.equal(await search.inputValue(),"Saffell's Frame");assert.equal(await scope.inputValue(),'current');
   assert.equal(await normal.getAttribute('aria-expanded'),'false');
   await search.fill('Emblem Crest Shield');
   const ordinary=p.locator('button[data-item-id="base:emblem-crest-shield:regular"]');await ordinary.waitFor();
   assert.equal(await ordinary.locator('..').locator('[data-item-effect-hint]').count(),0);
   for(const [id,name,selector] of [
    ['unique:calgyra-s-arc:regular',"Calgyra's Arc",'[data-named-forged-base-id="5611"]'],
    ['unique:svalinn:regular','Svalinn','[data-svalinn-forge-outcomes]'],
    ['unique:aegis-aurora:regular','Aegis Aurora','[data-current-weapon-tooltip]'],
    ['unique:mahuxotl-s-machination:regular',"Mahuxotl's Machination",'[data-current-weapon-tooltip]']
   ]){
    const c=await open(id,name);await c.locator(selector).first().waitFor({state:'attached'});
    assert.equal(await c.locator('[data-named-forge-outcomes]').count(),name==="Calgyra's Arc"?1:0,id);
   }
   const cow=await open('unique:coward-s-legacy:regular',"Coward's Legacy");
   const slot=cow.locator('[data-current-named-belt-slots]');await slot.waitFor();
   assert.equal(await slot.count(),1);assert.equal(await slot.getAttribute('data-named-belt-item-id'),'188');
   assert.equal(await slot.getAttribute('data-named-belt-base-id'),'2646');
   assert.match(await slot.innerText(),/Built-in Charm Slots: 1–2/);
   assert.match(await cow.locator('[data-item-weapon-equip]').innerText(),/40/);
   const mail=await open('base:mail-belt:regular','Mail Belt');
   await mail.locator('[data-item-exact-base-charm-slots]').waitFor();
   assert.equal(await mail.locator('[data-current-named-belt-slots]').count(),0);
   for(const [id,name,post,newCopy,oldCopy] of [
    ['unique:melting-maelstrom:regular','Melting Maelstrom','13417',/Blocking no longer prevents this flask’s self-damage/,/Only one instance of this flask’s effect can be active/],
    ["coin:prospero-s-coin:regular","Prospero's Coin",'12865',/Far Shot and Point Blank.*Intricate Sigils.*Price of Power.*Varashta’s Intuition.*Force of Will.*The Lesser Harm/,/Some higher-tier modifiers that could not generate on Prospero’s Coins can now appear/],
    ['flask:ultimate-mana-flask:regular','Ultimate Mana Flask',null,null,/310 Mana/],
    ['unique:igniferis:regular','Igniferis',null,null,/Every 4 seconds.*recover 4 Life/]
   ]){
    const c=await open(id,name),o=c.locator('[data-item-official-followup]');
    await c.getByText(oldCopy).first().waitFor();
    if(post){await o.waitFor();assert.equal(await o.count(),1);assert.match(await o.innerText(),newCopy);assert.equal(await o.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/'+post);}
    else assert.equal(await o.count(),0,id);
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await p.close();console.log('PASS',engine,width,'21 exact shield links, named belt slots and two official item notes');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});