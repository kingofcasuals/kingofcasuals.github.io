const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine: '+engine);
if(!process.argv[2])throw Error('Usage: node tools/check_skill_synergy_browser.cjs PREVIEW_URL');
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const FISSURE_SOURCE='https://pathofexile2.com/community/post/683/comment/1831#skill-changes:~:text=Aftershocks%20of%20Molten%20Fissures';
async function checkFissureRule(card){
 const text=card.getByText(/Fissure Aftershocks have a 0\.5 s minimum repeat interval/);
 A.equal(await text.count(),1,'exact Molten Fissure minimum repeat interval, not a skill cooldown');
 const rules=await text.innerText();
 A.match(rules,/Separate fissures can hit the same enemy at once; branches count as one/);
 A.match(rules,/In 1\.0\.1, the fissure-creating skill’s Aftershocks deal 40% less damage \(was 70% less in 1\.0\)\. This does not affect Earthshatter’s own hit or Pillars/);
 A.match(rules,/Earthen Pillars are separate; detonating them is not needed/);
 A.doesNotMatch(rules,/0\.2 s|70% reduced/);
 A.doesNotMatch((await card.locator('ol').innerText()),/0\.5 s|40% less|70% less/,'neither attack step inherits the Fissure modifier');
 const link=card.getByRole('link',{name:'GGG: 1.0 Molten Fissure Aftershock rules ↗',exact:true});
 A.equal(await link.getAttribute('href'),FISSURE_SOURCE);
 A.equal(await card.getByRole('link',{name:'GGG: 1.0.1 Molten Fissure damage ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/24252');
 A.equal(await card.locator('.release-notes a').count(),2);
}
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [320,390,1280]){
  const ctx=await b.newContext({viewport:{width,height:850}});await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());const p=await ctx.newPage();p.setDefaultTimeout(12000);const err=[];p.on('pageerror',e=>err.push(e.message));
  await p.goto(base+'#patch=1.0.0');const summary=p.locator('#skill-synergy-picker>summary'), tool=p.locator('#skill-synergy-picker'), weapon=p.locator('#synergy-weapon'), swap=p.locator('#synergy-swap'), skill=p.locator('#synergy-skill'), status=p.locator('#synergy-status'), r=p.locator('#synergy-result');await summary.waitFor();
  // The desktop patch backdrop loads on navigation, not on Picker changes.
  if(width>=741)await p.waitForFunction(()=>{
   const stage=document.getElementById('guide-backdrop');
   const images=[...stage.querySelectorAll('img[src]')];
   return stage.dataset.view==='p100'&&!stage.hidden&&images.length>0&&images.every(img=>img.complete&&img.naturalWidth>0);
  });
  A.equal(await weapon.isVisible(),false); const expectedHash=new URL(p.url()).hash;
  await summary.focus();await p.keyboard.press('Enter');A.equal(await tool.getAttribute('open'),'');
  A.equal(await tool.locator(':scope > .roll-body > p').first().innerText(),
   'Pick your weapons. These examples match your gear, not your class. These ideas were reviewed against patch notes and game data, not tested in-game.');
  A.equal((await tool.innerText()).match(/not tested in-game/g)?.length,1,'one Picker evidence note');
  A.match(await tool.locator('#synergy-scope').innerText(),/The picker matches weapons, not attributes\./);
  A.equal(await tool.locator('#synergy-scope > p').first().innerText(),'The picker matches weapons, not attributes. It doesn’t check gem level or engraving requirements. Master at Arms with Manifold Master can use a third set; this picker checks sets 1 and 2.');
  A.deepEqual(await tool.locator('fieldset.synergy-controls select').evaluateAll(xs=>xs.map(x=>x.id)),['synergy-weapon','synergy-swap','synergy-skill']);
  A.equal(await tool.getByRole('link',{name:'Browse classes',exact:true}).getAttribute('href'),'#page=classes');
  const options=()=>skill.locator('option').evaluateAll(list=>list.map(o=>o.value).filter(Boolean));
  const currentPatch=r.locator('[data-picker-skill-101]');
  const checkCurrentPatch=async(id,copy)=>{
   A.equal(await currentPatch.count(),1,id+' one selected-skill current note');
   A.equal(await currentPatch.getAttribute('data-picker-skill-101'),id);
   A.match(await currentPatch.innerText(),copy);
   const link=currentPatch.getByRole('link',{name:'GGG 1.0.1 notes ↗',exact:true});
   A.equal(await link.getAttribute('href'),'https://pathofexile2.com/community/post/24252');
   A.equal(await link.getAttribute('target'),'_blank');
   A.equal(await link.getAttribute('rel'),'noopener noreferrer');
  };
  await p.keyboard.press('Tab');A.equal(await p.evaluate(()=>document.activeElement.id),'synergy-weapon');
  A.deepEqual(await options(),[]);
  A.equal(await weapon.locator('option[value=""]').innerText(),'Not sure yet');
  A.equal(await weapon.locator('option[value="other"]').innerText(),'My weapon isn’t listed');
  // Ordinary fallback is before the exact named Unique group, not behind it.
  const ordinaryWeapons=["","bow","crossbow","dagger","mace","quarterstaff","spear","talisman","sword-1h","sword-2h","sword-dual","sword-armoured","sword-buckler","armoured-shield"];
  const namedWeapons=["adonias-ego","agnar","ashcaller","atziris-contempt","atziris-rule","belmund-s-bane","benevolence","bow-the-thaumic-draw","elysium","ervig-s-ruin","fairgraves-curse","fury-of-the-king","lifesprig","liminal-coil","makoto","nightfall","oro-s-sacrifice","penance","riptide","runeseeker-s-call","sable-edge","screamcatcher","shattered-moon","shiversting","the-flame-of-hope","the-last-lament","the-ordained","the-unborn-lich","the-watcher-in-the-dark","whispering-ice","twisted-empyrean","viper-s-pledge","windripper"];
  const weaponOrder=control=>control.locator('option').evaluateAll(es=>es.map(e=>e.value));
  A.deepEqual(await weaponOrder(weapon),[...ordinaryWeapons,'other',...namedWeapons]);
  A.deepEqual(await weaponOrder(swap),[...ordinaryWeapons,...namedWeapons]);
  A.equal(await weapon.locator('option[value="other"]').evaluate(e=>e.parentElement.id),'synergy-weapon');
  for(const control of [weapon,swap]){
   A.deepEqual(await control.locator('optgroup').evaluateAll(es=>es.map(e=>e.label)),['Swords and shields','Named unique weapons and offhands']);
   A.deepEqual(await control.locator('optgroup[label="Swords and shields"] option').evaluateAll(es=>es.map(e=>e.value)),ordinaryWeapons.slice(8));
   A.deepEqual(await control.locator('optgroup[label="Named unique weapons and offhands"] option').evaluateAll(es=>es.map(e=>e.value)),namedWeapons);
   A.equal(await control.inputValue(),'');
  }
  const sharedLabels=control=>control.locator('option').evaluateAll(es=>es.filter(e=>e.value&&e.value!=='other').map(e=>[e.value,e.textContent]));
  A.deepEqual(await sharedLabels(weapon),await sharedLabels(swap));
  const caster=tool.locator('#synergy-ordinary-caster');
  A.equal(await caster.isVisible(),true,'first-time caster example is available before declaring gear');
  await weapon.selectOption('other');
  A.deepEqual(await options(),[],'known unlisted weapon does not imply a match');
  A.equal(await skill.isDisabled(),true);
  A.match(await status.innerText(),/weapon|match/i);
  A.equal(await caster.isVisible(),true);
  A.equal(await caster.locator('strong').innerText(),'Ordinary caster example (not a weapon match)');
  A.equal(await caster.getByRole('link').count(),2);
  A.match(await caster.innerText(),/both tier 1 gems and meet their requirements.*Put Flame Wall between you and the enemies, then cast Spark through it.*Sparks that cross the wall gain extra Fire damage.*No Unique or Infusion needed.*Both need 4 Intelligence at gem level 1/s);
  A.deepEqual(await caster.locator('a').evaluateAll(nodes=>nodes.map(a=>[a.textContent.trim(),a.href,a.target,a.rel])),[
   ['Spark · 1.0.1 ↗','https://vaal.tools/skills/spark/','_blank','noopener noreferrer'],
   ['Flame Wall · 1.0.1 ↗','https://vaal.tools/skills/flame_wall/','_blank','noopener noreferrer']
  ]);
  await caster.locator('a').first().scrollIntoViewIfNeeded();
  A.ok(await caster.locator('a').evaluateAll(nodes=>nodes.every(a=>{const b=a.getBoundingClientRect();return b.width>=44&&b.height>=44&&b.left>=0&&b.right<=innerWidth;})),'current caster source targets');
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'caster example reflows');
  A.deepEqual(await options(),[],'ordinary example cannot imply any weapon match');
  await weapon.selectOption('dagger');
  A.equal(await caster.isVisible(),false,'do not repeat the independent caster example beside weapon results');
  for(const id of ['synergy-swap','synergy-skill']){await p.keyboard.press('Tab');A.equal(await p.evaluate(()=>document.activeElement.id),id);}
  A.deepEqual((await options()).sort(),['p100-sk-new-blade-vortex','p100-sk-new-ethereal-knives','p100-sk-new-pestilent-volley','p100-sk-new-viper-strike']);
  await skill.selectOption('p100-sk-new-ethereal-knives');
  A.match(await status.innerText(),/Listed weapon requirement met: Dagger/);
  A.deepEqual(await r.locator('li strong').allTextContents(),['Viper Strike · Apply Poison','Ethereal Knives · Apply Impale','Blade Vortex · Extract Impale']);
  const links=await r.locator('li a').evaluateAll(a=>a.map(e=>e.href));
  A.deepEqual(links,['https://poe2db.tw/us/Viper_Strike','https://poe2db.tw/us/Ethereal_Knives','https://poe2db.tw/us/Blade_Vortex']);
  A.match(await r.innerText(),/spectral knives that do not hit/);
  A.match(await r.innerText(),/Dagger setup and payoff/);
  A.doesNotMatch(await r.innerText(),/Shadow-style/);
  A.equal(await currentPatch.count(),0,'unselected combo member does not inherit Blade Vortex patch note');
  await skill.selectOption('p100-sk-new-blade-vortex');
  await checkCurrentPatch('p100-sk-new-blade-vortex',/Channel movement penalty 70% → 35%.*85% slower/s);
  A.deepEqual(await r.locator('li a').evaluateAll(a=>a.map(e=>e.href)),links);
  await weapon.selectOption('quarterstaff');
  const quarterstaffOptions=await options();
  A.ok(quarterstaffOptions.includes('p100-sk-6')&&quarterstaffOptions.includes('picker-frozen-locus')&&quarterstaffOptions.includes('p100-checked-frost-wall'));
  await skill.selectOption('p100-sk-6');
  A.deepEqual(await r.locator('h4').allTextContents(),['Place Ice Crystals → break Ice Crystals','Place your Ice Crystal → shatter it with the final spike']);
  await skill.selectOption('p100-checked-frost-wall');
  A.match(await r.innerText(),/No weapon listed on this skill card/);
  A.match(await r.innerText(),/Requires: Quarterstaff/);
  A.deepEqual(await r.locator('li a').evaluateAll(list=>list.map(a=>a.href)),['https://poe2db.tw/us/Frost_Wall','https://poe2db.tw/us/Glacial_Cascade']);
  await weapon.selectOption('dagger');await swap.selectOption('');
  A.ok(!(await options()).includes('p100-checked-frost-wall'),'Frost Wall cannot unlock a Quarterstaff payoff on Dagger');
  await weapon.selectOption('');await swap.selectOption('quarterstaff');
  A.deepEqual(await options(),[],'an equipped set must still be selected');
  await weapon.selectOption('dagger');
  A.equal(await skill.locator('option[value="p100-checked-frost-wall"]').innerText(),'Frost Wall (Set 2 needed)');
  await skill.selectOption('p100-checked-frost-wall');
  A.match(await status.innerText(),/Both setup and payoff stay on Set 2/);
  A.equal(await r.getByText('No weapon listed on this skill card. · Switch to your second weapon set.',{exact:true}).count(),1);
  A.equal(await r.getByText('Requires: Quarterstaff · Stay on your second weapon set.',{exact:true}).count(),1);
  await swap.selectOption('');
  A.ok(!(await options()).includes('p100-checked-frost-wall'));
  await weapon.selectOption('quarterstaff');await swap.selectOption('crossbow');
  await skill.selectOption('p100-checked-frost-wall');
  A.match(await status.innerText(),/Both setup and payoff use Set 1/);
  await swap.selectOption('');
  A.doesNotMatch(await r.innerText(),/Ethereal Knives/,'switching gear clears an invalid anchor');
  const comboRequests=[];
  const recordComboRequest=req=>comboRequests.push(req.url());
  p.on('request',recordComboRequest);
  // Inspect only the diagrams in the two existing route journeys; the original text/source checks below stay exact.
  async function checkSpatialSketch(combo){
   const kind=combo.ids[0]==='p100-sk-2'?'grenade':combo.ids[0]==='picker-whirling-slash'?'spear':'';
   const sketch=r.locator('[data-synergy-sketch]');
   A.equal(await sketch.count(),kind?1:0,'exact selected spatial recipe only');
   if(!kind)return;
   A.equal(await sketch.getAttribute('data-synergy-sketch'),kind);
   A.equal(await sketch.getAttribute('aria-hidden'),'true','existing written steps are the accessible equivalent');
   const frames=sketch.locator('[data-synergy-frame]');
   A.equal(await frames.count(),2);
   A.deepEqual(await frames.locator('span').allTextContents(),kind==='grenade'
    ?['1. Gas Grenade: wait for the cloud.','2. Explosive Grenade: blast reaches the cloud.']
    :['1. Whirling Slash: create a Whirlwind.','2. Stay inside; send Twister through the Whirlwind.']);
   A.equal(await sketch.locator('figcaption').innerText(),'Illustration, not to scale.');
   A.equal(await sketch.locator('svg[aria-hidden="true"][focusable="false"]').count(),2);
   A.equal(await sketch.locator('a,button,input,select,[tabindex],img,svg use,svg image').count(),0);
   await sketch.scrollIntoViewIfNeeded();
   A.ok(await sketch.evaluate(e=>{
    const b=e.getBoundingClientRect(), frames=[...e.querySelectorAll('[data-synergy-frame]')];
    return b.width>0&&b.left>=0&&b.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth&&
     e.previousElementSibling?.matches('ol.cheat-list')&&e.nextElementSibling?.matches('p')&&
     frames.every(f=>{const q=f.getBoundingClientRect(),g=f.querySelector('svg').getBoundingClientRect();
      return q.width>0&&q.height>0&&g.width>0&&g.height>0&&q.left>=b.left&&q.right<=b.right&&f.scrollWidth<=f.clientWidth;})&&
     Math.abs(frames[0].getBoundingClientRect().width-frames[1].getBoundingClientRect().width)<=1;
   }),'two rendered equally sized frames, no horizontal overflow or extra focus stop');
   const firstStep=sketch.locator('xpath=preceding-sibling::ol[1]/li[1]/a');
   await firstStep.scrollIntoViewIfNeeded();
   A.ok(await firstStep.evaluate(a=>{
    const b=a.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return b.width>0&&b.height>0&&b.left>=0&&b.right<=innerWidth&&a.contains(hit);
   }),'original skill source remains a real hit target');
  }
  A.equal(await r.locator('[data-synergy-sketch]').count(),0,'unrelated initial recipe has no sketch');
  const extraCombos=[
   {type:'crossbow',name:'Crossbow',ids:['p100-sk-2','p100-sk-18-explosive-grenade'],
    roles:['Gas Grenade · Make a Poison cloud','Explosive Grenade · Detonate the cloud'],
    pages:['Gas_Grenade','Explosive_Grenade'],trigger:/Use Explosive Grenade as your Detonator/,
    note:/already Ignited enemy touching the cloud no longer detonates it/,
    onePatchSource:'https://pathofexile2.com/community/post/683#skill-changes:~:text=Poison%20clouds%20no%20longer%20detonate%20when%20they%20are%20touching%20an%20ignited%20enemy.'},
   {type:'spear',name:'Spear',ids:['picker-whirling-slash','picker-twister'],
    roles:['Whirling Slash · Create a Whirlwind','Twister · Consume the Whirlwind'],
    pages:['Whirling_Slash','Twister'],trigger:/Send Twister through the Whirlwind.*creates extra twisters/,
    note:/Twister needs to touch the Whirlwind.*Leaving the Whirlwind’s area first collapses it/s},
   {type:'bow',name:'Bow',ids:['picker-lightning-rod','picker-lightning-arrow'],
    roles:['Lightning Rod · Plant a rod for lightning beams','Lightning Arrow · Send a chaining beam to the rod'],
    pages:['Lightning_Rod','Lightning_Arrow'],trigger:/Fire Lightning Arrow into a nearby enemy or wall.*beam can chain/,
    note:/The lightning beam chains, not the arrow projectile itself/},
   {type:'bow',name:'Bow',ids:['picker-tornado-shot','picker-ice-shot'],
    roles:['Tornado Shot · Place the Tornado','Ice Shot · Send an arrow into the Tornado'],
    pages:['Tornado_Shot','Ice_Shot'],trigger:/Fire the Ice Shot arrow into the placed Tornado.*copied arrows/,
    note:/not whether the copies produce Ice Shot’s cone or shards/},
   {type:'mace',name:'Mace (one- or two-handed)',ids:['picker-rolling-slam','picker-boneshatter'],
    roles:['Rolling Slam · Build Stun with the first slam','Boneshatter · Trigger Heavy Stun and a shockwave'],
    pages:['Rolling_Slam','Boneshatter'],trigger:/Hit the enemy with Boneshatter once it shows Primed for Stun.*shockwave/,
    note:/wait for the target to become Primed.*Boneshatter is the payoff and cannot build Stun itself/},
   {type:'talisman',name:'Talisman',ids:['picker-lunar-assault','picker-shred'],
    roles:['Lunar Assault · Build Freeze in Werewolf form','Shred · Hit a Frozen enemy to make Ice Fragments'],
    pages:['Lunar_Assault','Shred'],trigger:/Use Shred, your basic Werewolf attack, on that Frozen enemy to trigger Ice Fragments\. They land and explode\./,
    note:/Chill alone is not enough.*Both skills use Werewolf form/},
   {type:'crossbow',name:'Crossbow',ids:['picker-glacial-bolt','p100-sk-6-fragmentation-rounds'],
    roles:['Glacial Bolt · Place Ice Crystals','Fragmentation Rounds · Shatter your Ice Crystal'],
    pages:['Glacial_Bolt','Fragmentation_Rounds'],trigger:/Switch ammo on the same Crossbow.*aim Fragmentation Rounds at one of your crystals, not the enemy/,
    note:/The crystal hit does not require a Frozen enemy/,patchSources:['https://www.pathofexile.com/forum/view-thread/3826682','https://poe2db.tw/us/Version_1.0.0']},
   {type:'crossbow',name:'Crossbow',ids:['p100-sk-18','p100-sk-3'],
    roles:['Stormblast Bolts · Lodge bolts near enemies','Galvanic Rounds · Chain a shot to detonate a bolt'],
    urls:['https://poe2db.tw/us/Version_1.0.0#:~:text=Can%20now%20be%20detonated%20if%20they%20are%20hit%20by%20an%20arcing%20shot','https://pathofexile2.com/community/post/683/comment/1831#:~:text=Shockburst%20Rounds%3A%20Has%20been%20renamed%20to%20Galvanic%20Rounds'],trigger:/Switch ammo on the same Crossbow.*If the lightning beam chains to a lodged bolt, the bolt detonates/,
    note:/The chain must hit a lodged bolt.*does not establish the Detonator-only bonus.*old skill name, Shockburst Rounds/},
   {type:'mace',name:'Mace (one- or two-handed)',ids:['picker-volcanic-fissure','p100-sk-sys3-earthshatter'],
    roles:['Volcanic Fissure · Lay a Molten Fissure','Earthshatter · Set off a spreading Aftershock'],
    pages:['Volcanic_Fissure','Earthshatter'],trigger:/Use Earthshatter on the existing Molten Fissure.*different Slam.*spreading Aftershock/,
    note:/Earthen Pillars are separate; detonating them is not needed/,
    patchSources:[FISSURE_SOURCE,'https://pathofexile2.com/community/post/24252'],fissureRule:true},
   {type:'talisman',name:'Talisman',ids:['picker-pounce','picker-cross-slash'],
    roles:['Pounce · Mark an enemy on landing','Cross Slash · Activate the Mark and release a shockwave'],
    pages:['Pounce','Cross_Slash'],trigger:/Land both Cross Slash gouges on the same Marked enemy to activate its Mark and trigger an extra shockwave\./,
    note:/highest-rarity enemy hit.*triggers that Mark instead.*Ice Fragments are a separate Cross Slash interaction/s},
   {type:'quarterstaff',name:'Quarterstaff',ids:['picker-tempest-flurry','picker-tempest-bell'],
    roles:['Tempest Flurry · Build Combo by Striking enemies','Tempest Bell · Place the Bell and strike it'],
    pages:['Tempest_Flurry','Tempest_Bell'],trigger:/Place Tempest Bell near the enemies, then hit the Bell itself.*shockwaves/,
    note:/Successful Strikes on enemies build Combo before placement.*hit the Bell, not just the enemy beside it/}
  ];
  const bowEngravingCue="Each is available from a level 1 Uncut Skill Gem, once you meet its requirements.";
  const bowEngravingNote="The lightning beam chains, not the arrow projectile itself. Aim at an enemy or wall close enough for a beam to reach the planted rod. Each is available from a level 1 Uncut Skill Gem, once you meet its requirements.";
  const checkBowEngraving=async combo=>{
   const expected=combo.ids[0]==='picker-lightning-rod'&&combo.ids[1]==='picker-lightning-arrow';
   A.equal((await r.innerText()).split(bowEngravingCue).length-1,expected?1:0,'exact Bow recipe engraving cue only');
   if(expected){const note=r.getByText(bowEngravingNote,{exact:true});A.equal(await note.count(),1);A.ok(await note.isVisible());}
  };
  const crossbowTierCases=[
   {ids:['p100-sk-2','p100-sk-18-explosive-grenade'],cue:'Gas Grenade uses a level 5 Uncut Skill Gem; Explosive Grenade uses level 1.',note:'In 1.0, an already Ignited enemy touching the cloud no longer detonates it. Use the Detonator rather than waiting for contact. Gas Grenade uses a level 5 Uncut Skill Gem; Explosive Grenade uses level 1.'},
   {ids:['picker-glacial-bolt','p100-sk-6-fragmentation-rounds'],cue:'Glacial Bolt uses a level 7 Uncut Skill Gem; Fragmentation Rounds uses level 1.',note:'The crystal hit does not require a Frozen enemy. The 1.0 change to the explosion bonus against Frozen Unique enemies is separate. Glacial Bolt uses a level 7 Uncut Skill Gem; Fragmentation Rounds uses level 1.'},
   {ids:['picker-permafrost-bolts','p100-sk-6-fragmentation-rounds'],cue:'Both are available from level 1 Uncut Skill Gems, once you meet their requirements.',note:'This is the Frozen-enemy payoff. Exploding an Ice Crystal is a separate routine. Both are available from level 1 Uncut Skill Gems, once you meet their requirements.'}
  ];
  const checkCrossbowEngraving=async combo=>{
   for(const c of crossbowTierCases){
    const expected=combo&&combo.ids[0]===c.ids[0]&&combo.ids[1]===c.ids[1];
    A.equal((await r.innerText()).split(c.cue).length-1,expected?1:0,'exact Crossbow recipe engraving cue only');
    if(expected){const note=r.getByText(c.note,{exact:true});A.equal(await note.count(),1);A.ok(await note.isVisible());}
   }
  };
  for(const combo of extraCombos){
   await weapon.selectOption('dagger'); await swap.selectOption('');
   for(const id of combo.ids) A.ok(!(await options()).includes(id),'wrong weapon must hide '+id);
   await weapon.selectOption(''); await swap.selectOption(combo.type);
   A.deepEqual(await options(),[],'second set alone is not enough to show a route');
   A.ok(!(await r.innerText()).includes(bowEngravingCue),'no engraving cue without declared first set');
   await checkCrossbowEngraving(null);
   A.equal(await r.locator('[data-synergy-sketch]').count(),0,'no diagram without selected skill or first set');
   await weapon.selectOption('dagger');
   for(const id of combo.ids) A.ok((await options()).includes(id),'declared second set offers '+id);
   await skill.selectOption(combo.ids[0]);
   A.ok((await status.innerText()).includes('Set 2 only: switch to '+combo.name+' before the first step. Both setup and payoff stay on Set 2.'));
   A.equal(await r.getByText('Requires: '+combo.name+' · Switch to your second weapon set.',{exact:true}).count(),1);
   A.equal(await r.getByText('Requires: '+combo.name+' · Stay on your second weapon set.',{exact:true}).count(),1);
   A.equal(await tool.locator('[data-synergy-equipment-advice]').isVisible(),true);
   await checkBowEngraving(combo);
   await checkCrossbowEngraving(combo);
   if(combo.fissureRule)await checkFissureRule(r);
   await checkSpatialSketch(combo);
   const compare=r.locator('#synergy-compare-long-fuse');
   const grenade=combo.ids[0]==='p100-sk-2';
   A.equal(await compare.count(),grenade?1:0);
   if(grenade){
    A.equal(await compare.getAttribute('href'),'#current-support-catalogue-long-fuse');
    A.match(await r.locator('[data-synergy-grenade-compare]').innerText(),/50% increased time, 30% more damage.*70% increased time, 35% more damage.*Grenades detonated early still get the bonus/s);
   }
   await weapon.selectOption(combo.type); await swap.selectOption(''); await skill.selectOption(combo.ids[1]==='p100-sk-6-fragmentation-rounds'?combo.ids[0]:combo.ids[1]);
   A.ok((await status.innerText()).includes('Listed weapon requirement met: '+combo.name+'.'));
   A.doesNotMatch(await r.innerText(),/Switch to your second weapon set/);
   if(grenade){
    A.equal(await r.getByText('Requires: Crossbow',{exact:true}).count(),0);
    A.equal(await r.locator('[data-weapon-result]').count(),0);
    A.ok(await status.isVisible());
    A.equal(await status.innerText(),'Explosive Grenade. Listed weapon requirement met: Crossbow. Both setup and payoff use Set 1.');
    A.equal((await tool.innerText()).match(/Listed weapon requirement met: Crossbow\./g)?.length,1);
    A.equal(await tool.locator('[data-synergy-equipment-advice]').isVisible(),false);
   }
   A.deepEqual(await r.locator('li strong').allTextContents(),combo.roles);
   const expectedStepLinks=combo.urls || combo.pages.map(db=>'https://poe2db.tw/us/'+db);
   if(combo.ids[1]==='picker-lightning-arrow')expectedStepLinks.push(base+'#p100-sk-lightning-arrow');
   A.deepEqual(await r.locator('li a').evaluateAll(list=>list.map(a=>a.href)),expectedStepLinks);
   A.match(await r.innerText(),combo.trigger); A.match(await r.innerText(),combo.note);
   await checkBowEngraving(combo);
   await checkCrossbowEngraving(combo);
   A.equal(await compare.count(),grenade?1:0);
   if(grenade){
    A.equal(await compare.getAttribute('href'),'#current-support-catalogue-long-fuse');
    A.equal(await compare.innerText(),'Compare Long Fuse →');
    const bounds=await compare.boundingBox();A.ok(bounds&&bounds.width>=44&&bounds.height>=44);
    A.match(await r.locator('[data-synergy-grenade-compare]').innerText(),/50% increased time, 30% more damage.*70% increased time, 35% more damage.*Grenades detonated early still get the bonus/s);
   }
   if(combo.urls){
    A.equal(await r.getByRole('link',{name:'GGG: Shockburst Rounds renamed to Galvanic Rounds ↗',exact:true}).getAttribute('href'),combo.urls[1]);
    A.equal(await r.getByRole('link',{name:/Stormblast Bolts 1\.0 changes \(PoE2DB mirror\)/}).getAttribute('href'),combo.urls[0]);
    A.equal(await r.locator('a[href="https://poe2db.tw/us/Shockburst_Rounds"]').count(),0);
    A.doesNotMatch(await r.innerText(),/Galvanic Rounds skill card/);
    A.equal(await r.locator('.release-notes').innerText(),'GGG 1.0 patch notes and PoE2DB mirror');
   }
   const sources=await r.locator('.release-notes a').evaluateAll(list=>list.map(a=>a.href));
   A.deepEqual(sources,combo.patchSources || (combo.onePatchSource?[combo.onePatchSource]:[]));
   if(combo.fissureRule)await checkFissureRule(r);
   await checkSpatialSketch(combo);
   if(combo.ids[0]==='picker-rolling-slam')A.doesNotMatch(await r.innerText(),/Molten Fissure|0\.5 s minimum|40% less damage|70% less damage/);
  }
  await weapon.selectOption('bow');await swap.selectOption('');await skill.selectOption('picker-tornado-shot');
  const h9=r.locator('[data-hotfix-9]');
  A.equal(await h9.count(),1);
  A.match(await h9.innerText(),/Returning projectiles copied by Tornado Shot’s tornadoes dealt no damage in this hotfix/);
  A.equal(await h9.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/7232');
  await weapon.selectOption('crossbow');await skill.selectOption('picker-glacial-bolt');
  A.equal(await h9.count(),0,'the Crystal example is not Freeze consumption');
  A.equal(await currentPatch.count(),0,'Glacial Bolt is not the selected Mana-cost change');
  await skill.selectOption('picker-permafrost-bolts');
  await checkCrossbowEngraving({ids:['picker-permafrost-bolts','p100-sk-6-fragmentation-rounds']});
  A.equal(await h9.count(),1);
  A.match(await h9.innerText(),/Fixed extra explosions when Fragmentation Rounds consumes Freeze/);
  A.equal(await currentPatch.count(),0,'Permafrost Bolts is not Fragmentation Rounds');
  await skill.selectOption('p100-sk-6-fragmentation-rounds');
  await checkCurrentPatch('p100-sk-6-fragmentation-rounds',/Mana cost reduced by approximately 10%/);
  A.equal(await r.locator('section').count(),2,'two Fragmentation examples still share one current note');
  A.equal(await h9.count(),1,'existing Freeze-consumption Hotfix9 note remains');
  await skill.selectOption('p100-sk-3');
  await checkCurrentPatch('p100-sk-3',/Mana cost reduced by approximately 62%/);
  A.match(await r.innerText(),/If the lightning beam chains to a lodged bolt, the bolt detonates/);
  await skill.selectOption('p100-sk-18');
  A.equal(await currentPatch.count(),0,'Stormblast Bolts is not Galvanic Rounds');
  await weapon.selectOption('');
  await swap.selectOption('bow');
  A.equal(await caster.isVisible(),false,'a declared second set keeps this independent example hidden even before Set 1');
  A.deepEqual(await options(),[],'second set alone does not imply a match');
  await swap.selectOption('');
  A.equal(await caster.isVisible(),true);
  A.deepEqual(await options(),[]);
  await weapon.selectOption('other');
  await swap.selectOption('bow');
  A.equal(await caster.isVisible(),false,'known second set retains ordinary Picker results');
  A.deepEqual((await options()).sort(),['picker-ice-shot','picker-lightning-arrow','picker-lightning-rod','picker-tornado-shot']);
  await swap.selectOption('');
  A.equal(await caster.isVisible(),true);
  A.deepEqual(await options(),[]);
  await weapon.selectOption('whispering-ice');
  A.equal(await caster.isVisible(),false,'named Unique gear results remain separate');
  A.deepEqual((await options()).sort(),['picker-heart-of-ice','picker-icestorm']);
  p.off('request',recordComboRequest);
  A.deepEqual(comboRequests,[],'changing picker selections must not fetch');
  A.equal(new URL(p.url()).hash,expectedHash); A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)); A.deepEqual(err,[]);
  await tool.getByRole('link',{name:'Browse classes',exact:true}).click();
  await p.locator('#page-classes.active').waitFor();
  await p.goto(base+'#p100-sup-12-feeding-frenzy-ii');const drawer=p.locator('details[data-gem-id="p100-sup-12-feeding-frenzy-ii"]');await drawer.locator('summary').click();await drawer.locator('table tbody tr').first().waitFor();A.equal(await drawer.locator('table tbody tr').count(),2);
  console.log('PASS '+engine+' '+width+'px picker keyboard, weapon mismatch/swap/unknown, sources, unchanged exact gem drawer');
  await ctx.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
