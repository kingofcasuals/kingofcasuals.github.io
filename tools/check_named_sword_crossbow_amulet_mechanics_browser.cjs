'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const open=async v=>{
   const id=v.includes(':')?v:'unique:'+v+':regular';
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=p.locator('[id="item-panel-'+id+'"]');await pane.getByRole('heading').nth(1).waitFor();return pane;
  };
  for(const [id,key,pattern,refs,native] of [
   ['edge-of-confluence','sand_ingrained',/not in Sand Stance.*spends this.*doesn’t switch your stance/,['https://vaal.tools/mechanics/sand_ingrained/','https://poe2db.tw/us/Sand-Ingrained'],/total of 50 Wind Blades/],
   ['greentusk','parried',/50% more Attack Damage.*can’t evade attacks/,['https://vaal.tools/mechanics/parried/','https://poe2db.tw/us/Parried'],/Engage applies Parried on Hit while in Off-hand/],
   ['ancestral-commander','ancestral_bond',/doubles your Totem limit.*removes the cost and Charge requirement.*75 Spirit reserved before reservation modifiers/,['https://vaal.tools/mechanics/ancestral_bond/','https://poe2db.tw/us/Ancestral_Bond'],/100% increased Reservation Efficiency of Totem Skills/],
   ['eventide-petals','amulet',/other skills.*kill an enemy or hit a Rare or Unique enemy.*can’t generate its own Petals.*spends 10 to create 5 Ice Crystals.*last 10 seconds.*base limit of 10/,['https://vaal.tools/skills/midnight_zenith/','https://poe2k.com/db/gems/spirit/midnight-zenith','https://vaal.tools/uniques/eventide_petals/'],/3% increased to 3% reduced/],
   ['choir-of-the-storm','amulet',/0\.5-second base cooldown and five cooldown uses/,['https://poe2k.com/db/gems/skills/lightning-bolt-unique-breach-lightning-bolt','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Choir%20of%20the%20Storm%27s%20Lightning%20Bolt%20skill'],/Trigger Lightning Bolt Skill on Critical Hit/],
  ]){
   const pane=await open(id),sel=key==='amulet'?'[data-named-amulet-skill-payoff]':'[data-exact-named-weapon-payoff="'+key+'"]';
   const note=pane.locator(sel);await note.waitFor();
   a.equal(await note.count(),1,id);a.match((await note.innerText()).replaceAll('\n',' '),pattern,id);
   a.match(await pane.innerText(),native,id);
   a.deepEqual(await note.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),refs,id);
   const range=pane.locator('[data-eventide-item-grant-range]');
   if(id==='eventide-petals'){
    a.equal(await range.count(),1);
    a.match(await range.innerText(),/1\.0\.0c item data lists Midnight Zenith at levels 1–20.*isn’t the level of a specific copy or the level needed to equip/);
    a.equal(await range.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/eventide_petals/');
    const equip=pane.locator('[data-reviewed-properties][data-unique-roll-source="https://poe2db.tw/us/Eventide_Petals"]');
    const requirement=equip.getByRole('listitem').filter({hasText:/^Required level: 55$/});
    a.equal(await requirement.count(),1,'the exact named item lists equip level 55 separately');
    a.equal(await requirement.isVisible(),true);
    a.equal(await equip.locator('[data-eventide-item-grant-range]').count(),0,'the skill range never doubles as an equip requirement');
   }else a.equal(await range.count(),0);
   if(id==='greentusk'){
    const held=pane.locator('[data-greentusk-parried-duration-held]');
    a.equal(await held.count(),1);a.equal(await held.getAttribute('open'),null);
    a.equal(await pane.getByText('Parried lasts for an additional +(1–2) seconds',{exact:true}).count(),0);
    await held.locator('summary').press('Enter');
    a.match(await held.innerText(),/Vaal tooltip shows \+1–2 seconds.*show \+1 second/);
    a.deepEqual(await held.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/uniques/greentusk/','https://poe2db.tw/us/Greentusk']);
   }
  }
  const chain=await open('base:veridical-chain:regular');
  a.equal(await chain.locator('[data-eventide-item-grant-range]').count(),0,'ordinary base never inherits the named skill range');
  for(const [id,key,pattern,refs] of [
   ['ako-s-answer','tempest-bell',/don’t count toward breaking your Tempest Bell.*immune to elemental ailments.*30% of Physical Damage/,['https://vaal.tools/skills/tempest_bell/','https://poe2db.tw/us/Tempest_Bell']],
   ['sculpted-suffering','shatter',/fully Armour Broken enemy with a hit.*even if it wasn’t Frozen.*destroys the corpse/,['https://vaal.tools/mechanics/shatter/','https://poe2db.tw/us/Shatter']],
   ['siegebreaker','bunkerbuster',/nearest reviving minion.*clears Freeze and Pin.*Physical and Fire spell explosion.*after 4 seconds.*with 3 uses/,['https://vaal.tools/skills/bunkerbuster/','https://poe2k.com/db/gems/skills/bunkerbuster']],
   ['sanguine-diviner','bone-blast',/Bone Wand base.*1-second ritual.*1 m base radius.*40% chance to inflict Bleeding.*separate from this wand’s modifier/,['https://vaal.tools/skills/bone_blast/','https://poe2db.tw/us/Bone_Blast']],
   ['font-of-power','malice',/Omen Sceptre base.*repeatedly applies Critical Weakness.*separate from Font of Power’s Mana/,['https://vaal.tools/skills/malice/','https://poe2db.tw/us/Malice']],
   ['solerai-s-radiance','blazing-glare',/When you’re hit.*Fire spell nova.*Blinds enemies it hits.*1-second base cooldown/,['https://vaal.tools/skills/blazing_glare/','https://poe2k.com/db/gems/skills/blazing-glare']],
   ['doomgate','cull-on-block',/On Block.*Normal 35%.*Magic 20%.*Rare 10%.*Unique 5%/,['https://vaal.tools/mechanics/culling_strike/','https://poe2db.tw/us/Culling_Strike']],
   ['earthbound','triggered-spark',/Sparks last 2 seconds at base.*same release.*at most once per second.*not a trigger cooldown/,['https://vaal.tools/skills/spark/','https://poe2db.tw/us/Spark']],
   ['the-wicked-quill','withered-dot',/5% increased damage over time.*up to 10 stacks.*doesn’t increase hit damage/,['https://vaal.tools/mechanics/withered/','https://poe2db.tw/us/Withered']],
   ['nebuloch','reckoning-splash',/20% more splash area per stack, up to 10 stacks.*clears the stacks, even if it doesn’t hit/,['https://vaal.tools/mechanics/reckoning/','https://poe2db.tw/us/Reckoning']],
   ['the-empty-roar','strike-splash',/other enemies within 1.5 m at base.*doesn’t hit the original target twice or apply to every Empowered attack/,['https://vaal.tools/mechanics/splash_damage/','https://poe2db.tw/us/Splash_Damage']],
   ['svalinn','lucky-block',/rolls your chance twice.*either roll succeeds.*one Block, not two chances/,['https://vaal.tools/mechanics/lucky/','https://poe2db.tw/us/Lucky']],
   ['nocturne','parried-duration',/from 2 to 4 seconds before other modifiers.*attacks to spells.*doesn’t grant both/,['https://vaal.tools/mechanics/parried/','https://poe2db.tw/us/Parried']],
   ['bijouborne','cast-on-charm-use',/while Cast on Charm Use is active.*2 Energy per Charm charge spent.*full Energy, it triggers socketed spells/i,['https://poe2k.com/db/gems/spirit/cast-on-charm-use','https://poe2db.tw/us/Cast_on_Charm_Use']],
   ['hiltless','blood-loss-cap',/cannot exceed your currently missing Life.*Healing lowers that ceiling.*at full Life/,['https://vaal.tools/mechanics/blood_loss/','https://poe2db.tw/us/Blood_Loss']],
   ['hoghunt','maim-on-crit',/Critical Hits Maim.*Movement Speed by 30%.*Evasion Rating by 15%.*4 seconds by default/,['https://vaal.tools/mechanics/maim/','https://poe2db.tw/us/Maim']],
   ['midnight-braid','arcane-surge-flask',/Mana Flask gives you Arcane Surge.*15% increased Cast Speed and 20% more Mana Regeneration Rate for 8 seconds/,['https://vaal.tools/mechanics/arcane_surge/','https://poe2k.com/db/uniques/midnight-braid#:~:text=Arcane%20Surge%20grants']],
   ['the-gnashing-sash','life-flask-overflow',/Life recovery from Flasks.*150% of your normal maximum Life.*doesn’t raise your maximum Life.*drains 5% of your maximum Life every second, even when no flask is active/,['https://vaal.tools/mechanics/overflow/','https://poe2db.tw/us/Overflow']],
   ['wulfsbane','intimidate-on-block',/Block.*Intimidates enemies for 8 seconds.*take 10% increased damage and deal 10% reduced damage/,['https://vaal.tools/mechanics/intimidate/','https://poe2db.tw/us/Intimidate#line1877']],
   ['alkem-eira','recoup-blocked-as-mana',/prevents.*when you Block.*recovered as Mana over 8 seconds.*not instantly.*gets through the Block does not count/,['https://vaal.tools/mechanics/recoup/','https://poe2db.tw/us/Recoup']],
   ['taryn-s-shiver','freezing-shards',/Gelid Staff base.*five icy projectiles.*more than one can hit the same enemy.*100% more Freeze Buildup, separate from the staff’s 30% increased/,['https://vaal.tools/skills/freezing_shards/','https://poe2db.tw/us/Freezing_Shards']],
   ['sire-of-shards','sigil-of-power',/Chiming Staff base.*while standing inside.*50% of your maximum Mana.*up to four.*at least one second.*Life or other resources does not count/,['https://vaal.tools/skills/sigil_of_power/','https://poe2db.tw/us/Sigil_of_Power']],
   ['the-searing-touch','solar-orb',/Pyrophyte Staff base.*lasts 10 seconds.*every 1\.4 seconds.*within 1 m.*Flameblast can center on your Orb/,['https://vaal.tools/skills/solar_orb/','https://poe2db.tw/us/Solar_Orb']],
   ['belmund-s-bane','batwing-brume',/cannot Impale.*ordinary weapon hits Impale five times.*lasts 12 seconds.*every 0\.33 seconds.*allies inside/,['https://vaal.tools/skills/batwing_brume/','https://poe2db.tw/us/Batwing_Brume']],
  ]){
   const item=await open(id),payoff=item.locator('[data-named-item-grant-payoff="'+key+'"]');
   await payoff.waitFor();a.equal(await payoff.count(),1);
   a.match(await payoff.innerText(),pattern,id);
   a.deepEqual(await payoff.locator('a').evaluateAll(links=>links.map(x=>x.href)),refs,id);
   if(id==='siegebreaker')a.match(await item.innerText(),/1\.5 seconds to Minion Revival timer/);
  }
  for(const id of ['base:arced-blade:regular','base:sanctuary-sword:regular','base:felled-greatclub:runeforged','base:linen-belt:regular','base:wide-belt:regular','elysium','base:piercing-crossbow:regular','redemption','base:jade-amulet:regular','base:barrier-quarterstaff:regular','base:warpick:regular','base:ornate-belt:regular','nighthowl','base:bone-wand:regular','base:omen-sceptre:regular','base:plate-belt:regular','socketable:legacy-of-wulfsbane:regular','socketable:legacy-of-alkem-eira:regular','base:pyrophyte-staff:regular','base:crone-knife:regular','seske-s-spoon']){
   const pane=await open(id);
   a.equal(await pane.locator('[data-exact-named-weapon-payoff],[data-named-amulet-skill-payoff],[data-greentusk-parried-duration-held],[data-named-item-grant-payoff]').count(),0,id);
  }
  const candle=await open('candlemaker'),incinerate=candle.locator('[data-current-glove-skill-payoff="candlemaker_s_incinerate"]');
  await incinerate.waitFor();a.match(await incinerate.innerText(),/consume a Fire Infusion.*extend the cone and apply Exposure.*another Infusion every 8 seconds to stay Infused/);
  a.deepEqual(await incinerate.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/skills/candlemaker_s_incinerate/','https://poe2db.tw/us/Candlemakers_Incinerate']);
  const acuity=await open('atziri-s-acuity'),herald=acuity.locator('[data-current-glove-skill-payoff="herald_of_the_royal_queen"]');
  await herald.waitFor();
  a.match(await herald.innerText(),/enemies you kill with Blood Loss explode.*accumulated Blood Loss, not your weapon damage.*only for Normal or Magic/);
  a.deepEqual(await herald.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/skills/herald_of_the_royal_queen/','https://poe2db.tw/us/Herald_of_the_Royal_Queen']);
  const mitts=await open('base:moulded-mitts:regular');
  a.equal(await mitts.locator('[data-current-glove-skill-payoff="herald_of_the_royal_queen"]').count(),0);
  const double=await open('double-vision'),dyads=double.locator('[data-double-vision-forge-outcomes]');
  await dyads.waitFor();a.equal(await dyads.getAttribute('open'),null);await dyads.locator('summary').press('Enter');
  a.match(await dyads.innerText(),/keep the Rain Skills built-in.*not two bonuses that stack/);
  const destinations=await dyads.locator('a').evaluateAll(xs=>xs.map(x=>[x.textContent,x.getAttribute('href')]));
  a.deepEqual(destinations,[
   ['Runeforged Dyad Crossbow →','#item='+encodeURIComponent('base:dyad-crossbow:runeforged')],
   ['Exact Runeforged outcome ↗','https://vaal.tools/items/crossbow_runeforged_dyad_crossbow/'],
   ['Runemastered Dyad Crossbow →','#item='+encodeURIComponent('base:dyad-crossbow:runemastered')],
   ['Exact Runemastered outcome ↗','https://vaal.tools/items/crossbow_runemastered_dyad_crossbow/'],
  ]);
  await dyads.getByRole('link',{name:'Runemastered Dyad Crossbow →'}).press('Enter');
  const forgedDyad=p.getByRole('region',{name:'Runemastered Dyad Crossbow item details',exact:true});
  await forgedDyad.getByText('Rain Skills fire an additional Projectile',{exact:true}).first().waitFor();
  a.equal(await forgedDyad.locator('[data-double-vision-forge-outcomes]').count(),0);
  const war=await open('base:war-spear:runeforged'),note=war.locator('[data-runeforged-war-spear-implicit]');
  await note.waitFor();a.match(await note.innerText(),/25–35% increased Projectile Speed/);
  a.match(await war.locator('[data-current-base-trait]').innerText(),/Spear Throw/);
  a.deepEqual(await note.locator('a').evaluateAll(xs=>xs.map(a=>a.href)),['https://vaal.tools/items/spear_runeforged_war_spear/','https://poe2db.tw/us/Runeforged_War_Spear']);
  const normalWar=await open('base:war-spear:regular');
  a.equal(await normalWar.locator('[data-runeforged-war-spear-implicit]').count(),0);
  const quill=await open('quill-rain'),forge=quill.locator('[data-quill-rain-second-forge]');
  await forge.waitFor();a.equal(await forge.getAttribute('open'),null);
  await forge.locator('summary').press('Enter');
  a.match(await forge.innerText(),/second Runeforge outcome uses the already-Runeforged Quill Rain.*50% chance to create an additional projectile when they Fork.*doesn’t grant Fork by itself/);
  a.deepEqual(await forge.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/uniques/quill_rain/','https://poe2db.tw/us/Runeforged_Shortbow']);
  a.doesNotMatch(await quill.locator('[data-current-unique-reference]').innerText(),/50% chance to create an additional projectile/);
  const shortbow=await open('base:shortbow:regular');
  a.equal(await shortbow.locator('[data-quill-rain-second-forge]').count(),0);
  for(const [id,key,pattern,source2] of [
   ['heart-of-the-well','heart-of-the-well',/Gain 1–2 Rage when Hit by an Enemy.*Gain 1 Rage on Melee Hit/,'Heart_of_the_Well'],
   ['against-the-darkness','against-the-darkness',/On some copies.*allocated Notables.*2–4% of Damage as extra Chaos, Cold, Fire, or Lightning/,'Against_the_Darkness'],
  ]){
   const item=await open(id),block=item.locator('[data-named-jewel-by-copy-extra="'+key+'"]');
   await block.waitFor();a.equal(await block.count(),1);
   a.match((await block.innerText()).replaceAll('\n',' '),pattern,id);
   a.equal(await item.locator('[data-named-jewel-examples] li').count(),3);
   const hrefs=await block.locator('a').evaluateAll(links=>links.map(link=>link.href));
   a.equal(hrefs.length,2);
   a.equal(hrefs[0].split('#')[0],'https://poe2k.com/db/uniques/'+key);
   a.equal(hrefs[1].split('#')[0],'https://poe2db.tw/us/'+source2);
  }
  const obern=await open('obern-s-bastion'),bastion=obern.locator('[data-obern-buff-duration]');
  await bastion.waitFor();a.match(await bastion.innerText(),/Bastion of Light buff lasts 8 seconds before duration modifiers/);
  a.deepEqual(await bastion.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/skills/bastion_of_light/','https://poe2db.tw/us/Bastion_of_Light']);
  for(const [id,key,pattern,refs] of [
   ['olroth-s-resolve','olroth-guard',/Guard absorbs hit damage before Life or Energy Shield.*only one active Guard buff.*capped at 200% of maximum Life/,['https://vaal.tools/mechanics/guard/','https://poe2db.tw/us/Guard']],
   ['death-rush','death-rush-onslaught',/20% increased Skill Speed and 10% increased Movement Speed/,['https://vaal.tools/mechanics/onslaught/','https://poe2k.com/db/uniques/death-rush']],
   ['corpsewade','corpsewade-forge',/Runemastered Iron Greaves outcome has 5% increased Movement Speed.*not a change to regular Corpsewade/,['https://vaal.tools/items/boots_runemastered_iron_greaves/','https://poe2db.tw/us/Runemastered_Iron_Greaves']],
  ]){
   const target=await open(id),note=target.locator('[data-exact-current-item-note="'+key+'"]');
   await note.waitFor();a.match(await note.innerText(),pattern,id);
   a.deepEqual(await note.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),refs);
   if(id==='olroth-s-resolve')a.match(await target.innerText(),/200% of the Ward lost as Guard for 10 seconds/);
  }
  const bone=await open('bonemeld'),bScope='[data-exact-current-item-note="bonemeld-undead-defences"]';
  const boneNote=bone.locator(bScope),boneProfile=bone.locator('[data-current-projected-tooltip="1.0.0b"]');
  await boneNote.waitFor();
  a.equal(await boneNote.count(),1);
  a.match(await boneNote.innerText(),/Only active Undead Minions count toward the Armour and Block bonuses[.] The slower revival applies to any minion that revives[.]/);
  a.deepEqual(await boneNote.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/uniques/bonemeld/','https://poe2db.tw/us/Bonemeld']);
  const boneStats=await boneProfile.innerText();
  for(const value of [/Required level\s+45\b/i,/12[–-]20.*Rarity/i,/1[–-]2.*all Minion Skills/i,/10[–-]15.*all Attributes/i,/[+]1% Chance to Block per Undead Minion/i,/[+]50 to Armour per Undead Minion/i,/Minions Revive.*30[–-]50.*slower/i])a.match(boneStats,value);
  const gold=await open('base:gold-amulet:regular');
  a.match(await gold.innerText(),/Rarity/i);
  a.doesNotMatch(await gold.innerText(),/Undead Minions count|slower revival applies/i);
  a.equal(await gold.locator(bScope).count(),0);
  const eye=await open('eye-of-chayula');
  a.match(await eye.innerText(),/Eye of Chayula/);
  a.equal(await eye.locator(bScope).count(),0);
  const dread=await open('dreadroar'),warcryScope='[data-exact-current-item-note="dreadroar-warcry-rage"]';
  const warcry=dread.locator(warcryScope),dreadStats=dread.locator('[data-current-projected-tooltip="1.0.0b"]');
  await warcry.waitFor();a.equal(await warcry.count(),1);
  a.match(await warcry.innerText(),/removes all your Rage and empowers one extra attack for every 15 Rage you lose[.] You only get the Life recovery if you Warcry at full Rage, and that recovery takes 4 seconds[.]/);
  a.deepEqual(await warcry.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/uniques/dreadroar/','https://poe2db.tw/us/Dreadroar']);
  const dreadText=await dreadStats.innerText();
  for(const value of [/Required level\s+42\b/i,/\(30[–-]40\) to maximum Life/i,/Lose all Rage when you use a Warcry to empower 1 additional Attack per 15 Rage Lost/,/Recover 1% of maximum Life per maximum Rage over 4 seconds when you Warcry while at maximum Rage/])a.match(dreadText,value);
  const bloodstone=await open('base:bloodstone-amulet:regular');
  await bloodstone.getByText(/maximum Life/i).first().waitFor();
  a.equal(await bloodstone.locator(warcryScope).count(),0);
  const fellflight=await open('fellflight');
  await fellflight.getByText(/Gain 2 Rage per second while Sprinting/i).first().waitFor();
  a.equal(await fellflight.locator(warcryScope).count(),0);
  const igniferis=await open('igniferis'),warmth=igniferis.locator('[data-igniferis-warmth-payoff]');
  await warmth.waitFor();a.match(await warmth.innerText(),/Warmth helps you and allies in your Presence recover some of the damage you each take from hits as Life and Mana over time/);
  a.deepEqual(await warmth.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/skills/warmth/','https://poe2db.tw/us/Warmth']);
  const warmthRank=igniferis.locator('[data-igniferis-warmth-range]');
  await warmthRank.waitFor({state:'visible'});a.equal(await warmthRank.count(),1);
  a.match(await warmthRank.innerText(),/Warmth: Levels 1–20 in the 1\.0\.0c item data\. Which levels you can actually find isn’t confirmed\./);
  a.equal(await warmthRank.locator('a').getAttribute('href'),'https://vaal.tools/uniques/igniferis/');
  const crimson=await open('base:crimson-amulet:regular');
  await crimson.getByText('2–4 Life Regeneration per second.',{exact:true}).waitFor({state:'visible'});
  a.equal(await crimson.locator('[data-igniferis-warmth-range]').count(),0);
  const shield=await open('svalinn'),outcomes=shield.locator('[data-svalinn-forge-outcomes]');
  await outcomes.waitFor();a.equal(await outcomes.getAttribute('open'),null);
  await outcomes.locator('summary').press('Enter');
  a.deepEqual(await outcomes.locator('li').evaluateAll(xs=>xs.map(x=>[x.dataset.forgeOutcome,x.textContent])),[
   ['5591','Grants Raise Shield.'],
   ['5592','Grants Raise Shield. Recover 15–25 Runic Ward when you Block.'],
   ['5593','Grants Parry instead of Raise Shield.'],
   ['5594','Grants Raise Shield. 15–25% of Damage is taken from Mana before Life.'],
  ]);
  a.deepEqual(await outcomes.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
   'https://poe2db.tw/us/Runemastered_Crucible_Tower_Shield','https://vaal.tools/uniques/svalinn/',
  ]);
  a.doesNotMatch(await shield.locator('[data-current-weapon-tooltip]').innerText(),/Recover 15–25 Runic Ward/);
  const seeker=await open('runeseeker-s-call'),fork=seeker.locator('[data-runeseeker-forge-outcomes]');
  await fork.waitFor();a.equal(await fork.getAttribute('open'),null);
  await fork.locator('summary').press('Enter');
  a.deepEqual((await fork.locator('li').allTextContents()).map(x=>x.split(' Exact outcome')[0]),[
   '30–50% chance for Spell Skills to fire 2 additional Projectiles.','30–50% increased Mana Regeneration Rate.','+300 to maximum Runic Ward.',
  ]);
  a.deepEqual(await fork.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
   'https://poe2db.tw/us/Runemastered_Runic_Fork',...[2194,2195,2196].map(n=>'https://vaal.tools/items/wand_runemastered_runic_fork_'+n+'/'),
  ]);
  a.doesNotMatch(await seeker.locator('[data-current-weapon-tooltip]').innerText(),/\+300 to maximum Runic Ward/);
  const girdle=await open('meginord-s-girdle'),recent=girdle.locator('[data-item-glory-recent]');
  await recent.waitFor();
  a.match(await recent.innerText(),/Skills that require Glory generate 10 Glory per second if you used a Life Flask in the past 4 seconds/);
  a.match(await girdle.innerText(),/5–30 Rage when a Life Flask effect ends if you have at least 200 Strength/);
  a.deepEqual(await recent.locator('a').evaluateAll(nodes=>nodes.map(n=>n.href.split('#')[0])),[
   'https://vaal.tools/uniques/meginord_s_girdle/','https://poe2k.com/db/uniques/meginords-girdle','https://pathofexile2.com/community/post/683',
  ]);
  const neighbor=await open('the-adorned');
  a.equal(await neighbor.locator('[data-named-jewel-by-copy-extra]').count(),0);
  await p.close();
  const w=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});w.setDefaultTimeout(14000);
  await w.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const weapon=async id=>{
   await w.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=w.locator('[id="item-panel-'+id+'"]');await pane.waitFor();
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return pane;
  };
  for(const [id,uid,bid,labels,values,urls] of [["unique:quill-rain:regular", 215, 2220, ["Physical Damage", "Critical Hit Chance", "Attacks per Second"], ["7–14", "5.00%", "1.25"], ["https://vaal.tools/uniques/quill_rain/", "https://pathofmuffins.com/uniques/quill-rain"]], ["unique:rampart-raptor:regular", 219, 2233, ["Physical Damage", "Critical Hit Chance", "Attacks per Second", "Reload Time"], ["9–16", "5.00%", "1.60", "0.85 seconds"], ["https://vaal.tools/uniques/rampart_raptor/", "https://pathofmuffins.com/uniques/rampart-raptor"]], ["unique:the-flesh-poppet:regular", 395, 2290, ["Physical Damage", "Critical Hit Chance", "Attacks per Second"], ["43–72", "8.00%", "1.25"], ["https://vaal.tools/uniques/the_flesh_poppet/", "https://pathofmuffins.com/uniques/the-flesh-poppet"]]]){
   const pane=await weapon(id),stats=pane.locator('[data-current-regular-weapon-base101="1.0.1"]');
   await stats.waitFor();a.equal(await stats.count(),1,id);
   a.equal(await stats.getAttribute('data-unique-id'),String(uid),id);
   a.equal(await stats.getAttribute('data-base-id'),String(bid),id);
   a.equal(await stats.locator('h4').innerText(),'1.0.1 base weapon stats',id);
   a.equal(await stats.locator(':scope > p').first().innerText(),'Before quality and modifiers.',id);
   a.deepEqual(await stats.locator('dt').allTextContents(),labels,id);
   a.deepEqual(await stats.locator('dd').allTextContents(),values,id);
   a.deepEqual(await stats.locator('a').evaluateAll(es=>es.map(x=>[x.href,x.innerText,x.target,x.rel])),
    [[urls[1],'Path of Muffins 1.0.1 ↗','_blank','noopener noreferrer']],id);
   a.equal(await pane.locator('[data-item-historical-source-block] [data-current-regular-weapon-base101]').count(),0,id);
   const mods=pane.locator('[data-current-unique-profile]');await mods.waitFor();
   if(id==='unique:quill-rain:regular'){
    a.match(await mods.innerText(),/100% increased Attack Speed/);
    a.match(await mods.innerText(),/40% less Attack Damage/);
    a.equal(await pane.locator('[data-quill-rain-second-forge]').count(),1);
   }
   if(id==='unique:rampart-raptor:regular'){
    a.match(await mods.innerText(),/30% reduced Reload speed/i);
    a.match(await mods.innerText(),/100% chance to not expend Ammunition if you've Reloaded Recently/);
   }
   if(id==='unique:the-flesh-poppet:regular'){
    a.match(await mods.innerText(),/Copy a random Modifier from each enemy in your Presence when you Shapeshift to an Animal form/);
    a.match(await mods.innerText(),/lost after 30 seconds or when you next Shapeshift/);
   }
  }
  // Exact evidence section per control: forged ordinary equipment has no generic base-reference/reviewed-properties section.
  for(const [id,selector,facts,href,outcomes] of [
   ['base:shortbow:regular','[data-reviewed-properties]',['7–14','5%','1.25'],'https://poe2db.tw/us/Bows'],
   ['unique:quill-rain:runeforged','[data-current-named-upgrade]',['Base weapon damage: 30–56','Base weapon damage: 44–81','Upgrade from Runeforged Quill Rain'],'https://vaal.tools/uniques/quill_rain/',['FourBowVerisium2a','FourBowVerisium2b']],
   ['base:tense-crossbow:regular','[data-item-base-observation]',['Base physical damage','9–16','0.85 s']],
   ['unique:rampart-raptor:runeforged','[data-current-named-upgrade]',['Base weapon damage: 41–75','Base reload time: 0.85 s'],'https://vaal.tools/uniques/rampart_raptor/',['FourCrossbowVerisium2a']],
   ['unique:rampart-raptor:runemastered','[data-current-named-upgrade]',['Base weapon damage: 57–105','Base reload time: 0.6 s','Upgrade from Runeforged Rampart Raptor'],'https://vaal.tools/uniques/rampart_raptor/',['FourCrossbowVerisium2b']],
   ['base:tense-crossbow:runeforged','[data-item-forged-equipment]',['41–75','5%','1.6','0.85 s','Level 38 · 39 Str · 39 Dex'],'https://poe2db.tw/us/Runeforged_Tense_Crossbow'],
   ['base:tense-crossbow:runemastered','[data-item-forged-equipment]',['57–105','5%','1.6','0.6 s','Level 55 · 54 Str · 54 Dex'],'https://poe2db.tw/us/Runemastered_Tense_Crossbow'],
   ['base:vicious-talisman:regular','[data-reviewed-properties]',['43–72','8%','1.25'],'https://poe2db.tw/us/Vicious_Talisman'],
   ['unique:the-flesh-poppet:runeforged','[data-current-named-upgrade]',['Base weapon damage: 112–187','Base critical hit chance: 8%'],'https://vaal.tools/uniques/the_flesh_poppet/',['TalismanVerisium8']],
   ['base:vicious-talisman:runeforged','[data-item-forged-equipment]',['112–187','8%','1.25','Level 65 · 74 Str · 52 Int'],'https://poe2db.tw/us/Runeforged_Vicious_Talisman'],
   ['unique:splinterheart:regular','[data-current-unique-profile]',['Projectiles Split towards +2 targets']]
  ]){
   const pane=await weapon(id),section=pane.locator(selector);
   await section.waitFor({state:'visible'});a.equal(await section.count(),1,id);
   const copy=await section.innerText();for(const fact of facts)a.ok(copy.includes(fact),id+' missing '+fact);
   if(href)a.ok((await section.locator('a').evaluateAll(xs=>xs.map(x=>x.href))).includes(href),id+' exact evidence link');
   if(id==='base:shortbow:regular'){
    // Bow stats link to the category; the exact per-item art source is separate (also retained in the routed-abort fallback).
    const statsLink=section.getByRole('link',{name:'PoE2DB stats ↗',exact:true});
    a.equal(await statsLink.count(),1,id);
    a.equal(await statsLink.getAttribute('href'),'https://poe2db.tw/us/Bows',id);
    a.equal(await section.locator('a[href="https://poe2db.tw/us/Shortbow"]').count(),0,id);
    const baseRef=pane.locator('[data-base-reference] a[href="https://poe2db.tw/us/Bows#:~:text=Shortbow"]');
    await baseRef.waitFor({state:'visible'});a.equal(await baseRef.count(),1,id);
    a.equal(await baseRef.getAttribute('href'),'https://poe2db.tw/us/Bows#:~:text=Shortbow',id);
    const itemArtSource=pane.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    await itemArtSource.waitFor({state:'visible'});a.equal(await itemArtSource.count(),1,id);
    a.equal(await itemArtSource.getAttribute('href'),'https://poe2db.tw/us/Shortbow',id);
    a.equal(await itemArtSource.getAttribute('target'),'_blank',id);
    a.equal(await itemArtSource.getAttribute('rel'),'noopener noreferrer',id);
   }
   if(outcomes){
    a.equal(await section.locator('h4').innerText(),'Upgrade recipe · 1.0.1',id);
    a.deepEqual(await section.locator('[data-outcome-id]').evaluateAll(xs=>xs.map(x=>x.dataset.outcomeId)),outcomes,id);
   }else if(selector==='[data-item-forged-equipment]'){
    a.equal(await section.locator('h4').first().innerText(),'Equipment · 1.0.0.4',id);
    a.equal(await section.getByRole('link',{name:'Equipment source ↗',exact:true}).getAttribute('href'),href,id);
    a.deepEqual(await section.locator('dd').allTextContents(),id==='base:vicious-talisman:runeforged'
     ?['112–187','8%','1.25','1.2','Level 65 · 74 Str · 52 Int']
     :id==='base:tense-crossbow:runeforged'?['41–75','5%','1.6','0.85 s','Level 38 · 39 Str · 39 Dex']
     :['57–105','5%','1.6','0.6 s','Level 55 · 54 Str · 54 Dex'],id);
   }
   a.equal(await pane.locator('[data-current-regular-weapon-base101]').count(),0,id);
   if(id.startsWith('unique:')&&!id.endsWith(':regular')){
    const art=pane.locator('[data-standard-item-image-details]');a.equal(await art.count(),1,id);
    a.equal(await art.getAttribute('data-standard-item-image-details'),id,id);
   }
  }
  await w.close(); console.log('PASS',e,width,'scoped named mechanics, by-copy jewels and separate forged outcomes; three exact current regular weapon bases');
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
