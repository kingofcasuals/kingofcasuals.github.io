'use strict';
const {cases:socketRings,assertSocketRingProfile}=require('./named_socket_ring_witness.cjs');
const {cases:beltSlots,assertNamedBeltSlots}=require('./named_belt_slots_witness.cjs');
const {fixtures:beltProfiles,assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const {assertNamedBerekRing}=require('./named_berek_ring_witness.cjs');
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {assertRetained}=require('./retained_archive_properties.cjs');
const {CURRENT,HISTORICAL,TOTAL,assertFixedUpgradeIndex}=require('./named_upgrade_catalogue_scope.cjs');
const namedCurrent={...require('../docs/poe2/data/item-named-ring-native-full4.json').rows,...require('../docs/poe2/data/item-named-amulet-native-full3.json').rows};
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const fixtures=[
 ['iron-ring','Iron Ring',[/Adds 1 to 4 Physical Damage to Attacks/]],
 ['dusk-amulet','Dusk Amulet',[/\+1 Prefix Modifier allowed/,/-1 Suffix Modifier allowed/]],
 ['stalking-belt','Stalking Belt',[/Has 1 Charm Slot/]],
 ['kinetic-ring','Kinetic Ring',[/Adds 6–9 to 11–15 Physical Damage to Attacks/]],
 ['forking-belt','Forking Belt',[/Has 1 Charm Slot/,/Adds 1 to 20–30 Lightning damage to Attacks/]],
];
const reviewed={
 'iron-ring':['Adds 1 to 4 Physical Damage to Attacks'],
 'dusk-amulet':['+1 Prefix Modifier allowed','-1 Suffix Modifier allowed'],
 'stalking-belt':['Has 1 Charm Slot','This item gains bonuses from Socketed Items as though it was Boots'],
 'kinetic-ring':['Adds Physical Damage to Attacks. Minimum 6–9, maximum 11–15.'],
 'forking-belt':['Has 1 Charm Slot','Adds Lightning Damage to Attacks. Minimum 1, maximum 20–30.'],
};
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await b.newPage({viewport:{width,height:850},hasTouch:width===390,reducedMotion:'reduce'});p.setDefaultTimeout(8500);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#items');
   const scope=p.getByRole('combobox',{name:'Version'}),q=p.getByRole('textbox',{name:'Search item catalogue'});
   const show=p.getByRole('button',{name:'Show items',exact:true}),hide=p.getByRole('button',{name:'Hide items',exact:true});
   await show.or(hide).waitFor();if(await show.isVisible())await show.press('Enter');
   for(const [v,count] of [['current',CURRENT],['historic',HISTORICAL],['all',TOTAL]]){
    await scope.selectOption(v);await p.getByText('Showing 1–'+Math.min(count,25)+' of '+count+' matching items.',{exact:true}).waitFor();
   }
   await scope.selectOption('current');await q.fill('Fox Idol');
   const fox=p.getByRole('button',{name:'Details for Fox Idol',exact:true});
   await fox.waitFor();assert.equal(await fox.getAttribute('data-item-id'),'socketable:fox-idol:regular');
   await scope.selectOption('historic');await fox.waitFor({state:'detached'});
   await q.clear();
   // Check the entire regular Ring family through the 1.0 picker. The three
   // Sekhema archive names are internal IDs, not three extra current rings.
   const read=f=>JSON.parse(require('node:fs').readFileSync(new URL('../docs/poe2/data/'+f,'file://'+__filename)));
   const props=read('item-properties-1.0.json');
   const accessory=read('item-current-accessory-observations.json').items;
   const armour=read('item-current-armour-profiles-v2.json');
   const bridges=read('item-current-armour-bridges-v2.json');
   const rebuiltArmour=read('item-current-armour-reconstructed.json');
   const accessRows=id=>{
    const packageRow=accessory[id];
    if(!packageRow)return props[id];
    assert.deepEqual(packageRow.prior,props[id]||[],id+' prior properties');
    return [...packageRow.prior.map(([l,v,u])=>[packageRow.labels[l]||l,v,u]),...packageRow.rows];
   };
   const ringNative=read('item-current-ring-native21.json').rows;
   const mergedVerifiedRingRows=(id,name)=>{
    const prior=accessRows(id)||[];
    const current=ringNative[id];
    if(!current)return prior;
    const href='https://poe2db.tw/us/'+name.replaceAll("'","").replaceAll(' ','_');
    assert.equal(current.name,name,id);
    assert.equal(current.version,'1.0.0b',id);
    assert.equal(current.corroboration,href,id);
    assert.match(current.source,/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/,id);
    for(const entry of current.rows){
     assert.ok(['implicit','explicit'].includes(entry.role),id);
     assert.equal(entry.row[2],href,id);
     assert.equal(entry.role==='implicit',entry.row[0].endsWith(' (built-in)'),id);
     assert.ok(!prior.some(row=>JSON.stringify(row)===JSON.stringify(entry.row)),id+' repeated current source row');
    }
    return [...prior,...current.rows.map(({row})=>row)];
   };
   const profiles=read('item-current-unique-profiles.json');
   const items=Object.entries(read('item-catalogue-1.0.0.json').items);
   assert.deepEqual(props['unique:kalandra-s-touch:regular'],[['Effect','Reflects the opposite ring.','https://poe2db.tw/us/Kalandras_Touch']]);
   assert.deepEqual(props['unique:thrillsteel:regular'],[['Effect','Grants Onslaught.','https://poe2db.tw/us/Thrillsteel']]);
   const fixed=['unique:kalandra-s-touch:regular','unique:thrillsteel:regular','unique:kaom-s-heart:regular','unique:pillar-of-the-caged-god:regular','unique:tabula-rasa:regular'];
   const {samples,moreSamples}=assertRetained(Object.fromEntries(items),props);
   for(const id of ['the-mutable-star','husk-of-dreams','silks-of-veneration','the-sands-of-time','voll-s-protector','the-road-warrior']){
    assert.equal(props['unique:'+id+':regular'],undefined,id);
   }
   for(const slug of ['deathrattle','effigy-of-cruelty'])assert.doesNotMatch(JSON.stringify(props['unique:'+slug+':regular']),/Spell Damage/i);
   assert.doesNotMatch(JSON.stringify(props['unique:the-eternal-spark:regular']),/stationary|flask/i);
   assert.doesNotMatch(JSON.stringify(props['unique:the-whispering-ice:regular']),/Icestorm|Heart of Ice/);
   for(const slug of ['the-wailing-wall','wylund-s-stake','loreweave'])
    assert.equal(props['unique:'+slug+':regular'],undefined,slug);
   const gloves=items.filter(([,r])=>r.kind==='unique'&&r.slot==='Gloves');
   assert.equal(gloves.length,40);
   const priorGloves=gloves.filter(([id])=>!['unique:the-master-s-reach:regular','unique:dreamer-s-benediction:regular'].includes(id));
   const currentGloves=priorGloves.filter(([,r])=>r.change_evidence==='no_documented_change'&&r.name!=='Dreadfist'&&r.name!=='Blessed Bonds');
   assert.deepEqual([priorGloves.length,currentGloves.length],[38,24]);
   const rings=items.filter(([,r])=>r.kind==='unique'&&r.slot==='Ring');
   const held=new Set("Cold Fire Lightning".split(' ').map(s=>"Sekhema's Resolve "+s));
   const existing=rings.filter(([,r])=>r.change_evidence==='documented_change');
   const added=rings.filter(([id,r])=>r.change_evidence==='no_documented_change'&&!fixed.includes(id)&&!held.has(r.name)&&r.name!=='Grip of Kulemak');
   assert.deepEqual([rings.length,existing.length,added.length],[42,7,30]);
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   for(const [slug,name,ref] of [
    ['grip-of-kulemak','Grip of Kulemak','https://poe2db.tw/us/Grip_of_Kulemak#:~:text=Drops%20from%20Vessel%20of%20Kulemak'],
    ['undying-hate','Undying Hate','https://poe2db.tw/us/Vessel_of_Kulemak#:~:text=Undying%20Hate']
   ]){
    const id='unique:'+slug+':regular',row=p.getByRole('button',{name:'Details for '+name,exact:true});
    assert.deepEqual(props[id],[['How to get it','Abyss: Can drop from Vessel of Kulemak.',ref]]);
    await scope.selectOption('current');
    await q.fill(name);await row.waitFor();assert.equal(await row.getAttribute('data-item-id'),id);
    if(width===390)await row.tap();else await row.press('Enter');
    const acquire=panel(name).locator('[data-item-acquisition]');
    await acquire.waitFor();assert.equal(await acquire.getByRole('link').getAttribute('href'),ref);
    const pane=panel(name);
    assert.equal(await pane.locator('[data-current-unique-profile]').count(),0,id);
    if(id==='unique:grip-of-kulemak:regular'){
     const common=pane.locator('[data-reviewed-properties][data-unique-roll-source]');
     await common.waitFor();
     assert.deepEqual(await common.locator('li').allTextContents(),accessory[id].rows.map(([l,v])=>l+': '+v),id);
     assert.doesNotMatch(await common.innerText(),/random desecrated modifiers/i);
    }else assert.equal(await pane.locator('[data-unique-roll-source]').count(),0,id);
    await scope.selectOption('historic');await row.waitFor({state:'detached'});
   }
   await scope.selectOption('current');
   for(const [id,{name}] of items.filter(([id])=>fixed.includes(id))){
    await q.fill(name);
    const row=p.getByRole('button',{name:'Details for '+name,exact:true});
    await row.waitFor();assert.equal(await row.getAttribute('data-item-id'),id);
    if(width===390)await row.tap();else await row.press('Enter');
    const pane=panel(name),frozen=armour[id],section=pane.locator(frozen?'[data-current-armour-v2]':'[data-reviewed-properties][data-unique-fixed-source]');
    await section.waitFor();
    assert.equal(await pane.locator('[data-unique-roll-source]').count(),0);
    if(id==='unique:pillar-of-the-caged-god:regular'){
     const tooltip=pane.locator('[data-current-weapon-tooltip="1.0.0b"]');
     await tooltip.waitFor();
     assert.deepEqual(await tooltip.locator('[data-item-weapon-implicit] li').allTextContents(),['16% increased Melee Strike Range with this weapon']);
     assert.deepEqual(await tooltip.locator('[data-item-weapon-native] li').allTextContents(),[
      '1% increased Area of Effect for Attacks per 10 Intelligence',
      '1% increased Attack Speed per 10 Dexterity',
      '10% increased Weapon Damage per 10 Strength',
     ]);
     assert.equal(await section.getAttribute('data-weapon-legacy-corroboration'),'');
     assert.equal(await section.locator('li').count(),0);
     assert.equal(await tooltip.getByRole('link',{name:'Vaal item data ↗'}).getAttribute('href'),'https://vaal.tools/uniques/pillar_of_the_caged_god/');
     assert.equal(await section.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Pillar_of_the_Caged_God');
     assert.match(await pane.innerText(),/Older source \(0\.5\.5\)\./);
    }else if(frozen){
     assert.deepEqual(frozen.replace_reviewed.map(x=>x.original),props[id],id);
     for(const {replacement} of frozen.replace_reviewed)
      assert.equal(await section.getByText(replacement.replace(/(\d)-(\d)/g,'$1–$2'),{exact:true}).count(),1,id);
     assert.equal(await section.getByRole('link',{name:'Item tooltip (1.0.0b) ↗'}).getAttribute('href'),frozen.source,id);
    }else{
     assert.equal(await section.getByRole('link').getAttribute('href'),props[id][0][2]);
     assert.deepEqual(await section.locator('li').allTextContents(),props[id].map(([label,value])=>label+': '+value));
     assert.match(await section.innerText(),/Fixed 1\.0 effects/);
     assert.doesNotMatch(await section.innerText(),/roll|–|obtainable|new in/i);
     assert.match(await pane.innerText(),/Older source \(0\.5\.5\)\./);
    }
    assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
    await p.goBack();await q.waitFor();assert.equal(await q.inputValue(),name);
    assert.equal(await scope.inputValue(),'current');
   }
   const currentWeaponWitnesses={
    'unique:death-s-harp:regular':{
     suffix:'death_s_harp',db:'Deaths_Harp',directDB:false,base:'Dualstring Bow',
     implicit:['+50% Surpassing chance for Bow Attacks to fire an additional Projectile'],
     native:['+20–25% to Critical Damage Bonus','Gain 20–30 Life per enemy killed','Gain 12–18 Mana per enemy killed',
      '+250–330% Surpassing chance for Bow Attacks to fire an additional Projectile'],
    },
    'unique:duality:regular':{
     suffix:'duality',db:'Duality',directDB:false,base:'Warding Quarterstaff',
     implicit:['+30–50 to maximum Runic Ward'],
     native:['200–300% increased Physical Damage','+20–30% to Critical Damage Bonus','12–22% increased Attack Speed',
      'Gain Finality for 0.5 seconds per Combo expended when using Skills','Gain 500–1000 Guard for 0.5 seconds per Combo expended when using Skills'],
    },
    'unique:mist-whisper:regular':{
     suffix:'mist_whisper',db:'Mist_Whisper',directDB:false,base:'Makeshift Crossbow',
     implicit:[],native:['Adds 8–10 to 13–15 Cold Damage','Gain 5 Mana per enemy killed','30–50% increased Freeze Buildup',
      '30% increased Chill Duration on Enemies','Attacks Chain 2 additional times'],
    },
    'unique:the-lethal-draw:regular':{
     suffix:'the_lethal_draw',db:'The_Lethal_Draw',directDB:true,base:'Sacral Quiver',
     implicit:['Gain (2–3) Life per Enemy Hit with Attacks'],
     native:['(5–10)% increased Attack Speed','Gain 5 Life per Enemy Hit with Attacks','+(15–25)% Surpassing chance to Pierce a target',
      "Bow Attacks consume 10% of your maximum Life Flask Charges if possible to deal added Physical damage equal to (5–10)% of Flask's Life Recovery amount"],
    },
   };
   const berekSurfaces={'unique:berek-s-grip:regular':'Shocked','unique:berek-s-pass:regular':'Chilled','unique:berek-s-respite:regular':'Ignited'};
   let lines=0,gloveLines=0,berekAdditions=0;
   // Reopen the exact pinned slot witnesses on both screen sizes.
   for(const [id,{name,slot}] of [...added,...currentGloves,...samples,...moreSamples]){
    await q.fill(name);
    const row=p.getByRole('button',{name:'Details for '+name,exact:true});
    await row.waitFor();assert.equal(await row.getAttribute('data-item-id'),id);
    if(width===390)await row.tap();else await row.press('Enter');
    const ref=profiles[id]?.evidence==='pob_repoe'?profiles[id]:null;
    const frozen=armour[id], bridge=bridges[id], rebuilt=rebuiltArmour[id];
    const typedBlistering=id==='unique:blistering-bond:regular', typedBijou=id==='unique:bijouborne:regular';
    const socketSuccessor=Object.hasOwn(socketRings,id), currentWeapon=currentWeaponWitnesses[id];
    const named=namedCurrent[id],typedBelt=Object.hasOwn(beltProfiles,id);
   const pane=panel(name),rolls=pane.locator(named?(slot==='Amulet'?'[data-named-amulet-native]':'[data-named-ring-native]'):(typedBlistering||typedBijou||typedBelt)?'[data-current-projected-tooltip]':currentWeapon?'[data-current-weapon-tooltip="1.0.0b"]':rebuilt?'[data-current-armour-next]':frozen?'[data-current-armour-v2]':ref?'[data-current-unique-reference]':socketSuccessor?'[data-reviewed-properties]':'[data-reviewed-properties][data-unique-roll-source]');
    await rolls.waitFor();
    // Acquisition is visible alongside the roll list, not as a roll.
    const rows=props[id];
    const expected=rows.filter(([label])=>label!=='How to get it').map(([label,value])=>label+': '+value);
    if(id==='unique:hand-of-wisdom-and-action:regular'){
     const acquisition=pane.locator('[data-item-acquisition]');
     await acquisition.waitFor();
     assert.equal(await acquisition.count(),1,id);
     assert.match(await acquisition.innerText(),/Can drop from Xesht, We That Are One, the Breach boss\./);
     assert.equal(await acquisition.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Hand_of_Wisdom_and_Action#:~:text=Dropped%20by');
     assert.equal(await rolls.locator('li [data-item-acquisition]').count(),0,id);
    }
    if(slot==='Gloves')gloveLines+=expected.length;else if(slot==='Ring'){
     lines+=expected.length;
     const surface=berekSurfaces[id];
     if(surface){
      assert.deepEqual(rows.slice(-2).map(row=>row.slice(0,2)),[
       ['Required level','42'],
       ['Eligible Wind Skills','Count as boosted by '+surface+' Ground if they can be boosted by Elemental Ground Surfaces.']
      ],id);
      berekAdditions+=2;
     }
    }
    if(typedBelt){
     await assertNamedBeltProfile(pane,id);
    }else if(berekSurfaces[id]){
     await assertNamedBerekRing(pane,id);
    }else if(named){
     assert.equal(await rolls.getByRole('heading',{name:'Current stats',exact:true}).count(),1,id);
     assert.equal(await rolls.locator('p').first().innerText(),named.base,id);
     const groups=[['Built-in modifier',named.implicit],['Unique modifiers',named.explicit]];
     if(named.grants?.length)groups.push(['Granted skill',named.grants]);
     assert.deepEqual(await rolls.locator('h5').allTextContents(),groups.map(([heading])=>heading),id);
     for(const [heading,expected] of groups){
      const list=rolls.getByRole('heading',{name:heading,exact:true}).locator('xpath=following-sibling::ul[1]');
      assert.deepEqual(await list.locator('li').allTextContents(),expected,id);
     }
     const gate=rolls.locator('.item-detail-requirements');
     if(Number.isInteger(named.level)&&named.level>0)assert.equal(await gate.innerText(),'Equip requirements: level '+named.level,id);
     else assert.equal(await gate.count(),0,id);
     const equipProof=named.equipProof;
     assert.deepEqual(await rolls.locator('a').evaluateAll(links=>links.map(a=>a.href)),[
      named.source,named.corroboration,...(equipProof?[equipProof.source]:[])
     ],id);
     if(equipProof){
      assert.equal(equipProof.effectiveLevel,named.level,id);
      assert.equal(await rolls.getByRole('link',{name:'Equip requirement source ↗',exact:true}).getAttribute('href'),equipProof.source,id);
     }
     assert.equal(await pane.locator('[data-reviewed-properties][data-unique-roll-source] li').count(),0,id);
    }else if(Object.hasOwn(socketRings,id)){
     const ring=await assertSocketRingProfile(pane,id);
     const [,,pair,trigger,,,db]=socketRings[id];
     const href='https://poe2db.tw/us/'+db;
     const review=mergedVerifiedRingRows(id,name).filter(([label])=>label!=='How to get it');
     const pinned=review.filter(([label])=>label.startsWith('Compatible Jewels')||label.startsWith('Required level'));
     assert.equal(pinned.length,2,id);
     assert.equal(await ring.locator('[data-socket-ring-modifiers] li').count(),3,id);
     for(const value of ['+5–10%','+10–20','10–20% increased'])
      assert.equal(review.filter(r=>r[1]===value&&r[2]===href).length,1,id+' '+value);
    }else if(currentWeapon){
     const db='https://poe2db.tw/us/'+currentWeapon.db;
     assert.ok((await rolls.locator('p').first().innerText()).includes(currentWeapon.base),id);
     assert.deepEqual(await rolls.locator('[data-item-weapon-implicit] li').allTextContents(),currentWeapon.implicit,id);
     const harp=id==='unique:death-s-harp:regular';
     assert.deepEqual(await rolls.locator('[data-item-weapon-native] li').allTextContents(),harp?
      [...currentWeapon.native,'Projectile Attacks with this weapon advance Death’s Chords']:currentWeapon.native,id);
     const chords=rolls.locator('[data-deaths-harp-chords]');
     assert.equal(await chords.count(),harp?1:0,id);
     if(harp)assert.deepEqual(await chords.locator('li').allTextContents(),[
      'Hits inflict Bleeding.','Hits Impale.','Hits always Critically Hit.','Leech 100% of Hit damage as Life.',
      'Arrows Pierce all targets.','Gain 2 Reaper’s Touch.','Gain all six earlier Chord effects.'
     ],id);
     assert.equal(await rolls.getByRole('link',{name:'Vaal item data ↗'}).getAttribute('href'),'https://vaal.tools/uniques/'+currentWeapon.suffix+'/',id);
     const legacy=pane.locator('[data-reviewed-properties][data-unique-roll-source]');
     assert.equal(await legacy.locator('li').count(),0,id+' do not duplicate named tooltip lines');
     if(currentWeapon.directDB){
      assert.equal(await legacy.count(),0,id);
      assert.equal(await rolls.getByRole('link',{name:'Compare on PoE2DB ↗'}).getAttribute('href'),db,id);
     }else{
      assert.equal(await legacy.getAttribute('data-weapon-legacy-corroboration'),'',id);
      assert.equal(await legacy.locator('a.entity-link').getAttribute('href'),db,id);
      assert.equal(await rolls.getByRole('link',{name:'Compare on PoE2DB ↗'}).count(),0,id);
     }
     if(id==='unique:duality:regular')assert.equal(await pane.locator('[data-item-acquisition] a').getAttribute('href'),db+'#:~:text=Runeforging%3A%20Warding%20Starlit%20Ore');
    }else if(typedBijou){
     assert.equal(await rolls.locator('p').first().innerText(),'1.0.0b · Double Belt · Vaal item data ↗',id);
     assert.equal(await rolls.locator('[data-item-weapon-equip] dd').innerText(),'44',id);
     assert.deepEqual(await rolls.locator('[data-item-weapon-implicit] li').allTextContents(),['(20–30)% increased Charm Charges gained'],id);
     assert.deepEqual(await rolls.locator('[data-item-weapon-native] li').allTextContents(),[
      '+(50–100) to maximum Mana','(10–50)% reduced Charm Effect Duration','+2 Charm Slots','+(15–25) to Dexterity','(20–30)% increased Charm Charges gained',
     ],id);
     assert.deepEqual(await rolls.locator('[data-item-weapon-granted] li').allTextContents(),['Cast on Charm Use'],id);
     assert.equal(await rolls.getByRole('link',{name:'Vaal item data ↗'}).getAttribute('href'),'https://vaal.tools/uniques/bijouborne/',id);
     assert.equal(await rolls.getByRole('link',{name:'Compare on PoE2DB ↗'}).getAttribute('href'),'https://poe2db.tw/us/Bijouborne',id);
     assert.equal(await pane.locator('[data-reviewed-properties]').count(),0,id);
     assert.doesNotMatch(await rolls.innerText(),/Has .*Charm Slots|Base Charm Slots|Level .*Cast on Charm Use/i,id);
     const older=pane.locator('[data-item-older-sources]');
     assert.equal(await older.locator('summary').innerText(),'Older sources (0.5.5)',id);
     assert.equal(await older.getAttribute('open'),null,id);
     assert.deepEqual(await older.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
      'https://exiledb.com/uniques/bijouborne','https://pathofmuffins.com/uniques/bijouborne',
     ],id);
    }else if(typedBlistering){
     assert.deepEqual(await rolls.locator('[data-item-weapon-implicit] li').allTextContents(),['+(20-30)% to Fire Resistance']);
     assert.deepEqual(await rolls.locator('[data-item-weapon-native] li').allTextContents(),[
      '+(40-60) to maximum Life','+(20-30)% to Fire Resistance','-(15-10)% to Cold Resistance',
      'You take Fire Damage instead of Physical Damage from Bleeding','Fire Damage also Contributes to Bleeding Magnitude',
      'Bleeding you inflict deals Fire Damage instead of Physical Damage',
     ]);
     assert.equal(await rolls.getByRole('link',{name:'Vaal item data ↗'}).getAttribute('href'),'https://vaal.tools/uniques/blistering_bond/');
     assert.equal(await rolls.getByRole('link',{name:'Compare on PoE2DB ↗'}).getAttribute('href'),'https://poe2db.tw/us/Blistering_Bond');
     assert.equal(await pane.locator('[data-reviewed-properties][data-unique-roll-source]').count(),0,id);
     assert.equal(await pane.locator('details[data-accessory-earlier-patch] summary').innerText(),'Earlier patch changes',id);
    }else if(rebuilt){
     const normalize=text=>text.replace(/([0-9])-([0-9])/g,'$1–$2');
     const groups=[['Built-in modifiers',rebuilt.implicits],['Other modifiers',rebuilt.explicit_modifiers]].filter(([,items])=>items.length);
     assert.deepEqual(await rolls.locator('h5').allTextContents(),groups.map(([label])=>label),id);
     assert.match(await rolls.locator('p').first().innerText(),new RegExp(rebuilt.base));
     assert.ok((await rolls.locator('p').first().innerText()).includes(rebuilt.requirements),id);
     for(const [label,lines] of groups){
      const list=rolls.getByRole('heading',{name:label,exact:true}).locator('xpath=following-sibling::ul[1]');
      assert.deepEqual(await list.locator('li').evaluateAll(li=>li.map(x=>x.firstChild.textContent.trim())),
       lines.map(line=>normalize(rebuilt.facts_display_once.find(x=>x.native_text===line)?.fact.text||line)),id);
     }
     assert.equal(await rolls.getByRole('link',{name:'Item tooltip (1.0.0b) ↗'}).getAttribute('href'),rebuilt.source,id);
     for(const {fact} of rebuilt.facts_display_once){
      const row=rolls.locator('li[data-armour-next-line]').filter({hasText:normalize(fact.text)});
      assert.equal(await row.count(),1,id+' exact current native line');
      assert.equal(await row.getAttribute('data-unique-modifier-kind'),fact.kind,id);
      assert.equal(await row.getByRole('link',{name:'Named item source ↗'}).getAttribute('href'),fact.current_source,id);
      assert.equal(await row.getByRole('link',{name:'Path of Building reference ↗'}).getAttribute('href'),fact.reference_source,id);
     }
     for(const {original} of rebuilt.reviewed_display)assert.ok(rows.some(row=>JSON.stringify(row)===JSON.stringify(original)),id);
    }else if(frozen){
     const normalize=line=>line.replace(/(\d)-(\d)/g,'$1–$2');
     let want=[...frozen.implicits,...frozen.explicit_modifiers];
     if(bridge)want=want.map(line=>line===bridge.display_replaces?bridge.approved_projection.text:line);
     const actual=await rolls.locator('li').evaluateAll(li=>li.map(el=>el.firstChild.textContent.trim()));
     assert.deepEqual(actual,want.map(normalize),id);
     assert.equal(await rolls.getByRole('link',{name:'Item tooltip (1.0.0b) ↗'}).getAttribute('href'),frozen.source,id);
     const earlyBase={
      'unique:apron-of-emiran:regular':'body_armour_hermit_garb',
      'unique:bristleboar:regular':'body_armour_leather_vest',
      'unique:the-wanderer:regular':'body_armour_leather_vest',
      'unique:enfolding-dawn:regular':'body_armour_pilgrim_vestments',
      'unique:northpaw:regular':'gloves_suede_bracers',
      'unique:painter-s-servant:regular':'gloves_torn_gloves',
      'unique:crown-of-thorns:regular':'helmet_twig_circlet',
      'unique:legionstride:regular':'boots_rough_greaves',
     }[id];
     if(earlyBase&&frozen.requirements==='Requires: Level 1'){
      const hold=rolls.locator('[data-armour-equip-level-hold]');
      assert.equal(await hold.count(),1,id);
      assert.equal(await hold.evaluate(x=>x.firstChild.textContent.trim()),'Equip level unverified. In the 1.0 item data, level 1 is the base’s drop level.',id);
      assert.equal(await hold.getByRole('link',{name:'Exact base data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/'+earlyBase+'/',id);
      assert.doesNotMatch(await rolls.innerText(),/Requires:\s*Level 1\b/i,id);
     }else if(frozen.requirements)assert.ok((await rolls.innerText()).includes(frozen.requirements),id);
     for(const remap of frozen.replace_reviewed)assert.ok(rows.some(row=>JSON.stringify(row)===JSON.stringify(remap.original)),id);
    }else if(ref){
     assert.deepEqual(ref.retain_reviewed_except,rows.filter(([label])=>label!=='How to get it'),id);
     assert.deepEqual(await rolls.locator('li').allTextContents(),ref.stats.map(([,line])=>line.replace(/(\d)-(\d)/g,'$1–$2')),id);
     assert.equal(await rolls.getByRole('link',{name:'Path of Building reference ↗'}).getAttribute('href'),
      'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/'+ref.pob_file+'#L'+ref.source_lines.join('-L'));
     assert.equal(await pane.locator('[data-unique-roll-source]').count(),0,id);
     const older=pane.locator('[data-item-older-sources]');
     assert.equal(await older.locator('summary').innerText(),'Older sources (0.5.5)',id);
     assert.equal(await older.getAttribute('open'),null,id);
    }else{
     const heldDoedre=id==='unique:doedre-s-damning:regular';
     const movedImplicit={
      'unique:evergrasping-ring:regular':['Cast Speed','7–10% increased','Evergrasping_Ring','evergrasping_ring','Pearl_Ring'],
      'unique:heartbound-loop:regular':['Cast Speed','7–10% increased','Heartbound_Loop','heartbound_loop','Pearl_Ring'],
      'unique:gifts-from-above:regular':['All Elemental Resistances','+7–10%','Gifts_from_Above','gifts_from_above','Prismatic_Ring'],
     }[id];
     const actualExpected=mergedVerifiedRingRows(id,name).filter(([label,value,source])=>label!=='How to get it'&&
       !(heldDoedre&&(label==='Required level'&&value==='1'||label==='Maximum Mana'&&value==='+20–30')&&source==='https://poe2db.tw/us/Doedres_Damning')&&
       !(movedImplicit&&label===movedImplicit[0]&&value===movedImplicit[1]&&source==='https://poe2db.tw/us/'+movedImplicit[2])).map(([label,value])=>label+': '+value);
     if(movedImplicit){
      const [label,value,slug,vaal,base]=movedImplicit;
      assert.equal(mergedVerifiedRingRows(id,name).filter(([a,b,c])=>a===label&&b===value&&c==='https://poe2db.tw/us/'+slug).length,1,id);
      const implicit=rolls.locator('[data-named-ring-base-implicit]');
      assert.equal(await implicit.count(),1,id);
      assert.equal(await implicit.locator('dt').textContent(),label+' (built-in)',id);
      assert.equal(await implicit.locator('dd').evaluate(x=>x.firstChild.textContent.trim()),value,id);
      assert.deepEqual(await implicit.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
       'https://vaal.tools/uniques/'+vaal+'/','https://poe2db.tw/us/'+base
      ],id);
     }
     if(heldDoedre){
      const implicit=pane.locator('[data-named-ring-base-implicit]');
      assert.equal(await implicit.locator('dt').textContent(),'Maximum Mana (built-in)');
      assert.equal(await implicit.locator('dd').evaluate(x=>x.firstChild.textContent.trim()),'+20–30');
      assert.deepEqual(await implicit.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
       'https://vaal.tools/uniques/doedre_s_damning/','https://poe2db.tw/us/Lazuli_Ring'
      ]);
      assert.equal(actualExpected.filter(line=>line==='Additional Curse limit: +1').length,1);
      assert.doesNotMatch(await pane.innerText(),/Required level|no (?:level|equip) requirement/i);
     }
     if(Object.hasOwn(beltSlots,id)){
      assert.equal(actualExpected.filter(s=>s==='Base Charm Slots: 1–3').length,1,id+' pinned stale value');
      await assertNamedBeltSlots(pane,id);
      assert.deepEqual(await rolls.locator('li').allTextContents(),actualExpected.filter(s=>s!=='Base Charm Slots: 1–3'),id);
     }else assert.deepEqual(await rolls.locator('li').allTextContents(),actualExpected,id);
     assert.equal(await rolls.locator('a:not([data-item-acquisition] a,[data-named-ring-base-implicit] a)').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll("'","").replaceAll(' ','_'));
     assert.match(await pane.innerText(),/Older source \(0\.5\.5\)\./,id);
    }
    assert.doesNotMatch(await rolls.innerText(),/new in 1\.0|obtainable|Divine Orb|Runemastered|game files|patch notes/i);
    if(name==='Seeing Stars')assert.ok(expected.includes('Added Cold Damage: 24–31 to 36–46'));
    if(name==="Death's Harp")assert.ok(expected.some(value=>value.includes('+250–330% Surpassing chance')));
    if(name==='Horns of Brynden'){
     assert.equal(id,'unique:horns-of-bynden:regular');
     assert.equal(await rolls.locator('ul').first().locator('li').count(),2);
     assert.equal(await rolls.locator('[data-unique-fixed-source] li').count(),3);
     assert.match(await pane.innerText(),/Listed in 0.5.5 as Horns of Bynden/);
    }
    if(name==='The Vertex')assert.deepEqual(expected,['Evasion and Energy Shield: 100–150% increased','Critical hit chance: 20–30% increased','Chaos Resistance: +13–17%']);
    if(name==='Ingenuity')assert.ok(expected.includes('Charm Charges gained: 20% increased to 20% reduced'));
    if(name==='Astramentis')assert.deepEqual(expected,['All Attributes (built-in): +5–7','All Attributes (additional): +50–100']);
    if(name==='Bijouborne'||name==='Birthright Buckle'){
     assert.equal(expected.filter(s=>s.includes('Charges gained')&&s.endsWith('20–30% increased')).length,2);
     assert.ok(expected.some(s=>s.includes('(built-in)'))&&expected.some(s=>s.includes('(additional)')));
    }
    if(name==='Hateforge'){
     assert.equal(expected.length,3);
     assert.ok(expected.includes('Gain a random Charge when you reach maximum Rage: at most once every 3–6 seconds'));
     assert.doesNotMatch(expected.join(' '),/10|Runic Ward/);
    }
    if(name==="Horror's Flight"){
     assert.equal(expected.length,4);
     assert.doesNotMatch(expected.join(' '),/Raven-Touched|Crushing Fear/);
    }
    if(name==='Facebreaker')assert.deepEqual(expected,['Stun buildup: 30–50% increased']);
    if(name==='Thunderfist')assert.ok(expected.includes('Unarmed melee attack critical hit chance: +0.1–1.1%'));
    if(name==="Kitoko\x27s Current")assert.ok(expected.includes('Attack and Cast Speed: 10–15% reduced'));
    if(name==='Blistering Bond')assert.ok(expected.includes('Cold Resistance: −15% to −10%'));
    if(name==='Evergrasping Ring')assert.match(expected.join(' '),/Allies.*15–25%.*Enemies.*6–12%/);
    if(name==="Ventor's Gamble")assert.match(expected.join(' '),/25% reduced to 25% increased.*−40% to \+40%/);
    assert.ok(await rolls.evaluate(r=>r.scrollWidth<=r.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),id);
    await p.goBack();await q.waitFor();assert.equal(await q.inputValue(),name);
    assert.equal(await scope.inputValue(),'current');
   }
   assert.equal(berekAdditions,6);assert.equal(lines-berekAdditions,108);assert.equal(gloveLines,79);
   const exceptions=priorGloves.filter(([id])=>!currentGloves.some(([key])=>key===id));
   assert.deepEqual(exceptions.map(([id])=>id).sort(),["unique:atziri-s-acuity:regular","unique:blessed-bonds:regular","unique:blueflame-bracers:regular","unique:caged-mammoth:regular","unique:candlemaker:regular","unique:deathblow:regular","unique:doedre-s-tenure:regular","unique:dreadfist:regular","unique:empire-s-grasp:regular","unique:idle-hands:regular","unique:killjoy:regular","unique:nightscale:regular","unique:pledge-of-absolution:regular","unique:treefingers:regular"]);
   assert.equal(exceptions.length,14);
   for(const [id,{name}] of exceptions){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=panel(name);
    await pane.locator('.entry-rail-header h3').waitFor();
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    assert.equal(await pane.locator('[data-reviewed-properties][data-unique-roll-source]').count(),0,id);
    if(name==='Caged Mammoth'){
     assert.equal(id,'unique:caged-mammoth:regular');
     const change=pane.getByText('Documented change',{exact:true}).locator('xpath=following-sibling::dd[1]');
     await change.waitFor();
     assert.equal(await change.innerText(),'Way of the Stonefist modifiers added in 1.0.1. Read official source ↗',id);
     assert.equal(await change.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/24252',id);
     assert.equal(await pane.locator('[data-item-acquisition]').count(),0,id);
    }
    if(name==='Blessed Bonds')await pane.getByText(/no longer obtainable/).waitFor();
    if(name==='Dreadfist')await pane.locator('[data-reviewed-properties]').getByText('Critical Hits and Impale',{exact:true}).waitFor();
   }
   console.log('PASS',engine,width,'24 Gloves, 79 selected rolls, 12 existing cards, one discontinued archive, one new 1.0.1 named card.');
   for(const [id,{name}] of rings.filter(([,r])=>held.has(r.name)||r.change_evidence==='documented_change')){
    assert.equal(props[id],undefined,id);
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=panel(name);
    await pane.locator('.entry-rail-header h3').waitFor();
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    const review=pane.locator('[data-reviewed-properties]');
    const named=namedCurrent[id];
    if(named){
     const currentAilment=['unique:venopuncture:regular','unique:icefang-s-orbit:regular'].includes(id);
     assert.ok(currentAilment||['unique:the-taming:regular','unique:original-sin:regular','unique:seed-of-cataclysm:regular'].includes(id),id);
     const now=pane.locator('[data-named-ring-native]');
     await now.waitFor();
     assert.equal(await now.getByRole('heading',{name:'Current stats',exact:true}).count(),1,id);
     assert.equal(await now.locator('p').first().innerText(),named.base,id);
     assert.deepEqual(await now.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers'],id);
     assert.deepEqual(await now.locator('ul').nth(0).locator('li').allTextContents(),named.implicit,id);
     assert.deepEqual(await now.locator('ul').nth(1).locator('li').allTextContents(),named.explicit,id);
     assert.deepEqual(await now.locator('a').evaluateAll(a=>a.map(x=>x.href)),[named.source,named.corroboration,...(named.equipProof?[named.equipProof.source]:[])],id);
     const equip=now.locator('.item-detail-requirements');
     if(id==='unique:the-taming:regular'){
      assert.equal(await equip.innerText(),'Equip requirements: level 42',id);
     }else if(id==='unique:original-sin:regular'){
      assert.equal(await equip.innerText(),'Equip requirements: level 20',id);
      assert.equal(await now.getByRole('link',{name:'Equip requirement source ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Original_Sin#:~:text=ChaosResistance');
     }else if(currentAilment){
      assert.equal(await equip.innerText(),'Equip requirements: level 36',id);
      assert.equal(await now.getByRole('link',{name:'Equip requirement source ↗',exact:true}).getAttribute('href'),named.equipProof.source,id);
      const older=pane.locator('[data-item-before-comparison]');
      assert.equal(await older.count(),1,id);assert.equal(await older.getAttribute('open'),null,id);
      assert.doesNotMatch(await now.innerText(),/10–20% chance|Unpoisoned|Unbleeding/i,id);
     }else{
      assert.ok(named.equipHold,id);
      assert.equal(await equip.count(),0,id);
      assert.doesNotMatch(await pane.innerText(),/Required level|no (?:level|equip) requirement/i,id);
     }
     assert.equal(await review.locator('li').count(),0,id);
     assert.equal(await review.locator('dt').count(),0,id);
    }else if(id==='unique:glowswarm:regular'){
     assert.deepEqual(accessory[id].rows,[['Required level','1','https://poe2db.tw/us/Glowswarm']]);
     const current=pane.locator('[data-current-accessory-base]');
     await current.waitFor();
     assert.match(await current.innerText(),/^Base: Lazuli Ring/);
     assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/glowswarm/');
     assert.doesNotMatch(await pane.innerText(),/Required level|no (?:level|equip) requirement/i,id);
     assert.equal(await review.count(),0,id);
     const facts=pane.locator('[data-unique-verified-modifiers] li');
     const lines=await facts.allTextContents();
     assert.ok(lines.some(x=>/0[.]3–0[.]5.*charges/i.test(x)),id);
     assert.ok(lines.some(x=>/Guard equal to 100%.*4 seconds/i.test(x)),id);
    }else if(accessory[id]){
     await review.waitFor();
     const li=await review.locator('li').allTextContents();
     const dl=await review.locator('dt').evaluateAll(terms=>terms.map(term=>{
      const detail=term.nextElementSibling;
      const value=[...detail.childNodes].filter(x=>x.nodeType===Node.TEXT_NODE).map(x=>x.textContent).join('').trim();
      return [term.textContent,value,detail.querySelector('a')?.href];
     }));
     if(li.length)assert.deepEqual(li,mergedVerifiedRingRows(id,name).map(([l,v])=>l+': '+v),id);
     else assert.deepEqual(dl,mergedVerifiedRingRows(id,name),id);
    }else assert.equal(await review.count(),0,id);
    if(held.has(name))await pane.getByText(/^Older source \(0\.5\.5\): item name only\.$/).waitFor();
   }
   console.log('PASS',engine,width,'30 Rings with 108 selected lines, six new Berek fields, one fixed effect, seven existing, three archive references and one current acquisition-only ring.');
   // This separate block checks version scope, not rapid History API churn.
   // Start a fresh document so WebKit's per-document state-write quota cannot
   // carry over from the exhaustive Unique catalogue checks above.
   const fixtureErrors=[];
   p.on('pageerror',error=>fixtureErrors.push(error.message));
   await p.goto('about:blank');
   await p.goto(base+'#items');
   await q.waitFor();
   await scope.waitFor();
   for(const [slug,name,expect] of fixtures){
    if(!(new URL(p.url()).hash==='#items'))await p.goto(base+'#items');
    await q.fill(name);await scope.selectOption('all');
    const row=p.getByRole('button',{name:'Details for '+name,exact:true});
    await row.waitFor();assert.equal(await row.count(),1);
    const id='base:'+slug+':regular';
    assert.equal(await row.getAttribute('data-item-id'),id);
    await scope.selectOption('historic');await row.waitFor({state:'detached'});
    await scope.selectOption('current');await row.waitFor();
    const text=await row.locator('..').locator(':scope > p').first().innerText();
    assert.match(text,/ · 1\.0\b/);
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=p.getByRole('region',{name:name+' item details',exact:true});
    const archive=pane.locator('[data-item-historical-ranges]');
    await archive.getByText('Older built-in modifiers (0.5.5.10)',{exact:true}).click();
    const terms=pane.locator('[data-reviewed-properties] dl dt');
    const values=await terms.evaluateAll(ts=>ts.filter(t=>t.textContent.trim()==='Implicit').map(t=>[...t.nextElementSibling.childNodes]
     .filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim()));
    assert.deepEqual(values.sort(),reviewed[slug].slice().sort(),id);
    if(slug==='iron-ring'){
     const current=pane.locator('[data-reviewed-properties]').getByText('Implicit',{exact:true}).locator('+ dd');
     assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/ring_iron_ring/',id);
    }
    const actual=await archive.innerText();
    for(const t of expect)assert.match(actual,t,id);
    assert.equal(await archive.getByText('These records don’t establish 1.0 stats or availability.',{exact:true}).count(),1,id);
    assert.doesNotMatch(actual,/requirements|equip level/i);
    assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation]').count(),0);
    assert.match(await archive.getByRole('link',{name:'Source for the older stats ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
   }
   for(const slug of ['two-stone-ring','runemastered-heavy-belt','runemastered-veridical-chain']){
    await p.goto(base+'#item='+encodeURIComponent('base:'+slug+':regular'));
    await p.getByText(/Item link not found\./).waitFor();
   }

   const new15=[["unique:clear-skies:regular","Clear Skies","Tablet"],["unique:cruel-hegemony:regular","Cruel Hegemony","Tablet"],["unique:freedom-of-faith:regular","Freedom of Faith","Tablet"],["unique:mastered-domain:regular","Mastered Domain","Tablet"],["unique:season-of-the-hunt:regular","Season of the Hunt","Tablet"],["unique:the-burden-of-leadership:regular","The Burden of Leadership","Sanctum Relic"],["unique:the-changing-seasons:regular","The Changing Seasons","Sanctum Relic"],["unique:the-desperate-alliance:regular","The Desperate Alliance","Sanctum Relic"],["unique:the-grand-project:regular","The Grand Project","Tablet"],["unique:the-last-flame:regular","The Last Flame","Sanctum Relic"],["unique:the-peacemaker-s-draught:regular","The Peacemaker's Draught","Sanctum Relic"],["unique:unforeseen-consequences:regular","Unforeseen Consequences","Tablet"],["unique:visions-of-paradise:regular","Visions of Paradise","Tablet"],["unique:wraeclast-besieged:regular","Wraeclast Besieged","Tablet"],["unique:the-master-s-reach:regular","The Master's Reach","Gloves"],["unique:dreamer-s-benediction:regular","Dreamer's Benediction","Gloves"]];
   const addedIds=new Set(new15.map(([id])=>id));
   assert.equal(addedIds.size,16);
   assert.equal(items.filter(([id])=>addedIds.has(id)).length,16);
   const actualIndex=await (await p.request.get(base+'data/item-catalogue/index.json')).json();
   const actualRows=new Map(actualIndex.items.map(row=>[row.id,row]));
   assertFixedUpgradeIndex(actualIndex.items);assert.equal(actualRows.size,TOTAL);
   for(const [id,name,slot] of new15){
    const row=actualRows.get(id);
    assert.deepEqual([row.id,row.name,row.kind,row.slot,row.variant,row.change_evidence],[id,name,'unique',slot,'regular',id==='unique:mastered-domain:regular'?'documented_change':'no_documented_change']);
    assert.equal(row.historical_identity,undefined);
    const exactArt=require('../docs/poe2/data/item-catalogue-unique-art.json')[id];
    if(id==='unique:the-master-s-reach:regular')assert.equal(row.thumbnail,undefined,id+' current artwork remains held');
    else {assert.ok(exactArt,id);assert.deepEqual(row.thumbnail,{image:exactArt.image,width:exactArt.width,height:exactArt.height,badge:''},id);}
    const expected=props[id];assert.ok(expected?.length,id);
    if(width!==390&&!['unique:the-master-s-reach:regular','unique:dreamer-s-benediction:regular','unique:the-last-flame:regular','unique:wraeclast-besieged:regular','unique:mastered-domain:regular','unique:the-grand-project:regular'].includes(id))continue;
    await p.goto(base+'#item='+encodeURIComponent(id));
    const detail=panel(name),review=detail.locator('[data-reviewed-properties]');await review.waitFor();
    if(slot==='Gloves'){
     const facts=expected.filter(([label])=>label!=='How to get it');
     const actual=await review.locator('dl dt').evaluateAll(ts=>ts.map(t=>[t.textContent,[...t.nextElementSibling.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim(),t.nextElementSibling.querySelector('a')?.href]));
     assert.deepEqual(actual,facts,id);
     if(id==='unique:the-master-s-reach:regular'){
     assert.deepEqual(actual.slice(1,4),[
      ['Required level (1.0.1 item data)','65','https://vaal.tools/uniques/the_master_s_reach/'],
      ['Strength required (1.0.1 item data)','55','https://vaal.tools/uniques/the_master_s_reach/'],
      ['Intelligence required (1.0.1 item data)','55','https://vaal.tools/uniques/the_master_s_reach/']]);
     assert.equal(await review.getByRole('link',{name:'Vaal 1.0.1 item data ↗',exact:true}).count(),3,id);
     assert.doesNotMatch(await review.innerText(),/1\.0\.0c tooltip/);

     const grant=detail.locator('[data-current-item-reference]').getByRole('link',{name:'Untether ↗',exact:true}); await grant.waitFor(); assert.equal(await grant.count(),1,id); assert.equal(await grant.getAttribute('href'),'https://vaal.tools/skills/untether/',id);
     }else {
      assert.deepEqual(actual.slice(1,4),[['Required level (1.0.1 item data)','55','https://vaal.tools/uniques/dreamer_s_benediction/'],['Dexterity required (1.0.1 item data)','48','https://vaal.tools/uniques/dreamer_s_benediction/'],['Intelligence required (1.0.1 item data)','48','https://vaal.tools/uniques/dreamer_s_benediction/']]);
      assert.deepEqual(actual.find(x=>x[0]==='Maximum Energy Shield'),['Maximum Energy Shield','+30–50','https://vaal.tools/uniques/dreamer_s_benediction/']);
      assert.equal(await review.getByRole('link',{name:'PoeStash current league market ↗',exact:true}).getAttribute('href'),'https://www.poestash.com/poe2/market/item/dreamers-benediction');
      assert.doesNotMatch(await review.innerText(),/60–100/);
      const grant=detail.locator('[data-current-item-reference]').getByRole('link',{name:"Chayula's Grasp ↗",exact:true}); await grant.waitFor(); assert.equal(await grant.count(),1,id); assert.equal(await grant.getAttribute('href'),'https://vaal.tools/skills/chayula_s_grasp/',id);
     }
    }else{
     assert.deepEqual(await review.locator('li').allTextContents(),expected.filter(([label])=>label!=='How to get it').map(([label,value])=>label+': '+value),id);
     assert.equal(await review.getByRole('link',{name:'PoE2DB ↗',exact:true}).first().getAttribute('href'),expected[0][2],id);
     await review.getByText('Item effects',{exact:false}).first().waitFor();
    }
    const hotfixURL='https://pathofexile2.com/community/post/25208';
    if(id==='unique:mastered-domain:regular'){
     const change=detail.getByText("1.0.1 Hotfix 3: Mastered Domain Tablets should no longer drop already identified.",{exact:false});await change.waitFor();
     assert.equal(await change.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),hotfixURL,id);
    }else{assert.equal(await detail.locator('a[href="'+hotfixURL+'"]').count(),0,id);}
    const acquire=expected.find(([label])=>label==='How to get it');
    const note=detail.locator('[data-item-acquisition]');
    assert.equal(await note.count(),acquire?1:0,id);
    if(acquire){assert.ok((await note.innerText()).startsWith(acquire[1]),id);assert.equal(await note.getByRole('link').getAttribute('href'),acquire[2],id);}
    if(exactArt){const artLink=detail.locator('.item-catalogue-art a').filter({hasText:/PoE2DB/});await artLink.first().waitFor();assert.equal(await artLink.first().getAttribute('href'),exactArt.source,id);assert.match(await detail.locator('.item-catalogue-art').innerText(),/Artwork matched to 1\.0\.1 item.*© Grinding Gear Games/,id);}
    else assert.equal(await detail.locator('figure[data-catalogue-art]').count(),0,id);
   }
   for(const [id,name,slot,ver] of [['unique:forgotten-by-time:regular','Forgotten By Time','Tablet','0.5.0'],['unique:the-remembered-tales:regular','The Remembered Tales','Sanctum Relic','0.3.0']]){
    const row=actualRows.get(id);assert.equal(row.historical_identity,true);assert.equal(row.slot,slot);
    await p.goto(base+'#item='+encodeURIComponent(id));const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const note=panel.locator('[data-historical-disabled101]');await note.waitFor();assert.match(await note.innerText(),new RegExp('GGG disabled drops in '+ver.replaceAll('.','[.]')));
    assert.equal(await note.getByRole('link',{name:'GGG '+ver+' notes ↗'}).count(),1);
    assert.equal(await panel.locator('[data-item-acquisition],[data-current-named-upgrade],figure[data-catalogue-art]').count(),0);
   }
   for(const [id,name,slot,category,phrase,source,linkName] of [
    ["unique:demigod-s-virtue:regular","Demigod's Virtue","Helmet","race_prize","not a normal drop","https://www.pathofexile.com/forum/view-thread/3782632","GGG race announcement ↗"],
    ["unique:the-dancing-dervish:regular","The Dancing Dervish","One Hand Sword","drop_disabled_report","Older accidental copies were reported","https://poe2db.tw/us/Unrevealed","Drop-disabled item list ↗"]
   ]){
    const row=actualRows.get(id);assert.equal(row.historical_identity,true);assert.equal(row.slot,slot);assert.equal(row.historical_special_lookup,category);
    await p.goto(base+'#item='+encodeURIComponent(id));const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const note=panel.locator('[data-historical-special-lookup="'+category+'"]');await note.waitFor();assert.ok((await note.innerText()).includes(phrase));
    assert.equal(await note.getByRole('link',{name:linkName,exact:true}).getAttribute('href'),source);
    assert.equal(await panel.locator('[data-item-acquisition],[data-current-named-upgrade],figure[data-catalogue-art]').count(),0);
   }
   assert.deepEqual(fixtureErrors,[],'Version scope fixtures must not throw page errors');
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS',engine,'390/1920: version scope, regular historical exact links, two-endpoint ranges, and no ambiguous variant cards.');
})().catch(e=>{console.error(e);process.exitCode=1;});
