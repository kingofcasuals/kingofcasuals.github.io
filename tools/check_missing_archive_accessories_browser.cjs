'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {assertRetained}=require('./retained_archive_properties.cjs');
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
   for(const [v,count] of [['current',1832],['historic',22],['all',1854]]){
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
   const currentGloves=gloves.filter(([,r])=>r.change_evidence==='no_documented_change'&&r.name!=='Dreadfist'&&r.name!=='Blessed Bonds');
   assert.deepEqual([gloves.length,currentGloves.length],[37,24]);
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
     assert.match(await pane.innerText(),/Older 0\.5\.5 reference/);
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
     assert.match(await pane.innerText(),/Older 0\.5\.5 reference/);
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
    const eshtera=id==='unique:eshtera-s-path:regular', currentWeapon=currentWeaponWitnesses[id];
    const named=namedCurrent[id];
   const pane=panel(name),rolls=pane.locator(named?(slot==='Amulet'?'[data-named-amulet-native]':'[data-named-ring-native]'):(typedBlistering||typedBijou)?'[data-current-projected-tooltip]':currentWeapon?'[data-current-weapon-tooltip="1.0.0b"]':rebuilt?'[data-current-armour-next]':frozen?'[data-current-armour-v2]':ref?'[data-current-unique-reference]':eshtera?'[data-reviewed-properties]':'[data-reviewed-properties][data-unique-roll-source]');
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
    if(named){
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
     assert.deepEqual(await rolls.locator('a').evaluateAll(links=>links.map(a=>a.href)),[named.source,named.corroboration],id);
     assert.equal(await pane.locator('[data-reviewed-properties][data-unique-roll-source] li').count(),0,id);
    }else if(eshtera){
     const href='https://poe2db.tw/us/Eshteras_Path';
     const group=rolls.getByRole('heading',{name:'1.0 item references',exact:true});
     const entries=group.locator('xpath=following-sibling::dl[1]');
     assert.deepEqual(await entries.locator('dt').evaluateAll(terms=>terms.map(term=>{
      const detail=term.nextElementSibling,link=detail.querySelector('a');
      return [term.textContent,[...detail.childNodes].filter(x=>x.nodeType===Node.TEXT_NODE).map(x=>x.textContent).join('').trim(),link.textContent,link.href];
     })),[
      ['Fire and Cold Resistance per equipped item with a Lightning Resistance modifier','+5–10%','PoE2DB ↗',href],
      ['Item rarity','10–20% increased','PoE2DB ↗',href],
      ['All attributes','+10–20','PoE2DB ↗',href],
      ['Required level (current Sapphire-jewel variant)','40','Vaal item data ↗','https://vaal.tools/uniques/eshtera_s_path/'],
     ]);
     const socket=pane.locator('[data-current-named-ring-socket]');
     assert.equal(await socket.count(),1);
     assert.equal(await socket.getByRole('heading',{name:'Jewel socket',exact:true}).count(),1);
     assert.equal(await socket.getByText('1 Jewel Socket · Sapphire Jewels only',{exact:true}).count(),1);
     assert.deepEqual(await socket.getByRole('link').evaluateAll(links=>links.map(a=>a.href)),[
      'https://vaal.tools/uniques/eshtera_s_path/','https://exilenexus.com/poe2/uniques/eshteras-path',
     ]);
     assert.doesNotMatch(await socket.innerText(),/Ruby|Emerald|loose jewel/i);
     assert.equal(await rolls.getByText('Compatible Jewels',{exact:true}).count(),0);
     assert.equal(await rolls.evaluate(el=>el.previousElementSibling?.hasAttribute('data-current-named-ring-socket')),true);
     assert.equal(await pane.getByText('Required level',{exact:true}).count(),0);
     assert.equal(await rolls.getByRole('heading',{name:'From the 1.0 patch notes',exact:true}).count(),0);
     assert.equal(await rolls.locator('[data-item-acquisition] a').getAttribute('href'),href+'#:~:text=Dropped%20by');
     assert.match(await rolls.locator('[data-item-acquisition]').innerText(),/Zarokh, the Temporal with The Burden of Leadership applied/);
     assert.equal(await pane.getByRole('heading',{name:'Patch changes · 1.0.0',exact:true}).count(),0);
    }else if(id==='unique:safrin-s-resolve:regular'||id==='unique:zaida-s-longevity:regular'){
     const ruby=id==='unique:safrin-s-resolve:regular';
     const [jewel,slug,db,corroboration,forbidden]=ruby?
      ['Ruby','safrin_s_resolve','Safrins_Resolve','https://exilenexus.com/poe2/uniques/safrins-resolve',/Sapphire|Emerald|loose jewel/i]:
      ['Emerald','zaida_s_longevity','Zaidas_Longevity','https://poe2db.tw/us/Equipment#:~:text=Zaida%27s%20Longevity%20Ring',/Ruby|Sapphire|loose jewel/i];
     const href='https://poe2db.tw/us/'+db;
     const htmlSource='https://vaal.tools/uniques/'+slug+'/';
     const exact=mergedVerifiedRingRows(id,name);
     const [moved]=exact.filter(([label])=>label==='Compatible Jewels');
     assert.deepEqual(moved,['Compatible Jewels',jewel+' Jewels only',href],id);
     assert.equal(exact.filter(([label])=>label==='Compatible Jewels').length,1,id);
     assert.deepEqual(await rolls.locator('li').allTextContents(),exact
      .filter(([label])=>!['Compatible Jewels','How to get it'].includes(label)).map(([label,value])=>label+': '+value),id);
     assert.equal(await rolls.locator('h4 .entity-link').getAttribute('href'),href,id);
     assert.equal(await rolls.getByText('Compatible Jewels',{exact:true}).count(),0,id);
     assert.equal(await rolls.evaluate(el=>el.previousElementSibling?.hasAttribute('data-current-named-ring-socket')),true,id);
     const socket=pane.locator('[data-current-named-ring-socket]');
     assert.equal(await socket.count(),1,id);
     assert.equal(await socket.getByRole('heading',{name:'Jewel socket',exact:true}).count(),1,id);
     assert.equal(await socket.getByText('1 Jewel Socket · '+jewel+' Jewels only',{exact:true}).count(),1,id);
     assert.deepEqual(await socket.getByRole('link').evaluateAll(links=>links.map(a=>a.href)),[htmlSource,corroboration],id);
     assert.doesNotMatch(await socket.innerText(),forbidden,id);
     const acquisition=rolls.locator('[data-item-acquisition]');
     assert.match(await acquisition.innerText(),/Zarokh, the Temporal with The Burden of Leadership applied/,id);
     assert.equal(await acquisition.locator('a').getAttribute('href'),href+'#:~:text=Dropped%20by',id);
     assert.match(await pane.innerText(),/Older 0\.5\.5 reference/,id);
    }else if(currentWeapon){
     const db='https://poe2db.tw/us/'+currentWeapon.db;
     assert.ok((await rolls.locator('p').first().innerText()).includes(currentWeapon.base),id);
     assert.deepEqual(await rolls.locator('[data-item-weapon-implicit] li').allTextContents(),currentWeapon.implicit,id);
     assert.deepEqual(await rolls.locator('[data-item-weapon-native] li').allTextContents(),currentWeapon.native,id);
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
     if(frozen.requirements)assert.ok((await rolls.innerText()).includes(frozen.requirements),id);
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
     const actualExpected=mergedVerifiedRingRows(id,name).filter(([label,value,source])=>label!=='How to get it'&&
       !(heldDoedre&&label==='Required level'&&value==='1'&&source==='https://poe2db.tw/us/Doedres_Damning')).map(([label,value])=>label+': '+value);
     if(heldDoedre){
      assert.equal(actualExpected.filter(line=>line==='Additional Curse limit: +1').length,1);
      assert.doesNotMatch(await pane.innerText(),/Required level|no (?:level|equip) requirement/i);
     }
     assert.deepEqual(await rolls.locator('li').allTextContents(),actualExpected,id);
     assert.equal(await rolls.locator('a:not([data-item-acquisition] a)').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll("'","").replaceAll(' ','_'));
     assert.match(await pane.innerText(),/Older 0\.5\.5 reference/,id);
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
   const exceptions=gloves.filter(([id])=>!currentGloves.some(([key])=>key===id));
   assert.equal(exceptions.length,13);
   for(const [id,{name}] of exceptions){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=panel(name);
    await pane.locator('.entry-rail-header h3').waitFor();
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    assert.equal(await pane.locator('[data-reviewed-properties][data-unique-roll-source]').count(),0,id);
    if(name==='Blessed Bonds')await pane.getByText(/no longer obtainable/).waitFor();
    if(name==='Dreadfist')await pane.locator('[data-reviewed-properties]').getByText('Critical Hits and Impale',{exact:true}).waitFor();
   }
   console.log('PASS',engine,width,'24 Gloves, 79 selected rolls, 12 existing cards, one discontinued archive.');
   for(const [id,{name}] of rings.filter(([,r])=>held.has(r.name)||r.change_evidence==='documented_change')){
    assert.equal(props[id],undefined,id);
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=panel(name);
    await pane.locator('.entry-rail-header h3').waitFor();
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    const review=pane.locator('[data-reviewed-properties]');
    const named=namedCurrent[id];
    if(named){
     assert.ok(['unique:the-taming:regular','unique:original-sin:regular','unique:seed-of-cataclysm:regular'].includes(id),id);
     const now=pane.locator('[data-named-ring-native]');
     await now.waitFor();
     assert.equal(await now.getByRole('heading',{name:'Current stats',exact:true}).count(),1,id);
     assert.equal(await now.locator('p').first().innerText(),named.base,id);
     assert.deepEqual(await now.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers'],id);
     assert.deepEqual(await now.locator('ul').nth(0).locator('li').allTextContents(),named.implicit,id);
     assert.deepEqual(await now.locator('ul').nth(1).locator('li').allTextContents(),named.explicit,id);
     assert.deepEqual(await now.locator('a').evaluateAll(a=>a.map(x=>x.href)),[named.source,named.corroboration],id);
     const equip=now.locator('.item-detail-requirements');
     if(id==='unique:the-taming:regular'){
      assert.equal(await equip.innerText(),'Equip requirements: level 42',id);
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
    if(held.has(name))await pane.getByText(/Historical record\./).waitFor();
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
    const values=await terms.evaluateAll(ts=>ts.filter(t=>t.textContent.trim()==='Implicit').map(t=>t.nextElementSibling.textContent.trim()));
    assert.deepEqual(values.sort(),reviewed[slug].slice().sort(),id);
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
   assert.deepEqual(fixtureErrors,[],'Version scope fixtures must not throw page errors');
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS',engine,'390/1920: version scope, regular historical exact links, two-endpoint ranges, and no ambiguous variant cards.');
})().catch(e=>{console.error(e);process.exitCode=1;});
