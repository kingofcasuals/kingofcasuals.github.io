'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const all=require('../docs/poe2/data/item-current-unique-profiles.json');
const {items}=require('../docs/poe2/data/item-catalogue-1.0.0.json');
const refs=Object.entries(all).filter(([,spec])=>spec.evidence==='pob_repoe');
assert.equal(refs.length,93);
assert.equal(Object.keys(all).length,95);
const equipData=file=>require('../docs/poe2/data/item-named-'+file+'.json').rows;
const named=new Map();
for(const [file,kind,credit] of [
 ['body-armour-equip20','armour','Vaal equip requirements ↗'],
 ['armour-equip42','armour','Vaal equip requirements ↗'],
 ['held-armour-equip3','held armour','Named armour requirements ↗'],
 ['ranged-equip3','ranged','Named weapon requirements ↗'],
 ['talisman-shyaba-equip3','talisman','Named weapon requirements ↗'],
 ['focus-equip4','focus','Named Focus requirements ↗'],
]){
 for(const [id,e] of Object.entries(equipData(file))){
  assert.ok(!named.has(id),id+' duplicate named equip mapping');
  named.set(id,{kind,credit,e});
 }
}
for(const [id,name,base,level,strength] of [
 ['unique:quecholli:regular','Quecholli','Crumbling Maul',38,68],
 ['unique:the-hammer-of-faith:regular','The Hammer of Faith','Giant Maul',61,108],
]){
 named.set(id,{kind:'mace',credit:'Mobalytics equip requirements ↗',e:{name,base,equip:{level,strength},source:'https://mobalytics.gg/poe-2/database/weapons/'+id.split(':')[1]}});
}
const gatesFor=(values,name)=>Object.entries(values||{}).map(([key,value])=>{
 assert.ok(['level','strength','dexterity','intelligence'].includes(key)&&Number.isInteger(value)&&value>0,name+' '+key);
 return key==='level'?'level '+value:value+' '+key[0].toUpperCase()+key.slice(1);
}).sort();
const exactLink=async (block,name,href,id)=>{
 const link=block.getByRole('link',{name,exact:true});
 assert.equal(await link.count(),1,id+' '+name+' count');
 assert.equal(await link.getAttribute('href'),href,id+' '+name);
};
const poppet='unique:the-flesh-poppet:regular';
const focus=new Set([poppet,'unique:the-eternal-spark:regular','unique:atsak-s-sight:regular','unique:the-smiling-knight:regular','unique:wings-of-caelyn:regular','unique:prayers-for-rain:regular','unique:greymake:regular','unique:bursting-decay:regular']);
const neg=[['unique:prism-guardian:regular','Prism Guardian'],['unique:liminal-coil:regular','Liminal Coil'],['unique:silks-of-veneration:regular','Silks of Veneration'],['unique:grip-of-kulemak:regular','Grip of Kulemak']];
const normalize=s=>s.replace(/(\d)-(\d)/g,'$1–$2');
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#items');
   await p.getByRole('button',{name:'Show items',exact:true}).waitFor();
   const region=name=>p.getByRole('region',{name:name+' item details',exact:true});
   const subset=width===390?refs:refs.filter(([id])=>focus.has(id));
   assert.ok(subset.length>=3);
   for(const [id,v] of subset){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=region(v.name), section=pane.locator('[data-current-unique-reference]');
    const currentAtsak=id==="unique:atsak-s-sight:regular";
    await section.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    const src=section.getByRole('link',{name:'Path of Building reference ↗',exact:true});
    const expected='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/'+v.pob_file+'#L'+v.source_lines[0]+'-L'+v.source_lines[1];
    assert.equal(await src.getAttribute('href'),expected);
    assert.equal(await section.count(),1);
    const expectedModifiers=v.stats.map(([kind,text])=>[kind,normalize(text),null]);
    if(id===poppet){
     const index=v.stats.findIndex(line=>line[2]===22);
     assert.ok(index>=0);
     assert.deepEqual(v.stats.slice(index,index+3),[
      ['fixed_effect','Copy a random Modifier from each enemy in your Presence when',22],
      ['fixed_effect','you Shapeshift to an Animal form',23],
      ['fixed_numeric','Modifiers gained this way are lost after 30 seconds or when you next Shapeshift',24],
     ]);
     expectedModifiers.splice(index,2,['fixed_effect','Copy a random Modifier from each enemy in your Presence when you Shapeshift to an Animal form','22–23']);
    }
    if(id==='unique:rampart-raptor:regular'){
     const index=v.stats.findIndex(line=>line[2]===50);
     assert.ok(index>=0);
     assert.deepEqual(v.stats.slice(index,index+2),[
      ['fixed_numeric','Bolts fired by Crossbow Attacks have 100% chance to not',50],
      ['fixed_effect',"expend Ammunition if you've Reloaded Recently",51],
     ]);
     expectedModifiers.splice(index,2,['fixed_numeric',"Bolts fired by Crossbow Attacks have 100% chance to not expend Ammunition if you've Reloaded Recently",'50–51']);
    }
    if(id==='unique:deathrattle:regular'){
     const raw=v.stats.findIndex(line=>line[2]===31);
     assert.equal(v.unique_id,133);
     assert.deepEqual(v.stats[raw],['range','(20-40)% increased Spell Damage',31,['UniqueSpellDamageOnWeapon1',1323]]);
     expectedModifiers.splice(raw,1);
     const dispute=section.locator('[data-item-deathrattle-spell-conflict]');
     assert.equal(await dispute.count(),1);
     assert.match(await dispute.innerText(),/tooltip says 13–16% more.*raw 1\.0\.0b item text says 20–40% increased/);
     await exactLink(dispute,'Vaal tooltip and raw item data ↗','https://vaal.tools/uniques/deathrattle/',id);
     await exactLink(dispute,'PoE2DB modifier ↗','https://poe2db.tw/us/Deathrattle#:~:text=more%20Spell%20Damage',id);
    }
    const spark=id==='unique:the-eternal-spark:regular';
    assert.equal(await section.locator('[data-eternal-spark-flask-recovery="1.0.0c"]').count(),spark?1:0,id);
    if(spark){
     assert.equal(v.unique_id,137);assert.equal(v.base,'Crystal Focus');assert.equal(v.pob_file,'focus.lua');
     const raw=v.stats.findIndex(line=>line[2]===58);
     assert.deepEqual(v.stats[raw],['fixed_numeric','40% increased Mana Regeneration Rate while stationary',58]);
     assert.equal(v.stats.filter(line=>line[1]==='40% increased Mana Regeneration Rate while stationary').length,1);
     assert.deepEqual(v.stats.filter(line=>line[1]==='40% increased Mana Regeneration Rate'),[['fixed_numeric','40% increased Mana Regeneration Rate',56]]);
     expectedModifiers.splice(raw,1);
     expectedModifiers.push(['fixed_numeric','100% more Mana Recovery from Flasks',null]);
     await exactLink(section,'1.0.0c item tooltip ↗','https://vaal.tools/uniques/the_eternal_spark/',id);
     await exactLink(section,'Matching item stats ↗','https://poe2db.tw/us/The_Eternal_Spark',id);
    }
    assert.equal(await section.locator('[data-atsak-current-poison="1.0.0c"]').count(),currentAtsak?1:0,id);
    if(currentAtsak){
     assert.equal(v.unique_id,74);assert.equal(v.base,'Veiled Mask');
     const i=v.stats.findIndex(x=>x[2]===485);assert.deepEqual(v.stats[i],['fixed_effect','Critical Hits Poison the enemy',485]);
     expectedModifiers[i]=['fixed_effect','Ambushing Hits inflict Poison',null];
     await exactLink(section,'1.0.0c named item data ↗','https://vaal.tools/uniques/atsak_s_sight/',id);
    }
    const renderModifiers=section.locator('[data-unique-modifier-kind]');
    assert.deepEqual(await renderModifiers.evaluateAll(rows=>rows.map(x=>[
     x.dataset.uniqueModifierKind,x.textContent,x.getAttribute('data-unique-modifier-source-lines'),
    ])),expectedModifiers,v.name);
    const visible=await section.innerText();
    const req=await section.locator('.item-detail-requirements').allTextContents();
    assert.ok(req.length<=1,v.name+' duplicate requirements');
    const lines=(req[0]||'').split(' · ');
    const readGate=label=>lines.filter(line=>line.startsWith(label)).map(line=>line.slice(label.length).split(', ').sort());
    const labels={base:'Base requirements: ',named:'Equip requirements: ',unique:'Unique equip level: '};
    const binding=named.get(id);
    if(binding){
     const {kind,credit,e}=binding;
     assert.equal(e.name,v.name,id+' named requirements identity');
     assert.equal(e.base,v.base,id+' named requirements base');
     assert.deepEqual(readGate(labels.base),[],id+' no unsourced base fallback');
     assert.deepEqual(readGate(labels.unique),[],id+' no duplicate unique level');
     const starterDropOnly={
      'unique:innsmouth:regular':['Innsmouth',2392,'innsmouth'],
      'unique:wings-of-caelyn:regular':['Wings of Caelyn',2381,'wings_of_caelyn'],
      'unique:luminous-pace:regular':['Luminous Pace',2500,'luminous_pace'],
     }[id];
     if(starterDropOnly){
      const [name,raw,slug]=starterDropOnly;
      assert.equal(v.name,name);
      assert.deepEqual(gatesFor(e.namedEquip||e.equip,id),['level 1'],id+' exact superseded display input');
      assert.deepEqual(readGate(labels.named),[],id+' do not promote a drop fallback');
      const hold=section.locator('[data-armour-equip-level-hold]');
      assert.equal(await hold.count(),1,id);
      assert.match(await hold.innerText(),/Equip level unknown\. In 1\.0, level 1 is the base’s drop level\./);
      assert.deepEqual(await hold.locator('a').evaluateAll(a=>a.map(x=>x.href)),['https://vaal.tools/uniques/'+slug+'/#:~:text='+raw]);
      assert.equal(await section.getByRole('link',{name:credit,exact:true}).count(),0,id);
     }else if(e.equipHold){
      assert.equal(id,'unique:deathrattle:regular');
      assert.deepEqual(e.equipHold,{reason:'display_fallback_matches_drop_level_only',namedReqLevel:0,regularBaseReqLevel:0,regularBaseDropLevel:1,regularBaseId:2575});
      assert.equal(await section.getAttribute('data-named-focus-level-held'),'');
      assert.deepEqual(readGate(labels.named),[],id+' explicitly held equip');
      await exactLink(section,'Named Focus reference ↗',e.source,id);
      assert.equal(await section.getByRole('link',{name:credit,exact:true}).count(),0);
     }else{
      const known=gatesFor(e.namedEquip||e.equip,id);
      assert.ok(known.length,id+' nonempty named requirements');
      assert.deepEqual(readGate(labels.named),[known],id+' exact named requirements');
      await exactLink(section,credit,e.source,id);
      if(e.corroboration)await exactLink(section,kind==='armour'?'PoE2DB equip requirements ↗':'Second requirements source ↗',e.corroboration,id);
      if(id==='unique:prayers-for-rain:regular')assert.deepEqual(readGate(labels.named),[['47 Intelligence','level 28']]);
      if(id==='unique:the-smiling-knight:regular')assert.deepEqual(readGate(labels.named),[['22 Dexterity','22 Strength','level 26']]);
      if(id==='unique:the-rat-cage:regular')assert.ok(lines.includes('Bare base requirement: 54 Dexterity before the item’s modifier'));
      if(id==='unique:shyaba:regular')assert.ok(lines.includes('Bare base requirement: 52 Strength before the item’s modifiers'));
     }
    }else{
     const baseEquip={...v.base_equip};
     if(v.unique_equip_level)delete baseEquip.level;
     const gates=gatesFor(baseEquip,v.name);
     assert.deepEqual(readGate(labels.named),[],v.name+' no named promotion without proof');
     assert.deepEqual(readGate(labels.base),gates.length?[gates]:[],v.name+' exact base requirements');
     assert.deepEqual(readGate(labels.unique),v.unique_equip_level?[[String(v.unique_equip_level[0])]]:[],v.name+' exact unique level');
    }
    assert.doesNotMatch(visible,/\b(?:0 (?:Strength|Dexterity|Intelligence)|undefined)\b/);
    assert.equal(await pane.locator('[data-reviewed-properties] dd,[data-reviewed-properties] li').count(),0,v.name+' duplicate stats');
    assert.equal(await pane.locator('[data-current-unique-patch]').count(),0,v.name);
    const older=pane.locator('[data-item-older-sources]');
    const summary=older.locator(':scope > summary');
    assert.equal(await older.count(),1,v.name);
    assert.equal(await summary.innerText(),'Older sources (0.5.5)',v.name);
    assert.equal(await older.getAttribute('open'),null,v.name);
    assert.equal(await older.getByRole('link').count(),0,v.name+' archive links exposed by default');
    assert.equal(await pane.getByText(/^0\.5\.5 item name only\.$/).count(),0,v.name);
    if(currentAtsak){
     assert.equal(await section.getByRole('heading',{name:'Current stats',exact:true}).count(),1);
     assert.equal(await section.locator('[data-atsak-current-poison]').innerText(),'Ambushing Hits inflict Poison');
     const historical=section.locator('[data-atsak-older-poison]');
     assert.equal(await historical.getAttribute('open'),null);
     assert.match(await historical.textContent(),/1\.0\.0b Poison trigger.*Critical Hits Poison the enemy/);
     assert.doesNotMatch(await section.innerText(),/Critical Hits Poison the enemy/);
     await historical.locator('summary').press('Enter');
     assert.equal(await historical.locator('p').evaluate(el=>el.firstChild.textContent),'Critical Hits Poison the enemy · ');
     await exactLink(historical,'Old modifier reference ↗',expected,id);
     assert.equal(await section.locator('[data-atsak-current-poison]').count(),1);
     await historical.locator('summary').press('Space');
     assert.equal(await historical.getAttribute('open'),null);
     const newer=pane.locator('[data-item-patch-announcement="1.0.0c"]');
     assert.equal(await newer.count(),1);
     assert.match(await newer.innerText(),/The Poison trigger changed in this patch/);
     assert.doesNotMatch(await newer.innerText(),/Critical Hits Poison the enemy/);
     assert.equal(await newer.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
     assert.equal(await section.locator('[data-item-patch-announcement]').count(),0);
     const patch=pane.locator('[data-patch100b]');
     assert.ok(await patch.isVisible());
     assert.match(await patch.innerText(),/Removed an unintended granted skill/);
     assert.equal(await older.locator('[data-patch100b]').count(),0);
    }
    if(id==='unique:wings-of-caelyn:regular'){
     assert.ok(await summary.evaluate(el=>el.getBoundingClientRect().height>=44));
     await summary.press('Enter');
     assert.ok(await summary.evaluate(el=>el===document.activeElement));
     assert.notEqual(await older.getAttribute('open'),null);
     const links=older.getByRole('link'), evidence=items[id].identity_evidence;
     assert.deepEqual(await links.evaluateAll(a=>a.map(x=>x.href)),[evidence.origin,evidence.corroboration]);
     for(const i of [0,1]){
      await p.keyboard.press('Tab');
      assert.ok(await links.nth(i).evaluate(el=>el===document.activeElement));
     }
     await summary.press('Space');
     assert.equal(await older.getAttribute('open'),null);
     assert.ok(await summary.evaluate(el=>el===document.activeElement));
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),v.name+' overflow');
   }
   for(const [id,name] of width===390?neg:[]){
    await p.goto(base+'#item='+encodeURIComponent(id));const pane=region(name);
    await pane.waitFor();
    await p.waitForFunction(id=>{const x=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return x&&x.textContent.trim()&&!x.textContent.includes('Loading item details');},id);
    assert.equal(await pane.locator('[data-current-unique-reference],[data-item-older-sources]').count(),0,name);
   }
   console.log('PASS',engine,width,subset.length,'exact PoB/RePoE reference cards; no duplicated selected stats; protected negatives at 390');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
