'use strict';
const {fixtures:conditionals,assertConditionalAmulet}=require('./named_conditional_amulet_witness.cjs');
const {fixtures:copyAmulets,assertCurrentCopyAmulet}=require('./named_current_copy_amulet_witness.cjs');
const {assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const assert=require('node:assert/strict');
const mode=process.env.GUIDE_BROWSER||'chromium';
const { [mode]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {readFileSync,existsSync}=require('node:fs');
const {createHash}=require('node:crypto');
const sourcePath=require.resolve('../docs/poe2/data/item-current-unique-facts.json');
const source=readFileSync(sourcePath);
const authored=JSON.parse(source);
const sha=createHash('sha256').update(source).digest('hex');
const pinned={
 'ec33a56f7270d5ee6294449c7423f20e53bdc58130e5a02411038f4818bc28df':[112,184],
 '03adfcb1d1ffa73899036959d91587122d31254380e4d0557f14c79be826f264':[108,176],
 'ce7d9adcb33332c9269ff6978e2cb01f80597253e919daba569aa9ac99e915fe':[109,179],
 'ee87aead8517209fb6bc927c4c30cb9d9e60ff888cf2cc52253b6e30ff8561ce':[113,187]
};
assert.ok(Object.hasOwn(pinned,sha),'unreviewed verified-fact corpus '+sha);
assert.equal(Object.keys(authored).length,pinned[sha][0],'exact pinned card count');
assert.equal(Object.values(authored).reduce((n,row)=>n+row.facts.length,0),pinned[sha][1],'exact pinned verified fact count');
const bridgePath=require('node:path').join(require('node:path').dirname(sourcePath),'item-current-armour-bridges-v2.json');
// Bridge evidence has its own exact release pin; the number of unrelated fact cards is not its version.
const bridgePins={
 'ec33a56f7270d5ee6294449c7423f20e53bdc58130e5a02411038f4818bc28df':'9d092faf1d545fbc69c39593d4d5eb018134a40d51f52179e2454f8f1e628de5',
 'ee87aead8517209fb6bc927c4c30cb9d9e60ff888cf2cc52253b6e30ff8561ce':'9d092faf1d545fbc69c39593d4d5eb018134a40d51f52179e2454f8f1e628de5'
};
const bridgeSource=existsSync(bridgePath)?readFileSync(bridgePath):null;
assert.equal(bridgeSource&&createHash('sha256').update(bridgeSource).digest('hex'),bridgePins[sha]||null,'exact release armour bridge file');
const bridges=bridgeSource?JSON.parse(bridgeSource):{};
assert.deepEqual(Object.keys(bridges).sort(),bridgeSource?[
 'unique:couture-of-crimson:regular','unique:deidbell:regular','unique:necromantle:regular','unique:snakebite:regular'
]:[],'exact release armour bridge identities');
for(const [id,bridge] of Object.entries(bridges))assert.deepEqual(authored[id]?.facts,[bridge.approved_projection],id+' pinned fact equals approved bridge');
const base=new URL('/',process.argv[2]).href;
const canaries=new Set(['unique:beyond-reach:regular','unique:the-anvil:regular','unique:revered-resin:regular',
  'unique:redemption:regular','unique:serpent-s-egg:regular','unique:candlemaker:regular','unique:atziri-s-step:regular','unique:carnage-heart:regular']);
const normalize=s=>s.replace(/(\d)-(\d)/g,'$1–$2');
const isBase=f=>f.scope==='base_implicit';
// Late candidate moved these exact facts into one of three typed card renderers.
const nextArmour=new Set([
 'ashrend','atziri-s-acuity','atziri-s-step','belly-of-the-beast','candlemaker','corona-of-the-red-sun',
 'crown-of-the-pale-king','decree-of-flight','empire-s-grasp','enfolding-dawn','gloomform','hateforge',
 'idle-hands','legionstride','nightscale','pariah-s-embrace','quatl-s-molt','queen-of-the-forest',
 'redflare-conduit','scold-s-bridle','the-barrow-dweller','the-black-insignia','the-prisoner-s-manacles','titanrot-cataphract',
]);
const movedJewelry={
 'andvarius':['ring','https://vaal.tools/uniques/andvarius/','https://poe2k.com/db/uniques/andvarius','https://poe2db.tw/us/Andvarius'],
 'astramentis':['amulet','https://vaal.tools/uniques/astramentis/','https://poe2k.com/db/uniques/astramentis','https://poe2db.tw/us/Astramentis'],
 'blackheart':['ring','https://vaal.tools/uniques/blackheart/','https://poe2k.com/db/uniques/blackheart','https://poe2db.tw/us/Blackheart'],
 'eye-of-chayula':['amulet','https://vaal.tools/uniques/eye_of_chayula/','https://poe2k.com/db/uniques/eye-of-chayula','https://poe2db.tw/us/Eye_of_Chayula'],
 'ming-s-heart':['ring','https://vaal.tools/uniques/ming_s_heart/','https://poe2k.com/db/uniques/mings-heart','https://poe2db.tw/us/Mings_Heart'],
 'original-sin':['ring','https://vaal.tools/uniques/original_sin/','https://poe2k.com/db/uniques/original-sin','https://poe2db.tw/us/Original_Sin','https://poe2db.tw/us/Original_Sin#:~:text=ChaosResistance'],
 'revered-resin':['amulet','https://vaal.tools/uniques/revered_resin/','https://poe2k.com/db/uniques/revered-resin','https://poe2db.tw/us/Revered_Resin','https://poe2db.tw/us/Revered_Resin#:~:text=Strength'],
 'rondel-of-fragility':['amulet','https://vaal.tools/uniques/rondel_of_fragility/','https://poe2k.com/db/uniques/rondel-of-fragility','https://poe2db.tw/us/Rondel_of_Fragility','https://poe2db.tw/us/Rondel_of_Fragility#:~:text=IncreasedEnergyShield'],
 'seed-of-cataclysm':['ring','https://vaal.tools/uniques/seed_of_cataclysm/','https://poe2k.com/db/uniques/seed-of-cataclysm','https://poe2db.tw/us/Seed_of_Cataclysm'],
 'the-everlasting-gaze':['amulet','https://vaal.tools/uniques/the_everlasting_gaze/','https://poe2k.com/db/uniques/the-everlasting-gaze','https://poe2db.tw/us/The_Everlasting_Gaze'],
 'the-pandemonius':['amulet','https://vaal.tools/uniques/the_pandemonius/','https://poe2k.com/db/uniques/the-pandemonius','https://poe2db.tw/us/The_Pandemonius'],
 'venopuncture':['ring','https://vaal.tools/uniques/venopuncture/','https://poe2k.com/db/uniques/venopuncture','https://poe2db.tw/us/Venopuncture','https://poe2db.tw/us/Venopuncture#:~:text=ChilledWhileBleeding'],
 'snakepit':['ring','https://vaal.tools/uniques/snakepit/','https://poe2k.com/db/uniques/snakepit','https://poe2db.tw/us/Snakepit','https://poe2db.tw/us/Snakepit#:~:text=IncreasedCastSpeed'],
 'xoph-s-blood':['amulet','https://vaal.tools/uniques/xoph_s_blood/','https://poe2k.com/db/uniques/xophs-blood','https://poe2db.tw/us/Xophs_Blood'],
};
const weaponMoves=new Set(['death-s-harp','doomfletch','double-vision','fairgraves-curse','ironbound','periphery','redemption','the-sentry','voltaxic-rift']);
const otherWeaponFacts={
 'blackgleam':[['50% increased Flammability Magnitude','n3','50% increased Flammability Magnitude','data-unique-verified-modifiers','fixed_numeric']],
 'drillneck':[['Projectiles have 42–64% increased Critical Hit chance for each time they have Pierced','n5','Projectiles have (42–64)% increased Critical Hit chance for each time they have Pierced','data-unique-verified-modifiers','range']],
 'sanguine-diviner':[['25% chance to inflict Bleeding','n2','25% chance to inflict Bleeding','data-unique-verified-modifiers','fixed_numeric']],
};
const weapon=require('./named_weapon_dedup_expectations.cjs');
const jewelryText=text=>normalize(text).replace(/(^| )-(?=\d)/g,'$1−').replace(/\((\d+–\d+)\)%/,'$1%');
async function exactMountedFacts(pane,id,p){
 const slug=id.split(':')[1];
 const absent='[data-unique-verified-facts],[data-unique-verified-modifiers],[data-unique-verified-base-implicits],[data-unique-verified-level]';
 if(['birthright-buckle','goregirdle'].includes(slug)){
  const sc=await assertNamedBeltProfile(pane,id);
  const moved={
   'birthright-buckle':[
    ['Life Flasks used while on Low Life apply Recovery Instantly','fixed_effect','native_unique_effect','Birthright_Buckle',27],
    ['Mana Flasks used while on Low Mana apply Recovery Instantly','fixed_effect','native_unique_effect','Birthright_Buckle',28],
   ],
   'goregirdle':[['Defend with 200% of Armour','fixed_numeric','native_unique_numeric','Goregirdle',107]],
  }[slug];
  assert.deepEqual(p.facts.map(f=>[f.text,f.kind,f.scope,f.current_source,f.reference_source]),moved.map(
   ([t,k,s,db,line])=>[t,k,s,'https://poe2db.tw/us/'+db,'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/belt.lua#L'+line]),id);
  for(const [line] of moved)assert.equal(await sc.locator('[data-item-weapon-native] li').getByText(line,{exact:true}).count(),1,id);
  assert.equal(await pane.locator(absent).count(),0,id);
  return true;
 }
 if(id==='unique:fixation-of-yix:regular'){
  const stats=await assertConditionalAmulet(pane,id);
  assert.deepEqual(p.facts,[
   {kind:'fixed_numeric',text:'+100 to maximum Life',current_source:'https://vaal.tools/uniques/fixation_of_yix/',
    reference_source:'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/amulet.lua#L137'},
   {kind:'fixed_numeric',text:'50% reduced Presence Area of Effect',scope:'native_unique_numeric',current_source:'https://poe2db.tw/us/Fixation_of_Yix',
    reference_source:'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/amulet.lua#L142'}
  ],id);
  for(const line of p.facts)assert.equal(await stats.getByText(line.text,{exact:true}).count(),1,id);
  assert.equal(await pane.locator(absent).count(),0,id);
  return true;
 }
 if(Object.hasOwn(copyAmulets,id)){
  const stats=await assertCurrentCopyAmulet(pane,id);
  const vaal='https://vaal.tools/uniques/'+copyAmulets[id][2]+'/',db='https://poe2db.tw/us/'+copyAmulets[id][4];
  const expected={
   'carnage-heart':[['20% reduced maximum Life','fixed_numeric',undefined,vaal,47]],
   'hinekora-s-sight':[['+5–7 to all Attributes','range','base_implicit',db,150],['Cannot be Blinded','fixed_effect','native_unique_effect',vaal,153]],
   'ligurium-talisman':[['+30–35 to Spirit','range','native_unique_roll',db,196],['Life Regeneration is applied to Energy Shield instead','fixed_effect','native_unique_effect',db,198]],
   'surefooted-sigil':[['+1 metre to Dodge Roll distance','fixed_numeric',undefined,vaal,254],['+40–60 to maximum Life','range','native_unique_roll',db,252]],
  }[slug];
  assert.deepEqual(p.facts.map(f=>[f.text,f.kind,f.scope,f.current_source,f.reference_source]),
   expected.map(([text,kind,scope,source,line])=>[text,kind,scope,source,
    'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/amulet.lua#L'+line]),id);
  for(const [text,,scope] of expected){
   const group=stats.getByRole('heading',{name:scope==='base_implicit'?'Built-in modifier':'Unique modifiers',exact:true}).locator('+ ul');
   assert.equal(await group.getByText(text,{exact:true}).count(),1,id+' '+text);
  }
  assert.equal(await pane.locator(absent).count(),0,id);
  return true;
 }
 if(nextArmour.has(slug)){
  const sc=pane.locator('[data-current-armour-next]');
  await sc.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
  const lines=sc.locator('[data-armour-next-line]');
  assert.equal(await lines.count(),p.facts.length,id+' one mounted raw armour row per pinned fact');
  for(const f of p.facts){
   const line=lines.filter({has:sc.page().getByRole('link',{name:'Path of Building reference ↗',exact:true})}).filter({hasText:normalize(f.text)}).filter({has:sc.page().locator('a[href="'+f.reference_source+'"]')});
   assert.equal(await line.count(),1,id+' '+f.text);
   assert.equal(await line.getAttribute('data-armour-next-line'),f.text,id);
   assert.equal(await line.getAttribute('data-unique-modifier-kind'),f.kind,id);
   assert.equal(await line.evaluate(el=>el.firstChild.textContent),normalize(f.text),id);
   assert.deepEqual(await line.locator('a').evaluateAll(els=>els.map(a=>a.href)),[f.current_source,f.reference_source],id);
   assert.equal(await line.locator('..').locator('xpath=preceding-sibling::h5[1]').innerText(),isBase(f)?'Built-in modifiers':'Other modifiers',id);
  }
  assert.equal(await pane.locator(absent).count(),0,id+' no obsolete duplicate fact groups');
  return true;
 }
 if(Object.hasOwn(movedJewelry,slug)){
  const [kind,primary,secondary,previous,equip]=movedJewelry[slug], scoped=pane.locator('[data-named-'+kind+'-native]');
  await scoped.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
  assert.deepEqual(await scoped.locator(':scope > .item-detail-source a').evaluateAll(els=>els.map(a=>a.href)),[primary,secondary,...(equip?[equip]:[])],id+' item sources');
  const blessing=scoped.locator('[data-blessing-of-lunaris-timing]');
  const hasBlessing=slug==='the-everlasting-gaze';
  assert.equal(await blessing.count(),hasBlessing?1:0,id+' separate skill evidence');
  if(hasBlessing){
   assert.match(await blessing.innerText(),/10-second buff.*20-second base cooldown.*2\.5-second base cooldown/s);
   assert.deepEqual(await blessing.locator('a').evaluateAll(els=>els.map(a=>a.href)),[
    'https://vaal.tools/skills/blessing_of_lunaris/','https://poe2db.tw/us/Blessing_of_Lunaris'
   ],id+' exact skill sources');
  }
  if(slug==='snakepit'){
   assert.equal(p.facts.length,5,id);
   assert.deepEqual(p.facts.map(f=>f.reference_source),[328,329,330,331,332].map(n=>'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/ring.lua#L'+n),id);
  }
  for(const f of p.facts){
   assert.notEqual(f.kind,'required_level',id+' effect only');
   assert.ok([primary,previous].includes(f.current_source),id+' exact predecessor source; exact dual current sources verified above');
   const group=scoped.getByRole('heading',{name:isBase(f)?'Built-in modifier':'Unique modifiers',exact:true}).locator('+ ul');
   assert.equal(await group.getByText(jewelryText(f.text),{exact:true}).count(),1,id+' '+f.text);
   assert.equal(await scoped.locator('li').getByText(jewelryText(f.text),{exact:true}).count(),1,id+' no cross-role duplicate '+f.text);
  }
  assert.equal(await pane.locator(absent).count(),0,id+' no obsolete duplicate fact groups');
  return true;
 }
 if(id==='unique:the-surrender:regular'){
  const expected='Recover 4% of maximum Life when you Block';
  const current='https://vaal.tools/uniques/the_surrender/';
  const reference='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/shield.lua#L95';
  assert.equal(p.unique_id,124,id);
  assert.equal(p.slot,'Shield',id);
  assert.deepEqual(p.facts,[{current_source:current,kind:'fixed_numeric',reference_source:reference,text:expected}],id);
  const native=pane.locator('[data-current-weapon-tooltip]');
  await native.getByRole('heading',{name:'Current weapon stats',exact:true}).waitFor();
  const line=native.locator('[data-item-weapon-native] > [data-surrender-current-recovery]');
  await line.waitFor();
  assert.equal(await line.textContent(),expected,id);
  assert.equal(await pane.getByText(expected,{exact:true}).count(),1,id+' no duplicate');
  assert.equal(await native.locator('a[href="'+current+'"]').count(),1,id+' current named source');
  assert.equal(await pane.locator(absent).count(),0,id+' no obsolete duplicate fact groups');
  return true;
 }
 if(weaponMoves.has(slug)||Object.hasOwn(otherWeaponFacts,slug)){
  const mappings=otherWeaponFacts[slug]||weapon.expected[slug].facts;
  const scoped=pane.locator('[data-current-weapon-tooltip]');
  await scoped.getByRole('heading',{name:'Current weapon stats',exact:true}).waitFor();
  assert.equal(mappings.length,p.facts.length,id);
  const links=await scoped.locator('a').evaluateAll(a=>a.map(l=>l.href));
  for(const f of p.facts){
   const map=mappings.filter(x=>x[0]===normalize(f.text));
   assert.equal(map.length,1,id+' '+f.text);
   const [,token,value,role,kind]=map[0];
   assert.equal(kind,f.kind,id);
   assert.equal(role,isBase(f)?'data-unique-verified-base-implicits':'data-unique-verified-modifiers',id);
   assert.equal(token[0],isBase(f)?'i':'n',id);
   await weapon.exactLine(pane,token,value,id);
   assert.ok(links.includes(f.current_source)||
    await pane.locator('[data-weapon-legacy-corroboration] a[href="'+f.current_source+'"]').count()===1,id+' '+f.current_source);
  }
  assert.equal(await pane.locator(absent).count(),0,id+' no obsolete duplicate fact groups');
  if(weaponMoves.has(slug))assert.equal(await scoped.getAttribute('data-weapon-verified-corroboration'),'',id);
  return true;
 }
 return false;
}
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(13000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#items');await page.getByRole('button',{name:'Show items',exact:true}).waitFor();
   const picked=Object.entries(authored).filter(([id])=>width===390||canaries.has(id));
   for(const [id,p] of picked){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:p.name+' item details',exact:true});
    if(Object.hasOwn(bridges,id)){
     const approved=bridges[id].approved_projection;
     const line=pane.locator('[data-current-armour-v2] [data-armour-bridge-line]');
     await line.waitFor();
     assert.deepEqual(p.facts,[approved],id+' same verified armour tuple');
     assert.equal(await line.getAttribute('data-armour-bridge-line'),approved.text,id);
     assert.equal(await line.getAttribute('data-unique-modifier-kind'),approved.kind,id);
     assert.equal(await line.getByRole('link',{name:'Named item source ↗'}).getAttribute('href'),approved.current_source,id);
     assert.equal(await line.getByRole('link',{name:'Path of Building reference ↗'}).getAttribute('href'),approved.reference_source,id);
     assert.equal(await pane.locator('[data-unique-verified-facts]').count(),0,id);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
     continue;
    }
    if(await exactMountedFacts(pane,id,p)){
     if(id==='unique:redemption:regular')assert.match(await pane.innerText(),/Gain 1 Explosive Rhythm every 1–2 Grenade Skill uses/);
     if(id==='unique:atziri-s-step:regular')assert.match(await pane.innerText(),/Cannot be Light Stunned by Deflected Hits/);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
     continue;
    }
    const need=p.facts.find(f=>f.kind==='required_level');
    const newSection=pane.locator(need?'[data-current-unique-reference]':'[data-unique-verified-facts], [data-current-unique-profile]:has([data-unique-verified-modifiers], [data-unique-verified-base-implicits])');
    await newSection.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    assert.equal(await newSection.count(),1,id);
    if(need){
     const level=newSection.locator('[data-unique-verified-level]');
     assert.match(await level.innerText(),new RegExp('Required level: '+need.level+'\\b'),id);
     assert.equal(await level.locator('a').getAttribute('href'),need.current_source,id);
    }
    const explicit=p.facts.filter(f=>f.kind!=='required_level'&&!isBase(f));
    const implicit=p.facts.filter(isBase);
    for(const [selector,facts] of [['[data-unique-verified-modifiers]',explicit],['[data-unique-verified-base-implicits]',implicit]]){
     const list=newSection.locator(selector);
     assert.equal(await list.count(),facts.length?1:0,id+' exact scope '+selector);
     assert.deepEqual(await list.locator('li').evaluateAll(rows=>rows.map(x=>[x.textContent,x.dataset.uniqueModifierKind])),
      facts.map(f=>[normalize(f.text),f.kind]),id+' exact values and kind '+selector);
     if(facts.length)assert.deepEqual(await list.locator('+ p.item-detail-source a').evaluateAll(links=>links.map(x=>x.href)),
      [...new Set(facts.map(f=>f.current_source))],id+' exact source group '+selector);
    }
    if(implicit.length)assert.equal(await newSection.getByRole('heading',{name:'Implicits (built into the base)',exact:true}).count(),1,id);
    if(id==='unique:carnage-heart:regular')assert.match(await pane.innerText(),/replaces the old increased amount of Life Leeched modifier/);
    if(id==='unique:serpent-s-egg:regular')assert.match(await pane.innerText(),/1,000 monsters/);
    if(id==='unique:atziri-s-step:regular')assert.match(await newSection.innerText(),/Cannot be Light Stunned by Deflected Hits/);
    if(id==='unique:redemption:regular')assert.match(await pane.innerText(),/Gain 1 Explosive Rhythm every 1–2 times/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
   }
   for(const [id,name] of [['unique:crown-of-the-victor:regular','Crown of the Victor'],['unique:headhunter:regular','Headhunter']]){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    assert.equal(await pane.locator('[data-unique-verified-facts],[data-unique-verified-level]').count(),0,id);
    assert.equal(await pane.locator('[data-current-unique-patch]').count(),1,id);
   }
   if(!Object.hasOwn(authored,'unique:rathpith-globe:regular')){
    await page.goto(base+'#item='+encodeURIComponent('unique:rathpith-globe:regular'));
    const pane=page.getByRole('region',{name:'Rathpith Globe item details',exact:true});
    const conflict=pane.locator('[data-rathpith-life-cost-conflict]');
    await conflict.waitFor();
    assert.equal(await pane.locator('[data-unique-verified-facts]').count(),0);
    const patch=pane.locator('dl').filter({has:page.locator('dt').filter({hasText:/^Increased spell crit per 100 max life$/})});
    assert.equal(await patch.count(),1);
    assert.deepEqual(await patch.locator('dt').allTextContents(),[
      'Increased spell crit per 100 max life','Increased spell damage per 100 max life',
      'Vaal cultivation damage over time','Vaal cultivation minions','Vaal cultivation spell modifier',
    ]);
    const rows=await patch.locator('dd').allTextContents();
    assert.match(rows[0],/1% increased Spell Critical Hit Chance/);
    assert.match(rows[1],/7% increased Spell Damage/);
    const source=patch.getByRole('link',{name:'GGG source for these five changes ↗'});
    assert.equal(await patch.getByRole('link').count(),1);
    assert.equal(await source.getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Rathpith%20Globe');
    await source.focus();
    await page.keyboard.press('Tab');
    assert.equal(await patch.evaluate(el=>el.contains(document.activeElement)),false);
    assert.doesNotMatch(await pane.innerText(),/3% increased Spell Critical Hit Chance per 100 maximum Life|6% increased Spell Damage per 100 maximum Life/i);
    assert.match(await conflict.innerText(),/sources disagree.*extra 6%.*7% for the grouped Vaal Cultivation modifier/);
    assert.equal(await conflict.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/rathpith_globe/');
   }
   console.log('PASS',mode,width,picked.length,'targeted exact item cards; old Crown/Headhunter controls');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
