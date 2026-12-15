'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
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
   for(const [v,count] of [['current',1496],['historic',19],['all',1515]]){
    await scope.selectOption(v);await p.getByText('Showing 1–'+Math.min(count,25)+' of '+count+' matching items.',{exact:true}).waitFor();
   }
   // Check the entire regular Ring family through the 1.0 picker. The three
   // Sekhema archive names are internal IDs, not three extra current rings.
   const read=f=>JSON.parse(require('node:fs').readFileSync(new URL('../docs/poe2/data/'+f,'file://'+__filename)));
   const props=read('item-properties-1.0.json');
   const items=Object.entries(read('item-catalogue-1.0.0.json').items);
   assert.deepEqual(props['unique:kalandra-s-touch:regular'],[['Effect','Reflects the opposite ring.','https://poe2db.tw/us/Kalandras_Touch']]);
   assert.deepEqual(props['unique:thrillsteel:regular'],[['Effect','Grants Onslaught.','https://poe2db.tw/us/Thrillsteel']]);
   const fixed=['unique:kalandra-s-touch:regular','unique:thrillsteel:regular','unique:kaom-s-heart:regular','unique:pillar-of-the-caged-god:regular','unique:tabula-rasa:regular'];
   const extraSlots=['Amulet','Helmet','Body armour','Boots','Belt'];
   const extra=items.filter(([id,r])=>r.kind==='unique'&&extraSlots.includes(r.slot)&&!fixed.includes(id)&&r.variant==='regular'&&
     r.change_evidence==='no_documented_change'&&props[id]?.every(line=>line[2].startsWith('https://poe2db.tw/us/')));
   assert.deepEqual(extraSlots.map(s=>extra.filter(([,r])=>r.slot===s).length),[12,42,40,14,12]);
   // The Body Armour release adds exactly one reviewed property to each
   // of these existing cards. Keep the original older-coverage tally
   // after accounting for these exact current additions, not by slot.
   const bodyArmourAdditions={
    'unique:atziri-s-splendour:regular':['Armour, Evasion and Energy Shield','80–120% increased','Atziris_Splendour'],
    'unique:lightning-coil:regular':['Lightning Resistance','−40% to −30%','Lightning_Coil'],
    'unique:queen-of-the-forest:regular':['Fire Resistance','−15% to −10%','Queen_of_the_Forest'],
    'unique:temporalis:regular':['Skill cooldown','−2 to −1 seconds','Temporalis'],
    'unique:the-barrow-dweller:regular':['Fire Resistance','−20% to −10%','The_Barrow_Dweller'],
   };
   let originalLineCount=0;
   for(const [id] of extra){
    const added=bodyArmourAdditions[id];
    if(added){
     const [label,value,slug]=added;
     const exact=[label,value,'https://poe2db.tw/us/'+slug];
     assert.deepEqual(props[id].filter(line=>line[0]===label&&line[1]===value),[exact],id);
     originalLineCount-=1;
    }
    originalLineCount+=props[id].length;
   }
   assert.ok(Object.keys(bodyArmourAdditions).every(id=>extra.some(([found])=>found===id)));
   assert.equal(originalLineCount,404);
   for(const id of ['the-mutable-star','husk-of-dreams','silks-of-veneration','the-sands-of-time','voll-s-protector','the-road-warrior']){
    assert.equal(props['unique:'+id+':regular'],undefined,id);
   }
   const moreSlots=['Talisman','Focus','Quiver','Flask','Mace','Warstaff','Bow','Crossbow','Staff'];
   const more=items.filter(([id,r])=>r.kind==='unique'&&moreSlots.includes(r.slot)&&r.variant==='regular'&&!fixed.includes(id)&&
     r.change_evidence==='no_documented_change'&&props[id]?.every(line=>line[2].startsWith('https://poe2db.tw/us/')));
   assert.deepEqual(moreSlots.map(s=>more.filter(([,r])=>r.slot===s).length),[3,7,6,4,14,5,9,2,1]);
   assert.equal(more.reduce((n,[id])=>n+props[id].length,0),152);
   assert.equal(more.flatMap(([id])=>props[id]).reduce((n,[,value])=>n+value.split('–').length-1,0),175);
   for(const slug of ['deathrattle','effigy-of-cruelty'])assert.doesNotMatch(JSON.stringify(props['unique:'+slug+':regular']),/Spell Damage/i);
   assert.doesNotMatch(JSON.stringify(props['unique:the-eternal-spark:regular']),/stationary|flask/i);
   assert.doesNotMatch(JSON.stringify(props['unique:the-whispering-ice:regular']),/Icestorm|Heart of Ice/);
   for(const slug of ['the-wailing-wall','wylund-s-stake','undying-hate','loreweave'])
    assert.equal(props['unique:'+slug+':regular'],undefined,slug);
   const gloves=items.filter(([,r])=>r.kind==='unique'&&r.slot==='Gloves');
   const currentGloves=gloves.filter(([,r])=>r.change_evidence==='no_documented_change'&&r.name!=='Dreadfist'&&r.name!=='Blessed Bonds');
   assert.deepEqual([gloves.length,currentGloves.length],[37,24]);
   const rings=items.filter(([,r])=>r.kind==='unique'&&r.slot==='Ring');
   const held=new Set(['Grip of Kulemak',..."Cold Fire Lightning".split(' ').map(s=>"Sekhema's Resolve "+s)]);
   const existing=rings.filter(([,r])=>r.change_evidence==='documented_change');
   const added=rings.filter(([id,r])=>r.change_evidence==='no_documented_change'&&!fixed.includes(id)&&!held.has(r.name));
   assert.deepEqual([rings.length,existing.length,added.length],[42,7,30]);
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   await scope.selectOption('current');
   for(const [id,{name}] of items.filter(([id])=>fixed.includes(id))){
    await q.fill(name);
    const row=p.getByRole('button',{name:'Details for '+name,exact:true});
    await row.waitFor();assert.equal(await row.getAttribute('data-item-id'),id);
    if(width===390)await row.tap();else await row.press('Enter');
    const pane=panel(name),section=pane.locator('[data-reviewed-properties][data-unique-fixed-source]');
    await section.waitFor();
    assert.equal(await pane.locator('[data-unique-roll-source]').count(),0);
    assert.equal(await section.getByRole('link').getAttribute('href'),props[id][0][2]);
    assert.deepEqual(await section.locator('li').allTextContents(),props[id].map(([label,value])=>label+': '+value));
    assert.match(await section.innerText(),/Fixed 1\.0 effects/);
    assert.doesNotMatch(await section.innerText(),/roll|–|obtainable|new in/i);
    assert.match(await pane.innerText(),/Older 0\.5\.5 reference/);
    assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
    await p.goBack();await q.waitFor();assert.equal(await q.inputValue(),name);
    assert.equal(await scope.inputValue(),'current');
   }
   let lines=0,gloveLines=0;
   // Exercise one case per slot on both screen sizes, including shared
   // variants, signed rolls and separate built-in and additional modifiers.
   const samples=extra.filter(([,r])=>['Horns of Brynden','Astramentis','The Vertex','Solus Ipse','Yoke of Suffering','Eventide Petals','Queen of the Forest',"Atziri's Step",'Bijouborne','Birthright Buckle','Ingenuity'].includes(r.name));
   assert.equal(samples.length,11);
   const moreSamples=more.filter(([,r])=>['Amor Mandragora','Effigy of Cruelty','The Lethal Draw','Opportunity','Seeing Stars',
    'Duality',"Death's Harp",'Mist Whisper','The Whispering Ice'].includes(r.name));
   assert.equal(moreSamples.length,9);
   for(const [id,{name,slot}] of [...added,...currentGloves,...samples,...moreSamples]){
    await q.fill(name);
    const row=p.getByRole('button',{name:'Details for '+name,exact:true});
    await row.waitFor();assert.equal(await row.getAttribute('data-item-id'),id);
    if(width===390)await row.tap();else await row.press('Enter');
    const pane=panel(name),rolls=pane.locator('[data-reviewed-properties][data-unique-roll-source]');
    await rolls.waitFor();
    const expected=props[id].map(([label,value])=>label+': '+value);
    if(slot==='Gloves')gloveLines+=expected.length;else if(slot==='Ring')lines+=expected.length;
    assert.deepEqual(await rolls.locator('li').allTextContents(),expected,id);
    assert.equal(await rolls.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll("'","").replaceAll(' ','_'));
    assert.match(await pane.innerText(),/Older 0\.5\.5 reference/,id);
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
   assert.equal(lines,108);assert.equal(gloveLines,79);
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
    assert.equal(await pane.locator('[data-reviewed-properties]').count(),0,id);
    if(held.has(name))await pane.getByText(/Historical record\./).waitFor();
   }
   console.log('PASS',engine,width,'30 Rings with 108 selected rolls, one fixed effect, seven existing and four held references.');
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
    assert.equal(await archive.getByText('These numbers are from older game files. They don’t tell you the 1.0 stats or if you can get the item.',{exact:true}).count(),1,id);
    assert.doesNotMatch(actual,/requirements|equip level/i);
    assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation]').count(),0);
    assert.match(await archive.getByRole('link',{name:'Source for the older stats ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
   }
   for(const slug of ['two-stone-ring','runemastered-heavy-belt','runemastered-veridical-chain']){
    await p.goto(base+'#item='+encodeURIComponent('base:'+slug+':regular'));
    await p.getByText(/Item link not found\./).waitFor();
   }
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS',engine,'390/1920: version scope, regular historical exact links, two-endpoint ranges, and no ambiguous variant cards.');
})().catch(e=>{console.error(e);process.exitCode=1;});
