'use strict';
const assert=require('node:assert/strict');
const {fixtures:charmProfiles,assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   page.setDefaultTimeout(15000);
   const open=async(key,name)=>{
    await page.goto(base+'#item='+encodeURIComponent('unique:'+key+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('.entry-rail-header h3').waitFor();
    await pane.getByRole('link',{name:/Read official source/}).first().waitFor();
    return pane;
   };
   const show=async(key,name,expected)=>{
    const pane=await open(key,name);
    const rolls=pane.locator('[data-unique-roll-source]');
    assert.equal(await rolls.count(),1,name);
    assert.equal(await rolls.getByRole('link',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name));
    const values=await rolls.locator('li').allTextContents();
    assert.ok(values.some(x=>expected.test(x)),name);
    assert.equal(new Set(values).size,values.length);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   };
   await show('ashcaller','Ashcaller',/After gaining a Fire Infusion, the next 2–3 Fire Spells you cast are Ancestrally Boosted/);
   await show('benevolence','Benevolence',/Rally: 10–12% of weapon damage/);
   await page.goto(base+'#item='+encodeURIComponent('unique:headhunter:regular'));
   const official=page.getByRole('region',{name:'Headhunter item details',exact:true});
   await official.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
   assert.equal(await official.locator('[data-unique-roll-source]').count(),0);
   assert.equal(await official.locator('[data-current-unique-profile]').getByText('Strength',{exact:true}).locator('+ dd').innerText(),'+10–20');

   for(const [key,name,alias,itemBase,slug,vaalSlug,native,implicit,other,grant] of [
    ['ancestral-commander','Ancestral Commander','Ancestral Arbalest','Piercing Crossbow','Ancestral_Arbalest','ancestral_arbalest',
     ['(75–110)% increased Physical Damage','+(30–50) to Spirit','(25–50)% increased Totem Life','Hits with this weapon have (1–2) to (3–4) Added Physical Damage per 10 Spirit','100% increased Reservation Efficiency of Totem Skills','Place up to your Totem Limit when placing a Ballista Totem','Ancestral Bond'],
     ['Bolts Pierce 1 additional target'],[],[]],
    ['blue-tongue','Blue Tongue','Bluetongue','Shortsword','Bluetongue','bluetongue',
     ['Adds (6–8) to (10–12) Physical Damage','+10% to Critical Hit Chance','10% increased Attack Speed',"Insufficient Mana doesn't prevent your Sword Skills",'100% increased Damage while on Low Mana'],[],
     ['socketable:legacy-of-bluetongue:regular'],[['Parry','Conditional · Only while dual wielding Swords.']]],
    ['conqueror-s-demand',"Conqueror's Demand","Pale Sovereign's Demand",'Diamond','Pale_Sovereigns_Demand','pale_sovereign_s_demand',
     ['Limited to: 1','Grants a random Lesser Affinity','Grants a random Moderate Affinity'],[],[],[]],
    ['ervig-s-ruin',"Ervig's Ruin","Ervig's Cane",'Druidic Staff','Ervigs_Cane','ervig_s_cane',
     ['+20 Strength Requirement','(49–61)% more Spell Physical Damage','(5–10)% increased Cast Speed','(70–100)% increased Stun Buildup','(10–20)% increased Area of Effect','Cannot be Light Stunned while Channeling','Enemies you Heavy Stun are permanently Crushed','Enemies you Hinder are Dazed'],[],
     ['socketable:legacy-of-ervig-s-cane:regular'],[['Crushing Earth','Base skill'],['Fungal Terrain','Item cast']]]
   ]){
    const id='unique:'+key+':regular';
    for(const query of [name,alias]){
     await page.goto(base+'#items');
     const search=page.getByRole('combobox',{name:'Search item catalogue'});
     await search.fill(query);
     const result=page.getByRole('button',{name:'Details for '+name,exact:true});
     await result.waitFor();
     assert.equal(await result.count(),1,query);
     assert.equal(await result.getAttribute('data-item-id'),id);
     const buttons=await page.locator('[data-item-list] button[data-item-id]').evaluateAll(els=>els.map(el=>el.dataset.itemId));
     const leftover=query===name&&key==='ervig-s-ruin'?[]:other;
     const upgrade=query===name&&['ancestral-commander','blue-tongue'].includes(key)?[id.replace(/:regular$/,':runeforged')]:[];
     assert.deepEqual(buttons,[id,...leftover,...upgrade],query+' keeps the regular Unique, Legacy Augments and exact upgrade separate');
     if(upgrade.length)assert.equal(await page.getByRole('button',{name:'Details for Runeforged '+name,exact:true}).getAttribute('data-item-id'),upgrade[0]);
     await result.press('Enter');
     const pane=page.getByRole('region',{name:name+' item details',exact:true});
     const stats=pane.locator('[data-current-projected-tooltip="1.0.0b"],[data-current-weapon-tooltip="1.0.0b"]');
     await stats.waitFor();
     assert.equal(new URL(page.url()).hash.split('&')[0],'#item='+encodeURIComponent(id),query);
     const primary='https://vaal.tools/uniques/'+vaalSlug+'/',href='https://poe2db.tw/us/'+slug;
     assert.equal(await stats.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),primary);
     const credit=stats.locator('[data-item-icon-links]');
     if(['blue-tongue','ervig-s-ruin','ancestral-commander','conqueror-s-demand'].includes(key)){
      assert.equal(await credit.count(),0);
      assert.equal(await stats.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),href);
     }else{
      assert.equal(await credit.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
      assert.equal(await credit.getByRole('link',{name:'Stats and artwork on PoE2DB ↗',exact:true}).getAttribute('href'),href);
      assert.equal(await credit.locator('a[data-unique-artwork-reference]').count(),1);
     }
     assert.equal(await stats.locator('a[href="'+href+'"]').count(),1);
     const embedded=['blue-tongue','ervig-s-ruin','ancestral-commander','conqueror-s-demand'].includes(key);
     if(embedded){
      const fallback=pane.locator('.item-catalogue-art p');
      await fallback.getByRole('link',{name:'PoE2DB',exact:true}).waitFor();
      assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),href);
      assert.equal(await fallback.textContent(),'Artwork · PoE2DB · © Grinding Gear Games');
      assert.equal(await fallback.locator('a').count(),1);
     }
     assert.equal(await pane.locator('a[href="'+href+'"]').count(),embedded?2:1);
     assert.equal(await stats.locator('p').first().innerText(),'1.0.0b · '+itemBase+' · Vaal item data ↗ (listed as '+alias+')');
     assert.deepEqual(await stats.locator('[data-item-weapon-native] li').allTextContents(),native,query);
     assert.deepEqual(await stats.locator('[data-item-weapon-implicit] li').allTextContents(),implicit,query);
     assert.equal(await pane.locator('[data-unique-use],[data-unique-roll-source]').count(),0,'native source replaces duplicate alias text');
     const skills=pane.locator('[data-current-item-reference]');
     assert.equal(await skills.count(),grant.length?1:0);
     for(const [skill,role] of grant){
      const skillLink=skills.getByRole('link',{name:skill+' ↗',exact:true});
      assert.equal(await skillLink.count(),1);
      if(key==='ervig-s-ruin'&&skill==='Crushing Earth'){
       const dd=skillLink.locator('xpath=parent::dt/following-sibling::dd[1]');
       assert.equal(await dd.evaluate(e=>e.firstChild.textContent),role);
       const level=dd.locator('[data-item-ervig-inherited-level]');
       assert.equal(await level.count(),1);
       assert.equal(await level.textContent(),'Level 4 from the Druidic Staff base');
       assert.equal(await dd.getByRole('link',{name:'Level 4 on Ervig’s tooltip ↗',exact:true}).getAttribute('href'),'https://poe2k.com/db/uniques/ervigs-cane');
      }else assert.equal(await skills.getByText(role,{exact:true}).count(),1);
     }
     assert.equal(await pane.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0);
     const official=pane.getByRole('link',{name:'Read official source ↗',exact:true});
     assert.equal(await official.getAttribute('href'),'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20'+encodeURIComponent(name).replaceAll("'",'%27'));
     assert.match(await pane.innerText(),/GGG announced this Unique in 1\.0/);
     const hold=stats.locator('[data-starter-sword-level-hold]');
     assert.equal(await hold.count(),key==='blue-tongue'?1:0,name);
     let checkedText=await stats.innerText();
     if(key==='blue-tongue'){
      assert.equal(await hold.evaluate(x=>x.firstChild.textContent.trim()),'Equip level unknown. Level 1 is the Shortsword’s base drop level.');
      assert.equal(await hold.getByRole('link',{name:'Exact item and base data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/bluetongue/#:~:text=1967');
      const exactHoldText=await hold.innerText();
      assert.equal(checkedText.split(exactHoldText).length,2,name);
      checkedText=checkedText.replace(exactHoldText,'');
      assert.doesNotMatch(checkedText,/(?:required|equip) level:?\s*1\b/i);
     }
     assert.doesNotMatch(checkedText,/GGG|renam|Legacy|drop level|obtainab|Greater Affinity/i);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
   }
   for(const [key,name] of [
    ['hand-of-the-lords','Hand of the Lords'],['reach-of-night','Reach of Night'],['the-river','The River'],
    ['graveturn-bell','Graveturn Bell'],['silver-wolves-heirloom','Silver Wolves Heirloom'],
    ['zalatl-s-ire',"Zalatl's Ire"],['requiem','Requiem'],['the-sands-of-time','The Sands of Time']
   ]){
    const pane=await open(key,name);
    assert.equal(await pane.locator('[data-unique-use],[data-unique-roll-source]').count(),0,key);
    if(key==='the-sands-of-time'){
     const separate=pane.locator('[data-sands-sceptre-reference="1.0.1"]');await separate.waitFor();
     assert.match(await separate.innerText(),/Grants Suspend in Time/);
     assert.doesNotMatch(await pane.locator('[data-unique-use],[data-unique-roll-source]').allTextContents().then(xs=>xs.join(' ')),/Suspend in Time/,key);
    }else assert.doesNotMatch(await pane.innerText(),/Listed in the 1\.0 item databases as|Suspend in Time/,key);
   }
   for(const name of ['Legacy of Bluetongue',"Legacy of Ervig's Cane"]){
    await page.goto(base+'#items');
    await page.getByRole('combobox',{name:'Search item catalogue'}).fill(name);
    const legacy=page.getByRole('button',{name:'Details for '+name,exact:true});
    await legacy.press('Enter');
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.getByRole('link',{name:'Read GGG filter notice ↗'}).waitFor();
    assert.equal(await pane.locator('[data-unique-use],[data-unique-roll-source]').count(),0,name);
   }
   for(const [key,name,slug,line,context] of [
    ['original-sin','Original Sin','Original_Sin','Additional Chaos Resistance +17–23%',/Existing copies are unaffected/],
    ['igniferis','Igniferis','Igniferis','Life regeneration per second: 2–4',/Temporary Hotfix 5: Every 4 seconds, recover 1 Life for every 0\.2/],
    ['irongrasp','Irongrasp','Irongrasp','Stun Threshold +100–150',/The Knight Armour base and level 45 requirement apply to new copies only/],
    ['the-splinter-of-lorrata','The Splinter of Lorrata','Splinter_of_Lorrata','Added Physical damage: (2–3) to (6–8)',/Necrotic Poison/],
    ['liminal-coil','Liminal Coil','Liminal_Coil','Cast Speed: 7–13% increased',/Coiling Bolts/i],
    ['rite-of-passage','Rite of Passage','Rite_of_Passage','Spirit possession on use: 10–20 seconds',/From the 1\.0 game files/],
    ['the-black-insignia','The Black Insignia','The_Black_Insignia','Lightning Resistance +15–25%',/From the 1\.0 patch notes/],
    ['vow-of-noama','Vow of Noama','Vow_of_Noama','Lightning Resistance +20–30%',/Renamed from The Dancing Mirage/]
   ]){
    await page.goto(base+'#item='+encodeURIComponent('unique:'+key+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    const body=pane.locator('[aria-live="polite"]'),rolls=body.locator('[data-unique-roll-source]');
    if(key==='rite-of-passage'){
     assert.equal(line,'Spirit possession on use: 10–20 seconds');
     await assertNamedCharmProfile(pane,'unique:rite-of-passage:regular');
     continue;
    }
    if(key==='the-black-insignia'){
     const current=body.locator('[data-current-armour-next]');
     await current.getByText('+(15–25)% to Lightning Resistance',{exact:true}).waitFor();
     assert.equal(await rolls.locator('li').count(),0);
     assert.equal(await rolls.getAttribute('data-helmet-roll-corroboration'),'');
     assert.match(await rolls.innerText(),/Matching 1\.0 rolls/);
    }else if(key==='original-sin'){
     const current=body.locator('[data-named-ring-native]');
     await current.waitFor();
     assert.deepEqual(await current.getByRole('heading',{name:'Built-in modifier',exact:true}).locator('+ ul li').allTextContents(),['+7–13% to Chaos Resistance']);
     assert.deepEqual(await current.getByRole('heading',{name:'Unique modifiers',exact:true}).locator('+ ul li').allTextContents(),[
      '100% of Elemental Damage Converted to Chaos Damage','+17–23% to Chaos Resistance','Chaos Resistance of Enemies in your Presence is 0',
     ]);
     assert.deepEqual(await current.getByRole('link').evaluateAll(links=>links.map(a=>a.href)),[
      'https://vaal.tools/uniques/original_sin/','https://poe2k.com/db/uniques/original-sin','https://poe2db.tw/us/Original_Sin#:~:text=ChaosResistance',
     ]);
     assert.equal(await current.locator('.item-detail-requirements').innerText(),'Equip requirements: level 20');
     assert.equal(await body.locator('[data-reviewed-properties]').getByText('Required level',{exact:true}).count(),0);
     assert.equal(await rolls.locator('li').count(),0);
     assert.equal(await rolls.getByRole('link',{name:'Matching 1.0 resistance ranges · PoE2DB ↗',exact:true}).count(),1);
    }else await rolls.getByText(line,{exact:true}).waitFor();
    assert.equal(await rolls.count(),1);
    const href='https://poe2db.tw/us/'+slug;
    assert.equal(await rolls.locator('a[href="'+href+'"]').count(),1,name+' selected/corroborating scope');
    assert.equal(await rolls.getByRole('link').getAttribute('href'),href,name);
    if(key==='original-sin'){
     const facts=body.locator('[data-unique-verified-facts]');
     if(await facts.count()){
      assert.equal(await facts.locator('a[href="'+href+'"]').count(),2,'two independently sourced Original Sin facts');
      assert.match(await facts.innerText(),/Chaos Resistance/);
      assert.match(await facts.innerText(),/100% of Elemental Damage Converted to Chaos Damage/);
     }
    }
    assert.match(await body.innerText(),context);
    assert.doesNotMatch(await body.innerText(),/Not verified for 1\.0|Database lookup only/);
    if(key==='original-sin')assert.match(await body.locator('.item-decision').innerText(),/Chaos Resistance of Enemies in your Presence is 0[\s\S]*Existing copies are unaffected/);
    if(key==='liminal-coil')assert.doesNotMatch(await rolls.innerText(),/Spell Damage|43–53|71–113/i);
    if(key==='vow-of-noama')assert.equal(await rolls.locator('[data-item-card-reference]').count(),1);
    if(key==='the-black-insignia'||key==='rite-of-passage'){
     assert.match(await body.innerText(),/From the 1\.0/);
     assert.match(await rolls.innerText(),key==='the-black-insignia'?/Matching 1\.0 rolls/:/Selected 1\.0 rolls/);
     assert.match(await body.innerText(),key==='the-black-insignia'?/Older sources \(0\.5\.5\)/:/Older 0\.5\.5 item sources/);
     const grouped=body.locator('details[data-item-older-sources][data-item-historical-source-block]');
     const archived=key==='the-black-insignia'?grouped.locator('p[data-item-historical-source-block]'):
      body.locator('p[data-item-historical-source-block]').filter({hasText:'Older 0.5.5 item sources:'});
     if(key==='the-black-insignia'){
      assert.equal(await grouped.count(),1);
      assert.equal(await grouped.getAttribute('open'),null);
     }
     assert.equal(await archived.count(),1);
     assert.deepEqual(await archived.locator('a').evaluateAll(links=>links.map(a=>a.href)),[
      'https://exiledb.com/uniques/'+key,'https://pathofmuffins.com/uniques/'+key,
     ]);
     if(key==='rite-of-passage'){
      const cat=body.locator('[data-current-accessory-base]').getByRole('link',{name:'Exact Cat variant ↗',exact:true});
      assert.equal(await cat.getAttribute('href'),'https://pathofmuffins.com/uniques/rite-of-passage');
     }
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const [key,name,slug,grant,effects] of [
    ["belmund-s-bane","Belmund's Bane","Belmunds_Bane","Batwing Brume (Level 14 shown on named tooltips)",["Projectile Attacks Chain once more.","Each hit with this weapon Impales 5 times.","Extracting Impales restores 1% of the extracted damage as Life over 4 seconds.","Enemies you extract Impales from can never recover Life."]],
    ["sable-edge","Sable Edge","Sable_Edge","Feasting Blade (level 15 shown on PoE2DB)",["Bleeding you inflict deals damage 100% faster.","25% increased Attack Speed while Leeching.","Life Leech effects stay active when your unreserved Life is full."]]
   ]){
    const pane=await open(key,name),body=pane.locator('[aria-live="polite"]');
    const note=body.locator('[data-unique-use]'),ranges=body.locator('[data-unique-roll-source]');
    const href='https://poe2db.tw/us/'+slug;
    assert.equal(await note.getByRole('link').getAttribute('href'),href);
    assert.equal(await body.locator('a[href="'+href+'"]').count(),1,name);
    assert.equal(await note.locator('p').innerText(),'Grants '+grant+'.');
    assert.deepEqual(await note.locator('li').allTextContents(),effects);
    assert.equal(await ranges.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name).replaceAll("'",'%27'));
    assert.doesNotMatch(await ranges.innerText(),/Grants Level|Impale|Bleeding/);
    assert.doesNotMatch(await note.innerText(),/Critical Hit|GGG|obtainable|drop level/i);
    if(key==='belmund-s-bane'){
     const current=body.locator('[data-current-weapon-tooltip] [data-item-weapon-native]');
     if(await current.count()){
      assert.equal(await ranges.getAttribute('data-weapon-legacy-corroboration'),'');
      assert.equal(await ranges.locator('li').count(),0);
      assert.equal(await ranges.innerText(),'Matching 1.0 rolls · PoE2DB ↗');
      assert.equal(await ranges.getByRole('link',{name:'PoE2DB ↗',exact:true}).count(),1);
      await current.getByText('+5–7.5% to Critical Hit Chance',{exact:true}).waitFor();
     }else assert.match(await ranges.innerText(),/Critical Hit Chance \+5–7\.5%/);
    }
    else assert.equal(await note.locator('[data-item-card-reference]').count(),1);
   }
   const rework=await open('the-fallen-formation','The Fallen Formation');
   const formation=rework.locator('[data-unique-roll-source]');
   assert.equal(await formation.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/The_Fallen_Formation');
   assert.equal(await formation.locator('p').innerText(),'+60 Spirit. Grants Enduring Legacy.');
   assert.deepEqual(await formation.locator('ul > li').allTextContents(),["Cooldown recovery rate: 15–20% increased","Armour and Evasion: 90–125% increased","Life regenerated per second: 8–12","Strength and Dexterity +10–20 (one roll for both)"]);
   assert.equal(await formation.locator('ol').count(),0);
   const alternatives=rework.locator('[data-fallen-formation-alternatives]');
   assert.equal(await alternatives.getAttribute('open'),null);
   await alternatives.locator('summary').press('Enter');
   const atk=alternatives.getByRole('heading',{name:'Attack Damage copy',exact:true}).locator('..');
   const regen=alternatives.getByRole('heading',{name:'Life and Mana Regeneration copy',exact:true}).locator('..');
   assert.match(await atk.innerText(),/10–15% of your main-hand weapon’s damage/);
   assert.doesNotMatch(await atk.innerText(),/Regenerate|Mana/);
   assert.match(await regen.innerText(),/2–4% of your maximum Life per second and Mana equal to 2–4% of your maximum Mana per second/);
   assert.doesNotMatch(await regen.innerText(),/10–15%|Attack Damage/);
   assert.equal(await atk.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/The_Fallen_Formation');
   assert.equal(await regen.getByRole('link').getAttribute('href'),'https://poe2db.tw/The_Fallen_Formation');
   assert.equal(await alternatives.getByRole('link',{name:'Second variant reference ↗'}).getAttribute('href'),'https://poe2k.com/db/uniques/the-fallen-formation');
   const primary=await rework.locator('[data-current-armour-variant="armour-and-evasion"] li').allTextContents();
   assert.deepEqual(primary.filter(x=>x.startsWith('Allies in your Presence gain')),[
    'Allies in your Presence gain (15–25)% of the total Armour on your equipped Armour Items',
    'Allies in your Presence gain (15–25)% of the total Evasion on your equipped Armour Items'
   ]);
   assert.doesNotMatch(await formation.innerText(),/Valour|474|561|562|obtainable|drop level|New Unique/i);
   assert.match(await rework.innerText(),/re-enabled and reworked[\s\S]*Existing copies are unchanged[\s\S]*0\.5\.5 source listed this item as no longer obtainable/);
   // Match each ordinary trigger to the exact Unique, never to its base or Pragmatism.
   for(const [key,name,slug,trigger,effect,alternative,roll] of [
    ["arakaali-s-gift","Arakaali's Gift","Arakaalis_Gift","You become Poisoned.","Recover Mana equal to 15–20% of your Life Flask’s recovery amount.","Take 35% less damage over time while Poisoned.",null],
    ["beira-s-anguish","Beira's Anguish","Beiras_Anguish","You become Ignited.","Create Ignited Ground for 4 seconds. Its Ignite uses Fire damage equal to 500% of your maximum Life.","Moving leaves Ignited Ground for 8 seconds. Its Ignite uses Fire damage equal to 20% of your maximum Life.","Chance to gain a charge on kill: 20–25%"],
    ["breath-of-the-mountains","Breath of the Mountains","Breath_of_the_Mountains","You take Cold damage from a hit.","Gain a Power Charge.","Gain a Power Charge every 10 seconds.","Charges used: 10–15% reduced"],
    ["for-utopia","For Utopia","For_Utopia","You become Stunned.","Defend with 200% of your Armour while active.","30% chance to defend with 200% of your Armour.",null],
    ["forsaken-bangle","Forsaken Bangle","Forsaken_Bangle","You take Chaos damage from a hit.","While active, recoup 50% of Chaos damage prevented from hits as Life and Mana.","Recoup 10% of the Chaos damage you prevent from Hits as Life and Mana.","Duration: 15–25% increased"],
    ["nascent-hope","Nascent Hope","Nascent_Hope","You become Frozen.","Energy Shield Recharge starts.","Killing an enemy has a 10% chance to start Energy Shield Recharge.","Chance to gain a charge on kill: 20–25%"],
    ["ngamahu-s-chosen","Ngamahu's Chosen","Ngamahus_Chosen","You take Fire damage from a hit.","Gain up to your maximum Rage.","When you would gain Rage on Hit, you have a 20% chance to gain up to your maximum Rage instead.","Maximum charges: 30–40% increased"],
    ["rite-of-passage","Rite of Passage","Rite_of_Passage","You kill a Rare or Unique enemy.",null,"A random Azmeri Spirit possesses you and changes every 20 seconds.","Spirit possession on use: 10–20 seconds"],
    ["sanguis-heroum","Sanguis Heroum","Sanguis_Heroum","You start Bleeding.","Create Consecrated Ground.","You have Consecrated Ground around you while stationary.","Charges gained per second: 0.15–0.2"],
    ["the-black-cat","The Black Cat","The_Black_Cat","You become Shocked.","While active, Lightning damage from enemy hits against you is Unlucky.","Lightning damage from enemies hitting you is Unlucky.","Duration: 10–20% increased"],
    ["the-fall-of-the-axe","The Fall of the Axe","The_Fall_of_the_Axe","You’re affected by a Slow.","Gain Onslaught while active.","20% chance to gain Onslaught on Kill.",null],
    ["valako-s-roar","Valako's Roar","Valakos_Roar","You take Lightning damage from a hit.","Gain a Frenzy Charge.","Gain a Frenzy Charge every 10 seconds.","Charges gained: 30–40% increased"]
   ]){
    await page.goto(base+'#item='+encodeURIComponent('unique:'+key+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true}),body=pane.locator('[aria-live="polite"]');
    const id='unique:'+key+':regular';
    if(Object.hasOwn(charmProfiles,id)){
     assert.equal(charmProfiles[id][11],alternative,name);
     await assertNamedCharmProfile(pane,id);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     continue;
    }
    const normal=body.locator('[data-unique-use]'),special=body.locator('[data-reviewed-properties]');
    await normal.waitFor();
    const href='https://poe2db.tw/us/'+slug;
    assert.equal(await normal.getAttribute('data-unique-use'),href,name);
    assert.equal(await normal.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),href,name);
    assert.equal(await normal.locator('a[href="'+href+'"]').count(),1,name+' normal-use source');
    assert.match(await normal.innerText(),/^Normal Charm use · 1\.0 · PoE2DB/);
    const usual=effect?['Trigger',trigger,'On use',effect]:['Trigger',trigger];
    if(key==='arakaali-s-gift')usual.push('Also on use','Recover Life equal to 40–60% of your Mana Flask’s recovery amount. Vaal item data ↗');
    assert.deepEqual(await normal.locator('dl > *').allTextContents(),usual,name);
    const pragmatism=special.locator('dt').getByText('Wildwood Empowerment with Pragmatism',{exact:true});
    assert.equal(await pragmatism.count(),1,name+' exact conditional label');
    assert.deepEqual(await pragmatism.locator('..').locator(':scope > *').allTextContents(),
     ['Wildwood Empowerment with Pragmatism',alternative],name);
    assert.doesNotMatch(await normal.innerText(),/Pragmatism|Wildwood|From the 1\.0 game files|Read official source|drop level/i);
    assert.equal(await body.locator('[data-unique-roll-source]').count(),roll?1:0,name);
    assert.deepEqual(await normal.locator('li').allTextContents(),roll?[roll]:[],name);
    if(key==='arakaali-s-gift'){
     const life=body.getByText(/On use, recover Life equal to 40–60% of the Mana Flask/).first();
     assert.ok((await life.getByRole('link').getAttribute('href')).startsWith('https://pathofexile2.com/community/post/683'));
     assert.match(await body.innerText(),/A Divine Orb can update the roll on older copies/);
     assert.equal(await normal.locator('[data-arakaali-current-life] a').getAttribute('href'),'https://vaal.tools/uniques/arakaali_s_gift/');
     assert.doesNotMatch(await normal.innerText(),/Divine Orb|recover Life equal to 15–20%/i);
    }
    if(key==='rite-of-passage')assert.doesNotMatch(await normal.innerText(),/random|Cat|every 20 seconds/i);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   {
    const pane=await open('seven-league-step','Seven-League Step');
    const native=pane.locator('[data-current-projected-tooltip="1.0.0b"]');
    assert.equal(await native.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/seven_league_step/');
    assert.equal(await native.locator('p').first().innerText(),'1.0.0b · Featherweight Boots · Vaal item data ↗');
    assert.equal(await native.getByText('Required level',{exact:true}).count(),0);
    const equipHold=native.locator('[data-armour-equip-level-hold]');
    assert.equal(await equipHold.count(),1);
    assert.equal(await equipHold.evaluate(x=>x.firstChild.textContent.trim()),'Equip level unknown. In 1.0, level 1 is the base’s drop level.');
    assert.equal(await equipHold.getByRole('link',{name:'Exact item and base data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/seven_league_step/#:~:text=2499');
    assert.deepEqual(await native.locator('[data-item-weapon-native] li').allTextContents(),['40% increased Movement Speed']);
    const alternative=pane.getByRole('link',{name:'View Seven-League Step on PoE2DB ↗',exact:true});
    assert.equal(await alternative.getAttribute('href'),'https://poe2db.tw/us/Seven-League_Step');
    assert.match(await alternative.locator('..').innerText(),/Version may differ/);
    assert.equal(await pane.locator('[data-unique-use],[data-unique-roll-source]').count(),0);
    assert.match(await pane.innerText(),/GGG announced this Unique in 1\.0\. Read official source/);
   }
   {
    const pane=await open('runeseeker-s-call',"Runeseeker's Call"),note=pane.locator('[data-unique-use]');
    assert.equal(await note.locator('p').innerText(),'Only Runes fit in this wand.');
    assert.equal(await note.locator('[data-item-card-reference]').getAttribute('href'),'https://poe2db.tw/us/Runeseekers_Call');
    assert.equal(await pane.locator('[data-unique-roll-source]').count(),0);
    assert.doesNotMatch(await note.innerText(),/Read official source|GGG|rolls|drops/i);
    assert.match(await pane.innerText(),/100% increased Effect of Socketed Runes[\s\S]*394–592[\s\S]*245–368/);
   }
   for(const [id,name,expected] of [
    ['charm:stone-charm:regular','Stone Charm',/You cannot be Stunned/],
    ['charm:antidote-charm:regular','Antidote Charm',/you cannot be Poisoned/],
    ['unique:pragmatism:regular','Pragmatism',/prevents normal Charm use/],
    ['socketable:legacy-of-runeseeker-s-call:regular',"Legacy of Runeseeker's Call",/65% increased Effect/],
    ['unique:voices:regular','Voices',/Jewel limit/]
   ]){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const body=page.getByRole('region',{name:name+' item details',exact:true}).locator('[aria-live="polite"]');
    await body.getByText(expected).first().waitFor();
    assert.equal(await body.locator('[data-unique-use]').count(),0,id);
    if(id==='unique:voices:regular'){
     const typed=body.locator('[data-current-accessory-base]');
     const sockets=typed.getByText('Sinister Jewel Sockets',{exact:true}).locator('+ dd');
     assert.equal(await sockets.evaluate(el=>el.firstChild.textContent),'Look for these sockets on the left edge of your character portrait in the passive tree. You can’t put Unique Jewels in them. Jewel Socket effect modifiers and jewel radius effects don’t apply.');
     assert.equal(await sockets.getByRole('link',{name:'Sinister Socket rules ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Sinister_Jewel_Sockets');
     assert.doesNotMatch(await body.innerText(),/Recover Mana equal to|Only Runes fit|Defend with 200%/i,id);
    }else assert.doesNotMatch(await body.innerText(),/Sinister Jewel sockets|Recover Mana equal to|Only Runes fit|Defend with 200%/i,id);
   }
   await page.goto(base+'#item='+encodeURIComponent('unique:grand-spectrum:regular'));
   const neighbor=page.getByRole('region',{name:'Grand Spectrum item details',exact:true}).locator('[aria-live="polite"]');
   await neighbor.getByText('Jewel limit',{exact:true}).waitFor();
   assert.equal(await neighbor.getByText('Sinister Jewel Sockets',{exact:true}).count(),0);
   assert.doesNotMatch(await neighbor.innerText(),/left edge of your character portrait/);
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS',engine,'selected 1.0 Unique rolls, separate official evidence and exact identity holds');
})().catch(e=>{console.error(e);process.exitCode=1;});
