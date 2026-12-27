'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const armour=require('../docs/poe2/data/item-current-armour-variants.json').rows;
const amulets=require('../docs/poe2/data/item-current-amulet-native17.json').rows;
const equip=require('../docs/poe2/data/item-named-body-armour-equip20.json').rows;
const namedAmulets=require('../docs/poe2/data/item-named-amulet-native-full3.json').rows;
const held={'unique:vis-mortis:regular':'Vis Mortis','unique:the-rat-cage:regular':'The Rat Cage','base:vaal-cuirass:regular':'Vaal Cuirass'};
const granted={'base:absent-amulet:regular':'Absent Amulet','base:lament-amulet:regular':'Lament Amulet','base:portent-amulet:regular':'Portent Amulet'};
const tests=[...Object.entries(armour),...Object.entries(amulets),...Object.entries(granted).map(([id,name])=>[id,{name}]),...Object.entries(equip),...Object.entries(held).map(([id,name])=>[id,{name}])];
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [id,row] of tests){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errs=[];p.on('pageerror',e=>errs.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const area=p.getByRole('region',{name:row.name+' item details',exact:true});
   if(armour[id]){
    const panel=area.locator('[data-current-armour-variant="'+row.variant_key+'"]');
    await panel.waitFor({timeout:16000});
    const actual=await panel.locator('[data-item-armour-named-requirements] dd').allTextContents();
    const tabulaHold=id==='unique:tabula-rasa:regular';
    const wanted=['level','str','dex','int','no_attributes'].flatMap(k=>row.equipment.requires[k] && !(k==='level'&&(row.equipment.equipLevelHold||tabulaHold)) ? [k==='no_attributes'?'None':String(row.equipment.requires[k])]:[]);
    if(tabulaHold){
     const hold=panel.locator('[data-tabula-drop-level-hold]');
     assert.equal(await hold.count(),1);
     assert.match(await hold.innerText(),/^The tooltip shows level 1, also the base’s drop level\. Required level unknown\. Check the required level on the item before buying\./);
     assert.equal(await hold.getByRole('link',{name:'Exact item and base data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/tabula_rasa/#:~:text=Raw%20Data%20from%20Game%20Files');
     assert.equal(await panel.getByText('Required level',{exact:true}).count(),0);
    }
    assert.deepEqual(actual,wanted,id+' exact scoped gear');
    const v=await panel.innerText();
    assert.match(v,/1\.0\.0b/);
    assert.equal(await panel.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),row.sources.find(x=>x.includes('vaal.tools')));
    if(row.native?.variant_mechanic)assert.match(v,/Skill Gems have no Attribute Requirements/);
    if(row.native?.grant)assert.equal(await panel.getByText(row.native.grant.name,{exact:true}).count(),1);
    if(row.mode==='current_exact_variant'){
     assert.match(v,/208/);assert.match(v,/90–125/);
     assert.doesNotMatch(v,/Enduring Legacy.*13/);
     const alternatives=panel.locator('[data-fallen-formation-alternatives]');
     assert.equal(await alternatives.getAttribute('open'),null,id);
     await alternatives.getByText('Other identified variants',{exact:true}).press('Enter');
     assert.equal(await alternatives.getAttribute('open'),'',id);
     assert.match(await alternatives.innerText(),/alternatives, not combined rolls/);
     const atk=alternatives.getByRole('heading',{name:'Attack Damage copy',exact:true}).locator('..');
     const regen=alternatives.getByRole('heading',{name:'Life and Mana Regeneration copy',exact:true}).locator('..');
     assert.match(await atk.innerText(),/Allies in your Presence gain added Attack Damage equal to 10–15% of your main-hand weapon’s damage/);
     assert.doesNotMatch(await atk.innerText(),/Regenerate|Mana/);
     assert.match(await regen.innerText(),/2–4% of your maximum Life per second and Mana equal to 2–4% of your maximum Mana per second/);
     assert.doesNotMatch(await regen.innerText(),/10–15%|Attack Damage/);
     assert.equal(await atk.getByRole('link',{name:'Exact variant ↗'}).getAttribute('href'),'https://poe2db.tw/us/The_Fallen_Formation');
     assert.equal(await regen.getByRole('link',{name:'Exact variant ↗'}).getAttribute('href'),'https://poe2db.tw/The_Fallen_Formation');
     assert.equal(await alternatives.getByRole('link',{name:'Second variant reference ↗'}).getAttribute('href'),'https://poe2k.com/db/uniques/the-fallen-formation');
     assert.match(await area.innerText(),/patch|older cop/i);
    }
    if(row.mode==='common_partial_attribute_only')assert.doesNotMatch(v,/Required level|13–23/);
    if(row.mode==='current_equip_only')assert.doesNotMatch(v,/maximum Lightning Resistance|Movement Speed/);
   }else if(amulets[id]&&Object.hasOwn(namedAmulets,id)){
    const proof=namedAmulets[id], box=area.locator('[data-named-amulet-native]');
    assert.ok(proof);
    await box.waitFor({timeout:16000});
    assert.deepEqual(await box.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers',...(proof.grants?.length?['Granted skill']:[])]);
    assert.deepEqual(await box.locator('ul').nth(0).locator('li').allTextContents(),proof.implicit);
    assert.deepEqual(await box.locator('ul').nth(1).locator('li').allTextContents(),proof.explicit);
    if(proof.grants?.length)assert.deepEqual(await box.locator('ul').nth(2).locator('li').allTextContents(),proof.grants);
    assert.deepEqual(await box.locator(':scope > p.item-detail-source a').evaluateAll(links=>links.map(a=>a.href)),
     [proof.source,proof.corroboration,...(proof.equipWitness?[proof.equipWitness.source]:[])]);
    if(proof.instillHistory){
     const historical=box.locator('[data-named-amulet-instill-history]');
     assert.equal(await historical.getAttribute('open'),null);
     assert.equal(await historical.locator('a').getAttribute('href'),proof.instillHistory.source);
    }
    for(const {row:[label]} of row.rows)assert.equal(await area.getByText(label,{exact:true}).count(),0,id+' obsolete duplicate '+label);
    if(id==='unique:the-everlasting-gaze:regular'){
     assert.equal(await box.locator('.item-detail-requirements').count(),0);
     assert.doesNotMatch(await area.innerText(),/\b(?:equip|base) requirements?:|\brequired level\b|\brequires: level\b/i);
    }else{
     assert.equal(await box.locator('.item-detail-requirements').textContent(),'Equip requirements: level '+proof.level);
     if(id==='unique:xoph-s-blood:regular')assert.match(await area.locator('[data-reviewed-properties]').innerText(),/Xesht/);
    }
   }else if(amulets[id]){
    await area.getByText(row.rows[0].row[0],{exact:true}).waitFor({timeout:16000});
    for(const {row:[label,value,url]} of row.rows){
     const dt=area.getByText(label,{exact:true});
     assert.equal(await dt.count(),1,id+' unique visible label '+label);
     const dd=dt.locator('xpath=following-sibling::dd[1]');
     assert.ok((await dd.innerText()).includes(value),id+' exact value '+value);
     assert.equal(await dd.locator('a').last().getAttribute('href'),url);
    }
   }else if(equip[id]){
    const profile=area.locator('[data-named-body-equip="1.0.0b"]');await profile.waitFor({timeout:16000});
    const req=profile.locator('.item-detail-requirements');assert.equal(await req.count(),1);
    const rowText=await req.innerText();
    const expected=Object.entries({level:'level',strength:'Strength',dexterity:'Dexterity',intelligence:'Intelligence'}).flatMap(([key,label])=>row.namedEquip[key]?[key==='level'?label+' '+row.namedEquip[key]:row.namedEquip[key]+' '+label]:[]);
    assert.ok(rowText.startsWith('Equip requirements: '+expected.join(', ')),id+' exact verified named gate');
    assert.doesNotMatch(rowText,/Base requirements:/);
    assert.equal(await profile.getByRole('link',{name:'Vaal equip requirements ↗'}).getAttribute('href'),row.source);
    assert.equal(await profile.getByRole('link',{name:'PoE2DB equip requirements ↗'}).getAttribute('href'),row.corroboration);
    if(id==='unique:greed-s-embrace:regular')assert.doesNotMatch(rowText,/60 Strength/);
   }else if(held[id]){
    await area.getByRole('heading',{name:row.name+' item details',exact:true}).waitFor();
    if(id.startsWith('unique:'))await area.locator('[data-current-unique-reference]').waitFor({timeout:16000});
    else {
     const strength=area.getByText('Strength required',{exact:true});await strength.waitFor({timeout:16000});
     assert.match(await strength.locator('xpath=following-sibling::dd[1]').innerText(),/^60\b/);
    }
    assert.equal(await area.locator('[data-named-body-equip]').count(),0);
   }else{
    const grant=area.getByText('Grants one random Persistent Buff skill; the skill varies by copy.',{exact:false});
    await grant.waitFor({timeout:16000});
    assert.equal(await grant.count(),1);
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errs,[]);
   console.log('PASS',engine,width,id);
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
