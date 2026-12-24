'use strict';
const {fixtures:conditionals,assertConditionalAmulet}=require('./named_conditional_amulet_witness.cjs');
const {fixtures:copyAmulets,assertCurrentCopyAmulet}=require('./named_current_copy_amulet_witness.cjs');
const {assertNamedBeltSlots}=require('./named_belt_slots_witness.cjs');
const {fixtures:beltProfiles,assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const assert=require('node:assert/strict');
const payload=require('../docs/poe2/data/item-current-accessory-base13.json').rows;
const {fixtures:charmProfiles,assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
const { chromium,firefox,webkit }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const e=process.env.GUIDE_BROWSER||'chromium', base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await {chromium,firefox,webkit}[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for(const width of (process.argv[3]?[Number(process.argv[3])]:[320,390,1920])) {
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   for(const [id,proof] of Object.entries(payload)){
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const card=page.getByRole('region',{name:proof.name+' item details',exact:true});
    const current=card.locator('[data-current-projected-tooltip]');
    const namedBase=card.locator('[data-current-accessory-base]');
    if(Object.hasOwn(charmProfiles,id)){
     await assertNamedCharmProfile(card,id);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' overflow');
     console.log('PASS',e,width,id);
     continue;
    }
    if(Object.hasOwn(beltProfiles,id)){
     await assertNamedBeltProfile(card,id);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' overflow');
     console.log('PASS',e,width,id);
     continue;
    }
    if(proof.slotRule){
     await assertNamedBeltSlots(card,id);
     if(!proof.typed&&!proof.observations.length&&!proof.before.length){
      assert.equal(await namedBase.count(),0,id+' no duplicate or empty named base section');
      assert.equal(await card.locator('[data-reviewed-properties] li').count()>0,true,id+' keep other reviewed effects');
      console.log('PASS',e,width,id);
      continue;
     }
    }
    if(['unique:venopuncture:regular','unique:icefang-s-orbit:regular'].includes(id)){
     const profile=card.locator('[data-named-ring-native]');
     await profile.waitFor();
     assert.equal(await profile.getByRole('link',{name:'Named 1.0 item data ↗',exact:true}).getAttribute('href'),proof.currentSource,id);
     assert.equal(await namedBase.locator(':scope > p').count(),0,id);
     assert.deepEqual(await namedBase.locator('dt').evaluateAll(terms=>terms.map(term=>{
      const dd=term.nextElementSibling,link=dd.querySelector('a');
      return [term.textContent,dd.firstChild.textContent,link.href,link.textContent];
     })),proof.observations,id);
     console.log('PASS',e,width,id);continue;
    }
    if(Object.hasOwn(copyAmulets,id)||Object.hasOwn(conditionals,id)){
     if(Object.hasOwn(copyAmulets,id))await assertCurrentCopyAmulet(card,id);
     else await assertConditionalAmulet(card,id);
     await namedBase.waitFor();
     assert.equal(await namedBase.locator(':scope > p').count(),0,id+' reuse named profile source');
     assert.deepEqual(await namedBase.locator('dt').evaluateAll(terms=>terms.map(term=>{
      const dd=term.nextElementSibling,link=dd.querySelector('a');
      return [term.textContent,dd.firstChild.textContent,link.href,link.textContent];
     })),proof.observations,id);
     console.log('PASS',e,width,id);continue;
    }
    let source;
    if(proof.typed){
     await current.waitFor({timeout:16000});
     assert.match(await current.innerText(),new RegExp(proof.base));
     source=current.getByRole('link',{name:'Vaal item data ↗',exact:true});
     const implicitly=current.locator('[data-item-weapon-implicit] li');
     const native=current.locator('[data-item-weapon-native] li');
     assert.deepEqual(await implicitly.allTextContents(),proof.typed.implicits,id+' built-ins');
     assert.deepEqual(await native.allTextContents(),proof.typed.native,id+' native');
     if(['unique:keelhaul:regular','unique:midnight-braid:regular'].includes(id)){
      assert.deepEqual(proof.typed.equip,{});
      assert.equal(await current.locator('[data-item-weapon-equip]').count(),0);
      assert.doesNotMatch(await card.innerText(),/Required level|no (?:level|equip) requirement/i);
     }else{
      assert.match(await current.locator('[data-item-weapon-equip]').innerText(),new RegExp(String(proof.typed.equip.level)));
     }
     const reviewed=card.locator('[data-reviewed-properties]');
     if(id==='unique:umbilicus-immortalis:regular'){
      assert.deepEqual(await reviewed.locator('dt').allTextContents(),['Base of the reworked belt','Minion protection']);
      assert.match(await reviewed.innerText(),/Existing copies keep their original base[\s\S]*Existing copies are unaffected/);
     }else if(id==='unique:zerphi-s-genesis:regular'){
      assert.equal(await reviewed.getByRole('heading',{name:'How to get it',exact:true}).count(),1);
      assert.equal(await reviewed.locator('dt').count(),0);
      assert.match(await reviewed.locator('[data-item-acquisition]').innerText(),/^Trial of Chaos: Can drop from The Trialmaster\./);
      assert.equal(await reviewed.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Zerphis_Genesis#:~:text=Dropped%20by');
     }else assert.equal(await reviewed.count(),0,id+' redundant reviewed panel');
    }else{
     await namedBase.waitFor({timeout:16000});
     if(proof.reuseCurrentNamedReference){
      assert.ok(['unique:fixation-of-yix:regular','unique:surefooted-sigil:regular','unique:immaculate-adherence:regular'].includes(id),id);
      assert.equal(await namedBase.locator('p').count(),0,id+' repeated current source heading');
      source=card.locator('[data-unique-verified-facts] a[href="'+proof.currentSource+'"]');
      assert.equal(await source.count(),1,id);
      assert.equal(await card.locator('a[href="'+proof.currentSource+'"]').count(),1,id);
      assert.deepEqual(await namedBase.locator('dt').evaluateAll(terms=>terms.map(term=>{
       const dd=term.nextElementSibling,link=dd.querySelector('a');
       return [term.textContent,dd.firstChild.textContent,link.href,link.textContent];
      })),proof.observations,id);
     }else if(id==='unique:grand-spectrum:regular'){
      assert.equal(proof.base,null);
      assert.equal(await namedBase.getByRole('link',{name:'Vaal item data ↗',exact:true}).count(),0);
      assert.equal(await namedBase.locator('details[data-accessory-earlier-patch] summary').innerText(),'Earlier patch changes');
     }else{
      assert.match(await namedBase.innerText(),new RegExp('Base: '+proof.base));
      source=namedBase.getByRole('link',{name:'Vaal item data ↗',exact:true});
     }
    }
    if(id!=='unique:grand-spectrum:regular')assert.equal(await source.getAttribute('href'),proof.currentSource);
    if(id==='unique:siegebreaker:regular'||id==='unique:keelhaul:regular'){
     assert.equal(await current.getByRole('link',{name:'Compare on PoE2DB ↗'}).getAttribute('href'),proof.corroboration);
     assert.deepEqual(await current.locator('[data-item-weapon-granted] li').allTextContents(),proof.typed.grants);
     assert.doesNotMatch(await current.innerText(),/Has .*Charm Slots|Level .*Geyser/);
     const geyser=current.locator('[data-item-keelhaul-geyser-range]');
     if(id==='unique:keelhaul:regular'){
      assert.equal(await geyser.count(),1);
      assert.match(await geyser.innerText(),/^Geyser — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed./);
      assert.equal(await geyser.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/keelhaul/');
     }else assert.equal(await geyser.count(),0);
     if(id==='unique:siegebreaker:regular'){
      const note=current.locator('[data-item-reported-grant-level="bunkerbuster"]');
      assert.equal(await note.count(),1);
      assert.match(await note.innerText(),/^1\.0 item references report Level 12 Bunkerbuster\./);
      assert.deepEqual(await note.getByRole('link').evaluateAll(links=>links.map(a=>a.href)),
       ['https://poe2db.tw/us/Ornate_Belt#:~:text=Siegebreaker%20Ornate%20Belt','https://mobalytics.gg/poe-2/database/belts/siegebreaker']);
      assert.match(await current.locator('[data-named-item-grant-payoff="bunkerbuster"]').innerText(),/nearest reviving minion/);
      assert.match(await current.locator('[data-siegebreaker-bunkerbuster-range]').innerText(),/Bunkerbuster: item data lists levels 1–20; the levels you can actually obtain are not confirmed/);
      assert.equal(await card.getByText(/This entry does not verify its stats/).count(),0);
      assert.equal(await card.getByText(/GGG’s 1[.]0 notes: name only[.]/).count(),0);
      assert.equal(await current.locator('[data-item-weapon-equip] dd').innerText(),'50');
      assert.equal(await current.locator('[data-item-weapon-native]').getByText('-1.5 seconds to Minion Revival timer when you cast Bunkerbuster',{exact:true}).count(),1);
     }else{
      assert.equal(await current.locator('[data-item-reported-grant-level="bunkerbuster"]').count(),0);
      const patch=card.locator('[data-item-official-changes]'),older=card.locator('details[data-item-before-comparison]');
      assert.equal(await patch.getByRole('heading',{name:'Patch changes · 1.0',exact:true}).count(),1);
      assert.equal(await patch.getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#unique-items:~:text=Reworked%20Unique%20Item%3A%20Keelhaul');
      assert.equal(await older.evaluate(x=>x.open),false);
      await older.locator('summary').focus(); await page.keyboard.press('Enter');
      assert.deepEqual(await older.locator('dd').evaluateAll(lines=>lines.map(x=>x.firstChild.textContent)),['0.25 charges per second','0.25 charges per second']);
      assert.equal(await older.getByRole('link',{name:'GGG patch comparison ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Keelhaul');
      assert.doesNotMatch(await current.innerText(),/0\.25|Older stats|Patch changes/);
     }
    }
    if(['unique:the-gnashing-sash:regular','unique:zerphi-s-genesis:regular','unique:bijouborne:regular'].includes(id)){
     assert.equal(await current.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),proof.corroboration);
     const native=current.locator('[data-item-weapon-native] li'), built=current.locator('[data-item-weapon-implicit] li');
     const row=id.split(':')[1];
     if(row==='the-gnashing-sash'){
      assert.equal(await native.getByText('Lose 5% of maximum Life per second',{exact:true}).count(),1);
      assert.equal(await native.getByText('Life Recovery from Flasks can Overflow Maximum Life',{exact:true}).count(),1);
      assert.doesNotMatch(await current.innerText(),/while (?:active|under)|1–3 Charm Slots/i);
     }else if(row==='zerphi-s-genesis'){
      for(const text of ['50% of Charges consumed by used Charms are granted to your Life Flasks',
       '50% of Charges consumed by used Life Flasks are granted to your Charms',
       'Skills from Corrupted Gems have (15–25)% increased Cost Efficiency during any Flask effect',
       '(25–50)% increased Corrupted Charms effect duration'])assert.equal(await native.getByText(text,{exact:true}).count(),1);
      assert.doesNotMatch(await current.innerText(),/1–3 Charm Slots|10–30.*Charm Charges used/i);
      const older=namedBase.locator('details[data-accessory-earlier-patch]');
      assert.match(await older.locator('p').textContent(),/Removed the old 10–30% increased Charm Charges used/);
     }else{
      assert.equal(await built.getByText('(20–30)% increased Charm Charges gained',{exact:true}).count(),1);
      assert.equal(await native.getByText('(20–30)% increased Charm Charges gained',{exact:true}).count(),1);
      assert.equal(await native.getByText('+2 Charm Slots',{exact:true}).count(),1);
      assert.deepEqual(await current.locator('[data-item-weapon-granted] li').allTextContents(),['Cast on Charm Use']);
      assert.doesNotMatch(await current.innerText(),/Has .*Charm Slots|Level .*Cast on Charm Use/i);
     }
    }
    if(id==='unique:midnight-braid:regular'){
     assert.equal(await current.locator('p').first().innerText(),'1.0.0b · Linen Belt · Vaal item data ↗');
     assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/midnight_braid/');
     assert.equal(await current.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Midnight_Braid');
     assert.deepEqual(await current.locator('[data-item-weapon-implicit] li').allTextContents(),['(30–40)% increased Mana Recovery from Flasks']);
     assert.deepEqual(await current.locator('[data-item-weapon-native] li').allTextContents(),[
      '+(30–50) to maximum Mana','+(10–15)% to all Elemental Resistances','50% of Damage taken Recouped as Mana','Gain Arcane Surge when you use a Mana Flask'
     ]);
     assert.equal(await current.locator('[data-item-weapon-granted]').count(),0);
     const charm=current.locator('[data-current-named-belt-slots]');
     assert.equal(await charm.count(),1,id);
     assert.equal(await charm.getAttribute('data-named-belt-item-id'),'181',id);
     assert.equal(await charm.getAttribute('data-named-belt-base-id'),'2641',id);
     assert.match(await charm.innerText(),/^Built-in Charm Slots: 1–2\./);
     assert.equal(await charm.getByRole('link',{name:'1.0 belt implicit change ↗',exact:true}).getAttribute('href'),
      'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts');
     const withoutBuiltIn=await current.evaluate(el=>{const clone=el.cloneNode(true);clone.querySelector('[data-current-named-belt-slots]')?.remove();return clone.textContent;});
     assert.doesNotMatch(withoutBuiltIn,/Rawhide Belt|Charm Slots|5–10%|Divine Orb/i);
     assert.doesNotMatch(await card.innerText(),/An? equip requirement|Requires: Level 1|Required level/i);
     const changes=card.locator('[data-item-official-changes]');
     assert.match(await changes.innerText(),/Existing items can Divine to the \+10–15% all elemental resistance roll[\s\S]*Linen Belt base and Mana Flask Arcane Surge modifier are on new copies only/);
     const older=card.locator('details[data-item-before-comparison]');
     assert.equal(await older.evaluate(el=>el.open),false);
     await older.locator('summary').focus(); await page.keyboard.press('Enter');
     assert.deepEqual(await older.locator('dd').evaluateAll(nodes=>nodes.map(el=>el.firstChild.textContent)),['5–10%']);
     assert.equal(await older.getByRole('link',{name:'GGG patch comparison ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Midnight%20Braid');
    }
    const beltProof={
     'unique:ryslatha-s-coil:regular':{
      level:'31',base:'Ornate Belt',db:'Ryslathas_Coil',older:['30–40% less'],
      native:['+(80–100) to maximum Life','(30–40)% more maximum Physical Attack Damage','30% less minimum Physical Attack Damage'],
      policy:/A Divine Orb can update the value on older copies/,notCurrent:/30–40% less minimum Physical Attack Damage/i
     },
     'unique:coward-s-legacy:regular':{
      level:'40',base:'Mail Belt',db:'Cowards_Legacy',older:['75% of maximum Life'],
      native:['5% increased Movement Speed','You are Cursed with Despair','You count as on Low Life'],
      policy:/Older copies do not get these changes/,notCurrent:/75%|75 percent|Regenerate.*maximum Life/i
     },
     'unique:umbilicus-immortalis:regular':{
      level:'24',base:'Rawhide Belt',db:'Umbilicus_Immortalis',older:['30–40% reduced','20–30% increased'],
      native:['Your Life Flask also applies to your Minions','Life Flasks gain 0.5 charges per Second','Undead Minions cannot be killed','Undead Minions deal 5% less damage per 5% of maximum Life they have missing'],
      policy:/These changes do not affect existing copies/,notCurrent:/reduced Flask Effect Duration|cannot die while affected by a Life Flask|Linen Belt/i
     },
    }[id];
    if(beltProof){
     assert.equal(await current.locator('p').first().innerText(),'1.0.0b · '+beltProof.base+' · Vaal item data ↗');
     assert.equal(await current.locator('[data-item-weapon-equip] dd').innerText(),beltProof.level);
     assert.equal(await current.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+beltProof.db);
     const values=await current.locator('[data-item-weapon-native] li').allTextContents();
     for(const line of beltProof.native)assert.equal(values.filter(v=>v===line).length,1,line);
     assert.doesNotMatch(await current.innerText(),beltProof.notCurrent);
     const exactSlots={
      'unique:ryslatha-s-coil:regular':['187','2645','(10–15)% reduced Charm Charges used'],
      'unique:coward-s-legacy:regular':['188','2646',null],
      'unique:umbilicus-immortalis:regular':['382','2640',null],
     }[id];
     const charm=current.locator('[data-current-named-belt-slots]');
     if(exactSlots){
      const [itemId,baseId,otherImplicit]=exactSlots;
      assert.equal(await charm.count(),1,id);
      assert.equal(await charm.getAttribute('data-named-belt-item-id'),itemId,id);
      assert.equal(await charm.getAttribute('data-named-belt-base-id'),baseId,id);
      assert.match(await charm.innerText(),/^Built-in Charm Slots: 1–2\./);
      const provenImplicit=current.locator('[data-item-weapon-implicit]');
      assert.deepEqual(await provenImplicit.evaluateAll((nodes)=>nodes.map(x=>x.nextElementSibling?.hasAttribute('data-current-named-belt-slots'))),[true],id);
      if(otherImplicit)assert.ok((await provenImplicit.locator('li').allTextContents()).includes(otherImplicit));
      if(id==='unique:coward-s-legacy:regular'){
       assert.match(await provenImplicit.innerText(),/10[–-]15.*reduced Flask Charges used/i,id);
       assert.equal(await card.locator('a[href="https://vaal.tools/uniques/coward_s_legacy/"]').count(),1,id+' exact named source once');
      }
      assert.equal(await charm.getByRole('link',{name:'1.0 belt implicit change ↗',exact:true}).getAttribute('href'),
       'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts');
     }else assert.equal(await charm.count(),0,id);
     const scoped=await current.evaluate(el=>{const clone=el.cloneNode(true);clone.querySelector('[data-current-named-belt-slots]')?.remove();return clone.textContent;});
     assert.doesNotMatch(scoped,/Charm Slots|Divine Orb|Existing copies/i);
     const patch=card.locator('[data-item-official-changes]'), older=card.locator('details[data-item-before-comparison]');
     assert.equal(await patch.getByRole('heading',{name:'Patch changes · 1.0',exact:true}).count(),1);
     assert.match(await patch.innerText(),beltProof.policy);
     const official=await patch.getByRole('link',{name:'Read official source ↗'}).evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
     assert.deepEqual([...new Set(official)],[id==='unique:umbilicus-immortalis:regular'?
      'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Umbilicus%20Immortalis':
      'https://pathofexile2.com/community/post/683#:~:text='+encodeURIComponent(proof.name).replaceAll("'","%27")]);
     assert.equal(await older.evaluate(el=>el.open),false);
     await older.locator('summary').focus(); await page.keyboard.press('Enter');
     assert.deepEqual(await older.locator('dd').evaluateAll(nodes=>nodes.map(el=>el.firstChild.textContent)),beltProof.older);
     assert.equal(await older.getByRole('link',{name:'GGG patch comparison ↗'}).getAttribute('href'),
      'https://pathofexile2.com/community/post/683#:~:text='+encodeURIComponent(proof.name).replaceAll("'","%27"));
    }
    if(id.includes('nighthowl')){
     assert.equal(await current.locator('[data-item-weapon-granted]').innerText(),'Shred');
     assert.equal(await card.getByText('Feral (what it does)',{exact:true}).count(),1);
     assert.equal(await card.getByText(/This entry does not verify its stats/).count(),0);
      assert.equal(await card.getByText(/GGG’s 1[.]0 notes: name only[.]/).count(),0);
    }
    if(id.includes('controlled-metamorphosis')){
     assert.equal(await namedBase.getByText(proof.observations[0][1],{exact:true}).count(),1);
     assert.equal(await card.getByText('Varies by copy',{exact:true}).count(),0);
    }
    // Exact scoped mechanic links, not generic mods, inferred requirements, or 1.0 changes.
    const supplemental={
     'unique:voices:regular':['Sinister Jewel Sockets',"Look for these sockets on the left edge of your character portrait in the passive tree. You can’t put Unique Jewels in them. Jewel Socket effect modifiers and jewel radius effects don’t apply.",'Sinister Socket rules ↗','https://poe2db.tw/us/Sinister_Jewel_Sockets'],
     'unique:from-nothing:regular':['Named Keystone','The jewel lets you reach passives around that Keystone, not allocate the Keystone itself.','Named item mechanics ↗','https://poe2db.tw/us/From_Nothing#:~:text=The%20keystone%20itself%20cannot%20be%20allocated'],
     'unique:prism-of-belief:regular':['Eligibility fix · 1.0.0b','The new 1.0 skills and Rhoa Mount can now roll on the jewel.','Read official bug fix ↗','https://pathofexile2.com/community/post/8442/comment/11874#:~:text=new%20Skills%20added%20with%20the%201.0%20patch%20and%20Rhoa%20Mount']
    }[id];
    if(supplemental){
     const [label,value,name,href]=supplemental;
     const detail=namedBase.getByText(label,{exact:true}).locator('+ dd');
     assert.equal(await detail.evaluate(el=>el.firstChild.textContent),value);
     assert.equal(await detail.getByRole('link',{name,exact:true}).getAttribute('href'),href);
     assert.equal(await namedBase.locator('dl a').count(),1);
     assert.doesNotMatch(await card.innerText(),/Required level|no (?:level|equip) requirement|1000|2000|\bLevel 20\b/i);
     const reviewed=card.locator('[data-reviewed-properties]');
     if(id==='unique:voices:regular'){
      assert.match(await reviewed.innerText(),/2, 3, or 4 sockets/);
      assert.equal(await namedBase.locator('details[data-accessory-earlier-patch]').evaluate(el=>el.open),false,'closed archive');
     }else if(id==='unique:from-nothing:regular'){
      assert.equal(await reviewed.getByText('Radius around the named Keystone',{exact:true}).locator('+ dd').evaluate(el=>el.firstChild.textContent),'Small');
     }else{
      assert.match(await reviewed.innerText(),/\+1–3 levels to the skill named/);
      assert.equal(await namedBase.locator('[data-accessory-earlier-patch]').count(),0);
      assert.doesNotMatch(await namedBase.innerText(),/Divine Orb|existing copies/i);
     }
    }
    if(proof.before.length){
     const earlier=namedBase.locator('details[data-accessory-earlier-patch]');
     assert.equal(await earlier.evaluate(x=>x.open),false);
     await earlier.locator('summary').focus(); await page.keyboard.press('Enter');
     await earlier.evaluate(x=>{if(!x.open)throw new Error('Disclosure did not open');});
     if(id==='unique:voices:regular'){
      assert.match(await earlier.innerText(),/Voices was added in Return of the Ancients/);
      assert.equal(await earlier.getByRole('link',{name:'GGG 0.5.0 notes ↗'}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=New%20Unique%20item%3A%20Voices');
     }else if(id==='unique:from-nothing:regular'){
      assert.match(await earlier.innerText(),/A full respec now properly clears passives allocated through From Nothing/);
      assert.equal(await earlier.getByRole('link',{name:'GGG 0.5.4b notes ↗'}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3980516#:~:text=Passive%20Skills%20allocated%20from%20using%20the%20From%20Nothing');
     }
     for(const p of proof.before){
      assert.equal(await earlier.getByRole('link',{name:'GGG '+p.version+' notes ↗'}).getAttribute('href'),p.source);
     }
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' overflow');
    console.log('PASS',e,width,id);
   }
   await page.goto(base+'#item='+encodeURIComponent('unique:grip-of-kulemak:regular'),{waitUntil:'commit'});
   const grip=page.getByRole('region',{name:'Grip of Kulemak item details',exact:true});
   await grip.getByText('Inflict Abyssal Wasting on Hit',{exact:false}).first().waitFor();
   assert.equal(await grip.getByText('Inflict Abyssal Wasting on Hit',{exact:false}).count(),1);
   assert.equal(await grip.getByText('0–4, depending on the copy.',{exact:false}).count(),1);
   assert.equal(await grip.locator('[data-current-accessory-base]').count(),0);
   for(const [id,name,stat] of [['base:linen-belt:regular','Linen Belt','30–40% increased Mana recovery from Flasks'],['base:ornate-belt:regular','Ornate Belt','10–15% reduced Charm charges used.']]){
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const ordinary=page.getByRole('region',{name:name+' item details',exact:true});
    await ordinary.getByText(stat,{exact:true}).waitFor({state:'visible'});
    assert.equal(await ordinary.locator('[data-item-keelhaul-geyser-range],[data-siegebreaker-bunkerbuster-range]').count(),0,id);
    assert.doesNotMatch(await ordinary.innerText(),/Geyser|Bunkerbuster/,id);
   }
   await page.close();
  }
 }finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
