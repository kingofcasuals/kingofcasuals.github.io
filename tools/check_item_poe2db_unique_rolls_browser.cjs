'use strict';
const assert=require('node:assert/strict');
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
   const official=await open('headhunter','Headhunter');
   assert.equal(await official.locator('[data-unique-roll-source]').count(),0);
   await official.getByText(/\+10–20 Strength/).first().waitFor();
   const hold=await open('the-sands-of-time','The Sands of Time');
   assert.equal(await hold.locator('[data-unique-roll-source]').count(),0);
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
    await rolls.getByText(line,{exact:true}).waitFor();
    assert.equal(await rolls.count(),1);
    assert.equal(await body.locator('a[href="https://poe2db.tw/us/'+slug+'"]').count(),1);
    assert.equal(await rolls.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.match(await body.innerText(),context);
    assert.doesNotMatch(await body.innerText(),/Not verified for 1\.0|Database lookup only/);
    if(key==='original-sin')assert.match(await body.locator('.item-decision').innerText(),/Chaos Resistance of Enemies in your Presence is 0[\s\S]*Existing copies are unaffected/);
    if(key==='liminal-coil')assert.doesNotMatch(await rolls.innerText(),/Spell Damage|43–53|71–113/i);
    if(key==='vow-of-noama')assert.equal(await rolls.locator('[data-item-card-reference]').count(),1);
    if(key==='the-black-insignia'||key==='rite-of-passage'){
     assert.match(await body.innerText(),/From the 1\.0[\s\S]*Selected 1\.0 rolls[\s\S]*Older 0\.5\.5 item sources/);
     assert.equal(await body.locator('a[href*="exiledb.com/uniques/"], a[href*="pathofmuffins.com/uniques/"]').count(),2);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const [key,name,slug,grant,effects] of [
    ["belmund-s-bane","Belmund's Bane","Belmunds_Bane","Level 14 Batwing Brume",["Projectile Attacks Chain once more.","Each hit with this weapon Impales 5 times.","Extracting Impales restores 1% of the extracted damage as Life over 4 seconds.","Enemies you extract Impales from can never recover Life."]],
    ["sable-edge","Sable Edge","Sable_Edge","Level 15 Feasting Blade",["Bleeding you inflict deals damage 100% faster.","25% increased Attack Speed while Leeching.","Life Leech continues when your unreserved Life is full."]]
   ]){
    const pane=await open(key,name),body=pane.locator('[aria-live="polite"]');
    const note=body.locator('[data-unique-use]'),ranges=body.locator('[data-unique-roll-source]');
    const href='https://poe2db.tw/us/'+slug;
    assert.equal(await note.getByRole('link').getAttribute('href'),href);
    assert.equal(await body.locator('a[href="'+href+'"]').count(),1);
    assert.equal(await note.locator('p').innerText(),'Grants '+grant+'.');
    assert.deepEqual(await note.locator('li').allTextContents(),effects);
    assert.equal(await ranges.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name).replaceAll("'",'%27'));
    assert.doesNotMatch(await ranges.innerText(),/Grants Level|Impale|Bleeding/);
    assert.doesNotMatch(await note.innerText(),/Critical Hit|GGG|obtainable|drop level/i);
    if(key==='belmund-s-bane')assert.match(await ranges.innerText(),/Critical Hit Chance \+5–7\.5%/);
    else assert.equal(await note.locator('[data-item-card-reference]').count(),1);
   }
   const rework=await open('the-fallen-formation','The Fallen Formation');
   const formation=rework.locator('[data-unique-roll-source]');
   assert.equal(await formation.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/The_Fallen_Formation');
   assert.equal(await formation.locator('p').innerText(),'+60 Spirit. Grants Enduring Legacy.');
   assert.deepEqual(await formation.locator('ul > li').allTextContents(),["Cooldown recovery rate: 15–20% increased","Armour and Evasion: 90–125% increased","Life regenerated per second: 8–12","Strength and Dexterity +10–20 (one roll for both)"]);
   const choices=formation.getByRole('heading',{name:'Allies in your Presence get one of these three bonuses',exact:true}).locator('+ ol');
   assert.deepEqual(await choices.locator('li').allTextContents(),[
    "Regenerate 2–4% of your maximum Life and 2–4% of your maximum Mana each second.",
    "Gain 15–25% of the total Armour and 15–25% of the total Evasion on your equipped Armour items.",
    "Gain added Attack Damage equal to 10–15% of your main-hand weapon’s damage."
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
    const body=page.getByRole('region',{name:name+' item details',exact:true}).locator('[aria-live="polite"]');
    const normal=body.locator('[data-unique-use]'),special=body.locator('[data-reviewed-properties]');
    await normal.waitFor();
    const href='https://poe2db.tw/us/'+slug;
    assert.equal(await normal.getAttribute('data-unique-use'),href,name);
    assert.equal(await normal.getByRole('link').getAttribute('href'),href,name);
    assert.equal(await body.locator('a[href="'+href+'"]').count(),1,name);
    assert.match(await normal.innerText(),/^Normal Charm use · 1\.0 · PoE2DB/);
    assert.deepEqual(await normal.locator('dl > *').allTextContents(),effect?['Trigger',trigger,'On use',effect]:['Trigger',trigger],name);
    assert.deepEqual(await special.locator('dl > *').allTextContents(),['Wildwood Empowerment with Pragmatism',alternative],name);
    assert.doesNotMatch(await normal.innerText(),/Pragmatism|Wildwood|From the 1\.0 game files|Read official source|drop level/i);
    assert.equal(await body.locator('[data-unique-roll-source]').count(),roll?1:0,name);
    assert.deepEqual(await normal.locator('li').allTextContents(),roll?[roll]:[],name);
    if(key==='arakaali-s-gift'){
     const life=body.getByText(/On use, recover Life equal to 40–60% of the Mana Flask/).first();
     assert.ok((await life.getByRole('link').getAttribute('href')).startsWith('https://pathofexile2.com/community/post/683'));
     assert.match(await body.innerText(),/A Divine Orb can update the roll on older copies/);
     assert.doesNotMatch(await normal.innerText(),/40–60%|Divine Orb|recover Life/i);
    }
    if(key==='rite-of-passage')assert.doesNotMatch(await normal.innerText(),/random|Cat|every 20 seconds/i);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const [key,name,slug,property] of [
    ["seven-league-step","Seven-League Step","Seven-League_Step","Featherweight Boots · Requires level 1 · 40% increased Movement Speed."],
    ["runeseeker-s-call","Runeseeker's Call","Runeseekers_Call","Only Runes fit in this wand."]
   ]){
    const pane=await open(key,name),note=pane.locator('[data-unique-use]');
    assert.equal(await note.locator('p').innerText(),property);
    assert.equal(await note.locator('[data-item-card-reference]').getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.equal(await pane.locator('[data-unique-roll-source]').count(),0);
    assert.doesNotMatch(await note.innerText(),/Read official source|GGG|rolls|drops/i);
    if(key==='seven-league-step')assert.match(await pane.innerText(),/GGG announced this Unique in 1\.0\. Read official source/);
    else assert.match(await pane.innerText(),/100% increased Effect of Socketed Runes[\s\S]*394–592[\s\S]*245–368/);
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
    assert.doesNotMatch(await body.innerText(),/Sinister Jewel sockets|Recover Mana equal to|Only Runes fit|Defend with 200%/i,id);
   }
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS',engine,'selected 1.0 Unique rolls, separate official evidence and exact identity holds');
})().catch(e=>{console.error(e);process.exitCode=1;});
