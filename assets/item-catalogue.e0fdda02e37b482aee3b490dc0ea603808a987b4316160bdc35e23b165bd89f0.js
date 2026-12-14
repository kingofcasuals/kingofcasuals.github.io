// Standalone prototype. No fixture is added to the patch ledger.
export function mountItemCatalogue(root, {search, patchOnly, loadIndex, loadDetails, navigate, onPatchQuery = () => {}, bindScope = true, onRailOpen = () => {}, attachArt = () => {}, rememberDisplay = () => {}, rememberItemLink = () => {}}) {
 const scope = root.querySelector('[data-item-scope]');
 const home = root.querySelector('[data-item-results]');
 const list = home.querySelector('[data-item-list]');
 const kindLabels={currency:'Currency',crafting:'Crafting item',socketable:'Socketable',fragment:'Fragment',flask:'Flask',charm:'Charm',coin:'Coin',unclassified:'Type unconfirmed'};
 const status = home.querySelector('[data-item-status]');
 const preserveRetryFocus=(event,button,anchor)=>{
  if(event.detail===0&&document.activeElement===button)anchor.focus({preventScroll:true});
 };
 const PAGE_SIZE=25;
 const pager=document.createElement('nav');
 pager.className='item-catalogue-pager'; pager.tabIndex=-1; pager.hidden=true;
 const evidenceLabel=document.createElement('label');
 evidenceLabel.textContent='Version ';
 const evidenceFilter=document.createElement('select');
 for(const [value,text] of [['current','1.0'],['historic','Older versions'],['all','All versions']]){
  const option=document.createElement('option'); option.value=value; option.textContent=text; evidenceFilter.append(option);
 }
 evidenceLabel.append(evidenceFilter);
 const otherVersion=document.createElement('div');
 otherVersion.hidden=true;
 const otherVersionNote=document.createElement('p');
 otherVersionNote.setAttribute('role','status');
 const otherVersionButton=document.createElement('button');
 otherVersionButton.type='button';otherVersionButton.className='btn';
 otherVersion.append(otherVersionNote,otherVersionButton);
 let refreshItemCount=()=>{};
 const disclosure=createDisclosure();
 status.before(evidenceLabel); status.after(otherVersion,disclosure.toggle,disclosure.results);
 disclosure.results.append(pager,list);
 function createDisclosure(){
  const toggle=document.createElement('button');toggle.type='button';toggle.className='btn';
  const results=document.createElement('div');results.id='item-catalogue-list';results.hidden=true;
  toggle.setAttribute('aria-controls',results.id);
  const set=open=>{results.hidden=!open;toggle.textContent=open?'Hide items':'Show items';toggle.setAttribute('aria-expanded',String(open));};
  toggle.onclick=()=>{const open=results.hidden;set(open);refreshItemCount();rememberDisplay({open,version:evidenceFilter.value});};
  set(false);return {toggle,results,set};
 }
 const openState=()=>({open:!disclosure.results.hidden,version:evidenceFilter.value});

 let mode=false,ticket=0,index,indexPromise,selection;
 const trim = x => String(x || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[‘’]/g,"'").replace(/\bscep(?:tre|ter)s?\b/g,'sceptre').trim();
 const create = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
 const focusRow = id => [...list.querySelectorAll('button[data-item-id]')].find(x => x.dataset.itemId === id)?.focus();
 function format(value){
  if(Array.isArray(value))return value.length?value.map(format).join('; '):'None';
  if(value&&typeof value==='object'){
   const range=r=>r&&typeof r==='object'&&'min' in r&&'max' in r?String(r.min)+'–'+String(r.max):null;
   if(value.minimum_roll||value.maximum_roll)return [value.text||value.label,
    range(value.minimum_roll)&&'low endpoint '+range(value.minimum_roll),range(value.maximum_roll)&&'high endpoint '+range(value.maximum_roll)].filter(Boolean).join(' · ');
   return range(value)||value.text||value.label||'Format not supported';
  }
  return String(value);
 }
 function appendElementalDamage(dl, effect) {
  if(!effect||!['fire','cold','lightning','chaos'].includes(effect.element)||!Array.isArray(effect.bounds)||
   effect.bounds.length!==2||!effect.bounds.every(Number.isInteger)||effect.bounds[0]<0||effect.bounds[1]<=effect.bounds[0])return;
  dl.append(create('dt','Base '+effect.element+' damage'),create('dd',effect.bounds.join('–')));
 }
 function renderBaseObservation(record, sample, elemental) {
  const exactRenamedSword=record.kind==='unclassified'&&record.name==='Chieftain Sword'&&record.slot==='Two Hand Sword'
   &&record.variant==='regular'&&record.filter_notices?.some(n=>n.type==='renamed'&&n.former==='Ancient Greatblade');
  if(sample?.build!=='1.0.0.2'||(record.kind!=='base'&&!exactRenamedSword)||sample.name!==record.name||sample.variant!==record.variant)return null;
  const labels={
   physical_damage_range:['Base physical damage',''], critical_hit_chance_percent:['Base critical hit chance','%'],
   attacks_per_second:['Attacks per second',''], reload_time_seconds:['Reload time',' s'],
   armour:['Armour',''], evasion:['Evasion',''], energy_shield:['Energy Shield',''], runic_ward:['Runic Ward',''],
   block_chance_percent:['Base block chance','%'], spirit:['Base Spirit',''],
   str:['Strength requirement',''], dex:['Dexterity requirement',''], int:['Intelligence requirement','']
  };
  const stats=document.createElement('dl'), keys=new Set();
  for(const [key,[label,unit]] of Object.entries(labels)){
   const value=sample.fields?.[key];
   const range=key==='physical_damage_range'&&Array.isArray(value)&&value.length===2
     &&value.every(Number.isFinite)&&value[0]>0&&value[1]>=value[0];
   if(!range&&(!Number.isFinite(value)||value<(key==='critical_hit_chance_percent'?0:1e-9)))continue;
   stats.append(create('dt',label),create('dd',(range?value.join('–'):value)+unit));keys.add(key);
  }
  appendElementalDamage(stats,elemental);
  if(!stats.children.length)return null;
  const section=document.createElement('section');section.dataset.itemBaseObservation='';
  section.append(create('h4','Base stats from the 1.0.0.2 game files'),
   create('p','Only base stats and attribute requirements, before modifiers or quality.'),stats);
  return {section,keys};
 }
 function renderChargeObservation(record, sample, row) {
  if(!row.current_charge_observed||row.historical_identity||!['flask','charm'].includes(record.kind)
   ||sample?.build!=='1.0.0.2'||sample.item_id!==row.id||sample.name!==record.name||sample.variant!==record.variant
   ||!Number.isSafeInteger(sample.charges_max)||!Number.isSafeInteger(sample.charges_per_use)
   ||sample.charges_per_use<1||sample.charges_max<sample.charges_per_use)return null;
  const stats=document.createElement('dl');
  stats.append(create('dt','Maximum charges'),create('dd',String(sample.charges_max)),
   create('dt','Charges used per use'),create('dd',String(sample.charges_per_use)));
  const box=document.createElement('section');box.dataset.itemChargeObservation='';
  box.append(create('h4','Base charges from the 1.0.0.2 game files'),
   create('p','Maximum charges and charges per use only. Recovery, duration, requirements and availability are not verified here.'),stats);
  return box;
 }
 function renderRangeObservations(record, ranges, row, charges) {
  if(ranges?.name!==record.name||ranges.variant!==record.variant)return [];
  const sections=[];
  if(ranges.current_build==='1.0.0.2'&&Array.isArray(ranges.current_implicit)&&ranges.current_implicit.length){
   const box=document.createElement('section'), list=document.createElement('ul');
   box.dataset.itemCurrentImplicits='';
   for(const line of ranges.current_implicit)list.append(create('li',line));
   box.append(create('h4','Built-in modifiers from the 1.0.0.2 game files'),
    create('p','Built-in modifiers, not the random rolls an item can gain.'),list);
   sections.push(box);
  }
  if(ranges.historical_build!=='0.5.5.10')return sections;
  const oldBase=ranges.historical_base, oldSocket=ranges.historical_socket;
  const variant=ranges.historical_accessory_variant;
  const variantImplicit=record.kind==='base'&&variant?.item_id===row.id&&variant.name===record.name
   &&variant.qualifier===row.archive_variant_qualifier&&variant.qualifier===record.archive_variant_qualifier
   &&Array.isArray(variant.lines)&&variant.lines.length&&variant;
  const oldImplicit=variantImplicit||record.kind==='base'&&record.variant==='regular'&&ranges.historical_implicit?.name===record.name
    &&Array.isArray(ranges.historical_implicit.lines)&&ranges.historical_implicit.lines.length&&ranges.historical_implicit;
  if(!oldBase&&!oldSocket&&!oldImplicit)return sections;
  const box=document.createElement('details');box.dataset.itemHistoricalRanges='';
  box.append(create('summary',oldSocket?'Older socket effects (0.5.5.10)':oldImplicit?
    'Older built-in modifiers (0.5.5.10)':'Older base stats (0.5.5.10)'));
  const oldName=(oldBase||oldSocket||oldImplicit).name;
  if(oldName!==record.name)box.append(create('p','Historical name: '+oldName));
  box.append(create('p',ranges.historical_only_consumable
   ? (charges?'These older base stats are from 0.5.5.10. See the 1.0 charges above separately.':'These older base stats are from 0.5.5.10. The 1.0 charges, effect duration and availability aren’t verified here.')
   : 'These numbers are from older game files. They don’t tell you the 1.0 stats or if you can get the item.'));
  if(oldBase){
   const label={base_physical_damage:'Base physical damage',base_critical_hit_chance_percent:'Base critical hit chance',
    attacks_per_second:'Attacks per second',armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',runic_ward:'Ward',
    block_chance_percent:'Base block chance',str:'Strength requirement',dex:'Dexterity requirement',int:'Intelligence requirement',
    charges_max:'Maximum charges',charges_per_use:'Charges used per use',life_per_use:'Life recovered per use',mana_per_use:'Mana recovered per use'};
   const dl=document.createElement('dl');
   for(const [key,value] of Object.entries(oldBase.fields)){
    if(label[key])dl.append(create('dt',label[key]),create('dd',(Array.isArray(value)?value.join('–'):value)+(key.endsWith('_percent')?'%':'')));
   }
   appendElementalDamage(dl,oldBase.elemental);
   box.append(dl);
  }
  if(oldImplicit){
   const list=document.createElement('ul');
   for(const line of oldImplicit.lines)list.append(create('li',line));
   box.append(list);
  }
  if(oldSocket){
   const list=document.createElement('ul');
   for(const group of oldSocket.categories){
    const li=create('li',group.target+': ');
    const effects=document.createElement('ul');
    for(const line of group.normal)effects.append(create('li',line));
    for(const line of group.bonded)effects.append(create('li','Bonded: '+line));
    li.append(effects);list.append(li);
   }
   box.append(list);
  }
  const a=create('a','Source for the older stats ↗');
  a.href='https://github.com/repoe-fork/poe2/commit/1905f2adc28e07848cb925605c24e2c8bbf82197';
  a.target='_blank';a.rel='noopener noreferrer';box.append(a);
  sections.push(box);return sections;
 }
 function renderBeforeComparisons(record, sample) {
  if(record.kind!=='unique'||record.variant!=='regular'||sample?.kind!=='ggg_patch_comparison'||
     sample.name!==record.name||sample.variant!==record.variant||!Array.isArray(sample.rows)||
     typeof sample.source!=='string'||!/^https:\/\/pathofexile2\.com\/community\/post\/683#:~:text=[^#]+$/.test(sample.source))return null;
  const details=document.createElement('details'), list=document.createElement('dl');
  details.dataset.itemBeforeComparison='';
  for(const row of sample.rows) {
   const values=Array.isArray(row?.value)?row.value:[row?.value];
   if(values.length<1||values.length>2||!values.every(Number.isFinite)||values[0]>values.at(-1)||
      typeof row.label!=='string'||typeof row.unit!=='string'||typeof row.scope!=='string')return null;
   const value=values.map(v=>String(v).replace(/^-/,'−')).join('–');
   const unit=row.unit.startsWith('percent')?row.unit.replace(/^percent/,'%'):' '+row.unit;
   const dd=create('dd',value+unit);
   dd.append(create('p',row.scope));
   list.append(create('dt',row.label),dd);
  }
  if(!list.children.length)return null;
  const source=create('a','GGG patch comparison ↗');
  source.href=sample.source;source.target='_blank';source.rel='noopener noreferrer';
  details.append(create('summary','Older stats named in the 1.0 patch notes'),
   create('p','The patch notes list these as older values. They aren’t from the 0.5.5.10 game files and don’t prove what your item has now.'),list,source);
  return details;
 }
 function reviewedProperties(lines) {
  const section=document.createElement('section'), list=document.createElement('dl');
  section.dataset.reviewedProperties='';
  const steam=lines.some(line=>line[2]==='steam-27351993');
  section.append(create('h4',steam?'From the 1.0 game files':'From the 1.0 patch notes'));
  for(const [label,value,source] of lines){
   const dd=create('dd',value);
   if(source.startsWith('https://pathofexile2.com/community/post/683')){
    const a=create('a','GGG 1.0 ↗');a.href=source;a.target='_blank';a.rel='noopener noreferrer';dd.append(' ',a);
   }
   list.append(create('dt',label),dd);
  }
  section.append(list);
  return section;
 }
 const isChieftainSword=(item,id=item.id)=>id==='unclassified:chieftain-sword:regular'&&
  item.name==='Chieftain Sword'&&item.kind==='unclassified'&&item.slot==='Two Hand Sword'&&item.variant==='regular';
 function itemCardReferenceLink(record,row,sources,reviewed) {
  const card=record.item_card_reference;
  if(!card||record.variant!=='regular'||record.filter_notices?.some(n=>n.type==='removed'))return null;
  if(record.kind==='unique'){
   if(!row||row.id==='unique:requiem:regular'||row.historical_identity||row.kind!=='unique'||row.name!==record.name||row.slot!==record.slot||row.variant!=='regular'||
      row.change_evidence!==record.change_evidence||row.id!=='unique:'+record.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+':regular')return null;
   const proof=sources?.[record.change_source];
   const current=record.change_evidence==='documented_change'&&proof?.kind==='official'&&proof.version==='1.0.0'&&proof.item_keys?.includes(row.id);
   const jewel=row.reviewed_properties&&row.slot==='Jewel'&&['unique:megalomaniac:regular','unique:prism-of-belief:regular'].includes(row.id)&&reviewed?.some(line=>line[2]==='steam-27351993');
   if(!current&&!jewel)return null;
  }else if(record.identity_evidence||record.historical_accessory_only||record.historical_socketable_only||
           record.renamed_to||record.withdrawn_filter_notice)return null;
  const exactCard='https://poe2db.tw/us/'+record.name.replace(/['’]/g,'').replaceAll(' ','_');
  const sevenLeague=row?.id==='unique:seven-league-step:regular'&&card==='https://poe2db.tw/us/Seven-League_Step';
  if(card!==exactCard||(!sevenLeague&&!/^https:\/\/poe2db\.tw\/us\/[A-Za-z0-9_]+$/.test(card)))return null;
  const link=create('a','View '+record.name+' on PoE2DB ↗');
  link.href=card;link.target='_blank';link.rel='noopener noreferrer';link.dataset.itemCardReference='';
  return link;
 }
 // The league index gives ranges, including base modifiers. These are not GGG patch values.
 const leagueRolls=Object.freeze({
  "unique:abyssus:regular":["Abyssus","Helmet","Goliath Greathelm","Armour: 200–300% increased","Critical Hit Chance: 30–40% increased","All Attributes +10–20"],
  "unique:aegis-aurora:regular":["Aegis Aurora","Shield","Deified Crest Shield","Armour and Energy Shield: 200–300% increased","All Elemental Resistances +15–25%"],
  "unique:agnar:regular":["Agnar","Two Hand Sword","Vampiric Longsword","Physical damage leeched as Life: 8–12%","Added Cold damage per player level on weapon hits: (2–4) to (5–7)","Critical Hit Chance +5–8%","Critical Damage Bonus +10–20%","Immobilisation Buildup: 50–100% increased"],
  "unique:ako-s-answer:regular":["Ako's Answer","Quarterstaff","Barrier Quarterstaff","Block Chance +12–18%","Physical damage: 130–180% increased","All Melee Skill levels +1–3"],
  "unique:ashcaller:regular":["Ashcaller","Wand","Searing Wand","Spell Fire damage: 49–59% more","After gaining a Fire Infusion, the next 2–3 Fire Spells you cast are Ancestrally Boosted","Ancestral Boost effect on your skills per summoned Spirit of Ngamahu: 15–25% increased"],
  "unique:belmund-s-bandolier:regular":["Belmund's Bandolier","Unverified slot","Loaded Belt","Charm Slots: 1–3","Bolts loaded by Ammunition Skills: 100–150% increased","Strength and Dexterity +15–25","Armour and Evasion Rating +200–300","Crossbow Reload Speed: 50–75% increased"],
  "unique:belmund-s-bane:regular":["Belmund's Bane","Dagger","Winged Dagger","Physical damage: 200–300% increased","Critical Hit Chance +5–7.5%"],
  "unique:benevolence:regular":["Benevolence","One Hand Sword","Commander Sword","Rally: 10–12% of weapon damage","Critical Hit Chance +10–15%","Added Chaos damage: (73–157) to (271–367)","Ignite magnitude with this weapon: 200–300% increased"],
  "unique:bonemeld:regular":["Bonemeld","Unverified slot","Gold Amulet","Item rarity: 12–20% increased","All Minion Skill levels +1–2","All Attributes +10–15","Minions revive 30–50% slower"],
  "unique:cradle-of-blood:regular":["Cradle of Blood","Unverified slot","Anemic Flask","Charges gained per 1% of maximum Life in a skill’s upfront cost when used: 2–5","Maximum charges: 200–400% increased","Bloodwell duration on consuming all charges: 8–12 seconds"],
  "unique:daresso-s-defiance:regular":["Daresso's Defiance","Unverified slot","Gladiator Armour","Armour and Evasion: 120–160% increased","Strength and Dexterity +10–20"],
  "unique:death-s-hand:regular":["Death's Hand","Unverified slot","Clasped Sceptre","Spirit: 30–50% increased","Minion maximum Life 15–30% reduced","Minions revive 15–25% faster"],
  "unique:dreadroar:regular":["Dreadroar","Unverified slot","Bloodstone Amulet","Maximum Life +30–40","Added Physical damage to Attacks: (8–13) to (17–22)","Armour: 30–40% increased","Maximum Life +60–80","Stun Buildup: 30–40% increased"],
  "unique:duskblight:regular":["Duskblight","Unverified slot","Bold Sabatons","Movement Speed: 20–25% increased","Armour and Evasion: 120–150% increased","Light Radius: 20–30% increased","Armour also applied to Chaos damage: +40–50%","Evasion Rating also granting Chaos damage reduction: 40–50%"],
  "unique:edge-of-confluence:regular":["Edge of Confluence","Unverified slot","Arced Blade","Physical damage: 80–120% increased","Attack Speed: 10–20% increased"],
  "unique:elysium:regular":["Elysium","One Hand Sword","Sickle Sword","Added Physical damage: (26–32) to (40–48)","Accuracy Rating +200–300","Attack Speed: 10–15% increased","Area of Effect: 20–30% increased","Armour broken on hit: 100–150"],
  "unique:fellflight:regular":["Fellflight","Unverified slot","Stellar Amulet","All Attributes +5–7","Added Fire damage to Attacks: (5–8) to (11–15)","Added Lightning damage to Attacks: 1 to (17–21)","Flammability magnitude: 30–40% increased","Chance to Shock: 20–30% increased"],
  "unique:fidelio:regular":["Fidelio","Helmet","Shaded Mask","Evasion and Energy Shield: 100–120% increased","Dexterity and Intelligence +10–20"],
  "unique:greentusk:regular":["Greentusk","Unverified slot","Sanctuary Sword","Added Physical damage: (8–12) to (14–20)","Attack Speed: 10–15% increased","Dexterity +10–20"],
  "unique:hand-of-weeping-black:regular":["Hand of Weeping Black","Sceptre","Rattling Sceptre","Added Physical damage to Attacks by allies in your Presence: (6–10) to (12–17)"],
  "unique:hiltless:regular":["Hiltless","Two Hand Sword","Arced Blade","Physical damage: 90–130% increased","Attack Speed: 8–12% increased"],
  "unique:hinekora-s-will:regular":["Hinekora's Will","Unverified slot","Stellar Amulet","All Attributes +5–7","Damage taken recouped as Life: 20–30%","Damage taken recouped as Mana: 20–30%"],
  "unique:kaom-s-roots:regular":["Kaom's Roots","Boots","Monument Greaves","Maximum Life +200–350"],
  "unique:makoto:regular":["Makoto","Unverified slot","Cursed Blade","Parried debuff magnitude: 10–20% increased","Physical damage: 300–350% increased","Attack Speed: 13–23% increased"],
  "unique:nighthowl:regular":["Nighthowl","Amulet","Lunar Amulet","Maximum Energy Shield +20–30","Added Cold damage to Attacks: (8–13) to (19–25)","Maximum Life +40–60","Cold Resistance +30–42%"],
  "unique:nightwalker:regular":["Nightwalker","Boots","Frayed Shoes","Evasion Rating +20–30","Maximum Energy Shield +15–25","Damage with Ambushing Skills: 20–30% increased"],
  "unique:oro-s-sacrifice:regular":["Oro's Sacrifice","Two Hand Sword","Twilight Longsword","Added Fire damage: (234–268) to (332–410)","Attack Speed: 14–22% increased"],
  "unique:penance:regular":["Penance","Unverified slot","Conscripted Instrument","Physical damage: 250–300% increased","Projectile Speed: 30–50% increased","Attack Speed 20–30% reduced","Maximum Impales you can apply +10–15"],
  "unique:redbeak:regular":["Redbeak","One Hand Sword","Shortsword","Added Physical damage: (13–16) to (21–24)"],
  "unique:reins-of-the-lord:regular":["Reins of the Lord","Unverified slot","Scarlet Pendant","Mana costs of skills converted to Life costs: 15–25%","Armour: 25–50% increased","Maximum Life +175–225","Bleeding magnitude you inflict: 20–30% increased","Additional Life loss from Corrupted Blood: 25–100% reduced"],
  "unique:riptide:regular":["Riptide","Spear","Seaglass Spear","Added Cold damage: (118–138) to (212–242)","Damage gained as extra Cold against Frozen targets: 15–25%","Critical Hit Chance +5–7%","Dexterity +20–30","Freeze Buildup against Parried targets: 200–300% increased"],
  "unique:sable-edge:regular":["Sable Edge","Unverified slot","Covetous Blade","Physical damage leeched as Life: 15–20%","Physical damage: 250–350% increased","All Melee Skill levels +2–3","Strength and Dexterity +20–30"],
  "unique:screamcatcher:regular":["Screamcatcher","Unverified slot","Roaring Staff","Spell damage: 83–97% more","Slow magnitude of debuffs you inflict: 20–30% increased"],
  "unique:shattered-moon:regular":["Shattered Moon","Unverified slot","Frigid Wand","Spell Cold damage: 51–63% more","Chance for critical hits with Spells to cause Bleeding: 25–50%"],
  "unique:shiversting:regular":["Shiversting","Unverified slot","Bastard Sword","Physical damage: 60–90% increased","Added Cold damage: (15–20) to (30–40)","Physical damage leeched as Mana: 8–10%"],
  "unique:siegebreaker:regular":["Siegebreaker","Belt","Ornate Belt","Charm Slots: 1–3","Charm charges used: 10–15% reduced","Maximum Life +60–100","Strength +20–30","Minion maximum Life: 20–30% increased","Minions regenerate 1–2% of maximum Life per second"],
  "unique:solerai-s-radiance:regular":["Solerai's Radiance","Unverified slot","Plate Belt","Charm Slots: 1–3","Armour +140–180","Fire Resistance +30–50%","Light Radius: 10–20% increased","Ignites you inflict on Blinded targets deal damage 80–100% faster"],
  "unique:sorrowshroud:regular":["Sorrowshroud","Unverified slot","Ascetic Garb","Evasion and Energy Shield: 180–240% increased","Dexterity +20–30","Critical Hit Chance with Ambushing Skills: 30–50% increased"],
  "unique:spinehail:regular":["Spinehail","Unverified slot","Penetrating Quiver","Minions revive 60–80% faster","Reservation Efficiency of Minion Skills: 40–60% increased","Bow Attacks sacrifice a random Reviving Minion to fire 2–3 additional arrows","Bow Attacks that sacrifice a minion gain 30–40% of damage as extra Physical"],
  "unique:stalwart-ode:regular":["Stalwart Ode","Unverified slot","Laminate Buckler","Maximum Energy Shield +80–120","Evasion Rating: 80–120% increased","All Elemental Resistances +10–15%","Damage prevented from Deflected Hits with a Magic Barrier: +5–10%"],
  "unique:the-celestial-brace:regular":["The Celestial Brace","Unverified slot","Destroyer Mitts","Armour: 140–200% increased","Added Physical damage to Attacks: (12–16) to (24–30)","Block chance: 10–15% increased"],
  "unique:the-flame-of-hope:regular":["The Flame of Hope","Unverified slot","Tribal Bow","Added Fire damage: (152–195) to (449–517)","Attack Speed: 13–18% increased","Ignites you inflict deal damage 50–100% faster"],
  "unique:the-hallowed-monarch:regular":["The Hallowed Monarch","Unverified slot","Lavish Crown","Armour and Energy Shield: 150–200% increased","All Attributes +10–15","All Elemental Resistances +10–15%"],
  "unique:the-honoured-dead:regular":["The Honoured Dead","Unverified slot","Closed Helm","Armour and Evasion: 100–150% increased","Maximum Life +115–155","Chaos Resistance +11–17%","Armour broken by critical hits: 500–750"],
  "unique:the-leviathan:regular":["The Leviathan","Body armour","Chieftain Cuirass","Armour: 150–300% increased","Fire and Cold Resistances +35–50%"],
  "unique:the-thaumic-draw:regular":["The Thaumic Draw","Unverified slot","Volant Quiver","Arrow Speed: 20–30% increased","Maximum Mana +150–250","Attack Speed: 10–16% increased","Physical damage leeched as Mana: 8–10%","Mana recovery from Flasks: 80–100% increased"],
  "unique:the-wanderer:regular":["The Wanderer","Body armour","Leather Vest","Ailment Threshold +100–150"],
  "unique:the-watcher-in-the-dark:regular":["The Watcher in the Dark","Staff","Rotwood Oar","Spirit +100–150","Cast Speed 10–20% reduced","Minion damage: 80–120% increased","Minion death explosions deal 8–12% of maximum Life as Physical damage to enemies within 2 metres"],
  "unique:torchoak-step:regular":["Torchoak Step","Unverified slot","Reefsteel Greaves","Movement Speed: 15–20% increased","Armour: 60–80% increased","Fire Resistance +15–25%","Totem Placement Speed: 20–30% increased","Fire Thorns damage on Totems: 80–100% of their maximum Life","Totems Ignite enemies within 2 metres as though dealing base Fire damage equal to 160–200% of their maximum Life"],
  "unique:vile-communion:regular":["Vile Communion","Unverified slot","Lapis Amulet","Intelligence +10–15"],
  "unique:windripper:regular":["Windripper","Bow","Greatbow","Physical damage: 80–120% increased","Damage gained as extra Lightning: 20–30%","Damage gained as extra Cold: 20–30%","Attack Speed: 12–18% increased","Magnitude of non-damaging ailments you inflict: 30–50% increased"],
  "unique:winter-s-bite:regular":["Winter's Bite","Dagger","Glass Shank","Added Cold damage: (8–10) to (15–18)","Freeze duration on enemies: 40–50% less"]
 });
 function uniqueRollReference(record,row,sources){
  const proof=sources?.[record.change_source];
  if(proof?.kind!=='official'||proof.version!=='1.0.0'||!proof.item_keys?.includes(row.id)||
     !Object.hasOwn(leagueRolls,row.id)||row.kind!=='unique'||record.kind!=='unique'||
     row.variant!=='regular'||record.variant!=='regular'||row.historical_identity||record.identity_evidence||
     record.change_evidence!=='documented_change'||record.fields?.announcement?.status!=='official'||
     record.fields.announcement.source!==record.change_source||Object.keys(record.fields).length!==1)return null;
  const [name,slot,base,...rolls]=leagueRolls[row.id];
  if(row.name!==name||record.name!==name||row.slot!==slot||record.slot!==slot||
     (record.slot_evidence&&record.slot_evidence.base!==base))return null;
  const section=document.createElement('section'),heading=document.createElement('h4'),list=document.createElement('ul');
  const link=create('a','Selected 1.0 rolls · PoE2DB ↗');
  link.href='https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name).replaceAll("'",'%27');
  link.target='_blank';link.rel='noopener noreferrer';
  heading.append(link);
  if(!record.slot_evidence||record.slot_evidence.url===link.href)heading.append(' · '+base);
  for(const roll of rolls)list.append(create('li',roll));
  section.dataset.uniqueRollSource=link.href;
  section.append(heading,list);
  return section;
 }
 function renderDetails(parent, record, sources, sample, ranges, comparisons, chargeObservation, row, reviewed) {
  if(record.withdrawn_filter_notice===true){
   const source=create('a','Read the current GGG filter notice ↗');
   source.href='https://pathofexile2.com/news/1420#removed-items';
   source.target='_blank';source.rel='noopener noreferrer';
   parent.replaceChildren(create('p','Studded Boots is not on GGG’s current removal list. Its 1.0 availability is not verified.'),source);
   return false;
  }
  const identity=record.fields?.base_identity;
  if(record.kind==='base'&&identity?.status==='official'&&Object.keys(record.fields).length===1&&!sample&&!ranges&&!comparisons&&!chargeObservation){
   const source=sources[identity.source];
   if(source?.change_assertion!=='base_identity'||!source.item_keys.includes(row.id)||
      !/^https:\/\/pathofexile2\.com\/community\/post\/683(?:\/comment\/1831)?#/.test(source.url))throw Error('Invalid base identity source');
   const note=create('p'), link=create('a','GGG 1.0 · Base named for '+identity.value+' ↗');
   note.dataset.baseIdentity='';link.className='entity-link';
   link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
   note.append(link,' Ordinary acquisition not verified.');
   parent.replaceChildren(note);
   return false;
  }
  const before=renderBeforeComparisons(record, comparisons);
  const charges=renderChargeObservation(record,chargeObservation,row);
  const elemental=ranges?.name===record.name&&ranges.variant===record.variant&&ranges.current_build==='1.0.0.2'?ranges.current_elemental:null;
  const observed=renderBaseObservation(record,sample,elemental);
  const wrap=document.createElement('dl');
  const required=kindLabels[record.kind]?[]:[['Base item','base_name'],['Required level','required_level'],['Strength requirement','str'],
   ['Dexterity requirement','dex'],['Intelligence requirement','int'],['Armour','armour'],['Evasion','evasion'],
   ['Energy Shield','energy_shield'],['Runic Ward','runic_ward'],['Implicit modifiers','implicits'],
   ['Explicit modifiers','mods'],['Roll ranges','rolls']];
  const labels={movement_speed_percent:'Movement speed bonus',added_physical_attack_damage:'Added Physical damage to Attacks',
   granted_skill:'Granted skill',attacks_per_second:'Attacks per second',reload_time_seconds:'Reload time',base_critical_hit_chance_percent:'Base critical hit chance',
   day2_launch_hotfix:'Current temporary recovery',re_enablement:'Availability in the patch notes',documented_update:'Documented change',existing_copy_policy:'Existing copies and Divine Orbs',new_copy_policy:'What needs a new copy',
   max_life:'Maximum Life',evasion_and_energy_shield_percent:'Increased Evasion and Energy Shield',
   maximum_power_charges:'Maximum Power Charges',physical_attack_damage_leeched_as_life_percent:'Physical Attack Damage leeched as Life',
   damage_while_leeching_percent:'Increased damage while leeching',area_of_effect_percent:'Increased area of effect',
   movement_speed_at_full_life_percent:'Increased movement speed at full Life',added_strength:'Added Strength',added_evasion_rating:'Added Evasion Rating'};
  const fieldLabel=k=>labels[k]||k.charAt(0).toUpperCase()+k.slice(1).replace(/_(?:percent|seconds)$/,'').replaceAll('_',' ');
  const fieldKeys=Object.keys(record.fields||{});
  // Unpublished placeholders are not extra stats on ordinary game-file references.
  const baseReferenceOnly=record.kind==='base'&&reviewed?.length&&!record.change_source&&
   (!fieldKeys.length||(record.variant==='regular'&&record.change_evidence==='no_documented_change'&&
    fieldKeys.every(k=>record.fields[k]?.status==='unpublished'&&record.fields[k].value===null&&!record.fields[k].source)));
  const inventoryOnly=baseReferenceOnly&&fieldKeys.length&&!observed&&!charges&&!ranges&&reviewed.every(([label])=>label==='Inventory size');
  const leagueReference=reviewed?.length?null:uniqueRollReference(record,row,sources);
  const layout=baseReferenceOnly||leagueReference?[]:record.filter_notices?.length&&record.item_coverage==='unpublished'
   ? fieldKeys.map(k=>[fieldLabel(k),k]) : required;
  // Only pair a single modifier with its own dated copy ruling.
  const policy=record.fields?.existing_copy_policy;
  const ref=sources?.[policy?.source];
  const modKey=record.kind==='base'?'implicits':'mods';
  const mod=record.fields?.[modKey];
  const paired=record.change_evidence==='documented_change'&&record.change_source===policy?.source&&
   policy?.status==='official'&&typeof policy.value==='string'&&policy.value.trim()&&
   mod?.status==='official'&&mod.source===policy.source&&Array.isArray(mod.value)&&mod.value.length===1&&
   typeof mod.value[0]==='string'&&mod.value[0].trim()&&!record.fields.new_copy_policy&&
   Object.values(record.fields).filter(f=>f.source===policy.source).length===2&&
   ref?.kind==='official'&&ref.version==='1.0.0'&&ref.item_keys?.includes(row.id)&&
   /^https:\/\/(?:www\.)?pathofexile2\.com\//.test(ref.url);
  const decision=paired?document.createElement('dl'):null;
  const unknown=paired?document.createElement('dl'):null;
  const knownKeys=new Set(layout.map(([,k])=>k));
  const supplemental=Object.keys(record.fields||{}).filter(k=>!knownKeys.has(k)&&
   /^[a-z][a-z0-9_]{0,79}$/.test(k)&&record.fields[k].status==='official').sort((a,b)=>
   Number(a.includes('copy_policy'))-Number(b.includes('copy_policy'))||a.localeCompare(b));
  for(const [label,key] of [...layout,...supplemental.map(k=>[fieldLabel(k),k])]){
   const field=record.fields?.[key];
   if(field?.status!=='official'&&reviewed?.some(([name,value])=>{
    if(key==='effect'&&(name==='Use'||name==='Implicit'||name.endsWith(' · Bonded')))return true;
    if(name==='Base recovery per use')return key===(value.endsWith(' Mana')?'mana_recovered':'life_recovered');
    return ({'Inventory stack limit':'stack_size','Attacks per second':'attacks_per_second',
    'Base Critical Hit Chance':'base_critical_hit_chance_percent','Base Physical Damage':'physical_damage',
    'Base recovery time':'duration_seconds',
    'Base of the reworked belt':'base_name','Base Armour':'armour','Base Evasion':'evasion',
    'Dexterity required':'dex','Intelligence required':'int','Strength required':'str',
    'Required level':'required_level','Implicit':'implicits'
   })[name]===key;
   }))continue;
   if(field?.status!=='official'&&(observed?.keys.has(key)||charges&&['charges_used','maximum_charges'].includes(key)))continue;
   const value=field?.status==='official'?field.value:null;
   const unit=typeof value==='string'?'':key.endsWith('_percent')?'%':key.endsWith('_seconds')?' s':'';
   const message=value!==null&&value!==undefined?format(value)+unit:'Not verified for 1.0';
   const dd=create('dd',leagueReference&&key==='announcement'?'GGG announced this Unique in 1.0.':message);
   const source=field?.source&&sources?.[field.source];
   if(!(paired&&key===modKey)&&source?.kind==='official'&&/^https:\/\/(?:www\.)?(?:pathofexile2\.com|pathofexile\.com|store\.steampowered\.com|steamcommunity\.com)\//.test(source.url||'')){
    const link=create('a','Read official source ↗'); link.href=source.url;
    link.target='_blank';link.rel='noopener noreferrer';dd.append(' ',link);
   }
   if(paired&&key===modKey)decision.append(create('dt',key==='mods'?'1.0 · Explicit modifier':'1.0 · Implicit modifier'),dd);
   else if(paired&&key==='existing_copy_policy')decision.append(create('dt','Your existing copy'),dd);
   else if(paired&&value==null)unknown.append(create('dt',label),dd);
   else wrap.append(create('dt',label),dd);
  }
  const lookup=record.kind==='unique'?itemCardReferenceLink(record,row,sources,reviewed):null;
  const lookupNote=lookup?create('p'):null;
  if(lookup)lookupNote.append(lookup,' · Database lookup only; check its patch version.');
  const historic=record.identity_evidence;
  const history=[];
  if(historic){
   const hasCurrent=record.change_evidence==='documented_change';
   const note=create('p',historic.status==='discontinued_historical'
    ? (hasCurrent?'Historical record only: the 0.5.5 source listed this item as no longer obtainable. The 1.0 patch note above is separate.':'Historical record. The 0.5.5 source listed this item as no longer obtainable. Its 1.0 stats and availability are not verified here.')
    : 'Historical record. This 0.5.5 source verifies the item identity only, not its 1.0 stats or availability.');
   const sourceList=document.createElement('p');
   sourceList.append(create('span','Older 0.5.5 item sources: '));
   for(const [url,label,pattern] of [[historic.origin,'Historical item record ↗',/^https:\/\/exiledb\.com\/uniques\/[a-z0-9-]+$/],[historic.corroboration,'Second 0.5.5 item record ↗',/^https:\/\/pathofmuffins\.com\/uniques\/[a-z0-9-]+$/]]){
    if(!pattern.test(url||''))continue;
    const link=create('a',label); link.href=url;link.target='_blank';link.rel='noopener noreferrer';sourceList.append(link,' ');
   }
   if(historic.archive_name!==record.name)sourceList.append(create('span','Listed in 0.5.5 as '+historic.archive_name+'.'));
   if(!hasCurrent){parent.replaceChildren(...(lookupNote?[lookupNote]:[]),note,sourceList,...(before?[before]:[]));return;}
   history.push(note,sourceList);
  }
  const notices=(record.filter_notices||[]).map(n=>{
   const text={
    new:'GGG lists this as a new filter name in '+n.item_class+'. This is not stat, loot or drop evidence.',
    class:'GGG assigns this item to '+n.item_class+' in the 1.0 filter notice.',
    renamed:'Previously listed as '+n.former+'. GGG lists a rename, not what happens to already-owned copies.',
    removed:'GGG’s 1.0 filter notice lists this name as removed. It does not establish what happens to copies you already own.'
   };
   const p=create('p',text[n.type]), source=sources?.[n.source];
   if(source?.url?.startsWith('https://pathofexile2.com/news/1420')){
    const a=create('a','Read GGG filter notice ↗');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';p.append(' ',a);
   }
   return p;
  });
  if(record.renamed_to){
   const target=index.find(item=>item.id===record.renamed_to);
   if(target){
    const link=create('a',target.name+' item details');link.href='#item='+encodeURIComponent(target.id);
    link.dataset.itemRenameLink='';
    link.addEventListener('click',event=>{
     if(event.isTrusted&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)
      rememberItemLink(row.id,link.hash,scrollY);
    });
    const note=create('p','Former name. For the current item and its 1.0 stats, see ');note.append(link,'.');
    parent.replaceChildren(note,...renderRangeObservations(record,ranges,row,charges));
    return false;
   }
  }
  // A database lookup is independent of art attribution and patch evidence.
  if(lookupNote)notices.push(lookupNote);
  if(row?.id==='unique:fairgraves-curse:regular' && record.kind==='unique' && record.variant==='regular'){
   const p=create('p','Spectral Fire from this bow can no longer Ignite. The magnitude modifiers below are unchanged. ');
   p.dataset.itemLaunchFix='';
   const link=create('a','1.0.0 Hotfix 4 ↗');
   link.href='https://pathofexile2.com/community/post/2895';link.target='_blank';link.rel='noopener noreferrer';
   p.append(link);notices.push(p);
  }
  const proof=record.slot_evidence;
  if (proof&&proof.url!==leagueReference?.dataset.uniqueRollSource) {
   const label=proof.provider==='official_notes'?'GGG patch notes':proof.provider==='versioned_showcase'?'1.0 showcase via PoE2DB':'1.0 item listing on PoE2DB';
   const p=create('p','Gear class: '+proof.slot+(proof.base?' ('+proof.base+'). ':'. '));
   const link=create('a',label+' ↗');link.href=proof.url;link.target='_blank';link.rel='noopener noreferrer';p.append(link);
   if (proof.base_reference) {
    const baseLink=create('a','GGG base class ↗');baseLink.href=proof.base_reference;baseLink.target='_blank';baseLink.rel='noopener noreferrer';p.append(' · ',baseLink);
   }
   p.append(' Class only; no drop availability verified.');notices.push(p);
  }
  const first=leagueReference?[leagueReference]:[];
  if(paired){
   decision.className='item-decision';
   first.push(decision);
   if(wrap.children.length){
    const other=document.createElement('section');
    other.setAttribute('aria-label','Other verified properties');
    other.append(wrap);
    first.push(other);
   }
   if(unknown.children.length){
    const more=document.createElement('details');
    more.className='item-unknown';
    more.append(create('summary','Not verified for 1.0 ('+unknown.children.length/2+')'),unknown);
    first.push(more);
   }
  }
  if(inventoryOnly)notices.push(create('p','Gameplay stats aren’t listed here.'));
  parent.replaceChildren(...first,...notices,...(observed?[observed.section]:[]),...(charges?[charges]:[]),...(wrap.children.length&&!paired?[wrap]:paired||observed||charges||reviewed?[]:[create('p','No 1.0 properties verified for this item yet.')]),...renderRangeObservations(record,ranges,row,charges),...(before?[before]:[]),...history);
  return paired;
 }
 async function render(openId, requestedPage, {focusId,focusPager,focusPatch,focusItemBlock='nearest',arrival,renameReturn} = {}) {
  if (!mode) return;
  const generation = ++ticket;
  otherVersion.hidden=true;
  if(!index) status.textContent = 'Loading catalogue…';
  try { index ||= await (indexPromise ||= loadIndex().catch(error=>{indexPromise=null;throw error;})); }
  catch {
   if (generation !== ticket) return;
   status.textContent = 'Item catalogue couldn’t load.';
   pager.hidden=true;
   const retry = create('button','Retry item catalogue'); retry.type='button';
   retry.onclick=event=>{
    preserveRetryFocus(event,retry,status);
    // Keep the status focus from the retry rather than replaying an older pager/detail action.
    render(openId,requestedPage);
   };
   refreshItemCount=()=>{};disclosure.set(true); list.replaceChildren(retry); return;
  }
  if (generation !== ticket) return;
  const literal=trim(search.value), loose=x=>trim(x).replace(/'/g,'');
  const normalized=loose(literal),tokens = normalized.split(/\s+/).filter(Boolean);
  const displayName=r=>{
   const native=r.variant==='runeforged'?'Runeforged '+r.name:r.variant==='runemastered'?'Runemastered '+r.name:r.variant==='legacy'?r.name+' (legacy)':r.name;
   return r.archive_variant_qualifier?native+' ('+r.archive_variant_qualifier+')':native;
  };
  const matchesQuery=r=>tokens.every(t=>loose([displayName(r),r.slot,kindLabels[r.kind],...(r.aliases||[])].join(' ')).includes(t));
  const matches=index.filter(r=>(evidenceFilter.value==='all'||!!r.historical_identity===(evidenceFilter.value==='historic'))&&matchesQuery(r));
  const rank=r=>r.renamed_to?-1:trim(displayName(r))===literal?2:loose(displayName(r))===normalized?1:0;
  const ordered = [...matches].sort((a,b) => rank(b)-rank(a) || displayName(a).localeCompare(displayName(b)));
  const exact=openId&&index.find(r=>r.id===openId);
  if(arrival&&exact){focusId=exact.id;focusItemBlock='center';}
  const exactIndex=exact?ordered.findIndex(r=>r.id===exact.id):-1;
  // An explicit item link wins over an incompatible saved query without adding a 26th row.
  const unfiltered=!!exact&&exactIndex<0;
  const results=unfiltered?[exact]:ordered;
  if(!results.length&&tokens.length&&!openId&&evidenceFilter.value!=='all'){
   const showHistorical=evidenceFilter.value==='current';
   if(index.some(r=>!!r.historical_identity===showHistorical&&matchesQuery(r))){
    otherVersion.hidden=false;
    otherVersionNote.textContent=showHistorical?'Matching items are under Older versions.':'Matching items are in 1.0. Some 1.0 cards also include older stats.';
    otherVersionButton.textContent=showHistorical?'Show older matches':'Show 1.0 matches';
    otherVersionButton.onclick=()=>{
     if(generation!==ticket)return;
     if(document.activeElement===otherVersionButton)evidenceFilter.focus({preventScroll:true});
     navigate({scope:'items',q:search.value,page:1,replace:true,open:true,version:showHistorical?'historic':'current'});
    };
   }
  }
  const pageCount=Math.max(1,Math.ceil(results.length/PAGE_SIZE));
  const linkedPage=exactIndex<0?1:Math.floor(exactIndex/PAGE_SIZE)+1;
  const page=exact?linkedPage:Math.min(pageCount,Math.max(1,requestedPage||1));
  const start=(page-1)*PAGE_SIZE, shown=results.slice(start,start+PAGE_SIZE);
  refreshItemCount=()=>{status.textContent=!results.length?'No match in the item catalogue.':unfiltered?(evidenceFilter.value!=='all'&&!!exact.historical_identity!==(evidenceFilter.value==='historic')?'Showing a linked item outside your selected version.':'Showing the linked item outside your current search.'):
   disclosure.results.hidden?results.length+(results.length===1?' matching item.':' matching items.'):
   'Showing '+(start+1)+'–'+(start+shown.length)+' of '+results.length+(results.length===1?' matching item.':' matching items.');
  if(openId&&!exact)status.textContent+=' Item link not found.';};
  refreshItemCount();
  pager.hidden=pageCount===1;
  pager.setAttribute('aria-label','Item catalogue pages: Page '+page+' of '+pageCount);
  const button=(label,dest,disabled)=>{
   const node=create('button',label);node.type='button';node.className='btn';node.disabled=disabled;
   node.onclick=()=>navigate({scope:'items',q:search.value,page:dest,focusPager:true,...openState()});
   return node;
  };
  pager.replaceChildren(button('Previous results',page-1,page<=1),
   create('span','Page '+page+' of '+pageCount),button('Next results',page+1,page>=pageCount));
  list.replaceChildren(...shown.map(row=>{
   const article = document.createElement('article');
   const name=displayName(row);
   const kind=isChieftainSword(row)?null:kindLabels[row.kind],slot=/^(?:Unverified slot|Class not stated)$/.test(row.slot)?'':row.slot;
   const version=row.withdrawn_filter_notice?'Availability unverified':row.renamed_to?'Former name':row.historical_identity?'Older version':'1.0';
   const removed=row.filter_statuses?.includes('removed');
   const evidence=removed||row.historical_identity||row.withdrawn_filter_notice||row.renamed_to?'':row.current_charge_observed?'From the game files':row.change_evidence==='documented_change'?'Patch notes':row.change_evidence==='documented_unchanged'?'Confirmed unchanged':row.reviewed_properties?'Some stats':'Full stats pending';
   article.append(create('h3',name),create('p',[kind!==slot?kind:null,slot,version,evidence].filter(Boolean).join(' · ')));
   if(row.filter_statuses?.length){
    const filterLabels={new:'New filter name',class:'Shield class in filter notice',renamed:'Renamed in filter notice',removed:'Listed as removed'};
    article.append(create('p',row.filter_statuses.map(k=>filterLabels[k]).filter(Boolean).join(' · ')));
   }
   const btn = create('button','Details for '+name); btn.type='button'; btn.dataset.itemId=row.id;
   const box = document.createElement('div'); box.id='item-panel-'+row.id; box.hidden=row.id!==openId;
   btn.setAttribute('aria-controls',box.id); btn.setAttribute('aria-expanded',String(!box.hidden));
   const choose=()=>navigate({scope:'items',id:box.hidden?row.id:null,q:search.value,page,focusId:row.id,...openState()});
   btn.onclick=choose;
   if (row.ledger_ids?.length) { const patch=create('a','Find this item in the 1.0 patch notes');patch.href='#'+encodeURIComponent(row.ledger_ids[0]);patch.dataset.patchOrigin=row.id;patch.addEventListener('click',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)rememberItemLink(row.id,patch.hash);});article.append(patch); }
   article.append(btn,box);
   if (!box.hidden) {
    article.classList.add('item-catalogue-open','entry-rail-selected','open');
    box.classList.add('entry-detail');
    box.setAttribute('role','region'); box.tabIndex=-1;
    box.setAttribute('aria-label',name+' item details');
    const inner=document.createElement('div');inner.className='entry-detail-inner';
    const heading=document.createElement('div');heading.className='entry-rail-header';
    const close=create('button','Close item details');close.type='button';close.className='btn entry-rail-close';
    close.onclick=choose; heading.append(create('h3',name+' item details'),close);
    const body=document.createElement('div');
    body.setAttribute('aria-live','polite');
    const art=document.createElement('div');art.className='item-catalogue-art';
    const artStatus=create('p','No exact artwork verified for this item.');
    artStatus.className='starter-note';art.append(artStatus);
    inner.append(heading,art,body);box.append(inner);
    box.addEventListener('keydown',e=>{
     if(e.key!=='Escape'||e.defaultPrevented||!matchMedia('(min-width:1440px)').matches)return;
     e.preventDefault();choose();
    });
    const request = async () => {
     body.replaceChildren(create('p','Loading item details…'));
     try {
      const record=await loadDetails(row.id);
      if(generation!==ticket)return;
      if(record.schema_version!==1||record.id!==row.id||record.version!=='1.0.0'
       ||record.record.archive_variant_qualifier!==row.archive_variant_qualifier
       ||(row.archive_variant_qualifier&&((!row.historical_identity&&!row.reviewed_properties)||record.record.name!==row.name
        ||record.record.slot!==row.slot||record.record.variant!==row.variant||record.record.kind!=='base')))throw Error('Wrong item or version');
      const stillHere=Math.abs(scrollY-atOpen)<2;
      const paired=renderDetails(body,record.record,record.sources,record.base_observations,record.range_observations,record.before_comparisons,record.charge_observations,row,record.reviewed);
      if(renameReturn){
       const link=body.querySelector('[data-item-rename-link]');
       if(link?.hash===renameReturn.hash)requestAnimationFrame(()=>{
        if(generation!==ticket||!root.classList.contains('active')||!renameReturn.allowed())return;
        link.focus({preventScroll:true});
        window.scrollTo({top:renameReturn.y,behavior:'instant'});
        const top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
         .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky')
         .map(el=>el.getBoundingClientRect().bottom));
        const r=link.getBoundingClientRect();
        if(r.top<top||r.bottom>innerHeight)link.scrollIntoView({block:'center',behavior:'instant'});
       });
      }
      if(record.reviewed?.length){
       const section=reviewedProperties(record.reviewed);
       if(paired)body.querySelector('.item-decision').after(section);
       else body.prepend(section);
      }
      if(paired){
       inner.append(art);
       if(stillHere&&!focusPatch&&!arrival)requestAnimationFrame(()=>{
        if(generation!==ticket||!root.classList.contains('active')||matchMedia('(min-width:1440px)').matches)return;
        if(document.activeElement===btn||(!focusId&&document.activeElement===focusBeforeHandoff))
         btn.scrollIntoView({block:'start',behavior:'instant'});
       });
      }
      if(row.withdrawn_filter_notice||row.historical_identity&&!record.unique_art){art.hidden=true;return;}
      const link=record.record.kind!=='unique'&&!record.art_id&&!record.nonunique_art&&!record.unique_art
       ? itemCardReferenceLink(record.record,row,record.sources,record.reviewed) : null;
      if(link){
       const note=create('p','Item card reference; no artwork embedded.');note.className='starter-note';
       art.replaceChildren(link,note);
      } else {
      attachArt(art,row,record,()=>generation===ticket&&root.classList.contains('active'));
      }
     }
     catch {
      if(generation!==ticket)return;
      const retry=create('button','Retry item details');retry.type='button';
      retry.onclick=event=>{preserveRetryFocus(event,retry,box);request();};
      body.replaceChildren(create('p','Item details couldn’t load.'),retry);
      // A bottom-edge opener can leave the entire error below the fold.
      if(openId===focusId&&!focusPatch)requestAnimationFrame(()=>{
       if(generation===ticket&&document.activeElement===btn&&Math.abs(scrollY-atOpen)<2&&
          retry.getBoundingClientRect().bottom>innerHeight)
        box.scrollIntoView({block:'nearest',behavior:'instant'});
      });
     }
    }; onRailOpen(); request();

   }
   return article;
  }));
  // A keyboard Retry or another control may claim focus after this render
  // but before the scheduled navigation handoff. Leave that focus alone.
  let atOpen=scrollY;
  const focusBeforeHandoff=document.activeElement;
  // The browser can clear a now-hidden patch or filter link after render.
  const hiddenOrigin=(arrival||focusPatch&&!root.contains(focusBeforeHandoff))&&
   focusBeforeHandoff!==document.body&&!focusBeforeHandoff?.getClientRects().length;
  if(focusPager||focusId)requestAnimationFrame(()=>{
   const active=document.activeElement;
   if(generation!==ticket||(arrival&&(!arrival()||!root.classList.contains('active')||home.hidden))||
    (active!==focusBeforeHandoff&&!(hiddenOrigin&&active===document.body)))return;
   if(focusId){
    const patch=focusPatch&&[...list.querySelectorAll('[data-patch-origin]')].find(el=>el.dataset.patchOrigin===focusId);
    if(patch)patch.focus();
    else if(openId===focusId){
     const opener=list.querySelector('.item-catalogue-open > button[data-item-id]');
     opener?.focus({preventScroll:true});
     opener?.scrollIntoView({block:focusItemBlock,behavior:'instant'});
    }else focusRow(focusId);
    atOpen=scrollY;
   }
   else if(!pager.hidden&&!disclosure.results.hidden)pager.focus({preventScroll:true});
   else search.focus({preventScroll:true});
  });
 }
 function apply({scope: target, id, q, page, focusId,focusPager,focusPatch,focusItemBlock, arrival, renameReturn, open, version} = {}) {
  mode = target === 'items'; selection = mode ? id : null;
  ++ticket;
  patchOnly.forEach(node=>{node.hidden=mode;});
  home.hidden=!mode;
  for (const button of scope.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value===target));
  if (typeof q === 'string') search.value=q;
  search.setAttribute('aria-label',mode?'Search item catalogue':'Search patch changes');
  search.placeholder=mode?'Search items by name or slot…':'Search every indexed patch (names, aliases, or mechanics)…';
  if(mode){
   evidenceFilter.value=['current','historic','all'].includes(version)?version:'current';
   disclosure.set(typeof open==='boolean'?open:!!(q||id||page>1||evidenceFilter.value!=='current'));
   render(selection,page,{focusId,focusPager,focusPatch,focusItemBlock,arrival,renameReturn});
  }
  else { pager.hidden=true; list.replaceChildren(); onPatchQuery(); }
 }
 evidenceFilter.addEventListener('change',()=>{
  if(mode)navigate({scope:'items',q:search.value,page:1,replace:true,open:true,version:evidenceFilter.value});
 });
 if(bindScope) scope.addEventListener('click',e=>{
  const button=e.target.closest('button[value]');
  if(button) navigate({scope:button.value,q:search.value});
 });
 // In integration, call this rather than the existing inline patch handler when item mode is active.
 function input() { if(!mode) return false; selection=null; navigate({scope:'items',q:search.value,page:1,replace:true,open:true,version:evidenceFilter.value,typing:true}); return true; }
 return {apply,input};
}
