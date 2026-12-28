'use strict';
const assert=require('node:assert/strict');
const fixtures={
 'unique:beira-s-anguish:regular':[
  "Beira's Anguish",'Dousing Charm','beira_s_anguish','Beiras_Anguish','beiras-anguish',32,3,30,'Used when you become Ignited','Grants Immunity to Ignite',
  ['(20–25)% chance to gain a Charge when you kill an enemy','Creates Ignited Ground for 4 seconds when used, Igniting enemies as though dealing Fire damage equal to 500% of your maximum Life'],
  'Moving leaves Ignited Ground for 8 seconds. Its Ignite uses Fire damage equal to 20% of your maximum Life.',
 ],
 'unique:for-utopia:regular':[
  'For Utopia','Stone Charm','for_utopia','For_Utopia','for-utopia',8,3,20,'Used when you become Stunned','Cannot be Stunned',
  ['Defend with 200% of Armour during effect'],'30% chance to defend with 200% of your Armour.',
 ],
 'unique:nascent-hope:regular':[
  'Nascent Hope','Thawing Charm','nascent_hope','Nascent_Hope','nascent-hope',12,3,40,'Used when you become Frozen','Grants Immunity to Freeze',
  ['(20–25)% chance to gain a Charge when you kill an enemy','Energy Shield Recharge starts on use'],'Killing an enemy has a 10% chance to start Energy Shield Recharge.',
 ],
 'unique:valako-s-roar:regular':[
  "Valako's Roar",'Topaz Charm','valako_s_roar','Valakos_Roar','valakos-roar',5,4,20,'Used when you take Lightning damage from a Hit','+25% to Lightning Resistance',
  ['(30–40)% increased Charges gained','Grants a Frenzy Charge on use'],'Gain a Frenzy Charge every 10 seconds.',
 ],
 'unique:sanguis-heroum:regular':[
  'Sanguis Heroum','Staunching Charm','sanguis_heroum','Sanguis_Heroum','sanguis-heroum',18,3,30,'Used when you start Bleeding','Grants Immunity to Bleeding',
  ['Gain (0.15–0.2) Charges per second','Creates Consecrated Ground for 4 seconds on use'],'You have Consecrated Ground around you while stationary.',
 ],
 'unique:breath-of-the-mountains:regular':[
  'Breath of the Mountains','Sapphire Charm','breath_of_the_mountains','Breath_of_the_Mountains','breath-of-the-mountains',5,4,[17,18],'Used when you take Cold damage from a Hit','+25% to Cold Resistance',
  ['(10–15)% reduced Charges per use','Grants a Power Charge on use'],'Gain a Power Charge every 10 seconds.',{cost:20},
 ],
 'unique:forsaken-bangle:regular':[
  'Forsaken Bangle','Amethyst Charm','forsaken_bangle','Forsaken_Bangle','forsaken-bangle',40,[4.6,5],30,'Used when you take Chaos damage from a Hit','+18% to Chaos Resistance',
  ['(15–25)% increased Duration','50% of Chaos damage you prevent when Hit is Recouped as Life and Mana during effect'],'Recoup 10% of the Chaos damage you prevent from Hits as Life and Mana.',{seconds:4},
 ],
 'unique:the-black-cat:regular':[
  'The Black Cat','Grounding Charm','the_black_cat','The_Black_Cat','the-black-cat',32,[3.3,3.6],30,'Used when you become Shocked','Grants Immunity to Shock',
  ['(10–20)% increased Duration','Lightning Damage of Enemies Hitting you is Unlucky during effect'],'Lightning damage from enemies hitting you is Unlucky.',{seconds:3},
 ],
 'unique:the-fall-of-the-axe:regular':[
  'The Fall of the Axe','Silver Charm','the_fall_of_the_axe','The_Fall_of_the_Axe','the-fall-of-the-axe',10,3,20,'Used when you are affected by a Slow','Your speed is unaffected by Slows during the Charm effect.',
  ['Grants Onslaught during effect'],'20% chance to gain Onslaught on Kill.',
 ],
 'unique:arakaali-s-gift:regular':[
  "Arakaali's Gift",'Antidote Charm','arakaali_s_gift','Arakaalis_Gift','arakaalis-gift',24,3,20,'Used when you become Poisoned','Grants Immunity to Poison',
  ['Recover Life equal to (40–60)% of your Mana Flask’s recovery amount on use','Recover Mana equal to (15–20)% of your Life Flask’s recovery amount on use'],'Take 35% less damage over time while Poisoned.',
 ],
 'unique:ngamahu-s-chosen:regular':[
  "Ngamahu's Chosen",'Ruby Charm','ngamahu_s_chosen','Ngamahus_Chosen','ngamahus-chosen',5,4,20,'Used when you take Fire damage from a Hit','+25% to Fire Resistance',
  ['(30–40)% increased maximum Charges','Grants up to your maximum Rage on use'],'When you would gain Rage on Hit, you have a 20% chance to gain up to your maximum Rage instead.',{capacity:40},
 ],
 'unique:rite-of-passage:regular':[
  'Rite of Passage','Golden Charm','rite_of_passage','Rite_of_Passage','rite-of-passage',50,1,80,'Used when you kill a Rare or Unique enemy','15% increased Rarity of Items found',
  ['Grants Spirit possession for 10–20 seconds on use; which Spirit you get depends on the copy.'],'A random Azmeri Spirit possesses you and changes every 20 seconds.',
 ],
};
async function assertNamedCharmProfile(pane,id){
 const [name,base,slug,db,alt,level,seconds,cost,trigger,builtIn,effects,other,baseline]=fixtures[id];
 const named=pane.locator('[data-current-projected-tooltip="1.0.0b"][data-current-named-charm-profile]');
 await named.waitFor({timeout:18000});
 assert.equal(await named.locator('p').first().innerText(),'1.0.0b · '+base+' · Vaal item data ↗',id);
 for(const [label,href] of [
  ['Vaal item data ↗','https://vaal.tools/uniques/'+slug+'/'],
  ['Compare on PoE2DB ↗','https://poe2db.tw/us/'+db],
  ['Second named item source ↗','https://mobalytics.gg/poe-2/database/flasks/'+alt],
  ['Normal base source ↗','https://poe2db.tw/us/'+base.replaceAll(' ','_')],
 ]){
  const link=named.getByRole('link',{name:label,exact:true});
  assert.equal(await link.getAttribute('href'),href,id);
  assert.equal(await named.locator('a[href="'+href+'"]').count(),1,id+' duplicate '+label);
  const all=pane.locator('a[href="'+href+'"]');
  if(label==='Compare on PoE2DB ↗'){
   // Keep the independent older artwork link when it has the same named item destination.
   assert.equal(await pane.locator('.item-catalogue-art a[href="'+href+'"]').count(),1,id+' older artwork source');
   assert.equal(await all.count(),2,id);
  }else assert.equal(await all.count(),1,id);
 }
 const text=value=>Array.isArray(value)?value.join('–'):String(value);
 const cap=baseline?.capacity?'52–56':id==='unique:rite-of-passage:regular'?'80':'40';
 const use=['Trigger',trigger,'Charm effect duration',text(seconds)+(seconds===1?' second':' seconds'),
  baseline?.capacity?'Charges after this Charm’s own modifier':'Charges per use',
  text(cost)+' of '+cap+(baseline?.capacity?' before other charge modifiers':''),'Built-in effect while active',builtIn];
 if(baseline?.capacity)use.push('Unmodified charge capacity','40');
 if(baseline?.seconds)use.push('Unmodified Charm duration',baseline.seconds+' seconds');
 if(baseline?.cost)use.push('Unmodified charges per use',baseline.cost+' of 40');
 assert.deepEqual(await named.locator('[data-named-charm-use] > *').allTextContents(),use,id);
 const unlucky=named.locator('[data-black-cat-unlucky]');
 assert.equal(await unlucky.count(),id==='unique:the-black-cat:regular'?1:0,id);
 if(id==='unique:the-black-cat:regular'){
  assert.match(await unlucky.innerText(),/enemy Lightning Damage on hits against you rolls twice and uses the lower result/);
  assert.equal(await unlucky.getByRole('link',{name:'Unlucky definition ↗'}).getAttribute('href'),'https://poe2db.tw/us/Unlucky');
 }
 const adjusted=named.getByRole('link',{name:'Adjusted item tooltip ↗',exact:true});
 if(baseline)assert.equal(await adjusted.getAttribute('href'),'https://poe2k.com/db/uniques/'+alt,id);
 else assert.equal(await adjusted.count(),0,id);
 if(id==='unique:sanguis-heroum:regular'){
  assert.doesNotMatch(await named.innerText(),/\b14\s*m|14-metre/i,id+' incorrect radius');
  const radius=named.locator('[data-sanguis-ground-radius]');
  assert.equal(await radius.count(),1,id);
  assert.equal(await radius.innerText(),'The Consecrated Ground has a 1.4 m radius (1.0.0c item data, linked above).');
  assert.equal(await radius.getByRole('link').count(),0,id+' radius reuses the named profile source');
  assert.equal(await named.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/sanguis_heroum/');
  assert.equal(await pane.locator('a[href="https://vaal.tools/uniques/sanguis_heroum/"]').count(),1,id+' one exact named source for profile and radius');
  const payoff=named.locator('[data-sanguis-ground-payoff]');
  assert.equal(await payoff.count(),1,id);
  assert.match(await payoff.innerText(),/allies standing on the Consecrated Ground regenerate 5% of your own maximum Life per second and have 50% reduced effect of Curses/);
  assert.equal(await payoff.locator('a').getAttribute('href'),'https://vaal.tools/mechanics/consecrated_ground/');
 }else assert.equal(await named.locator('[data-sanguis-ground-payoff],[data-sanguis-ground-radius]').count(),0,id);
 if(id==='unique:the-fall-of-the-axe:regular')assert.doesNotMatch(await named.innerText(),/Immun\w* to Slows?|Prevent\w* Slows?/i,id);

 assert.deepEqual(await named.locator('[data-item-weapon-native] li').allTextContents(),effects,id);
 assert.equal(await named.locator('[data-item-weapon-implicit],[data-item-weapon-granted],[data-item-weapon-equip]').count(),0,id);
 assert.equal(await named.locator('[data-named-charm-equip-hold]').innerText(),
  'Tooltips show level '+level+', also the base item’s drop level. The level needed to equip this Charm is unconfirmed.',id);
 assert.doesNotMatch(await named.innerText(),/Pragmatism|Wildwood|older copies|no equip requirement|Required level/i,id);
 const special=pane.locator('[data-reviewed-properties]');
 assert.deepEqual(await special.locator('dl > *').allTextContents(),['Wildwood Empowerment with Pragmatism',other],id);
 const choice=pane.locator('[data-named-charm-wildwood-choice]');
 await choice.waitFor();
 assert.equal(await choice.count(),1,id);
 const expectedChoice='Wearing the reworked 1.0 Pragmatism? This Charm cannot activate. You get the Wildwood bonus below instead of its normal effects.'+
  (id==='unique:arakaali-s-gift:regular'?' No poison immunity or Life/Mana recovery from this Charm. Its bonus applies only while Poisoned.':'');
 assert.equal(await choice.evaluate(e=>e.firstChild.textContent.trim()),expectedChoice,id);
 assert.equal(await choice.evaluate(e=>e.nextElementSibling?.matches('[data-current-projected-tooltip="1.0.0b"][data-current-named-charm-profile]')),true,id);
 assert.equal(await choice.evaluate(e=>Boolean(e.compareDocumentPosition(e.parentElement.querySelector('[data-reviewed-properties]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true,id);
 assert.deepEqual(await choice.locator('a').evaluateAll(as=>as.map(a=>[a.textContent,a.getAttribute('href')])),[
  ['GGG Charm rework ↗','https://pathofexile2.com/community/post/683#unique-items:~:text=No%20longer%20has%20Charms%20use%20no%20Charges.%20It%20now%20has%20Charms%20cannot%20be%20used%2C'],
  ['Wildwood bonuses ↗','https://vaal.tools/mechanics/wildwood_empowerment/']
 ],id);
 assert.equal(await pane.locator('[data-item-older-sources] [data-named-charm-wildwood-choice],[data-item-before-comparison] [data-named-charm-wildwood-choice]').count(),0,id);
 assert.equal(await pane.locator('[data-unique-use],[data-unique-roll-source]').count(),0,id);
 const older=pane.locator('[data-item-older-sources]');
 assert.equal(await older.locator('summary').innerText(),'Older sources (0.5.5)',id);
 assert.equal(await older.getAttribute('open'),null,id);
 assert.deepEqual(await older.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
  'https://exiledb.com/uniques/'+alt,'https://pathofmuffins.com/uniques/'+alt,
 ],id);
 if(id==='unique:rite-of-passage:regular'){
  const roster=named.locator('[data-named-charm-copies]'),cat=pane.locator('[data-current-accessory-base]');
  assert.equal(await roster.evaluate(x=>x.firstChild.textContent.trim()),'Named Spirit variants (one per copy): Owl, Serpent, Primate, Bear, Boar, Ox, Wolf, Stag, and Cat.');
  assert.equal(await roster.getByRole('link').getAttribute('href'),'https://poe2k.com/db/uniques/rite-of-passage');
  assert.deepEqual(await cat.locator('dt').allTextContents(),['Verified 1.0 Cat variant example']);
  assert.equal(await cat.getByRole('link',{name:'Exact Cat variant ↗'}).getAttribute('href'),'https://pathofmuffins.com/uniques/rite-of-passage');
  assert.match(await cat.innerText(),/Cat variant gives Spirit of the Cat possession for 10–20 seconds. Other copies can differ/);
  assert.doesNotMatch(await named.innerText(),/random|every 20 seconds/i);
 }else assert.equal(await named.locator('[data-named-charm-copies]').count(),0,id);
 if(id==='unique:arakaali-s-gift:regular'){
  const old=pane.locator('[data-item-before-comparison]');
  assert.equal(await old.getAttribute('open'),null);
  assert.equal(await old.locator('dt').textContent(),'Life recovered relative to mana flask');
  assert.equal(await old.locator('dd').evaluate(x=>x.firstChild.textContent),'15–20%');
  assert.equal(await old.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Arakaali%27s%20Gift');
  assert.equal(await pane.locator('[data-item-official-changes]').getByText(/A Divine Orb can update the roll on older copies/).count(),1);
 }
 const patch=pane.locator('[data-accessory-earlier-patch]');
 if(id==='unique:beira-s-anguish:regular'){
  assert.equal(await patch.getAttribute('open'),null,id);
  assert.equal(await patch.locator('summary').innerText(),'Earlier patch changes',id);
  assert.equal(await patch.locator('a').getAttribute('href'),
   'https://www.pathofexile.com/forum/view-thread/3826682#:~:text=The%20Beira%27s%20Anguish%20Unique%20Charm',id);
  assert.match(await patch.locator('p').textContent(),/directly Igniting enemies in your Presence to creating Ignited Ground/i,id);
  assert.doesNotMatch(await named.innerText(),/8 seconds|20% of your maximum Life|directly Igniting/i,id);
 }else assert.equal(await patch.count(),0,id);
}
module.exports={fixtures,assertNamedCharmProfile};
