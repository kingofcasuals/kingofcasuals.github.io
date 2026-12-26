'use strict';
const {assertReviewedArmourProjection}=require('./assert-reviewed-armour-projection.cjs');
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),site=new URL('/',process.argv[2]).href;
const data={census:[
 {"id":"unique:apron-of-emiran:regular","name":"Apron of Emiran","ranges":["Dexterity +10–20"],"poe2db":"https://poe2db.tw/us/Apron_of_Emiran","group":"direct"},
 {"id":"unique:atziri-s-splendour:regular","name":"Atziri's Splendour","ranges":[["Armour, Evasion and Energy Shield","80–120% increased"]],"poe2db":"https://poe2db.tw/us/Atziris_Splendour","group":"reviewed"},
 {"id":"unique:bristleboar:regular","name":"Bristleboar","ranges":["Maximum Life +40–60"],"poe2db":"https://poe2db.tw/us/Bristleboar","group":"direct"},
 {"id":"unique:decree-of-loyalty:regular","name":"Decree of Loyalty","ranges":["Strength and Intelligence +15–25","Maximum Chaos Resistance +1–5%","Defend with 150–200% of Armour while you have Energy Shield"],"poe2db":"https://poe2db.tw/us/Decree_of_Loyalty","group":"direct"},
 {"id":"unique:doryani-s-prototype:regular","name":"Doryani's Prototype","ranges":["Armour and Evasion: 50–100% increased","Maximum Life +60–80"],"poe2db":"https://poe2db.tw/us/Doryanis_Prototype","group":"direct"},
 {"id":"unique:enfolding-dawn:regular","name":"Enfolding Dawn","ranges":["Armour and Energy Shield: 50–100% increased"],"poe2db":"https://poe2db.tw/us/Enfolding_Dawn","group":"direct"},
 {"id":"unique:forgotten-warden:regular","name":"Forgotten Warden","ranges":["Deflection Rating +70–100 per 50 missing Energy Shield","Dexterity +20–30","Companions have 30–50% increased maximum Life","10–15% of damage from Deflected Hits is taken from a damageable Companion’s Life before yours"],"poe2db":"https://poe2db.tw/us/Forgotten_Warden","group":"direct"},
 {"id":"unique:foxshade:regular","name":"Foxshade","ranges":["Dexterity +20–30"],"poe2db":"https://poe2db.tw/us/Foxshade","group":"direct"},
 {"id":"unique:gloomform:regular","name":"Gloomform","ranges":["Dexterity +10–20","Fire Resistance +10–20%"],"poe2db":"https://poe2db.tw/us/Gloomform","group":"direct"},
 {"id":"unique:icetomb:regular","name":"Icetomb","ranges":["Strength +20–30","Intelligence +20–30"],"poe2db":"https://poe2db.tw/us/Icetomb","group":"direct"},
 {"id":"unique:lightning-coil:regular","name":"Lightning Coil","ranges":[["Lightning Resistance","−40% to −30%"]],"poe2db":"https://poe2db.tw/us/Lightning_Coil","group":"reviewed"},
 {"id":"unique:pragmatism:regular","name":"Pragmatism","ranges":["All Elemental Resistances +10–20%"],"poe2db":"https://poe2db.tw/us/Pragmatism","group":"direct"},
 {"id":"unique:quatl-s-molt:regular","name":"Quatl's Molt","ranges":["Evasion Rating: 60–80% increased","Gain Deflection Rating equal to 40–60% of Evasion Rating","Maximum Life +60–80","Life regeneration per second: 10–20"],"poe2db":"https://poe2db.tw/us/Quatls_Molt","group":"direct"},
 {"id":"unique:queen-of-the-forest:regular","name":"Queen of the Forest","ranges":[["Fire Resistance","−15% to −10%"]],"poe2db":"https://poe2db.tw/us/Queen_of_the_Forest","group":"reviewed"},
 {"id":"unique:redflare-conduit:regular","name":"Redflare Conduit","ranges":["Maximum Mana +50–70","Lightning Resistance +20–30%"],"poe2db":"https://poe2db.tw/us/Redflare_Conduit","group":"direct"},
 {"id":"unique:reverie:regular","name":"Reverie","ranges":["Armour and Energy Shield: 100–150% increased","Chaos Resistance +17–23%"],"poe2db":"https://poe2db.tw/us/Reverie","group":"direct"},
 {"id":"unique:temporalis:regular","name":"Temporalis","ranges":[["Skill cooldown","−2 to −1 seconds"]],"poe2db":"https://poe2db.tw/us/Temporalis","group":"reviewed"},
 {"id":"unique:the-barrow-dweller:regular","name":"The Barrow Dweller","ranges":[["Fire Resistance","−20% to −10%"]],"poe2db":"https://poe2db.tw/us/The_Barrow_Dweller","group":"reviewed"},
 {"id":"unique:the-brass-dome:regular","name":"The Brass Dome","ranges":["Allies in your Presence gain 10–15% of this item’s Armour","Armour: 500–600% increased","Stun Threshold +200–300"],"poe2db":"https://poe2db.tw/us/The_Brass_Dome","group":"direct"},
 {"id":"unique:the-mutable-star:regular","name":"The Mutable Star","ranges":["Armour and Energy Shield: 100–150% increased","Energy Shield Recharge Rate: 50–100% increased","Life regeneration per second: 25–35","Duration of Bleeding on you: 30–50% reduced","Ignite duration on you: 30–50% reduced"],"poe2db":"https://poe2db.tw/us/The_Mutable_Star","group":"direct"},
 {"id":"unique:briskwrap:regular","name":"Briskwrap"},
 {"id":"unique:dustbloom:regular","name":"Dustbloom"},
 {"id":"unique:the-biting-gale:regular","name":"The Biting Gale"},
 {"id":"unique:the-sands-of-time:regular","name":"The Sands of Time"},
 {"id":"unique:zerphi-s-serape:regular","name":"Zerphi's Serape"}
]};
const all=data.census.filter(row=>row.ranges);
const controls=['The Sands of Time',"Zerphi's Serape",'Briskwrap','Dustbloom','The Biting Gale'];
(async()=>{const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(13000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  
  for(const item of [...all,...data.census.filter(x=>controls.includes(x.name))]){
   await p.goto(site+'#item='+encodeURIComponent(item.id));
   const root=p.getByRole('region',{name:item.name+' item details',exact:true});
   const d=root.locator('[aria-live="polite"]');
   await d.locator('a[href^="http"]').first().waitFor({state:'attached'});
   const group=d.locator('[data-unique-roll-source]');
   const expected=item.ranges?.map(r=>Array.isArray(r)?r.join(': '):r);
   const unprojected=await assertReviewedArmourProjection(A,d,item,expected);

   if(unprojected?.length)await group.getByText(unprojected[0],{exact:true}).waitFor();
   const shown=await group.locator('li').allTextContents();
   if(unprojected?.length){
    A.equal(await group.count(),1,item.name);
    const rollHeading=group.getByRole('heading',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}).or(
      group.getByRole('heading',{name:'Selected 1.0 rolls · View '+item.name+' on PoE2DB ↗',exact:true}));
    const rollLink=rollHeading.getByRole('link');
    await rollLink.waitFor();
    A.equal(await rollLink.count(),1,item.name+' roll citation');
    A.equal(await rollLink.getAttribute('href'),item.poe2db,item.name);
    if(item.group==='direct')A.deepEqual(shown,unprojected,item.name);
    else A.deepEqual(shown.slice(-unprojected.length),unprojected,item.name);
   }
   const decreeNote=d.locator('[data-decree-es-condition]');
   if(item.id==='unique:decree-of-loyalty:regular'){
    await decreeNote.waitFor();
    A.equal(await decreeNote.count(),1);
    A.equal(await decreeNote.innerText(),'If your Energy Shield runs out, this Armour bonus stops applying.');
    A.match(await d.locator('[data-current-armour-next]').innerText(),/Damage over Time cannot bypass your Energy Shield/);
   }else A.equal(await decreeNote.count(),0);
   if(item.id==='unique:temporalis:regular'){
    const acquisition=d.locator('[data-item-acquisition]');
    const link=acquisition.getByRole('link',{name:'PoE2DB ↗',exact:true});
    await d.getByRole('heading',{name:'How to get it',exact:true}).waitFor();
    await link.waitFor();
    A.equal(await acquisition.count(),1);
    A.equal(await acquisition.innerText(),'Trial of the Sekhemas: Can drop from Zarokh, the Temporal with The Last Flame applied. PoE2DB ↗');
    A.equal(await link.count(),1);
    A.equal(await link.getAttribute('href'),'https://poe2db.tw/us/Temporalis#:~:text=Dropped%20by');
   }
   if(item.name==='The Sands of Time'){
    A.equal(await group.count(),0);A.match(await d.innerText(),/Sand Blink has 3 cooldown uses/);
    const sceptre=d.locator('[data-sands-sceptre-reference="1.0.1"]');
    await sceptre.waitFor();
    A.equal(await sceptre.count(),1);
    A.equal(await sceptre.getByRole('heading',{name:'Same name: Chronal Sceptre · 1.0.1 community data',exact:true}).count(),1);
    A.deepEqual(await sceptre.locator('[data-sands-sceptre-stats] li').allTextContents(),["Grants Transience.","Grants Suspend in Time.","70% reduced Spirit.","4–6% increased Cast Speed for each different non-instant Spell cast Recently.","3–4% increased Mana Regeneration Rate per 10 Reserved Spirit.","10% increased Spell Damage per 10 Unreserved Spirit.","Triggers Suspend in Time when you cast a Spell."]);
    A.match(await sceptre.locator('[data-sands-no-armour-art]').innerText(),/No exact armour artwork is confirmed/);
    A.deepEqual(await sceptre.locator('a').evaluateAll(xs=>xs.map(a=>a.getAttribute('href'))),[
     'https://vaal.tools/uniques/the_sands_of_time/','https://poe2db.tw/us/The_Sands_of_Time','https://exilenexus.com/poe2/uniques/the-sands-of-time','#item=unique%3Asands-of-silk%3Aregular'
    ]);
    A.doesNotMatch(await sceptre.locator('[data-sands-sceptre-stats]').innerText(),/Sand Blink|Level|1–20|30 Spirit|100 Spirit|Requires|drop/);
    A.equal(await d.locator('a[href$="/The_Sands_of_Time"]').count(),1);
    A.equal(await p.locator('[data-item-card-art="unique:the-sands-of-time:regular"]').count(),0);
    A.equal(await root.locator('.item-catalogue-art img, .item-catalogue-art iframe').count(),0);
    A.equal(await d.locator('[data-current-item-reference],[data-item-acquisition]').count(),0);
    A.match(await d.innerText(),/1[.]0 body-armour patch note: Sand Blink has 3 cooldown uses/);
   }
   const zerphi=d.locator('[data-zerphi101="1.0.1"]');
   if(item.name==="Zerphi's Serape"){
    await zerphi.waitFor();
    A.equal(await zerphi.count(),1);
    A.deepEqual(await zerphi.locator('p').allTextContents(),[
     'Gain 1 Tailwind when you enter Stealth.','Lose 1% of maximum Life per second while you have a Soul.',
     'Vaal Tools · 1.0.1 item data ↗ · PoE2DB · item data ↗']);
    A.deepEqual(await zerphi.locator('a').evaluateAll(xs=>xs.map(a=>a.href)),[
     'https://vaal.tools/uniques/zerphi_s_serape/','https://poe2db.tw/us/Zerphis_Serape']);
    A.equal(await group.count(),0);
    A.match(await d.innerText(),/Existing copies are unaffected by the 1[.]0 rework[.]/);
    A.match(await d.innerText(),/Requires level 65 on the Torment Jacket base/);
    const base101=d.locator('[data-current-regular-armour-base101="1.0.1"]');await base101.waitFor();
    A.equal(await base101.count(),1);
    A.equal(await base101.locator('h4').innerText(),'1.0.1 base defences · Reckoner Jacket');
    const visibleBaseText=await base101.innerText(),fullText=await d.innerText();
    A.ok(fullText.includes(visibleBaseText));
    A.doesNotMatch(fullText.replace(visibleBaseText,''),/Reckoner Jacket/);
    A.equal(await d.locator('[data-sands-sceptre-reference]').count(),0);
   }
   if(item.name!=="Zerphi's Serape")A.equal(await zerphi.count(),0);
   if(item.name==='Apron of Emiran')A.doesNotMatch(shown.join(' '),/Bleeding|40–60/);
   if(item.name==='The Mutable Star'){
    A.doesNotMatch(shown.join(' '),/per 1%|Defend against Hits|effective Armour/);
    A.match(await d.innerText(),/no longer gives too much effective Armour/);
   }
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),item.name);
  }
  for(const [id,name] of [['base:chronal-sceptre:regular','Chronal Sceptre'],['unique:sands-of-silk:regular','Sands of Silk']]){
   await p.goto(site+'#item='+encodeURIComponent(id));
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
   A.equal(await pane.locator('[data-sands-sceptre-reference]').count(),0,id);
   A.doesNotMatch(await pane.innerText(),/70% reduced Spirit|10% increased Spell Damage per 10 Unreserved Spirit/,id);
  }
  await p.goto(site+'#item='+encodeURIComponent('base:ancient-mail:regular'));
  const ordinary=p.getByRole('region',{name:'Ancient Mail item details',exact:true});
  await ordinary.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
  const baseArmour=ordinary.locator('[data-reviewed-properties]').getByText('Armour',{exact:true}).locator('+ dd');
  await baseArmour.waitFor();A.match(await baseArmour.innerText(),/^273/);
  A.equal(await ordinary.locator('[data-decree-es-condition]').count(),0);
  A.doesNotMatch(await ordinary.innerText(),/Energy Shield runs out/);
  for(const [key,name,baseKey,baseName,slug,copy] of [
   ['the-biting-gale','The Biting Gale','full-plate','Full Plate','the_biting_gale',/only guarantees Deflection while you have an Endurance Charge.*still damages you costs one charge/],
   ['briskwrap','Briskwrap','rhoahide-coat','Rhoahide Coat','briskwrap',/Stay near a corpse to get the flask charges.*Frenzy Charge is only a chance/],
   ['edyrn-s-tusks',"Edyrn's Tusks",'iron-cuirass','Iron Cuirass','edyrn_s_tusks',/Sprint to get Heavy Stun protection.*protection stops when you stop Sprinting/],
  ]){
   await p.goto(site+'#item='+encodeURIComponent('unique:'+key+':regular'));
   const named=p.getByRole('region',{name:name+' item details',exact:true});
   const note=named.locator('[data-current-armour-next] [data-named-armour-condition="'+slug+'"]');
   await note.waitFor();
   A.equal(await note.count(),1);
   A.match(await note.innerText(),copy);
   A.equal(await note.getByRole('link',{name:'1.0.0c item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+slug+'/');
   await p.goto(site+'#item='+encodeURIComponent('base:'+baseKey+':regular'));
   const plain=p.getByRole('region',{name:baseName+' item details',exact:true});
   await plain.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   A.equal(await plain.locator('[data-named-armour-condition]').count(),0);
   A.doesNotMatch(await plain.innerText(),copy);
  }
  // Exact named current skill effects stay outside older 1.0.0b tooltip and official 1.0 policy, with no ordinary/upgrade transfer.
  for(const [key,name,slug,skill,copy,vaal,db,baseKey,baseName,policy,official] of [
   ["titanrot-cataphract","Titanrot Cataphract","stone-ward","Stone Ward","While active, Stone Ward stores 30% of Physical damage prevented from Hits, up to its skill-level cap. Use it to gain that much Guard for 6 seconds before modifiers. It cannot store more damage while its own Guard is active.","https://vaal.tools/skills/stone_ward/","https://poe2db.tw/us/Stone_Ward","maraketh-cuirass","Maraketh Cuirass","Existing copies are unaffected by these changes.","https://pathofexile2.com/community/post/683#unique-items:~:text=Reworked%20Unique%20item%3A%20Titanrot%20Cataphract"],
   ["icetomb","Icetomb","arctic-tomb","Arctic Tomb","When an enemy hits you while the Arctic Tomb barrier has stages, it spends all stages to trigger Arctic Force. The blast has a 1.6-metre base radius, 50% more area of effect per stage lost, 100% more Chill magnitude and 100% more Freeze buildup.","https://vaal.tools/skills/arctic_tomb/","https://poe2db.tw/us/Arctic_Tomb","mail-vestments","Mail Vestments","A Divine Orb can update Cold Resistance on older copies. It does not grant Arctic Tomb, remove the old Thorns modifier, or apply the new defence and Mana changes.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Icetomb"],
   ["quatl-s-molt","Quatl's Molt","serpent-bearer","Serpent Bearer","When you stop sprinting while Serpent Bearer is active, it releases the stored Venom as an area hit. Its base Physical damage equals the stored Venom. It has 100% chance to Poison on Hit (Necrotic Poison), a 1.5-metre base radius and up to 600% more area of effect from stored Venom.","https://vaal.tools/skills/serpent_bearer/","https://poe2db.tw/us/Serpent_Bearer","serpentscale-coat","Serpentscale Coat","A Divine Orb can update Chaos Resistance on existing copies, but cannot grant Serpent Bearer.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Quatl%27s%20Molt"],
   ["ashrend","Ashrend","oaksworn-flame","Oaksworn Flame","While Oaksworn Flame is active, stand on an Oaksworn Path for extra Fire damage. Paths have a 1.6-metre base radius, disappear after 4 seconds standing on them and reappear 8 seconds later.","https://vaal.tools/skills/oaksworn_flame/","https://poe2db.tw/us/Oaksworn_Flame","pathfinder-coat","Pathfinder Coat","Existing copies cannot gain this change.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Ashrend"],
  ]){
   const id='unique:'+key+':regular',sel='[data-current-armour-granted-skill101="'+slug+'"]';
   await p.goto(site+'#item='+encodeURIComponent(id));
   const named=p.locator('[id="item-panel-'+id+'"]'),note=named.locator(sel);
   await note.waitFor({state:'visible'});
   A.equal(await note.count(),1,id);
   A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),copy+' Vaal Tools 1.0.1 ↗ PoE2DB ↗',id);
   A.deepEqual(await note.locator('a').evaluateAll(xs=>xs.map(x=>[x.getAttribute('href'),x.getAttribute('target'),x.getAttribute('rel')])),[[vaal,'_blank','noopener noreferrer'],[db,'_blank','noopener noreferrer']],id);
   const older=named.locator('[data-current-armour-next]'),history=named.locator('[data-item-official-changes]');
   A.equal(await older.count(),1,id);A.equal(await history.count(),1,id);
   A.equal(await older.getByText('Grants Skill: '+skill,{exact:true}).count(),1,id);
   A.equal(await older.locator(sel).count(),0,id);A.equal(await history.locator(sel).count(),0,id);
   A.ok((await history.innerText()).includes(policy),id+' original copy policy');
   const citations=history.locator('a[href="'+official+'"]');
   A.ok(await citations.count()>0,id+' original patch source');
   if(key==='icetomb')A.equal(await citations.count(),1,id+' old shared source remains deduplicated');
   A.ok(await note.evaluate(x=>x.scrollWidth<=x.clientWidth+1),id+' no note overflow');
   const upgraded='unique:'+key+':runemastered';
   await p.goto(site+'#item='+encodeURIComponent(upgraded));
   const rm=p.locator('[id="item-panel-'+upgraded+'"]');
   await rm.locator('[data-current-named-upgrade]').waitFor({state:'visible'});
   A.equal(await rm.locator('[data-current-armour-granted-skill101]').count(),0,upgraded);
   A.ok(!(await rm.innerText()).includes(copy),upgraded);
   const plainId='base:'+baseKey+':regular';
   await p.goto(site+'#item='+encodeURIComponent(plainId));
   const plain=p.getByRole('region',{name:baseName+' item details',exact:true});
   await plain.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   A.equal(await plain.locator('[data-current-armour-granted-skill101]').count(),0,plainId);
   A.ok(!(await plain.innerText()).includes(copy),plainId);
  }
  // Four further exact current skill mechanics. Earlier tooltip, official policy and named upgrades stay distinct.
  for(const [key,name,slug,skill,copy,vaal,db,baseKey,baseName,lane,itemSource,policy,official,baseVals] of [
   ["apron-of-emiran","Apron of Emiran","guillotine","Guillotine","Guillotine falls after 2.5 seconds, hits in a 2.2-metre base radius and cannot be evaded. It inflicts Bleeding, and a killing blow with Guillotine has a 5% chance per enemy Power to grant Executioner for 20 seconds.","https://vaal.tools/skills/guillotine/","https://poe2db.tw/us/Guillotine","hermit-garb","Hermit Garb","next","https://vaal.tools/uniques/apron_of_emiran/","A Divine Orb can update the defence roll on older copies; the new Life and skill are separate changes.","https://pathofexile2.com/community/post/683#:~:text=Apron%20of%20Emiran",["16","16"]],
   ["beetlebite","Beetlebite","beetle-swarm","Beetle Swarm","While active, Beetle Swarm creates a Beetle every 2 seconds and consumes corpses in your Presence every 1.2 seconds to summon 2 Beetles per corpse. Cooldown Recovery Rate speeds up both.","https://vaal.tools/skills/beetle_swarm/","https://poe2db.tw/us/Beetle_Swarm","threaded-shoes","Threaded Shoes","coexist","https://vaal.tools/uniques/beetlebite/","Drops in Act 2, no longer from the King in the Mists.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Beetlebite",["14","14","35","15"]],
   ["birth-of-fury","Birth of Fury","flamewalker","Flamewalker","Flamewalker Ignites spread to other enemies that stay within 2 metres for 0.5 seconds.","https://vaal.tools/skills/flamewalker/","https://poe2db.tw/us/Flamewalker","stone-greaves","Stone Greaves","next","https://vaal.tools/uniques/birth_of_fury/","Existing copies cannot gain these changes.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Birth%20of%20Fury",["133"]],
   ["idle-hands","Idle Hands","idle-hands","Idle Hands","Each spell your Puppets could cast gives 20% more Puppet frequency. Cooldown Recovery Rate also makes Puppets appear more often. Gain 3% increased Skill Speed per different spell your Puppets cast in the past 20 seconds.","https://vaal.tools/skills/idle_hands/","https://poe2db.tw/us/Idle_Hands","sectioned-bracers","Sectioned Bracers","next","https://vaal.tools/uniques/idle_hands/","Idle Hands; Puppets cast eligible non-Channelling, non-Buff damaging Spells with no cooldown from your first valid Weapon Set. Different Spells build stacking Skill Speed.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Idle%20Hands",["68"]],
  ]){
   const id='unique:'+key+':regular',sel='[data-current-armour-granted-skill101="'+slug+'"]';
   await p.goto(site+'#item='+encodeURIComponent(id));
   const named=p.locator('[id="item-panel-'+id+'"]'),note=named.locator(sel);
   await note.waitFor({state:'visible'});A.equal(await note.count(),1,id);
   A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),copy+' Vaal Tools 1.0.1 ↗ PoE2DB ↗',id);
   A.deepEqual(await note.locator('a').evaluateAll(xs=>xs.map(x=>[x.getAttribute('href'),x.getAttribute('target'),x.getAttribute('rel')])),[[vaal,'_blank','noopener noreferrer'],[db,'_blank','noopener noreferrer']],id);
   const older=named.locator(lane==='coexist'?'[data-current-armour-coexist]':'[data-current-armour-next]');
   await older.waitFor({state:'visible'});A.equal(await older.count(),1,id);
   A.equal(await older.getByText('Grants Skill: '+skill,{exact:true}).count(),1,id);
   A.equal(await older.getByRole('link',{name:'Item tooltip (1.0.0b) ↗',exact:true}).getAttribute('href'),itemSource,id);
   A.equal(await older.locator('[data-current-armour-granted-skill101]').count(),0,id);
   const history=named.locator('[data-item-official-changes]');
   A.equal(await history.count(),1,id);
   A.equal(await history.locator('[data-current-armour-granted-skill101]').count(),0,id);
   A.ok(await history.locator('a[href="'+official+'"]').count()>0,id+' original official link');
   A.ok((await named.innerText()).includes(policy),id+' original policy or availability');
   if(key==='beetlebite')A.match(await history.innerText(),/Thorns/);
   if(key==='idle-hands'){
    A.match(await older.innerText(),/You count as on Full Mana while at 90% of maximum Mana or above/);
    A.match(await older.innerText(),/12% increased Skill Speed while on Full Mana/);
   }
   A.ok(await note.evaluate(x=>x.scrollWidth<=x.clientWidth+1),id+' no note overflow');
   const upgraded='unique:'+key+':runemastered';
   await p.goto(site+'#item='+encodeURIComponent(upgraded));
   const rm=p.locator('[id="item-panel-'+upgraded+'"]'),recipe=rm.locator('[data-current-named-upgrade]');
   await recipe.waitFor({state:'visible'});A.equal(await recipe.count(),1,upgraded);
   A.equal(await recipe.locator('h4').innerText(),'Upgrade recipe · 1.0.1',upgraded);
   A.equal(await recipe.getByRole('link',{name:'Game-file recipe ↗',exact:true}).getAttribute('href'),itemSource,upgraded);
   A.equal(await rm.locator('[data-current-armour-granted-skill101]').count(),0,upgraded);
   A.ok(!(await rm.innerText()).includes(copy),upgraded);
   const baseId='base:'+baseKey+':regular';
   await p.goto(site+'#item='+encodeURIComponent(baseId));
   const plain=p.locator('[id="item-panel-'+baseId+'"]'),review=plain.locator('[data-reviewed-properties]');
   await review.waitFor({state:'visible'});A.equal(await review.count(),1,baseId);
   A.deepEqual(await review.locator('dd').evaluateAll(es=>es.map(e=>e.firstChild.textContent.trim())),baseVals,baseId);
   A.equal(await plain.locator('[data-current-armour-granted-skill101]').count(),0,baseId);
   A.ok(!(await plain.innerText()).includes(copy),baseId);
  }
  // Skill-level examples on the exact three regular boots only.
  for(const [key,name,skill,slug,attr,copy,itemSource,official,baseKey,baseVals,vaal,db,policy] of [
   ["obern-s-bastion", "Obern's Bastion", "Bastion of Light", "bastion_of_light", "data-obern-buff-duration", "The Consecrated Ground has a 2-metre base radius. At skill levels 1 and 20, the buff grants 4 and 21.5 Life Regeneration per second respectively, and 11% and 30% increased Movement Speed.", "https://vaal.tools/uniques/obern_s_bastion/", "https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Obern%27s%20Bastion", "stacked-sabatons", ["73", "65"], "https://vaal.tools/skills/bastion_of_light/", "https://poe2db.tw/us/Bastion_of_Light", "Stand still to charge Bastion of Light."],
   ["powertread", "Powertread", "Power Leylines", "power_leylines", "data-named-power-leylines", "Each leyline has a 1.6-metre base radius. At skill levels 1 and 20, stand on it for 1 and 0.7 seconds respectively to gain a Power Charge.", "https://vaal.tools/uniques/powertread/", "https://pathofexile2.com/community/post/683#:~:text=Powertread", "hunting-shoes", ["65", "22"], "https://vaal.tools/skills/power_leylines/#:~:text=Standing%20over", "https://poe2db.tw/us/Power_Leylines#:~:text=Standing%20over", "Older copies do not get this change."],
   ["nightwalker", "Nightwalker", "Shadowstep", "shadowstep", "data-named-nightwalker-shadowstep", "Using Shadowstep while you have Stealth speeds up cooldown recovery. At skill level 1, its base cooldown is 6 seconds, distance 4 metres, and Stealth grants 25% increased cooldown recovery speed. At skill level 20, those values are 4 seconds, 4.9 metres and 100%.", "https://vaal.tools/uniques/nightwalker/", "https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Nightwalker", "frayed-shoes", ["15", "10"], "https://vaal.tools/skills/shadowstep/#:~:text=While%20active", "https://poe2db.tw/us/Shadowstep#:~:text=While%20active", "GGG announced this Unique in 1.0."]
  ]){
   const id='unique:'+key+':regular',sel='[data-boot-grant-example101="'+slug+'"]';
   await p.goto(site+'#item='+encodeURIComponent(id));
   const named=p.locator('[id="item-panel-'+id+'"]'),example=named.locator(sel),old=named.locator('[data-current-armour-next]');
   await example.waitFor({state:'visible'});A.equal(await example.count(),1,id);
   A.equal((await example.innerText()).trim(),'1.0.1 skill: '+copy,id);
   A.equal(await old.count(),1,id);A.equal(await old.getByText('Grants Skill: '+skill,{exact:true}).count(),1,id);
   A.equal(await old.getByRole('link',{name:'Item tooltip (1.0.0b) ↗',exact:true}).getAttribute('href'),itemSource,id);
   const previous=old.locator('['+attr+']');
   A.equal(await previous.count(),1,id);
   A.equal(await previous.locator(sel).count(),1,id);
   A.deepEqual(await previous.locator('a').evaluateAll(xs=>xs.map(x=>[x.getAttribute('href'),x.getAttribute('target'),x.getAttribute('rel')])),[[vaal,'_blank','noopener noreferrer'],[db,'_blank','noopener noreferrer']],id);
   const history=named.locator('[data-item-official-changes]');
   A.equal(await history.count(),1,id);A.equal(await history.locator(sel).count(),0,id);
   A.ok(await history.locator('a[href="'+official+'"]').count()>0,id+' original official link');
   if(key==='powertread')A.ok((await named.innerText()).includes(policy),id+' original policy');
   if(key==='obern-s-bastion')A.match(await previous.innerText(),/Bastion of Light buff lasts 8 seconds before duration modifiers/);
   if(key==='powertread')A.match(await previous.innerText(),/stand on a leyline until it dissipates to gain one Power Charge.*6 seconds/);
   if(key==='nightwalker')A.match(await previous.innerText(),/active.*replaces your dodge roll.*teleport.*Shade/);
   const upgraded='unique:'+key+':runemastered';
   await p.goto(site+'#item='+encodeURIComponent(upgraded));
   const rm=p.locator('[id="item-panel-'+upgraded+'"]'),recipe=rm.locator('[data-current-named-upgrade]');
   await recipe.waitFor({state:'visible'});A.equal(await recipe.count(),1,upgraded);
   A.equal(await recipe.locator('h4').innerText(),'Upgrade recipe · 1.0.1',upgraded);
   A.equal(await recipe.getByRole('link',{name:'Game-file recipe ↗',exact:true}).getAttribute('href'),itemSource,upgraded);
   A.equal(await rm.locator('[data-boot-grant-example101]').count(),0,upgraded);
   const baseId='base:'+baseKey+':regular';
   await p.goto(site+'#item='+encodeURIComponent(baseId));
   const plain=p.locator('[id="item-panel-'+baseId+'"]'),review=plain.locator('[data-reviewed-properties]');
   await review.waitFor({state:'visible'});A.equal(await review.count(),1,baseId);
   A.deepEqual(await review.locator('dd').evaluateAll(es=>es.map(e=>e.firstChild.textContent.trim())),baseVals,baseId);
   A.equal(await plain.locator('[data-boot-grant-example101]').count(),0,baseId);
  }
  // Three regular named skill mechanics: exact current example, prior profile, history and variant controls.
  for(const [key,name,skill,slug,attr,copy,itemSource,official,baseKey,baseVals,refs,policy] of [
   ["lightning-coil", "Lightning Coil", "Valako's Charge", "valako_s_charge", "data-exact-current-item-note=\"lightning-coil-valako\"", "The bolt can target enemies within 3 metres, has a 1-second base cooldown, and contributes to Electrocution but cannot Shock. At skill level 1 it triggers after a total of 17 Lightning Hit Damage taken; at skill level 20, after 628.", "https://vaal.tools/uniques/lightning_coil/", null, "ancestral-mail", ["214", "194", "50", "44", "44"], ["https://vaal.tools/skills/valako_s_charge/", "https://poe2db.tw/us/Valakos_Charge"], null],
   ["reverie", "Reverie", "Rite of Restoration", "rite_of_restoration", "data-exact-current-item-note=\"reverie-rite-restoration\"", "The sigil has a 4.5-metre base radius. Spend a total of 35% of maximum Mana while inside to gain a stage, with at least 1 second between stages. Base limits are 4 stages and 1 sigil.", "https://vaal.tools/uniques/reverie/", "https://pathofexile2.com/community/post/683#:~:text=Reverie", "shaman-mantle", ["129", "41", "28", "26", "26"], ["https://vaal.tools/skills/rite_of_restoration/", "https://poe2db.tw/us/Rite_of_Restoration"], "A Divine Orb can update the roll on older copies."],
   ["nightscale", "Nightscale", "Siren's Scales", "siren_s_scales", "data-current-glove-skill-payoff=\"siren_s_scales\"", "At skill level 11, Siren’s Scales drains 8.7 Mana per second and reduces Physical and Cold Hit Damage taken by 31 each. These are flat values, not percentages.", "https://vaal.tools/uniques/nightscale/", "https://pathofexile2.com/community/post/683#:~:text=Nightscale", "pauascale-gloves", ["34"], ["https://vaal.tools/skills/siren_s_scales/", "https://proexile.com/database/skills/sirens-scales", "https://poe2db.tw/us/Sirens_Scales"], "A Divine Orb can update those rolls on older copies."]
  ]){
   const id='unique:'+key+':regular',sel='[data-armour-grant-example101="'+slug+'"]';
   await p.goto(site+'#item='+encodeURIComponent(id));
   const named=p.locator('[id="item-panel-'+id+'"]'),example=named.locator(sel),old=named.locator('[data-current-armour-next]');
   await example.waitFor({state:'visible'});A.equal(await example.count(),1,id);
   A.equal((await example.innerText()).trim(),'1.0.1 skill: '+copy,id);
   A.equal(await old.count(),1,id);A.equal(await old.getByText('Grants Skill: '+skill,{exact:true}).count(),1,id);
   A.equal(await old.getByRole('link',{name:'Item tooltip (1.0.0b) ↗',exact:true}).getAttribute('href'),itemSource,id);
   const previous=named.locator('['+attr+']');A.equal(await previous.count(),1,id);
   A.equal(await previous.locator(sel).count(),1,id);
   A.deepEqual(await previous.locator('a').evaluateAll(xs=>xs.map(x=>[x.getAttribute('href'),x.getAttribute('target'),x.getAttribute('rel')])),refs.map(url=>[url,'_blank','noopener noreferrer']),id);
   const history=named.locator('[data-item-official-changes]');A.equal(await history.locator(sel).count(),0,id);
   if(official){A.equal(await history.count(),1,id);A.ok(await history.locator('a[href="'+official+'"]').count()>0,id);A.ok((await history.innerText()).includes(policy),id);}
   if(key==='lightning-coil'){
    A.match(await previous.innerText(),/taking Lightning Damage from Hits builds charge.*spends that charge to trigger a chaining lightning bolt/);
    A.match(await old.innerText(),/30–50.*Physical damage from Hits taken as Lightning damage/);
   }else if(key==='reverie'){
    A.match(await previous.innerText(),/Stand inside.*Life regeneration.*Armour, Evasion and Energy Shield.*allies inside.*Spending Mana inside strengthens it/);
    A.match(await old.innerText(),/60–70.*less Life Flask Recovery/);
   }else{
    A.match(await previous.innerText(),/continuously drains Mana and reduces Physical and Cold damage taken from Hits/);
    const rank=old.locator('[data-item-reported-grant-level="siren-scales"]');
    A.match(await rank.innerText(),/^Named item tooltips show Level 11 Siren's Scales/);
    A.deepEqual(await rank.locator('a').evaluateAll(es=>es.map(e=>e.href)),['https://poe2db.tw/us/Gloves#:~:text=Nightscale%20Pauascale%20Gloves','https://exile.codex-wiki.com/uniques/nightscale/']);
    A.doesNotMatch(await history.innerText(),/Level 11/);
   }
   const upgraded='unique:'+key+':runemastered';
   await p.goto(site+'#item='+encodeURIComponent(upgraded));
   const rm=p.locator('[id="item-panel-'+upgraded+'"]'),recipe=rm.locator('[data-current-named-upgrade]');
   await recipe.waitFor({state:'visible'});A.equal(await recipe.count(),1,upgraded);
   A.equal(await recipe.locator('h4').innerText(),'Upgrade recipe · 1.0.1',upgraded);
   A.equal(await recipe.getByRole('link',{name:'Game-file recipe ↗',exact:true}).getAttribute('href'),itemSource,upgraded);
   A.equal(await rm.locator('[data-armour-grant-example101]').count(),0,upgraded);
   const baseId='base:'+baseKey+':regular';
   await p.goto(site+'#item='+encodeURIComponent(baseId));
   const plain=p.locator('[id="item-panel-'+baseId+'"]'),review=plain.locator('[data-reviewed-properties]');
   await review.waitFor({state:'visible'});A.equal(await review.count(),1,baseId);
   A.deepEqual(await review.locator('dd').evaluateAll(es=>es.map(e=>e.firstChild.textContent.trim())),baseVals,baseId);
   A.equal(await plain.locator('[data-armour-grant-example101]').count(),0,baseId);
  }
  A.deepEqual(errors,[]);await p.close();
  console.log('PASS',engine,width,'20 regular Unique body armour cards, 39 selected ranges and five scope controls');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
