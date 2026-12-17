'use strict';
const {fixtures:conditionals,assertConditionalAmulet}=require('./named_conditional_amulet_witness.cjs');
const {fixtures:copyAmulets,assertCurrentCopyAmulet}=require('./named_current_copy_amulet_witness.cjs');
const {cases:socketRings,assertSocketRingProfile}=require('./named_socket_ring_witness.cjs');
const {fixtures:beltProfiles,assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'), crypto=require('node:crypto');
const original=require.resolve('../docs/poe2/data/item-current-accessory-observations.json');
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(original)).digest('hex'),'2135436aa7b6571e04027eed33074c8eacc24635ac58d6300fd41e0f02ce6beb');
const data=require(original).items;
const {rows:amulets}=require('../docs/poe2/data/item-named-amulet-native-full3.json');
const {rows:rings}=require('../docs/poe2/data/item-named-ring-native-full4.json');
assert.deepEqual(Object.keys(rings).filter(id=>Object.hasOwn(data,id)).sort(),[
 'andvarius','blackheart','death-rush','icefang-s-orbit','ming-s-heart',
 'original-sin','perandus-seal','seed-of-cataclysm','snakepit','the-taming','venopuncture','vigilant-view'
].map(slug=>'unique:'+slug+':regular').sort(),
 'exact typed Rings intersecting the pinned accessory register; Berek cases have their own fixture');

const {rows:accessory}=require('../docs/poe2/data/item-current-accessory-base13.json');
const {fixtures:charmProfiles,assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
const migrated=new Set(['bijouborne','blistering-bond','coward-s-legacy','keelhaul','midnight-braid','nighthowl','ryslatha-s-coil','siegebreaker','the-gnashing-sash','umbilicus-immortalis','zerphi-s-genesis'].map(x=>'unique:'+x+':regular'));
assert.equal(Object.keys(data).length,92);
const base=new URL('/',process.argv[2]).href;
const clean=s=>s.replace(/\s+/g,' ').trim();
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of (process.env.GUIDE_WIDTHS||'390,1920').split(',').map(Number)){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   let n=0, remaps=0, holds=0, profiles=0;
   for (const [id,e] of Object.entries(data)){
    // Exercise catalogue route transitions without repeatedly cold-loading the entire guide.
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.getByRole('region',{name:e.name+' item details',exact:true});
    const block=pane.locator('[data-reviewed-properties]');
    const previous=[...e.rows,...Object.entries(e.labels).map(([before,after])=>[after,...e.prior.find(row=>row[0]===before).slice(1)])];
    // When a card intentionally graduates to its own exact current panel, require the whole
    // pinned profile to mount, with source, role, order and held equips, not just visibility.
    if(Object.hasOwn(charmProfiles,id)){
     for(const row of previous){
      const moved=id==='unique:breath-of-the-mountains:regular'&&row[0]==='Charges per use'&&row[1]==='10–15% reduced'
       ?['Charge cost modifier',row[1],row[2]]:row;
      assert.ok(accessory[id].replaceReviewed.some(old=>JSON.stringify(old)===JSON.stringify(moved)),id+' unmapped '+row[0]);
     }
     await assertNamedCharmProfile(pane,id);
     n+=e.rows.length;remaps+=Object.keys(e.labels).length;profiles++;holds++;continue;
    }
    if(Object.hasOwn(beltProfiles,id)){
     for(const line of previous)
      assert.ok(accessory[id].replaceReviewed.some(old=>JSON.stringify(old)===JSON.stringify(line)),id+' unmapped '+line[0]);
     await assertNamedBeltProfile(pane,id);
     n+=e.rows.length;remaps+=Object.keys(e.labels).length;profiles++;
     if(id==='unique:shavronne-s-satchel:regular')holds++;
     continue;
    }
    if(Object.hasOwn(socketRings,id)){
     const isHeld=id==='unique:eshtera-s-path:regular';
     const [,jewel,,,vaal,,db]=socketRings[id];
     assert.deepEqual(previous,[[isHeld?'Required level (current '+jewel+'-jewel variant)':'Required level','40',
      isHeld?'https://vaal.tools/uniques/'+vaal+'/':'https://poe2db.tw/us/'+db]],id);
     await assertSocketRingProfile(pane,id);
     n+=e.rows.length;remaps+=Object.keys(e.labels).length;profiles++;
     if(isHeld)holds++;
     continue;
    }
    if(Object.hasOwn(copyAmulets,id)){
     const [,,,,slug,,level]=copyAmulets[id];
     assert.deepEqual(previous,[['Required level',String(level),'https://poe2db.tw/us/'+slug]],id);
     await assertCurrentCopyAmulet(pane,id);
     n+=e.rows.length; remaps+=Object.keys(e.labels).length; profiles++;continue;
    }
    if(Object.hasOwn(conditionals,id)){
     const [,,,,slug,,level]=conditionals[id];
     const href='https://poe2db.tw/us/'+slug;
     assert.deepEqual(previous,[
      ['Required level',String(level),href],
      ...(id==='unique:idol-of-uldurn:regular'?[['Skill Limit','Skills have +1 to Limit',href],['Life regenerated per second (built-in)','2–4',href]]:
        id==='unique:fixation-of-yix:regular'?[['All Attributes (built-in)','+5–7',href]]:[])
     ],id);
     await assertConditionalAmulet(pane,id);
     n+=e.rows.length; remaps+=Object.keys(e.labels).length; profiles++;continue;
    }
    const named=amulets[id]||rings[id];
    if(named){
     const panel=pane.locator(amulets[id]?'[data-named-amulet-native]':'[data-named-ring-native]');
     await panel.waitFor({timeout:18000});
     assert.equal(await panel.locator('p').first().innerText(),named.base,id);
     assert.deepEqual(await panel.locator('h5').allTextContents(),['Built-in modifier','Unique modifiers',...(named.grants?.length?['Granted skill']:[])],id);
     assert.deepEqual(await panel.locator('ul').nth(0).locator('li').allTextContents(),named.implicit,id);
     assert.deepEqual(await panel.locator('ul').nth(1).locator('li').allTextContents(),named.explicit,id);
     if(named.grants?.length)assert.deepEqual(await panel.locator('ul').nth(2).locator('li').allTextContents(),named.grants,id);
     assert.deepEqual(await panel.locator(':scope > .item-detail-source a').evaluateAll(a=>a.map(x=>x.href)),
      [named.source,named.corroboration,...((named.equipProof||named.equipWitness)?[(named.equipProof||named.equipWitness).source]:[])],id);
     const lunaris=panel.locator('[data-blessing-of-lunaris-timing]');
     const hasLunaris=id==='unique:the-everlasting-gaze:regular';
     assert.equal(await lunaris.count(),hasLunaris?1:0,id);
     if(hasLunaris){
      assert.match(await lunaris.innerText(),/10-second buff.*20-second base cooldown.*2\.5-second base cooldown/s);
      assert.deepEqual(await lunaris.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),
       ['https://vaal.tools/skills/blessing_of_lunaris/','https://poe2db.tw/us/Blessing_of_Lunaris']);
     }
     profiles++;
     if(named.equipHold){
      holds++;
      assert.equal(await panel.locator('.item-detail-requirements').count(),0,id);
      assert.doesNotMatch(await pane.innerText(),/Equip requirements: level|Required level:|Requires: Level 1/i,id);
     }else{
      assert.equal(await panel.locator('.item-detail-requirements').textContent(),'Equip requirements: level '+named.level,id);
      assert.equal(e.rows.find(row=>row[0]==='Required level')?.[1],String(named.level),id);
     }
     assert.equal(await block.locator('dt').count(),0,id+' legacy properties must not duplicate exact rows');
     n+=e.rows.length;remaps+=Object.keys(e.labels).length;continue;
    }
    if(migrated.has(id)){
     profiles++;
     const proof=accessory[id],typed=proof.typed, panel=pane.locator('[data-current-projected-tooltip]');
     for(const row of previous) assert.ok(proof.replaceReviewed.some(x=>JSON.stringify(x)===JSON.stringify(row)),id+' unmapped '+row[0]);
     await panel.waitFor({timeout:18000});
     assert.equal(await panel.locator('p').first().innerText(),'1.0.0b · '+proof.base+' · Vaal item data ↗',id);
     assert.deepEqual(await panel.locator('[data-item-weapon-implicit] li').allTextContents(),typed.implicits,id);
     assert.deepEqual(await panel.locator('[data-item-weapon-native] li').allTextContents(),typed.native,id);
     assert.deepEqual(await panel.locator('[data-item-weapon-granted] li').allTextContents(),typed.grants||[],id);
     assert.equal(await panel.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),proof.currentSource,id);
     assert.equal(await panel.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),proof.corroboration,id);
     if(typed.equip.level)assert.equal(await panel.locator('[data-item-weapon-equip] dd').innerText(),String(typed.equip.level),id);
     else{
      holds++;
      assert.ok(['unique:keelhaul:regular','unique:midnight-braid:regular'].includes(id),id);
      assert.equal(await panel.locator('[data-item-weapon-equip]').count(),0,id);
      assert.doesNotMatch(await pane.innerText(),/Required level:|requires: level 1|no (?:level|equip) requirement/i,id);
     }
     if(id==='unique:umbilicus-immortalis:regular'){
      assert.deepEqual(await block.locator('dt').allTextContents(),['Base of the reworked belt','Minion protection'],id);
      assert.match(await block.innerText(),/Existing copies keep their original base[\s\S]*Existing copies are unaffected/i,id);
     }else if(id==='unique:zerphi-s-genesis:regular'){
      assert.equal(await block.locator('dt').count(),0,id);
      assert.match(await block.locator('[data-item-acquisition]').innerText(),/^Trial of Chaos: Can drop from The Trialmaster[.]/,id);
      assert.equal(await block.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Zerphis_Genesis#:~:text=Dropped%20by',id);
     }else assert.equal(await block.count(),0,id+' duplicate reviewed panel');
     if(id==='unique:ryslatha-s-coil:regular')assert.ok(typed.native.includes('30% less minimum Physical Attack Damage'),id);
     if(id==='unique:nighthowl:regular')assert.equal(await pane.getByText('Feral (what it does)',{exact:true}).count(),1,id);
     n+=e.rows.length;remaps+=Object.keys(e.labels).length;continue;
    }
    if(id==='unique:glowswarm:regular'){
     assert.deepEqual(e.rows,[['Required level','1','https://poe2db.tw/us/Glowswarm']]);
     assert.deepEqual(accessory[id].replaceReviewed,e.rows);
     await pane.locator('[data-current-accessory-base]').waitFor({timeout:18000});
     assert.match(await pane.innerText(),/0[.]3–0[.]5/);
     assert.doesNotMatch(await pane.innerText(),/Required level:|requires: level 1|no (?:level|equip) requirement/i);
     n++;holds++;continue;
    }
    try{await block.waitFor({timeout:18000});}
    catch(error){
     console.error(id,(await page.locator('body').innerText()).slice(-3000));
     throw error;
    }
    const known=clean(await block.innerText());
    async function verifiedRow(label,value,href){
     const labelNode=block.locator('dt').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')});
     const v=await labelNode.count();
     if(v){
      assert.equal(v,1,id+': duplicate '+label);
      const dd=labelNode.locator('xpath=following-sibling::*[1]').filter({hasText:value});
      await dd.waitFor({state:'visible',timeout:3000});
      assert.equal(await dd.locator('a').getAttribute('href'),href,id+': '+label+' source');
     }else{
      try{await block.getByText(label+': '+value,{exact:true}).waitFor({state:'visible',timeout:3000});}catch(error){console.error(id,label,value,known);throw error;}
      assert.ok((await block.locator('a').evaluateAll(a=>a.map(x=>x.href))).includes(href),id+': '+label+' source');
     }
    }
    for (const [label,value,href] of e.rows){
      if(label==='Required level'&&id==='unique:doedre-s-damning:regular'){
       holds++;
       assert.deepEqual([value,href],['1','https://poe2db.tw/us/Doedres_Damning']);
       assert.doesNotMatch(await pane.innerText(),/Required level|requires: level 1|no (?:level|equip) requirement/i);
       await verifiedRow('Additional Curse limit','+1',href);
       assert.equal(await pane.locator('a[href="https://exiledb.com/uniques/doedres-damning"]').count(),1,id);
      }else if(label==='Required level'&&id==='unique:serpent-s-egg:regular'){
       const proof=require('../docs/poe2/data/item-serpents-egg-hatch.json');
       assert.deepEqual([value,href],['35','https://poe2db.tw/us/Serpents_Egg']);
       const hatch=pane.locator('[data-serpent-hatch]');
       await hatch.waitFor({timeout:5000});
       assert.deepEqual(await hatch.locator('li').allTextContents(),proof.types.map(x=>'+1–2 to Level of all '+x+' Spell Skills'));
       assert.deepEqual(await hatch.locator('a').evaluateAll(x=>x.map(a=>a.href)),proof.sources);
       const shown=pane.locator('[data-unique-verified-level]');
       assert.equal(await shown.count(),1);
       assert.match(await shown.innerText(),/^Required level: 35 · /);
       assert.equal(await shown.locator('a').getAttribute('href'),proof.equipWitness.source);
       assert.doesNotMatch(await block.innerText(),/Required level/i);
      }else if(label==='Required level'&&id==='unique:rite-of-passage:regular'){
       holds++;
       assert.deepEqual([value,href],['50','https://poe2db.tw/us/Rite_of_Passage']);
       const hold=pane.locator('[data-current-accessory-base]').getByText('Equip level not independently verified',{exact:true}).locator('+ dd');
       assert.equal(await hold.evaluate(x=>x.firstChild.textContent),'The displayed level 50 also matches the raw Golden Charm drop level.');
       assert.equal(await hold.locator('a').getAttribute('href'),'https://vaal.tools/uniques/rite_of_passage/');
       assert.doesNotMatch(known,/Required level/);
      }else if((id==='unique:arakaali-s-gift:regular'&&['Trigger','Mana recovered on use'].includes(label))
            ||(id==='unique:breath-of-the-mountains:regular'&&['Trigger','On use','Charges per use'].includes(label))){
       const use=pane.locator('[data-unique-use]');
       assert.equal(await use.getAttribute('data-unique-use'),href,id);
       assert.equal(await use.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),href,id);
       const wording={
        'Used when you become Poisoned':['Trigger','You become Poisoned.'],
        '15–20% of the Life Flask’s Recovery Amount':['On use','Recover Mana equal to 15–20% of your Life Flask’s recovery amount.'],
        'Used when you take Cold damage from a Hit':['Trigger','You take Cold damage from a hit.'],
        'Grants a Power Charge':['On use','Gain a Power Charge.'],
       }[value];
       if(wording){
        assert.equal(await use.getByText(wording[0],{exact:true}).locator('+ dd').innerText(),wording[1],id);
        assert.equal(await block.getByText(label+': '+value,{exact:true}).count(),0,id+' duplicate legacy row');
        if(id==='unique:arakaali-s-gift:regular'&&label==='Mana recovered on use'){
         const life=use.locator('[data-arakaali-current-life]');
         assert.equal(await life.evaluate(el=>el.firstChild.textContent),'Recover Life equal to 40–60% of your Mana Flask’s recovery amount.',id);
         assert.equal(await life.locator('a').getAttribute('href'),'https://vaal.tools/uniques/arakaali_s_gift/',id);
        }
       }else{
        assert.deepEqual([value,href],['10–15% reduced','https://poe2db.tw/us/Breath_of_the_Mountains']);
        assert.equal(await use.getByText('Charges used: 10–15% reduced',{exact:true}).count(),1,id);
        assert.doesNotMatch(known,/Charges per use: 10–15%/);
        await verifiedRow('Charges consumed after the item’s own modifier','17–18','https://vaal.tools/uniques/breath_of_the_mountains/');
       }
      }else await verifiedRow(label,value,href);
      n++;
    }
    for (const [oldLabel,label] of Object.entries(e.labels)){
      const [,value,href]=e.prior.find(row=>row[0]===oldLabel);
      await verifiedRow(label,value,href);
      assert.equal(await block.getByText(oldLabel,{exact:true}).count(),0,id+': stale '+oldLabel);
      remaps++;
    }
    const text=clean(await pane.innerText());
    if (e.name==='Icefang\'s Orbit') assert.ok(text.includes('25–35% increased Magnitude of Poison you inflict'));
    if (e.name==='Ryslatha\'s Coil') assert.ok(text.includes('30% less Minimum Physical Attack Damage'));
    if (e.name==='Grip of Kulemak') assert.ok(!known.includes('4 Random Desecrated Modifiers'));
    if (e.name==='Ingenuity') assert.ok(!known.includes('Required level'));
   }
   await page.close();
   assert.equal(n,249); assert.equal(remaps,12); assert.equal(profiles,58); assert.equal(holds,21);
   console.log('PASS '+engine+' '+width+': '+n+' original fields reconciled; '+remaps+' implicit remaps, '+profiles+' exact profile migrations and '+holds+' explicit equip holds.');
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
