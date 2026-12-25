// Standalone prototype. No fixture is added to the patch ledger.
export function mountItemCatalogue(root, {search, patchOnly, loadIndex, loadDetails, navigate, onPatchQuery = () => {}, bindScope = true, onRailOpen = () => {}, onItemPatch = () => null, lookupEntry = () => null, attachArt = () => {}, attachThumbnail = () => {}, pruneCardArt = () => {}, iconReferences, rememberDisplay = () => {}, rememberItemLink = () => {}, rememberOlderComparison = () => {}}) {
 const scope = root.querySelector('[data-item-scope]');
 const home = root.querySelector('[data-item-results]');
 const list = home.querySelector('[data-item-list]');
 const kindLabels={currency:'Currency',crafting:'Crafting item',socketable:'Socketable',fragment:'Fragment',flask:'Flask',charm:'Charm',coin:'Coin',limb:'Temporary character modifier',unclassified:'Type unconfirmed'};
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
 for(const [value,text] of [['current','1.0 gear'],['historic','Older gear'],['all','All gear']]){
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
 home.prepend(status,evidenceLabel,otherVersion);
 list.before(disclosure.toggle,disclosure.results);
 const artCredit=createArtCredit();
 disclosure.results.append(pager,artCredit,list);
 function createArtCredit(){const note=document.createElement('p');note.className='card-art-credit';note.textContent='Artwork: Grinding Gear Games · Sources and versions in Details.';note.hidden=true;return note;}
 function createDisclosure(){
  const toggle=document.createElement('button');toggle.type='button';toggle.className='btn';
  const results=document.createElement('div');results.id='item-catalogue-list';results.hidden=true;
  toggle.setAttribute('aria-controls',results.id);
  const set=open=>{results.hidden=!open;toggle.textContent=open?'Hide items':'Show items';toggle.setAttribute('aria-expanded',String(open));};
  toggle.onclick=()=>{const open=results.hidden;set(open);refreshItemCount();rememberDisplay({open,version:evidenceFilter.value});};
  set(false);return {toggle,results,set};
 }
 const openState=()=>({open:!disclosure.results.hidden,version:evidenceFilter.value});

 let mode=false,ticket=0,index,indexPromise,selection,olderDisclosureObserver;
 const trim = x => String(x || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[‘’]/g,"'").replace(/\bscep(?:tre|ter)s?\b/g,'sceptre').trim();
 // Only normalize slot spellings for a whole Unique category query.
 const slotKey = value=>trim(value).replace(/[-\s]+/g,' ')
  .replace(/^([12])\s*h(?= |$)/,(_,hands)=>hands==='1'?'one hand':'two hand')
  .replace(/^(one|two) handed /,'$1 hand ')
  .replace(/\barmors?\b/g,'armour').replace(/^helms?$/,'helmet')
  .replace(/^foci$/,'focus').replace(/staves$/,'staff').replace(/focuses$/,'focus');
 // A checked search tag is not a change to the displayed card slot.
 const searchSlot = r=>r.search_slot||r.slot;
 const uniqueMarker=/^(?:uniq|unique)s?$/;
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
  const stats=document.createElement('dl');
  for(const [key,[label,unit]] of Object.entries(labels)){
   const value=sample.fields?.[key];
   const range=key==='physical_damage_range'&&Array.isArray(value)&&value.length===2
     &&value.every(Number.isFinite)&&value[0]>0&&value[1]>=value[0];
   if(!range&&(!Number.isFinite(value)||value<(key==='critical_hit_chance_percent'?0:1e-9)))continue;
   stats.append(create('dt',label),create('dd',(range?value.join('–'):value)+unit));
  }
  appendElementalDamage(stats,elemental);
  if(!stats.children.length)return null;
  const section=document.createElement('section');section.dataset.itemBaseObservation='';
  section.append(create('h4','Base stats from the 1.0.0.2 game files'),
   create('p','Only base stats and attribute requirements, before modifiers or quality.'),stats);
  const spearSplit=record.slot==='Spear'&&['Striking Spear','Temple Spear'].includes(record.name)
   &&sample.calculated_spear_damage?.element==='lightning'&&sample.calculated_spear_damage.share===50;
  const split=spearSplit?sample.calculated_spear_damage:record.slot==='Trap'?sample.calculated_trap_damage:null;
  const splitSource=spearSplit?
   /^https:\/\/vaal\.tools\/items\/spear_(?:striking|temple)_spear\/$/:
   /^https:\/\/vaal\.tools\/items\/trap_tool_[a-z_]+\/$/;
  const interval=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>0)&&v[1]>v[0];
  if(record.variant==='regular'&&split&&!sample.fields?.physical_damage_range&&
     ['fire','lightning'].includes(split.element)&&Number.isInteger(split.share)&&split.share>0&&split.share<100&&
     interval(split.physical)&&interval(split.elemental)&&
     splitSource.test(split.source)){
   const elemental=split.element[0].toUpperCase()+split.element.slice(1);
   const box=create('section'),dl=create('dl'),note=create('p',spearSplit?
    'Calculated from the 50% conversion. ':split.share+'% of base damage is '+elemental+'. ');
   const link=create('a','1.0 item data ↗');
   link.href=split.source;link.target='_blank';link.rel='noopener noreferrer';
   note.append(link);
   box.dataset[spearSplit?'itemCalculatedSpearDamage':'itemCalculatedTrapDamage']='';
   dl.append(create('dt','Base Physical damage'),create('dd',split.physical.join('–')),
    create('dt','Base '+elemental+' damage'),create('dd',split.elemental.join('–')));
   box.append(create('h4','Calculated base damage split · 1.0'),note,dl);
   section.append(box);
  }
  return section;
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
  box.append(create('h4','Base charges from the 1.0.0.2 game files'),stats);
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
   const trapName={'base:lead-trap:regular':'Lead Trap','base:heavy-trap:regular':'Heavy Trap',
    'base:clockwork-trap:regular':'Clockwork Trap','base:mechanised-trap:regular':'Mechanised Trap'}[row.id];
   if(trapName&&row.name===trapName&&record.name===trapName&&row.kind==='base'&&record.kind==='base'&&
      row.slot==='Trap'&&record.slot==='Trap'&&row.variant==='regular'&&record.variant==='regular'&&
      !row.historical_identity&&!record.historical_identity&&!row.renamed_to&&!record.renamed_to){
    const rearm=['Lead Trap','Heavy Trap'].includes(trapName);
    const expected=rearm?['Traps have 100% Surpassing chance to Rearm.','Trap Rearm time is 4 seconds.']:
     ['Skills that throw Traps have +1 cooldown use.'];
    if(ranges.current_implicit.length===expected.length&&expected.every((line,i)=>ranges.current_implicit[i]===line)){
     const gloss=create('p',rearm?'These traps can rearm after triggering. Rearming takes 4 seconds.':
      'Your trap-throwing skills can store one extra use. This doesn’t make them recharge faster.');
     gloss.dataset.exactTrapImplicit=rearm?'rearm':'cooldown-use';
     box.append(gloss);
    }
   }
   const weaponGloss={
    'base:saw-blade:regular':['Saw Blade','Two Hand Sword','Skills used while Readied have 20–25% increased area of effect','ready-area'],
    'base:refined-trap:regular':['Refined Trap','Trap','+1 to Trap limit.','trap-limit'],
    'base:masterwork-trap:regular':['Masterwork Trap','Trap','+1 to Trap limit.','trap-limit'],
    'base:cumbrous-crossbow:regular':['Cumbrous Crossbow','Crossbow','+1 to Ballista Totem limit.','ballista-limit'],
    'base:warpick:regular':['Warpick','One Hand Mace','+5–10% to Critical Damage Bonus','crit'],
    'base:battle-pick:regular':['Battle Pick','One Hand Mace','+5–10% to Critical Damage Bonus','crit'],
    'base:strife-pick:regular':['Strife Pick','One Hand Mace','+5–10% to Critical Damage Bonus','crit'],
    'base:rippled-longsword:regular':['Rippled Longsword','Two Hand Sword','Hits have a 10–15% chance to refresh Bleeding duration','bleed'],
    'base:flamberge:regular':['Flamberge','Two Hand Sword','Hits have a 10–15% chance to refresh Bleeding duration','bleed'],
    'base:cinquedea:regular':['Cinquedea','Dagger','Extracts one additional Impale on hit.','impale-extract'],
    'base:spike-trap:regular':['Spike Trap','Trap','Impaling hits with this weapon Impale one additional time.','impale-apply'],
    'base:blunt-quiver:regular':['Blunt Quiver','Quiver','25–40% increased Stun Buildup','heavy-stun'],
    'base:bombard-crossbow:regular':['Bombard Crossbow','Crossbow','Grenade skills fire one additional projectile.','grenade'],
    'base:siege-crossbow:regular':['Siege Crossbow','Crossbow','Grenade skills fire one additional projectile.','grenade'],
    'base:esoteric-crossbow:regular':['Esoteric Crossbow','Crossbow','Merging skills have a 15–20% chance to double their projectiles','merging'],
    'base:extravagant-crossbow:regular':['Extravagant Crossbow','Crossbow','Merging skills have a 15–20% chance to double their projectiles','merging']
   }[row.id];
   if(weaponGloss&&row.name===weaponGloss[0]&&record.name===row.name&&row.slot===weaponGloss[1]&&record.slot===row.slot&&
      row.kind==='base'&&record.kind==='base'&&row.variant==='regular'&&record.variant==='regular'&&
      !row.historical_identity&&!record.historical_identity&&!row.renamed_to&&!record.renamed_to&&
      ranges.current_implicit.length===1&&ranges.current_implicit[0]===weaponGloss[2]){
    const gloss=create('p',{
     crit:'Critical hits with this weapon deal more damage. This doesn’t make them happen more often.',
     bleed:'Hits with this sword can refresh a Bleed already on the enemy. This modifier does not add a chance to inflict Bleeding.',
     'impale-extract':'If a hit with this dagger can extract Impale, it can use one extra Impale already on the target. Hits that can inflict Impale can’t extract it.',
     'impale-apply':'When a hit with this trap weapon inflicts Impale, it applies one extra Impale. This modifier doesn’t grant a chance to Impale or extract existing Impales.',
     'heavy-stun':'Your hits fill an enemy’s Heavy Stun bar faster. This doesn’t add damage to the hit or increase Light Stun chance.',
     'ready-area':'This increases a skill’s area only if you use it from Ready Stance. Blood Stance and Sand Stance count too.',
     'trap-limit':'You can have one more Trap active at a time. This does not add a stored use to your trap-throwing skills.',
     'ballista-limit':'You can have one more Ballista Totem active at a time. This does not add ammunition or an extra shot.',
     grenade:'Grenade skills fire one extra projectile per use. This doesn’t give the skill an extra use.',
     merging:'Only Merging skills can get double projectiles from this modifier. That doesn’t guarantee double damage.'
    }[weaponGloss[3]]);
    if(weaponGloss[3]==='ready-area'){
     const link=create('a','Ready Stance ↗');link.href='https://poe2db.tw/us/Ready_Stance';link.target='_blank';link.rel='noopener noreferrer';
     gloss.append(' ',link);
    }
    gloss.dataset.exactWeaponImplicit=weaponGloss[3];box.append(gloss);
   }
   const bowName={'base:greatbow:regular':'Greatbow','base:warbow:regular':'Warbow'}[row.id];
   if(bowName&&row.name===bowName&&record.name===bowName&&row.kind==='base'&&record.kind==='base'&&
      row.slot==='Bow'&&record.slot==='Bow'&&row.variant==='regular'&&record.variant==='regular'&&
      !row.historical_identity&&!record.historical_identity&&!row.renamed_to&&!record.renamed_to&&
      ranges.current_implicit.length===2&&ranges.current_implicit[0]==='50% reduced projectile range.'&&
      ranges.current_implicit[1]==='+20% to maximum Quality.'){
    const gloss=create('p','These bows raise the usual 20% item Quality cap to 40%, but their attack projectiles have reduced range. The higher cap does not give you Quality by itself.');
    gloss.dataset.exactBowQuality='';box.append(gloss);
   }
   sections.push(box);
  }
  const native=ranges.native_base_implicit;
  if(record.kind==='base'&&row.kind==='base'&&record.variant==='regular'&&!row.historical_identity&&!row.renamed_to&&
     native?.build==='1.0.0.4'&&Array.isArray(native.lines)&&native.lines.length&&
     native.source==='https://github.com/repoe-fork/poe2/commit/70f3cab9de23ffec9f1f514741074f02380405ab'){
   const box=create('section'), list=create('ul'), source=create('a','1.0.0.4 data ↗');
   box.dataset.itemNativeBaseImplicits='';
   for(const line of native.lines)list.append(create('li',line));
   source.href=native.source;source.target='_blank';source.rel='noopener noreferrer';
   box.append(create('h4','Built-in modifiers'),list,source);
   if(row.id==='base:death-mantle:regular'&&[row,record].every(x=>x.name==='Death Mantle'&&x.kind==='base'&&x.slot==='Body armour'&&x.variant==='regular'&&!x.historical_identity&&!x.renamed_to)&&
      native.lines.length===1&&native.lines[0]==='+1% to all Maximum Elemental Resistances'){
    const note=create('p','This raises your Fire, Cold and Lightning resistance caps. It doesn’t give you extra resistance; it helps where your resistance is high enough to exceed the old cap.');
    note.dataset.deathMantleResistanceCap='';box.append(note);
   }
   if(row.id==='base:thane-mail:regular'&&[row,record].every(x=>x.name==='Thane Mail'&&x.kind==='base'&&x.slot==='Body armour'&&x.variant==='regular'&&!x.historical_identity&&!x.renamed_to)&&
      native.lines.length===1&&native.lines[0]==='Hits against you have (15–25)% reduced Critical Damage Bonus'){
    const note=create('p','Enemy critical hits still happen, but deal less extra damage. This doesn’t reduce normal hits or the chance of a critical hit.');
    note.dataset.thaneMailCriticalBonus='';box.append(note);
   }
   sections.push(box);
  }
  const variants=ranges.base_implicit_variants;
  if(record.kind==='base'&&row.kind==='base'&&record.variant==='regular'&&!row.historical_identity&&!row.renamed_to&&
     variants?.build==='1.0.0.4'&&Array.isArray(variants.options)&&variants.options.length&&
     ((row.id==='base:montante:regular'&&variants.source==='https://poe2db.tw/us/Montante')||
      (row.id==='base:tournament-mail:regular'&&variants.source==='https://poe2db.tw/us/Tournament_Mail'))){
   const box=create('section'), list=create('dl'), source=create('a','Variant source ↗');
   box.dataset.itemBaseImplicitVariants='';
   for(const [label,line] of variants.options)list.append(create('dt',label),create('dd',line));
   source.href=variants.source;source.target='_blank';source.rel='noopener noreferrer';
   box.append(create('h4','Built-in modifier by variant'),create('p','Each variant has one of these modifiers.'),list,source);
   sections.push(box);
  }
  const forged=ranges.forged_equipment;
  if(record.kind==='base'&&row.kind==='base'&&record.variant===row.variant&&record.name===row.name&&
     ['runeforged','runemastered'].includes(row.variant)&&!row.historical_identity&&!row.renamed_to&&
     forged?.build==='1.0.0.4'&&forged.source==='https://poe2db.tw/us/'+
       ((row.variant==='runeforged'?'Runeforged':'Runemastered')+' '+row.name).replaceAll(' ','_')){
   const box=create('section'), stats=create('dl'), src=create('a','Equipment source ↗');
   const e=forged.equipment, need=e.requires;
   box.dataset.itemForgedEquipment='';
   const pair=(label,value)=>stats.append(create('dt',label),create('dd',value));
   if(row.id==='base:soaring-targe:runeforged'&&row.slot==='Targe'&&e.shield_defences){
    const d=e.shield_defences;
    pair('Armour',String(d.armour));pair('Evasion Rating',String(d.evasion));pair('Runic Ward',String(d.runic_ward));
    pair('Block chance',d.block_percent+'%');pair('Movement speed modifier','−'+Math.abs(d.move_percent)+'%');
   }else{
    for(const element of ['Physical','Fire','Cold','Lightning','Chaos'])if(e.damage[element])
     pair(element+' Damage',e.damage[element].join('–'));
    pair('Critical hit chance',e.crit_percent+'%');pair('Attacks per second',String(e.attacks_per_second));
    if(e.weapon_range!=null)pair('Weapon range',String(e.weapon_range));
    if(e.reload_seconds!=null)pair('Reload time (PoE2DB)',e.reload_seconds+' s');
   }
   pair('Requires',[['Level',need.level],['Str',need.str],['Dex',need.dex],['Int',need.int]]
     .filter(([,n])=>n>0).map(([label,n])=>label==='Level'?label+' '+n:n+' '+label).join(' · '));
   if(forged.granted_skill)pair('Granted skill',forged.granted_skill);
   box.append(create('h4','Equipment · 1.0.0.4'),stats);
   if(forged.built_in_modifiers.length){
    const mods=create('ul');
    for(const line of forged.built_in_modifiers)mods.append(create('li',line));
    box.append(create('h4','Built-in modifiers'),mods);
   }
   if(forged.native_damage_components?.length){
    const detail=create('ul');
    for(const line of forged.native_damage_components)detail.append(create('li',line));
    box.append(create('h4','Damage components'),detail);
    if(row.id==='base:sturdy-crossbow:runeforged'&&Object.keys(e.damage).length===0&&
       forged.native_damage_components.length===2&&
       forged.native_damage_components[0]==='85% of base damage is Lightning'&&
       forged.native_damage_components[1]==='Adds a 0–67 Lightning Damage component'){
     const note=create('p','The combined damage range isn’t verified.');
     note.dataset.itemForgedDamageHold='';box.append(note);
    }
   }
   src.href=forged.source;src.target='_blank';src.rel='noopener noreferrer';box.append(src);
   if(row.id==='base:soaring-targe:runeforged'&&forged.corroboration==='https://vaal.tools/items/targe_runeforged_soaring_targe/'){
    const also=create('a','Exact forged variant ↗');also.href=forged.corroboration;also.target='_blank';also.rel='noopener noreferrer';
    box.append(' · ',also);
   }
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
  if(row.id==='socketable:perfect-vision-rune:regular'&&row.name==='Perfect Vision Rune'&&
     row.kind==='socketable'&&record.kind===row.kind&&record.name===row.name&&row.slot==='Rune'&&
     record.slot===row.slot&&record.variant==='regular'&&row.variant===record.variant&&row.historical_identity&&
     record.historical_socketable_only===true&&ranges.historical_only_socketable===true&&oldSocket?.name===row.name){
   const note=create('p','GGG says Vision Runes can no longer be obtained in 1.0. ');
   const source=create('a','GGG 1.0 patch notes ↗');
   source.href='https://pathofexile2.com/community/post/683/comment/1494#:~:text=Vision%20Runes%20can%20no%20longer%20be%20obtained';
   source.target='_blank';source.rel='noopener noreferrer';
   note.dataset.perfectVisionRemoval='';note.append(source);sections.push(note);
  }
  const oldName=(oldBase||oldSocket||oldImplicit).name;
  if(oldName!==record.name)box.append(create('p','Historical name: '+oldName));
  box.append(create('p',ranges.historical_only_consumable
   ? (charges?'See the 1.0 charges above.':'1.0 charges, effect duration and availability aren’t verified here.')
   : 'These records don’t establish 1.0 stats or availability.'));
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
 function isFormerSunsplinterDistribution(record,sample,row) {
  return record.name==='Sunsplinter'&&record.kind==='unique'&&record.slot==='Shield'&&record.variant==='regular'&&
   sample?.kind==='ggg_patch_comparison'&&sample.name===record.name&&sample.variant===record.variant&&
   sample.source==='https://pathofexile2.com/community/post/683#:~:text=Sunsplinter'&&
   row?.field==='former_random_elemental_skill_levels'&&row.unit==='levels'&&
   Array.isArray(row.value)&&row.value.length===3&&row.value.every((v,i)=>v===[3,2,1][i]);
 }
 function renderBeforeComparisons(record, sample) {
  if(record.kind!=='unique'||record.variant!=='regular'||sample?.kind!=='ggg_patch_comparison'||
     sample.name!==record.name||sample.variant!==record.variant||!Array.isArray(sample.rows)||
     typeof sample.source!=='string'||!/^https:\/\/pathofexile2\.com\/community\/post\/683#:~:text=[^#]+$/.test(sample.source))return null;
  const details=document.createElement('details'), list=document.createElement('dl');
  details.dataset.itemBeforeComparison='';
  for(const row of sample.rows) {
   const values=Array.isArray(row?.value)?row.value:[row?.value];
   const distribution=isFormerSunsplinterDistribution(record,sample,row);
   if((row?.field==='former_random_elemental_skill_levels'&&!distribution)||
      (!distribution&&(values.length<1||values.length>2||values[0]>values.at(-1)))||!values.every(Number.isFinite)||
      typeof row.label!=='string'||typeof row.unit!=='string'||typeof row.scope!=='string')return null;
   const value=distribution?values.map(v=>'+'+v).join('/'):values.map(v=>String(v).replace(/^-/,'−')).join('–');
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
 // Show the database's equip gate next to the item name. Do not mix it
 // into attributes from game files or apply base stats to a named Unique.
 function baseReference(row,record,ref,mountedDamageSplit){
  if(!ref||row.historical_identity||row.filter_statuses?.includes('removed')||
     row.variant!==record.variant||row.name!==ref.name||record.name!==ref.name||row.slot!==ref.slot||record.slot!==ref.slot)return [];
  const currentChieftain=isChieftainSword(row)&&isChieftainSword(record,row.id)&&row.filter_statuses?.includes('renamed')&&
   ref.level===47&&ref.range===1.6&&ref.url==='https://poe2db.tw/us/Two_Hand_Swords#:~:text=Chieftain%20Sword';
  if(!currentChieftain&&(row.kind!=='base'||record.kind!=='base'))return [];
  const lines=[];
  const add=(parts,url)=>{
   if(!parts.length)return;
   const host=new URL(url).hostname;
   const caption={'poe2db.tw':'PoE2DB','www.poe2way.com':'PoE2Way','vaal.tools':'Vaal Tools'}[host];
   if(!caption||!url.startsWith('https://'))return;
   const p=create('p',parts.join(' · ')),a=create('a',caption+' ↗');
   p.dataset.baseReference='';a.href=url;a.target='_blank';a.rel='noopener noreferrer';
   p.append(' · ',a);lines.push(p);return p;
  };
  const parts=[];
  if(ref.level){
   const level='Requires level '+ref.level;
   if(ref.level_url)add([level],ref.level_url);
   else parts.push(level);
  }
  if(['Gloves','Helmet','Boots','Bow'].includes(ref.slot)&&ref.equip_attributes){
   for(const label of ['Strength','Dexterity','Intelligence']){
    const value=ref.equip_attributes[label];
    if(Number.isInteger(value)&&value>0)parts.push(value+' '+label);
   }
  }
  if(ref.level_by_evasion)parts.push(...Object.entries(ref.level_by_evasion).map(([evasion,level])=>evasion+' Evasion: level '+level));
  if(ref.range)parts.push('Weapon range: '+ref.range+' m');
  if(ref.penalty)parts.push('Base movement penalty: '+ref.penalty+'%');
  const exactConversions={
   'base:striking-spear:regular':['Spear','Lightning'],
   'base:temple-spear:regular':['Spear','Lightning'],
   'base:arsonist-s-trap:regular':['Trap','Fire'],
   'base:brazier-trap:regular':['Trap','Fire'],
   'base:conduit-trap:regular':['Trap','Lightning'],
   'base:voltaic-trap:regular':['Trap','Lightning'],
  };
  const conversion=Object.hasOwn(exactConversions,row.id)&&exactConversions[row.id];
  const splitCovered=conversion&&ref.slot===conversion[0]&&row.variant==='regular'&&ref.split&&
   Object.keys(ref.split).length===2&&['Physical',conversion[1]].every((type,i)=>{
    const line=mountedDamageSplit?.querySelectorAll('dl > *');
    return line?.length===4&&line[i*2].textContent==='Base '+type+' damage'&&
     Array.isArray(ref.split[type])&&line[i*2+1].textContent===ref.split[type].join('–');
   });
  if(ref.split&&!splitCovered){
   const infernal=row.id==='base:infernal-crossbow:regular'&&row.variant==='regular'&&ref.slot==='Crossbow'&&
    ref.url==='https://poe2db.tw/us/Crossbows#:~:text=Infernal%20Crossbow';
   const label=infernal?'Calculated damage split: ':'Base damage: ';
   parts.push(label+Object.entries(ref.split).map(([type,pair])=>pair.join('–')+' '+type).join(' + '));
  }
  const convertedSword={
   'base:charred-shortsword:regular':'Charred%20Shortsword',
   'base:molten-shortsword:regular':'Molten%20Shortsword',
  };
  const fireAnchor=Object.hasOwn(convertedSword,row.id)&&convertedSword[row.id];
  if(fireAnchor&&row.variant==='regular'&&ref.slot==='One Hand Sword'&&Object.keys(ref.split||{}).length===2&&
     Array.isArray(ref.split.Physical)&&Array.isArray(ref.split.Fire)&&
     ref.url==='https://poe2db.tw/us/One_Hand_Swords#:~:text='+fireAnchor)
   parts.push('30% of this weapon’s base damage is Fire');
  add(parts,ref.url);
  if(row.id==='base:featherweight-boots:regular'&&row.kind==='base'&&record.kind==='base'&&
     row.variant==='regular'&&record.variant==='regular'&&row.name==='Featherweight Boots'&&
     ref.name===row.name&&row.slot==='Boots'&&ref.slot===row.slot&&ref.level===1&&
     ref.level_url==='https://www.poe2way.com/db/item/featherweight-boots/en'&&
     ref.no_listed_base_defence===true&&ref.defence_url==='https://vaal.tools/items/boots_featherweight_boots/'){
   const note=create('p','No built-in defence value is listed for this base before modifiers. ');
   const link=create('a','1.0.1 base data ↗');
   link.href=ref.defence_url;link.target='_blank';link.rel='noopener noreferrer';
   note.dataset.itemFeatherweightDefence='';note.append(link);lines.push(note);
  }
  const fireCrossbows={
   'base:blackfire-crossbow:regular':['Blackfire%20Crossbow','blackfire'],
   'base:infernal-crossbow:regular':['Infernal%20Crossbow','infernal'],
  };
  const fireCrossbow=Object.hasOwn(fireCrossbows,row.id)&&fireCrossbows[row.id];
  if(fireCrossbow&&row.kind==='base'&&record.kind==='base'&&row.variant==='regular'&&ref.slot==='Crossbow'&&
     ref.url==='https://poe2db.tw/us/Crossbows#:~:text='+fireCrossbow[0])
   add(['35% of this weapon’s base damage is Fire'],
    'https://vaal.tools/items/crossbow_'+fireCrossbow[1]+'_crossbow/');
  if(row.id==='base:voltfang-talisman:regular'&&row.kind==='base'&&record.kind==='base'&&row.variant==='regular'&&ref.slot==='Talisman'&&
     ref.url==='https://poe2db.tw/us/Talismans#:~:text=Voltfang%20Talisman'&&
     ref.split?.Physical?.join(',')==='17.5,99.4'&&ref.split?.Lightning?.join(',')==='7.5,42.6')
   add(['30% of this weapon’s base damage is Lightning'],
    'https://vaal.tools/items/talisman_voltfang_talisman/');
  const lightningDaggers={
   'base:charged-dirk:regular':['Charged Dirk','Charged_Dirk','9.1,49.7','3.9,21.3'],
   'base:storm-dagger:regular':['Storm Dagger','Storm_Dagger','10.5,60.2','4.5,25.8']
  };
  const lightningDagger=Object.hasOwn(lightningDaggers,row.id)&&lightningDaggers[row.id];
  if(lightningDagger&&row.kind==='base'&&record.kind==='base'&&row.variant==='regular'&&record.variant==='regular'&&
     row.slot==='Dagger'&&record.slot==='Dagger'&&ref.slot==='Dagger'&&!row.historical_identity){
   const [name,slug,physical,lightning]=lightningDagger;
   if(row.name===name&&record.name===name&&ref.url==='https://poe2db.tw/us/Daggers#:~:text='+encodeURIComponent(name)&&
      ref.split?.Physical?.join(',')===physical&&ref.split?.Lightning?.join(',')===lightning)
    add(['30% of this weapon’s base damage is Lightning'],'https://poe2db.tw/us/'+slug);
  }
  // Current 1.0.1 exact regular base rows, raw hidden damage-composition mods
  // 1865 (50% Fire) and 1911 (25% Cold), corroborated by exact PoE2DB metadata.
  const regularComposition=Object.freeze({"base:smithing-hammer:regular":["Smithing Hammer","One Hand Mace","One_Hand_Maces","one_hand_mace_smithing_hammer",2066,1865,"FourOneHandMace2","Fire",50,"5.5,9","5.5,9"],"base:calescent-hammer:regular":["Calescent Hammer","One Hand Mace","One_Hand_Maces","one_hand_mace_calescent_hammer",2784,1865,"FourOneHandMace2Cruel","Fire",50,"23,38.5","23,38.5"],"base:molten-hammer:regular":["Molten Hammer","One Hand Mace","One_Hand_Maces","one_hand_mace_molten_hammer",3637,1865,"FourOneHandMace2Endgame","Fire",50,"37,61.5","37,61.5"],"base:crone-knife:regular":["Crone Knife","Dagger","Daggers","dagger_crone_knife",2125,1911,"FourDagger2","Cold",25,"4.5,9.75","1.5,3.25"],"base:hexed-blade:regular":["Hexed Blade","Dagger","Daggers","dagger_hexed_blade",2137,1911,"FourDagger2Endgame","Cold",25,"20.25,42","6.75,14"]});
  const composition=Object.hasOwn(regularComposition,row.id)&&regularComposition[row.id];
  if(composition&&row.kind==='base'&&record.kind==='base'&&row.variant==='regular'&&record.variant==='regular'&&
     !row.historical_identity&&!row.renamed_to&&!row.withdrawn_filter_notice&&!row.filter_statuses?.includes('removed')){
   const [name,slot,group,slug,rawId,modId,metadata,element,pct,physical,elemental]=composition;
   if(row.name===name&&record.name===name&&ref.name===name&&row.slot===slot&&record.slot===slot&&ref.slot===slot&&
      ref.url==='https://poe2db.tw/us/'+group+'#:~:text='+encodeURIComponent(name)&&
      Object.keys(ref.split||{}).length===2&&Array.isArray(ref.split.Physical)&&Array.isArray(ref.split[element])&&
      ref.split.Physical.join(',')===physical&&ref.split[element].join(',')===elemental){
    const note=add([pct===50?'Half of this weapon’s base damage is Fire':'25% of this weapon’s base damage is Cold'],
     'https://vaal.tools/items/'+slug+'/');
    if(note){
     note.dataset.baseReferenceComposition=row.id;
     note.dataset.baseRawId=String(rawId);note.dataset.baseRawModId=String(modId);note.dataset.baseRawMetadata=metadata;
     const db=create('a','PoE2DB ↗');db.href='https://poe2db.tw/us/'+name.replaceAll(' ','_');
     db.target='_blank';db.rel='noopener noreferrer';note.append(' · ',db);
    }
   }
  }
  if(row.id==='base:winged-spear:runeforged'&&row.kind==='base'&&record.kind==='base'&&row.variant==='runeforged'&&ref.slot==='Spear'&&
     ref.url==='https://poe2db.tw/us/Spears#:~:text=Runeforged%20Winged%20Spear'&&
     record.fields?.attacks_per_second?.source==='ggg-1-0-runeforged-winged-spear-base_attacks_per_second')
   add(['100% of this weapon’s base damage is Lightning'],
    'https://poe2db.tw/us/Runeforged_Winged_Spear');
  const forgedMaceRatios={
   'base:slim-mace:runeforged':['Runeforged_Slim_Mace','One Hand Mace','One_Hand_Maces','runeforged',50,'Cold'],
   'base:studded-greatclub:runeforged':['Runeforged_Studded_Greatclub','Two Hand Mace','Two_Hand_Maces','runeforged',75,'Lightning'],
   'base:studded-greatclub:runemastered':['Runemastered_Studded_Greatclub','Two Hand Mace','Two_Hand_Maces','runemastered',75,'Lightning'],
  };
  const maceRatio=Object.hasOwn(forgedMaceRatios,row.id)&&forgedMaceRatios[row.id];
  if(maceRatio&&row.kind==='base'&&record.kind==='base'){
   const [slug,slot,group,stage,pct,element]=maceRatio;
   if(ref.slot===slot&&row.variant===stage&&Object.keys(ref.split||{}).length===2&&
      Array.isArray(ref.split.Physical)&&Array.isArray(ref.split[element])&&
      ref.url==='https://poe2db.tw/us/'+group+'#:~:text='+slug.replaceAll('_','%20'))
    add([pct+'% of this weapon’s base Physical damage is converted to '+element],
     'https://poe2db.tw/us/'+slug);
  }
  if(ref.upgrade&&(record.variant==='runeforged'||record.variant==='runemastered')){
   const mastered=record.variant==='runemastered';
   const input=(mastered?'Runeforged ':'')+record.name;
   const output=(mastered?'Runemastered ':'Runeforged ')+record.name;
   add(['Unique upgrade: '+ref.upgrade.unique+' ('+input+') + '+ref.upgrade.materials],
    'https://poe2db.tw/us/Runeforging#:~:text='+encodeURIComponent(output));
  }
  return lines;
 }
 function equipRequirement(record,row){
  const proof=record.equip_requirement;
  if(!proof||row.historical_identity||row.kind!=='base'||record.kind!=='base'||row.slot!=='Sceptre'||record.slot!=='Sceptre'||
     row.variant!=='regular'||record.variant!=='regular'||row.name!==record.name||proof.version!=='1.0.0'||
     !Number.isSafeInteger(proof.level)||proof.level<1||!Array.isArray(proof.variants))return [];
  const slug=record.name.toLowerCase().replaceAll(' ','-');
  const rattling=slug==='rattling-sceptre', shrine=slug==='shrine-sceptre';
  if(row.id!=='base:'+slug+':regular'||proof.variants.length!==(shrine?3:1))return [];
  const expected=rattling?['https://www.poe2way.com/db/item/rattling-sceptre/en']:
    (shrine?['','-2','-3']:['']).map(suffix=>'https://pathofmuffins.com/items/'+slug+suffix);
  if(proof.variants.some((variant,i)=>variant?.url!==expected[i]))return [];
  const p=create('p','Requires level '+proof.level);
  p.dataset.normalEquipRequirement='';
  const labels=shrine?['Fire source ↗','Ice source ↗','Lightning source ↗']:['1.0 source ↗'];
  proof.variants.forEach(({url},i)=>{
   const link=create('a',labels[i]);link.href=url;link.target='_blank';link.rel='noopener noreferrer';p.append(' · ',link);
  });
  if(!rattling||proof.witch_starter_source!=='https://allthings.how/path-of-exile-2-witch-minion-leveling-build/')return [p];
  const context=create('p','Starting as a Witch? Look in the Large Chest by the stream, north of the bend in the Riverbank. ');
  context.dataset.witchStarterSource='';
  const source=create('a','Witch starter route ↗');source.href=proof.witch_starter_source;
  source.target='_blank';source.rel='noopener noreferrer';context.append(source);
  return [p,context];
 }
 function hasUniqueStats(row,lines){
  lines=lines?.filter(([label])=>label!=='How to get it');
  return lines?.length&&row.kind==='unique'&&row.variant==='regular'&&row.reviewed_properties&&!row.historical_identity&&
     (row.change_evidence==='no_documented_change'||(row.id==='unique:mastered-domain:regular'&&row.name==='Mastered Domain'&&row.slot==='Tablet'&&row.change_evidence==='documented_change'))&&lines.every(line=>line[2]==='https://poe2db.tw/us/'+row.name.replaceAll("'","").replaceAll(' ','_'));
 }
 // Same displayed icon on each exact regular card, matched by metadata ID
 // to RePoE 1.0.0.4 (70f3cab9de23ffec9f1f514741074f02380405ab).
 const talismanArtworkCards=Object.freeze({
  "base:alpha-talisman:regular":"Alpha Talisman",
  "base:ashbark-talisman:regular":"Ashbark Talisman",
  "base:changeling-talisman:regular":"Changeling Talisman",
  "base:cinderbark-talisman:regular":"Cinderbark Talisman",
  "base:familial-talisman:regular":"Familial Talisman",
  "base:fang-talisman:regular":"Fang Talisman",
  "base:frenzied-talisman:regular":"Frenzied Talisman",
  "base:fungal-talisman:regular":"Fungal Talisman",
  "base:jade-talisman:regular":"Jade Talisman",
  "base:lumbering-talisman:regular":"Lumbering Talisman",
  "base:maji-talisman:regular":"Maji Talisman",
  "base:nettle-talisman:regular":"Nettle Talisman",
  "base:primal-talisman:regular":"Primal Talisman",
  "base:rabid-talisman:regular":"Rabid Talisman",
  "base:spiny-talisman:regular":"Spiny Talisman",
  "base:thunder-talisman:regular":"Thunder Talisman",
  "base:vicious-talisman:regular":"Vicious Talisman",
  "base:wildwood-talisman:regular":"Wildwood Talisman",
 });
 const correctedBootArtworkCards=Object.freeze({
  "base:bladed-shoes:regular":"Bladed Shoes",
  "base:elaborate-sandals:regular":"Elaborate Sandals",
  "base:embroidered-boots:regular":"Embroidered Boots",
  "base:flexile-sabatons:regular":"Flexile Sabatons",
  "base:gilt-leggings:regular":"Gilt Leggings",
  "base:leatherplate-boots:regular":"Leatherplate Boots",
  "base:monument-greaves:regular":"Monument Greaves",
  "base:pious-leggings:regular":"Pious Leggings",
  "base:studded-sandals:regular":"Studded Sandals",
  "base:velour-shoes:regular":"Velour Shoes",
 });
 const baseItemHref=row=>'https://poe2db.tw/us/'+row.name.replaceAll("'",'').replaceAll(' ','_');
 const baseDefences=lines=>lines?.length&&lines.every(([label])=>['Armour','Evasion','Energy Shield'].includes(label));
 const inventoryProfiles=new Map([
  ['Buckler',['Bucklers','Evasion','Base block chance']],
  ['Crest Shield',['Crest_Shields','Armour','Energy Shield','Base block chance']],
  ['Targe',['Targes','Armour','Evasion','Base block chance']],
  ['Tower Shield',['Tower_Shields','Armour','Base block chance']],
  ['Bow',['Bows','Base physical damage','Base critical hit chance','Attacks per second']],
  ['Crossbow',['Crossbows','Base physical damage','Base critical hit chance','Attacks per second','Reload time']],
 ]);
 const reviewedInventorySource=(row,lines)=>{
  const profile=inventoryProfiles.get(row.slot);
  const labels=lines?.map(([label])=>label);
  if(row.slot==='Bow'&&labels?.at(-1)==='Built-in modifier')labels.pop();
  if(row.slot==='Buckler'&&labels?.length===4&&labels[2]==='Required level'&&labels[3]==='Dexterity required')labels.splice(2);
  const shieldEquip={
   'Crest Shield':['Required level','Strength required','Intelligence required'],
   'Targe':['Required level','Strength required','Dexterity required'],
   'Tower Shield':['Required level','Strength required'],
  }[row.slot];
  if(profile&&shieldEquip&&labels?.length===profile.length-1+shieldEquip.length&&
    shieldEquip.every((label,i)=>label===labels[profile.length-1+i]))labels.splice(profile.length-1);
  return profile&&labels?.length===profile.length-1&&labels.every((label,i)=>label===profile[i+1])?
   'https://poe2db.tw/us/'+profile[0]:null;
 };
 // Exact PoE2DB Focus Type and Icon matched pinned RePoE 1.0.0.4.
 const focusArtworkCards=Object.freeze({
  "base:antler-focus:regular":"Antler Focus",
  "base:crystal-focus:regular":"Crystal Focus",
  "base:druidic-focus:regular":"Druidic Focus",
  "base:engraved-focus:regular":"Engraved Focus",
  "base:jingling-focus:regular":"Jingling Focus",
  "base:leyline-focus:regular":"Leyline Focus",
  "base:plumed-focus:regular":"Plumed Focus",
  "base:runed-focus:regular":"Runed Focus",
  "base:sacred-focus:regular":"Sacred Focus",
  "base:staghorn-focus:regular":"Staghorn Focus",
  "base:tasalian-focus:regular":"Tasalian Focus",
  "base:tonal-focus:regular":"Tonal Focus",
  "base:twig-focus:regular":"Twig Focus",
  "base:voodoo-focus:regular":"Voodoo Focus",
  "base:whorl-focus:regular":"Whorl Focus",
  "base:woven-focus:regular":"Woven Focus",
  "base:wreath-focus:regular":"Wreath Focus",
 });
 // Exact named card Type/Icon match pinned 1.0.0.4 base metadata.
 const casterArtworkCards=new Map([
  ['Wand','Withered Bone Attuned Siphoning Volatile Galvanic Acrid Offering Torture Critical Primordial'],
  ['Staff','Ashen Gelid Voltaic Pyrophyte Chiming Reaping Icicle Roaring Dark Ravenous'],
 ].flatMap(([slot,names])=>names.split(' ').map(prefix=>[
  'base:'+prefix.toLowerCase()+'-'+slot.toLowerCase()+':regular',prefix+' '+slot,
 ])));
 function reviewedBaseArtworkLink(body,row,record,reviewed){
  const talisman=row.slot==='Talisman'&&talismanArtworkCards[row.id]===row.name&&reviewed?.[0]?.[0]==='Base physical damage';
  // Each pinned defence receipt also checks that the source page shows its exact base icon.
  const armour=['Helmet','Gloves','Boots'].includes(row.slot)&&baseDefences(reviewed);
  const inventory=reviewedInventorySource(row,reviewed);
  const focusLabels=row.id==='base:twig-focus:regular'?['Energy Shield']:['Energy Shield','Required level','Intelligence required'];
  const focus=row.slot==='Focus'&&focusArtworkCards[row.id]===row.name&&
   reviewed?.length===focusLabels.length&&reviewed.every(([label],i)=>label===focusLabels[i]);
  const caster=['Wand','Staff'].includes(row.slot)&&casterArtworkCards.get(row.id)===row.name&&
   row.name.endsWith(' '+row.slot)&&reviewed?.at(-1)?.[0]==='Granted skill';
  const mace=row.slot==='One Hand Mace'&&reviewed?.[0]?.[0]==='Base physical damage'&&
   (row.id==='base:wooden-club:regular'&&row.name==='Wooden Club'||
    row.id==='base:kalguuran-forgehammer:regular'&&row.name==='Kalguuran Forgehammer');
  if(!(talisman||armour||inventory||focus||caster||mace)||record.name!==row.name||
     row.kind!=='base'||record.kind!=='base'||record.slot!==row.slot||
     row.variant!=='regular'||record.variant!=='regular'||row.historical_identity||record.identity_evidence||
     row.withdrawn_filter_notice||record.withdrawn_filter_notice||row.renamed_to||record.renamed_to||
     record.filter_notices?.some(note=>note.type==='removed'))return null;
  const href=baseItemHref(row);
  if(!reviewed.every(line=>line[2]===href))return null;
  const link=body.querySelector(inventory?'[data-reviewed-base-art]':'[data-reviewed-properties] h4 a');
  if(link?.href!==href)return null;
  if(!inventory)link.textContent=row.name+' stats and artwork on PoE2DB ↗';
  return link;
 }
 function appendNamedSocketBound(drawer,envelope,row,reviewed){
  const origins={
   'socketable:legacy-of-adonia-s-ego:regular':["Legacy of Adonia's Ego",'Wand'],
   'socketable:legacy-of-aegis-aurora:regular':['Legacy of Aegis Aurora','Shield'],
   'socketable:legacy-of-alkem-eira:regular':['Legacy of Alkem Eira','Shield'],
   'socketable:legacy-of-amor-mandragora:regular':['Legacy of Amor Mandragora','Talisman'],
   'socketable:legacy-of-ashrend:regular':['Legacy of Ashrend','Body Armour'],
   'socketable:legacy-of-blackbraid:regular':['Legacy of Blackbraid','Body Armour'],
   'socketable:legacy-of-bluetongue:regular':['Legacy of Bluetongue','One-Handed Sword'],
   'socketable:legacy-of-brain-rattler:regular':['Legacy of Brain Rattler','Two-Handed Mace'],
   "socketable:legacy-of-bramblejack:regular":["Legacy of Bramblejack", "Body Armour"],
   "socketable:legacy-of-briarpatch:regular":["Legacy of Briarpatch", "Boots"],
   "socketable:legacy-of-briskwrap:regular":["Legacy of Briskwrap", "Body Armour"],
   "socketable:legacy-of-brynhand-s-mark:regular":["Legacy of Brynhand's Mark", "One-Handed Mace"],
   "socketable:legacy-of-bushwhack:regular":["Legacy of Bushwhack", "Boots"],
   "socketable:legacy-of-candlemaker:regular":["Legacy of Candlemaker", "Gloves"],
   "socketable:legacy-of-chernobog-s-pillar:regular":["Legacy of Chernobog's Pillar", "Shield"],
   "socketable:legacy-of-crown-of-thorns:regular":["Legacy of Crown of Thorns", "Helmet"],
   "socketable:legacy-of-cursecarver:regular":["Legacy of Cursecarver", "Wand"],
   "socketable:legacy-of-deathblow:regular":["Legacy of Deathblow", "Gloves"],
   "socketable:legacy-of-deidbell:regular":["Legacy of Deidbell", "Helmet"],
   "socketable:legacy-of-dionadair:regular":["Legacy of Dionadair", "Shield"],
   "socketable:legacy-of-duality:regular":["Legacy of Duality", "Quarterstaff"],
   "socketable:legacy-of-dunkelhalt:regular":["Legacy of Dunkelhalt", "Buckler"],
   "socketable:legacy-of-dusk-vigil:regular":["Legacy of Dusk Vigil", "Staff"],
   "socketable:legacy-of-erian-s-cobble:regular":["Legacy of Erian's Cobble", "Helmet"],
   "socketable:legacy-of-ervig-s-cane:regular":["Legacy of Ervig's Cane", "Staff", "Augment"],
   "socketable:legacy-of-gatecrasher:regular":["Legacy of Gatecrasher", "Crossbow", "Augment"],
   "socketable:legacy-of-greentusk:regular":["Legacy of Greentusk", "One-Handed Sword", "Augment"],
   "socketable:legacy-of-horns-of-brynden:regular":["Legacy of Horns of Brynden", "Helmet", "Augment"],
   "socketable:legacy-of-ezomyte-peak:regular":["Legacy of Ezomyte Peak", "Helmet", "Rune"],
   "socketable:legacy-of-facebreaker:regular":["Legacy of Facebreaker", "Gloves", "Rune"],
   "socketable:legacy-of-foxshade:regular":["Legacy of Foxshade", "Body Armour", "Rune"],
   "socketable:legacy-of-greymake:regular":["Legacy of Greymake", "Helmet", "Rune"],
   "socketable:legacy-of-hrimnor-s-hymn:regular":["Legacy of Hrimnor's Hymn", "Two-Handed Mace", "Rune"],
   "socketable:legacy-of-ironbound:regular":["Legacy of Ironbound", "Bow", "Rune"],
   "socketable:legacy-of-keeper-of-the-arc:regular":["Legacy of Keeper of the Arc", "Helmet", "Rune"],
   "socketable:legacy-of-legionstride:regular":["Legacy of Legionstride", "Boots", "Rune"],
   "socketable:legacy-of-mj-lner:regular":["Legacy of Mj\u00f6lner", "One-Handed Mace", "Rune"],
   "socketable:legacy-of-northpaw:regular":["Legacy of Northpaw", "Gloves", "Rune"],
   "socketable:legacy-of-oaksworn:regular":["Legacy of Oaksworn", "Shield", "Rune"],
   "socketable:legacy-of-obern-s-bastion:regular":["Legacy of Obern's Bastion", "Boots", "Rune"],
   "socketable:legacy-of-redbeak:regular":["Legacy of Redbeak", "One-Handed Sword", "Augment"],
   "socketable:legacy-of-seske-s-spoon:regular":["Legacy of Seske's Spoon", "Dagger", "Augment"],
   "socketable:legacy-of-shiversting:regular":["Legacy of Shiversting", "Two-Handed Sword", "Augment"],
   "socketable:legacy-of-the-fallen-formation:regular":["Legacy of The Fallen Formation", "Body Armour", "Augment"],
   "socketable:legacy-of-olrovasara:regular":["Legacy of Olrovasara", "One-Handed Mace", "Rune"],
   "socketable:legacy-of-quill-rain:regular":["Legacy of Quill Rain", "Bow", "Rune"],
   "socketable:legacy-of-rondel-de-ezo:regular":["Legacy of Rondel de Ezo", "Buckler", "Rune"],
   "socketable:legacy-of-runeseeker-s-call:regular":["Legacy of Runeseeker's Call", "Wand", "Rune"],
   "socketable:legacy-of-serle-s-grit:regular":["Legacy of Serle's Grit", "One-Handed Mace", "Rune"],
   "socketable:legacy-of-starkonja-s-head:regular":["Legacy of Starkonja's Head", "Helmet", "Rune"],
   "socketable:legacy-of-svalinn:regular":["Legacy of Svalinn", "Shield", "Rune"],
   "socketable:legacy-of-the-knight-errant:regular":["Legacy of The Knight-errant", "Boots", "Rune"],
   "socketable:legacy-of-the-sentry:regular":["Legacy of The Sentry", "Quarterstaff", "Rune"],
   "socketable:legacy-of-the-vile-knight:regular":["Legacy of The Vile Knight", "Helmet", "Rune"],
   "socketable:legacy-of-trampletoe:regular":["Legacy of Trampletoe", "Boots", "Rune"],
   "socketable:legacy-of-trenchtimbre:regular":["Legacy of Trenchtimbre", "One-Handed Mace", "Rune"],
   "socketable:legacy-of-twisted-empyrean:regular":["Legacy of Twisted Empyrean", "Two-Handed Mace", "Rune"],
   "socketable:legacy-of-wings-of-caelyn:regular":["Legacy of Wings of Caelyn", "Helmet", "Rune"],
   "socketable:legacy-of-winter-s-bite:regular":["Legacy of Winter's Bite", "Dagger", "Augment"],
   "socketable:legacy-of-wulfsbane:regular":["Legacy of Wulfsbane", "Shield", "Rune"]
  };
  const exact=origins[row.id],record=envelope.record;
  const expectedSlot=exact?.[2]||(['socketable:legacy-of-aegis-aurora:regular','socketable:legacy-of-bluetongue:regular'].includes(row.id)?'Augment':'Rune');
  if(!exact||envelope.id!==row.id||row.historical_identity||
     ![row,record].every(x=>x.name===exact[0]&&x.kind==='socketable'&&x.slot===expectedSlot&&x.variant==='regular')||
     ![['Required level','65'],['Aldur’s Legacy limit','1']].every(([label,value])=>
       reviewed?.some(([k,v,src])=>k===label&&v===value&&src==='steam-27351993'))||
     !reviewed.some(([k,v,src])=>k===exact[1]+' · Bonded'&&v&&src==='steam-27351993'))return;
  const note=create('p','Socket-bound: permanently fills the Augment Socket. You can’t remove, replace, or extract it. ');
  note.dataset.namedAldurSocketBound='';
  for(const [label,href] of [['Exact named augment ↗','https://poe2db.tw/us/Aldurs_Legacy#:~:text='+encodeURIComponent(exact[0]).replaceAll("'",'%27')],
    ['Socket-bound definition ↗','https://poe2db.tw/Socket-bound_Augments']]){
   const source=create('a',label);source.href=href;source.target='_blank';source.rel='noopener noreferrer';note.append(source,' ');
  }
  drawer.prepend(note);
 }
 const namedReplaceableIdols={
  'socketable:panther-idol:regular':['Panther Idol','panther_idol'],
  'socketable:hawk-idol:regular':['Hawk Idol','hawk_idol'],
  'socketable:stoat-idol:regular':['Stoat Idol','stoat_idol'],
  'socketable:idol-of-sirrius:regular':['Idol of Sirrius','idol_of_sirrius'],
  'socketable:idol-of-thruldana:regular':['Idol of Thruldana','idol_of_thruldana'],
  'socketable:idol-of-grold:regular':['Idol of Grold','idol_of_grold'],
  'socketable:idol-of-eeshta:regular':['Idol of Eeshta','idol_of_eeshta'],
 };
 function namedIdolReplaceability(envelope,row,reviewed){
  const exact=Object.hasOwn(namedReplaceableIdols,row.id)&&namedReplaceableIdols[row.id];
  if(!exact||envelope.id!==row.id||row.historical_identity||
   ![row,envelope.record].every(x=>x.kind==='socketable'&&x.variant==='regular'&&x.slot==='Idol'&&x.name===exact[0])||
   reviewed?.filter(([k,v,s])=>k==='Socket-bound'&&v==='No'&&s==='steam-27351993').length!==1)return reviewed;
  return reviewed.map(line=>line[0]==='Socket-bound'&&line[1]==='No'&&line[2]==='steam-27351993'?
    ['After socketing','You can replace it with another Augment, but you can’t get it back.','https://vaal.tools/currency/'+exact[1]+'/']:line);
 }
 function exactOxIdolTargets(envelope,row,reviewed){
  const source='https://vaal.tools/currency/ox_idol/',record=envelope.record;
  const shield=label=>label==='Shield'||label==='Shield · Bonded';
  const exact=[['Shield','15% increased Block chance'],['Shield · Bonded','15% chance for Damage of Enemies Hitting you to be Unlucky']];
  if(row.id!=='socketable:ox-idol:regular'||envelope.id!==row.id||row.historical_identity||
     ![row,record].every(x=>x.name==='Ox Idol'&&x.kind==='socketable'&&x.slot==='Idol'&&x.variant==='regular')||
     reviewed?.filter(([label])=>shield(label)).length!==2||
     !exact.every(([label,text])=>reviewed.some(([k,v,src])=>k===label&&v===text&&src==='steam-27351993')))return reviewed;
  const named='Buckler, Crest Shield, Targe or Tower Shield';
  return reviewed.map(([label,text,src])=>label==='Shield'?[named,text,source]:label==='Shield · Bonded'?[named+' · Bonded',text,source]:[label,text,src]);
 }
 function currentAncientRuneRules(envelope,row,reviewed){
  const retaliation=row.id==='socketable:ancient-rune-of-retaliation:regular'&&envelope.id===row.id&&
   !row.historical_identity&&[row,envelope.record].every(x=>x.name==='Ancient Rune of Retaliation'&&x.kind==='socketable'&&x.slot==='Rune'&&x.variant==='regular');
  if(retaliation&&[['Shield','8% increased Attack Speed if you have Blocked Recently'],['Shield · Bonded','+3% to maximum Block chance']].every(([label,text])=>
    reviewed?.filter(([k,v,src])=>k===label&&v===text&&src==='steam-27351993').length===1)){
   const target='Buckler, Crest Shield, Targe or Tower Shield',source='https://vaal.tools/currency/ancient_rune_of_retaliation/';
   return reviewed.map(([label,text,src])=>label==='Shield'?[target,text,source]:label==='Shield · Bonded'?[target+' · Bonded',text,source]:[label,text,src]);
  }
  const rules={
   'socketable:ancient-rune-of-mechanism:regular':['Ancient Rune of Mechanism','ancient_rune_of_mechanism','Traps','Traps','Ancient_Rune_of_Mechanism',
    '15% Surpassing chance to Rearm.','20% increased Impale Magnitude.'],
   'socketable:ancient-rune-of-blades:regular':['Ancient Rune of Blades','ancient_rune_of_blades','Sword','One-Handed Sword or Two-Handed Sword','Ancient_Rune_of_Blades',
    '20% reduced Movement Speed Penalty while Readied.','Sword Skills used from Ready Stance have a 10% chance to be Echoed.'],
   'socketable:ancient-rune-of-extraction:regular':['Ancient Rune of Extraction','ancient_rune_of_extraction','Daggers','Daggers','Ancient_Rune_of_Extraction',
    '30% Surpassing chance to extract an additional Impale.','Break 30% increased Armour.']
  }[row.id];
  if(!rules||envelope.id!==row.id||row.historical_identity)return reviewed;
  const [name,slug,oldTarget,target,db,main,bonded]=rules;
  const source='https://poe2db.tw/us/'+db;
  if(![row,envelope.record].every(x=>x.name===name&&x.kind==='socketable'&&x.slot==='Rune'&&x.variant==='regular')||
     reviewed?.length!==2||![[oldTarget,main],[oldTarget+' · Bonded',bonded]].every(([label,text])=>
      reviewed.some(([k,v,src])=>k===label&&v===text&&src===source)))return reviewed;
  const vaal='https://vaal.tools/currency/'+slug+'/';
  return [[target,main,source],[target+' · Bonded',bonded,source],
   ['Required level','30',vaal],['Limit','1',vaal],['Inventory stack limit','10',vaal],
   ['Socketed rune','You can replace it, but you can’t get it back.',vaal]];
 }
 function currentSoulCoreTargetNotes(envelope,row,reviewed){
  const maps={
   'socketable:hayoxi-s-soul-core-of-heatproofing:regular':["Hayoxi's Soul Core of Heatproofing",'hayoxi_s_soul_core_of_heatproofing','Helmet',['+40% of Armour also applies to Cold Damage']],
   'socketable:quipolatl-s-soul-core-of-flow:regular':["Quipolatl's Soul Core of Flow",'quipolatl_s_soul_core_of_flow','Helmet',['8% increased Cooldown Recovery Rate','8% increased Skill Effect Duration']],
   'socketable:tacati-s-soul-core-of-affliction:regular':["Tacati's Soul Core of Affliction",'tacati_s_soul_core_of_affliction','Helmet',['Enemies you Curse have -5% to Chaos Resistance']],
   'socketable:soul-core-of-azcapa:regular':['Soul Core of Azcapa','soul_core_of_azcapa','Gloves',['10% increased Quantity of Gold Dropped by Slain Enemies']],
   'socketable:topotante-s-soul-core-of-dampening:regular':["Topotante's Soul Core of Dampening",'topotante_s_soul_core_of_dampening','Gloves',['+40% of Armour also applies to Fire Damage']],
   'socketable:zalatl-s-soul-core-of-insulation:regular':["Zalatl's Soul Core of Insulation",'zalatl_s_soul_core_of_insulation','Boots',['+40% of Armour also applies to Lightning Damage']]
  };
  const extra={
   'socketable:soul-core-of-quipolatl:regular':['Soul Core of Quipolatl','soul_core_of_quipolatl',[
    ['Boots',['15% reduced Slowing Potency of Debuffs on You']]]],
   'socketable:tzamoto-s-soul-core-of-ferocity:regular':["Tzamoto's Soul Core of Ferocity",'tzamoto_s_soul_core_of_ferocity',[
    ['Helmet',['+4 to Maximum Rage']]]],
   'socketable:citaqualotl-s-thesis:regular':["Citaqualotl's Thesis",'citaqualotl_s_thesis',[
    ['Boots',['Sacrifice 10% of maximum Life to gain that much Guard when you Dodge Roll']],
    ['Gloves',['One of your Persistent Minions revives when an Offering expires']]]],
   'socketable:guatelitzi-s-thesis:regular':["Guatelitzi's Thesis",'guatelitzi_s_thesis',[
    ['Helmet',['Gain Armour equal to 35% of Life Lost from Hits in the past 8 seconds']],
    ['Boots',['Lose 5% of maximum Life per second while Sprinting','25% increased Movement Speed while Sprinting']]]],
   'socketable:jiquani-s-thesis:regular':["Jiquani's Thesis",'jiquani_s_thesis',[
    ['Helmet',['+1 to maximum Mana per 3 Item Armour on Equipped Helmet']],
    ['Boots',['Increases and Reductions to Movement Speed also apply to Energy Shield Recharge Rate']],
    ['Gloves',['Energy Shield Recharge starts after spending a total of 2000 Mana, no more than once every 2 seconds']]]],
   'socketable:quipolatl-s-thesis:regular':["Quipolatl's Thesis",'quipolatl_s_thesis',[
    ['Helmet',['A random Skill that requires Glory generates 50% of its maximum Glory when your Marks Activate']],
    ['Gloves',['Your Energy Shield Recharge starts when your Minions are Revived by the timer']]]]
  }[row.id];
  const seed=maps[row.id];
  const rule=extra||(seed&&[seed[0],seed[1],[seed.slice(2)]]),record=envelope.record;
  if(!rule||envelope.id!==row.id||row.historical_identity||
     ![row,record].every(x=>x.name===rule[0]&&x.kind==='socketable'&&x.slot==='Soul Core'&&x.variant==='regular'))return [];
  const [,slug,roles]=rule;
  if(!roles.every(([target,values])=>values.every(value=>
     reviewed.filter(([key,text,src])=>key===target&&text===value&&src==='steam-27351993').length===1)))return [];
  const jewellery={
   Helmet:['Corona Amulet','Corona_Amulet'],
   Boots:['Stalking Belt','Stalking_Belt'],
   Gloves:['Grasping Ring','Grasping_Ring']
  };
  return [...new Set(roles.map(([target])=>target))].map(target=>{
   const [name,slug]=jewellery[target];
   const note=create('p');
   note.dataset.soulCoreBonusException=target;
   const source=create('a',name);
   source.href='https://poe2db.tw/us/'+slug;
   source.target='_blank';source.rel='noopener noreferrer';
   note.append(source,' applies socketed bonuses as though it were '+(target==='Helmet'?'a ':'')+target+'.');
   return note;
  });
 }
 function appendJiquaniUsageLimit(drawer,envelope,row,reviewed){
  const scoped={
   'abundance':['Abundance','Plant Skill Gems'],'automation':['Automation','Totem Skill Gems'],
   'malediction':['Malediction','Curse Skills'],'munitions':['Munitions','Grenade Skill Gems'],
   'quaking':['Quaking','Slam Skill Gems'],'radiance':['Radiance','Herald Skill Gems'],
   'rallying':['Rallying','Warcry Skill Gems'],'rippling':['Rippling','Nova Skill Gems']
  };
  const match=/^socketable:jiquani-s-soul-core-of-([a-z]+):regular$/.exec(row.id);
  const exact=match&&scoped[match[1]],record=envelope.record;
  if(!exact||envelope.id!==row.id||row.historical_identity||
     ![row,record].every(x=>x.name==="Jiquani's Soul Core of "+exact[0]&&x.kind==='socketable'&&x.slot==='Soul Core'&&x.variant==='regular')||
     !reviewed?.some(([k,v,src])=>k==='Martial or Caster Weapon'&&v==='+1 to Level of all '+exact[1]+'.'&&
       src==='https://poe2db.tw/us/Jiquanis_Soul_Core_of_'+exact[0]))return;
  const note=create('p','Limited to: 1 · ');note.dataset.jiquaniUsageLimit='';
  const source=create('a','Named Soul Core data ↗');
  source.href='https://vaal.tools/crafting/?tab=soulcores#:~:text='+encodeURIComponent(row.name).replaceAll("'",'%27');
  source.target='_blank';source.rel='noopener noreferrer';note.append(source);drawer.prepend(note);
 }
 function appendCurrentSocketEffects(drawer,envelope,row) {
  const {record,range_observations:ranges}=envelope;
  const current=ranges?.current_socket_effects;
  const source='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/augments.json';
  if(!current||row.historical_identity||row.kind!=='socketable'||record.kind!=='socketable'||
     row.slot!=='Rune'||record.slot!=='Rune'||row.variant!=='regular'||record.variant!=='regular'||
     row.name!==record.name||ranges.name!==row.name||ranges.variant!==row.variant||
     current.build!=='1.0.0.4'||current.source!==source||!Array.isArray(current.effects)||!current.effects.length)return;
  const scope=create('div'), heading=create('h4','More 1.0 socket effects'), list=create('dl');
  const href=create('a','Source ↗');
  scope.dataset.itemCurrentSocketEffects='';
  href.href=source;href.target='_blank';href.rel='noopener noreferrer';
  heading.append(' · ',href);
  for(const effect of current.effects){
   if(!Array.isArray(effect)||effect.length!==3)return;
   const [target,mode,value]=effect;
   if(!['Armour','Martial Weapon','Wand or Staff'].includes(target)||!['ordinary','bonded'].includes(mode)||
      typeof value!=='string'||!value.trim())return;
   list.append(create('dt',target+(mode==='bonded'?' · Bonded':'')),create('dd',value));
  }
  scope.append(heading,list);drawer.append(scope);
 }
 function namedRingImplicitWitness(envelope,row,lines){
  const d={
   'unique:doedre-s-damning:regular':["Doedre's Damning",'Maximum Mana','+20–30','Doedres_Damning','doedre_s_damning','Lazuli_Ring'],
   'unique:evergrasping-ring:regular':['Evergrasping Ring','Cast Speed','7–10% increased','Evergrasping_Ring','evergrasping_ring','Pearl_Ring'],
   'unique:heartbound-loop:regular':['Heartbound Loop','Cast Speed','7–10% increased','Heartbound_Loop','heartbound_loop','Pearl_Ring'],
   'unique:gifts-from-above:regular':['Gifts from Above','All Elemental Resistances','+7–10%','Gifts_from_Above','gifts_from_above','Prismatic_Ring'],
  }[row.id];
  const record=envelope.record;
  if(!d||envelope.id!==row.id||row.name!==d[0]||record.name!==d[0]||row.slot!=='Ring'||record.slot!=='Ring'||
     row.kind!=='unique'||record.kind!=='unique'||row.variant!=='regular'||record.variant!=='regular'||row.historical_identity||
     record.renamed_to||!lines?.length)return null;
  const [,label,value,slug,vaal,base]=d,source='https://poe2db.tw/us/'+slug;
  if(lines.filter(([a,b,c])=>a===label&&b===value&&c===source).length!==1)return null;
  if(row.id!=='unique:doedre-s-damning:regular'&&(envelope.current_accessory_base?.base!==base.replaceAll('_',' ')||
     envelope.current_accessory_base?.source!=='https://vaal.tools/uniques/'+vaal+'/'))return null;
  const block=create('dl'),note=create('dd',value+' ');
  block.dataset.namedRingBaseImplicit='';
  for(const [caption,url] of [['Exact named ring data ↗','https://vaal.tools/uniques/'+vaal+'/'],
   ['Base implicit reference ↗','https://poe2db.tw/us/'+base]]){
   const link=create('a',caption);link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
  }
  block.append(create('dt',label+' (built-in)'),note);
  return {block,lines:lines.filter(([a,b,c])=>!(a===label&&b===value&&c===source))};
 }
 function appendExactCasterGrantBaseline(section,envelope,row) {
  const expected={
   'base:gelid-staff:regular':['Gelid Staff',2198,'FourStaff2',4038,'Freezing Shards',1,'gelid'],
   'base:voltaic-staff:regular':['Voltaic Staff',2199,'FourStaff3',3896,'Lightning Bolt',1,'voltaic'],
   'base:pyrophyte-staff:regular':['Pyrophyte Staff',2201,'FourStaff5',4025,'Solar Orb',5,'pyrophyte'],
   'base:dark-staff:regular':['Dark Staff',2209,'FourStaff13',563,'Dark Pact',14,'dark'],
   'base:roaring-staff:regular':['Roaring Staff',2206,'FourStaff10',3899,'Unleash',12,'roaring'],
   'base:stoic-sceptre:regular':['Stoic Sceptre',2243,'FourSceptre2',528,'Discipline',2,'stoic','Sceptre'],
   'base:galvanic-wand:regular':['Galvanic Wand',2183,'FourWand6',584,'Galvanic Field',7,'galvanic','Wand'],
   'base:attuned-wand:regular':['Attuned Wand',2180,'FourWand3',4376,'Mana Drain',1,'attuned','Wand'],
   'base:siphoning-wand:regular':['Siphoning Wand',2181,'FourWand4',525,'Power Siphon',4,'siphoning','Wand'],
   'base:acrid-wand:regular':['Acrid Wand',2184,'FourWand7',4043,'Decompose',9,'acrid','Wand'],
   'base:critical-wand:regular':['Critical Wand',2189,'FourWand11',619,'Chaos Bolt',13,'critical','Wand'],
   'base:torture-wand:regular':['Torture Wand',2188,'FourWand10',619,'Chaos Bolt',12,'torture','Wand'],
   'base:withered-wand:regular':['Withered Wand',2178,'FourWand1',619,'Chaos Bolt',1,'withered','Wand'],
   "base:aromatic-sceptre:regular":["Aromatic Sceptre",2254,"FourSceptre11",4370,"Skeletal Warrior",13,"aromatic","Sceptre"],
   "base:chronal-sceptre:regular":["Chronal Sceptre",2255,"FourSceptre12",542,"Transience",13,"chronal","Sceptre"],
   "base:clasped-sceptre:regular":["Clasped Sceptre",2251,"FourSceptre8",4894,"Heart of Ice",9,"clasped","Sceptre"],
   "base:devotional-sceptre:regular":["Devotional Sceptre",2252,"FourSceptre9",4370,"Skeletal Warrior",11,"devotional","Sceptre"],
   "base:devouring-sceptre:regular":["Devouring Sceptre",2250,"FourSceptre7",4370,"Skeletal Warrior",9,"devouring","Sceptre"],
   "base:hallowed-sceptre:regular":["Hallowed Sceptre",2256,"FourSceptre13",4370,"Skeletal Warrior",14,"hallowed","Sceptre"],
   "base:lupine-sceptre:regular":["Lupine Sceptre",2244,"FourSceptre3",4370,"Skeletal Warrior",4,"lupine","Sceptre"],
   "base:ochre-sceptre:regular":["Ochre Sceptre",2246,"FourSceptre5",4370,"Skeletal Warrior",6,"ochre","Sceptre"],
   "base:omen-sceptre:regular":["Omen Sceptre",2245,"FourSceptre4",4381,"Malice",5,"omen","Sceptre"],
   "base:rattling-sceptre:regular":["Rattling Sceptre",2242,"FourSceptre1",4370,"Skeletal Warrior",1,"rattling","Sceptre"],
   "base:wrath-sceptre:regular":["Wrath Sceptre",2253,"FourSceptre10",4996,"Fulmination",12,"wrath","Sceptre"],
   "base:ashen-staff:regular":["Ashen Staff",2197,"FourStaff1",622,"Firebolt",1,"ashen","Staff"],
   "base:chiming-staff:regular":["Chiming Staff",2202,"FourStaff6",574,"Sigil of Power",7,"chiming","Staff"],
   "base:druidic-staff:regular":["Druidic Staff",2200,"FourStaff4",3859,"Crushing Earth",4,"druidic","Staff"],
   "base:icicle-staff:regular":["Icicle Staff",2205,"FourStaff9",622,"Firebolt",11,"icicle","Staff"],
   "base:paralysing-staff:regular":["Paralysing Staff",2207,"FourStaff11",503,"Enervating Nova",13,"paralysing","Staff"],
   "base:ravenous-staff:regular":["Ravenous Staff",2210,"FourStaff14",5001,"Feast of Flesh",15,"ravenous","Staff"],
   "base:reaping-staff:regular":["Reaping Staff",2204,"FourStaff8",579,"Reap",10,"reaping","Staff"],
   "base:sanctified-staff:regular":["Sanctified Staff",2208,"FourStaff12",3869,"Consecrate",13,"sanctified","Staff"],
   "base:bone-wand:regular":["Bone Wand",2179,"FourWand2",4377,"Bone Blast",1,"bone","Wand"],
   "base:dueling-wand:regular":["Dueling Wand",2191,"FourWand13",5005,"Spellslinger",14,"dueling","Wand"],
   "base:frigid-wand:regular":["Frigid Wand",2186,"FourWand9",4039,"Shard of Winter",11,"frigid","Wand"],
   "base:offering-wand:regular":["Offering Wand",2185,"FourWand8",578,"Exsanguinate",10,"offering","Wand"],
   "base:primordial-wand:regular":["Primordial Wand",2190,"FourWand12",559,"Wither",13,"primordial","Wand"],
   "base:searing-wand:regular":["Searing Wand",2187,"FourWand9b",4369,"Burning Effigy",11,"searing","Wand"],
   "base:volatile-wand:regular":["Volatile Wand",2182,"FourWand5",497,"Volatile Dead",5,"volatile","Wand"]
  }[row.id];
  const proof=envelope.current_caster_grant_baseline, record=envelope.record;
  if(!expected||!proof||envelope.id!==row.id)return;
  const [name,base,metadata,skillId,skill,level,slug,slot='Staff']=expected;
  if([row,record].some(x=>x.kind!=='base'||x.slot!==slot||x.variant!=='regular'||x.name!==name||
      x.historical_identity||x.renamed_to))return;
  const lower=slot.toLowerCase(), source='https://vaal.tools/items/'+lower+'_'+slug+'_'+lower+'/';
  const parent=slot==='Sceptre'?'OneHandWeapons/Sceptres/':slot==='Wand'?'OneHandWeapons/Wands/':'TwoHandWeapons/Staves/';
  if(proof.build!=='1.0.0c'||proof.source!==source||proof.base_id!==base||
    proof.metadata_id!=='Metadata/Items/Weapons/'+parent+metadata||
    proof.skill_id!==skillId||proof.skill!==skill||proof.level!==level)return;
  const matches=[...section.querySelectorAll('dt')].filter(dt=>dt.textContent==='Granted skill'&&
    dt.nextElementSibling?.tagName==='DD'&&dt.nextElementSibling.textContent===skill);
  if(matches.length!==1)return;
  const note=create('small','Base skill level: '+level+' · '), witness=create('a','1.0.0c game files ↗');
  witness.href=source;witness.target='_blank';witness.rel='noopener noreferrer';
  note.dataset.itemCasterGrantBaseline='';
  note.append(witness);
  matches[0].nextElementSibling.append(create('br'),note);
 }
 // Exact ordinary Spear Throw grant and action, current 1.0.1 named game-file rows only.
 // Skill source: gem 563 / base 4441 / granted effect 40 / active 672.
 // Direct source SHA256 af8504c575aa412705fc5acdb923ea1d32dcaf1061b1d24cf4460ed3dafcf874.
 function appendExactSpearThrowFrenzy101(section,envelope,row){
  const record=envelope.record;
  const evidence={
   "base:hardwood-spear:regular":["Hardwood Spear",2098,"https://vaal.tools/items/spear_hardwood_spear/","1ae5a581d6846edb1d883bd447f51bd32f522f0e4070335520e3423be10875bd"],
   "base:ironhead-spear:regular":["Ironhead Spear",2099,"https://vaal.tools/items/spear_ironhead_spear/","becbf0581db2f1d819b37716c74d596798be022b00f79b007739048bb5972960"],
   "base:steelhead-spear:regular":["Steelhead Spear",2815,"https://vaal.tools/items/spear_steelhead_spear/","6a24772b5807311b5dcb688a007ac6c71ca876ece8edc95d6e7de43a6afba36c"],
   "base:orichalcum-spear:regular":["Orichalcum Spear",3695,"https://vaal.tools/items/spear_orichalcum_spear/","b8748515d9a2ae6859f0d5d71fef54340369d01d0218b44ce23ff0c19e9a8e84"]
  }[row.id];
  if(!evidence||envelope.id!==row.id||![row,record].every(x=>x.name===evidence[0]&&x.kind==='base'&&x.slot==='Spear'&&
    x.variant==='regular'&&!x.historical_identity&&!x.identity_evidence&&!x.renamed_to&&!x.withdrawn_filter_notice&&
    !x.filter_statuses?.includes('removed')&&!x.filter_notices?.some(n=>n.type==='removed')))return;
  const href='https://poe2db.tw/us/'+evidence[0].replaceAll(' ','_');
  const grants=envelope.reviewed?.filter(([label,value,source])=>label==='Granted skill'&&value==='Spear Throw'&&source===href);
  const match=[...section.querySelectorAll('dt')].filter(dt=>dt.textContent==='Granted skill'&&
    dt.nextElementSibling?.tagName==='DD'&&dt.nextElementSibling.textContent==='Spear Throw');
  if(grants?.length!==1||match.length!==1)return;
  const note=create('p','Spear Throw is built in. If you have a Frenzy Charge, throwing consumes it and the spear explodes at the end of its flight. ');
  note.dataset.spearThrowFrenzy101=String(evidence[1]);
  const skill=create('a','Spear Throw · 1.0.1 skill data ↗');
  skill.href='https://vaal.tools/skills/spear_throw/';skill.target='_blank';skill.rel='noopener noreferrer';
  const base=create('a','1.0.1 base data ↗');
  base.href=evidence[2];base.target='_blank';base.rel='noopener noreferrer';
  note.append(skill,' · ',base);section.append(note);
 }
 function appendExactShrineGrantAlternatives(section,envelope,row){
  const proof=envelope.current_shrine_grant_alternatives, record=envelope.record;
  const skills=['Purity of Fire','Purity of Ice','Purity of Lightning'];
  if(row.id!=='base:shrine-sceptre:regular'||envelope.id!==row.id||
     ![row,record].every(x=>x.name==='Shrine Sceptre'&&x.slot==='Sceptre'&&x.kind==='base'&&x.variant==='regular'&&
      !x.historical_identity&&!x.renamed_to&&x.aliases?.length===3&&x.aliases.every((s,i)=>s===skills[i]))||
     !Array.isArray(proof)||proof.length!==3||
     !proof.every((p,i)=>p.game_version==='1.0.1'&&p.base_id===2250+i&&p.skill_id===540+i&&p.level===7&&p.skill===skills[i]&&
      p.metadata_id==='Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre6'+'abc'[i]&&
      p.source==='https://vaal.tools/items/sceptre_shrine_sceptre_'+(2250+i)+'/'))return;
  const label=skills[0]+', '+skills[1]+' or '+skills[2]+' (one per variant)';
  const matches=[...section.querySelectorAll('dt')].filter(dt=>dt.textContent==='Granted skill'&&
    dt.nextElementSibling?.tagName==='DD'&&dt.nextElementSibling.textContent===label);
  if(matches.length!==1)return;
  const note=create('small','Base skill level: 7 on each variant · 1.0.1 game files: ');
  note.dataset.shrineOrdinaryGrantLevel='';
  for(const r of proof){
   const link=create('a',r.skill+' ↗');link.href=r.source;link.target='_blank';link.rel='noopener noreferrer';
   if(note.children.length)note.append(' · ');
   note.append(link);
  }
  matches[0].nextElementSibling.append(create('br'),note);
 }
 const plainBaseAvailability101={"base:loaded-belt:regular":{"name":"Loaded Belt","slot":"Belt","qualifier":null,"baseId":2660,"named":"Belmund's Bandolier","source":"https://vaal.tools/items/classes/belt/","sourceSha256":"2de844da683d8caa3e14667b5ab7e328b723c5746d96b5bf8226cf8bc2731222","availabilityRecord":null},"base:scarlet-pendant:regular":{"name":"Scarlet Pendant","slot":"Amulet","qualifier":null,"baseId":2614,"named":"Reins of the Lord","source":"https://vaal.tools/items/classes/amulet/","sourceSha256":"b9e1656c4475b5685d5a6093b0ee2fb58412af61b03788ebfca9c4694d44ae48","availabilityRecord":"Scarlet Pendant Only obtainable as Reins of the Lord . The plain base cannot drop. 60 (15-25)% of Skill Mana Costs Converted to Life Costs Act 5, Noble Terraces (lvl 60)"},"base:veridical-chain:regular":{"name":"Veridical Chain","slot":"Amulet","qualifier":null,"baseId":2613,"named":"Eventide Petals","source":"https://vaal.tools/items/classes/amulet/","sourceSha256":"b9e1656c4475b5685d5a6093b0ee2fb58412af61b03788ebfca9c4694d44ae48","availabilityRecord":"Veridical Chain Only obtainable as Eventide Petals . The plain base cannot drop. 52 +(30-40) to maximum Runic Ward Act 4, Arastas (lvl 52)"},"base:two-stone-ring-fire-and-cold-resistance:regular":{"name":"Two-Stone Ring","slot":"Ring","qualifier":"Fire and Cold Resistance","baseId":2636,"named":"Berek's Grip or Berek's Respite","source":"https://vaal.tools/items/classes/ring/","sourceSha256":"810d5e6169a72f6c70fd7bb920c3cc56bc4cd39d89564191ee4418b6a2678ccb","availabilityRecord":"Two-Stone Ring Only obtainable as Berek's Grip , Berek's Respite . The plain base cannot drop. 35 +(12-16)% to Fire and Cold Resistances Act 3, Infested Barrens (lvl 35)"},"base:ancient-mail:regular":{"name":"Ancient Mail","slot":"Body armour","qualifier":null,"baseId":2370,"named":"Decree of Loyalty","source":"https://vaal.tools/items/classes/body_armour/","sourceSha256":"bde21d2de5685d39e34095c37583ddee1f594d904e483d97c260b2220be01f75","availabilityRecord":"Ancient Mail Only obtainable as Decree of Loyalty . The plain base cannot drop.","baseSource":"https://vaal.tools/items/body_armour_ancient_mail/","basePageSha256":"5d6dadf0a26c75a923b5e495f1338380d9f2dcb80831c767bf0485a2425c0c96","namedSource":"https://vaal.tools/uniques/decree_of_loyalty/","namedPageSha256":"043649567903645abb96bf59aa501c915943bc5c3124634cbfdad0d266ca8c2b","metadata":"Metadata/Items/Armours/BodyArmours/FourBodyStrIntUnique2","reviewed":[["Armour","273","https://poe2db.tw/us/Ancient_Mail"],["Energy Shield","76","https://poe2db.tw/us/Ancient_Mail"],["Required level","70","https://poe2db.tw/us/Body_Armours#:~:text=Ancient%20Mail"],["Strength required","67","https://poe2db.tw/us/Body_Armours#:~:text=Ancient%20Mail"],["Intelligence required","67","https://poe2db.tw/us/Body_Armours#:~:text=Ancient%20Mail"]],"baseReference":null},"base:ornate-ringmail:regular":{"name":"Ornate Ringmail","slot":"Body armour","qualifier":null,"baseId":2369,"named":"Loreweave","source":"https://vaal.tools/items/classes/body_armour/","sourceSha256":"bde21d2de5685d39e34095c37583ddee1f594d904e483d97c260b2220be01f75","availabilityRecord":"Ornate Ringmail Only obtainable as Loreweave . The plain base cannot drop.","baseSource":"https://vaal.tools/items/body_armour_ornate_ringmail/","basePageSha256":"bd23d234fd93049e0d69971d431732f9c152e8adca6251e0047ab6e071202a39","namedSource":"https://vaal.tools/uniques/loreweave/","namedPageSha256":"30cc9107eb0048064c1433e52ab709ad3f8edff63ef74bfaf4a234fa5d61f0ab","metadata":"Metadata/Items/Armours/BodyArmours/FourBodyStrIntUnique1","reviewed":[["Armour","749","https://poe2db.tw/us/Ornate_Ringmail"],["Energy Shield","220","https://poe2db.tw/us/Ornate_Ringmail"],["Required level","43","https://poe2db.tw/us/Body_Armours#:~:text=Ornate%20Ringmail"],["Strength required","45","https://poe2db.tw/us/Body_Armours#:~:text=Ornate%20Ringmail"],["Intelligence required","45","https://poe2db.tw/us/Body_Armours#:~:text=Ornate%20Ringmail"]],"baseReference":null},"base:tethering-bands:regular":{"name":"Tethering Bands","slot":"Gloves","qualifier":null,"baseId":3034,"named":"The Master's Reach","source":"https://vaal.tools/items/classes/gloves/","sourceSha256":"7f13603056cb753e20d68231d0056b876ec49f1d31da9c5cd65f49b687caae53","availabilityRecord":"Tethering Bands Only obtainable as The Master's Reach . The plain base cannot drop.","baseSource":"https://vaal.tools/items/gloves_tethering_bands/","basePageSha256":"a96252274bb2b9a56214a5d41b7655ded7fcc82b7eaa9aa680e5ad66aa6194c2","namedSource":"https://vaal.tools/uniques/the_master_s_reach/","namedPageSha256":"df7c77892c183499caaf4be245c53c8c29c93e4a6aa75622f33483b31e431b04","metadata":"Metadata/Items/Armours/Gloves/FourGlovesStrIntUnique1","reviewed":[["Armour","98","https://poe2db.tw/us/Tethering_Bands"],["Energy Shield","27","https://poe2db.tw/us/Tethering_Bands"]],"baseReference":{"equip_attributes":{"Intelligence":55,"Strength":55},"level":65,"name":"Tethering Bands","slot":"Gloves","url":"https://poe2db.tw/us/Gloves#:~:text=Tethering%20Bands"}}};
 function exactPlainBaseAvailability101(envelope,row){
  const pin=Object.hasOwn(plainBaseAvailability101,row.id)&&plainBaseAvailability101[row.id],record=envelope.record;
  if(!pin||envelope.id!==row.id||envelope.version!=='1.0.0'||!record||
     ![record,row].every(x=>x.kind==='base'&&x.variant==='regular'&&x.name===pin.name&&x.slot===pin.slot&&
      (x.archive_variant_qualifier??null)===pin.qualifier&&!x.historical_identity&&!x.identity_evidence&&!x.renamed_to&&
      !x.withdrawn_filter_notice&&!x.filter_statuses?.includes('removed')&&!x.filter_notices?.some(n=>n.type==='removed')))return null;
  if(row.id==='base:loaded-belt:regular'){
   if(envelope.base_reference?.name!==pin.name||envelope.base_reference?.slot!==pin.slot||
      !record.filter_notices?.some(n=>n.type==='new'&&n.item_class==='Belts'&&n.source==='ggg-filter-1420:new:base:loaded-belt:regular')||
      !envelope.range_observations?.current_implicit?.includes('Ammunition skills load a 100–150% increased number of bolts.'))return null;
  }else if(pin.metadata){
   if(JSON.stringify(envelope.reviewed)!==JSON.stringify(pin.reviewed))return null;
   if(pin.slot==='Body armour'){
    const trait=envelope.current_base_trait;
    if(trait?.base_reference_only!==true||trait.name!==pin.name||trait.slot!==pin.slot||
       trait.variant!=='regular'||trait.metadata?.length!==1||trait.metadata[0]!==pin.metadata)return null;
   }else{
    const ref=envelope.base_reference;
    if(ref?.name!==pin.name||ref.slot!==pin.slot||ref.level!==pin.baseReference.level||
       JSON.stringify(ref.equip_attributes)!==JSON.stringify(pin.baseReference.equip_attributes)||
       ref.url!==pin.baseReference.url)return null;
   }
  }else{
   const proof=envelope.current_accessory_base_art_101;
   if(!proof||proof.name!==pin.name||proof.slot!==pin.slot||proof.qualifier!==pin.qualifier||proof.base_id!==pin.baseId||
      proof.source_version!=='1.0.1'||proof.availability_status!=='unique_only_plain_not_drop'||
      proof.availability_source!==pin.source||proof.availability_record!==pin.availabilityRecord)return null;
  }
  return pin;
 }
 // Named Horns #42, current variant 2, Rusted Greathelm #2384. Vaal 1.0.1 exact base29 / modifier+20:
 // eede743160e8b3acdf82baf60e7e3b41c67c64f5b9e6856f5b667f63481ae9b2
 // PoE2DB ordinary base29 (6aac6308347d6a75681410f65a98e2ef36d16a650f6a23e353a85079d9517aca);
 // named 20% quality specimen58.8 (ebfa39839c5457349184cb23f10163bb8cd11c94017d8aff2c0cc3cc739f9064).
 // Independent exact named 49 Armour: Poe2k ed66d683bafc390d69696a5028c6e3ef8bfc61ce95a57da242a828d2569509f8
 // Exile Nexus 0% quality, 00c7d71f134ebb39b46c03f667ef7e5c6e8b86663f4a40077cb06f2ef67c1758.
 // Named level remains unconfirmed; neither ordinary drop level nor source-reported requirements promoted.
 function renderHornsArmour101(envelope,row){
  const r=envelope?.record;
  if(row.id!=='unique:horns-of-bynden:regular'||envelope?.id!==row.id||envelope.version!=='1.0.0'||envelope.schema_version!==1||
     row.detail?.sha256!=='4fbde53097361010c0138220a18399065bc4e23e663d65439081b386c24df01b'||
     !r||![row,r].every(x=>x.name==='Horns of Brynden'&&x.kind==='unique'&&x.slot==='Helmet'&&x.variant==='regular'&&
       !x.historical_identity&&!x.renamed_to&&!x.withdrawn_filter_notice&&!x.filter_statuses?.includes('removed'))||
     r.identity_evidence?.archive_name!=='Horns of Bynden'||r.identity_evidence?.status!=='historical'||r.identity_evidence?.version!=='0.5.5'||
     !Array.isArray(envelope.reviewed)||envelope.reviewed.length!==5||
     envelope.reviewed.filter(line=>JSON.stringify(line)===JSON.stringify(['Armour','+20','https://poe2db.tw/us/Horns_of_Brynden'])).length!==1)return null;
  const note=create('p','Rusted Greathelm · Armour at 0% quality: 49 (29 base +20 from the item modifier). ');
  note.dataset.hornsArmour101=row.id;note.dataset.uniqueId='42';note.dataset.baseId='2384';note.dataset.itemQuality='0';
  for(const [i,[label,href]] of [
    ['Vaal Tools · 1.0.1 base data ↗','https://vaal.tools/uniques/horns_of_brynden/'],
    ['PoE2k · named item ↗','https://poe2k.com/db/uniques/horns-of-brynden'],
    ['Exile Nexus · 0% quality ↗','https://exilenexus.com/poe2/uniques/horns-of-brynden']
  ].entries()){
   if(i)note.append(' · ');
   const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a);
  }
  return note;
 }
 function reviewedProperties(lines,row) {
  const acquisition=lines.find(([label])=>label==='How to get it');
  const masterReach=row.id==='unique:the-master-s-reach:regular'&&row.kind==='unique'&&row.slot==='Gloves'&&row.variant==='regular'&&row.name==="The Master's Reach"&&!row.historical_identity;
  if(acquisition){
   const facts=lines.filter(line=>line!==acquisition);
   const section=facts.length?reviewedProperties(facts,row):create('section');
   const note=create('p',acquisition[1]),link=create('a',masterReach&&acquisition[2]==='https://www.pathofexile.com/forum/view-thread/3975218'?'GGG 0.5.4 ↗':'PoE2DB ↗');
   link.href=acquisition[2];link.target='_blank';link.rel='noopener noreferrer';
   note.dataset.itemAcquisition='';note.append(' ',link);
   section.dataset.reviewedProperties='';
   section.append(create('h4','How to get it'),note);
   return section;
  }
  const section=document.createElement('section');
  section.dataset.reviewedProperties='';
  if(row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&lines.every(([label,,source])=>
     (label==='Roll'||label==='Implicit roll')&&source===lines[0][2])){
   const heading=create('h4'),link=create('a','PoE2DB ↗'),list=create('ul');
   link.href=lines[0][2];link.target='_blank';link.rel='noopener noreferrer';link.className='entity-link';
   heading.append('Selected 1.0 rolls · ',link);
   const implicits=create('ul');implicits.dataset.itemReviewedImplicits='';
   for(const [role,value] of lines)(role==='Implicit roll'?implicits:list).append(create('li',value));
   section.dataset.weaponRollSource=link.href;
   section.append(heading);
   if(implicits.children.length)section.append(create('h5','Implicits (built-in modifiers)'),implicits);
   if(list.children.length){
    if(implicits.children.length)section.append(create('h5','Item modifiers'));
    section.append(list);
   }
   return section;
  }
  if(hasUniqueStats(row,lines)){
   const link=create('a','PoE2DB ↗'),heading=create('h4'),list=document.createElement('ul');
   link.href=lines[0][2];link.target='_blank';link.rel='noopener noreferrer';link.className='entity-link';
   const newNamedUtility=["unique:clear-skies:regular","unique:cruel-hegemony:regular","unique:freedom-of-faith:regular","unique:mastered-domain:regular","unique:season-of-the-hunt:regular","unique:the-burden-of-leadership:regular","unique:the-changing-seasons:regular","unique:the-desperate-alliance:regular","unique:the-grand-project:regular","unique:the-last-flame:regular","unique:the-peacemaker-s-draught:regular","unique:unforeseen-consequences:regular","unique:visions-of-paradise:regular","unique:wraeclast-besieged:regular"].includes(row.id)&&['Tablet','Sanctum Relic'].includes(row.slot);
   heading.append(newNamedUtility?'Item effects · ':row.fixed_unique_effects?'Fixed 1.0 effects · ':'Selected 1.0 rolls · ',link);
   const fixed=row.fixed_effect_count||0;
   for(const [label,value] of lines.slice(0,lines.length-fixed))list.append(create('li',label+': '+value));
   section.dataset[row.fixed_unique_effects?'uniqueFixedSource':'uniqueRollSource']=link.href;
   section.append(heading,list);
   if(fixed){
    const effects=document.createElement('ul');
    effects.dataset.uniqueFixedSource=link.href;
    for(const [label,value] of lines.slice(-fixed))effects.append(create('li',label+': '+value));
    section.append(create('h4','Fixed 1.0 effects'),effects);
   }
   return section;
  }
  const baseSource=baseItemHref(row);
  if(row.kind==='base'&&row.slot==='Body armour'&&row.variant==='regular'&&!row.historical_identity){
   const reqSource='https://poe2db.tw/us/Body_Armours#:~:text='+encodeURIComponent(row.name).replaceAll("'",'%27');
   const equip=lines.filter(([label,,source])=>source===reqSource&&
      (['Required level','Strength required','Dexterity required','Intelligence required'].includes(label)||
        row.id==='base:ascetic-garb:regular'&&label.startsWith('Requires (')));
   const defence=lines.filter(line=>!equip.includes(line));
   if(equip.length&&defence.length&&defence.every(line=>line[2]===baseSource)){
    const heading=create('h4'),link=create('a','PoE2DB ↗'),list=create('dl');
    const reqHeading=create('h4'),reqLink=create('a','PoE2DB requirements ↗'),reqList=create('dl');
    for(const [a,url] of [[link,baseSource],[reqLink,reqSource]]){
     a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    }
    heading.append('1.0 base stats · ',link);
    reqHeading.append('Equip requirements · ',reqLink);
    for(const [label,value] of defence)list.append(create('dt',label),create('dd',value));
    for(const [label,value] of equip)reqList.append(create('dt',label),create('dd',value));
    reqList.dataset.bodyEquipRequirements='';
    section.append(heading,list,reqHeading,reqList);
    return section;
   }
  }
  const isTalisman=row.slot==='Talisman'&&lines[0]?.[0]==='Base physical damage';
  const isArmourDefence=(row.slot==='Body armour'&&lines.every(([label])=>['Armour','Evasion','Energy Shield','Base variant'].includes(label)))||
    (['Helmet','Gloves','Boots'].includes(row.slot)&&baseDefences(lines));
  const focusBase=row.slot==='Focus'&&lines[0]?.[0]==='Energy Shield'&&
   lines.every(([label])=>['Energy Shield','Required level','Intelligence required'].includes(label));
  const inventory=reviewedInventorySource(row,lines);
  const weaponBase=['Spear','One Hand Mace','Two Hand Mace','Quarterstaff','Wand','Staff'].includes(row.slot)&&
   lines.some(([label])=>label==='Base physical damage'||label==='Granted skill');
  if(row.kind==='base'&&row.variant==='regular'&&!row.historical_identity&&
     (isTalisman||isArmourDefence||focusBase||inventory||weaponBase)&&lines.every(line=>line[2]===baseSource)){
   const link=create('a',inventory?'PoE2DB stats ↗':'PoE2DB ↗'),heading=create('h4'),list=create('dl');
   link.href=inventory||baseSource;link.target='_blank';link.rel='noopener noreferrer';
   heading.append('1.0 base stats · ',link);
   for(const [label,value] of lines)list.append(create('dt',label),create('dd',value));
   section.append(heading,list);
   if(inventory){
    const art=create('p'),source=create('a',row.name+' artwork on PoE2DB ↗');
    source.href=baseSource;source.target='_blank';source.rel='noopener noreferrer';source.dataset.reviewedBaseArt='';
    art.append(source);section.append(art);
   }
   return section;
  }
  const namedGrandVariant=source=>row.id==='unique:grand-spectrum:regular'&&/^https:\/\/vaal\.tools\/uniques\/grand_spectrum_(ruby|emerald|sapphire)\/$/.test(source);
  const exactEshteraVariant=(label,value,source)=>row.id==='unique:eshtera-s-path:regular'&&row.kind==='unique'&&
    row.variant==='regular'&&!row.historical_identity&&label==='Required level (current Sapphire-jewel variant)'&&
    value==='40'&&source==='https://vaal.tools/uniques/eshtera_s_path/';
  const exactNamedPropertySources={
    'unique:against-the-darkness:regular':['https://vaal.tools/uniques/against_the_darkness/','Passive effect radius'],
    'unique:controlled-metamorphosis:regular':['https://vaal.tools/uniques/controlled_metamorphosis/','Ring size'],
    'unique:from-nothing:regular':['https://vaal.tools/uniques/from_nothing/','Radius around the named Keystone'],
    'unique:heroic-tragedy:regular':['https://vaal.tools/uniques/heroic_tragedy/','Base','Historic jewel limit','Radius','Passive effect','Timeless seed','Lineage (one per copy)'],
    'unique:breath-of-the-mountains:regular':['https://vaal.tools/uniques/breath_of_the_mountains/','Charges consumed after the item’s own modifier'],
    'unique:forsaken-bangle:regular':['https://vaal.tools/uniques/forsaken_bangle/','Duration after the item’s own modifier'],
    'unique:the-black-cat:regular':['https://vaal.tools/uniques/the_black_cat/','Duration after the item’s own modifier'],
    'unique:split-personality:regular':['https://vaal.tools/uniques/split_personality/','Possible class starting points'],
    'unique:undying-hate:regular':['https://vaal.tools/uniques/undying_hate/','Passive conversion radius (Historic Jewel)'],
    'socketable:fox-idol:regular':['https://vaal.tools/currency/fox_idol/','Body Armour','Body Armour · Bonded'],
    'socketable:ox-idol:regular':['https://vaal.tools/currency/ox_idol/','Buckler, Crest Shield, Targe or Tower Shield','Buckler, Crest Shield, Targe or Tower Shield · Bonded'],
    'socketable:ancient-rune-of-blades:regular':['https://vaal.tools/currency/ancient_rune_of_blades/','Required level','Limit','Inventory stack limit','Socketed rune'],
    'socketable:ancient-rune-of-extraction:regular':['https://vaal.tools/currency/ancient_rune_of_extraction/','Required level','Limit','Inventory stack limit','Socketed rune'],
    'socketable:ancient-rune-of-mechanism:regular':['https://vaal.tools/currency/ancient_rune_of_mechanism/','Required level','Limit','Inventory stack limit','Socketed rune'],
    'socketable:ancient-rune-of-retaliation:regular':['https://vaal.tools/currency/ancient_rune_of_retaliation/','Buckler, Crest Shield, Targe or Tower Shield','Buckler, Crest Shield, Targe or Tower Shield · Bonded'],
  };
  const exactNamedProperty=(label,source)=>{
    const allowed=Object.hasOwn(exactNamedPropertySources,row.id)&&exactNamedPropertySources[row.id];
    const retainedJewel=row.id==='unique:heroic-tragedy:regular'&&row.kind==='unique'&&
    row.name==='Heroic Tragedy'&&row.slot==='Jewel'&&row.historical_identity;
   const exactIdol=Object.hasOwn(namedReplaceableIdols,row.id)&&namedReplaceableIdols[row.id];
   if(exactIdol&&row.kind==='socketable'&&row.slot==='Idol'&&row.variant==='regular'&&
    row.name===exactIdol[0]&&!row.historical_identity&&label==='After socketing'&&
    source==='https://vaal.tools/currency/'+exactIdol[1]+'/')return true;
   return allowed&&row.variant==='regular'&&(!row.historical_identity||retainedJewel)&&
    source===allowed[0]&&allowed.slice(1).includes(label);
  };
  const fallNamedSource=(label,source)=>row.id==='unique:the-fall-of-the-axe:regular'&&
   row.slot==='Charm'&&row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&
   label==='Built-in effect'&&source==='https://mobalytics.gg/poe-2/database/flasks/the-fall-of-the-axe';
  const exactZarokhKeySource=(label,value,source)=>{
   const slug={
    'currency:zarokh-s-reliquary-key-against-the-darkness:regular':'against-the-darkness',
    'currency:zarokh-s-reliquary-key-sandstorm-visage:regular':'sandstorm-visage',
    'currency:zarokh-s-reliquary-key-blessed-bonds:regular':'blessed-bonds',
    'currency:zarokh-s-reliquary-key-sekhema-s-resolve:regular':'sekhemas-resolve',
    'currency:zarokh-s-reliquary-key-temporalis:regular':'temporalis'
   }[row.id];
   return !!slug&&row.kind==='currency'&&row.slot==='Vault Key'&&row.variant==='regular'&&!row.historical_identity&&
    label==='Map Device use'&&value==='Opens the Reliquary Vault when used in the Map Device.'&&
    source==='https://ninthskygames.com/en/poe2/currency/vault-keys/zarokhs-reliquary-key-'+slug;
  };
  const masterReachProperty=(label,value,source)=>masterReach&&((source==='https://poe2db.tw/us/The_Masters_Reach'&&['Base','Armour and Energy Shield','Maximum Life','Intelligence','Reveal Weaknesses','Soul Eater','Life Recoup'].includes(label))||(source==='https://vaal.tools/uniques/the_master_s_reach/'&&['Required level (1.0.1 item data)','Strength required (1.0.1 item data)','Intelligence required (1.0.1 item data)'].includes(label)));
  const dreamerProperty=(label,value,source)=>row.id==='unique:dreamer-s-benediction:regular'&&row.kind==='unique'&&row.slot==='Gloves'&&row.variant==='regular'&&row.name==="Dreamer's Benediction"&&!row.historical_identity&&((source==='https://vaal.tools/uniques/dreamer_s_benediction/'&&['Base','Required level (1.0.1 item data)','Dexterity required (1.0.1 item data)','Intelligence required (1.0.1 item data)','Evasion Rating','Maximum Energy Shield','Attribute Requirements','Cast Speed','Mana Cost Efficiency of Curses','Curse Skill Effect Duration'].includes(label))||(source==='https://www.poestash.com/poe2/market/item/dreamers-benediction'&&label==='Current league'&&value==='Observed in Conquerors of Wraeclast trade listings.'));
  const references=([label,value,source])=>dreamerProperty(label,value,source)||masterReachProperty(label,value,source)||exactZarokhKeySource(label,value,source)||fallNamedSource(label,source)||source.startsWith('https://vaal.tools/items/')||
    source.startsWith('https://poe2db.tw/us/')||namedGrandVariant(source)||exactEshteraVariant(label,value,source)||exactNamedProperty(label,source);
  const initial=lines.filter(line=>!references(line));
  const itemReferences=lines.filter(line=>line[0]!=='How to get it'&&references(line));
  function append(title,rows){
   if(!rows.length)return;
   const list=document.createElement('dl');
   for(const [label,value,source] of rows){
    const dd=create('dd',value);
    const ordinaryIronImplicit=row.id==='base:iron-ring:regular'&&row.kind==='base'&&row.variant==='regular'&&
     !row.historical_identity&&row.slot==='Ring'&&row.name==='Iron Ring'&&label==='Implicit'&&
     value==='Adds 1 to 4 Physical Damage to Attacks'&&source==='steam-27351993';
    // Exact 1.0.0b ordinary Iron Ring raw implicit 2619/1713. The older roll
    // remains sourced in its separate history block, not through this link.
    if(ordinaryIronImplicit){
     const ref=create('a','Vaal item data ↗');ref.href='https://vaal.tools/items/ring_iron_ring/';
     ref.target='_blank';ref.rel='noopener noreferrer';dd.append(' ',ref);
    }
    const caption=dreamerProperty(label,value,source)?(label==='Current league'?'PoeStash current league market':'Vaal 1.0.1 item data'):masterReachProperty(label,value,source)?(source.startsWith('https://vaal.tools/')?'Vaal 1.0.1 item data':'PoE2DB'):source.startsWith('https://pathofexile2.com/community/post/683')?'GGG 1.0'
     :(source.startsWith('https://vaal.tools/items/')||namedGrandVariant(source)||exactEshteraVariant(label,value,source)||exactNamedProperty(label,source))?'Vaal item data'
     :source.startsWith('https://poe2db.tw/us/')?'PoE2DB':fallNamedSource(label,source)?'Mobalytics':exactZarokhKeySource(label,value,source)?'1.0.0.2.4 item data':null;
    const linkedCharmRequirement=row.kind==='charm'&&row.variant==='regular'&&label==='Required level'&&
     itemIcons[row.id]?.[3]?.[0]?.[1]===source;
    if(caption&&!linkedCharmRequirement){
     const a=create('a',caption+' ↗');a.href=source;a.target='_blank';a.rel='noopener noreferrer';dd.append(' ',a);
    }
    list.append(create('dt',label),dd);
   }
   section.append(create('h4',title),list);
  }
  const ordinarySourceRows=row.kind==='socketable'&&row.variant==='regular'&&
   ['socketable:idol-of-maxarius:regular','socketable:idol-of-thruldana:regular','socketable:idol-of-yeena:regular',
    'socketable:legacy-of-runeseeker-s-call:regular','socketable:rune-of-liberation:regular',
    'socketable:saqawal-s-rune-of-the-sky:regular'].includes(row.id)?
   initial.filter(([label,,source])=>!label.includes('Bonded')&&source.startsWith('https://pathofexile2.com/community/post/683')):[];
  append('Ordinary socket effects · 1.0',ordinarySourceRows);
  const remaining=initial.filter(line=>!ordinarySourceRows.includes(line));
  append(remaining.some(line=>line[2]==='steam-27351993')?'From the 1.0 game files':'From the 1.0 patch notes',remaining);
  append(row.id==='unique:heroic-tragedy:regular'&&row.historical_identity?
   '1.0 game-file reference':'1.0 item references',itemReferences);
  return section;
 }
 const isChieftainSword=(item,id=item.id)=>id==='unclassified:chieftain-sword:regular'&&
  item.name==='Chieftain Sword'&&item.kind==='unclassified'&&item.slot==='Two Hand Sword'&&item.variant==='regular';
 // These seven existing named item pages display the exact base icon:
 // PoE2DB titles/metadata and RePoE 1.0.0.4 visual_identity match.
 const bodyArmourArtworkCards=Object.freeze({
  "base:adorned-coat:regular":"Adorned Coat",
  "base:belted-coat:regular":"Belted Coat",
  "base:maji-platemail:regular":"Maji Platemail",
  "base:overclad-armour:regular":"Overclad Armour",
  "base:reckoner-jacket:regular":"Reckoner Jacket",
  "base:scholar-s-raiment:regular":"Scholar's Raiment",
  "base:umbral-garb:regular":"Umbral Garb",
 });
 // These exact body armour listings use the same icons as pinned RePoE 1.0.0.4.
 // Ascetic Garb's named page shows both variants; two mail bases share a single visual.
 const bodyArmourCurrentArtNames=new Set([
  "Altar Robe","Ancestral Mail","Anchorite Garb","Ancient Mail","Ascetic Garb",
  "Austere Garb","Avian Robe","Barbarian Plate","Bearskin Mantle","Bone Raiment",
  "Chain Mail","Chain Vestments","Chieftain Cuirass","Cleric Vestments","Cloaked Mail",
  "Conjurer Mantle","Corsair Coat","Corsair Vest","Cursespeaker's Robe","Dastard Armour",
  "Death Mail","Death Mantle","Elementalist Robe","Evangelist Garb","Explorer Armour",
  "Falconer's Jacket","Feathered Raiment","Feathered Robe","Flowing Raiment","Full Plate",
  "Fur Plate","Grand Regalia","Grasping Mail","Hermit Garb","Hexer's Robe",
  "Hunting Coat","Iron Cuirass","Ironclad Vestments","Juggernaut Plate","Keth Raiment",
  "Knight Armour","Leather Vest","Luxurious Robe","Mail Vestments","Marabout Garb",
  "Maraketh Cuirass","Mystic Raiment","Oiled Jacket","Ornate Plate","Ornate Ringmail",
  "Patchwork Vest","Pathfinder Coat","Pelt Mantle","Pilgrim Vestments","Primal Markings",
  "Quilted Vest","Raider Plate","Rambler Jacket","Rhoahide Coat","Riding Coat",
  "Ring Mail","Rogue Armour","Rugged Cuirass","Rusted Cuirass","Sacramental Robe",
  "Sacrificial Mantle","Sacrificial Regalia","Sandsworn Cuirass","Scale Mail","Scalper's Jacket",
  "Scoundrel Armour","Scoundrel Jacket","Scout's Vest","Seastorm Mantle","Serpentscale Coat",
  "Shaman Mantle","Shrouded Vest","Silk Robe","Sleek Jacket","Slipstrike Vest",
  "Smuggler Coat","Soldier Cuirass","Steel Plate","Studded Vest","Swiftstalker Coat",
  "Tattered Robe","Templar Vestments","Thane Mail","Tideseer Mantle","Utzaal Cuirass",
  "Vaal Cuirass","Vagabond Armour","Vile Robe","Votive Raiment","Wanderer Armour",
  "Warlord Cuirass","Waxed Jacket","Wayfarer Jacket","Wolfskin Mantle","Wyrmscale Coat",
 ]);
 function exactCurrentBodyArmourArt(row,item){
  return row.slot==='Body armour'&&row.kind==='base'&&row.variant==='regular'&&
   item.slot===row.slot&&item.kind===row.kind&&item.variant===row.variant&&item.name===row.name&&
   bodyArmourCurrentArtNames.has(row.name)&&row.id==='base:'+row.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+':regular'&&
   !row.historical_identity&&!item.identity_evidence&&!row.withdrawn_filter_notice&&!item.withdrawn_filter_notice&&
   !row.renamed_to&&!item.renamed_to&&!row.filter_statuses?.includes('removed')&&!item.filter_notices?.some(note=>note.type==='removed');
 }
 function bodyArmourReviewedArtworkLink(body,row,item,reviewed){
  if(!exactCurrentBodyArmourArt(row,item))return null;
  const href=baseItemHref(row);
  if(!reviewed?.some(([label,,url])=>['Armour','Evasion','Energy Shield','Base variant'].includes(label)&&url===href))return null;
  const links=[...body.querySelectorAll('[data-reviewed-properties] a')].filter(a=>a.href===href);
  if(links.length!==1)return null;
  const [link]=links;
  const label=row.name==='Ascetic Garb'?'stats and artwork for both variants':
   ['Ancient Mail','Ornate Ringmail'].includes(row.name)?'stats and shared artwork':'stats and artwork';
  link.textContent=row.name+' '+label+' on PoE2DB ↗';
  return link;
 }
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
  const twoPoint=row?.id==='base:two-point-quiver:regular'&&row.kind==='base'&&record.kind==='base'&&
   row.name===record.name&&row.slot==='Quiver'&&record.slot==='Quiver'&&row.variant==='regular'&&
   card==='https://poe2db.tw/us/Two-Point_Quiver';
  if(card!==exactCard||(!sevenLeague&&!twoPoint&&!/^https:\/\/poe2db\.tw\/us\/[A-Za-z0-9_]+$/.test(card)))return null;
  const link=create('a','View '+record.name+' on PoE2DB ↗');
  link.href=card;link.target='_blank';link.rel='noopener noreferrer';link.dataset.itemCardReference='';
  return link;
 }
 // Explicit icon links only, not new inline images. PoE2DB item-page Icon fields
 // matched by metadata ID to RePoE 1.0.0.4, 70f3cab9de23ffec9f1f514741074f02380405ab.
 // Chieftain Sword uses the shared CURRENT 2HSword10 asset, never an old-name lookup.
 const itemIcons={
  "base:messer:regular":["Messer","One Hand Sword","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Messer"]]],
  "base:falchion:regular":["Falchion","One Hand Sword","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Falchion"]]],
  "base:dark-blade:regular":["Dark Blade","One Hand Sword","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Dark_Blade"]]],
  "base:cumbrous-crossbow:regular":["Cumbrous Crossbow","Crossbow","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Cumbrous_Crossbow"]]],
  "base:dedalian-crossbow:regular":["Dedalian Crossbow","Crossbow","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Dedalian_Crossbow"]]],
  "base:esoteric-crossbow:regular":["Esoteric Crossbow","Crossbow","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Esoteric_Crossbow"]]],
  "base:execratus-hammer:regular":["Execratus Hammer","One Hand Mace","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Execratus_Hammer"]]],
  "base:lumen-mace:regular":["Lumen Mace","One Hand Mace","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Lumen_Mace"]]],
  "base:torment-club:regular":["Torment Club","One Hand Mace","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Torment_Club"]]],
  "base:amber-amulet:regular":["Amber Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Amber_Amulet"]]],
  "base:amethyst-ring:regular":["Amethyst Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Amethyst_Ring"]]],
  "base:azure-amulet:regular":["Azure Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Azure_Amulet"]]],
  "base:biostatic-ring:regular":["Biostatic Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Biostatic_Ring"]]],
  "base:bloodstone-amulet:regular":["Bloodstone Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Bloodstone_Amulet"]]],
  "base:breach-ring:regular":["Breach Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Breach_Ring"]]],
  "base:crimson-amulet:regular":["Crimson Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Crimson_Amulet"]]],
  "base:distorted-amulet:regular":["Distorted Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Distorted_Amulet"]]],
  "base:dusk-amulet:regular":["Dusk Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Dusk_Amulet"]]],
  "base:dusk-ring:regular":["Dusk Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Dusk_Ring"]]],
  "base:emerald-ring:regular":["Emerald Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Emerald_Ring"]]],
  "base:gloam-amulet:regular":["Gloam Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gloam_Amulet"]]],
  "base:gloam-ring:regular":["Gloam Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gloam_Ring"]]],
  "base:gold-amulet:regular":["Gold Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gold_Amulet"]]],
  "base:gold-ring:regular":["Gold Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gold_Ring"]]],
  "base:grasping-ring:regular":["Grasping Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Grasping_Ring"]]],
  "base:iron-ring:regular":["Iron Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Iron_Ring"]]],
  "base:jade-amulet:regular":["Jade Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Jade_Amulet"]]],
  "base:kinetic-ring:regular":["Kinetic Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Kinetic_Ring"]]],
  "base:lapis-amulet:regular":["Lapis Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Lapis_Amulet"]]],
  "base:lazuli-ring:regular":["Lazuli Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Lazuli_Ring"]]],
  "base:lunar-amulet:regular":["Lunar Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Lunar_Amulet"]]],
  "base:mnemonic-ring:regular":["Mnemonic Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Mnemonic_Ring"]]],
  "base:oneiric-ring:regular":["Oneiric Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Oneiric_Ring"]]],
  "base:pearl-ring:regular":["Pearl Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Pearl_Ring"]]],
  "base:pearlescent-amulet:regular":["Pearlescent Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Pearlescent_Amulet"]]],
  "base:penumbra-amulet:regular":["Penumbra Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Penumbra_Amulet"]]],
  "base:penumbra-ring:regular":["Penumbra Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Penumbra_Ring"]]],
  "base:prismatic-ring:regular":["Prismatic Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Prismatic_Ring"]]],
  "base:refined-breach-ring:regular":["Refined Breach Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Refined_Breach_Ring"]]],
  "base:ruby-ring:regular":["Ruby Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Ruby_Ring"]]],
  "base:sapphire-ring:regular":["Sapphire Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Sapphire_Ring"]]],
  "base:scarlet-pendant:regular":["Scarlet Pendant","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Scarlet_Pendant"]]],
  "base:solar-amulet:regular":["Solar Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Solar_Amulet"]]],
  "base:stellar-amulet:regular":["Stellar Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Stellar_Amulet"]]],
  "base:tenebrous-amulet:regular":["Tenebrous Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Tenebrous_Amulet"]]],
  "base:tenebrous-ring:regular":["Tenebrous Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Tenebrous_Ring"]]],
  "base:topaz-ring:regular":["Topaz Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Topaz_Ring"]]],
  "base:twisted-amulet:regular":["Twisted Amulet","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Twisted_Amulet"]]],
  "base:two-stone-ring-cold-and-lightning-resistance:regular":["Two-Stone Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Two-Stone_Ring"]]],
  "base:two-stone-ring-fire-and-cold-resistance:regular":["Two-Stone Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Two-Stone_Ring"]]],
  "base:two-stone-ring-fire-and-lightning-resistance:regular":["Two-Stone Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Two-Stone_Ring"]]],
  "base:unset-ring:regular":["Unset Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Unset_Ring"]]],
  "base:veridical-chain:regular":["Veridical Chain","Amulet","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Veridical_Chain"]]],
  "base:vitalic-ring:regular":["Vitalic Ring","Ring","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Vitalic_Ring"]]],
  "base:wide-belt:regular":["Wide Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Wide_Belt"]]],
  "base:long-belt:regular":["Long Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Long_Belt"]]],
  "base:plate-belt:regular":["Plate Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Plate_Belt"]]],
  "base:ornate-belt:regular":["Ornate Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Ornate_Belt"]]],
  "base:mail-belt:regular":["Mail Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Mail_Belt"]]],
  "base:double-belt:regular":["Double Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Double_Belt"]]],
  "base:heavy-belt:regular":["Heavy Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Heavy_Belt"]]],
  "base:utility-belt:regular":["Utility Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Utility_Belt"]]],
  "base:loaded-belt:regular":["Loaded Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Loaded_Belt"]]],
  "base:stalking-belt:regular":["Stalking Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Stalking_Belt"]]],
  "base:invoking-belt:regular":["Invoking Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Invoking_Belt"]]],
  "base:sinew-belt:regular":["Sinew Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Sinew_Belt"]]],
  "base:forking-belt:regular":["Forking Belt","Belt","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Forking_Belt"]]],
  "charm:amethyst-charm:regular":["Amethyst Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Amethyst_Charm"]]],
  "charm:antidote-charm:regular":["Antidote Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Antidote_Charm"]]],
  "charm:cleansing-charm:regular":["Cleansing Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Cleansing_Charm"]]],
  "charm:dousing-charm:regular":["Dousing Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Dousing_Charm"]]],
  "charm:golden-charm:regular":["Golden Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Golden_Charm"]]],
  "charm:grounding-charm:regular":["Grounding Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Grounding_Charm"]]],
  "charm:ruby-charm:regular":["Ruby Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Ruby_Charm"]]],
  "charm:sapphire-charm:regular":["Sapphire Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Sapphire_Charm"]]],
  "charm:silver-charm:regular":["Silver Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Silver_Charm"]]],
  "charm:staunching-charm:regular":["Staunching Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Staunching_Charm"]]],
  "charm:stone-charm:regular":["Stone Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Stone_Charm"]]],
  "charm:thawing-charm:regular":["Thawing Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Thawing_Charm"]]],
  "charm:topaz-charm:regular":["Topaz Charm","Charm","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Topaz_Charm"]]],
  "flask:lesser-life-flask:regular":["Lesser Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Lesser_Life_Flask"]]],
  "flask:medium-life-flask:regular":["Medium Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Medium_Life_Flask"]]],
  "flask:greater-life-flask:regular":["Greater Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Greater_Life_Flask"]]],
  "flask:grand-life-flask:regular":["Grand Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Grand_Life_Flask"]]],
  "flask:giant-life-flask:regular":["Giant Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Giant_Life_Flask"]]],
  "flask:colossal-life-flask:regular":["Colossal Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Colossal_Life_Flask"]]],
  "flask:gargantuan-life-flask:regular":["Gargantuan Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gargantuan_Life_Flask"]]],
  "flask:transcendent-life-flask:regular":["Transcendent Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Transcendent_Life_Flask"]]],
  "flask:ultimate-life-flask:regular":["Ultimate Life Flask","Life Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Ultimate_Life_Flask"]]],
  "flask:lesser-mana-flask:regular":["Lesser Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Lesser_Mana_Flask"]]],
  "flask:medium-mana-flask:regular":["Medium Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Medium_Mana_Flask"]]],
  "flask:greater-mana-flask:regular":["Greater Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Greater_Mana_Flask"]]],
  "flask:grand-mana-flask:regular":["Grand Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Grand_Mana_Flask"]]],
  "flask:giant-mana-flask:regular":["Giant Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Giant_Mana_Flask"]]],
  "flask:colossal-mana-flask:regular":["Colossal Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Colossal_Mana_Flask"]]],
  "flask:gargantuan-mana-flask:regular":["Gargantuan Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gargantuan_Mana_Flask"]]],
  "flask:transcendent-mana-flask:regular":["Transcendent Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Transcendent_Mana_Flask"]]],
  "flask:ultimate-mana-flask:regular":["Ultimate Mana Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Ultimate_Mana_Flask"]]],
  "flask:anemic-flask:regular":["Anemic Flask","Mana Flask","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Anemic_Flask"]]],
  "unique:gatecrasher:regular":["Gatecrasher","Unverified slot","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Gatecrasher"]]],
  "unique:zalatl-s-ire:regular":["Zalatl's Ire","Unverified slot","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Zalatls_Ire"]]],
  'base:rattling-sceptre:regular':["Rattling Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre01.webp"]]],
  'base:stoic-sceptre:regular':["Stoic Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre02.webp"]]],
  'base:lupine-sceptre:regular':["Lupine Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre03.webp"]]],
  'base:omen-sceptre:regular':["Omen Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre04.webp"]]],
  'base:ochre-sceptre:regular':["Ochre Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre05.webp"]]],
  'base:shrine-sceptre:regular':["Shrine Sceptre","Sceptre","1.0.0",[["Fire","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre06a.webp"],["Ice","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre06b.webp"],["Lightning","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre06c.webp"]]],
  'base:devouring-sceptre:regular':["Devouring Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre07.webp"]]],
  'base:devotional-sceptre:regular':["Devotional Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre09.webp"]]],
  'base:wrath-sceptre:regular':["Wrath Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre10.webp"]]],
  'base:aromatic-sceptre:regular':["Aromatic Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre11.webp"]]],
  'base:hallowed-sceptre:regular':["Hallowed Sceptre","Sceptre","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre13.webp"]]],
  'base:broadhead-quiver:regular':["Broadhead Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverBroadhead.webp"]]],
  'base:fire-quiver:regular':["Fire Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverFire.webp"]]],
  'base:sacral-quiver:regular':["Sacral Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverSacral.webp"]]],
  'base:two-point-quiver:regular':["Two-Point Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverTwoPoint.webp"]]],
  'base:blunt-quiver:regular':["Blunt Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverBlunt.webp"]]],
  'base:primed-quiver:regular':["Primed Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverPrimed.webp"]]],
  'base:penetrating-quiver:regular':["Penetrating Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverPenetrating.webp"]]],
  'base:volant-quiver:regular':["Volant Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverVolant.webp"]]],
  'base:visceral-quiver:regular':["Visceral Quiver","Quiver","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Basetypes/QuiverVisceral.webp"]]],
  'base:ornate-buckler:regular':["Ornate Buckler","Buckler","1.0.0",[["77 Dex","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Buckler11.webp"],["91 Dex","https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Buckler03.webp"]]],
  'base:totemic-greatclub:regular':["Totemic Greatclub","Two Hand Mace","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Basetypes/2HMace10.webp"]]],
  'unclassified:chieftain-sword:regular':["Chieftain Sword","Two Hand Sword","1.0.0",[["View icon","https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Basetypes/2HSword10.webp"]]],
  // Launch currency and keys: exact named item pages, with pinned 1.0 metadata/icon matches.
  'currency:sanguine-iron:regular':["Sanguine Iron","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Sanguine_Iron"]]],
  'currency:sovereign-iron:regular':["Sovereign Iron","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Sovereign_Iron"]]],
  'currency:crimson-copper:regular':["Crimson Copper","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Crimson_Copper"]]],
  'currency:incurable-hide:regular':["Incurable Hide","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Incurable_Hide"]]],
  'currency:undying-hide:regular':["Undying Hide","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Undying_Hide"]]],
  'currency:crimson-leather:regular':["Crimson Leather","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Crimson_Leather"]]],
  'currency:auric-gold:regular':["Auric Gold","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Auric_Gold"]]],
  'currency:eternal-gold:regular':["Eternal Gold","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Eternal_Gold"]]],
  'currency:crimson-silver:regular':["Crimson Silver","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Crimson_Silver"]]],
  'currency:raw-bloodstone:regular':["Raw Bloodstone","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Raw_Bloodstone"]]],
  'currency:bloodvial-of-sevira:regular':["Bloodvial of Sevira","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Bloodvial_of_Sevira"]]],
  'currency:mark-of-silas:regular':["Mark of Silas","Stackable Currency","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Mark_of_Silas"]]],
  'fragment:sevira-s-first-signet:regular':["Sevira's First Signet","Pinnacle key","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Seviras_First_Signet"]]],
  'fragment:sevira-s-second-signet:regular':["Sevira's Second Signet","Pinnacle key","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Seviras_Second_Signet"]]],
  'fragment:sevira-s-third-signet:regular':["Sevira's Third Signet","Pinnacle key","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Seviras_Third_Signet"]]],
  // Exact 1.0 cards show the icon alongside its named base. Never match by asset filename.
  'unique:grasp-of-undeath:regular':["Grasp of Undeath","Wand","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Grasp_of_Undeath"]],503,"Galvanic Wand"],
  'unique:seske-s-spoon:regular':["Seske's Spoon","Dagger","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Seskes_Spoon"]],513,"Crone Knife"],
  'unique:viper-s-pledge:regular':["Viper's Pledge","Dagger","1.0.0",[["View on PoE2DB","https://poe2db.tw/us/Vipers_Pledge"]],472,"Bloodletting Dagger"],
  // Named 1.0 Unique source pages, not hotlinks or claims of first release.
  'unique:echo-of-kalandra:regular':["Echo of Kalandra","Two Hand Sword","1.0.0",[["View on Vaal","https://vaal.tools/uniques/echo_of_kalandra/"]]],
  'unique:graveturn-bell:regular':["Graveturn Bell","Wand","1.0.0",[["View on Vaal","https://vaal.tools/uniques/graveturn_bell/"]]],
  'unique:hinekora-s-will:regular':["Hinekora's Will","Amulet","1.0.0",[["View on Vaal","https://vaal.tools/uniques/hinekora_s_will/"]]],
  'unique:penance:regular':["Penance","Crossbow","1.0.0",[["View on Vaal","https://vaal.tools/uniques/penance/"]]],
  'unique:requiem:regular':["Requiem","One Hand Sword","1.0.0",[["View on Vaal","https://vaal.tools/uniques/requiem/"]]],
  'unique:seven-league-step:regular':["Seven-League Step","Boots","1.0.0",[["View on Vaal","https://vaal.tools/uniques/seven_league_step/"]]],
  'unique:silver-wolves-heirloom:regular':["Silver Wolves Heirloom","One Hand Sword","1.0.0",[["View on Vaal","https://vaal.tools/uniques/silver_wolves_heirloom/"]]],
  'unique:the-honoured-dead:regular':["The Honoured Dead","Helmet","1.0.0",[["View on Vaal","https://vaal.tools/uniques/the_honoured_dead/"]]],
  // Pinned Unique image pages: two archived 0.5.5 identities, all others 1.0.
  'unique:blackflame:regular':["Blackflame","Ring","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Rings/Uniques/Blackflame.png"]]],
  'unique:blue-tongue:regular':["Blue Tongue","One Hand Sword","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Bluetongue.png"]]],
  'unique:eshtera-s-path:regular':["Eshtera's Path","Ring","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Rings/Uniques/RimeveilSeal.png"]]],
  'unique:kalandra-s-touch:regular':["Kalandra's Touch","Ring","0.5.5",[["View icon","https://github.com/repoe-fork/poe2/blob/1905f2adc28e07848cb925605c24e2c8bbf82197/data/Art/2DItems/Rings/MirrorRing.png"]]],
  'unique:megalomaniac:regular':["Megalomaniac","Jewel","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Jewels/DeliriumJewel.png"]]],
  'unique:prism-of-belief:regular':["Prism of Belief","Jewel","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Jewels/Uniques/PrismOfBelief.png"]]],
  'unique:reverie:regular':["Reverie","Body armour","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Armours/BodyArmours/Uniques/HuskOfDreams.png"]]],
  'unique:safrin-s-resolve:regular':["Safrin's Resolve","Ring","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Rings/Uniques/EmberheartSeal.png"]]],
  'unique:the-road-warrior:regular':["The Road Warrior","Body armour","0.5.5",[["View icon","https://github.com/repoe-fork/poe2/blob/1905f2adc28e07848cb925605c24e2c8bbf82197/data/Art/2DItems/Armours/BodyArmours/Uniques/TheRoadWarrior.png"]]],
  'unique:zaida-s-longevity:regular':["Zaida's Longevity","Ring","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Rings/Uniques/StormforgedSeal.png"]]],
 };
 // All three exact Two-Stone variants appear on one named base page.
 const twoStoneArtworkQualifiers=Object.freeze({
  "base:two-stone-ring-cold-and-lightning-resistance:regular":"Cold and Lightning Resistance",
  "base:two-stone-ring-fire-and-cold-resistance:regular":"Fire and Cold Resistance",
  "base:two-stone-ring-fire-and-lightning-resistance:regular":"Fire and Lightning Resistance",
 });
 function itemArtLinks(row,record,reviewed){
  const proof=itemIcons[row.id];
  if(!proof||row.name!==proof[0]||row.slot!==proof[1]||record.name!==row.name||record.slot!==row.slot||
    row.kind!==record.kind||!row.id.startsWith(row.kind+':')||row.variant!=='regular'||record.variant!=='regular'||
    row.withdrawn_filter_notice||record.withdrawn_filter_notice||row.renamed_to||record.renamed_to)return null;
  const [,,version,icons]=proof, archive=version==='0.5.5';
  // A current fixed effect doesn't change the date of an archived icon.
  const olderIcon=archive&&row.fixed_unique_effects&&hasUniqueStats(row,reviewed);
  if(!olderIcon&&!!row.historical_identity!==archive)return null;
  if(archive&&((row.reviewed_properties&&!olderIcon)||record.identity_evidence?.version!==version||
   record.identity_evidence.archive_name!==row.name||!['historical','discontinued_historical'].includes(record.identity_evidence.status)))return null;
  if(proof[4]&&(record.current_item_reference?.item_id!==proof[4]||
    record.current_item_reference.base!==proof[5]||record.current_item_reference.vaal_name!==row.name))return null;
  if(row.id==='unique:blue-tongue:regular'&&(record.current_item_reference?.item_id!==465||
   record.current_item_reference.vaal_name!=='Bluetongue'))return null;
  const launchItem=['currency','fragment'].includes(row.kind);
  const namedBasePage=row.kind==='base'&&['Belt','Ring','Amulet'].includes(row.slot);
  const qualifier=twoStoneArtworkQualifiers[row.id]||null;
  if(namedBasePage&&((row.archive_variant_qualifier||null)!==qualifier||
     (record.archive_variant_qualifier||null)!==qualifier))return null;
  const namedMacePage=row.kind==='base'&&row.slot==='One Hand Mace';
  const namedCrossbowPage=row.kind==='base'&&row.slot==='Crossbow'&&
   ['base:cumbrous-crossbow:regular','base:dedalian-crossbow:regular','base:esoteric-crossbow:regular'].includes(row.id);
  const namedSwordPage=row.kind==='base'&&row.slot==='One Hand Sword'&&
   ['base:messer:regular','base:falchion:regular','base:dark-blade:regular'].includes(row.id);
  const namedIconPage=namedBasePage||namedMacePage||namedCrossbowPage||namedSwordPage||row.kind==='flask'||row.kind==='charm'||row.id==='unique:gatecrasher:regular'||row.id==='unique:zalatl-s-ire:regular';
  if(version==='1.0.0'&&(launchItem||namedIconPage)){
   const card='https://poe2db.tw/us/'+row.name.replace(/['’]/g,'').replaceAll(' ','_');
   if((launchItem&&(!row.filter_statuses?.includes('new')||
       !record.filter_notices?.some(n=>n.type==='new'&&n.source==='ggg-filter-1420:new:'+row.id)))||
      record.filter_notices?.some(n=>n.type==='removed')||record.identity_evidence||
      icons.length!==1||icons[0][1]!==card||
      (row.kind==='charm'?record.item_card_reference!==card:record.item_card_reference&&record.item_card_reference!==card))return null;
   const refs=iconReferences(row.name,icons,version);
   if(namedBasePage&&record.item_card_reference===card){
    const existing=itemCardReferenceLink(record,row);
    if(!existing)return null;
    refs.querySelector('a').replaceWith(existing);
   }
   refs.querySelector('a')?.setAttribute('aria-label',row.name+(qualifier?' ('+qualifier+')':'')+' artwork on PoE2DB');
   return [refs];
  }
  let source=null;
  if(row.kind!=='unique'){
   const card='https://poe2db.tw/us/'+row.name.replaceAll(' ','_');
   if(!record.item_card_reference&&icons.length>1)record={...record,item_card_reference:card};
   source=itemCardReferenceLink(record,row);
   if(!source||source.href!==card)return null;
   if(icons.length>1)source.textContent='View '+row.name+' variants on PoE2DB ↗';
  }
  const refs=iconReferences(row.name,icons,version);
  return source?[source,refs]:[refs];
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
 function uniqueRollReference(record,row,sources,verifiedBeltSlots=false){
  const proof=sources?.[record.change_source];
  if(proof?.kind!=='official'||proof.version!=='1.0.0'||!proof.item_keys?.includes(row.id)||
     !Object.hasOwn(leagueRolls,row.id)||row.kind!=='unique'||record.kind!=='unique'||
     row.variant!=='regular'||record.variant!=='regular'||row.historical_identity||record.identity_evidence||
     record.change_evidence!=='documented_change'||record.fields?.announcement?.status!=='official'||
     record.fields.announcement.source!==record.change_source||Object.keys(record.fields).length!==1)return null;
  const [name,slot,base,...rolls]=leagueRolls[row.id];
  const resolution=record.slot_resolution;
  const sourceSlot=resolution?.id===row.id&&resolution.name===row.name&&resolution.former==='Unverified slot'&&
    resolution.current===row.slot&&record.slot===row.slot&&
    /^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(resolution.source)?resolution.former:row.slot;
  if(row.name!==name||record.name!==name||sourceSlot!==slot||record.slot!==row.slot||
     (record.slot_evidence&&record.slot_evidence.base!==base))return null;
  const section=document.createElement('section'),heading=document.createElement('h4'),list=document.createElement('ul');
  const link=create('a','Selected 1.0 rolls · PoE2DB ↗');
  link.href='https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name).replaceAll("'",'%27');
  link.target='_blank';link.rel='noopener noreferrer';
  heading.append(link);
  if(!record.slot_evidence||record.slot_evidence.url===link.href)heading.append(' · '+base);
  for(const roll of rolls){
   if(verifiedBeltSlots&&roll==='Charm Slots: 1–3')continue;
   list.append(create('li',roll));
  }
  section.dataset.uniqueRollSource=link.href;
  section.append(heading,list);
  return section;
 }
 // These fixed effects come from the exact item cards, not the league index above.
 const weaponEffects=Object.freeze({
  "unique:belmund-s-bane:regular":["Belmunds_Bane","Batwing Brume (Level 14 shown on named tooltips)","Projectile Attacks Chain once more.","Each hit with this weapon Impales 5 times.","Extracting Impales restores 1% of the extracted damage as Life over 4 seconds.","Enemies you extract Impales from can never recover Life."],
  "unique:sable-edge:regular":["Sable_Edge","Feasting Blade (level 15 shown on PoE2DB)","Bleeding you inflict deals damage 100% faster.","25% increased Attack Speed while Leeching.","Life Leech effects stay active when your unreserved Life is full."]
 });
 function leagueWeaponNote(record,row,lookup){
  if(!Object.hasOwn(weaponEffects,row.id))return null;
  const [slug,grant,...effects]=weaponEffects[row.id];
  const href='https://poe2db.tw/us/'+slug;
  if(record.item_card_reference&&lookup?.href!==href)return null;
  const box=document.createElement('section'),heading=document.createElement('h4'),list=document.createElement('ul');
  const source=lookup||create('a','PoE2DB ↗');
  source.href=href;source.target='_blank';source.rel='noopener noreferrer';
  heading.append('1.0 item effects · ',source);
  for(const effect of effects)list.append(create('li',effect));
  box.dataset.uniqueUse=href;
  box.append(heading,create('p','Grants '+grant+'.'),list);
  return box;
 }
 // Direct PoE2DB item cards, checked separately from the league index on 2026-12-14.
 // Regular 1.0 modifiers only, including base implicits. Never derive stats from the artwork or old identity.
 // A trailing object keeps regular use and mutually exclusive bonuses separate from shared rolls.
 // The Fallen Formation: three current card blocks, not Pre 1.0.0 (https://vaal.tools/uniques/the_fallen_formation/).
 // Charm triggers and effects cross-checked with https://metabot.gg/en/path-of-exile-2/charms (1.0.0).
 const directCards=Object.freeze({
  // Exact 1.0 regular Unique Boots rolls; exclude separate GGG change figures and item variants.
  "unique:beetlebite:regular":["Beetlebite","Boots","Beetlebite","Evasion and Energy Shield: 60–120% increased"],
  "unique:birth-of-fury:regular":["Birth of Fury","Boots","Birth_of_Fury","Maximum Life: +40–60","Fire Resistance: +20–30%"],
  "unique:the-infinite-pursuit:regular":["The Infinite Pursuit","Boots","The_Infinite_Pursuit","Armour: 100–150% increased","Maximum Life: +80–100"],
  "unique:the-knight-errant:regular":["The Knight-errant","Boots","The_Knight-errant","Armour and Evasion: 60–100% increased"],
  "unique:windscream:regular":["Windscream","Boots","Windscream","Energy Shield: 50–100% increased","Intelligence: +10–20","Cast Speed for Curse Skills: 10–20% increased"],
  // Exact 1.0 regular Unique Helmet rolls, excluding the separately labeled GGG and Runemastered values.
  "unique:corona-of-the-red-sun:regular":["Corona of the Red Sun","Helmet","Corona_of_the_Red_Sun","Maximum Life +60–80","Fire Resistance +20–25%"],
  "unique:ezomyte-peak:regular":["Ezomyte Peak","Helmet","Ezomyte_Peak","Armour: 50–100% increased","Maximum Life +50–80","Life regeneration per second: 3–6"],
  "unique:radiant-grief:regular":["Radiant Grief","Helmet","Radiant_Grief","Evasion Rating: 80–100% increased"],
  // Exact current regular body-armour rolls independently matched in PoE2DB and Vaal item data.
  // These are extra rolls, not the GGG change fields shown separately below.
  "unique:apron-of-emiran:regular":["Apron of Emiran","Body armour","Apron_of_Emiran","Dexterity +10–20"],
  "unique:bristleboar:regular":["Bristleboar","Body armour","Bristleboar","Maximum Life +40–60"],
  "unique:decree-of-loyalty:regular":["Decree of Loyalty","Body armour","Decree_of_Loyalty","Strength and Intelligence +15–25","Maximum Chaos Resistance +1–5%","Defend with 150–200% of Armour while you have Energy Shield"],
  "unique:doryani-s-prototype:regular":["Doryani's Prototype","Body armour","Doryanis_Prototype","Armour and Evasion: 50–100% increased","Maximum Life +60–80"],
  "unique:enfolding-dawn:regular":["Enfolding Dawn","Body armour","Enfolding_Dawn","Armour and Energy Shield: 50–100% increased"],
  "unique:forgotten-warden:regular":["Forgotten Warden","Body armour","Forgotten_Warden","Deflection Rating +70–100 per 50 missing Energy Shield","Dexterity +20–30","Companions have 30–50% increased maximum Life","10–15% of damage from Deflected Hits is taken from a damageable Companion’s Life before yours"],
  "unique:foxshade:regular":["Foxshade","Body armour","Foxshade","Dexterity +20–30"],
  "unique:gloomform:regular":["Gloomform","Body armour","Gloomform","Dexterity +10–20","Fire Resistance +10–20%"],
  "unique:icetomb:regular":["Icetomb","Body armour","Icetomb","Strength +20–30","Intelligence +20–30"],
  "unique:pragmatism:regular":["Pragmatism","Body armour","Pragmatism","All Elemental Resistances +10–20%"],
  "unique:quatl-s-molt:regular":["Quatl's Molt","Body armour","Quatls_Molt","Evasion Rating: 60–80% increased","Gain Deflection Rating equal to 40–60% of Evasion Rating","Maximum Life +60–80","Life regeneration per second: 10–20"],
  "unique:redflare-conduit:regular":["Redflare Conduit","Body armour","Redflare_Conduit","Maximum Mana +50–70","Lightning Resistance +20–30%"],
  "unique:reverie:regular":["Reverie","Body armour","Reverie","Armour and Energy Shield: 100–150% increased","Chaos Resistance +17–23%"],
  "unique:the-brass-dome:regular":["The Brass Dome","Body armour","The_Brass_Dome","Allies in your Presence gain 10–15% of this item’s Armour","Armour: 500–600% increased","Stun Threshold +200–300"],
  "unique:the-mutable-star:regular":["The Mutable Star","Body armour","The_Mutable_Star","Armour and Energy Shield: 100–150% increased","Energy Shield Recharge Rate: 50–100% increased","Life regeneration per second: 25–35","Duration of Bleeding on you: 30–50% reduced","Ignite duration on you: 30–50% reduced"],
  // These four names differ in the two 1.0 item databases. Keep GGG’s launch names and original IDs.
  "unique:ancestral-commander:regular":["Ancestral Commander","Unverified slot","Ancestral_Arbalest","Physical damage: 75–110% increased","Spirit +30–50","Totem Life: 25–50% increased","Hits with this weapon add (1–2) to (3–4) Physical damage per 10 Spirit",{"property":"Bolts pierce one extra target. Totem Skills have 100% increased Reservation Efficiency. Placing a Ballista Totem places up to your Totem limit. Has Ancestral Bond.","databaseBase":"Piercing Crossbow","vaalSlug":"ancestral_arbalest","artwork":true}],
  "unique:blue-tongue:regular":["Blue Tongue","Unverified slot","Bluetongue","Added Physical damage: (6–8) to (10–12)",{"property":"Critical Hit Chance modifier +10%. Attack Speed: 10% increased. You can use Sword Skills even when you lack Mana. Damage: 100% increased while on Low Mana.","databaseBase":"Shortsword","vaalSlug":"bluetongue"}],
  "unique:conqueror-s-demand:regular":["Conqueror's Demand","Unverified slot","Pale_Sovereigns_Demand",{"property":"Grants one random Lesser Affinity and one random Moderate Affinity.","databaseBase":"Diamond","vaalSlug":"pale_sovereign_s_demand","artwork":true}],
  "unique:ervig-s-ruin:regular":["Ervig's Ruin","Unverified slot","Ervigs_Cane","Spell Physical Damage: 49–61% more","Cast Speed: 5–10% increased","Stun Buildup: 70–100% increased","Area of Effect: 10–20% increased",{"property":"Grants Crushing Earth and Fungal Terrain. You cannot be Light Stunned while Channelling. Enemies you Heavy Stun are permanently Crushed. Enemies you Hinder are Dazed.","databaseBase":"Druidic Staff","vaalSlug":"ervig_s_cane","artwork":true}],
  "unique:ab-aeterno:regular":["Ab Aeterno","Boots","Ab_Aeterno","Armour, Evasion and Energy Shield: 200–250% increased"],
  "unique:adonia-s-ego:regular":["Adonia's Ego","Wand","Adonias_Ego","Maximum Mana +100–150","Cast Speed: 15–30% increased"],
  "unique:alpha-s-howl:regular":["Alpha's Howl","Helmet","Alphas_Howl","Evasion Rating: 80–100% increased","Cold Resistance +50–75%"],
  "unique:arakaali-s-gift:regular":["Arakaali's Gift","Charm","Arakaalis_Gift",{"trigger":"You become Poisoned.","onUse":"Recover Mana equal to 15–20% of your Life Flask’s recovery amount."}],
  "unique:ashrend:regular":["Ashrend","Body armour","Ashrend","Maximum Life +40–60","Strength +10–20","Fire Resistance +30–40%"],
  "unique:atziri-s-contempt:regular":["Atziri's Contempt","Spear","Atziris_Contempt","Physical damage: 100–120% increased","Added Fire damage: (83–97) to (123–153)","Added Lightning damage: 1 to (193–207)","Attack Speed: 10–16% increased","Presence area of effect: 60–80% increased"],
  "unique:atziri-s-rule:regular":["Atziri's Rule","Staff","Atziris_Rule","Corrupted Spell Skill Gem levels +3–5","Maximum Life: 10–20% increased","Cast Speed: 10–20% increased","Intelligence +20–30","Spells that cost Life gain 80–120% of damage as extra Physical"],
  "unique:beira-s-anguish:regular":["Beira's Anguish","Charm","Beiras_Anguish","Chance to gain a charge on kill: 20–25%",{"trigger":"You become Ignited.","onUse":"Create Ignited Ground for 4 seconds. Its Ignite uses Fire damage equal to 500% of your maximum Life."}],
  "unique:belly-of-the-beast:regular":["Belly of the Beast","Body armour","Belly_of_the_Beast","Armour and Evasion: 100–150% increased","Maximum Life +100–150","Stun Threshold +100–150","Physical Thorns damage: (25–30) to (35–40)"],
  "unique:blackflame:regular":["Blackflame","Ring","Blackflame","Chaos Resistance +7–13%","Mana regeneration rate: 15–30% increased","Ignite magnitude: 80–100% increased","Ignite duration on enemies: 60–75% reduced"],
  "unique:bloodbarrier:regular":["Bloodbarrier","Buckler","Bloodbarrier","Block chance: 10–15% increased","Chaos Resistance +13–17%","Life regenerated per second: 5–10"],
  "unique:breath-of-the-mountains:regular":["Breath of the Mountains","Charm","Breath_of_the_Mountains","Charges used: 10–15% reduced",{"trigger":"You take Cold damage from a hit.","onUse":"Gain a Power Charge."}],
  "unique:cadiro-s-gambit:regular":["Cadiro's Gambit","Quiver","Cadiros_Gambit","Attack Speed: 7–10% increased"],
  "unique:carnage-heart:regular":["Carnage Heart","Amulet","Carnage_Heart","Strength +10–15","All Attributes +10–20","All Elemental Resistances +10–20%"],
  "unique:controlled-metamorphosis:regular":["Controlled Metamorphosis","Jewel","Controlled_Metamorphosis","All Elemental Resistances: −20% to −5%"],
  "unique:coward-s-legacy:regular":["Coward's Legacy","Belt","Cowards_Legacy","Flask charges used: 10–15% reduced","Strength: −20 to −10","Dexterity +20–30","Life and Mana recovered from flasks: 30–40% increased"],
  "unique:deathblow:regular":["Deathblow","Gloves","Deathblow","Armour and Evasion: 100–150% increased","Attack Speed: 5–10% increased","Life gained per kill: 20–30","Mana gained per kill: 20–30"],
  "unique:doedre-s-tenure:regular":["Doedre's Tenure","Gloves","Doedres_Tenure","Maximum Energy Shield +20–30","Intelligence +10–15"],
  "unique:dreadfist:regular":["Dreadfist","Gloves","Dreadfist","Armour: 60–100% increased","Critical Damage Bonus: 20–30% increased","Physical Thorns damage: (20–31) to (32–49)"],
  "unique:echo-of-kalandra:regular":["Echo of Kalandra","Unverified slot","Echo_of_Kalandra","All Attributes +10–15","Item rarity: 10–15% increased","Physical damage: 150–200% increased","Sword Skill Gem levels +5–10"],
  "unique:edyrn-s-tusks:regular":["Edyrn's Tusks","Body armour","Edyrns_Tusks","Armour: 120–160% increased","Physical Thorns damage: (15–20) to (25–30)"],
  "unique:empire-s-grasp:regular":["Empire's Grasp","Gloves","Empires_Grasp","Armour: 150–200% increased","Strength +20–30","Life gained per kill: 30–50"],
  "unique:for-utopia:regular":["For Utopia","Charm","For_Utopia",{"trigger":"You become Stunned.","onUse":"Defend with 200% of your Armour while active."}],
  "unique:forsaken-bangle:regular":["Forsaken Bangle","Charm","Forsaken_Bangle","Duration: 15–25% increased",{"trigger":"You take Chaos damage from a hit.","onUse":"While active, recoup 50% of Chaos damage prevented from hits as Life and Mana."}],
  "unique:fury-of-the-king:regular":["Fury of the King","Talisman","Fury_of_the_King","Flammability magnitude: 50–80% increased","Added Fire damage: (503–589) to (647–713)","Attack Speed: 15–20% reduced","Strength +30–40","Skills that need Glory generate 2–5 Glory every 2 seconds"],
  "unique:guiding-palm-of-the-eye:regular":["Guiding Palm of the Eye","Sceptre","Guiding_Palm_of_the_Eye","Added Cold damage to Attacks by allies in your Presence: (15–23) to (28–35)","Intelligence +20–30"],
  "unique:guiding-palm-of-the-heart:regular":["Guiding Palm of the Heart","Sceptre","Guiding_Palm_of_the_Heart","Added Fire damage to Attacks by allies in your Presence: (15–23) to (28–35)","Strength +20–30"],
  "unique:guiding-palm-of-the-mind:regular":["Guiding Palm of the Mind","Sceptre","Guiding_Palm_of_the_Mind","Added Lightning damage to Attacks by allies in your Presence: 1 to (56–70)","Dexterity +20–30"],
  "unique:hrimnor-s-hymn:regular":["Hrimnor's Hymn","Two Hand Mace","Hrimnors_Hymn","Stun buildup: 20–40% increased","Physical damage: 80–120% increased","Strength +10–15","Life gained per kill: 10–20"],
  "unique:igniferis:regular":["Igniferis","Amulet","Igniferis","Life regeneration per second: 2–4","Fire Resistance +10–20%","Mana regeneration rate: 20–30% increased"],
  "unique:immaculate-adherence:regular":["Immaculate Adherence","Amulet","Immaculate_Adherence","Spirit +10–15","Maximum Divinity: 0–100% increased"],
  "unique:irongrasp:regular":["Irongrasp","Body armour","Irongrasp","Armour and Evasion: 100–150% increased","Stun Threshold +100–150"],
  "unique:keeper-of-the-arc:regular":["Keeper of the Arc","Helmet","Keeper_of_the_Arc","Armour and Energy Shield: 240–340% increased","Life regenerated per second: 15–25","Mana regeneration rate: 15–25% increased"],
  "unique:legionstride:regular":["Legionstride","Boots","Legionstride","Armour +50–70","Stun Threshold +50–70"],
  "unique:ligurium-talisman:regular":["Ligurium Talisman","Amulet","Ligurium_Talisman","Intelligence (first roll) +10–15","Maximum Energy Shield +30–40","Additional Intelligence +20–30"],
  "unique:lifesprig:regular":["Lifesprig","Wand","Lifesprig","Maximum Mana +10–20","All Spell Skill levels +1–3","Cast Speed: 5–10% increased"],
  "unique:liminal-coil:regular":["Liminal Coil","Wand","Liminal_Coil","Spell hits gain 23–31% of damage as extra Chaos per Curse on the target","Spell hits gain 23–31% of damage as extra Physical per Curse on the target","Cast Speed: 7–13% increased"],
  "unique:marohi-erqi:regular":["Marohi Erqi","Two Hand Mace","Marohi_Erqi","Physical damage: 600–700% increased","Accuracy Rating: −300 to −200","Stun buildup: 40–60% increased"],
  "unique:melting-maelstrom:regular":["Melting Maelstrom","Flask","Melting_Maelstrom","Duration: 200–250% increased"],
  "unique:myris-uxor:regular":["Myris Uxor","Helmet","Myris_Uxor","Evasion Rating: 40–60% increased","Accuracy Rating +100–150","Maximum Mana +40–60"],
  "unique:nascent-hope:regular":["Nascent Hope","Charm","Nascent_Hope","Chance to gain a charge on kill: 20–25%",{"trigger":"You become Frozen.","onUse":"Energy Shield Recharge starts."}],
  "unique:ngamahu-s-chosen:regular":["Ngamahu's Chosen","Charm","Ngamahus_Chosen","Maximum charges: 30–40% increased",{"trigger":"You take Fire damage from a hit.","onUse":"Gain up to your maximum Rage."}],
  "unique:nightfall:regular":["Nightfall","Shield","Nightfall","Block chance: 10–20% increased","Armour: 350–450% increased","Cold Resistance +30–40%","Fire damage taken as Cold: 10–20%","Lightning damage taken as Cold: 10–20%"],
  "unique:obern-s-bastion:regular":["Obern's Bastion","Boots","Oberns_Bastion","Armour and Evasion: 150–200% increased","Life regenerated per second: 20–25","Chill duration on you: 30–50% reduced","Freeze duration on you: 30–50% reduced","Shock duration on you: 30–50% reduced"],
  "unique:olroth-s-resolve:regular":["Olroth's Resolve","Flask","Olroths_Resolve","Charges used: 100–150% increased"],
  "unique:original-sin:regular":["Original Sin","Ring","Original_Sin","Chaos Resistance (first roll) +7–13%","Additional Chaos Resistance +17–23%"],
  "unique:palm-of-the-dreamer:regular":["Palm of the Dreamer","Sceptre","Palm_of_the_Dreamer","Added Chaos damage to Attacks by allies in your Presence: (13–17) to (25–37)","All Attributes +7–13","Skill effect duration reduction: −13% to +13%"],
  "unique:powertread:regular":["Powertread","Boots","Powertread","Movement Speed: 15–20% increased","Evasion and Energy Shield: 60–80% increased","Intelligence +10–20"],
  "unique:rathpith-globe:regular":["Rathpith Globe","Focus","Rathpith_Globe","Energy Shield: 60–100% increased","Maximum Life +60–100"],
  "unique:rite-of-passage:regular":["Rite of Passage","Charm","Rite_of_Passage","Spirit possession on use: 10–20 seconds",{"trigger":"You kill a Rare or Unique enemy."}],
  "unique:runeseeker-s-call:regular":["Runeseeker's Call","Wand","Runeseekers_Call",{"property":"Only Runes fit in this wand."}],
  "unique:ryslatha-s-coil:regular":["Ryslatha's Coil","Belt","Ryslathas_Coil","Charm charges used: 10–15% reduced","Maximum Life +80–100","Life recovery rate from flasks: 30–50% increased","Maximum Physical Attack damage: 30–40% more"],
  "unique:sacred-flame:regular":["Sacred Flame","Sceptre","Sacred_Flame","Gain 40–60% of damage as extra Fire","Allies in your Presence regenerate 2–3% of their maximum Life per second","Allies in your Presence gain 20–30% of damage as extra Fire"],
  "unique:sanguis-heroum:regular":["Sanguis Heroum","Charm","Sanguis_Heroum","Charges gained per second: 0.15–0.2",{"trigger":"You start Bleeding.","onUse":"Create Consecrated Ground."}],
  "unique:serpent-s-egg:regular":["Serpent's Egg","Amulet","Serpents_Egg","Item rarity: 12–20% increased","All Attributes +10–20","Chaos Resistance +17–23%","Mana regeneration rate: 20–30% increased"],
  "unique:seven-league-step:regular":["Seven-League Step","Unverified slot","Seven-League_Step",{"property":"Featherweight Boots · 40% increased Movement Speed."}],
  "unique:strugglescream:regular":["Strugglescream","Amulet","Strugglescream","All Attributes +5–7"],
  "unique:sunsplinter:regular":["Sunsplinter","Shield","Sunsplinter","Evasion Rating: 100–300% increased"],
  "unique:the-auspex:regular":["The Auspex","Body armour","The_Auspex","Evasion Rating: 210–240% increased","Maximum Life +70–120"],
  "unique:the-black-cat:regular":["The Black Cat","Charm","The_Black_Cat","Duration: 10–20% increased",{"trigger":"You become Shocked.","onUse":"While active, Lightning damage from enemy hits against you is Unlucky."}],
  "unique:the-black-insignia:regular":["The Black Insignia","Helmet","The_Black_Insignia","Evasion Rating: 70–100% increased","Item rarity: 10–20% increased","Lightning Resistance +15–25%"],
  "unique:the-fall-of-the-axe:regular":["The Fall of the Axe","Charm","The_Fall_of_the_Axe",{"trigger":"You’re affected by a Slow.","onUse":"Gain Onslaught while active."}],
  "unique:the-fallen-formation:regular":["The Fallen Formation","Body armour","The_Fallen_Formation","Cooldown recovery rate: 15–20% increased","Armour and Evasion: 90–125% increased","Life regenerated per second: 8–12","Strength and Dexterity +10–20 (one roll for both)",{"property":"+60 Spirit. Grants Enduring Legacy.","presence":["Regenerate 2–4% of your maximum Life and 2–4% of your maximum Mana each second.","Gain 15–25% of the total Armour and 15–25% of the total Evasion on your equipped Armour items.","Gain added Attack Damage equal to 10–15% of your main-hand weapon’s damage."]}],
  "unique:the-last-lament:regular":["The Last Lament","Crossbow","The_Last_Lament","Cooldown recovery rate: 15–25% increased","Physical damage: 250–300% increased","Attack Speed: 10–20% increased","Reload speed: 40–60% reduced","Physical damage leeched as Life: 5–10%","Chance on kill to load one bolt into all Crossbow skills: 10–20%"],
  "unique:the-raven-s-flock:regular":["The Raven's Flock","Staff","The_Ravens_Flock","Cast Speed: 8–16% increased","Intelligence +20–30","Minion damage: 80–120% increased","Minion chance to inflict Gruelling Madness on hit: 10–20%","Spirit reservation efficiency of skills: 30–50% increased"],
  "unique:the-splinter-of-lorrata:regular":["The Splinter of Lorrata","Spear","Splinter_of_Lorrata","Added Physical damage: (2–3) to (6–8)"],
  "unique:titanrot-cataphract:regular":["Titanrot Cataphract","Body armour","Titanrot_Cataphract","Armour: 400–500% increased","Strength: 15–30% increased"],
  "unique:trampletoe:regular":["Trampletoe","Boots","Trampletoe","Armour: 50–100% increased"],
  "unique:treefingers:regular":["Treefingers","Gloves","Treefingers","Armour: 30–60% increased","Added Physical damage to Attacks: (6–10) to (12–16)","Stun buildup: 20–30% increased","Strength +15–20"],
  "unique:twisted-empyrean:regular":["Twisted Empyrean","Two Hand Mace","Twisted_Empyrean","Physical damage: 80–100% increased","Added Cold damage: (150–200) to (350–400)","Maximum Mana +300–400","Critical Hit Chance +4–6%","Damage taken from Mana before Life: 10–20%","Added Cold damage for attacks with this weapon: (6–8)% to (10–12)% of maximum Mana"],
  "unique:valako-s-roar:regular":["Valako's Roar","Charm","Valakos_Roar","Charges gained: 30–40% increased",{"trigger":"You take Lightning damage from a hit.","onUse":"Gain a Frenzy Charge."}],
  "unique:venopuncture:regular":["Venopuncture","Ring","Venopuncture","Added Physical damage to Attacks: (5–7) to (9–13)","Strength +20–30","Bleeding magnitude you inflict: 15–25% increased"],
  "unique:vow-of-noama:regular":["Vow of Noama","Body armour","Vow_of_Noama","Evasion and Energy Shield: 150–200% increased","Lightning Resistance +20–30%"]
 });
 // On these exact named Charms the normal panel already shows the trigger
 // and recovery/gain below. Keep the compiled source rows, not duplicate UI.
 function routineNamedCharm(row,lines){
  if(row.kind!=='unique'||row.slot!=='Charm'||row.variant!=='regular'||row.historical_identity||!Array.isArray(lines))return null;
  const map={
   'unique:breath-of-the-mountains:regular':["Breath of the Mountains","Breath_of_the_Mountains",[
    ['Trigger','Used when you take Cold damage from a Hit'],
    ['On use','Grants a Power Charge'],['Charge cost modifier','10–15% reduced']]],
   'unique:arakaali-s-gift:regular':["Arakaali's Gift","Arakaalis_Gift",[
    ['Trigger','Used when you become Poisoned'],
    ['Mana recovered on use','15–20% of the Life Flask’s Recovery Amount']]],
  };
  const proof=Object.hasOwn(map,row.id)&&map[row.id];
  if(!proof||row.name!==proof[0])return null;
  const source='https://poe2db.tw/us/'+proof[1];
  return proof[2].every(([label,value])=>lines.filter(x=>x[0]===label&&x[1]===value&&x[2]===source).length===1)?
   {source,shown:new Set(proof[2].map(x=>JSON.stringify([...x,source])))}:null;
 }
 function directCardReference(record,row,sources,reviewed,lookup){
  if(!Object.hasOwn(directCards,row.id)||Object.hasOwn(leagueRolls,row.id)||row.historical_identity||
     row.change_evidence!==record.change_evidence||row.filter_statuses?.includes('removed')||
     record.filter_notices?.some(n=>n.type==='removed')||record.renamed_to)return null;
  const [name,slot,slug,...rolls]=directCards[row.id];
  const note=typeof rolls.at(-1)==='object'?rolls.pop():null;
  const href='https://poe2db.tw/us/'+slug;
  if(![row,record].every(r=>r.kind==='unique'&&r.variant==='regular'&&r.name===name&&r.slot===slot)||
     (record.item_card_reference&&lookup?.href!==href))return null;
  const proof=sources?.[record.change_source];
  const patchPost=/^https:\/\/pathofexile2\.com\/community\/post\/683(?:\/comment\/1831)?#/;
  const mutableStar=row.id==='unique:the-mutable-star:regular'&&proof?.url==='https://pathofexile2.com/community/post/8957';
  const documented=record.change_evidence==='documented_change'&&proof?.kind==='official'&&
   proof.version==='1.0.0'&&proof.change_assertion==='documented_change'&&proof.item_keys?.includes(row.id)&&
   (patchPost.test(proof.url)||mutableStar)&&
   Object.values(record.fields).some(f=>f.status==='official'&&f.source===record.change_source);
  const prior=record.identity_evidence;
  const reviewedCurrent=record.change_evidence==='no_documented_change'&&!record.change_source&&row.reviewed_properties&&
   prior?.version==='0.5.5'&&prior.status==='historical'&&prior.archive_name===name&&
   reviewed?.some(([,value,source])=>value&&(source==='steam-27351993'||patchPost.test(source)));
  if(!documented&&!reviewedCurrent)return null;
  const databaseName=note?.vaalSlug&&record.aliases?.[0];
  if(note?.vaalSlug&&(!documented||slot!=='Unverified slot'||prior||record.item_card_reference||
     Object.keys(record.fields).length!==1||record.fields.announcement?.status!=='official'||
     record.fields.announcement.source!==record.change_source||
     typeof databaseName!=='string'||record.aliases?.length!==1||row.aliases?.length!==1||row.aliases[0]!==databaseName||
     databaseName.replace(/['’]/g,'').replaceAll(' ','_')!==slug||
     databaseName.replace(/['’ ]/g,'_').toLowerCase()!==note.vaalSlug))return null;
  const section=document.createElement('section'),heading=document.createElement('h4'),list=document.createElement('ul');
  const label=row.id==='unique:echo-of-kalandra:regular'?'Possible 1.0 modifiers':'Selected 1.0 rolls';
  const link=lookup||create('a','PoE2DB ↗');
  link.href=href;link.target='_blank';link.rel='noopener noreferrer';
  if(note){
   section.dataset.uniqueUse=href;
   if(databaseName&&note.artwork){
    link.textContent='Stats and artwork on PoE2DB ↗';
    link.dataset.uniqueArtworkReference='';
   }
   heading.append(note.trigger?'Normal Charm use · 1.0 · ':'1.0 item details · ',link);
   if(databaseName){
    const vaal=create('a','Vaal Tools ↗');
    vaal.href='https://vaal.tools/uniques/'+note.vaalSlug+'/';vaal.target='_blank';vaal.rel='noopener noreferrer';
    heading.append(' · ',vaal);
   }
   section.append(heading);
   if(databaseName)section.append(create('p','Listed in the 1.0 item databases as '+databaseName+' ('+note.databaseBase+').'));
   if(note.trigger){
    const use=document.createElement('dl');
    use.append(create('dt','Trigger'),create('dd',note.trigger));
    if(note.onUse)use.append(create('dt','On use'),create('dd',note.onUse));
    // Exact named Antidote Charm: mana and life recover in opposite directions.
    // The patch comparison still owns the older Life roll and Divine rule.
    if(row.id==='unique:arakaali-s-gift:regular'&&row.name==="Arakaali's Gift"&&row.slot==='Charm'&&
       documented&&proof.url==='https://pathofexile2.com/community/post/683#:~:text=Arakaali%27s%20Gift'&&
       proof.passage==='On use, recover Life equal to 40–60% of the Mana Flask’s recovery amount.'&&
       note.onUse==='Recover Mana equal to 15–20% of your Life Flask’s recovery amount.'&&routineNamedCharm(row,reviewed)){
     const life=create('dd','Recover Life equal to 40–60% of your Mana Flask’s recovery amount.');
     life.dataset.arakaaliCurrentLife='';
     const vaal=create('a','Vaal item data ↗');
     vaal.href='https://vaal.tools/uniques/arakaali_s_gift/';vaal.target='_blank';vaal.rel='noopener noreferrer';
     life.append(' ',vaal);
     use.append(create('dt','Also on use'),life);
    }
    section.append(use);
   }else section.append(create('p',note.property));
   if(rolls.length)section.append(create('h4',label));
  }else{
   heading.append(label+' · ',link);
   section.append(heading);
  }
  if(rolls.length){
   for(const roll of rolls)list.append(create('li',roll));
   section.dataset.uniqueRollSource=href;
   section.append(list);
  }
  if(note?.presence){
   const options=document.createElement('ol');
   for(const bonus of note.presence)options.append(create('li',bonus));
   section.append(create('h4','Allies in your Presence get one of these three bonuses'),options);
  }
  return section;
 }
 // PoE2DB, 14 Dec 2026: regular Unique sections of Tower_Shields, Targes,
 // Bucklers and Crest_Shields. No Runemastered, corruption or older-copy values.
 const shieldRolls=Object.freeze({
  "unique:alkem-eira:regular":[128,"Alkem Eira","Blazon Crest Shield","Alkem_Eira","Block chance: 15–20% increased","Armour and Energy Shield: 30–50% increased","Maximum Mana +50–70"],
  "unique:arvil-s-wheel:regular":[125,"Arvil's Wheel","Hardwood Targe","Arvils_Wheel","Armour and Evasion: 60–100% increased","Maximum Life +40–60","Maximum Mana +40–60","Skill Effect Duration: 30–50% increased"],
  "unique:calgyra-s-arc:regular":[324,"Calgyra's Arc","Ornate Buckler","Calgyras_Arc","Evasion Rating: 60–100% increased","Maximum Mana +60–100","Intelligence +10–20"],
  "unique:chernobog-s-pillar:regular":[318,"Chernobog's Pillar","Blacksteel Tower Shield","Chernobogs_Pillar","Armour: 100–150% increased","Fire Resistance +30–40%","Chaos Resistance +23–29%","Stun Threshold +150–200"],
  "unique:crest-of-ardura:regular":[131,"Crest of Ardura","Jingling Crest Shield","Crest_of_Ardura","Armour and Energy Shield: 60–100% increased","Intelligence +10–20","Mana Regeneration Rate: 30–50% increased","Cooldown Recovery Rate: 30–50% increased"],
  "unique:dionadair:regular":[119,"Dionadair","Splintered Tower Shield","Dionadair","Armour: 60–80% increased","Strength +10–15","Life regeneration per second: 3–5"],
  "unique:doomgate:regular":[121,"Doomgate","Braced Tower Shield","Doomgate","Block chance: 80–100% increased","Armour: 100–150% increased","Chaos Resistance +13–17%","Damage you take from blocked hits: 25–40%"],
  "unique:dunkelhalt:regular":[319,"Dunkelhalt","Leather Buckler","Dunkelhalt","Block chance: 20–30% increased","Evasion Rating +20–30"],
  "unique:eyes-of-the-runefather:regular":[420,"Eyes of the Runefather","Venerable Defender","Eyes_of_the_Runefather","Armour and Evasion: 300–400% increased","Cold Resistance +40–50%"],
  "unique:feathered-fortress:regular":[127,"Feathered Fortress","Crescent Targe","Feathered_Fortress","Strength +20–30","Dexterity +20–30","Fire Resistance +20–30%","Cold Resistance +20–30%"],
  "unique:kaltenhalt:regular":[380,"Kaltenhalt","Ridged Buckler","Kaltenhalt","Evasion Rating: 80–120% increased"],
  "unique:lycosidae:regular":[123,"Lycosidae","Rampart Tower Shield","Lycosidae","Block chance: 10–15% increased","Armour: 60–100% increased"],
  "unique:mahuxotl-s-machination:regular":[238,"Mahuxotl's Machination","Omen Crest Shield","Mahuxotls_Machination","Effect of Socketed Soul Cores: 66–333% increased","Armour and Energy Shield: 333–666% increased"],
  "unique:nocturne:regular":[320,"Nocturne","Wooden Buckler","Nocturne","Maximum Mana +60–80","All Elemental Resistances +10–15%"],
  "unique:oaksworn:regular":[129,"Oaksworn","Sigil Crest Shield","Oaksworn","Block chance: 20–30% increased","Armour and Energy Shield: 80–120% increased","Chaos Resistance +17–23%"],
  "unique:rise-of-the-phoenix:regular":[132,"Rise of the Phoenix","Omen Crest Shield","Rise_of_the_Phoenix","Fire Resistance +20–25%"],
  "unique:rondel-de-ezo:regular":[321,"Rondel de Ezo","Plated Buckler","Rondel_de_Ezo","Evasion Rating: 50–150% increased","Dexterity +10–20"],
  "unique:saffell-s-frame:regular":[130,"Saffell's Frame","Emblem Crest Shield","Saffells_Frame","Fire Resistance +15–25%","Cold Resistance +15–25%","Lightning Resistance +15–25%"],
  "unique:silverthorne:regular":[323,"Silverthorne","Spiked Buckler","Silverthorne","Evasion Rating: 60–100% increased","All Elemental Resistances +10–15%"],
  "unique:svalinn:regular":[240,"Svalinn","Crucible Tower Shield","Svalinn","Maximum Runic Ward +50–100","Armour: 200–300% increased","Damage you take from blocked hits: 0–20%"],
  "unique:the-surrender:regular":[124,"The Surrender","Vaal Tower Shield","The_Surrender","Block chance: 40–60% increased","Armour: 150–200% increased","Stun Threshold +150–200"],
  "unique:window-to-paradise:regular":[316,"Window to Paradise","Barricade Tower Shield","Window_to_Paradise","Armour: 60–120% increased","Maximum Mana +60–100","All Elemental Resistances +10–15%"],
  "unique:wulfsbane:regular":[120,"Wulfsbane","Painted Tower Shield","Wulfsbane","Maximum Life +40–60","Strength +10–15","Stun Threshold +60–80"]
 });
 // Exact regular Unique modifiers matched in PoE2DB and PoB v0.26.0 sceptre.lua.
 const sceptreRolls=Object.freeze({
  "unique:font-of-power:regular":[221,"Font of Power","Omen Sceptre","Font_of_Power","Spirit: 30–50% increased","Maximum Mana +40–60","Mana Regeneration Rate: 20–30% increased"],
  "unique:sylvan-s-effigy:regular":[443,"Sylvan's Effigy","Stoic Sceptre","Sylvans_Effigy","Spirit: 50–75% increased","Allies in your Presence regenerate 50–100 Life per second","All Attributes +6–12","Companions deal 50–100% increased damage to your Marked targets"],
  "unique:the-dark-defiler:regular":[220,"The Dark Defiler","Rattling Sceptre","The_Dark_Defiler","Maximum Mana +20–30","Intelligence +5–10","Mana Regeneration Rate: 10–30% increased"]
 });
 // Exact regular 1.0 Wands: PoE2DB /Wands and exact Vaal item pages; RePoE
 // 70f3cab9 confirms display identity/slot, not modifiers. No legacy or corrupted rolls.
 const wandRolls=Object.freeze({
  "unique:cursecarver:regular":[328,"Cursecarver","Acrid Wand","Cursecarver","Spell Damage: 34–44% more","Cast Speed: 10–20% increased","Mana Regeneration Rate: 30–50% increased"],
  "unique:enezun-s-charge:regular":[209,"Enezun's Charge","Volatile Wand","Enezuns_Charge","Spell Damage: 36–45% more","Critical Hit Chance for Spells: 30–50% increased","Mana gained per enemy killed: 10–15"],
  "unique:grasp-of-undeath:regular":[503,"Grasp of Undeath","Galvanic Wand","Grasp_of_Undeath","40–60% more Spell Damage when your spells remove 100% of your maximum Life from a nearby Minion"],
  "unique:sanguine-diviner:regular":[207,"Sanguine Diviner","Bone Wand","Sanguine_Diviner","Spell Damage: 35–45% more","Life gained per enemy killed: 10–15"],
  "unique:the-wicked-quill:regular":[327,"The Wicked Quill","Withered Wand","The_Wicked_Quill","Spell Damage: 31–41% more","Maximum Mana +60–100","Chaos Resistance +7–13%"]
 });
 function exactMoonGrants(envelope,row){
  const g=envelope?.current_shattered_moon_grants,p=envelope?.current_projected_tooltip;
  if(row.id!=='unique:shattered-moon:regular'||row.name!=='Shattered Moon'||row.slot!=='Wand'||
     row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
     envelope?.record?.current_item_reference?.item_id!==467||p?.build!=='1.0.0b'||
     g?.base!=='Frigid Wand'||g.base!==p.base||g.inherited!=='Shard of Winter'||
     g.trigger!=='Bloodmoon Crystals'||g.trigger_level!==11||
     g.base_source!=='https://vaal.tools/items/wand_frigid_wand/'||
     g.trigger_source!=='https://poe2db.tw/us/Shattered_Moon'||
     g.named_source!=='https://mobalytics.gg/poe-2/database/weapons/shattered-moon')return null;
  return g;
 }
 function namedSpearGrantDisplay(envelope,row,skillName){
  const p=envelope?.current_weapon_tooltip,r=envelope?.record,ref=r?.current_item_reference;
  const exact={
   'unique:riptide:regular':['Riptide','Seaglass Spear',484,'riptide','Riptide','riptide',"Tasalio's Charge",'tasalio_s_charge',15,'The item data does not give a fixed skill level.'],
   'unique:spire-of-ire:regular':['Spire of Ire','Helix Spear',343,'spire_of_ire','Spire_of_Ire','spire-of-ire','Chaotic Surge','chaotic_surge',14,'The item data lists skill levels 1–20.'],
   'unique:the-ordained:regular':['The Ordained','Grand Spear',435,'the_ordained','The_Ordained','the-ordained','Righteous Descent','righteous_descent',18,'The item data lists skill levels 1–20.']
  }[row.id];
  if(!exact||envelope.id!==row.id||row.historical_identity||!p||!ref)return null;
  const [name,base,id,vaal,db,moba,skill,slug,level,scope]=exact;
  const primary='https://vaal.tools/uniques/'+vaal+'/',secondary='https://poe2db.tw/us/'+db;
  if(skillName!==skill||![row,r,p].every(x=>x.name===name&&x.slot==='Spear'&&x.kind==='unique'&&x.variant==='regular')||
     p.build!=='1.0.0b'||p.base!==base||ref.base!==base||ref.item_id!==id||ref.vaal_name!==name||
     ref.item_url!==primary||p.primary_source!==primary||p.secondary_source!==secondary||
     p.grants.filter(g=>g===skill).length!==1)return null;
  const info=create('span','Reported skill level: '+level+'. '+scope+' ');
  info.dataset.itemReportedGrantLevel=slug;
  for(const [label,url] of [['PoE2DB tooltip ↗',secondary],['Mobalytics tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/'+moba]]){
   const link=create('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   if(info.lastChild.nodeType===1)info.append(' · ');
   info.append(link);
  }
  return info;
 }
 const CURRENT_NAMED_CASTER_GRANT_RANGES={
  'unique:font-of-power:regular':['Font of Power','Omen Sceptre','Sceptre',221,'font_of_power','Malice','malice',4381,510,8999],
  'unique:cursecarver:regular':['Cursecarver','Acrid Wand','Wand',328,'cursecarver','Decompose','decompose',4043,432,8916],
  'unique:sanguine-diviner:regular':['Sanguine Diviner','Bone Wand','Wand',207,'sanguine_diviner','Bone Blast','bone_blast',4377,506,8994],
  'unique:the-wicked-quill:regular':['The Wicked Quill','Withered Wand','Wand',327,'the_wicked_quill','Chaos Bolt','chaos_bolt',619,392,189],
  'unique:sire-of-shards:regular':['Sire of Shards','Chiming Staff','Staff',326,'sire_of_shards','Sigil of Power','sigil_of_power',574,178,119],
  'unique:enezun-s-charge:regular':["Enezun's Charge",'Volatile Wand','Wand',209,'enezun_s_charge','Volatile Dead','volatile_dead',497,5,105],
  'unique:taryn-s-shiver:regular':["Taryn's Shiver",'Gelid Staff','Staff',211,'taryn_s_shiver','Freezing Shards','freezing_shards',4038,426,8914]
 };
 function currentNamedCasterGrantRange(record,row,envelope,proof,skill){
  if(!Object.hasOwn(CURRENT_NAMED_CASTER_GRANT_RANGES,row.id)||envelope.id!==row.id||row.historical_identity)return null;
  const [name,base,slot,id,itemSlug,skillName,skillSlug,skillBase,gem,effect]=CURRENT_NAMED_CASTER_GRANT_RANGES[row.id];
  const p=envelope.current_weapon_tooltip,url='https://vaal.tools/uniques/'+itemSlug+'/';
  if(p?.build!=='1.0.0b'||![row,record,p].every(x=>x.name===name&&x.slot===slot&&x.kind==='unique'&&x.variant==='regular')||
     proof.item_id!==id||proof.base!==base||proof.vaal_name!==name||proof.item_url!==url||
     p.base!==base||p.primary_source!==url||!p.grants?.includes(skillName)||
     skill.role!=='base_skill'||skill.name!==skillName||skill.slug!==skillSlug||
     skill.base_item_id!==skillBase||skill.skill_gem_id!==gem||skill.granted_effect_id!==effect)return null;
  if(row.id==='unique:font-of-power:regular'&&(p.unique_id!==221||p.base_id!==2245||
     !p.native?.includes('When a Party Member in your Presence casts a Spell, sacrifice 20% of Mana and they Leech that Mana')))return null;
  return {url,skillSlug};
 }
 function exactViperGrantRange(envelope,row){
  const r=envelope?.record,p=envelope?.current_weapon_tooltip,proof=r?.current_item_reference,g=envelope?.current_viper_blood_sacrifice_range;
  if(envelope?.id!==row.id||row.id!=='unique:viper-s-pledge:regular'||row.historical_identity||
    ![row,r,p].every(x=>x?.name==="Viper's Pledge"&&x.slot==='Dagger'&&x.kind==='unique'&&x.variant==='regular')||
    p.unique_id!==472||p.base_id!==2128||p.base!=='Bloodletting Dagger'||p.grants?.join('|')!=='Blood Sacrifice (level 10)'||
    proof?.item_id!==472||proof.base!==p.base||proof.item_url!==p.primary_source||proof.skills?.length!==1||
    g?.build!=='1.0.0c'||g.unique_id!==472||g.base_id!==2128||g.skill!=='Blood Sacrifice'||g.min!==1||g.max!==20||
    g.skill_base_id!==5860||g.effect_id!==794||g.skill_gem_id!==1435||
    g.source!==p.primary_source||g.source!=='https://vaal.tools/uniques/viper_s_pledge/'||
    g.example_source!=='https://poe2db.tw/us/Vipers_Pledge'||g.second_example_source!=='https://poe2k.com/db/uniques/vipers-pledge')return null;
  const skill=proof.skills[0];
  return skill.name===g.skill&&skill.slug==='blood_sacrifice'&&skill.role==='item_cast'&&skill.base_item_id===g.skill_base_id&&
    skill.granted_effect_id===g.effect_id&&skill.skill_gem_id===g.skill_gem_id&&
    skill.note==='Level 10. Sacrifices 25% of maximum Life to grant Blood Sacrament.'?g:null;
 }
 function currentItemReference(record,row,envelope){
  const proof=record.current_item_reference;
  if(!proof||!row.current_item_reference||record.kind!=='unique'||record.variant!=='regular'||
    !/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(proof.item_url||''))return [];
  const section=document.createElement('section');
  section.dataset.currentItemReference='';
  section.setAttribute('aria-label',proof.skills.length?'1.0 item skills':'1.0 item reference');
  const source=(url,label)=>{
   const link=create('a',label+' ↗');
   link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.className='entity-link';
   return link;
  };
  const heading=create('p');
  heading.append(create('strong',proof.skills.length?'1.0 item skills':'1.0 item reference'),
   ' · ',proof.base,' · ',source(proof.item_url,'Vaal item data'));
  section.append(heading);
  if(proof.skills.length){
   const types={base_skill:'Base skill',item_cast:'Item cast',persistent_grant:'Persistent item skill',trigger:'Triggered effect',conditional:'Conditional'};
   const details=document.createElement('dl');
   const moon=exactMoonGrants(envelope,row);
   const anchor=envelope?.current_tidebreaker_anchor_cooldown;
   const tidebreaker=row.id==='unique:tidebreaker:regular'&&row.name==='Tidebreaker'&&row.slot==='Two Hand Mace'&&
    row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&proof.item_id===334&&proof.base==='Pointed Maul'&&
    envelope?.current_weapon_tooltip?.build==='1.0.0b'&&anchor?.seconds===2&&anchor.skill_id===514&&
    anchor.source==='https://vaal.tools/skills/anchor_drop/'&&anchor.corroboration==='https://poe2db.tw/us/Anchor_Drop';

   const spire=row.id==='unique:spire-of-ire:regular'&&row.name==='Spire of Ire'&&row.slot==='Spear'&&
    row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&proof.item_id===343&&proof.base==='Helix Spear'&&
    proof.vaal_name===row.name&&proof.item_url==='https://vaal.tools/uniques/spire_of_ire/'&&
    envelope?.current_weapon_tooltip?.build==='1.0.0b'&&envelope.current_weapon_tooltip.native?.includes(
     'When you Consume a Charge Trigger Chaotic Surge to gain 2 Chaos Surges');
   let spireContext;
   const linkedSkillPayoffs=[];
   for(const skill of proof.skills){
    const title=source('https://vaal.tools/skills/'+skill.slug+'/',skill.name);
    const term=document.createElement('dt');
    const moonTrigger=moon&&skill.name===moon.trigger&&skill.role==='trigger';
    term.append(title);
    if(moonTrigger)term.append(' (Level '+moon.trigger_level+' shown on named tooltips)');
    const palm=row.id==='unique:palm-of-the-dreamer:regular'&&row.name===record.name&&row.name==='Palm of the Dreamer'&&
     row.kind==='unique'&&row.variant==='regular'&&row.slot==='Sceptre'&&!row.historical_identity&&
     proof.item_id===374&&proof.base==='Shrine Sceptre'&&proof.item_url==='https://vaal.tools/uniques/palm_of_the_dreamer/'&&
     envelope?.current_weapon_tooltip?.unique_id===374&&envelope.current_weapon_tooltip.grants.includes('Impurity')&&
     skill.name==='Impurity'&&skill.slug==='impurity'&&skill.role==='persistent_grant'&&skill.granted_effect_id===72&&skill.skill_gem_id===91;
    const viper=exactViperGrantRange(envelope,row);
    const skillNote=palm?'While active, the aura raises Chaos Resistance for you and allies in your Presence.':viper?
     'At level 10, Blood Sacrifice costs 25% of maximum Life to grant Blood Sacrament.':skill.note;
    const value=create('dd',types[skill.role]+(skillNote?' · '+skillNote:''));
    if(row.id==='unique:ervig-s-ruin:regular'&&record.name==="Ervig's Ruin"&&row.name===record.name&&
       row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&!record.historical_identity&&
       row.slot==='Staff'&&record.slot===row.slot&&proof.item_id===461&&proof.base==='Druidic Staff'&&
       proof.vaal_name==="Ervig's Cane"&&proof.item_url==='https://vaal.tools/uniques/ervig_s_cane/'&&
       skill.name==='Crushing Earth'&&skill.slug==='crushing_earth'&&skill.role==='base_skill'&&
       skill.base_item_id===3859&&skill.granted_effect_id===228&&skill.skill_gem_id===248){
     const level=create('span','Level 4 from the Druidic Staff base');
     level.dataset.itemErvigInheritedLevel='';
     value.append(' · ',level,' · ',source('https://poe2k.com/db/uniques/ervigs-cane','Level 4 on Ervig’s tooltip'));
    }
    const observedRange=currentNamedCasterGrantRange(record,row,envelope,proof,skill);
    if(observedRange){
     const range=create('span',' · 1.0.0c item data lists skill levels 1–20, not character level requirements. Which levels you can find isn’t confirmed. ');
     range.dataset.namedCasterGrantRange=observedRange.skillSlug;
     range.append(source(observedRange.url,'1.0.0c grant source'));
     value.append(range);
    }
    const burden=envelope?.current_burden_sigil_range,p=envelope?.current_weapon_tooltip;
    if(envelope?.id===row.id&&row.id==='unique:the-burden-of-shadows:regular'&&
       [row,record,p].every(x=>x?.name==='The Burden of Shadows'&&x.slot==='Staff'&&x.kind==='unique'&&x.variant==='regular')&&
       !row.historical_identity&&!record.historical_identity&&proof.item_id===248&&proof.base===p.base&&p.base==='Chiming Staff'&&
       p.build==='1.0.0b'&&p.equip.level===56&&p.equip.intelligence===46&&p.grants.length===1&&p.grants[0]==='Sigil of Power'&&
       p.existing_grant_names?.length===1&&p.existing_grant_names[0]==='Sigil of Power'&&
       proof.skills.length===1&&skill.name==='Sigil of Power'&&skill.slug==='sigil_of_power'&&skill.role==='base_skill'&&
       skill.base_item_id===574&&skill.skill_gem_id===178&&skill.granted_effect_id===119&&
       burden?.build==='1.0.0c'&&burden.unique_id===248&&burden.base_id===2202&&burden.line_index===0&&
       burden.skill===skill.name&&burden.skill_base_id===skill.base_item_id&&burden.skill_gem_id===skill.skill_gem_id&&
       burden.effect_id===skill.granted_effect_id&&burden.min===1&&burden.max===20&&
       burden.source===proof.item_url&&burden.source===p.primary_source&&burden.source==='https://vaal.tools/uniques/the_burden_of_shadows/'){
     const range=create('span',' · Levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ');
     range.dataset.burdenSigilRange='';range.append(source(burden.source,'1.0.0c grant source'));value.append(range);
    }
    if(viper){
     const range=create('span',' · Levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ');
     range.dataset.viperBloodSacrificeRange='';range.append(source(viper.source,'1.0.0c grant source'),' · ',source(viper.example_source,'Level 10 tooltip'));value.append(range);
    }
    if(palm){value.dataset.exactImpurityNote='';value.append(' ',source('https://poe2db.tw/us/Impurity','Impurity skill stats'));}
    if(row.id==='unique:sacred-flame:regular'&&row.name===record.name&&row.name==='Sacred Flame'&&
      row.kind==='unique'&&row.variant==='regular'&&row.slot==='Sceptre'&&!row.historical_identity&&
      proof.item_id===229&&proof.base==='Shrine Sceptre'&&proof.item_url==='https://vaal.tools/uniques/sacred_flame/'&&
      envelope?.current_weapon_tooltip?.unique_id===229&&envelope.current_weapon_tooltip.grants.includes('Purity of Fire')&&
      skill.name==='Purity of Fire'&&skill.slug==='purity_of_fire'&&skill.role==='base_skill'&&
      skill.granted_effect_id===69&&skill.skill_gem_id===88){
     const note=create('p','While active, Purity of Fire grants Fire Resistance to you and allies in your Presence. ');
     note.dataset.exactSacredFlameAura='';
     note.append(source('https://vaal.tools/skills/purity_of_fire/','Purity of Fire skill data'));
     linkedSkillPayoffs.push(note);
    }
    if(row.id==='unique:guiding-palm-of-the-eye:regular'&&row.name===record.name&&row.name==='Guiding Palm of the Eye'&&
      row.kind==='unique'&&row.variant==='regular'&&row.slot==='Sceptre'&&!row.historical_identity&&
      proof.item_id===223&&proof.base==='Shrine Sceptre'&&proof.item_url==='https://vaal.tools/uniques/guiding_palm_of_the_eye/'&&
      envelope?.current_weapon_tooltip?.unique_id===223&&envelope.current_weapon_tooltip.grants.includes('Purity of Ice')&&
      skill.name==='Purity of Ice'&&skill.slug==='purity_of_ice'&&skill.role==='persistent_grant'&&
      skill.granted_effect_id===70&&skill.skill_gem_id===89){
     const note=create('p','While active, Purity of Ice grants Cold Resistance to you and allies in your Presence. ');
     note.dataset.exactGuidingEyeAura='';
     note.append(source('https://vaal.tools/skills/purity_of_ice/','Purity of Ice skill data'));
     linkedSkillPayoffs.push(note);
    }
    if(row.id==='unique:guiding-palm-of-the-mind:regular'&&row.name===record.name&&row.name==='Guiding Palm of the Mind'&&
      row.kind==='unique'&&row.variant==='regular'&&row.slot==='Sceptre'&&!row.historical_identity&&
      proof.item_id===224&&proof.base==='Shrine Sceptre'&&proof.item_url==='https://vaal.tools/uniques/guiding_palm_of_the_mind/'&&
      envelope?.current_weapon_tooltip?.unique_id===224&&envelope.current_weapon_tooltip.grants.includes('Purity of Lightning')&&
      skill.name==='Purity of Lightning'&&skill.slug==='purity_of_lightning'&&skill.role==='persistent_grant'&&
      skill.granted_effect_id===71&&skill.skill_gem_id===90){
     const note=create('p','While active, Purity of Lightning grants Lightning Resistance to you and allies in your Presence. ');
     note.dataset.exactGuidingMindAura='';
     note.append(source('https://vaal.tools/skills/purity_of_lightning/','Purity of Lightning skill data'));
     linkedSkillPayoffs.push(note);
    }
    if(row.id==='unique:death-s-hand:regular'&&row.name===record.name&&row.name==="Death's Hand"&&
      row.kind==='unique'&&row.variant==='regular'&&row.slot==='Sceptre'&&!row.historical_identity&&
      proof.item_id===483&&proof.base==='Clasped Sceptre'&&proof.item_url==='https://vaal.tools/uniques/death_s_hand/'&&
      envelope?.current_projected_tooltip?.base==='Clasped Sceptre'&&envelope.current_projected_tooltip.grants.includes('Heart of Ice')&&
      skill.name==='Heart of Ice'&&skill.slug==='heart_of_ice'&&skill.role==='base_skill'&&skill.granted_effect_id===505&&skill.skill_gem_id===1041){
     const note=create('p','Heart of Ice also makes enemies in your Presence easier to Freeze. It does not Freeze them on its own. ');
     note.dataset.exactDeathsHandFreezeThreshold='';
     note.append(source('https://vaal.tools/skills/heart_of_ice/','Heart of Ice skill data'));
     linkedSkillPayoffs.push(note);
    }
    if(spire&&skill.name==='Chaotic Surge'&&skill.slug==='chaotic_surge'&&skill.role==='trigger'&&
       skill.skill_gem_id===1021&&skill.granted_effect_id===483){
     const observed=namedSpearGrantDisplay(envelope,row,skill.name);
     if(observed)value.append(' · ',observed);
    }
    if(moonTrigger){
     value.append(' · ',source(moon.trigger_source,'PoE2DB tooltip example'),' · ',source(moon.named_source,'Mobalytics tooltip example'));
     if(skill.skill_gem_id===1350&&skill.base_item_id===5723&&skill.granted_effect_id===697&&skill.slug==='bloodmoon_crystals'){
      const payoff=create('p','Fires four fragments that explode after 1.5 seconds in a 1 m radius. At level 11, the explosions deal unscalable Physical damage equal to 8.1% of the target’s highest expected remaining Bleed damage. Up to 20 fragments can be active, and the skill can’t inflict Bleeding. ');
      payoff.dataset.bloodmoonCrystalsPayoff='';
      payoff.append(source('https://poe2db.tw/us/Bloodmoon_Crystals','PoE2DB skill data'));
      linkedSkillPayoffs.push(payoff);
     }
    }
    if(tidebreaker&&skill.name==='Anchor Drop'&&skill.skill_gem_id===514&&skill.role==='trigger'){
     const cooldown=create('span','2-second base cooldown');cooldown.dataset.itemAnchorDropCooldown='';
     value.append(' · ',cooldown,' · ',source(anchor.corroboration,'PoE2DB skill data'));
     if(proof.vaal_name==='Tidebreaker'&&proof.item_url==='https://vaal.tools/uniques/tidebreaker/'&&
        skill.slug==='anchor_drop'&&skill.base_item_id===4385&&skill.granted_effect_id===8996){
      const named=create('span','Reported skill level: 11. ');
      named.dataset.itemReportedGrantLevel='anchor_drop';
      named.append(source('https://poe2db.tw/us/Tidebreaker','PoE2DB named tooltip'),' · ',
       source('https://mobalytics.gg/poe-2/database/weapons/tidebreaker','Mobalytics named tooltip'));
      value.append(' · ',named);
     }
    }
    const harbinger=envelope?.current_sadists_harbinger;
    if(row.id==='unique:sadist-s-mercy:regular'&&row.name==="Sadist's Mercy"&&row.slot==='Mace'&&
       proof.item_id===432&&proof.base==='Flanged Mace'&&envelope.current_weapon_tooltip?.build==='1.0.0b'&&
       skill.name==='Harbinger of Madness'&&skill.skill_gem_id===1181&&skill.role==='persistent_grant'&&
       harbinger?.kill_interval_seconds===0.05&&harbinger.kill_enemy_life_percent===8&&
       harbinger.more_per_enemy_power_percent===5&&harbinger.radius_metres===2&&
       harbinger.source==='https://vaal.tools/skills/harbinger_of_madness/'&&harbinger.corroboration==='https://poe2db.tw/us/Harbinger_of_Madness'){
     const note=create('p');note.dataset.itemSadistsHarbinger='';
     note.append('Apparitions can spawn when you hit Rare or Unique enemies, or when you kill an enemy with a melee hit. The kill trigger is limited to once every 0.05 seconds. The explosions have a 2 m radius. Apparitions from kills add unscalable Physical damage equal to 8% of that enemy’s Life. Apparitions deal 5% more damage per Power of the enemy they came from. ',
      source(harbinger.corroboration,'PoE2DB skill data'));
     linkedSkillPayoffs.push(note);
    }
    if(spire&&skill.name==='Chaotic Surge'&&skill.skill_gem_id===1021&&skill.slug==='chaotic_surge'&&
       skill.role==='trigger'&&skill.note==='Triggers when you consume a Charge.'){
     spireContext=create('p','Chaotic Surge: Non-melee projectile attacks with this spear spend Surges to make their projectiles explode at the end of their flight. The explosion has a 1.8 m radius and converts all of its Physical damage to Chaos. Chaotic Surge itself cannot consume Charges.');
     spireContext.dataset.itemSpireChaoticSurge='';
     spireContext.append(' · ',source('https://poe2db.tw/us/Chaotic_Surge','PoE2DB skill data'));
    }
    details.append(term,value);
   }
   section.append(details,...linkedSkillPayoffs);
   if(spireContext)section.append(spireContext);
   const murk=envelope?.current_weapon_tooltip;
   if(row.id==='unique:murkshaft:regular'&&row.name==='Murkshaft'&&row.slot==='Quiver'&&
      row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&proof.item_id===369&&
      proof.base==='Toxic Quiver'&&proof.item_url==='https://vaal.tools/uniques/murkshaft/'&&
      murk?.build==='1.0.0b'&&murk.base===proof.base&&murk.primary_source===proof.item_url&&
      proof.skills.some(q=>q.slug==='bursting_fen_toad'&&q.skill_gem_id===1027&&q.base_item_id===4880&&
       q.granted_effect_id===489&&q.role==='trigger'&&q.note==='25% chance to trigger when you kill an enemy.')){
    const payoff=create('p','The toad hops briefly, then explodes in a 2.5 m radius. Its area Attack damage is not based on your weapon, and it always Poisons enemies it hits. ');
    payoff.dataset.murkshaftToadPayoff='';
    payoff.append(source('https://poe2db.tw/us/Bursting_Fen_Toad','PoE2DB skill data'));
    section.append(payoff);
   }
   const linkedSkillNotes={
    'unique:brutus-lead-sprinkler:regular':["Brutus' Lead Sprinkler","Brutus' Lead Sprinkler",'Mace','Morning Star',431,
     'brutus_lead_sprinkler','Molten Shower','molten_shower',1230,'trigger','Molten_Shower',
     'Molten Shower fires 4 projectiles from the enemy hit. Each explodes where it lands (1 m radius). The skill converts 80% of its Physical damage to Fire and has a 0.25-second base cooldown.'],
    'unique:mj-lner:regular':['Mjölner','Mjölner','Mace','Torment Club',331,
     'mj_lner',"Thundergod's Wrath",'thundergod_s_wrath',1022,'trigger','Thundergods_Wrath',
     'While Thundergod’s Wrath is active, melee attack hits build Energy. Only Lightning spells can be socketed. At full Energy, it triggers every socketed spell and spends all its Energy. The cap is 10 Energy per 0.1 seconds of the socketed spells’ base cast time.'],
    'unique:ervig-s-ruin:regular':["Ervig's Ruin","Ervig's Cane",'Staff','Druidic Staff',461,
     'ervig_s_cane','Fungal Terrain','fungal_terrain',249,'item_cast','Fungal_Terrain',
     'Fungal Terrain mushrooms last up to 8 seconds and explode on enemy contact. The explosion deals Physical damage and leaves a cloud that deals Physical damage over time. A mushroom deals 80% less damage if something other than you destroys it within 0.5 seconds.']
   };
   Object.assign(linkedSkillNotes,{
    'unique:spiteful-floret:regular':['Spiteful Floret','Spiteful Floret','Talisman','Nettle Talisman',444,
     'spiteful_floret','Sanguine Revelry','sanguine_revelry',423,'persistent_grant','Sanguine_Revelry',
     'While Sanguine Revelry is active, hitting a Bleeding enemy spawns a Hateful Remnant at most once every 2 seconds. Killing a Bleeding enemy can also spawn one. Remnants last 8 seconds. Pick one up to gain Rage and recover Life based on your current Rage.'],
    'unique:sylvan-s-effigy:regular':["Sylvan's Effigy","Sylvan's Effigy",'Sceptre','Stoic Sceptre',443,
     'sylvan_s_effigy','Azmerian Wolf','azmerian_wolf',131,'persistent_grant','Azmerian_Wolf',
     'Command your Azmerian Wolf to start Eternal Hunt. It calls 7 spirit wolves that dash at enemies over 8 seconds and Maim targets they hit. The command has a 15-second base cooldown.'],
    'unique:periphery:regular':['Periphery','Periphery','Bow','Heartwood Shortbow',441,
     'periphery','Azmerian Swarms','azmerian_swarms',1179,'persistent_grant','Azmerian_Swarms',
     'While Azmerian Swarms is active, killing an enemy with an Elemental Ailment summons a swarm. Hitting an affected Rare or Unique enemy has a 10% chance to summon one. Swarms last 10 seconds, up to a base limit of 8, and inflict 1 Faerie Fire on hit. Each Faerie Fire stack lasts 8 seconds and makes hits against that target gain 2% of their damage as extra damage of a random element. A target can have up to 10 stacks.'],
    'unique:double-vision:regular':['Double Vision','Double Vision','Crossbow','Dyad Crossbow',388,
     'double_vision','Gemini Surge','gemini_surge',1025,'trigger','Gemini_Surge',
     'Non-melee projectile attacks with this crossbow spend Gemini Surges. The projectiles explode at the end of their flight in a 1.6 m radius. Cold and Fire Surges each convert all of the explosion’s Physical damage to their own element.',
     'Gemini Surge (triggers on Reload)'],
    'unique:viper-s-pledge:regular':["Viper's Pledge","Viper's Pledge",'Dagger','Bloodletting Dagger',472,
     'viper_s_pledge','Blood Sacrifice','blood_sacrifice',1435,'item_cast','Blood_Sacrifice',
     'Cast Blood Sacrifice to give up some of your Life and gain Blood Sacrament. While it’s active, your attack hits always inflict Bleeding, and enemies in your Presence gain Corrupted Blood. The buff lasts 1 second longer per 100 Life sacrificed.',
     'Blood Sacrifice (level 10)'],
    'unique:svalinn:regular':['Svalinn','Svalinn','Shield','Crucible Tower Shield',240,
     'svalinn','Cast on Block','cast_on_block',766,'trigger','Cast_on_Block',
     'While Cast on Block is active, you gain 25 base Energy when you Block. The Energy cap is 10 per 0.1 seconds of the socketed spells’ base cast time. At the cap, Cast on Block fires every socketed spell and empties the Energy pool.']
   });
   Object.assign(linkedSkillNotes,{
    'unique:enezun-s-charge:regular':["Enezun's Charge","Enezun's Charge",'Wand','Volatile Wand',209,
     'enezun_s_charge','Volatile Dead','volatile_dead',5,'base_skill','Volatile_Dead',
     'Volatile Dead uses a corpse to create a core that seeks enemies and Ignites within 1.5 m. The core explodes after 5 seconds with a 2.2 m blast radius.'],
    'unique:cursecarver:regular':['Cursecarver','Cursecarver','Wand','Acrid Wand',328,
     'cursecarver','Decompose','decompose',432,'base_skill','Decompose',
     'Decompose consumes a corpse to make a gas cloud that lasts 4 seconds at base. Its Necrotic Poison is calculated as if it dealt Chaos damage equal to 10% of the corpse’s maximum Life. Detonator skills can explode the cloud to cause a separate Fire blast.'],
    'unique:grasp-of-undeath:regular':['Grasp of Undeath','Grasp of Undeath','Wand','Galvanic Wand',503,
     'grasp_of_undeath','Raise Husk','raise_husk',24,'trigger','Raise_Husk',
     'Raise Husk creates a minion that leaves Poisoned Ground when it dies. Its base duration is 20 seconds, but it loses 6% of maximum Life per second and the Life loss accelerates as it persists.']
   });
   linkedSkillNotes['unique:sable-edge:regular']=['Sable Edge','Sable Edge','Two Hand Sword','Covetous Blade',455,
    'sable_edge','Feasting Blade','feasting_blade',1392,'persistent_grant','Blood_Harvest',
    'While Feasting Blade is active, Life Leech builds Blood Tithe instead of healing you. At the threshold it spends the Tithe for 10 seconds of Blood Harvest, making you Blood-Soaked and Vampirically Boosting your Strike skills.'];
   if(Object.hasOwn(linkedSkillNotes,row.id)){
    const [name,sourceName,slot,base,id,itemSlug,skillName,skillSlug,skillId,role,dbSlug,copy,sourceGrant=skillName]=linkedSkillNotes[row.id];
    const profile=envelope?.current_weapon_tooltip||envelope?.current_projected_tooltip;
    if(row.name===name&&record.name===name&&row.slot===slot&&record.slot===slot&&!row.historical_identity&&
       row.kind==='unique'&&row.variant==='regular'&&proof.item_id===id&&proof.base===base&&
       proof.vaal_name===sourceName&&proof.item_url==='https://vaal.tools/uniques/'+itemSlug+'/'&&
       profile?.build==='1.0.0b'&&profile.base===base&&profile.primary_source===proof.item_url&&profile.grants?.includes(sourceGrant)&&
       proof.skills.some(skill=>skill.name===skillName&&skill.slug===skillSlug&&skill.skill_gem_id===skillId&&skill.role===role)){
     const context=create('p',copy);
     context.dataset.itemExactLinkedSkill=skillSlug;
     context.append(' · ',source('https://poe2db.tw/us/'+dbSlug,'PoE2DB skill data'));
     section.append(context);
    }
   }
   const runic=proof.skills.some(skill=>skill.name==='Runic Tempering'&&skill.slug==='runic_tempering'&&
    skill.role==='item_cast'&&skill.skill_gem_id===1116);
   const mace=envelope?.current_weapon_tooltip;
   if(row.id==='unique:serle-s-grit:regular'&&row.name==="Serle's Grit"&&row.slot==='Mace'&&
      row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&proof.item_id===433&&proof.base==='Kalguuran Forgehammer'&&
      proof.vaal_name===row.name&&proof.item_url==='https://vaal.tools/uniques/serle_s_grit/'&&runic&&
      mace?.build==='1.0.0b'&&mace.base===proof.base&&mace.primary_source===proof.item_url&&mace.grants?.includes('Runic Tempering')){
    const context=create('p','Runic Tempering: Channel to build up to 4 Runic Plates. While you have plates, you take 10% less damage from hits. Taking a hit can deal your Thorns damage within 1.9 m of the attacker, at most once every 0.4 seconds. You lose one plate after every 5 backlashes. The skill has a 5-second base cooldown.');
    context.dataset.itemSerleRunicTempering='';
    context.append(' · ',source('https://poe2db.tw/us/Runic_Tempering','PoE2DB skill data'));
    section.append(context);
   }
   const screams=proof.skills.find(skill=>skill.name==='Eternal Screams'&&skill.slug==='eternal_screams'&&
    skill.role==='trigger'&&skill.skill_gem_id===1379&&skill.note==='Triggers every 0.5 seconds until the Pin ends.');
   const staff=envelope?.current_projected_tooltip;
   if(row.id==='unique:screamcatcher:regular'&&row.name==='Screamcatcher'&&row.slot==='Staff'&&
      row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&proof.item_id===498&&proof.base==='Roaring Staff'&&
      proof.vaal_name===row.name&&proof.item_url==='https://vaal.tools/uniques/screamcatcher/'&&
      record.change_source==='ggg-100-unique-name-only-screamcatcher'&&staff?.build==='1.0.0b'&&staff.base===proof.base&&
      staff.primary_source===proof.item_url&&staff.native?.includes('Trigger Eternal Screams when you Pin a target')&&screams){
    const context=create('p','Eternal Screams: Your Pin triggers the spell. It then hits the target for Physical damage every 0.5 seconds until that Pin ends. Each hit can extract up to 2 additional Impales. The spell has 15% base critical hit chance.');
    context.dataset.itemScreamcatcherEternalScreams='';
    context.append(' · ',source('https://poe2db.tw/us/Eternal_Screams','PoE2DB skill data'));
    section.append(context);
   }
  }
  const shield=shieldRolls[row.id],wand=wandRolls[row.id],selected=shield||wand||sceptreRolls[row.id];
  if(!selected||row.historical_identity||record.change_source||record.renamed_to||
     row.filter_statuses?.includes('removed')||record.filter_notices?.some(n=>n.type==='removed'))return [section];
  const [itemId,name,base,slug,...lines]=selected;
  const slot=shield?'Shield':wand?'Wand':'Sceptre';
  if(proof.item_id!==itemId||proof.base!==base||proof.vaal_name!==name||
     ![row,record].every(x=>x.kind==='unique'&&x.slot===slot&&x.variant==='regular'&&
       x.name===name&&x.change_evidence==='no_documented_change'))return [section];
  const rolls=document.createElement('section'),rollHeading=document.createElement('h4'),list=document.createElement('ul');
  const link=source('https://poe2db.tw/us/'+slug,'Selected 1.0 rolls · PoE2DB');
  rollHeading.append(link);
  for(const line of lines)list.append(create('li',line));
  rolls.dataset.uniqueRollSource=link.href;
  if(shield)rolls.dataset.shieldRolls='';
  else if(wand)rolls.dataset.wandRolls='';
  else rolls.dataset.sceptreRolls='';
  rolls.append(rollHeading,list);
  return [section,rolls];
 }
 // Share the 1.0 ledger wording between item and patch views, never legacy variants.
 // Skill types: repoe-fork/poe2@70f3cab9de23ffec9f1f514741074f02380405ab, data/skills.json.
 const beltLinks=new Map([
  ['umbilicus-immortalis',['Umbilicus Immortalis','Umbilicus_Immortalis']],
  ['meginord-s-girdle',["Meginord's Girdle",'Bristleboar']],
  ['midnight-braid',['Midnight Braid','Ultimate_Mana_Flask','Midnight_Braid']],
  ['coward-s-legacy',["Coward's Legacy",'Redbeak']],
  ['keelhaul',['Keelhaul','Briskwrap','Geyser','The_Pandemonius']],
  ['byrnabas',['Byrnabas','Thunderstorm','Elemental_Storm']],
  ['siegebreaker',['Siegebreaker','Siegebreaker','Bunkerbuster']]
 ]);
 function beltNote(row,record,sources){
  if(row.slot!=='Belt'||row.historical_identity||row.filter_statuses?.includes('removed')||record.renamed_to||record.filter_notices?.some(n=>n.type==='removed'))return null;
  const slug=row.id.split(':')[1],spec=beltLinks.get(slug);
  if(!spec||row.id!=='unique:'+slug+':regular'||![row,record].every(r=>r.kind==='unique'&&r.variant==='regular'&&r.slot==='Belt'&&r.name===spec[0]&&r.change_evidence==='documented_change'))return null;
  const id=(slug==='siegebreaker'?'p100-uni-2-':'p100-gear-unique-')+slug;
  const proof=sources?.[record.change_source];
  if(row.ledger_ids?.length!==1||row.ledger_ids[0]!==id||proof?.kind!=='official'||proof.version!=='1.0.0'||!proof.item_keys?.includes(row.id))return null;
  const entry=lookupEntry(id);
  if(entry?.id!==id||entry.ver!=='1.0.0'||entry.cat!=='Unique Items'||entry.gear_kind!=='unique'||entry.entity!==record.name||!entry.plain)return null;
  const note=create('p','');
  note.dataset.beltNote=id;
  let remaining=entry.plain;
  for(const card of spec.slice(1)){
   const label=({Umbilicus_Immortalis:'Rawhide Belt',Midnight_Braid:'Linen Belt',Siegebreaker:'Ornate Belt'})[card]||card.replaceAll('_',' ');
   const at=remaining.indexOf(label);
   if(at<0)continue;
   const a=create('a',label);
   a.href='https://poe2db.tw/us/'+card;a.target='_blank';a.rel='noopener noreferrer';a.className='entity-link';
   note.append(remaining.slice(0,at),a);
   remaining=remaining.slice(at+label.length);
  }
  note.append(remaining);
  return note;
 }
 function renderVerifiedUniqueFacts(newEvidence, make) {
   if (!newEvidence) return [];
   const link=(label,url)=>{
     const a=make('a',label);
     a.href=url;
     a.target='_blank';
     a.rel='noopener noreferrer';
     return a;
   };
   const sourceTitle=url=>({
     'vaal.tools':'Vaal Tools item ↗','pathofexile2.com':'GGG patch notes ↗'
   })[new URL(url).hostname]||'PoE2DB item ↗';
   const out=[];
   if (newEvidence.required_level) {
     const req=newEvidence.required_level;
     const p=make('p');
     p.dataset.uniqueVerifiedLevel='';
     p.append('Required level: '+req.level+' · ',link(sourceTitle(req.source),req.source));
     out.push(p);
   }
   const renderLines=(facts,isImplicit)=>{
     const sources=[...new Set(facts.map(x=>x.current_source))];
     const lines=make('ul');
     if(isImplicit)lines.dataset.uniqueVerifiedBaseImplicits='';
     else lines.dataset.uniqueVerifiedModifiers='';
     for(const fact of facts) {
 
       const line=make('li',fact.text.replace(/(\d)-(\d)/g,'$1–$2'));
       line.dataset.uniqueModifierKind=fact.kind;
       lines.append(line);
     }
     const credit=make('p');
     for (const [i,source] of sources.entries()) {
       if (i) credit.append(' · ');
       credit.append(link(sourceTitle(source),source));
     }
     credit.className='item-detail-source';
     if (isImplicit) out.push(make('h5','Implicits (built into the base)'));
     else out.push(make('h5','Item modifiers'));
     out.push(lines,credit);
   };
   const modifiers=newEvidence.modifiers||[];
   const implicit=modifiers.filter(x=>x.scope==='base_implicit');
   const explicit=modifiers.filter(x=>x.scope!=='base_implicit');
   if(explicit.length)renderLines(explicit,false);
   if(implicit.length)renderLines(implicit,true);
   return out;
 }
 function mergeVerifiedUniqueFacts(body, row, envelope) {
  const {record}=envelope;
  const bridge=envelope.current_armour_profile_v2?.native_fact_display_bridge;
  const mounted=body.querySelectorAll(':scope > [data-current-armour-v2] [data-armour-bridge-line]');
  const next=envelope.current_armour_next_v2;
  const nextLines=body.querySelectorAll(':scope > [data-current-armour-next] [data-armour-next-line]');
  const nextIsMounted=fact=>next?.facts_display_once.some(x=>sameArmourNativeFact(fact,x.fact)&&
   [...nextLines].filter(el=>el.dataset.armourNextLine===fact.text).length===1);
  const facts=(envelope.current_unique_facts||[]).filter(fact=>!nextIsMounted(fact)&&!(
   mounted.length===1&&bridge&&sameArmourNativeFact(fact,bridge.approved_projection)&&
   mounted[0].dataset.armourBridgeLine===fact.text));
  if (!facts?.length||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||record.renamed_to||
      record.name!==row.name||record.slot!==row.slot) return;
  const egg=envelope.current_serpent_hatch;
  const equip=egg?.equipWitness;
  const eggEquip=row.id==='unique:serpent-s-egg:regular'&&row.slot==='Amulet'&&record.name==="Serpent's Egg"&&
   egg?.base==='Gold Amulet'&&egg.sources?.[1]==='https://poe2k.com/db/uniques/serpents-egg'&&
   equip?.version==='1.0.0b'&&equip.uniqueId===156&&equip.regularBaseId===2608&&
   equip.modifierFamily==='ItemFoundRarityIncrease'&&equip.modifierRequirement===44&&equip.effectiveRequirement===35&&
   equip.source==='https://poe2db.tw/us/Serpents_Egg#:~:text=ItemFoundRarityIncrease';
  const required=facts.find(fact=>fact.kind==='required_level')||
   (eggEquip?{level:equip.effectiveRequirement,current_source:equip.source}:null);
  const modifiers=facts.filter(fact=>fact.kind!=='required_level');
  const nodes=renderVerifiedUniqueFacts({required_level:required?{level:required.level,source:required.current_source}:null,modifiers},create);
  const profile=body.querySelector(':scope > [data-current-unique-profile]');
  if (profile) {profile.append(...nodes);return;}
  const section=create('section');
  section.dataset.uniqueVerifiedFacts='';
  section.append(create('h4','Current stats'),...nodes);
  const hold=envelope.current_flask_equip_hold;
  const flask={
   'unique:blood-of-the-warrior:regular':['blood_of_the_warrior','Blood_of_the_Warrior','blood-of-the-warrior',40],
   'unique:olroth-s-resolve:regular':['olroth_s_resolve','Olroths_Resolve','olroths-resolve',60],
   'unique:melting-maelstrom:regular':['melting_maelstrom','Melting_Maelstrom','melting-maelstrom',60],
   'unique:opportunity:regular':['opportunity','Opportunity','opportunity',60]
  }[row.id];
  if(flask&&row.slot==='Flask'&&!required&&hold?.displayedLevel===flask[3]&&hold.baseDropLevel===flask[3]&&
     hold.rawNamedRequirement===0&&hold.rawBaseRequirement===0&&hold.effectiveRequirement===null&&
     hold.source==='https://vaal.tools/uniques/'+flask[0]+'/'&&hold.effectiveReference==='https://poe2db.tw/us/'+flask[1]&&
     hold.secondDisplay==='https://poe2k.com/db/uniques/'+flask[2]){
   const note=create('p','Tooltips show level '+flask[3]+'. The level needed to equip this flask is unconfirmed. ');
   note.dataset.currentFlaskEquipHold='';
   const link=create('a','Compare the named tooltip ↗');
   link.href=hold.secondDisplay;link.target='_blank';link.rel='noopener noreferrer';note.append(link);section.append(note);
  }
  body.prepend(section);
 }
 // Exact source lines can wrap one modifier across two rows. Join only the
 // approved adjacent pairs for presentation; keep stored evidence verbatim.
 function approvedUniqueContinuation(row,profile,first,second,roles){
  if(row.id==='unique:rampart-raptor:regular'&&profile.name==='Rampart Raptor'&&
     profile.slot==='Crossbow'&&profile.unique_id===219&&profile.pob_file==='crossbow.lua'&&
     profile.source_lines[0]===43&&profile.source_lines[1]===51&&!roles.has(50)&&!roles.has(51)&&
     first.length===3&&second?.length===3&&
     first[0]==='fixed_numeric'&&first[1]==='Bolts fired by Crossbow Attacks have 100% chance to not'&&first[2]===50&&
     second[0]==='fixed_effect'&&second[1]==="expend Ammunition if you've Reloaded Recently"&&second[2]===51)return true;
  return row.id==='unique:the-flesh-poppet:regular'&&profile.name==='The Flesh Poppet'&&
    profile.slot==='Talisman'&&profile.unique_id===395&&profile.pob_file==='talisman.lua'&&
    profile.source_lines[0]===15&&profile.source_lines[1]===24&&
    !roles.has(22)&&!roles.has(23)&&first.length===3&&second?.length===3&&
    first[0]==='fixed_effect'&&first[1]==='Copy a random Modifier from each enemy in your Presence when'&&first[2]===22&&
    second[0]==='fixed_effect'&&second[1]==='you Shapeshift to an Animal form'&&second[2]===23;
 }
 function renderCurrentUniqueModifiers(row,profile) {
  const {stats,implicit_roles:roleRows}=profile;
  const roles=new Map(roleRows||[]),lists=new Map();
  const headings={granted_skill:'Granted skills',built_in_modifier:'Implicits (built-in modifiers)',modifier:'Item modifiers'};
  const out=[];
  for(let i=0;i<stats.length;i++){
   const [kind,value,sourceLine]=stats[i];
   const following=stats[i+1];
   const join=approvedUniqueContinuation(row,profile,stats[i],following,roles);
   const combined=join?value+' '+following[1]:value;
   if(join)i++;
   const role=roles.get(sourceLine)||'modifier';
   if(!lists.has(role)){
    const list=create('ul');lists.set(role,list);
    if(roles.size){list.dataset.uniqueModifierRole=role;out.push(create('h5',headings[role]));}
    out.push(list);
   }
   const line=create('li',combined.replace(/(\d)-(\d)/g,'$1–$2'));
   line.dataset.uniqueModifierKind=kind;
   if(join)line.dataset.uniqueModifierSourceLines=sourceLine+'–'+following[2];
   lists.get(role).append(line);
  }
  return out;
 }
 function sameArmourNativeFact(a,b){
  return !!a&&!!b&&['text','kind','scope','current_source','reference_source'].every(k=>a[k]===b[k]);
 }
 function earlyArmourEquipHold(envelope,row,profile,identity){
  const evidence={
   'unique:apron-of-emiran:regular':['Body armour',37,2368,'Hermit Garb','apron_of_emiran','body_armour_hermit_garb'],
   'unique:bristleboar:regular':['Body armour',10,2308,'Leather Vest','bristleboar','body_armour_leather_vest'],
   'unique:the-wanderer:regular':['Body armour',475,2308,'Leather Vest','the_wanderer','body_armour_leather_vest'],
   'unique:enfolding-dawn:regular':['Body armour',32,2353,'Pilgrim Vestments','enfolding_dawn','body_armour_pilgrim_vestments'],
   'unique:northpaw:regular':['Gloves',80,2448,'Suede Bracers','northpaw','gloves_suede_bracers'],
   'unique:painter-s-servant:regular':['Gloves',85,2456,'Torn Gloves','painter_s_servant','gloves_torn_gloves'],
   'unique:crown-of-thorns:regular':['Helmet',55,2403,'Twig Circlet','crown_of_thorns','helmet_twig_circlet'],
   'unique:legionstride:regular':['Boots',99,2483,'Rough Greaves','legionstride','boots_rough_greaves']
  }[row.id];
  if(!evidence||envelope.id!==row.id||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
     row.name!==identity.name||profile.source_build!=='1.0.0b'||profile.requirements!=='Requires: Level 1')return null;
  const [slot,uniqueId,baseId,baseName,slug,baseSlug]=evidence;
  if(row.slot!==slot||identity.slot!==slot||identity.unique_id!==uniqueId||identity.base_id!==baseId||identity.base!==baseName||
     profile.source!=='https://vaal.tools/uniques/'+slug+'/')return null;
  const note=create('p','Equip level unverified. In the 1.0 item data, level 1 is the base’s drop level. ');
  note.dataset.armourEquipLevelHold='';
  const source=create('a','Exact base data ↗');source.href='https://vaal.tools/items/'+baseSlug+'/';source.target='_blank';source.rel='noopener noreferrer';
  note.append(source);return note;
 }
 function renderFrozenArmour(envelope,row){
  const profile=envelope.current_armour_profile_v2;
  if(!profile||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity
     ||profile.identity.name!==row.name||profile.identity.slot!==row.slot)return null;
  const block=create('section');block.dataset.currentUniqueProfile='';block.dataset.currentArmourV2='';
  const heading=create('h4','Current stats'),base=create('p',profile.identity.base);
  const equipHold=earlyArmourEquipHold(envelope,row,profile,profile.identity);
  if(profile.requirements&&!equipHold)base.append(' · '+profile.requirements);
  const names={armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',ward:'Ward'};
  const defence=Object.entries(profile.base_defences).map(([key,value])=>value+' '+names[key]);
  block.append(heading,base);
  if(equipHold)block.append(equipHold);
  if(defence.length)block.append(create('p','Base defence before modifiers: '+defence.join(', ')));
  for(const [title,lines] of [['Built-in modifiers',profile.implicits],['Other modifiers',profile.explicit_modifiers]]){
   if(!lines.length)continue;
   const list=create('ul');
   const bridge=profile.native_fact_display_bridge;
   const approved=envelope.current_unique_facts?.filter(f=>sameArmourNativeFact(f,bridge?.approved_projection));
   for(const line of lines){
    const merged=approved?.length===1&&lines===profile.explicit_modifiers&&line===bridge.display_replaces;
    const text=merged?approved[0].text:line;
    const li=create('li',text.replace(/(\d)-(\d)/g,'$1–$2'));
    if(merged){
     const [fact]=approved;
     const current=typeof fact.current_source==='string'&&/^https:\/\/(?:poe2db\.tw\/us\/|vaal\.tools\/uniques\/)/.test(fact.current_source);
     const reference=typeof fact.reference_source==='string'&&/^https:\/\/github\.com\/PathOfBuildingCommunity\/PathOfBuilding-PoE2\/blob\/v0\.26\.0\/src\/Data\/Uniques\//.test(fact.reference_source);
     if(current&&reference){
      li.dataset.armourBridgeLine=fact.text;li.dataset.uniqueModifierKind=fact.kind;
      for(const [label,url] of [['Named item source ↗',fact.current_source],['Path of Building reference ↗',fact.reference_source]]){
       const source=create('a',label);source.href=url;source.target='_blank';source.rel='noopener noreferrer';
       li.append(' · ',source);
      }
     }else{
      // The independent native renderer retains provenance if this exact bridge does not attach.
      continue;
     }
    }
    list.append(li);
   }
   block.append(create('h5',title),list);
  }
  const source=create('a','Item tooltip (1.0.0b) ↗');source.href=profile.source;
  source.target='_blank';source.rel='noopener noreferrer';block.append(source);
  return block;
 }
 function renderArmourPatchCoexist(envelope,row){
  const entry=envelope.current_armour_coexist_v2;
  if(!entry||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
     envelope.record.change_source!==entry.patch_source_id||
     row.name!==entry.profile.name||row.slot!==entry.profile.slot)return null;
  const {profile,requirements}=entry;
  const block=create('section');block.dataset.currentUniqueProfile='';block.dataset.currentArmourCoexist='';
  block.append(create('h4','Current stats'),create('p',profile.base+' · '+requirements));
  const names={armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',ward:'Ward'};
  const defence=Object.entries(profile.base_defences).map(([k,v])=>v+' '+names[k]);
  if(defence.length)block.append(create('p','Base defence before modifiers: '+defence.join(', ')));
  for(const [title,lines] of [['Built-in modifiers',profile.implicits],['Other modifiers',profile.explicit_modifiers]]){
   if(!lines.length)continue;
   const list=create('ul');
   for(const line of lines)list.append(create('li',line.replace(/(\d)-(\d)/g,'$1–$2')));
   block.append(create('h5',title),list);
  }
  const link=create('a','Item tooltip (1.0.0b) ↗');link.href=profile.source;
  link.target='_blank';link.rel='noopener noreferrer';block.append(link);
  return block;
 }
 function renderNextArmour(envelope,row){
  const profile=envelope.current_armour_next_v2;
  if(!profile||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
     row.name!==profile.name||row.slot!==profile.slot||envelope.record.change_source!==profile.patch_source_id)return null;
  const block=create('section');block.dataset.currentUniqueProfile='';block.dataset.currentArmourNext='';
  const equipHold=earlyArmourEquipHold(envelope,row,profile,profile);
  block.append(create('h4','Current stats'),create('p',equipHold?profile.base:profile.base+' · '+profile.requirements));
  if(equipHold)block.append(equipHold);
  const names={armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',ward:'Ward'};
  const defence=Object.entries(profile.base_defences).map(([k,v])=>v+' '+names[k]);
  if(defence.length)block.append(create('p','Base defence before modifiers: '+defence.join(', ')));
  for(const [title,lines] of [['Built-in modifiers',profile.implicits],['Other modifiers',profile.explicit_modifiers]]){
   if(!lines.length)continue;
   const list=create('ul');
   for(const line of lines){
    const mapped=profile.facts_display_once.find(x=>x.native_text===line);
    const approved=mapped&&(envelope.current_unique_facts||[]).filter(x=>sameArmourNativeFact(x,mapped.fact));
    const fact=approved?.length===1?approved[0]:null;
    const valid=fact&&['https://poe2db.tw/us/','https://vaal.tools/uniques/'].some(base=>fact.current_source.startsWith(base))&&
     fact.reference_source.startsWith('https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/');
    if(mapped&&!valid)continue;
    const li=create('li',(valid?fact.text:line).replace(/([0-9])-([0-9])/g,'$1–$2'));
    if(valid){
     li.dataset.armourNextLine=fact.text;li.dataset.uniqueModifierKind=fact.kind;
     for(const [label,url] of [['Named item source ↗',fact.current_source],['Path of Building reference ↗',fact.reference_source]]){
      const source=create('a',label);source.href=url;source.target='_blank';source.rel='noopener noreferrer';li.append(' · ',source);
     }
    }
    list.append(li);
   }
   if(list.children.length)block.append(create('h5',title),list);
  }
  if(envelope.id===row.id&&row.id==='unique:decree-of-loyalty:regular'&&row.name==='Decree of Loyalty'&&
     row.slot==='Body armour'&&profile.unique_id===412&&profile.base_id===2367&&profile.base==='Ancient Mail'&&
     profile.source_build==='1.0.0b'&&profile.source==='https://vaal.tools/uniques/decree_of_loyalty/'&&
     profile.patch_source_id==='ggg-100-unique-decree-of-loyalty'&&
     profile.explicit_modifiers.filter(x=>x==='Defend with (150-200)% of Armour while you have Energy Shield').length===1){
   const note=create('p','If your Energy Shield runs out, this Armour bonus stops applying.');
   note.dataset.decreeEsCondition='';block.append(note);
  }
  const armourCondition={
   'unique:the-biting-gale:regular':['The Biting Gale','Full Plate',6,2299,'the_biting_gale',
    ['Deflect all Hits you take while you have Endurance Charges','Lose 1 Endurance Charge when you take Damage from a Deflected Hit'],
    'This armour only guarantees Deflection while you have an Endurance Charge. A Deflected hit that still damages you costs one charge.'],
   'unique:briskwrap:regular':['Briskwrap','Rhoahide Coat',13,2312,'briskwrap',
    ['Consume a Corpse in your Presence every 3 seconds','25% chance to gain a Frenzy Charge when you Consume a Corpse',
     'Gain (1-3) Life Flask Charges when you Consume a Corpse','Gain (1-3) Mana Flask Charges when you Consume a Corpse'],
    'Stay near a corpse to get the flask charges. A Frenzy Charge is only a chance.'],
   'unique:edyrn-s-tusks:regular':["Edyrn's Tusks",'Iron Cuirass',2,2295,'edyrn_s_tusks',
    ['Cannot be Heavy Stunned while Sprinting'],
    'Sprint to get Heavy Stun protection. That protection stops when you stop Sprinting.']
  }[row.id];
  if(armourCondition){
   const [name,base,uniqueId,baseId,slug,witness,copy]=armourCondition;
   const href='https://vaal.tools/uniques/'+slug+'/';
   if(envelope.id===row.id&&row.slot==='Body armour'&&row.name===name&&profile.base===base&&
      profile.unique_id===uniqueId&&profile.base_id===baseId&&profile.source_build==='1.0.0b'&&profile.source===href&&
      witness.every(text=>profile.explicit_modifiers.filter(line=>line===text).length===1)){
    const note=create('p',copy+' '),link=create('a','1.0.0c item data ↗');
    note.dataset.namedArmourCondition=slug;
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';note.append(link);block.append(note);
   }
  }
  if(row.id==='unique:alpha-s-howl:regular'&&envelope.id===row.id&&row.name==="Alpha's Howl"&&row.slot==='Helmet'&&
     profile.base==='Plumed Cap'&&profile.unique_id===54&&profile.base_id===2402&&profile.source_build==='1.0.0b'&&
     profile.source==='https://vaal.tools/uniques/alpha_s_howl/'&&profile.requirements==='Requires: Level 61, 86 Dex'&&
     profile.patch_source_id==='ggg-100-unique-quantified-alpha-s-howl'&&
     profile.implicits.length===1&&profile.implicits[0]==='Grants Skill: Werewolf Pack'){
   const note=create('p','1.0 item references report Level 14 Werewolf Pack. ');
   note.dataset.itemReportedGrantLevel='werewolf-pack';
   for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Helmets#:~:text=Alpha%27s%20Howl%20Plumed%20Cap'],
    ['Mobalytics item tooltip ↗','https://mobalytics.gg/poe-2/database/armours/alphas-howl']]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    if(note.children.length)note.append(' · ');
    note.append(link);
   }
   block.append(note);
  }
  const gloveSkill={
   'unique:candlemaker:regular':['Candlemaker','Sombre Gloves',86,2457,"Candlemaker's Incinerate",'candlemaker','candlemaker_s_incinerate','Candlemakers_Incinerate',
    'While channelling, it can consume a Fire Infusion to extend the cone and apply Exposure. It uses another Infusion every 8 seconds to stay Infused.'],
   'unique:thunderfist:regular':['Thunderfist','Utility Wraps',378,2482,'Crackling Palm','thunderfist','crackling_palm','Crackling_Palm',
    'Unarmed melee hits call down lightning bolts that hit surrounding enemies, up to five times every 0.5 seconds.'],
   'unique:nightscale:regular':['Nightscale','Pauascale Gloves',306,2461,"Siren's Scales",'nightscale','siren_s_scales','Sirens_Scales',
    'While active, Siren’s Scales continuously drains Mana and reduces Physical and Cold damage taken from Hits.'],
   'unique:atziri-s-acuity:regular':["Atziri's Acuity",'Moulded Mitts',79,2444,'Herald of the Royal Queen','atziri_s_acuity','herald_of_the_royal_queen','Herald_of_the_Royal_Queen',
    'While the Herald is active, enemies you kill with Blood Loss explode. That explosion deals Physical Attack damage based on their accumulated Blood Loss, not your weapon damage. It destroys the corpse only for Normal or Magic enemies.'],
  }[row.id];
  if(gloveSkill&&profile.source_build==='1.0.0b'&&row.slot==='Gloves'){
   const [name,base,id,baseId,skill,itemSlug,slug,dbSlug,copy]=gloveSkill;
   if(row.name===name&&profile.base===base&&profile.unique_id===id&&profile.base_id===baseId&&
      profile.source==='https://vaal.tools/uniques/'+itemSlug+'/'&&profile.implicits.includes('Grants Skill: '+skill)){
    const note=create('p',copy+' ');note.dataset.currentGloveSkillPayoff=slug;
    for(const [label,href] of [['1.0.0b skill data ↗','https://vaal.tools/skills/'+slug+'/'],
     ['Second skill reference ↗',slug==='siren_s_scales'?'https://proexile.com/database/skills/sirens-scales':'https://poe2db.tw/us/'+dbSlug]]){
     const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
    }
    block.append(note);
    if(row.id==='unique:nightscale:regular'&&envelope.id===row.id&&
       profile.requirements==='Requires: Level 45, 56 Int'&&profile.patch_source_id==='ggg-100-unique-quantified-nightscale'){
     const rank=create('p',"Named item tooltips show Level 11 Siren's Scales. ");
     rank.dataset.itemReportedGrantLevel='siren-scales';
     for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Gloves#:~:text=Nightscale%20Pauascale%20Gloves'],
      ['Exile Codex item tooltip ↗','https://exile.codex-wiki.com/uniques/nightscale/']]){
      const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
      if(rank.children.length)rank.append(' · ');
      rank.append(link);
     }
     block.append(rank);
    }
    if(row.id==='unique:candlemaker:regular'&&envelope.id===row.id&&
       profile.requirements==='Requires: Level 12, 17 Int'&&profile.patch_source_id==='ggg-100-unique-quantified-candlemaker'){
     // The granted skill is distinct from ordinary Incinerate. Exact reviewed
     // Vaal v1.0.1 raw game-data page, observed 2026-12-24T02:07:53Z:
     // SHA256 14de9b77d059cd8b5aa49ff38c09f1c3487efb7fd92b6aebd30e831b49510d06
     // gem 81 / base 538 / GE 108 / CandlemakersIncineratePlayer;
     // incinerate_gain_stage_every_x_ms 250. GGG #24252 fixed stage gain.
     if(row.kind==='unique'&&row.variant==='regular'&&envelope.record?.kind==='unique'&&envelope.record?.variant==='regular'&&envelope.record?.name===name&&envelope.record?.slot==='Gloves'){
      const current=create('p','Candlemaker’s granted Incinerate now builds one stage every 0.25 seconds while channelling. ');
      current.setAttribute('data-item-granted-skill-101','candlemaker-incinerate');
      const sourceLink=create('a','1.0.1 granted skill data ↗');sourceLink.href='https://vaal.tools/skills/candlemaker_s_incinerate/';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';
      const patchLink=create('a','GGG 1.0.1 ↗');patchLink.href='https://pathofexile2.com/community/post/24252';patchLink.target='_blank';patchLink.rel='noopener noreferrer';
      current.append(sourceLink,' · ',patchLink);block.append(current);
     }
     const rank=create('p',"Named item tooltips show Level 4 Candlemaker's Incinerate. ");
     rank.dataset.itemReportedGrantLevel='candlemaker-incinerate';
     for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Sombre_Gloves#:~:text=Candlemaker%20Sombre%20Gloves'],
      ['Mobalytics item tooltip ↗','https://mobalytics.gg/poe-2/database/armours/candlemaker']]){
      const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
      if(rank.children.length)rank.append(' · ');
      rank.append(link);
     }
     block.append(rank);
    }
   }
  }
  if(row.id==='unique:radiant-grief:regular'&&envelope.id===row.id&&row.name==="Radiant Grief"&&row.slot==='Helmet'&&
     profile.base==='Lace Hood'&&profile.unique_id===51&&profile.base_id===2394&&profile.source_build==='1.0.0b'&&
     profile.source==='https://vaal.tools/uniques/radiant_grief/'&&profile.requirements==='Requires: Level 16, 25 Dex'&&
     profile.patch_source_id==='ggg-100-unique-radiant-grief'&&
     profile.implicits.length===1&&profile.implicits[0]==='Grants Skill: Radiance'){
   const note=create('p','1.0 item references report Level 5 Radiance. ');
   note.dataset.itemReportedGrantLevel='radiance';
   for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Helmets#:~:text=Radiant%20Grief%20Lace%20Hood'],
    ['Mobalytics item tooltip ↗','https://mobalytics.gg/poe-2/database/armours/radiant-grief']]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    if(note.children.length)note.append(' · ');
    note.append(link);
   }
   block.append(note);
  }
  if(row.id==='unique:reverie:regular'&&envelope.id===row.id&&row.name==="Reverie"&&row.slot==='Body armour'&&
     profile.base==='Shaman Mantle'&&profile.unique_id===34&&profile.base_id===2356&&profile.source_build==='1.0.0b'&&
     profile.source==='https://vaal.tools/uniques/reverie/'&&profile.requirements==='Requires: Level 28, 26 Str, 26 Int'&&
     profile.patch_source_id==='ggg-100-unique-quantified-reverie'&&
     profile.implicits.length===1&&profile.implicits[0]==='Grants Skill: Rite of Restoration'){
   const note=create('p','Named item tooltips show Level 8 Rite of Restoration. ');
   note.dataset.itemReportedGrantLevel='rite-of-restoration';
   for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Reverie'],
    ['Mobalytics item tooltip ↗','https://mobalytics.gg/poe-2/database/armours/reverie']]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    if(note.children.length)note.append(' · ');
    note.append(link);
   }
   block.append(note);
  }
  if(row.id==='unique:forgotten-warden:regular'&&envelope.id===row.id&&row.name==="Forgotten Warden"&&row.slot==='Body armour'&&
     profile.base==='Primal Markings'&&profile.unique_id===413&&profile.base_id===2984&&profile.source_build==='1.0.0b'&&
     profile.source==='https://vaal.tools/uniques/forgotten_warden/'&&profile.requirements==='Requires: Level 70, 67 Dex, 67 Int'&&
     profile.patch_source_id==='ggg-100-unique-quantified-forgotten-warden'&&
     profile.implicits.length===1&&profile.implicits[0]==='Grants Skill: Spirit Vessel'){
   const note=create('p','Named item tooltips show Level 16 Spirit Vessel. ');
   note.dataset.itemReportedGrantLevel='spirit-vessel';
   for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Forgotten_Warden'],
    ['Mobalytics item tooltip ↗','https://mobalytics.gg/poe-2/database/armours/forgotten-warden']]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    if(note.children.length)note.append(' · ');
    note.append(link);
   }
   block.append(note);
  }
  if(row.id==='unique:obern-s-bastion:regular'&&row.name==="Obern's Bastion"&&row.slot==='Boots'&&
     profile.source_build==='1.0.0b'&&profile.unique_id===115&&profile.base_id===2510&&
     profile.source==='https://vaal.tools/uniques/obern_s_bastion/'&&profile.implicits.includes('Grants Skill: Bastion of Light')){
   const p=create('p','The Bastion of Light buff lasts 8 seconds before duration modifiers. ');
   p.dataset.obernBuffDuration='';
   for(const [title,href] of [['Current skill data ↗','https://vaal.tools/skills/bastion_of_light/'],
    ['Second skill reference ↗','https://poe2db.tw/us/Bastion_of_Light']]){
    const a=create('a',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';p.append(a,' ');
   }
   block.append(p);
  }
  if(row.id==='unique:powertread:regular'&&row.name==='Powertread'&&row.slot==='Boots'&&
     profile.source_build==='1.0.0b'&&profile.base==='Hunting Shoes'&&profile.unique_id===118&&profile.base_id===2523&&
     profile.source==='https://vaal.tools/uniques/powertread/'&&profile.implicits.includes('Grants Skill: Power Leylines')){
   const note=create('p','While Power Leylines is active, stand on a leyline until it dissipates to gain one Power Charge. It reappears 6 seconds after dissipating. ');
   note.dataset.namedPowerLeylines='';
   for(const [label,href] of [['1.0.0b skill data ↗','https://vaal.tools/skills/power_leylines/#:~:text=Standing%20over'],
    ['Second skill reference ↗','https://poe2db.tw/us/Power_Leylines#:~:text=Standing%20over']]){
    const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
   }
   block.append(note);
  }
  if(row.id==='unique:nightwalker:regular'&&row.name==='Nightwalker'&&row.slot==='Boots'&&
     profile.source_build==='1.0.0b'&&profile.base==='Frayed Shoes'&&profile.unique_id===494&&
     profile.source==='https://vaal.tools/uniques/nightwalker/'&&profile.implicits.includes('Grants Skill: Shadowstep')){
   const note=create('p','While Shadowstep is active, it replaces your dodge roll with a short-cooldown teleport that leaves a Shade where you started. ');
   note.dataset.namedNightwalkerShadowstep='';
   const first=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   first.href='https://vaal.tools/skills/shadowstep/#:~:text=While%20active';
   second.href='https://poe2db.tw/us/Shadowstep#:~:text=While%20active';
   for(const link of [first,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(first,' · ',second);block.append(note);
  }
  if(row.id==='unique:kaom-s-roots:regular'&&row.name==="Kaom's Roots"&&row.slot==='Boots'&&
     profile.source_build==='1.0.0b'&&profile.base==='Monument Greaves'&&profile.unique_id===485&&
     profile.implicits.includes("Grants Skill: Mountain's Wake")&&
     profile.explicit_modifiers.some(text=>text.startsWith("Consume 1 Crushing Pressure to Trigger Mountain's Wake"))){
   const note=create('p','Mountain’s Wake is a triggered physical slam with a 2 m impact radius. ');
   note.dataset.namedMountainWake='';
   const first=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   first.href='https://vaal.tools/skills/mountain_s_wake/#:~:text=Impact%20radius';
   second.href='https://poe2k.com/db/gems/skills/mountains-wake#:~:text=Impact%20radius';
   for(const link of [first,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(first,' · ',second);block.append(note);
  }
  if(row.id==='unique:the-infinite-pursuit:regular'&&row.name==='The Infinite Pursuit'&&row.slot==='Boots'&&
     profile.source_build==='1.0.0b'&&profile.base==='Bronze Greaves'&&
     profile.source==='https://vaal.tools/uniques/the_infinite_pursuit/'&&profile.implicits.includes('Grants Skill: Bonespear Field')){
   const note=create('p','Bonespear Field creates a field of spears in front of you. When enemies touch the spears, they explode, dealing damage and Maiming and Impaling those enemies. ');
   note.dataset.namedBonespearField='';
   const first=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   first.href='https://vaal.tools/skills/bonespear_field/#:~:text=Stomp%20the%20ground';
   second.href='https://poe2db.tw/us/Bonespear_Field#:~:text=Stomp%20the%20ground';
   for(const link of [first,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(first,' · ',second);block.append(note);
  }
  if(row.id==='unique:fidelio:regular'&&row.name==='Fidelio'&&row.slot==='Helmet'&&
     profile.source_build==='1.0.0b'&&profile.base==='Shaded Mask'&&profile.source==='https://vaal.tools/uniques/fidelio/'&&
     profile.implicits.includes('Grants Skill: Curtain Call')&&profile.explicit_modifiers.includes('Trigger Curtain Call when your Marks Activate')){
   const note=create('p','When your Marks activate, Curtain Call blinds nearby enemies, grants you Stealth and leaves a Shade where you stood. ');
   note.dataset.namedFidelioCurtainCall='';
   const first=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   first.href='https://vaal.tools/skills/curtain_call/#:~:text=Triggers%20when%20your';
   second.href='https://poe2k.com/db/gems/skills/curtain-call';
   for(const link of [first,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(first,' · ',second);block.append(note);
  }
  const link=create('a','Item tooltip (1.0.0b) ↗');link.href=profile.source;
  link.target='_blank';link.rel='noopener noreferrer';block.append(link);
  return block;
 }

// Non-generated selector rules + explicit DOM crosswalk reconstructed from the captured full-build census.
// No matching by token similarity, numeric substring, or untyped lowercasing.
const namedWeaponDuplicateProof=Object.freeze({
 "aegis-aurora":[["data-unique-roll-source","https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Aegis%20Aurora"],[["Armour and Energy Shield: 200–300% increased","n0","200–300% increased Armour and Energy Shield"],["All Elemental Resistances +15–25%","n2","+15–25% to all Elemental Resistances"]],[],[]],
 "ako-s-answer":[["data-unique-roll-source","https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Ako%27s%20Answer"],[["Block Chance +12–18%","i0","+12–18% to Block Chance"],["Physical damage: 130–180% increased","n0","130–180% increased Physical Damage"],["All Melee Skill levels +1–3","n1","+1–3 to Level of all Melee Skills"]],[],[]],
 "belmund-s-bane":[["data-unique-roll-source","https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Belmund%27s%20Bane"],[["Physical damage: 200–300% increased","n0","200–300% increased Physical Damage"],["Critical Hit Chance +5–7.5%","n1","+5–7.5% to Critical Hit Chance"]],[],[]],
 "collapsing-horizon":[["data-unique-roll-source","https://poe2db.tw/us/Collapsing_Horizon"],[["Critical Hit Chance: +3–6%","n0","+3–6% to Critical Hit Chance"],["All Elemental Skills: +2–4 levels","n1","+2–4 to Level of all Elemental Skills"]],[],[]],
 "death-s-harp":[["data-unique-roll-source","https://poe2db.tw/us/Deaths_Harp"],[["Critical Damage Bonus: +20–25%","n0","+20–25% to Critical Damage Bonus"],["Life gained per enemy killed: 20–30","n1","Gain 20–30 Life per enemy killed"],["Mana gained per enemy killed: 12–18","n2","Gain 12–18 Mana per enemy killed"],["Bow Attacks: +250–330% Surpassing chance to fire an extra Projectile","n3","+250–330% Surpassing chance for Bow Attacks to fire an additional Projectile"]],[["Bow Attacks have +50% Surpassing chance to fire an additional Projectile","i0","+50% Surpassing chance for Bow Attacks to fire an additional Projectile","data-unique-verified-base-implicits","fixed_effect"]],["https://vaal.tools/uniques/death_s_harp/"]],
 "doomfletch":[["data-unique-roll-source","https://poe2db.tw/us/Doomfletch"],[["Added Physical Damage: 5–7 to 10–12","n0","Adds 5–7 to 10–12 Physical Damage"],["Mana Regeneration Rate: 30–50% increased","n2","30–50% increased Mana Regeneration Rate"]],[["+10 to Dexterity","n1","+10 Dexterity","data-unique-verified-modifiers","fixed_numeric"],["Attacks with this Weapon Gain 100% of Physical damage as extra damage of each Element","n3","Attacks with this weapon gain 100% of Physical Damage as extra damage of each Element","data-unique-verified-modifiers","fixed_numeric"]],["https://vaal.tools/uniques/doomfletch/","https://poe2db.tw/us/Doomfletch"]],
 "double-vision":[["data-weapon-roll-source","https://poe2db.tw/us/Double_Vision"],[["Adds (14–21) to (25–37) Physical Damage","n0","Adds 14–21 to 25–37 Physical Damage"],["(15–25)% increased Reload speed","n2","15–25% increased Reload speed"],["When you reload, alternately gain (2–6) Cold Surges or (2–6) Fire Surges","n3","On reload, alternate between gaining 2–6 Cold Surges and 2–6 Fire Surges"]],[["+5% to Critical Hit Chance","n1","+5% to Critical Hit Chance","data-unique-verified-modifiers","fixed_numeric"]],["https://vaal.tools/uniques/double_vision/"]],
 "duality":[["data-unique-roll-source","https://poe2db.tw/us/Duality"],[["Maximum Runic Ward: +30–50","i0","+30–50 to maximum Runic Ward"],["Physical Damage: 200–300% increased","n0","200–300% increased Physical Damage"],["Critical Damage Bonus: +20–30%","n1","+20–30% to Critical Damage Bonus"],["Attack Speed: 12–22% increased","n2","12–22% increased Attack Speed"],["Guard gained when using Skills: 500–1000 for 0.5 seconds per Combo spent","n4","Gain 500–1000 Guard for 0.5 seconds per Combo expended when using Skills"]],[],[]],
 "fairgraves-curse":[["data-weapon-roll-source","https://poe2db.tw/us/Bows#:~:text=Fairgraves'%20Curse"],[["Adds (76–98) to (126–193) Fire Damage","n0","Adds 76–98 to 126–193 Fire Damage"]],[["30% reduced Life Recovery rate","n3","30% reduced Life Recovery rate","data-unique-verified-modifiers","fixed_numeric"],["-30 Physical Damage taken from Hits","n4","−30 Physical Damage taken from Hits","data-unique-verified-modifiers","fixed_numeric"],["Attack Hits inflict Spectral Fire for 8 seconds","n5","Attack Hits inflict Spectral Fire for 8 seconds","data-unique-verified-modifiers","fixed_numeric"],["Bow Rain Skills fire 50% increased number of Projectiles","i0","Bow Rain Skills fire 50% increased number of Projectiles","data-unique-verified-base-implicits","fixed_effect"]],["https://vaal.tools/uniques/fairgraves_curse/","https://vaal.tools/uniques/fairgraves_curse/"]],
 "font-of-power":[["data-unique-roll-source","https://poe2db.tw/us/Font_of_Power"],[["Spirit: 30–50% increased","n0","30–50% increased Spirit"],["Maximum Mana +40–60","n1","+40–60 maximum Mana"],["Mana Regeneration Rate: 20–30% increased","n2","20–30% increased Mana Regeneration Rate"]],[],[]],
 "guiding-palm-of-the-eye":[["data-unique-roll-source","https://poe2db.tw/us/Guiding_Palm_of_the_Eye"],[["Added Cold damage to Attacks by allies in your Presence: (15–23) to (28–35)","n2","Allies in your Presence gain 15–23 to 28–35 added Attack Cold Damage"],["Intelligence +20–30","n4","+20–30 Intelligence"]],[],[]],
 "guiding-palm-of-the-heart":[["data-unique-roll-source","https://poe2db.tw/us/Guiding_Palm_of_the_Heart"],[["Added Fire damage to Attacks by allies in your Presence: (15–23) to (28–35)","n2","Allies in your Presence gain 15–23 to 28–35 added Attack Fire Damage"],["Strength +20–30","n4","+20–30 Strength"]],[],[]],
 "guiding-palm-of-the-mind":[["data-unique-roll-source","https://poe2db.tw/us/Guiding_Palm_of_the_Mind"],[["Added Lightning damage to Attacks by allies in your Presence: 1 to (56–70)","n2","Allies in your Presence gain 1 to 56–70 added Attack Lightning Damage"],["Dexterity +20–30","n4","+20–30 Dexterity"]],[],[]],
 "hand-of-weeping-black":[["data-unique-roll-source","https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Hand%20of%20Weeping%20Black"],[["Added Physical damage to Attacks by allies in your Presence: (6–10) to (12–17)","n1","Allies in your Presence gain 6–10 to 12–17 added Attack Physical Damage"]],[],[]],
 "ironbound":[["data-unique-roll-source","https://poe2db.tw/us/Ironbound"],[["Projectile Attacks: 25–35% chance to Chain","i0","Projectile Attacks have 25–35% chance to Chain"],["Armour: +100–150","n0","+100–150 Armour"],["Attack Speed: 5–10% increased","n1","5–10% increased Attack Speed"],["Block chance: 3–5% increased per 100 total Item Armour on equipped armour","n3","3–5% increased Block chance per 100 total Item Armour on Equipped Armour Items"],["Added Physical Damage with this weapon: 1–2 to 4–5 per 1% Block Chance","n4","Hits with this weapon have 1–2 to 4–5 Added Physical Damage per 1% Block Chance"]],[["+12% to Block chance","n2","+12% to Block chance","data-unique-verified-modifiers","fixed_numeric"],["Arrows Return if they have Pierced a target which had Fully Broken Armour","n5","Arrows Return if they have Pierced a target which had Fully Broken Armour","data-unique-verified-modifiers","fixed_effect"]],["https://vaal.tools/uniques/ironbound/"]],
 "matsya":[["data-unique-roll-source","https://poe2db.tw/us/Matsya"],[["Added Cold Damage: 6–9 to 10–15","n0","Adds 6–9 to 10–15 Cold Damage"],["Added Lightning Damage: 1 to 19–29","n1","Adds 1 to 19–29 Lightning Damage"],["Critical Hit Chance: +3–5%","n2","+3–5% to Critical Hit Chance"],["Attack Speed: 15–20% increased","n3","15–20% increased Attack Speed"],["Mana Regeneration Rate: 25–40% increased","n4","25–40% increased Mana Regeneration Rate"]],[],[]],
 "mist-whisper":[["data-unique-roll-source","https://poe2db.tw/us/Mist_Whisper"],[["Added Cold Damage: 8–10 to 13–15","n0","Adds 8–10 to 13–15 Cold Damage"],["Freeze Buildup: 30–50% increased","n2","30–50% increased Freeze Buildup"]],[],[]],
 "nazir-s-judgement":[["data-unique-roll-source","https://poe2db.tw/us/Nazirs_Judgement"],[["Added Physical Damage: 30–36 to 75–81","n0","Adds 30–36 to 75–81 Physical Damage"],["Accuracy Rating: +50–100","n1","+50–100 to Accuracy Rating"],["Stun Duration: 10–20% increased","n2","10–20% increased Stun Duration"],["Melee Damage against Heavy Stunned enemies: 35–50% increased","n4","35–50% increased Melee Damage against Heavy Stunned enemies"]],[],[]],
 "palm-of-the-dreamer":[["data-unique-roll-source","https://poe2db.tw/us/Palm_of_the_Dreamer"],[["Added Chaos damage to Attacks by allies in your Presence: (13–17) to (25–37)","n0","Allies in your Presence gain 13–17 to 25–37 added Attack Chaos Damage"],["All Attributes +7–13","n1","+7–13 to all Attributes"],["Skill effect duration reduction: −13% to +13%","n3","−13% to +13% reduced Skill Effect Duration"]],[],[]],
 "periphery":[["data-weapon-roll-source","https://poe2db.tw/us/Bows#:~:text=Periphery"],[["Adds (48–59) to (75–97) Fire Damage","n0","Adds 48–59 to 75–97 Fire Damage"],["Adds (35–53) to (65–80) Cold Damage","n1","Adds 35–53 to 65–80 Cold Damage"],["Adds (1–8) to (123–152) Lightning Damage","n2","Adds 1–8 to 123–152 Lightning Damage"],["(8–14)% increased Attack Speed","n3","8–14% increased Attack Speed"]],[["Elemental Damage from Hits Contributes to Flammability, Ignite, and Chill Magnitudes, Freeze Buildup, and Shock Chance","n4","Elemental Damage from Hits Contributes to Flammability, Ignite, and Chill Magnitudes, Freeze Buildup, and Shock Chance","data-unique-verified-modifiers","fixed_effect"]],["https://vaal.tools/uniques/periphery/"]],
 "pillar-of-the-caged-god":[["data-unique-fixed-source","https://poe2db.tw/us/Pillar_of_the_Caged_God"],[["Melee Strike Range with this weapon: 16% increased","i0","16% increased Melee Strike Range with this weapon"],["Area of Effect for Attacks: 1% increased per 10 Intelligence","n0","1% increased Area of Effect for Attacks per 10 Intelligence"],["Attack Speed: 1% increased per 10 Dexterity","n1","1% increased Attack Speed per 10 Dexterity"],["Weapon Damage: 10% increased per 10 Strength","n2","10% increased Weapon Damage per 10 Strength"]],[],[]],
 "redemption":[["data-weapon-roll-source","https://poe2db.tw/us/Crossbows#:~:text=Redemption"],[["25–35% increased Cooldown Recovery Rate for Grenade Skills","i0","25–35% increased Cooldown Recovery Rate for Grenade Skills"],["300–400% increased Physical Damage","n0","300–400% increased Physical Damage"],["20–40% reduced Cooldown Recovery Rate","n2","20–40% reduced Cooldown Recovery Rate"]],[["Cannot load or fire Ammunition","i1","Cannot load or fire Ammunition","data-unique-verified-base-implicits","fixed_effect"]],["https://vaal.tools/uniques/redemption/"]],
 "sacred-flame":[["data-unique-roll-source","https://poe2db.tw/us/Sacred_Flame"],[["Gain 40–60% of damage as extra Fire","n1","Gain 40–60% of Damage as Extra Fire Damage"],["Allies in your Presence regenerate 2–3% of their maximum Life per second","n2","Allies in your Presence regenerate 2–3% of their Maximum Life per second"],["Allies in your Presence gain 20–30% of damage as extra Fire","n3","Allies in your Presence gain 20–30% of Damage as Extra Fire Damage"]],[],[]],
 "seske-s-spoon":[["data-weapon-roll-source","https://poe2db.tw/us/Seskes_Spoon"],[["Adds (6–9) to (11–16) Physical Damage","n0","Adds 6–9 to 11–16 Physical Damage"]],[],[]],
 "slivertongue":[["data-unique-roll-source","https://poe2db.tw/us/Slivertongue"],[["Added Physical Damage: 40–48 to 65–72","n0","Adds 40–48 to 65–72 Physical Damage"],["Critical Hit Chance: +4–6%","n1","+4–6% to Critical Hit Chance"],["Life Leech: 5–8% of Physical Damage","n2","Leeches 5–8% of Physical Damage as Life"],["Mana Leech: 4–7% of Physical Damage","n3","Leeches 4–7% of Physical Damage as Mana"]],[],[]],
 "sanguine-diviner":[["data-unique-roll-source",""],[],[["25% chance to inflict Bleeding","n2","25% chance to inflict Bleeding","data-unique-verified-modifiers","fixed_numeric"]],["https://vaal.tools/uniques/sanguine_diviner/"]],
 "sylvan-s-effigy":[["data-unique-roll-source","https://poe2db.tw/us/Sylvans_Effigy"],[["Spirit: 50–75% increased","n0","50–75% increased Spirit"],["Allies in your Presence regenerate 50–100 Life per second","n1","Allies in your Presence Regenerate 50–100 Life per second"],["All Attributes +6–12","n2","+6–12 to all Attributes"],["Companions deal 50–100% increased damage to your Marked targets","n3","Companions deal 50–100% increased damage to your Marked targets"]],[],[]],
 "the-blood-thorn":[["data-unique-roll-source","https://poe2db.tw/us/The_Blood_Thorn"],[["Added Physical Damage: 8–12 to 16–18","n0","Adds 8–12 to 16–18 Physical Damage"],["Strength: +10–15","n1","+10–15 to Strength"],["Physical Thorns damage: 4–5 to 8–10","n3","4–5 to 8–10 Physical Thorns damage"]],[],[]],
 "the-dark-defiler":[["data-unique-roll-source","https://poe2db.tw/us/The_Dark_Defiler"],[["Maximum Mana +20–30","n1","+20–30 maximum Mana"],["Intelligence +5–10","n2","+5–10 Intelligence"],["Mana Regeneration Rate: 10–30% increased","n3","10–30% increased Mana Regeneration Rate"]],[],[]],
 "the-last-lament":[["data-unique-roll-source","https://poe2db.tw/us/The_Last_Lament"],[["Cooldown recovery rate: 15–25% increased","i0","15–25% increased Cooldown Recovery Rate"],["Physical damage: 250–300% increased","n0","250–300% increased Physical Damage"],["Attack Speed: 10–20% increased","n1","10–20% increased Attack Speed"],["Reload speed: 40–60% reduced","n2","40–60% reduced Reload speed"],["Physical damage leeched as Life: 5–10%","n3","Leeches 5–10% of Physical Damage as Life"],["Chance on kill to load one bolt into all Crossbow skills: 10–20%","n4","10–20% chance to load a bolt into all Crossbow skills on Kill"]],[],[]],
 "the-sentry":[["data-weapon-roll-source","https://poe2db.tw/us/Quarterstaves#:~:text=The%20Sentry"],[["Adds (25–32) to (40–50) Fire Damage","n1","Adds 25–32 to 40–50 Fire Damage"]],[["100% increased Flammability Magnitude","n3","100% increased Flammability Magnitude","data-unique-verified-modifiers","fixed_numeric"],["30% increased Light Radius","n4","30% increased Light Radius","data-unique-verified-modifiers","fixed_numeric"]],["https://vaal.tools/uniques/the_sentry/"]],
 "viper-s-pledge":[["data-weapon-roll-source","https://poe2db.tw/us/Vipers_Pledge"],[["Ambushing Hits with this Weapon inflict Corrupted Blood on Hit equal to (21–37)% of Damage dealt","i0","Ambushing Hits with this Weapon inflict Corrupted Blood on Hit equal to 21–37% of Damage dealt"],["(120–140)% increased Physical Damage","n0","120–140% increased Physical Damage"],["(30–60)% increased Presence Area of Effect","n2","30–60% increased Presence Area of Effect"],["+(3–6)% to Critical Hit Chance","n1","+3–6% to Critical Hit Chance"]],[],[]],
 "voltaxic-rift":[["data-unique-roll-source","https://poe2db.tw/us/Voltaxic_Rift"],[["Added Lightning Damage: 1 to 300–500","n0","Adds 1 to 300–500 Lightning Damage"],["Attack Speed: 10–15% increased","n2","10–15% increased Attack Speed"]],[["100% of Lightning Damage Converted to Chaos Damage","n1","100% of Lightning Damage Converted to Chaos Damage","data-unique-verified-modifiers","fixed_numeric"],["Chaos Damage from Hits also Contributes to Shock Chance","n3","Chaos Damage from Hits also Contributes to Shock Chance","data-unique-verified-modifiers","fixed_effect"]],["https://poe2db.tw/us/Voltaxic_Rift"]],
 "widowhail":[["data-unique-roll-source","https://poe2db.tw/us/Widowhail"],[["Bonuses from your equipped Quiver: 150–250% increased","n0","150–250% increased bonuses gained from Equipped Quiver"]],[],[]],
 "windripper":[["data-unique-roll-source","https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Windripper"],[["Physical damage: 80–120% increased","n0","80–120% increased Physical Damage"],["Damage gained as extra Lightning: 20–30%","n1","Gain 20–30% of Damage as Extra Lightning Damage"],["Damage gained as extra Cold: 20–30%","n2","Gain 20–30% of Damage as Extra Cold Damage"],["Attack Speed: 12–18% increased","n3","12–18% increased Attack Speed"],["Magnitude of non-damaging ailments you inflict: 30–50% increased","n6","30–50% increased Magnitude of Non-Damaging Ailments you inflict"]],[],[]],
 "winter-s-bite":[["data-unique-roll-source","https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Winter%27s%20Bite"],[["Added Cold damage: (8–10) to (15–18)","n1","Adds 8–10 to 15–18 Cold Damage"],["Freeze duration on enemies: 40–50% less","n5","40–50% less Freeze duration on enemies"]],[],[]]
});
function collapseExactNamedWeaponPresentation(body,row,envelope,tooltip){
 const record=envelope.record,native=envelope.current_weapon_tooltip;
 if(envelope.id!==row.id||!native||native.build!=='1.0.0b'||row.historical_identity||
    ![record,native].every(item=>item.name===row.name&&item.slot===row.slot)||
    row.kind!=='unique'||record.kind!=='unique'||row.variant!=='regular'||record.variant!=='regular'||
    tooltip.dataset.currentWeaponTooltip!=='1.0.0b')return;
 if(row.id==='unique:murkshaft:regular'&&row.name==='Murkshaft'&&row.slot==='Quiver'&&native.base==='Toxic Quiver'&&
    native.primary_source==='https://vaal.tools/uniques/murkshaft/'&&native.grants?.length===1&&
    native.grants[0]==='Level (1–20) Bursting Fen Toad'){
  const ref=record.current_item_reference;
  const skill=ref?.skills?.find(s=>s.name==='Bursting Fen Toad'&&s.role==='trigger'&&s.skill_gem_id===1027&&s.slug==='bursting_fen_toad');
  const linked=body.querySelectorAll(':scope > [data-current-item-reference] dl > dt > a[href="https://vaal.tools/skills/bursting_fen_toad/"]');
  const grant=tooltip.querySelector(':scope > ul[data-item-weapon-granted]');
  if(ref?.item_id===369&&ref.base===native.base&&ref.item_url===native.primary_source&&skill&&linked.length===1&&
     linked[0].textContent==='Bursting Fen Toad ↗'&&
     linked[0].parentElement.nextElementSibling?.textContent==='Triggered effect · 25% chance to trigger when you kill an enemy.'&&
     grant?.children.length===1&&grant.firstElementChild.textContent===skill.name&&
     grant.previousElementSibling?.textContent==='Granted skills'){
   grant.previousElementSibling.remove();grant.remove();
  }
 }
 if(row.id==='unique:the-surrender:regular'&&row.name==='The Surrender'&&row.slot==='Shield'&&
    native.base==='Vaal Tower Shield'&&record.current_item_reference?.item_id===124&&
    native.primary_source==='https://vaal.tools/uniques/the_surrender/'&&record.current_item_reference.item_url===native.primary_source){
  const text='Recover 4% of maximum Life when you Block',facts=envelope.current_unique_facts;
  const fact=facts?.length===1&&facts[0];
  const nativeRows=[...tooltip.querySelectorAll(':scope > ul[data-item-weapon-native] > li')].filter(li=>li.textContent===text);
  const scope=body.querySelector(':scope > [data-unique-verified-facts]');
  const subset=scope?.querySelectorAll('[data-unique-verified-modifiers] li');
  const links=scope?.querySelectorAll('a');
  if(fact?.kind==='fixed_numeric'&&fact.text===text&&fact.current_source===native.primary_source&&
     fact.reference_source==='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/shield.lua#L95'&&
     nativeRows.length===1&&subset?.length===1&&subset[0].textContent===text&&links?.length===1&&
     links[0].href===native.primary_source&&[...tooltip.querySelectorAll('a')].some(a=>a.href===native.primary_source)){
   nativeRows[0].dataset.surrenderCurrentRecovery='';
   scope.remove();
   if(native.grants?.filter(x=>x==='Raise Shield').length===1){
    const note=create('p','You recover Life when you Block a hit, not just when you raise the shield.');
    note.dataset.surrenderBlockCondition='';tooltip.append(note);
   }
  }
 }
 if(row.id==='unique:lifesprig:regular'&&row.name==='Lifesprig'&&row.slot==='Wand'&&native.base==='Attuned Wand'&&
    native.primary_source==='https://vaal.tools/uniques/lifesprig/'&&record.change_source==='ggg-100-unique-lifesprig'){
  const grant=tooltip.querySelector(':scope > ul[data-item-weapon-granted]');
  if(native.grants?.length===1&&native.grants[0]==='Mana Drain'&&grant?.children.length===1&&grant.firstElementChild.textContent==='Mana Drain'){
   const scaling=create('p','Mana Drain starts at level 1 and scales as you meet its skill requirements, up to the level on your wand (maximum 20). ');
   scaling.dataset.lifesprigGrantScaling='';
   for(const [label,url] of [['GGG’s scaling example','https://www.pathofexile.com/forum/view-thread/3975218'],
     ['Named 1.0.0c game-data record',native.primary_source]]){
    if(scaling.querySelector('a'))scaling.append(' · ');
    const a=create('a',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';scaling.append(a);
   }
   grant.after(scaling);
  }
  const field=record.fields?.overgrown_plant_skill;
  const mechanic='After spending 200 Mana, your next Plant Skill is Overgrown';
  const source='https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20Item%3A%20Lifesprig';
  const official=[...body.querySelectorAll('dd > a')].filter(a=>a.href===source&&
   a.parentElement.firstChild?.textContent.trim()===mechanic+'.');
  const duplicated=[...tooltip.querySelectorAll(':scope > ul[data-item-weapon-native] > li')].filter(li=>li.textContent===mechanic);
  if(field?.status==='official'&&field.source===record.change_source&&field.value===mechanic+'.'&&
     official.length===1&&duplicated.length===1)duplicated[0].remove();
 }
}
function collapseNamedWeaponTooltipDuplicates(body,row,envelope,tooltip){
 const native=envelope.current_weapon_tooltip,record=envelope.record;
 const match=/^unique:([a-z0-9-]+):regular$/.exec(row.id);
 const approved=match&&Object.hasOwn(namedWeaponDuplicateProof,match[1])&&namedWeaponDuplicateProof[match[1]];
 if(!approved||!native||native.build!=='1.0.0b'||native.name!==row.name||native.slot!==row.slot||
    record.name!==row.name||record.slot!==row.slot||row.kind!=='unique'||record.kind!=='unique'||
    row.variant!=='regular'||record.variant!=='regular'||row.historical_identity||record.renamed_to||
    native.preserved_change_source!==record.change_source||tooltip.dataset.currentWeaponTooltip!=='1.0.0b')return;
 const [proof,pairs,verifiedPairs,verifiedSources]=approved;
 if(row.id==='unique:double-vision:regular'&&row.slot==='Crossbow'&&
    native.primary_source==='https://vaal.tools/uniques/double_vision/'&&
    native.grants?.length===1&&native.grants[0]==='Gemini Surge (triggers on Reload)'&&
    native.existing_grant_names?.length===1&&native.existing_grant_names[0]==='Gemini Surge'){
  const linked=body.querySelectorAll(':scope > [data-current-item-reference] dl > dt > a');
  const grant=tooltip.querySelectorAll(':scope > [data-item-weapon-granted]');
  if(linked.length===1&&linked[0].href==='https://vaal.tools/skills/gemini_surge/'&&
     linked[0].textContent==='Gemini Surge ↗'&&linked[0].parentElement.nextElementSibling?.textContent==='Triggered effect · Triggers when you Reload.'&&
     grant.length===1&&grant[0].children.length===1&&grant[0].textContent===native.grants[0]&&
     grant[0].previousElementSibling?.textContent==='Granted skills'){
   grant[0].previousElementSibling.remove();grant[0].remove();
  }
 }
 const fits=(token,text)=>{
  if(!/^[in]\d+$/.test(token)||!text)return false;
  const role=token[0]==='i'?'item-weapon-implicit':'item-weapon-native';
  const lines=[...tooltip.querySelectorAll(':scope > ul[data-'+role+'] > li')];
  return lines[Number(token.slice(1))]?.textContent===text&&lines.filter(li=>li.textContent===text).length===1;
 };
 const [attribute,href]=proof;
 const sections=[...body.querySelectorAll('section['+attribute+']')].filter(s=>s.getAttribute(attribute)===href);
 if(sections.length===1){
  const scope=sections[0];
  const lists=[...scope.querySelectorAll(':scope > ul')];
  const lines=lists.flatMap(ul=>[...ul.children]);
  const heading=scope.querySelector(':scope > h4');
  const links=heading?.querySelectorAll('a');
  if(lines.length===pairs.length&&links?.length===1&&links[0].href===href&&
     pairs.every(([shown,token,value],index)=>lines[index].tagName==='LI'&&lines[index].textContent===shown&&
      (token==='-'||fits(token,value)))){
   for(const [index,li] of lines.entries())if(pairs[index][1]!=='-')li.remove();
   for(const list of lists){
    if(list.children.length)continue;
    const title=list.previousElementSibling;
    if(title?.tagName==='H5'&&['Implicits (built-in modifiers)','Item modifiers'].includes(title.textContent))title.remove();
    list.remove();
   }
   if(!scope.querySelector(':scope > ul > li')){
    const source=create('p',attribute==='data-unique-fixed-source'?'Matching 1.0 effects · ':'Matching 1.0 rolls · ');
    source.append(links[0]);heading.replaceWith(source);
    scope.dataset.weaponLegacyCorroboration='';
   }
  }
 }
 if(verifiedPairs.length){
  const sections=body.querySelectorAll(':scope > section[data-unique-verified-facts]');
  if(sections.length===1){
   const scope=sections[0], header=scope.firstElementChild;
   const all=[...scope.children].slice(1),groups=[];
   let safe=header?.tagName==='H4'&&header.textContent==='Current stats'&&all.length%3===0&&
     !scope.querySelector('[data-unique-verified-level]');
   for(let i=0;safe&&i<all.length;i+=3){
    const [h,ul,credit]=all.slice(i,i+3);
    const role=['data-unique-verified-modifiers','data-unique-verified-base-implicits'].find(k=>ul.hasAttribute(k));
    safe=!!role&&h.tagName==='H5'&&ul.tagName==='UL'&&credit.matches('p.item-detail-source');
    if(safe)groups.push({role,ul,credit});
   }
   const facts=groups.flatMap(({role,ul})=>[...ul.children].map(li=>[li,role]));
   const sources=[...scope.querySelectorAll('a')];
   if(safe&&facts.length===verifiedPairs.length&&sources.length===verifiedSources.length&&
      sources.every((a,i)=>a.href===verifiedSources[i])&&
      verifiedPairs.every(([shown,token,value,role,kind],i)=>{
       const [li,currentRole]=facts[i];
       return li.tagName==='LI'&&li.textContent===shown&&currentRole===role&&li.dataset.uniqueModifierKind===kind&&fits(token,value)&&
        envelope.current_unique_facts?.some(f=>typeof f.text==='string'&&verifiedSources.includes(f.current_source)&&f.text.replace(/(\d)-(\d)/g,'$1–$2')===shown&&f.kind===kind&&
         (f.scope==='base_implicit')===(role==='data-unique-verified-base-implicits'));
      })){
    const references=create('p');
    for(const link of sources){
     const existing=[...body.querySelectorAll('a')].some(a=>!scope.contains(a)&&a.href===link.href);
     if(existing)continue;
     references.append(references.childNodes.length?' · ':'Matching 1.0 references · ',link);
    }
    if(references.childNodes.length)tooltip.append(references);
    scope.remove();tooltip.dataset.weaponVerifiedCorroboration='';
   }
  }
 }
 // Pick the existing scoped source where the optional duplicate comparison href agrees exactly.
 // Do not remove any link belonging to the evidence/official/older-copy sections.
 for(const link of tooltip.querySelectorAll(':scope > p > a')){
  if(link.textContent!=='Compare on PoE2DB ↗')continue;
  if([...body.querySelectorAll('a')].some(a=>!tooltip.contains(a)&&a.href===link.href))link.parentElement.remove();
 }
}
// Deliberately exact Quiver crosswalk, verified against each mounted source section.
const namedQuiverDuplicateProof=Object.freeze({"unique:asphyxia-s-wrath:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/asphyxia_s_wrath/","https://poe2db.tw/us/Asphyxias_Wrath"],[["[data-reviewed-properties=\"\"][data-unique-roll-source=\"https://poe2db.tw/us/Asphyxias_Wrath\"]",["https://poe2db.tw/us/Asphyxias_Wrath"],[["",[["Added Cold Damage to Attacks: 3–4 to 5–8","n0","Adds (3–4) to (5–8) Cold damage to Attacks"],["Attacks: Gain 5–10% of Damage as extra Cold Damage","n1","Attacks Gain (5–10)% of Damage as Extra Cold Damage"],["Attack Speed: 5–10% increased","n2","(5–10)% increased Attack Speed"],["Cold Resistance: +5–10%","n3","+(5–10)% to Cold Resistance"]]]]]]],"unique:blackgleam:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/blackgleam/","https://poe2db.tw/us/Blackgleam"],[["[data-unique-verified-facts=\"\"]",["https://vaal.tools/uniques/blackgleam/"],[["data-unique-verified-modifiers",[["50% increased Flammability Magnitude","n3","50% increased Flammability Magnitude"]]]]],["[data-reviewed-properties=\"\"][data-unique-roll-source=\"https://poe2db.tw/us/Blackgleam\"]",["https://poe2db.tw/us/Blackgleam"],[["",[["Added Fire Damage to Attacks: 3–5 to 6–9","n0","Adds (3–5) to (6–9) Fire damage to Attacks"],["Attacks: Gain 5–10% of Damage as extra Fire Damage","n1","Attacks Gain (5–10)% of Damage as Extra Fire Damage"],["Maximum Mana: +30–50","n2","+(30–50) to maximum Mana"]]]]]]],"unique:cadiro-s-gambit:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/cadiro_s_gambit/","https://poe2db.tw/us/Cadiros_Gambit"],[["[data-unique-roll-source=\"https://poe2db.tw/us/Cadiros_Gambit\"]",["https://poe2db.tw/us/Cadiros_Gambit"],[["",[["Attack Speed: 7–10% increased","i0","(7–10)% increased Attack Speed"]]]]]]],"unique:drillneck:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/drillneck/","https://poe2db.tw/us/Drillneck"],[["[data-unique-verified-facts=\"\"]",["https://poe2db.tw/us/Drillneck"],[["data-unique-verified-modifiers",[["Projectiles have 42–64% increased Critical Hit chance for each time they have Pierced","n5","Projectiles have (42–64)% increased Critical Hit chance for each time they have Pierced"]]]]],["[data-reviewed-properties=\"\"][data-unique-roll-source=\"https://poe2db.tw/us/Drillneck\"]",["https://poe2db.tw/us/Drillneck"],[["",[["Maximum Life: +60–90","n0","+(60–90) to maximum Life"],["Attack Speed: 8–12% increased","n1","(8–12)% increased Attack Speed"],["Deflection Rating gained: 24–32% of Evasion Rating","n2","Gain Deflection Rating equal to (24–32)% of Evasion Rating"],["Attack Projectiles: Return after piercing at least 2–4 times","n3","Attack Projectiles Return if they Pierced at least (2–4) times"],["Projectile Hit Damage: 42–64% increased for each time the projectile has pierced","n4","Projectiles deal (42–64)% increased Damage with Hits for each time they have Pierced"],["Projectile Critical Hit Chance: 42–64% increased for each time the projectile has pierced","n5","Projectiles have (42–64)% increased Critical Hit chance for each time they have Pierced"]]]]]]],"unique:murkshaft:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/murkshaft/","https://poe2db.tw/us/Murkshaft"],[["[data-reviewed-properties=\"\"][data-weapon-roll-source=\"https://poe2db.tw/us/Murkshaft\"]",["https://poe2db.tw/us/Murkshaft"],[["data-item-reviewed-implicits",[["(15–25)% increased Magnitude of Poison you inflict","i0","(15–25)% increased Magnitude of Poison you inflict"]]],["",[["Adds (6–10) to (13–17) Physical Damage to Attacks","n0","Adds (6–10) to (13–17) Physical Damage to Attacks"],["Gain (10–15) Mana per enemy killed","n1","Gain (10–15) Mana per enemy killed"],["(10–20)% increased Poison Duration","n2","(10–20)% increased Poison Duration"],["(20–30)% chance to Poison on Hit with Attacks","n3","(20–30)% chance to Poison on Hit with Attacks"]]]]]]],"unique:rearguard:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/rearguard/","https://poe2db.tw/us/Rearguard"],[["[data-reviewed-properties=\"\"][data-unique-roll-source=\"https://poe2db.tw/us/Rearguard\"]",["https://poe2db.tw/us/Rearguard"],[["",[["Stun Buildup: 25–40% increased","i0","(25–40)% increased Stun Buildup"],["Added Physical Damage to Attacks: 7–11 to 14–20",null,null],["Armour: +150–200","n0","+(150–200) to Armour"],["Projectile Speed: 20–30% increased","n1","(20–30)% increased Projectile Speed"],["Block chance: +15–25%","n2","+(15–25)% to Block chance"]]]]]]],"unique:spinehail:regular":["data-current-projected-tooltip",["https://vaal.tools/uniques/spinehail/","https://poe2db.tw/us/Spinehail"],[["[data-unique-roll-source=\"https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Spinehail\"]",["https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Spinehail"],[["",[["Minions revive 60–80% faster","n0","Minions Revive (60–80)% faster"],["Reservation Efficiency of Minion Skills: 40–60% increased","n1","(40–60)% increased Reservation Efficiency of Minion Skills"],["Bow Attacks sacrifice a random Reviving Minion to fire 2–3 additional arrows","n2","Bow Attacks Sacrifice a random Reviving Minion to fire (2–3) additional Arrows"],["Bow Attacks that sacrifice a minion gain 30–40% of damage as extra Physical","n4","Bow Attacks that Sacrifice a Minion Gain (30–40)% of Damage as Extra Physical Damage"]]]]]]],"unique:the-lethal-draw:regular":["data-current-weapon-tooltip",["https://vaal.tools/uniques/the_lethal_draw/","https://poe2db.tw/us/The_Lethal_Draw"],[["[data-reviewed-properties=\"\"][data-unique-roll-source=\"https://poe2db.tw/us/The_Lethal_Draw\"]",["https://poe2db.tw/us/The_Lethal_Draw"],[["",[["Life gained per enemy hit with Attacks: 2–3","i0","Gain (2–3) Life per Enemy Hit with Attacks"],["Attack Speed: 5–10% increased","n0","(5–10)% increased Attack Speed"],["Surpassing chance to Pierce: +15–25%","n2","+(15–25)% Surpassing chance to Pierce a target"],["Bow Attacks: Spend 10% of maximum Life Flask charges if possible to add Physical Damage equal to 5–10% of the flask’s Life recovery","n3","Bow Attacks consume 10% of your maximum Life Flask Charges if possible to deal added Physical damage equal to (5–10)% of Flask's Life Recovery amount"]]]]]]],"unique:the-thaumic-draw:regular":["data-current-projected-tooltip",["https://vaal.tools/uniques/the_thaumic_draw/","https://poe2db.tw/us/The_Thaumic_Draw"],[["[data-unique-roll-source=\"https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=The%20Thaumic%20Draw\"]",["https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=The%20Thaumic%20Draw"],[["",[["Arrow Speed: 20–30% increased","i0","(20–30)% increased Arrow Speed"],["Maximum Mana +150–250","n0","+(150–250) to maximum Mana"],["Attack Speed: 10–16% increased","n1","(10–16)% increased Attack Speed"],["Physical damage leeched as Mana: 8–10%","n2","Leeches (8–10)% of Physical Damage as Mana"],["Mana recovery from Flasks: 80–100% increased","n3","(80–100)% increased Mana Recovery from Flasks"]]]]]]]});
function collapseNamedQuiverDuplicates(body,row,envelope,tooltip){
 const checked=Object.hasOwn(namedQuiverDuplicateProof,row.id)&&namedQuiverDuplicateProof[row.id];
 const record=envelope.record;
 if(!checked||row.kind!=='unique'||row.variant!=='regular'||row.slot!=='Quiver'||row.historical_identity||
    record.kind!==row.kind||record.name!==row.name||record.slot!==row.slot||record.variant!==row.variant||record.renamed_to)return;
 const [tooltipRole,tooltipSources,sections]=checked;
 const native=tooltipRole==='data-current-weapon-tooltip'?envelope.current_weapon_tooltip:envelope.current_projected_tooltip;
 if(!native||native.build!=='1.0.0b'||native.slot!==row.slot||native.name!==row.name||
    native.preserved_change_source!==record.change_source||
    tooltip.getAttribute(tooltipRole)!=='1.0.0b'||
    !tooltipSources.every((url,i)=>[...tooltip.querySelectorAll('a')][i]?.href===url)||
    tooltip.querySelectorAll('a').length!==tooltipSources.length)return;
 const fits=(token,text)=>{
  if(!/^[in]\d+$/.test(token||'')||!text)return false;
  const attr=token[0]==='i'?'data-item-weapon-implicit':'data-item-weapon-native';
  const rows=[...tooltip.querySelectorAll(':scope > ul['+attr+'] > li')];
  return rows[Number(token.slice(1))]?.textContent===text&&rows.filter(x=>x.textContent===text).length===1;
 };
 for(const [selector,urls,groups] of sections){
  const found=body.querySelectorAll(':scope > section'+selector);
  if(found.length!==1)continue;
  const scope=found[0], links=[...scope.querySelectorAll('a')],lists=[...scope.querySelectorAll(':scope > ul')];
  if(lists.length!==groups.length||links.length!==urls.length||links.some((a,i)=>a.href!==urls[i]))continue;
  if(!groups.every(([attr,pairs],i)=>{
   const list=lists[i],lines=[...list.children];
   return (attr?list.hasAttribute(attr):![...list.attributes].some(a=>a.name.startsWith('data-')))&&
    lines.length===pairs.length&&pairs.every(([shown,token,value],j)=>
     lines[j].tagName==='LI'&&lines[j].textContent===shown&&(!token||fits(token,value)));
  }))continue;
  const removeScope=groups.every(([,pairs])=>pairs.every(([,token])=>!!token))&&
   [...scope.children].every(x=>x.matches('h4,h5,ul,p.item-detail-source'));
  if(removeScope){
   for(const a of links){
    if([...tooltip.querySelectorAll('a')].some(x=>x.href===a.href))continue;
    const proof=create('p','Matching 1.0 item reference · ');proof.dataset.quiverCorroboration='';
    proof.append(a);tooltip.append(proof);
   }
   scope.remove();continue;
  }
  for(const [i,list] of lists.entries()){
   for(const [j,li] of [...list.children].entries())if(groups[i][1][j][1])li.remove();
   if(list.children.length)continue;
   const title=list.previousElementSibling;
   if(title?.tagName==='H5'&&['Implicits (built-in modifiers)','Item modifiers'].includes(title.textContent))title.remove();
   list.remove();
  }
 }
}
 const namedForgeOutcomes=Object.freeze({
  'unique:agnar:regular':{
   name:'Agnar',slot:'Two Hand Sword',base:'Vampiric Longsword',forged:'Runemastered Vampiric Longsword',
   recipe:'https://poe2db.tw/us/Runemastered_Vampiric_Longsword',
   prefix:'https://vaal.tools/items/two_hand_sword_runemastered_vampiric_longsword_',
   shared:'All four outcomes leech 8–12% of Physical Damage as Life.',
   outcomes:[
    [3565,'All of this weapon’s base damage is Cold.'],
    [3566,'Fangs of Agnar inflicts Bleeding, and Cold Damage contributes to its Bleeding Magnitude.'],
    [3567,'Your Sand Disks deal 25–35% more Damage against Frozen enemies.'],
    [3568,'The item record lists the shared Life Leech as its built-in modifier.']
   ]
  },
  "unique:calgyra-s-arc:regular":{"name":"Calgyra's Arc","slot":"Shield","base":"Ornate Buckler","forged":"Runemastered Ornate Buckler","recipe":"https://poe2db.tw/us/Runemastered_Ornate_Buckler","href":"https://vaal.tools/items/buckler_runemastered_ornate_buckler/","source":"https://vaal.tools/uniques/calgyra_s_arc/","shared":"The Runemastered Buckler keeps Parry.","outcomes":[[5611]]},
  "unique:sunsplinter:regular":{"name":"Sunsplinter","slot":"Shield","base":"Array Buckler","forged":"Runemastered Array Buckler","recipe":"https://poe2db.tw/us/Runemastered_Array_Buckler","href":"https://vaal.tools/items/buckler_runemastered_array_buckler/","source":"https://vaal.tools/uniques/sunsplinter/","shared":"The Runemastered Buckler keeps Parry.","outcomes":[[5612]]},
  "unique:rondel-de-ezo:regular":{"name":"Rondel de Ezo","slot":"Shield","base":"Plated Buckler","forged":"Runemastered Plated Buckler","recipe":"https://poe2db.tw/us/Runemastered_Plated_Buckler","href":"https://vaal.tools/items/buckler_runemastered_plated_buckler/","source":"https://vaal.tools/uniques/rondel_de_ezo/","shared":"The Runemastered Buckler keeps Parry.","outcomes":[[5607]]},
  "unique:dunkelhalt:regular":{"name":"Dunkelhalt","slot":"Shield","base":"Leather Buckler","forged":"Runemastered Leather Buckler","recipe":"https://poe2db.tw/us/Runemastered_Leather_Buckler","href":"https://vaal.tools/items/buckler_runemastered_leather_buckler/","source":"https://vaal.tools/uniques/dunkelhalt/","shared":"The Runemastered Buckler keeps Parry.","outcomes":[[5605]]},
  "unique:dionadair:regular":{"name":"Dionadair","slot":"Shield","base":"Splintered Tower Shield","forged":"Runemastered Splintered Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Splintered_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_splintered_tower_shield/","source":"https://vaal.tools/uniques/dionadair/","shared":"This separate forged base grants Raise Shield.","currentId":119,"grants":["Raise Shield"],"outcomes":[[5583]]},
  "unique:wulfsbane:regular":{"name":"Wulfsbane","slot":"Shield","base":"Painted Tower Shield","forged":"Runemastered Painted Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Painted_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_painted_tower_shield/","source":"https://vaal.tools/uniques/wulfsbane/","shared":"This separate forged base grants Raise Shield.","currentId":120,"grants":["Raise Shield"],"outcomes":[[5584]]},
  "unique:doomgate:regular":{"name":"Doomgate","slot":"Shield","base":"Braced Tower Shield","forged":"Runemastered Braced Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Braced_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_braced_tower_shield/","source":"https://vaal.tools/uniques/doomgate/","shared":"This separate forged base grants Raise Shield.","currentId":121,"grants":["Raise Shield"],"outcomes":[[5585]]},
  "unique:window-to-paradise:regular":{"name":"Window to Paradise","slot":"Shield","base":"Barricade Tower Shield","forged":"Runemastered Barricade Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Barricade_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_barricade_tower_shield/","source":"https://vaal.tools/uniques/window_to_paradise/","shared":"This separate forged base grants Raise Shield.","currentId":316,"grants":["Raise Shield"],"outcomes":[[5586]]},
  "unique:lycosidae:regular":{"name":"Lycosidae","slot":"Shield","base":"Rampart Tower Shield","forged":"Runemastered Rampart Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Rampart_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_rampart_tower_shield/","source":"https://vaal.tools/uniques/lycosidae/","shared":"This separate forged base grants Raise Shield.","currentId":123,"grants":["Raise Shield"],"outcomes":[[5588]]},
  "unique:redblade-banner:regular":{"name":"Redblade Banner","slot":"Shield","base":"Heraldric Tower Shield","forged":"Runemastered Heraldric Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Heraldric_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_heraldric_tower_shield/","source":"https://vaal.tools/uniques/redblade_banner/","shared":"This separate forged base grants Raise Shield.","currentId":317,"grants":["Raise Shield"],"outcomes":[[5589]]},
  "unique:chernobog-s-pillar:regular":{"name":"Chernobog's Pillar","slot":"Shield","base":"Blacksteel Tower Shield","forged":"Runemastered Blacksteel Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Blacksteel_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_blacksteel_tower_shield/","source":"https://vaal.tools/uniques/chernobog_s_pillar/","shared":"This separate forged base grants Raise Shield.","currentId":318,"grants":["Raise Shield"],"outcomes":[[5595]]},
  "unique:the-surrender:regular":{"name":"The Surrender","slot":"Shield","base":"Vaal Tower Shield","forged":"Runemastered Vaal Tower Shield","recipe":"https://poe2db.tw/us/Runemastered_Vaal_Tower_Shield","href":"https://vaal.tools/items/tower_shield_runemastered_vaal_tower_shield/","source":"https://vaal.tools/uniques/the_surrender/","shared":"This separate forged base grants Raise Shield.","currentId":124,"grants":["Raise Shield"],"outcomes":[[5596]]},
  "unique:nightfall:regular":{"name":"Nightfall","slot":"Shield","base":"Glacial Fortress Tower Shield","forged":"Runemastered Glacial Fortress","recipe":"https://poe2db.tw/us/Runemastered_Glacial_Fortress","href":"https://vaal.tools/items/tower_shield_runemastered_glacial_fortress/","source":"https://vaal.tools/uniques/nightfall/","shared":"This separate forged base grants Raise Shield.","currentId":419,"grants":["Raise Shield","Soaring Midnight"],"outcomes":[[5597]]},
  "unique:alkem-eira:regular":{"name":"Alkem Eira","slot":"Shield","base":"Blazon Crest Shield","forged":"Runemastered Blazon Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Blazon_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_blazon_crest_shield/","source":"https://vaal.tools/uniques/alkem_eira/","shared":"This separate forged base grants Raise Shield.","currentId":128,"grants":["Raise Shield"],"outcomes":[[5600]]},
  "unique:oaksworn:regular":{"name":"Oaksworn","slot":"Shield","base":"Sigil Crest Shield","forged":"Runemastered Sigil Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Sigil_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_sigil_crest_shield/","source":"https://vaal.tools/uniques/oaksworn/","shared":"This separate forged base grants Raise Shield.","currentId":129,"grants":["Raise Shield"],"outcomes":[[5601]]},
  "unique:saffell-s-frame:regular":{"name":"Saffell's Frame","slot":"Shield","base":"Emblem Crest Shield","forged":"Runemastered Emblem Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Emblem_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_emblem_crest_shield/","source":"https://vaal.tools/uniques/saffell_s_frame/","shared":"This separate forged base grants Raise Shield.","currentId":130,"grants":["Raise Shield"],"outcomes":[[5602]]},
  "unique:crest-of-ardura:regular":{"name":"Crest of Ardura","slot":"Shield","base":"Jingling Crest Shield","forged":"Runemastered Jingling Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Jingling_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_jingling_crest_shield/","source":"https://vaal.tools/uniques/crest_of_ardura/","shared":"This separate forged base grants Raise Shield.","currentId":131,"grants":["Raise Shield"],"outcomes":[[5603]]},
  "unique:rise-of-the-phoenix:regular":{"name":"Rise of the Phoenix","slot":"Shield","base":"Omen Crest Shield","forged":"Runemastered Omen Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Omen_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_omen_crest_shield/","source":"https://vaal.tools/uniques/rise_of_the_phoenix/","shared":"This separate forged base grants Raise Shield.","currentId":132,"grants":["Raise Shield"],"outcomes":[[5604]]},
  "unique:prism-guardian:regular":{"name":"Prism Guardian","slot":"Shield","base":"Intricate Crest Shield","forged":"Runemastered Intricate Crest Shield","recipe":"https://poe2db.tw/us/Runemastered_Intricate_Crest_Shield","href":"https://vaal.tools/items/crest_shield_runemastered_intricate_crest_shield/","source":"https://vaal.tools/uniques/prism_guardian/","shared":"This separate forged base grants Raise Shield.","currentId":315,"grants":["Raise Shield"],"outcomes":[[5617]]},
  "unique:arvil-s-wheel:regular":{"name":"Arvil's Wheel","slot":"Shield","base":"Hardwood Targe","forged":"Runemastered Hardwood Targe","recipe":"https://poe2db.tw/us/Runemastered_Hardwood_Targe","href":"https://vaal.tools/items/targe_runemastered_hardwood_targe/","source":"https://vaal.tools/uniques/arvil_s_wheel/","shared":"This separate forged base grants Parry.","currentId":125,"grants":["Parry"],"outcomes":[[5598]]},
  "unique:feathered-fortress:regular":{"name":"Feathered Fortress","slot":"Shield","base":"Crescent Targe","forged":"Runemastered Crescent Targe","recipe":"https://poe2db.tw/us/Runemastered_Crescent_Targe","href":"https://vaal.tools/items/targe_runemastered_crescent_targe/","source":"https://vaal.tools/uniques/feathered_fortress/","shared":"This separate forged base grants Parry.","currentId":127,"grants":["Parry"],"outcomes":[[5599]]},
  "unique:nocturne:regular":{"name":"Nocturne","slot":"Shield","base":"Wooden Buckler","forged":"Runemastered Wooden Buckler","recipe":"https://poe2db.tw/us/Runemastered_Wooden_Buckler","href":"https://vaal.tools/items/buckler_runemastered_wooden_buckler/","source":"https://vaal.tools/uniques/nocturne/","shared":"This separate forged base grants Parry.","currentId":320,"grants":["Parry"],"outcomes":[[5606]]},
  "unique:bloodbarrier:regular":{"name":"Bloodbarrier","slot":"Buckler","base":"Iron Buckler","forged":"Runemastered Iron Buckler","recipe":"https://poe2db.tw/us/Runemastered_Iron_Buckler","href":"https://vaal.tools/items/buckler_runemastered_iron_buckler/","source":"https://vaal.tools/uniques/bloodbarrier/","shared":"This separate forged base grants Parry.","currentId":322,"grants":["Parry"],"outcomes":[[5608]]},
  "unique:kaltenhalt:regular":{"name":"Kaltenhalt","slot":"Shield","base":"Ridged Buckler","forged":"Runemastered Ridged Buckler","recipe":"https://poe2db.tw/us/Runemastered_Ridged_Buckler","href":"https://vaal.tools/items/buckler_runemastered_ridged_buckler/","source":"https://vaal.tools/uniques/kaltenhalt/","shared":"This separate forged base grants Parry.","currentId":380,"grants":["Parry"],"outcomes":[[5609]]},
  "unique:silverthorne:regular":{"name":"Silverthorne","slot":"Shield","base":"Spiked Buckler","forged":"Runemastered Spiked Buckler","recipe":"https://poe2db.tw/us/Runemastered_Spiked_Buckler","href":"https://vaal.tools/items/buckler_runemastered_spiked_buckler/","source":"https://vaal.tools/uniques/silverthorne/","shared":"This separate forged base grants Parry.","currentId":323,"grants":["Parry"],"outcomes":[[5610]]},
  'unique:duality:regular':{
   name:'Duality',slot:'Warstaff',base:'Warding Quarterstaff',forged:'Runemastered Warding Quarterstaff',
   recipe:'https://poe2db.tw/us/Runemastered_Warding_Quarterstaff',
   prefix:'https://vaal.tools/items/warstaff_runemastered_warding_quarterstaff_',
   shared:'All three outcomes grant +30–50 to maximum Runic Ward.',
   outcomes:[[3657],[3658],[3659]]
  }
 });
 function renderNamedForgeOutcomes(envelope,row){
  const input=Object.hasOwn(namedForgeOutcomes,row.id)&&namedForgeOutcomes[row.id];
  const record=envelope.record,native=envelope.current_weapon_tooltip;
  if(!input||envelope.id!==row.id||native?.build!=='1.0.0b'||native.base!==input.base||
     (input.href&&(native.primary_source!==input.source||!Array.isArray(native.grants)||
      (input.currentId?record.current_item_reference?.item_id!==input.currentId||
       native.grants.length!==input.grants.length||input.grants.some((grant,i)=>native.grants[i]!==grant):
       native.grants.length!==1||native.grants[0]!=='Parry')))||
     ![row,record,native].every(candidate=>candidate?.name===input.name&&candidate.slot===input.slot&&
        candidate.kind==='unique'&&candidate.variant==='regular'&&!candidate.historical_identity))return null;
  const panel=create('details');panel.dataset.namedForgeOutcomes='';
  const link=(text,href)=>{
   const a=create('a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
  };
  const intro=create('p',input.href?
   'The Runemaster can turn '+input.name+' into a '+input.forged+'. ':
   'These are '+input.forged+' recipe outcomes for '+input.name+', not stats on the original weapon. ');
  intro.append(link('Recipe records ↗',input.recipe));
  const outcomes=create('ol');
  for(const [i,[id,benefit]] of input.outcomes.entries()){
   const line=create('li');
   if(input.href){
    line.dataset.namedForgedBaseId=String(id);line.append(link(input.forged+' ↗',input.href));
   }else line.append(link('Outcome '+(i+1)+' ↗',input.prefix+id+'/'));
   if(benefit)line.append(': '+benefit);
   outcomes.append(line);
  }
  panel.append(create('summary','Runemastered outcomes · 1.0'),intro,create('p',input.shared),outcomes);
  return panel;
 }
 function renderNamedArmourForgeOutcomes(envelope,row){
  if(envelope.id!==row.id||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
     envelope.record?.name!==row.name||envelope.record.slot!==row.slot||
     envelope.record.kind!=='unique'||envelope.record.variant!=='regular'||envelope.record.renamed_to)return null;
  const frozen=envelope.current_armour_profile_v2,next=envelope.current_armour_next_v2;
  let source,prefix,shared,outcomes,forgeType='Runemastered';
  if(row.id==='unique:the-unleashed:regular'&&row.name==='The Unleashed'&&row.slot==='Body armour'&&
     frozen?.source_build==='1.0.0b'&&frozen.identity.base==='Revered Vestments'&&
     frozen.identity.unique_id===411&&frozen.identity.base_id===2363&&frozen.implicits.includes('Immune to Curses')){
   source='https://poe2db.tw/us/Runemastered_Revered_Vestments';
   prefix='https://vaal.tools/items/body_armour_runemastered_revered_vestments_';
   shared='All three share the built-in effect Immune to Curses.';
   outcomes=[[5458,'30–50% increased effect of Arcane Surge on you.'],
    [5459,'10–15% increased Energy Shield Recharge Rate.'],
    [5460,'No additional built-in modifier is listed.']];
  }else if(row.id==='unique:keeper-of-the-arc:regular'&&row.name==='Keeper of the Arc'&&row.slot==='Helmet'&&
     next?.source_build==='1.0.0b'&&next.base==='Spiritbone Crown'&&next.unique_id===241&&next.base_id===2428){
   source='https://poe2db.tw/us/Runemastered_Spiritbone_Crown';
   prefix='https://vaal.tools/items/helmet_runemastered_spiritbone_crown_';
   outcomes=[[5513,'Has 3 Sockets.'],
    [5514,'25–50% increased Runic Ward Regeneration Rate, +250 to the Intelligence requirement, and 100% reduced duration of curses on you.'],
    [5515,'Gain a Verisium Infusion every 5 seconds.']];
  }else if(row.id==='unique:the-coming-calamity:regular'&&row.name==='The Coming Calamity'&&row.slot==='Body armour'&&
     next?.source_build==='1.0.0b'&&next.base==='Heroic Armour'&&next.unique_id===285&&next.base_id===2348){
   source='https://poe2db.tw/us/Runemastered_Heroic_Armour';
   outcomes=[[5449,'+60–80 to maximum Life.','https://vaal.tools/items/body_armour_runemastered_heroic_armour/']];
  }else if(row.id==='unique:sacrosanctum:regular'&&row.name==='Sacrosanctum'&&row.slot==='Body armour'&&
     frozen?.source_build==='1.0.0b'&&frozen.identity.base==='Corvus Mantle'&&
     frozen.identity.unique_id===289&&frozen.identity.base_id===2364&&
     frozen.implicits.includes('Temporary Minion Skills have +(1-2) to Limit of Minions summoned')){
   source='https://poe2db.tw/us/Runemastered_Corvus_Mantle';
   outcomes=[[5461,'+20–30 to Spirit.','https://vaal.tools/items/body_armour_runemastered_corvus_mantle/']];
  }else if(row.id==='unique:kaom-s-heart:regular'&&row.name==="Kaom's Heart"&&row.slot==='Body armour'&&
     frozen?.source_build==='1.0.0b'&&frozen.identity.base==='Conqueror Plate'&&frozen.identity.unique_id===9&&
     frozen.identity.base_id===2306&&frozen.source==='https://vaal.tools/uniques/kaom_s_heart/'&&
     frozen.implicits.includes('Intimidate enemies when they Hit you')){
   forgeType='Runeforged';
   source='https://poe2db.tw/us/Runeforged_Conqueror_Plate';
   outcomes=[[3095,'The Kaom’s Heart recipe also lists this outcome. It keeps the same Intimidate built-in.','https://vaal.tools/items/body_armour_runeforged_conqueror_plate/']];
  }else if(row.id==='unique:killjoy:regular'&&row.name==='Killjoy'&&row.slot==='Gloves'){
   const entry=envelope.current_armour_coexist_v2,profile=entry?.profile;
   if(entry?.patch_source_id!=='ggg-1-0-killjoy'||profile?.source_build!=='1.0.0b'||
      profile.base!=='Buckled Wraps'||profile.unique_id!==98||profile.base_id!==2480||
      profile.source!=='https://vaal.tools/uniques/killjoy/'||
      profile.base_metadata!=='Metadata/Items/Armours/Gloves/FourGlovesDexInt4')return null;
   source='https://poe2db.tw/us/Runemastered_Buckled_Wraps';
   outcomes=[[5555,'Runemastered Buckled Wraps has 70 base Runic Ward.','https://vaal.tools/items/gloves_runemastered_buckled_wraps/']];
  }else if(row.id==='unique:the-brass-dome:regular'&&row.name==='The Brass Dome'&&row.slot==='Body armour'){
   const brass=envelope.current_armour_coexist_v2?.profile;
   if(brass?.source_build!=='1.0.0b'||brass.base!=='Champion Cuirass'||brass.unique_id!==8||brass.base_id!==2304||
      !brass.implicits.includes("Grants (10-15)% of this item's Armour to Allies in your Presence"))return null;
   forgeType='Runeforged';
   source='https://poe2db.tw/us/Champion_Cuirass';
   outcomes=[[3093,'The Brass Dome recipe also lists this outcome. It keeps the Armour-sharing built-in shown on the regular card.','https://vaal.tools/items/body_armour_runeforged_champion_cuirass/']];
  }else return null;
  const link=(label,href)=>{const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const box=create('details');box.dataset.namedArmourForgeOutcomes='';
  const note=create('p',forgeType==='Runeforged'?'Separate Runeforged item. ':'These are separate Runemastered outcomes, not modifiers on the regular item. ');
  note.append(link('Recipe records ↗',source));
  const list=create('ol');
  for(const [id,text,direct] of outcomes){
   const line=create('li',text+' ');line.append(link('Exact outcome ↗',direct||prefix+id+'/'));list.append(line);
  }
  box.append(create('summary',forgeType+' outcomes · 1.0 item records'),note);
  if(shared)box.append(create('p',shared));
  box.append(list);
  return box;
 }
 function renderSacrificialRegaliaOutcomes(envelope,row){
  const identity='base:sacrificial-regalia:regular';
  if(row.id!==identity||envelope.id!==identity||![row,envelope.record].every(card=>
    card?.name==='Sacrificial Regalia'&&card.slot==='Body armour'&&card.kind==='base'&&
    card.variant==='regular'&&!card.historical_identity&&!card.renamed_to))return null;
  const box=create('details');box.dataset.regaliaRuneforgedOutcomes='';
  const link=(label,href)=>{const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const note=create('p','These are Runeforged recipe outcomes, not modifiers on unmodified Sacrificial Regalia. ');
  note.append(link('Recipe records ↗','https://poe2db.tw/us/Runeforged_Sacrificial_Regalia'));
  const list=create('ol');
  for(const [id,description] of [
   [3170,'No additional modifier is listed.'],
   [3171,'1% increased maximum Life per equipped Corrupted Item.'],
   [3172,'+1% to all Resistances per equipped Corrupted Item.'],
   [3173,'2–4% increased Chaos Damage per equipped Corrupted Item.'],
  ]){
   const row=create('li',description+' ');
   row.append(link('Exact outcome ↗','https://vaal.tools/items/body_armour_runeforged_sacrificial_regalia_'+id+'/'));
   list.append(row);
  }
  box.append(create('summary','Runeforged outcomes · 1.0'),note,
   create('p','All four grant +1 to the level of all Corrupted Skill Gems.'),list);
  return box;
 }
 function renderFlowingRaimentForge(envelope,row){
  const id='base:flowing-raiment:regular',trait=envelope.current_base_trait;
  if(row.id!==id||envelope.id!==id||![row,envelope.record].every(x=>x?.name==='Flowing Raiment'&&
     x.kind==='base'&&x.slot==='Body armour'&&x.variant==='regular'&&!x.historical_identity&&!x.renamed_to)||
     trait?.metadata?.length!==1||trait.metadata[0]!=='Metadata/Items/Armours/BodyArmours/FourBodyInt6Endgame'||
     trait.role!=='base_movement_penalty')return null;
  const panel=create('details');panel.dataset.flowingRaimentRuneforged='';
  const note=create('p','Runeforged Flowing Raiment has 30–40% increased Runic Ward Regeneration Rate. This isn’t on the regular base. ');
  for(const [label,href] of [['Exact outcome ↗','https://vaal.tools/items/body_armour_runeforged_flowing_raiment/'],
   ['Recipe record ↗','https://poe2db.tw/us/Runeforged_Flowing_Raiment']]){
   const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
  }
  panel.append(create('summary','Runeforged outcome · 1.0 item records'),note);
  return panel;
 }
 function renderNamedWeaponForgeOutcome(envelope,row){
  const r=envelope.record,w=envelope.current_weapon_tooltip,u=envelope.current_unique_profile;
  if(row.id!==envelope.id||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
     r?.name!==row.name||r.slot!==row.slot||r.kind!==row.kind||r.variant!==row.variant||r.renamed_to)return null;
  if(row.id==='unique:double-vision:regular'&&row.name==='Double Vision'&&row.slot==='Crossbow'&&
     w?.unique_id===388&&w.base_id===2233&&w.base==='Dyad Crossbow'&&r.current_item_reference?.item_id===388&&
     w.primary_source==='https://vaal.tools/uniques/double_vision/'&&w.implicits.includes('Rain Skills fire an additional Projectile')){
   const detail=create('details');
   detail.dataset.doubleVisionForgeOutcomes='';
   detail.append(create('summary','Runeforged and Runemastered outcomes'),
    create('p','Both Dyad Crossbow outcomes keep the Rain Skills built-in shown above. They’re alternative item records, not two bonuses that stack.'));
   for(const [variant,word,src] of [
    ['runeforged','Runeforged','https://vaal.tools/items/crossbow_runeforged_dyad_crossbow/'],
    ['runemastered','Runemastered','https://vaal.tools/items/crossbow_runemastered_dyad_crossbow/'],
   ]){
    const p=create('p'),target=index.find(x=>x.id==='base:dyad-crossbow:'+variant&&x.variant===variant&&!x.historical_identity);
    if(target){const a=create('a',word+' Dyad Crossbow →');a.href='#item='+encodeURIComponent(target.id);p.append(a,' · ');}
    const ref=create('a','Exact '+word+' outcome ↗');ref.href=src;ref.target='_blank';ref.rel='noopener noreferrer';p.append(ref);
    detail.append(p);
   }
   return detail;
  }
  if(row.id==='unique:svalinn:regular'&&row.name==='Svalinn'&&row.slot==='Shield'&&
     w?.build==='1.0.0b'&&w.base==='Crucible Tower Shield'&&r.current_item_reference?.item_id===240&&
     w.primary_source==='https://vaal.tools/uniques/svalinn/'&&w.grants.includes('Raise Shield')&&w.grants.includes('Cast on Block')){
   const detail=create('details'),list=create('ol');
   detail.dataset.svalinnForgeOutcomes='';
   const source=(name,href)=>{const a=create('a',name);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   const note=create('p','These are separate Runemastered Crucible Tower Shield outcomes, not added effects on regular Svalinn. ');
   note.append(source('Named recipe records ↗','https://poe2db.tw/us/Runemastered_Crucible_Tower_Shield'),' · ',
    source('Svalinn outcome data ↗','https://vaal.tools/uniques/svalinn/'));
   for(const [id,copy] of [
    [5591,'Grants Raise Shield.'],
    [5592,'Grants Raise Shield. Recover 15–25 Runic Ward when you Block.'],
    [5593,'Grants Parry instead of Raise Shield.'],
    [5594,'Grants Raise Shield. 15–25% of Damage is taken from Mana before Life.'],
   ]){
    const li=create('li',copy);
    li.dataset.forgeOutcome=String(id);
    list.append(li);
   }
   detail.append(create('summary','Runemastered Crucible Tower Shield outcomes'),note,list);
   return detail;
  }
  if(row.id==='unique:runeseeker-s-call:regular'&&row.name==="Runeseeker's Call"&&row.slot==='Wand'&&
     w?.build==='1.0.0b'&&w.base==='Runic Fork'&&w.primary_source==='https://vaal.tools/uniques/runeseeker_s_call/'&&
     w.native.includes('Only Runes can be Socketed in this item')&&w.grants.includes('The Stars Answer')&&
     r.change_source==='ggg-100-unique-runeseeker-s-call'){
   const detail=create('details'),list=create('ol');
   detail.dataset.runeseekerForgeOutcomes='';
   const source=(name,href)=>{const a=create('a',name);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   const note=create('p','These are three alternative built-ins on separate Runemastered Runic Fork outcomes, not modifiers on the regular wand. ');
   note.append(source('Named recipe records ↗','https://poe2db.tw/us/Runemastered_Runic_Fork'));
   for(const [id,copy] of [
    [2194,'30–50% chance for Spell Skills to fire 2 additional Projectiles.'],
    [2195,'30–50% increased Mana Regeneration Rate.'],
    [2196,'+300 to maximum Runic Ward.'],
   ]){
    const li=create('li',copy+' ');
    li.append(source('Exact outcome '+id+' ↗','https://vaal.tools/items/wand_runemastered_runic_fork_'+id+'/'));
    list.append(li);
   }
   detail.append(create('summary','Runemastered Runic Fork outcomes'),note,list);
   return detail;
  }
  if(row.id==='unique:quill-rain:regular'&&row.name==='Quill Rain'&&row.slot==='Bow'&&
     u?.unique_id===215&&u.base==='Shortbow'&&u.pob_file==='bow.lua'&&
     u.base_metadata==='Metadata/Items/Weapons/TwoHandWeapons/Bows/FourBow2'&&
     envelope.named_ranged_equip?.source==='https://vaal.tools/uniques/quill_rain/'){
   const detail=create('details'),note=create('p','The second Runeforge outcome uses the already-Runeforged Quill Rain. This copy’s projectiles have a 50% chance to create an additional projectile when they Fork. It doesn’t grant Fork by itself. ');
   detail.dataset.quillRainSecondForge='';
   for(const [label,href] of [['Exact named outcomes ↗','https://vaal.tools/uniques/quill_rain/'],
    ['Both recipe stages ↗','https://poe2db.tw/us/Runeforged_Shortbow']]){
    const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
   }
   detail.append(create('summary','Second Runeforged Shortbow outcome'),note);return detail;
  }
  const options={
   'unique:trenchtimbre:regular':['Trenchtimbre','Mace','Spiked Club','trenchtimbre','one_hand_mace_runeforged_spiked_club','Spiked_Club',
    'The recipe also lists Runeforged Spiked Club. It keeps the same Melee Strike Range built-in.'],
   'unique:tidebreaker:regular':['Tidebreaker','Two Hand Mace','Pointed Maul','tidebreaker','two_hand_mace_runeforged_pointed_maul','Pointed_Maul',
    'Runeforged Pointed Maul makes Strikes deal Splash Damage. This isn’t on the regular Tidebreaker.'],
   'unique:quecholli:regular':['Quecholli','Mace','Crumbling Maul','quecholli','two_hand_mace_runeforged_crumbling_maul','Crumbling_Maul',
    'Runeforged Crumbling Maul keeps the critical-kill explosion: 10% of the killed enemy’s Life as Physical Damage.'],
   'unique:chainsting:regular':['Chainsting','Spear','Hunting Spear','chainsting','spear_runeforged_hunting_spear','Hunting_Spear',
    'Runeforged Hunting Spear retains the 15–25% chance to Maim on Hit built-in.'],
   'unique:daevata-s-wind:regular':["Daevata's Wind",'Spear','War Spear','daevata_s_wind','spear_runeforged_war_spear','War_Spear',
    'Runeforged War Spear retains the 25–35% increased Projectile Speed built-in for this weapon.'],
  };
  if(!Object.hasOwn(options,row.id))return null;
  const [name,slot,base,itemSlug,outcome,recipe,copy]=options[row.id];
  if(row.name!==name||row.slot!==slot)return null;
  if(itemSlug==='quecholli'){
   if(u?.unique_id!==201||u.base!==base||u.pob_file!=='mace.lua'||u.base_metadata!=='Metadata/Items/Weapons/TwoHandWeapons/TwoHandMaces/FourTwoHandMace8'||
      !u.stats.some(([,line,index])=>index===239&&line==='Causes Enemies to Explode on Critical kill, for 10% of their Life as Physical Damage'))return null;
  }else if(w?.build!=='1.0.0b'||w.base!==base||w.slot!==slot||
     w.primary_source!=='https://vaal.tools/uniques/'+itemSlug+'/'||
     (itemSlug==='tidebreaker'&&r.current_item_reference?.item_id!==334)||
     (itemSlug==='trenchtimbre'&&!w.implicits.includes('25% increased Melee Strike Range with this weapon'))||
     (itemSlug==='chainsting'&&!w.implicits.includes('(15–25)% chance to Maim on Hit'))||
     (itemSlug==='daevata_s_wind'&&!w.implicits.includes('(25–35)% increased Projectile Speed with this Weapon')))return null;
  const box=create('details'),p=create('p',copy+' ');
  if(slot==='Spear')box.dataset.namedSpearForgeOutcome=itemSlug;
  else box.dataset.namedMaceForgeOutcome=itemSlug;
  const guideId=itemSlug==='trenchtimbre'?'base:spiked-club:runeforged':itemSlug==='daevata_s_wind'?'base:war-spear:runeforged':'';
  if(guideId){
   const item=index.find(x=>x.id===guideId&&x.variant==='runeforged'&&!x.historical_identity);
   if(item){const a=create('a','Guide’s Runeforged '+base+' →');a.href='#item='+encodeURIComponent(item.id);p.append(a,' · ');}
  }
  const refs=[['Exact outcome ↗','https://vaal.tools/items/'+outcome+'/'],
    ['Recipe record ↗','https://poe2db.tw/us/Runeforged_'+recipe]];
  if(slot==='Spear')refs.push(['Named recipe ↗',w.primary_source]);
  for(const [label,href] of refs){
   const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';p.append(a,' ');
  }
  box.append(create('summary','Runeforged outcome · 1.0 item records'),p);
  return box;
 }
 function renderNamedWeaponTooltip(envelope,row){
  const profile=envelope.current_weapon_tooltip||envelope.current_projected_tooltip,record=envelope.record;
  if(!profile||profile.name!==row.name||profile.base===''||profile.slot!==row.slot||
    row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||
    profile.kind!=='unique'||profile.variant!=='regular'||profile.build!=='1.0.0b'||
    profile.preserved_change_source!==record.change_source||!profile.equip||
    !Array.isArray(profile.native)||!Array.isArray(profile.grants)||!Array.isArray(profile.implicits)||
    !/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(profile.primary_source))return null;
  const shavronneEquip101=(row.id==='unique:shavronne-s-satchel:regular'&&envelope.id===row.id&&
    [row,record,profile].every(x=>x.name==="Shavronne's Satchel"&&x.slot==='Belt'&&x.kind==='unique'&&x.variant==='regular')&&
    profile.base==='Fine Belt'&&profile.equip.level===62&&profile.primary_source==='https://vaal.tools/uniques/shavronne_s_satchel/'&&
    profile.secondary_source==='https://poe2db.tw/us/Shavronnes_Satchel'&&profile.belt_current?.source_equipped_display===62&&
    profile.belt_current?.independent_display===62&&profile.belt_current?.effective_mod_req===62&&profile.belt_current?.raw_base_drop_level===61&&
    Object.entries({"version":"1.0.1","unique_id":190,"base_id":2659,"metadata":"Metadata/Items/Belts/FourBelt11","current_variant":2,"named_level":62,"base_drop_level":61,"raw_named_req_level":0,"raw_base_req_level":0,"previous_reported_level":61,"vaal_source":"https://vaal.tools/uniques/shavronne_s_satchel/","vaal_page_sha256":"51fd49f8d1593327ec0ca769e0ab10406b67289610b0e72847668b08eb601ef6","db_source":"https://poe2db.tw/us/Shavronnes_Satchel","db_page_sha256":"cf8d29f49ec4562e3a74eae7c9b576829a4a399bfeba2920d6babd7dd3b9c72e","poe2k_source":"https://poe2k.com/db/uniques/shavronnes-satchel","poe2k_page_sha256":"c618b2ecec200027248536780982d3bf3834ec389b3d2f3e867e0489615e2f43"}).every(([key,value])=>profile.belt_current?.equip_101?.[key]===value));
  if(row.id==='unique:shavronne-s-satchel:regular'&&!shavronneEquip101)return null;
  const section=create('section');
  if(envelope.current_projected_tooltip)section.dataset.currentProjectedTooltip='1.0.0b';
  else section.dataset.currentWeaponTooltip='1.0.0b';
  const a=create('a','Vaal item data ↗');a.href=profile.primary_source;a.target='_blank';a.rel='noopener noreferrer';
  section.append(create('h4',profile.profile_kind&&profile.profile_kind!=='weapon'?'Current item stats':'Current weapon stats'),
    create('p','1.0.0b · '+profile.base+' · '));
  section.lastChild.append(a);
  if(profile.source_name&&profile.source_name!==profile.name)section.lastChild.append(' (listed as '+profile.source_name+')');
  if(row.id==='unique:mahuxotl-s-machination:regular'&&row.name==="Mahuxotl's Machination"&&row.slot==='Shield'&&
     envelope.id===row.id&&profile.base==='Omen Crest Shield'&&record.current_item_reference?.item_id===238&&
     profile.primary_source==='https://vaal.tools/uniques/mahuxotl_s_machination/'&&profile.native.includes('Everlasting Sacrifice')){
   const note=create('p','Everlasting Sacrifice: Reaching full Energy Shield sacrifices all of it for +5% to all maximum Resistances for 4 seconds. ');
   note.dataset.mahuxotlEverlastingSacrifice='';
   for(const [label,href] of [['Named mechanic ↗','https://vaal.tools/mechanics/everlasting_sacrifice/'],
    ['Second mechanic reference ↗','https://poe2db.tw/us/Everlasting_Sacrifice']]){
    const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
   }
   section.append(note);
  }
  const combatPayoff={
   'unique:edge-of-confluence:regular':['Edge of Confluence','Edge of Confluence','Two Hand Sword','Arced Blade','edge_of_confluence',
    'Gain Sand-Ingrained after inflicting a total of 50 Wind Blades','sand_ingrained','Sand-Ingrained',
    'Sand-Ingrained: If you’re not in Sand Stance, the next skill with an extra Sand Stance effect spends this to get that effect. It doesn’t switch your stance.'],
   'unique:greentusk:regular':['Greentusk','Greentusk','One Hand Sword','Sanctuary Sword','greentusk',
    'All Hits count as Consuming the Parried Debuff while in your Main Hand','parried','Parried',
    'Parried enemies take 50% more Attack Damage and can’t evade attacks. Greentusk’s listed conditions determine how each hand interacts with Parried.'],
   'unique:ancestral-commander:regular':['Ancestral Commander','Ancestral Arbalest','Crossbow','Piercing Crossbow','ancestral_arbalest',
    'Ancestral Bond','ancestral_bond','Ancestral_Bond',
    'Ancestral Bond doubles your Totem limit and removes the cost and Charge requirement for placing Totems. Each Totem starts at 75 Spirit reserved before reservation modifiers.'],
  }[row.id];
  if(combatPayoff&&envelope.id===row.id&&envelope.current_projected_tooltip===profile&&
     profile.preserved_change_source==='ggg-100-unique-name-only-'+row.id.split(':')[1]){
   const [name,sourceName,slot,base,slug,native,mechanic,db,copy]=combatPayoff;
   const itemProof=record.current_item_reference;
   if(row.name===name&&record.name===name&&profile.source_name===sourceName&&row.slot===slot&&record.slot===slot&&
      profile.base===base&&profile.primary_source==='https://vaal.tools/uniques/'+slug+'/'&&profile.native.includes(native)&&
      (slug!=='greentusk'||(itemProof?.item_id===466&&itemProof.skills.some(g=>g.slug==='parry_2'&&
        g.role==='conditional'&&g.skill_gem_id===1011&&g.note==='Only while dual wielding Swords.')))){
    const payoff=create('p',copy+' ');
    payoff.dataset.exactNamedWeaponPayoff=mechanic;
    for(const [label,href] of [['Exact mechanic ↗','https://vaal.tools/mechanics/'+mechanic+'/'],
     ['Second mechanic reference ↗','https://poe2db.tw/us/'+db]]){
     const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';payoff.append(link,' ');
    }
    section.append(payoff);
   }
  }
  const grantCopy={
   'unique:ako-s-answer:regular':["Ako's Answer",'Quarterstaff','Barrier Quarterstaff','ako_s_answer','tempest-bell',
    'Hits with this weapon don’t count toward breaking your Tempest Bell. The Bell is immune to elemental ailments, so its shockwave can’t gain the usual 30% of Physical Damage as extra damage of each matching ailment type.',
    'https://vaal.tools/skills/tempest_bell/','https://poe2db.tw/us/Tempest_Bell'],
   'unique:sculpted-suffering:regular':['Sculpted Suffering','Mace','Warpick','sculpted_suffering','shatter',
    'When you kill a fully Armour Broken enemy with a hit, it Shatters even if it wasn’t Frozen. That destroys the corpse, so corpse skills have nothing left to use.',
    'https://vaal.tools/mechanics/shatter/','https://poe2db.tw/us/Shatter'],
   'unique:siegebreaker:regular':['Siegebreaker','Belt','Ornate Belt','siegebreaker','bunkerbuster',
    'Bunkerbuster sends your nearest reviving minion to the targeted spot and clears Freeze and Pin from it. The minion is consumed in a Physical and Fire spell explosion when it arrives or after 4 seconds. Base cooldown: 4 seconds, with 3 uses.',
    'https://vaal.tools/skills/bunkerbuster/','https://poe2k.com/db/gems/skills/bunkerbuster'],
   'unique:sanguine-diviner:regular':['Sanguine Diviner','Wand','Bone Wand','sanguine_diviner','bone-blast',
    'Bone Blast comes from the Bone Wand base. After a 1-second ritual, it hits enemies still inside the 1 m base radius. The spell itself has a 40% chance to inflict Bleeding, separate from this wand’s modifier.',
    'https://vaal.tools/skills/bone_blast/','https://poe2db.tw/us/Bone_Blast'],
   'unique:font-of-power:regular':['Font of Power','Sceptre','Omen Sceptre','font_of_power','malice',
    'Malice comes from the Omen Sceptre base. While active, its aura repeatedly applies Critical Weakness to enemies in your Presence. This is separate from Font of Power’s Mana effect for party members.',
    'https://vaal.tools/skills/malice/','https://poe2db.tw/us/Malice'],
   'unique:solerai-s-radiance:regular':["Solerai's Radiance",'Belt','Plate Belt','solerai_s_radiance','blazing-glare',
    'When you’re hit, Blazing Glare triggers a Fire spell nova around you and Blinds enemies it hits. It has a 1-second base cooldown.',
    'https://vaal.tools/skills/blazing_glare/','https://poe2k.com/db/gems/skills/blazing-glare'],
   'unique:doomgate:regular':['Doomgate','Shield','Braced Tower Shield','doomgate','cull-on-block',
    'On Block, Doomgate can finish the attacker at these remaining Life thresholds or lower: Normal 35%, Magic 20%, Rare 10%, Unique 5%.',
    'https://vaal.tools/mechanics/culling_strike/','https://poe2db.tw/us/Culling_Strike'],
   'unique:earthbound:regular':['Earthbound','Staff','Voltaic Staff','earthbound','triggered-spark',
    'Its triggered Sparks last 2 seconds at base. Projectiles from the same release can hit an enemy at most once per second. That’s a limit on repeated hits, not a trigger cooldown.',
    'https://vaal.tools/skills/spark/','https://poe2db.tw/us/Spark'],
   'unique:the-wicked-quill:regular':['The Wicked Quill','Wand','Withered Wand','the_wicked_quill','withered-dot',
    'Each Withered stack makes the enemy take 5% increased damage over time, up to 10 stacks. It doesn’t increase hit damage, even if the hit deals Chaos damage.',
    'https://vaal.tools/mechanics/withered/','https://poe2db.tw/us/Withered'],
   'unique:nebuloch:regular':['Nebuloch','One-Hand Mace','Execratus Hammer','nebuloch','reckoning-splash',
    'Reckoning gives your Strikes Splash Damage with 20% more splash area per stack, up to 10 stacks. Using a Strike skill clears the stacks, even if it doesn’t hit.',
    'https://vaal.tools/mechanics/reckoning/','https://poe2db.tw/us/Reckoning'],
   'unique:the-empty-roar:regular':['The Empty Roar','Mace','Cultist Greathammer','the_empty_roar','strike-splash',
    'Strike Splash hits other enemies within 1.5 m at base of the enemy you struck. It doesn’t hit the original target twice or apply to every Empowered attack.',
    'https://vaal.tools/mechanics/splash_damage/','https://poe2db.tw/us/Splash_Damage'],
   'unique:svalinn:regular':['Svalinn','Shield','Crucible Tower Shield','svalinn','lucky-block',
    'Lucky Block rolls your chance twice and succeeds if either roll succeeds. That is one Block, not two chances to gain Cast on Block Energy.',
    'https://vaal.tools/mechanics/lucky/','https://poe2db.tw/us/Lucky'],
   'unique:nocturne:regular':['Nocturne','Shield','Wooden Buckler','nocturne','parried-duration',
    'Nocturne’s duration modifier takes Parried from 2 to 4 seconds before other modifiers. It switches the damage bonus from attacks to spells; it doesn’t grant both.',
    'https://vaal.tools/mechanics/parried/','https://poe2db.tw/us/Parried'],
   'unique:bijouborne:regular':['Bijouborne','Belt','Double Belt','bijouborne','cast-on-charm-use',
    'While Cast on Charm Use is active, using a Charm gives it 2 Energy per Charm charge spent. At full Energy, it triggers socketed spells.',
    'https://poe2k.com/db/gems/spirit/cast-on-charm-use','https://poe2db.tw/us/Cast_on_Charm_Use'],
   'unique:hiltless:regular':['Hiltless','Two Hand Sword','Arced Blade','hiltless','blood-loss-cap',
    'Blood Loss cannot exceed your currently missing Life. Healing lowers that ceiling, so you can’t bank Blood Loss at full Life.',
    'https://vaal.tools/mechanics/blood_loss/','https://poe2db.tw/us/Blood_Loss'],
   'unique:hoghunt:regular':['Hoghunt','Mace','Felled Greatclub','hoghunt','maim-on-crit',
    'Critical Hits Maim enemies. Maim slows their Movement Speed by 30%, reduces their Evasion Rating by 15%, and lasts 4 seconds by default.',
    'https://vaal.tools/mechanics/maim/','https://poe2db.tw/us/Maim'],
   'unique:midnight-braid:regular':['Midnight Braid','Belt','Linen Belt','midnight_braid','arcane-surge-flask',
    'Using a Mana Flask gives you Arcane Surge. By default, that means 15% increased Cast Speed and 20% more Mana Regeneration Rate for 8 seconds.',
    'https://vaal.tools/mechanics/arcane_surge/','https://poe2k.com/db/uniques/midnight-braid#:~:text=Arcane%20Surge%20grants'],
   'unique:the-gnashing-sash:regular':['The Gnashing Sash','Belt','Wide Belt','the_gnashing_sash','life-flask-overflow',
    'Life recovery from Flasks can take you up to 150% of your normal maximum Life. It doesn’t raise your maximum Life. The belt still drains 5% of your maximum Life every second, even when no flask is active.',
    'https://vaal.tools/mechanics/overflow/','https://poe2db.tw/us/Overflow'],
   'unique:wulfsbane:regular':['Wulfsbane','Shield','Painted Tower Shield','wulfsbane','intimidate-on-block',
    'When you Block, this shield Intimidates enemies for 8 seconds. While Intimidated, they take 10% increased damage and deal 10% reduced damage.',
    'https://vaal.tools/mechanics/intimidate/','https://poe2db.tw/us/Intimidate#line1877'],
   'unique:alkem-eira:regular':['Alkem Eira','Shield','Blazon Crest Shield','alkem_eira','recoup-blocked-as-mana',
    'Damage this shield prevents when you Block is recovered as Mana over 8 seconds at base, not instantly. Damage that gets through the Block does not count.',
    'https://vaal.tools/mechanics/recoup/','https://poe2db.tw/us/Recoup'],
   'unique:taryn-s-shiver:regular':["Taryn's Shiver",'Staff','Gelid Staff','taryn_s_shiver','freezing-shards',
    'Freezing Shards comes from the Gelid Staff base. It sweeps out five icy projectiles at base, and more than one can hit the same enemy. The spell has 100% more Freeze Buildup, separate from the staff’s 30% increased Freeze Buildup.',
    'https://vaal.tools/skills/freezing_shards/','https://poe2db.tw/us/Freezing_Shards'],
   'unique:sire-of-shards:regular':['Sire of Shards','Staff','Chiming Staff','sire_of_shards','sigil-of-power',
    'Sigil of Power comes from the Chiming Staff base. You and allies get more Spell Damage while standing inside. Spend 50% of your maximum Mana inside to add a stage, up to four, with at least one second between stages. Spending Life or other resources does not count.',
    'https://vaal.tools/skills/sigil_of_power/','https://poe2db.tw/us/Sigil_of_Power'],
   'unique:the-searing-touch:regular':['The Searing Touch','Staff','Pyrophyte Staff','the_searing_touch','solar-orb',
    'Solar Orb comes from the Pyrophyte Staff base. The Orb lasts 10 seconds and pulses every 1.4 seconds at base, Igniting enemies within 1 m. Flameblast can center on your Orb instead of you.',
    'https://vaal.tools/skills/solar_orb/','https://poe2db.tw/us/Solar_Orb'],
   'unique:belmund-s-bane:regular':["Belmund's Bane",'Dagger','Winged Dagger','belmund_s_bane','batwing-brume',
    'Batwing Brume cannot Impale, even though the dagger’s ordinary weapon hits Impale five times. The dash leaves a storm that lasts 12 seconds at base, hits every 0.33 seconds, and grants more Evasion to you and allies inside.',
    'https://vaal.tools/skills/batwing_brume/','https://poe2db.tw/us/Batwing_Brume'],
  }[row.id];
  if(grantCopy&&envelope.id===row.id){
   const [name,slot,base,slug,key,copy,primary,secondary]=grantCopy;
   const proof=record.current_item_reference;
   const inherited=(item,name,baseId,effect,gem)=>proof?.item_id===item&&proof?.base===base&&
    proof?.item_url===profile.primary_source&&proof.skills?.some(g=>g.name===name&&g.role==='base_skill'&&
     g.base_item_id===baseId&&g.granted_effect_id===effect&&g.skill_gem_id===gem)&&profile.grants.includes(name);
   const exactEffect=key==='triggered-spark'?(profile.grants.includes('Spark')&&profile.native.includes('Trigger Spark Skill on killing a Shocked Enemy')):
    key==='withered-dot'?profile.native.includes('Spells have a 25% chance to inflict Withered for 4 seconds on Hit'):
    key==='reckoning-splash'?profile.implicits.includes('Gain 1 Reckoning when Hit by an Enemy'):
    key==='strike-splash'?(profile.implicits.includes('Strikes deal Splash Damage')&&profile.native.includes('All Attacks count as Empowered Attacks')):
    key==='lucky-block'?(proof?.item_id===240&&profile.grants.includes('Cast on Block')&&
    profile.native.includes('Chance to Block Damage is Lucky')):
    key==='parried-duration'?(proof?.item_id===320&&profile.grants.includes('Parry')&&
     profile.native.includes('Parried enemies take more Spell Damage instead of more Attack Damage')&&
     profile.native.includes('100% increased Parried Debuff Duration')):
    key==='cast-on-charm-use'?(profile.grants.includes('Cast on Charm Use')&&profile.native.includes('+2 Charm Slots')&&
     envelope.current_accessory_base?.source===profile.primary_source):
    key==='blood-loss-cap'?(
    profile.native.includes('Physical damage taken this way causes Blood Loss')&&
    profile.native.includes('Attacks that consume Blood-Soaked deal 3 to 6 Added Physical Damage per 10 Blood Loss on you')):
    key==='maim-on-crit'?profile.native.includes('Maim on Critical Hit'):
    key==='arcane-surge-flask'?(profile.native.includes('Gain Arcane Surge when you use a Mana Flask')&&
     envelope.current_accessory_base?.source===profile.primary_source):
    key==='life-flask-overflow'?(profile.native.includes('Life Recovery from Flasks can Overflow Maximum Life')&&
     profile.native.includes('Lose 5% of maximum Life per second')&&envelope.current_accessory_base?.source===profile.primary_source):
    key==='intimidate-on-block'?(profile.grants.includes('Raise Shield')&&
    profile.native.includes('Intimidate Enemies on Block for 8 seconds')):
    key==='recoup-blocked-as-mana'?(profile.grants.includes('Raise Shield')&&
     profile.native.includes('Damage Blocked is Recouped as Mana')):
    key==='freezing-shards'?inherited(211,'Freezing Shards',4038,8914,426):
    key==='sigil-of-power'?inherited(326,'Sigil of Power',574,119,178):
    key==='solar-orb'?inherited(213,'Solar Orb',4025,8906,413):
    key==='batwing-brume'?(profile.unique_id===450&&profile.base_id===2143&&profile.grants.includes('Batwing Brume')&&
     profile.native.includes('Weapon Hits Impale five times')):
    key==='cull-on-block'?(proof?.item_id===121&&proof.base===base&&profile.native.includes('Enemies are Culled on Block')):
    key==='bone-blast'?inherited(207,'Bone Blast',4377,8994,506):
    key==='malice'?inherited(221,'Malice',4381,8999,510):
    key==='blazing-glare'?(profile.grants.includes('Blazing Glare')&&
     profile.native.includes('Targets Blinded by you cannot inflict Damaging Ailments')&&
     record.change_source==='ggg-100-unique-name-only-solerai-s-radiance'&&
     profile.secondary_source==='https://poe2db.tw/us/Solerais_Radiance'):
    key==='tempest-bell'?(profile.unique_id===512&&profile.base_id===2151&&
    profile.native.includes('Bells you create are Immune to Elemental Ailments')&&
    profile.native.includes('Hits with this weapon do not count towards the number of Hits Bells take to destroy')):
    key==='shatter'?(profile.native.includes('Fully Armour Broken enemies you kill with Hits Shatter')&&
     profile.native.includes('Breaks Armour equal to 40% of damage from Hits with this weapon')):
    profile.grants.includes('Bunkerbuster')&&profile.native.includes('-1.5 seconds to Minion Revival timer when you cast Bunkerbuster')&&
    envelope.current_accessory_base?.source===profile.primary_source;
   if(row.name===name&&record.name===name&&row.slot===slot&&record.slot===slot&&profile.base===base&&
      profile.primary_source==='https://vaal.tools/uniques/'+slug+'/'&&exactEffect){
    const text=create('p',copy+' ');text.dataset.namedItemGrantPayoff=key;
    for(const [label,href] of [['Exact skill or effect ↗',primary],['Second reference ↗',secondary]]){
     const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';text.append(link,' ');
    }
    section.append(text);
    if(key==='bunkerbuster'&&row.id==='unique:siegebreaker:regular'&&envelope.id===row.id&&
       profile===envelope.current_projected_tooltip&&profile.profile_kind==='accessory'&&
       profile.equip.level===50&&profile.grants.length===1&&profile.secondary_source==='https://poe2db.tw/us/Siegebreaker'){
     const note=create('p','1.0 item references report Level 12 Bunkerbuster. ');
     note.dataset.itemReportedGrantLevel='bunkerbuster';
     for(const [label,href] of [['PoE2DB item tooltip ↗','https://poe2db.tw/us/Ornate_Belt#:~:text=Siegebreaker%20Ornate%20Belt'],
       ['Mobalytics item tooltip ↗','https://mobalytics.gg/poe-2/database/belts/siegebreaker']]){
      const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
      if(note.children.length)note.append(' · ');
      note.append(link);
     }
     section.append(note);
     const range=envelope.current_siegebreaker_bunkerbuster_range;
     if(range?.build==='1.0.0c'&&range.unique_id===500&&range.base_id===2645&&range.skill==='Bunkerbuster'&&
        range.line_index===0&&range.min===1&&range.max===20&&range.source===profile.primary_source){
      const rank=create('p','Bunkerbuster: item data lists levels 1–20; the levels you can actually obtain are not confirmed.');
      rank.dataset.siegebreakerBunkerbusterRange='';section.append(rank);
     }
    }
   }
  }
  const geyser=envelope.current_keelhaul_geyser_range;
  if(row.id==='unique:keelhaul:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record,profile].every(x=>x.name==='Keelhaul'&&x.slot==='Belt'&&x.kind==='unique'&&x.variant==='regular')&&
     profile===envelope.current_projected_tooltip&&profile.base==='Linen Belt'&&profile.primary_source==='https://vaal.tools/uniques/keelhaul/'&&
     profile.grants.length===1&&profile.grants[0]==='Geyser'&&profile.native.includes('Trigger Geyser Skill when you use a Flask')&&
     geyser?.build==='1.0.0c'&&geyser.unique_id===182&&geyser.base_id===2641&&geyser.skill==='Geyser'&&geyser.min===1&&geyser.max===20&&geyser.source===profile.primary_source){
   const line=create('p','Geyser — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ');
   line.dataset.itemKeelhaulGeyserRange='';
   const ref=create('a','1.0.0c item data ↗');ref.href=geyser.source;ref.target='_blank';ref.rel='noopener noreferrer';
   line.append(ref);section.append(line);
  }
  // This restriction changes which skills the weapon can use, not how well it rolls.
  const redemptionRestriction=row.id==='unique:redemption:regular'&&envelope.id===row.id&&record.name===row.name&&record.slot===row.slot&&
   profile.unique_id===442&&profile.base==='Trarthan Cannon'&&profile.slot==='Crossbow'&&
   profile.primary_source==='https://vaal.tools/uniques/redemption/'&&
   profile.implicits.includes('Cannot load or fire Ammunition');
  if(redemptionRestriction)list(profile.implicits,'Implicits (built-in modifiers)','itemWeaponImplicit');
  if(envelope.id===row.id&&row.id==='unique:voltaxic-rift:regular'&&row.name==='Voltaxic Rift'&&
     record.name===row.name&&record.slot==='Bow'&&row.slot===record.slot&&profile===envelope.current_weapon_tooltip&&
     profile.unique_id===345&&profile.base_id===3664&&profile.base==='Fanatic Bow'&&profile.implicits.length===0&&
     profile.primary_source==='https://vaal.tools/uniques/voltaxic_rift/'&&
     profile.native.includes('100% of Lightning Damage Converted to Chaos Damage')){
   const note=create('p','Fanatic Bow built-in: Adds 28–64 Chaos Damage. This is separate from the Lightning Damage the bow converts to Chaos. ');
   note.dataset.voltaxicBaseImplicit='1.0.0c';
   for(const [caption,href] of [['1.0.0c named tooltip ↗',profile.primary_source],['Fanatic Bow base data ↗','https://vaal.tools/items/bow_fanatic_bow/']]){
    const link=create('a',caption);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    if(note.children.length)note.append(' · ');
    note.append(link);
   }
   section.append(note);
  }
  const charm=profile.charm_use;
  if(profile.profile_kind==='charm'&&row.slot==='Charm'&&charm&&
     (charm.capacity===40||row.id==='unique:rite-of-passage:regular'&&charm.capacity===80||
      row.id==='unique:ngamahu-s-chosen:regular'&&Array.isArray(charm.capacity)&&charm.base_capacity===40)&&
     envelope.current_accessory_base?.base===profile.base&&profile.implicits.length===1&&
     /^https:\/\/mobalytics\.gg\/poe-2\/database\/flasks\/[a-z0-9-]+$/.test(charm.source||'')&&
     charm.base_source==='https://poe2db.tw/us/'+profile.base.replaceAll(' ','_')){
   const usage=create('dl');
   usage.dataset.namedCharmUse='';
   const range=value=>Array.isArray(value)?value.join('–'):String(value);
   const adjustedCapacity=Number.isInteger(charm.base_capacity);
   const facts=[['Trigger',charm.trigger],['Charm effect duration',range(charm.seconds)+(charm.seconds===1?' second':' seconds')],
     [adjustedCapacity?'Charges after this Charm’s own modifier':'Charges per use',
       range(charm.cost)+' of '+range(charm.capacity)+(adjustedCapacity?' before other charge modifiers':'')],
     ['Built-in effect while active',profile.implicits[0]]];
   if(adjustedCapacity)facts.push(['Unmodified charge capacity',String(charm.base_capacity)]);
   if(Number.isInteger(charm.base_seconds))facts.push(['Unmodified Charm duration',charm.base_seconds+' seconds']);
   if(Number.isInteger(charm.base_cost))facts.push(['Unmodified charges per use',charm.base_cost+' of '+charm.capacity]);
   for(const [label,value] of facts)usage.append(create('dt',label),create('dd',value));
   const baseLink=create('a','Normal base source ↗'), second=create('a','Second named item source ↗');
   baseLink.href=charm.base_source;second.href=charm.source;
   for(const link of [baseLink,second]){link.target='_blank';link.rel='noopener noreferrer';}
   const equipHold=create('p','Tooltips show level '+charm.displayed_level+', also the base item’s drop level. The level needed to equip this Charm is unconfirmed.');
   equipHold.dataset.namedCharmEquipHold='';
   const refs=create('p');refs.append(baseLink,' · ',second);
   if(/^https:\/\/poe2k\.com\/db\/uniques\/[a-z0-9-]+$/.test(charm.adjusted_source||'')){
    const adjusted=create('a','Adjusted item tooltip ↗');
    adjusted.href=charm.adjusted_source;adjusted.target='_blank';adjusted.rel='noopener noreferrer';
    refs.append(' · ',adjusted);
   }
   section.dataset.currentNamedCharmProfile='';
   section.append(create('h5','Normal Charm use'),usage,refs,equipHold);
   if(row.id==='unique:the-black-cat:regular'&&envelope.id===row.id&&!row.historical_identity&&
      [row,record,profile].every(x=>x.name==='The Black Cat'&&x.slot==='Charm'&&x.kind==='unique'&&x.variant==='regular')&&
      profile.base==='Grounding Charm'&&profile.primary_source==='https://vaal.tools/uniques/the_black_cat/'&&
      profile.native.includes('Lightning Damage of Enemies Hitting you is Unlucky during effect')&&
      charm.trigger==='Used when you become Shocked'){
    const note=create('p','While the charm is active, enemy Lightning Damage on hits against you rolls twice and uses the lower result. ');
    note.dataset.blackCatUnlucky='';
    const link=create('a','Unlucky definition ↗');link.href='https://poe2db.tw/us/Unlucky';link.target='_blank';link.rel='noopener noreferrer';
    note.append(link);section.append(note);
   }
   if(row.id==='unique:sanguis-heroum:regular'&&envelope.id===row.id&&row.name==='Sanguis Heroum'&&
      record.name===row.name&&record.slot===row.slot&&row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&
      profile.build==='1.0.0b'&&profile.base==='Staunching Charm'&&profile.primary_source==='https://vaal.tools/uniques/sanguis_heroum/'&&
      profile.secondary_source==='https://poe2db.tw/us/Sanguis_Heroum'&&profile.native.includes('Creates Consecrated Ground for 4 seconds on use')&&
      charm.trigger==='Used when you start Bleeding'){
    const effect=create('p','You and allies standing on the Consecrated Ground regenerate 5% of your own maximum Life per second and have 50% reduced effect of Curses. ');
    effect.dataset.sanguisGroundPayoff='';
    const link=create('a','Consecrated Ground source ↗');
    link.href='https://vaal.tools/mechanics/consecrated_ground/';link.target='_blank';link.rel='noopener noreferrer';
    effect.append(link);section.append(effect);
    const radius=envelope.current_sanguis_ground_radius;
    if(charm.seconds===3&&envelope.current_projected_tooltip===profile&&radius?.build==='1.0.0c'&&radius.unique_id===355&&
       radius.base_id===2680&&radius.effect==='Consecrated Ground'&&radius.radius_m===1.4&&radius.source===profile.primary_source){
     const line=create('p','The Consecrated Ground has a 1.4 m radius (1.0.0c item data, linked above).');
     line.dataset.sanguisGroundRadius='';
     // The current radius uses the same named Vaal URL as the profile header.
     // Keep one source link, but retain the radius’s distinct version label.
     section.append(line);
    }
   }
   if(row.id==='unique:rite-of-passage:regular'&&charm.variants?.length===9&&
      charm.variant_source==='https://poe2k.com/db/uniques/rite-of-passage'){
    const copies=create('p','Named Spirit variants (one per copy): '+charm.variants.slice(0,-1).join(', ')+', and '+charm.variants.at(-1)+'. ');
    copies.dataset.namedCharmCopies='';
    const branch=create('a','Named variant source ↗');branch.href=charm.variant_source;branch.target='_blank';branch.rel='noopener noreferrer';
    copies.append(branch);section.append(copies);
    const spirits={
     Owl:'25% increased Energy Shield Recharge Rate, 30% increased Damage, and 20% of Damage as extra Cold. A summoned Owl creates a cold tornado.',
     Serpent:'20% of Damage as extra Chaos, 50% increased Poison Magnitude, and 30% increased Damage. Summoned snakes hit with poisoning Chaos damage.',
     Primate:'30% increased Minion Damage, +23% Chaos Resistance, and +3% maximum Chaos Resistance. Summons spiritual primates.',
     Bear:'30% increased Life Regeneration Rate, 60% increased Stun Threshold, 60% increased Stun Buildup, and 8% reduced damage taken. A summoned Bear slams with extra Stun damage.',
     Boar:'20% of Damage as extra Physical, 50% increased Bleeding Magnitude, and 8% reduced damage taken. Summoned boars explode for Physical damage and aggravate Bleeding.',
     Ox:'Debuffs slow you 50% less potently, 60% increased Elemental Ailment Threshold, 60% increased Armour, and 8% reduced damage taken. Summoned oxen trample enemies.',
     Wolf:'10% increased Skill Speed and 5% increased Movement Speed. Hits Break Armour equal to 10% of hit damage dealt. A summoned Wolf dashes and Maims.',
     Stag:'+3% to all maximum Elemental Resistances, 10% increased Skill Speed, 5% increased Movement Speed, and 20% of Damage as extra Lightning. A summoned Stag calls down lightning bolts.',
     Cat:'60% increased Evasion Rating, 30% increased Critical Hit Chance, 10% increased Skill Speed, and 5% increased Movement Speed. Summons a flurry of cats.',
    };
    if(new Set(charm.variants).size===9&&charm.variants.every(spirit=>Object.hasOwn(spirits,spirit))){
     const view=create('details');view.dataset.riteSpiritPayoffs='';
     const effects=create('dl');for(const spirit of charm.variants)effects.append(create('dt',spirit),create('dd',spirits[spirit]));
     const refs=create('p'),official=create('a','GGG 1.0 Spirit changes ↗'),named=create('a','Named item glossary ↗');
     official.href='https://pathofexile2.com/community/post/683#:~:text=The%20Spirit%20buffs%20granted%20by%20Rite';
     named.href=charm.variant_source;
     for(const a of [official,named]){a.target='_blank';a.rel='noopener noreferrer';}
     refs.append(official,' · ',named);
     view.append(create('summary','What each Spirit does'),create('p','These effects apply to you during your copy’s named possession. They are separate from the Charm’s short item rarity bonus.'),effects,refs);
     if(envelope.id===row.id&&[row,record,profile].every(x=>x.name==='Rite of Passage'&&x.slot==='Charm'&&
        x.kind==='unique'&&x.variant==='regular')&&!row.historical_identity&&profile===envelope.current_projected_tooltip&&
        profile.base==='Golden Charm'&&profile.primary_source==='https://vaal.tools/uniques/rite_of_passage/'&&
        charm.seconds===1&&charm.capacity===80&&charm.cost===80&&
        profile.native.length===1&&profile.native[0]==='Grants Spirit possession for 10–20 seconds on use; which Spirit you get depends on the copy.'){
      const note=create('p','You can only be possessed by one Spirit at a time. ');
      note.dataset.riteOneSpirit='';
      const link=create('a','Possessed definition ↗');link.href='https://vaal.tools/mechanics/possessed_2/';
      link.target='_blank';link.rel='noopener noreferrer';note.append(link);
      view.insertBefore(note,effects);
     }
     section.append(view);
    }
   }
  }
  const belt=profile.belt_current;
  if(profile.profile_kind==='belt'&&row.slot==='Belt'&&envelope.id===row.id&&
     envelope.current_accessory_base?.base===profile.base&&profile.implicits[0]==='Has 1–2 Charm Slots'&&
     /^https:\/\/poe2k\.com\/db\/uniques\/[a-z0-9-]+$/.test(belt?.secondary_named_source||'')&&
     belt.ordinary_base_source==='https://poe2db.tw/us/'+profile.base.replaceAll(' ','_')&&
     belt.equip_source.startsWith(profile.secondary_source+'#:~:text=')){
   section.dataset.currentNamedBeltProfile='';
   const refs=create('p');
   const add=(label,href)=>{const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   refs.append(add('Second named stats source ↗',belt.secondary_named_source),' · ',
     add('Normal base reference ↗',belt.ordinary_base_source),' · ',
     add(profile.equip.level?'Equip requirement source ↗':'Effective modifier level source ↗',belt.equip_source));
   section.append(refs);
   if(shavronneEquip101){
    const note=create('p','1.0.1 named tooltips confirm Level 62 to equip; the ordinary Fine Belt drops at level 61.');
    note.dataset.shavronneEquip101='';section.append(note);
   }
  }
  const regularShieldLevelOne={
   'unique:dionadair:regular':['Dionadair','Splintered Tower Shield',119,'dionadair','dionadair'],
   'unique:arvil-s-wheel:regular':["Arvil's Wheel",'Hardwood Targe',125,'arvil_s_wheel','arvils-wheel'],
   'unique:alkem-eira:regular':['Alkem Eira','Blazon Crest Shield',128,'alkem_eira','alkem-eira'],
   'unique:dunkelhalt:regular':['Dunkelhalt','Leather Buckler',319,'dunkelhalt','dunkelhalt']
  };
  const startShield=Object.hasOwn(regularShieldLevelOne,row.id)&&regularShieldLevelOne[row.id];
  const [startName,startBase,startId,startVaal,startMoba]=startShield||[];
  const equipRef=record.current_item_reference;
  const shieldDisplayOnly=startShield&&envelope.id===row.id&&row.slot==='Shield'&&
   row.name===startName&&record.name===startName&&equipRef?.item_id===startId&&equipRef.vaal_name===startName&&
   profile.base===startBase&&equipRef.base===startBase&&equipRef.item_url===profile.primary_source&&
   profile.primary_source==='https://vaal.tools/uniques/'+startVaal+'/'&&profile.equip.level===1&&
   ['strength','dexterity','intelligence'].every(key=>profile.equip[key]===0);
  const quillDisplayOnly=row.id==='unique:the-wicked-quill:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='The Wicked Quill'&&x.slot==='Wand'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Withered Wand'&&profile.primary_source==='https://vaal.tools/uniques/the_wicked_quill/'&&
   profile.equip.level===1&&profile.grants.includes('Chaos Bolt')&&
   ['strength','dexterity','intelligence'].every(key=>profile.equip[key]===0);
  const thornDisplayOnly=row.id==='unique:the-blood-thorn:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='The Blood Thorn'&&x.slot==='Warstaff'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Wrapped Quarterstaff'&&profile.primary_source==='https://vaal.tools/uniques/the_blood_thorn/'&&
   profile.equip.level===1&&profile.native.includes('Inflicts Bleeding on Hit')&&
   ['strength','dexterity','intelligence'].every(key=>profile.equip[key]===0);
  const splinterDisplayOnly=row.id==='unique:the-splinter-of-lorrata:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='The Splinter of Lorrata'&&x.slot==='Spear'&&x.kind==='unique'&&x.variant==='regular')&&
   record.change_source==='ggg-100-unique-the-splinter-of-lorrata'&&profile.base==='Hardwood Spear'&&
   profile.primary_source==='https://vaal.tools/uniques/splinter_of_lorrata/'&&profile.grants.includes('Spear Throw')&&
   profile.equip.level===1&&['strength','dexterity','intelligence'].every(key=>profile.equip[key]===0);
  const pillarDisplayOnly=row.id==='unique:pillar-of-the-caged-god:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Pillar of the Caged God'&&x.slot==='Warstaff'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.unique_id===203&&profile.base_id===2145&&profile.base==='Long Quarterstaff'&&
   profile.primary_source==='https://vaal.tools/uniques/pillar_of_the_caged_god/'&&profile.equip.level===4&&profile.equip.dexterity===9;
  const hoghuntLevelHold=row.id==='unique:hoghunt:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Hoghunt'&&x.slot==='Mace'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Felled Greatclub'&&profile.primary_source==='https://vaal.tools/uniques/hoghunt/'&&
   profile.native.includes('Maim on Critical Hit')&&profile.equip.level===1&&
   ['strength','dexterity','intelligence'].every(key=>profile.equip[key]===0);
  const marohiLevelHold=row.id==='unique:marohi-erqi:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Marohi Erqi'&&x.slot==='Two Hand Mace'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Totemic Greatclub'&&profile.primary_source==='https://vaal.tools/uniques/marohi_erqi/'&&
   profile.native.includes('+150 Strength Requirement')&&profile.equip.level===60&&profile.equip.strength===239;
  const serleNamedDisplay=row.id==='unique:serle-s-grit:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==="Serle's Grit"&&x.slot==='Mace'&&x.kind==='unique'&&x.variant==='regular')&&
   record.current_item_reference?.item_id===433&&profile.base==='Kalguuran Forgehammer'&&
   profile.primary_source==='https://vaal.tools/uniques/serle_s_grit/'&&profile.implicits.includes('Has 3 Sockets')&&
   profile.equip.level===47&&profile.equip.strength===0;
  const sevenLeagueLevelHold=row.id==='unique:seven-league-step:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Seven-League Step'&&x.slot==='Boots'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Featherweight Boots'&&profile.primary_source==='https://vaal.tools/uniques/seven_league_step/'&&
   profile.native.includes('40% increased Movement Speed')&&profile.equip.level===1;
  const deathsHandLevelHold=row.id==='unique:death-s-hand:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==="Death's Hand"&&x.slot==='Sceptre'&&x.kind==='unique'&&x.variant==='regular')&&
   record.current_item_reference?.item_id===483&&record.current_item_reference.base==='Clasped Sceptre'&&profile.base==='Clasped Sceptre'&&
   profile.primary_source==='https://vaal.tools/uniques/death_s_hand/'&&profile.grants.includes('Heart of Ice')&&
   profile.equip.level===36&&profile.equip.intelligence===65;
  const mistWhisperLevelHold=row.id==='unique:mist-whisper:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Mist Whisper'&&x.slot==='Crossbow'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.unique_id===218&&profile.base_id===2229&&profile.primary_source==='https://vaal.tools/uniques/mist_whisper/'&&
   profile.equip.level===1&&['strength','dexterity','intelligence'].every(key=>!profile.equip[key]);
  const starterDisplay={
   'unique:winter-s-bite:regular':["Winter's Bite",'Dagger','Glass Shank','winter_s_bite',1,2121,'Opening Blows freeze targets'],
   'unique:dusk-vigil:regular':['Dusk Vigil','Staff','Ashen Staff','dusk_vigil',1,null,'Trigger Ember Fusillade Skill on casting a Spell'],
   'unique:earthbound:regular':['Earthbound','Staff','Voltaic Staff','earthbound',2,2199,'Trigger Spark Skill on killing a Shocked Enemy']
  }[row.id];
  const starterLevelHold=starterDisplay&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name===starterDisplay[0]&&x.slot===starterDisplay[1]&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base===starterDisplay[2]&&profile.primary_source==='https://vaal.tools/uniques/'+starterDisplay[3]+'/'&&
   profile.equip.level===starterDisplay[4]&&profile.native.includes(starterDisplay[6])&&
   ['strength','dexterity','intelligence'].every(key=>!profile.equip[key]);
  const starterSword={
   'unique:blue-tongue:regular':['Blue Tongue',465,'bluetongue'],
   'unique:redbeak:regular':['Redbeak',464,'redbeak']
  }[row.id];
  const starterSwordLevelHold=starterSword&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name===starterSword[0]&&x.slot==='One Hand Sword'&&x.kind==='unique'&&x.variant==='regular')&&
   record.current_item_reference?.item_id===starterSword[1]&&record.current_item_reference.base==='Shortsword'&&
   profile.primary_source==='https://vaal.tools/uniques/'+starterSword[2]+'/'&&profile.base==='Shortsword'&&profile.equip.level===1&&
   profile.conditional_grants?.includes('Parry (while dual wielding Swords)')&&['strength','dexterity','intelligence'].every(key=>!profile.equip[key]);
  const amorDisplayOnly=row.id==='unique:amor-mandragora:regular'&&envelope.id===row.id&&
   [row,record].every(x=>x.name==='Amor Mandragora'&&x.slot==='Talisman'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Changeling Talisman'&&profile.primary_source==='https://vaal.tools/uniques/amor_mandragora/'&&
   profile.equip.level===1&&['strength','dexterity','intelligence'].every(key=>profile.equip[key]===0)&&
   profile.native.includes('Gain 1 Druidic Prowess for every 20 total Rage spent');
  const requirements=create('dl');requirements.dataset.itemWeaponEquip='';
  for(const [key,label] of Object.entries({level:'Required level',strength:'Strength required',dexterity:'Dexterity required',intelligence:'Intelligence required'})){
   const n=profile.equip[key];
   if(Number.isInteger(n)&&n>0&&!(key==='level'&&(shieldDisplayOnly||quillDisplayOnly||thornDisplayOnly||splinterDisplayOnly||pillarDisplayOnly||hoghuntLevelHold||marohiLevelHold||serleNamedDisplay||sevenLeagueLevelHold||deathsHandLevelHold||mistWhisperLevelHold||starterLevelHold||starterSwordLevelHold||amorDisplayOnly)))requirements.append(create('dt',label),create('dd',String(n)));
  }
  if(requirements.children.length)section.append(create('h5','Equip requirements'),requirements);
  const namedEquipOverride=Object.hasOwn({
   'unique:sacred-flame:regular':true,'unique:the-burden-of-shadows:regular':true
  },row.id)&&envelope.id===row.id&&record.name===row.name&&record.slot===row.slot&&(
   row.id==='unique:sacred-flame:regular'&&row.name==='Sacred Flame'&&row.slot==='Sceptre'&&
    profile.unique_id===229&&profile.base_id===2247&&profile.base==='Shrine Sceptre'&&
    profile.primary_source==='https://vaal.tools/uniques/sacred_flame/'&&profile.equip.level===55
   ? [26,'GGG 0.5.4 equip requirement ↗','https://www.pathofexile.com/forum/view-thread/3975218#:~:text=The%20Sacred%20Flame%20Unique%20Sceptre%20now%20has%20a%20level%20requirement%20of%2055']
   : row.id==='unique:the-burden-of-shadows:regular'&&row.name==='The Burden of Shadows'&&row.slot==='Staff'&&
    profile.base==='Chiming Staff'&&profile.primary_source==='https://vaal.tools/uniques/the_burden_of_shadows/'&&profile.equip.level===56
   ? [25,'Path of Building named requirement ↗','https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/bad4982d1ea62cfdaab8c7ddc50628cd16ce2f81/src/Data/Uniques/staff.lua#L18-L25']
   : null);
  if(namedEquipOverride){
   const [baseLevel,label,href]=namedEquipOverride;
   const note=create('p','The level '+profile.equip.level+' requirement is for this Unique, not the level '+baseLevel+' '+profile.base+' base. ');
   note.dataset.itemNamedEquipOverride='';
   const source=create('a',label);source.href=href;source.target='_blank';source.rel='noopener noreferrer';
   note.append(source);section.append(note);
  }
  if(shieldDisplayOnly){
   const shown=create('p','Displayed equip level: 1 · ');shown.dataset.itemRegularShieldLevelDisplay='';
   for(const [label,href] of [['Vaal tooltip ↗',profile.primary_source],
     ['Mobalytics ↗','https://mobalytics.gg/poe-2/database/armours/'+startMoba]]){
    const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';
    if(shown.lastChild?.nodeType===Node.ELEMENT_NODE)shown.append(' · ');
    shown.append(a);
   }
   shown.append('. Both raw 1.0.0b records leave the equip level unset; 1 is also the ordinary base’s drop level.');
   section.append(shown);
  }
  if(amorDisplayOnly){
   // Named Unique #394 and regular Changeling Talisman #2280 both record req_level 0.
   const note=create('p','The tooltip shows level 1, which is also the base’s drop level. Equip level isn’t independently verified. ');
   note.dataset.amorEquipHold='';
   for(const [title,url] of [['Vaal item and raw base data ↗',profile.primary_source+'#:~:text=Raw%20Data%20from%20Game%20Files'],
    ['Mobalytics tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/amor-mandragora']]){
    const link=create('a',title);link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
   }
   section.append(note);
  }
  if(quillDisplayOnly||thornDisplayOnly||splinterDisplayOnly){
   const note=create('p','The tooltip displays level 1, which is also the base’s drop level. The raw 1.0 item and base records don’t verify an equip level. ');
   if(quillDisplayOnly)note.dataset.quillEquipHold='';
   else if(thornDisplayOnly)note.dataset.bloodThornEquipHold='';
   else note.dataset.splinterEquipHold='';
   const baseLink=quillDisplayOnly?['Withered Wand data ↗','https://vaal.tools/items/wand_withered_wand/']:
    thornDisplayOnly?['Wrapped Quarterstaff data ↗','https://vaal.tools/items/warstaff_wrapped_quarterstaff/']:
    ['Hardwood Spear data ↗','https://vaal.tools/items/spear_hardwood_spear/'];
   for(const [title,url] of [['Named item ↗',profile.primary_source],baseLink]){
    const link=create('a',title);link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
   }
   section.append(note);
  }
  if(pillarDisplayOnly){
   const note=create('p','Equip level unverified. One named tooltip shows level 4, which is also the base’s drop level; the other lists only 9 Dexterity. ');
   note.dataset.pillarEquipHold='';
   for(const [title,url] of [['Named tooltip with level ↗','https://mobalytics.gg/poe-2/database/weapons/pillar-of-the-caged-god'],['Named tooltip without level ↗',profile.primary_source]]){
    const link=create('a',title);link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
   }
   section.append(note);
  }
  if(hoghuntLevelHold||marohiLevelHold){
   const note=create('p',hoghuntLevelHold?
    'Equip level unverified. The named tooltips show level 1, also the base’s drop level. ':
    'Equip level unverified. Vaal lists level 60. Mobalytics lists level 50, also the base’s drop level. Vaal’s 239 Strength includes the item’s +150 requirement. ');
   note.dataset[hoghuntLevelHold?'hoghuntEquipHold':'marohiEquipHold']='';
   for(const [label,href] of [['Vaal named data ↗',profile.primary_source],
    ['Mobalytics named tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/'+(hoghuntLevelHold?'hoghunt':'marohi-erqi')]]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    note.append(link,' ');
   }
   section.append(note);
  }
  if(serleNamedDisplay){
   const note=create('p','Two named sources show 100 Strength. They display level 47, but the equip level is unverified. ');
   note.dataset.serleEquipDisplay='';
   for(const [label,href] of [['Vaal named data ↗',profile.primary_source],
    ['PoECaddy named listing ↗','https://poecaddy.com/economy/conquerors-of-wraeclast/unique-weapons/serles-grit']]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    note.append(link,' ');
   }
   section.append(note);
  }
  if(sevenLeagueLevelHold){
   const note=create('p','Equip level unverified. In the 1.0 item data, level 1 is the base’s drop level. ');
   note.dataset.armourEquipLevelHold='';
   const source=create('a','Exact item and base data ↗');source.href=profile.primary_source+'#:~:text=2499';
   source.target='_blank';source.rel='noopener noreferrer';note.append(source);section.append(note);
  }
  if(deathsHandLevelHold||mistWhisperLevelHold){
   const level=deathsHandLevelHold?36:1;
   const note=create('p','Equip level unverified. The named tooltip displays level '+level+', also the base’s drop level. ');
   note.dataset[deathsHandLevelHold?'deathsHandEquipHold':'mistWhisperEquipHold']='';
   const source=create('a','Exact item and base data ↗');source.href=profile.primary_source+'#:~:text='+(deathsHandLevelHold?'2251':'2229');
   source.target='_blank';source.rel='noopener noreferrer';note.append(source);section.append(note);
  }
  if(starterLevelHold){
   const note=create('p','Equip level unverified. Level '+starterDisplay[4]+' is the base’s drop level. ');
   note.dataset.starterWeaponLevelHold='';
   const link=create('a','Exact item and base data ↗');
   link.href=profile.primary_source+(starterDisplay[5]?'#:~:text='+starterDisplay[5]:'');
   link.target='_blank';link.rel='noopener noreferrer';note.append(link);section.append(note);
  }
  if(starterSwordLevelHold){
   const note=create('p','Equip level unverified. Level 1 is the Shortsword’s base drop level. ');
   note.dataset.starterSwordLevelHold='';
   const source=create('a','Exact item and base data ↗');source.href=profile.primary_source+'#:~:text=1967';
   source.target='_blank';source.rel='noopener noreferrer';note.append(source);section.append(note);
  }
  const riptideRef=record.current_item_reference;
  if(envelope.id==='unique:riptide:regular'&&row.id===envelope.id&&row.name==='Riptide'&&row.slot==='Spear'&&
     riptideRef?.item_id===484&&riptideRef.vaal_name===row.name&&riptideRef.base==='Seaglass Spear'&&
     riptideRef.item_url===profile.primary_source&&profile.primary_source==='https://vaal.tools/uniques/riptide/'&&
     profile.secondary_source==='https://poe2db.tw/us/Riptide'&&profile.base===riptideRef.base&&
     profile.equip.level===null&&profile.equip.strength===29&&profile.equip.dexterity===71&&profile.equip.intelligence===50){
   const help=create('p','Equip level is not verified. ');
   help.dataset.itemRiptideEquipLevelHold='';
   const ref=(label,href)=>{
    const a=create('a',label+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
   };
   help.append('Level 51: ',ref('Vaal tooltip',profile.primary_source),' and ',
    ref('Mobalytics','https://mobalytics.gg/poe-2/database/weapons/riptide'),
    '. Level 65: ',ref('PoE2DB',profile.secondary_source),
    '. In the raw 1.0.0b data, 51 is the base drop level; neither the base nor the Unique sets an equip level there.');
   section.append(help);
  }
  const keys={
   attackRate:['Attacks per second',''],critical:['Critical Hit Chance','%'],physical:['Physical Damage',''],
   physicalBeforeConversion:['Physical Damage before conversion',''],rangeMeters:['Weapon range',' m'],
   spirit:['Spirit',''],reloadSeconds:['Reload time',' seconds'],armour:['Armour',''],
   block:['Block Chance','%'],energyShield:['Energy Shield',''],evasion:['Evasion Rating',''],movementPercent:['Movement speed modifier','%'],
   fire:['Added Fire Damage',''],cold:['Added Cold Damage','']
  };
  function table(rows,title,role){
   if(!rows||!Object.keys(rows).length)return;
   const values=create('dl');values.dataset[role]='';
   const fmt=x=>Array.isArray(x)?x.map(fmt).join(x.some(Array.isArray)?' to ':'–'):String(x);
   for(const [key,value] of Object.entries(rows)){
    if(!Object.hasOwn(keys,key))continue;
    const [label,unit]=keys[key]; values.append(create('dt',label),create('dd',fmt(value)+unit));
   }
   if(values.childNodes.length)section.append(create('h5',title),values);
  }
  table(profile.base_before_modifiers,'Base stats before item modifiers','itemWeaponBase');
  table(profile.effective_current,'Additional current tooltip values','itemWeaponObserved');
  const observedDefence={
   'unique:nightfall:regular':['Nightfall','Shield','Glacial Fortress Tower Shield','nightfall','Nightfall',419,
    'armour',223,'Armour','(350–450)% increased Armour','1204–1472','1204–1471'],
   'unique:svalinn:regular':['Svalinn','Shield','Crucible Tower Shield','svalinn','Svalinn',240,
    'armour',145,'Armour','(200–300)% increased Armour','522–696'],
   'unique:rathpith-globe:regular':['Rathpith Globe','Focus','Sacred Focus','rathpith_globe','Rathpith_Globe',null,
    'energyShield',81,'Energy Shield','(60–100)% increased Energy Shield','156–194']
  };
  if(Object.hasOwn(observedDefence,row.id)){
   const [name,slot,base,vaal,db,itemId,defence,baseValue,label,mod,shown,second]=observedDefence[row.id];
   const itemRef=record.current_item_reference;
   if(envelope.id===row.id&&row.name===name&&record.name===name&&row.slot===slot&&record.slot===slot&&
      profile.base===base&&profile.primary_source==='https://vaal.tools/uniques/'+vaal+'/'&&
      profile.base_before_modifiers?.[defence]===baseValue&&profile.native.includes(mod)&&
      (itemId==null||itemRef?.item_id===itemId&&itemRef.vaal_name===name&&itemRef.base===base&&itemRef.item_url===profile.primary_source)){
    const proof=create('p',label+' at 20% quality: ');proof.dataset.itemNamedQualityDefence=defence;
    const link=(title,href)=>{
     const a=create('a',title+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
    };
    proof.append(shown+' shown by Vaal.');
    if(second)proof.append(' ',second+' shown by ',link('PoE2DB tooltip','https://poe2db.tw/us/'+db),'.');
    else if(!profile.secondary_source)proof.append(' ',link('PoE2DB item modifier','https://poe2db.tw/us/'+db));
    section.append(proof);
   }
  }
  function list(lines,title,role){
   if(!lines.length)return;
   const ul=create('ul');ul.dataset[role]='';
   for(const line of lines)ul.append(create('li',line));
   section.append(create('h5',title),ul);
  }
  const greentuskDuration='Parried lasts for an additional +(1–2) seconds';
  const heldGreentuskDuration=row.id==='unique:greentusk:regular'&&envelope.id===row.id&&row.name==='Greentusk'&&
   row.slot==='One Hand Sword'&&profile.base==='Sanctuary Sword'&&record.current_item_reference?.item_id===466&&
   profile.primary_source==='https://vaal.tools/uniques/greentusk/'&&profile.secondary_source==='https://poe2db.tw/us/Greentusk'&&
   profile.implicits.filter(line=>line===greentuskDuration).length===1;
  if(!redemptionRestriction&&!section.hasAttribute('data-current-named-charm-profile'))
   list(heldGreentuskDuration?profile.implicits.filter(line=>line!==greentuskDuration):profile.implicits,
    'Implicits (built-in modifiers)','itemWeaponImplicit');
  if(heldGreentuskDuration){
   const detail=create('details'),note=create('p','The Vaal tooltip shows +1–2 seconds. Its raw Sanctuary Sword modifier and PoE2DB’s exact Greentusk record show +1 second. The extra duration isn’t settled. ');
   detail.dataset.greentuskParriedDurationHeld='';
   for(const [label,href] of [['Vaal item and raw data ↗',profile.primary_source],['PoE2DB Greentusk ↗',profile.secondary_source]]){
    const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
   }
   detail.append(create('summary','Parried duration sources'),note);section.append(detail);
  }
  const moon=exactMoonGrants(envelope,row);
  if(moon){
   const base=create('p');base.dataset.itemWeaponBaseSkill='';
   const source=create('a','Vaal base skill ↗');source.href=moon.base_source;source.target='_blank';source.rel='noopener noreferrer';
   base.append('Built-in base skill: '+moon.inherited+' · ',source);
   section.append(base);
  }
  const ash=envelope.current_ashcaller_inherited_grant;
  const ashInherited=row.id==='unique:ashcaller:regular'&&row.name==='Ashcaller'&&row.slot==='Wand'&&
   profile.base==='Searing Wand'&&record.current_item_reference?.item_id===468&&
   record.current_item_reference.skills?.some(skill=>skill.name==='Spirit of Ngamahu'&&skill.role==='trigger'&&skill.skill_gem_id===1384)&&
   ash?.skill==='Burning Effigy'&&ash.trigger_alias==='Spirits of Ngamahu'&&
   ash.source==='https://vaal.tools/items/wand_searing_wand/'&&
   ash.corroboration==='https://mobalytics.gg/poe-2/database/weapons/ashcaller';
  const existing=new Set(profile.existing_grant_names||[]);
  if(ashInherited){
   existing.add(ash.skill);existing.add(ash.trigger_alias);
   const base=create('p');base.dataset.itemAshcallerInherited='';
   base.append('Built-in base skill: '+ash.skill);
   for(const [label,url] of [['Vaal base skill ↗',ash.source],['Mobalytics inherited skill ↗',ash.corroboration]]){
    const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    base.append(' · ',a);
   }
   section.append(base);
  }

  const adoniaCharges=envelope.current_adonia_power_charge_roll;
  if(row.id==='unique:adonia-s-ego:regular'&&row.name==="Adonia's Ego"&&row.slot==='Wand'&&
     row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&!record.historical_identity&&
     record.change_source==='ggg-100-unique-adonia-s-ego'&&profile.build==='1.0.0b'&&profile.base==='Siphoning Wand'&&
     profile.grants.join('|')==='Power Siphon|Pinnacle of Power'&&
     profile.native.join('|')==='+(100–150) to maximum Mana|+3 to Level of all Spell Skills|(15–30)% increased Cast Speed|-10% to all Elemental Resistances per Power Charge'&&
     adoniaCharges?.build==='1.0.1'&&adoniaCharges.unique_id===371&&adoniaCharges.min===-1&&adoniaCharges.max===1&&
     adoniaCharges.source==='https://vaal.tools/uniques/adonia_s_ego/'&&profile.primary_source===adoniaCharges.source&&
     adoniaCharges.corroboration==='https://exilesmith.com/en/uniques/adonias-ego'){
   const note=create('p');note.dataset.itemAdoniaPowerChargeRoll='';
   const link=create('a','1.0.1 item data ↗');link.href=adoniaCharges.source;link.target='_blank';link.rel='noopener noreferrer';
   note.append(create('strong','Maximum Power Charges: '),'−1 to +1. ',link);
   section.append(note);
  }
  const adonia=envelope.current_adonia_inherited_grant;
  if(row.id==='unique:adonia-s-ego:regular'&&row.name==="Adonia's Ego"&&row.slot==='Wand'&&
     profile.base==='Siphoning Wand'&&profile.primary_source==='https://vaal.tools/uniques/adonia_s_ego/'&&
     adonia?.skill==='Power Siphon'&&adonia.source==='https://vaal.tools/items/wand_siphoning_wand/'&&
     adonia.corroboration==='https://mobalytics.gg/poe-2/database/weapons/adonias-ego'){
   existing.add(adonia.skill);
   const base=create('p');base.dataset.itemAdoniaInherited='';
   base.append('Built-in base skill: '+adonia.skill);
   for(const [label,url] of [['Vaal base skill ↗',adonia.source],['Mobalytics inherited skill ↗',adonia.corroboration]]){
    const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    base.append(' · ',a);
   }
   section.append(base);
  }
  const grants=profile.grants.filter(name=>!existing.has(name)).map(name=>
   row.id==='unique:murkshaft:regular'&&row.slot==='Quiver'&&profile.primary_source==='https://vaal.tools/uniques/murkshaft/'&&
    name==='Level (1–20) Bursting Fen Toad'?'Bursting Fen Toad':name);
  const viperRange=exactViperGrantRange(envelope,row);
  if(viperRange&&grants.includes('Blood Sacrifice (level 10)')){
   grants[grants.indexOf('Blood Sacrifice (level 10)')]='Blood Sacrifice (levels 1–20 in item data)';
  }
  const grasp=envelope.current_grasp_named_grant;
  const graspVerified=row.id==='unique:grasp-of-undeath:regular'&&row.name==='Grasp of Undeath'&&row.slot==='Wand'&&
   profile.base==='Galvanic Wand'&&record.current_item_reference?.item_id===503&&grasp?.skill==='Mana Drain'&&
   grasp.source==='https://vaal.tools/uniques/grasp_of_undeath/'&&
   grasp.corroboration==='https://mobalytics.gg/poe-2/database/weapons/grasp-of-undeath';
  if(graspVerified)grants.push(grasp.skill);
  const grant=envelope.current_named_sword_grant;
  const expectation={
   'unique:makoto:regular':['Makoto','Cursed Blade','Two Hand Sword','Perfect Draw',15,'makoto'],
   'unique:elysium:regular':['Elysium','Sickle Sword','One Hand Sword','Siege of Sands',8,'elysium']
  }[row.id];
  const [title,base,slot,skill,level,slug]=expectation||[];
  const verifiedGrant=expectation&&row.name===title&&profile.base===base&&row.slot===slot&&
   grants.includes(skill)&&grant?.skill===skill&&grant.level===level&&
   grant.source==='https://mobalytics.gg/poe-2/database/weapons/'+slug&&
   grant.corroboration==='https://poe2db.tw/us/'+title;
  const agnarLevel=row.id==='unique:agnar:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Agnar'&&x.slot==='Two Hand Sword'&&x.kind==='unique'&&x.variant==='regular')&&
   record.change_source==='ggg-100-unique-agnar'&&profile.base==='Vampiric Longsword'&&
   profile.primary_source==='https://vaal.tools/uniques/agnar/'&&profile.secondary_source==='https://poe2db.tw/us/Agnar'&&
   grants.includes('Fangs of Agnar');
  list(grants.map(name=>verifiedGrant&&name===skill&&row.id!=='unique:elysium:regular'?'Level '+level+' '+skill:
   agnarLevel&&name==='Fangs of Agnar'?'Level 3 Fangs of Agnar':name),'Granted skills','itemWeaponGranted');
  for(const line of section.querySelectorAll('[data-item-weapon-granted] li')){
   const observed=namedSpearGrantDisplay(envelope,row,line.textContent);
   if(observed)line.append(' · ',observed);
   // These are the two skills granted by this exact named quiver, not by its ordinary base.
   if(row.id==='unique:the-thaumic-draw:regular'&&envelope.id===row.id&&!row.historical_identity&&
      [row,record,profile].every(x=>x.name==='The Thaumic Draw'&&x.slot==='Quiver'&&x.kind==='unique'&&x.variant==='regular')&&
      envelope.current_projected_tooltip===profile&&profile.base==='Volant Quiver'&&
      profile.preserved_change_source==='ggg-100-unique-name-only-the-thaumic-draw'&&
      profile.primary_source==='https://vaal.tools/uniques/the_thaumic_draw/'&&
      profile.secondary_source==='https://poe2db.tw/us/The_Thaumic_Draw'&&
      profile.grants.length===2&&profile.grants[0]==='Archmage'&&profile.grants[1]==='Mana Tempest'){
    const slug={'Archmage':'Archmage','Mana Tempest':'Mana_Tempest'}[line.textContent];
    if(slug){
     const link=create('a',line.textContent);link.href='https://poe2db.tw/us/'+slug;
     link.target='_blank';link.rel='noopener noreferrer';link.dataset.itemThaumicGrantLink=slug;
     line.replaceChildren(link);
    }
   }
   if(row.id==='unique:windripper:regular'&&envelope.id===row.id&&!row.historical_identity&&
      [row,record,profile].every(x=>x.name==='Windripper'&&x.slot==='Bow'&&x.kind==='unique'&&x.variant==='regular')&&
      profile.unique_id===469&&profile.base_id===2227&&profile.base==='Greatbow'&&
      profile.preserved_change_source==='ggg-100-unique-windripper'&&
      profile.primary_source==='https://vaal.tools/uniques/windripper/'&&line.textContent==='Perfect Squall'&&
      profile.grants.filter(name=>name==='Perfect Squall').length===1){
    const level=create('span','Reported skill level: 14. ');
    level.dataset.itemReportedGrantLevel='perfect_squall';
    for(const [label,url] of [['PoE2DB tooltip ↗','https://poe2db.tw/us/Windripper'],
        ['Mobalytics tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/windripper']]){
     const source=create('a',label);source.href=url;source.target='_blank';source.rel='noopener noreferrer';
     if(level.lastChild.nodeType===1)level.append(' · ');
     level.append(source);
    }
    line.append(' · ',level);
   }
  }
  const reportedAmulet={
   'unique:dreadroar:regular':['Dreadroar','Bloodstone Amulet','dreadroar','Dreadroar','Maul','maul',
    'https://poe2db.tw/us/Dreadroar'],
   'unique:fellflight:regular':['Fellflight','Stellar Amulet','fellflight','Fellflight','Rend','rend',
    'https://poe2db.tw/us/Amulets#:~:text=Fellflight%20Stellar%20Amulet'],
  }[row.id];
  if(reportedAmulet&&envelope.id===row.id&&profile===envelope.current_projected_tooltip){
   const [name,base,slug,db,skill,skillId,dbTooltip]=reportedAmulet;
   if([row,record,profile].every(x=>x?.name===name&&x.slot==='Amulet'&&x.kind==='unique'&&x.variant==='regular')&&
      profile.profile_kind==='accessory'&&profile.base===base&&profile.source_name===name&&
      profile.primary_source==='https://vaal.tools/uniques/'+slug+'/'&&profile.secondary_source==='https://poe2db.tw/us/'+db&&
      record.change_source==='ggg-100-unique-name-only-'+slug&&profile.equip.level===42&&
      profile.grants.length===1&&profile.grants[0]===skill&&
      section.querySelector('[data-item-weapon-granted] li')?.textContent===skill){
    const note=create('p','1.0 item references report Level 11 '+skill+'. ');
    note.dataset.itemReportedGrantLevel=skillId;
    for(const [label,url] of [['PoE2DB item tooltip ↗',dbTooltip],
      ['Exile Nexus item tooltip ↗','https://exilenexus.com/poe2/uniques/'+slug]]){
     const ref=create('a',label);ref.href=url;ref.target='_blank';ref.rel='noopener noreferrer';
     if(note.children.length)note.append(' · ');
     note.append(ref);
    }
    section.append(note);
   }
  }
  if(agnarLevel){
   const proof=create('p');proof.dataset.agnarGrantLevel='';
   for(const [label,url] of [['Named skill level ↗',profile.secondary_source],
    ['Second named skill level ↗','https://mobalytics.gg/poe-2/database/weapons/agnar']]){
    const ref=create('a',label);ref.href=url;ref.target='_blank';ref.rel='noopener noreferrer';proof.append(ref,' ');
   }
   section.append(proof);
  }
  const manualWeaponSkill={
   'unique:agnar:regular':['Agnar','Two Hand Sword','Vampiric Longsword','agnar',
    'ggg-100-unique-agnar','Fangs of Agnar','fangs_of_agnar','Fangs_of_Agnar',
    'Fangs of Agnar makes two swings that form walls of Ice Crystals. The swings convert 50% of their Physical damage to Cold. The finishing slam has a 5 m impact radius, destroys Ice Crystals, and converts 70% of its own Physical damage to Cold.'],
   'unique:makoto:regular':['Makoto','Two Hand Sword','Cursed Blade','makoto',
    'ggg-100-unique-name-only-makoto','Perfect Draw','perfect_draw','Perfect_Draw',
    'Channel Perfect Draw for up to 2.5 seconds. While channelling, you block hits and inflict Parried on attackers. Release with Perfect Timing to add a slash at the end of the dash. Missing the timing puts the skill on its 8-second base cooldown.'],
   'unique:elysium:regular':['Elysium','One Hand Sword','Sickle Sword','elysium',
    'ggg-100-unique-name-only-elysium','Siege of Sands','siege_of_sands','Siege_of_Sands',
    'Channel Siege of Sands for stages, then dash. After you arrive, one Sand Mirage per stage uses Sand Dash. Hits from either attack activate Wind Blades on targets immediately, as if the blades had stored 250% more damage.'],
   'unique:penance:regular':['Penance','Crossbow','Conscripted Instrument','penance',
    'ggg-100-unique-name-only-penance','Load Graven Stakes','graven_stakes','Graven_Stakes',
    'Graven Stakes loads 5 bolts per clip and cannot be manually reloaded. Stakes pierce Normal and Magic enemies and inflict 1 Impale per Power of the target on hit. A stake embeds in its final target or the ground and detonates after 2 seconds.'],
   'unique:windripper:regular':['Windripper','Bow','Greatbow','windripper',
    'ggg-100-unique-windripper','Perfect Squall','perfect_squall','Perfect_Squall',
    'Release Perfect Squall with Perfect Timing to turn the arrow into a large squall. On impact or after 3 seconds, it bursts into 5 smaller squalls. If a small squall touches a Whirlwind from one of your other skills, it consumes it to make additional, stronger squalls.'],
   'unique:fairgraves-curse:regular':["Fairgraves' Curse",'Bow','Artillery Bow','fairgraves_curse',
    'ggg-100-catalogue-documented-fairgraves-curse','Phantasmal Arrow','phantasmal_arrow','Phantasmal_Arrow',
    'Phantasmal Arrow embeds where it lands and explodes after 1.5 seconds. If the explosion Ignites an enemy, it also Ignites nearby enemies. The arrow converts 20% of its Physical damage to Fire; the explosion converts 100% of its own Physical damage to Fire.'],
   'unique:nightfall:regular':['Nightfall','Shield','Glacial Fortress Tower Shield','nightfall',
    'ggg-100-unique-nightfall','Soaring Midnight','soaring_midnight','Soaring_Midnight',
    'Soaring Midnight throws your shield and pierces 3 targets on the way out and all targets on the way back. While it is in flight, use Embrace the Fall to jump to the shield and slam. Catching the returning shield, or destroying an Ice Crystal with the slam, skips Soaring Midnight’s cooldown.'],
   'unique:adonia-s-ego:regular':["Adonia's Ego",'Wand','Siphoning Wand','adonia_s_ego',
    'ggg-100-unique-adonia-s-ego','Pinnacle of Power','pinnacle_of_power','Pinnacle_of_Power',
    'You can use Pinnacle of Power only at maximum Power Charges. It spends them all and grants 15% more Elemental Damage per Power Charge spent. While buffed, all Elemental Damage contributes to Flammability and Ignite magnitude, Shock chance, and Freeze buildup.'],
   'unique:the-last-lament:regular':['The Last Lament','Crossbow','Desolate Crossbow','the_last_lament',
    'ggg-100-catalogue-documented-the-last-lament','Compose Requiem','requiem','Requiem#:~:text=Compose%20Requiem',
    'The crossbow gains 3.33 Anguish per second. At 100 Anguish, Compose Requiem changes your crossbow shot into Requiem for 12 seconds. The Requiem shot does not use ammunition.']
  };
  Object.assign(manualWeaponSkill,{
   'unique:oro-s-sacrifice:regular':["Oro's Sacrifice",'Two Hand Sword','Twilight Longsword','oro_s_sacrifice',
    'ggg-100-unique-name-only-oro-s-sacrifice','Infernal Step','infernal_step','Infernal_Step',
    'Each Infernal Step grants 1 Sacrificial Flame, then deals 400 Fire damage to you per Flame. The skill teleports and strikes twice, plus 3 strikes per Flame, and deals 15% more damage per Flame.'],
   'unique:shiversting:regular':['Shiversting','Two Hand Sword','Bastard Sword','shiversting',
    'ggg-100-unique-name-only-shiversting','Arctic Cyclone','arctic_cyclone','Arctic_Cyclone',
    'Arctic Cyclone takes on an Elemental Ground Surface it crosses and applies that surface’s debuff to enemies hit. Starting in Blood or Sand Stance adds blood waves or sand disks for 6 seconds. The skill’s main spin converts 50% of Physical damage to Cold.'],
   'unique:the-flame-of-hope:regular':['The Flame of Hope','Bow','Tribal Bow','the_flame_of_hope',
    'ggg-100-unique-name-only-the-flame-of-hope','Blazing Vortex','blazing_vortex','Blazing_Vortex',
    'Blazing Vortex deals Fire damage over time and Hinders enemies inside. It copies arrows, thrown spears, and crossbow bolts fired into it. Copied projectiles can be copied by another Vortex, and travel up to 6 m. A Vortex lasts up to 15 seconds and can end sooner after copying projectiles.']
  });
  Object.assign(manualWeaponSkill,{
   'unique:benevolence:regular':['Benevolence','One Hand Sword','Commander Sword','benevolence',
    'ggg-100-unique-name-only-benevolence','Tear Through Reality','tear_through_reality','Tear_Through_Reality',
    'Tear Through Reality normally dashes through enemies and hits them. In Ready Stance it can open a tear that Ignites enemies like a hit, but the tear itself does not hit. The skill has a 4-second base cooldown.'],
   'unique:riptide:regular':['Riptide','Spear','Seaglass Spear','riptide',
    'ggg-100-unique-name-only-riptide',"Tasalio's Charge",'tasalio_s_charge','Tasalios_Charge',
    'Tasalio’s Charge cannot Freeze on the lunge. Hit an already Frozen enemy to consume its Freeze, pull nearby enemies within 3 m, then trigger a Cold explosion with a 2.3 m base radius. This skill cannot be Ancestrally Boosted.']
  });
  if(Object.hasOwn(manualWeaponSkill,row.id)){
   const [name,slot,base,itemSlug,officialChange,grant,skillSlug,dbSlug,text]=manualWeaponSkill[row.id];
   if(row.name===name&&record.name===name&&row.slot===slot&&record.slot===slot&&profile.base===base&&
      profile.preserved_change_source===officialChange&&profile.primary_source==='https://vaal.tools/uniques/'+itemSlug+'/'&&
      profile.grants.includes(grant)){
    const note=create('p',text);note.dataset.itemManualWeaponSkill=skillSlug;
    for(const [label,href] of [['Vaal skill data ↗','https://vaal.tools/skills/'+skillSlug+'/'],
        ['PoE2DB skill data ↗','https://poe2db.tw/us/'+dbSlug]]){
     const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';
     note.append(' · ',a);
    }
    section.append(note);
    const nightfall=envelope.current_nightfall_soaring_midnight_range;
    if(row.id==='unique:nightfall:regular'&&envelope.id===row.id&&profile===envelope.current_weapon_tooltip&&
       record.kind==='unique'&&record.variant==='regular'&&!row.historical_identity&&record.current_item_reference?.item_id===419&&
       profile.grants.length===2&&profile.grants[0]==='Raise Shield'&&profile.grants[1]==='Soaring Midnight'&&
       skillSlug==='soaring_midnight'&&nightfall?.build==='1.0.0c'&&nightfall.unique_id===419&&nightfall.base_id===3064&&
       nightfall.skill==='Soaring Midnight'&&nightfall.skill_base_id===5178&&nightfall.skill_gem_id===1183&&
       nightfall.effect_id===584&&nightfall.active_skill_id===1176&&nightfall.min===1&&nightfall.max===20&&nightfall.source===profile.primary_source&&
       nightfall.example_level===16&&nightfall.example_source==='https://poe2db.tw/us/Nightfall'){
     const line=create('p','Soaring Midnight — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ');
     line.dataset.itemNightfallSoaringMidnightRange='';
     const ref=create('a','1.0.0c item data ↗');ref.href=nightfall.source;ref.target='_blank';ref.rel='noopener noreferrer';
     const sample=create('a','Level 16 example ↗');sample.href=nightfall.example_source;sample.target='_blank';sample.rel='noopener noreferrer';
     line.append(ref,' · ',sample);section.append(line);
    }
    const grantRange=envelope.current_projected_grant_range;
    const expectedRange={
     'unique:penance:regular':[454,3681,'Load Graven Stakes'],
     'unique:shiversting:regular':[516,1992,'Arctic Cyclone']
    }[row.id];
    if(expectedRange&&envelope.id===row.id&&envelope.current_projected_tooltip===profile&&
       profile.grants.length===1&&profile.grants[0]===grant&&profile.grant_source_scope?.length===0&&
       !record.current_item_reference&&grantRange?.build==='1.0.0c'&&grantRange.unique_id===expectedRange[0]&&
       grantRange.base_id===expectedRange[1]&&grantRange.skill===expectedRange[2]&&grantRange.skill===grant&&
       grantRange.min===1&&grantRange.max===20&&grantRange.source===profile.primary_source){
     const line=create('p',grant+' — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ');
     line.dataset.itemProjectedGrantRange=skillSlug;
     const source=create('a','1.0.0c item data ↗');source.href=grantRange.source;source.target='_blank';source.rel='noopener noreferrer';
     line.append(source);section.append(line);
    }
    const reported={
     'unique:shiversting:regular':['current_projected_tooltip','arctic_cyclone',2,[
      ['Mobalytics item ↗','https://mobalytics.gg/poe-2/database/weapons/shiversting'],
      ['Exile Codex item ↗','https://exile.codex-wiki.com/uniques/shiversting/']]],
     'unique:oro-s-sacrifice:regular':['current_weapon_tooltip','infernal_step',13,[
      ['PoE2DB item ↗','https://poe2db.tw/us/Oros_Sacrifice'],
      ['Mobalytics item ↗','https://mobalytics.gg/poe-2/database/weapons/oros-sacrifice']]],
     'unique:the-flame-of-hope:regular':['current_projected_tooltip','blazing_vortex',12,[
      ['PoE2DB item ↗','https://poe2db.tw/us/The_Flame_of_Hope'],
      ['Mobalytics item ↗','https://mobalytics.gg/poe-2/database/weapons/the-flame-of-hope']]],
    }[row.id];
    if(reported&&envelope.id===row.id&&envelope[reported[0]]===profile&&skillSlug===reported[1]&&
       record.kind==='unique'&&record.variant==='regular'){
     const line=create('p','Reported skill level: '+reported[2]);
     line.dataset.itemReportedWeaponSkillLevel=skillSlug;
     for(const [label,href] of reported[3]){
      const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
      line.append(' · ',link);
     }
     section.append(line);
    }
    if(row.id==='unique:the-flame-of-hope:regular'&&row.variant==='regular'&&!row.historical_identity&&skillSlug==='blazing_vortex'){
     const announced=create('p','1.0.0c patch notes: Blazing Vortex cannot copy Returning Projectiles. ');
     const source=create('a','GGG’s patch notes ↗');source.href='https://pathofexile2.com/community/post/12865';
     source.target='_blank';source.rel='noopener noreferrer';announced.append(source);announced.dataset.itemPatchAnnouncement='1.0.0c';
     section.append(announced);
     const hotfix=create('p','Chaining projectiles can be copied again. Restart your client if the copied projectiles are invisible. Returning projectiles still cannot be copied. ');
     hotfix.dataset.tornadoHotfix101='item';
     const link=create('a','1.0.1 Hotfix 3 ↗');link.href='https://pathofexile2.com/community/post/25208';link.target='_blank';link.rel='noopener noreferrer';
     hotfix.append(link);section.append(hotfix);
    }
   }
  }
  const ashSpirit=record.current_item_reference?.skills?.find(s=>s.name==='Spirit of Ngamahu'&&s.role==='trigger'&&
   s.granted_effect_id===736&&s.skill_gem_id===1384);
  if(ashInherited&&ashSpirit&&ashSpirit.slug==='spirit_of_ngamahu'){
   const note=create('p','The summoned spirits seek enemies and cast Ancestral Flame, a Fire damage cone that Covers enemies in Ash. Your spirit limit equals your maximum Fire Infusions. ');
   note.dataset.ashcallerSpiritPayoff='';
   const first=create('a','Vaal skill data ↗'),second=create('a','Second skill reference ↗');
   first.href='https://vaal.tools/skills/spirit_of_ngamahu/';second.href='https://poe2db.tw/us/Spirit_of_Ngamahu';
   for(const link of [first,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(first,' · ',second);section.append(note);
   const rank=envelope.current_ashcaller_spirit_rank_witness;
   if(rank?.build==='1.0.0c'&&rank.unique_id===468&&rank.base_id===2187&&rank.raw_skill==='Spirits of Ngamahu'&&
      rank.skill===ashSpirit.name&&rank.skill_base_id===ashSpirit.base_item_id&&rank.skill_gem_id===ashSpirit.skill_gem_id&&
      rank.effect_id===ashSpirit.granted_effect_id&&rank.line_index===1&&rank.min===1&&rank.max===20&&rank.example_level===11&&
      rank.source==='https://vaal.tools/uniques/ashcaller/'&&rank.example_sources?.[0]==='https://mobalytics.gg/poe-2/database/weapons/ashcaller'&&
      rank.example_sources?.[1]==='https://exilenexus.com/poe2/uniques/ashcaller'){
    const sample=create('p','Spirit of Ngamahu (Level 11 shown on named tooltips). ');sample.dataset.ashcallerSpiritRank='';
    for(const [i,href] of rank.example_sources.entries()){
     const ref=create('a',i?'Second tooltip ↗':'Named tooltip ↗');ref.href=href;ref.target='_blank';ref.rel='noopener noreferrer';sample.append(ref,' ');
    }
    section.append(sample);
    const range=create('p','Spirit of Ngamahu — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ');
    range.dataset.ashcallerSpiritRange='';
    const source=create('a','1.0.0c item data ↗');source.href=rank.source;source.target='_blank';source.rel='noopener noreferrer';
    range.append(source);section.append(range);
   }
  }
  const practicalGrants={
   'unique:dusk-vigil:regular':['Dusk Vigil','Staff','Ashen Staff','dusk_vigil','Ember Fusillade',
    'The triggered Ember hovers for 1.3 seconds at base, then launches at an enemy for area Fire damage, prioritizing the last enemy you targeted.',
    ['https://vaal.tools/skills/ember_fusillade/','https://poe2db.tw/us/Ember_Fusillade#SkillGemUniqueDuskVigilTriggeredBlazingCluster']],
   'unique:hysseg-s-claw:regular':["Hysseg's Claw",'Talisman','Familial Talisman','hysseg_s_claw','Cackling Companions',
    'Cackling Companions summons a pack of Hyenas. They Hinder nearby enemies when they appear and can Maim on hit. The pack counts as one toward Companion limits.',
    ['https://vaal.tools/skills/cackling_companions/','https://vaal.tools/mechanics/pack_companion/','https://metabot.gg/en/path-of-exile-2/skill-gems/cackling-companions']],
   'unique:the-whispering-ice:regular':['The Whispering Ice','Staff','Permafrost Staff','the_whispering_ice','Icestorm',
    'Icestorm consumes Chill and Freeze on enemies in front of you. It upgrades one bolt per Chill consumed and one bolt per point of enemy Power when it consumes a Freeze. A storm lasts 6 seconds at base, and up to three storms can be active.',
    ['https://vaal.tools/skills/icestorm/','https://poe2db.tw/us/Icestorm']],
  };
  if(Object.hasOwn(practicalGrants,row.id)){
   const [name,slot,base,itemSlug,grant,summary,sources]=practicalGrants[row.id];
   if(envelope.id===row.id&&row.name===name&&record.name===name&&row.slot===slot&&record.slot===slot&&
      profile.base===base&&profile.primary_source==='https://vaal.tools/uniques/'+itemSlug+'/'&&
      profile.grants.includes(grant)){
    const note=create('p',summary);note.dataset.namedPracticalWeaponGrant=grant;
    for(const [i,href] of sources.entries()){
     const link=create('a',(i===0?'Vaal skill data':sources.length===3&&i===1?'Pack limits':'Second skill reference')+' ↗');
     link.href=href;link.target='_blank';link.rel='noopener noreferrer';note.append(' · ',link);
    }
    section.append(note);
   }
  }
  if(graspVerified){
   const proof=create('p');proof.dataset.itemGraspGrantProof='';
   for(const [label,url] of [['Vaal named grant ↗',grasp.source],['Mobalytics named grant ↗',grasp.corroboration]]){
    const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    if(proof.childNodes.length)proof.append(' · ');
    proof.append(a);
   }
   section.append(proof);
  }
  if(verifiedGrant){
   const proof=create('p');proof.dataset.itemSwordGrantProof='';
   const elysium=row.id==='unique:elysium:regular'&&envelope.id===row.id&&!row.historical_identity&&
    record.current_item_reference?.item_id===458&&profile.primary_source==='https://vaal.tools/uniques/elysium/';
   if(elysium)proof.append('Example item tooltips show level 8. ');
   const references=elysium?[['Mobalytics level 8 example ↗',grant.source],['PoE2DB level 8 example ↗',grant.corroboration]]:
    [['Mobalytics grant level ↗',grant.source],['PoE2DB grant level ↗',grant.corroboration]];
   if(elysium&&grant.other_example?.level===16&&grant.other_example.source==='https://poe2k.com/db/uniques/elysium')
    references.push(['PoE2k level 16 example ↗',grant.other_example.source]);
   for(const [label,url] of references){
    const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    if(proof.childNodes.length)proof.append(' · ');
    proof.append(a);
   }
   section.append(proof);
  }
  const shrine=envelope.current_palm_shrine_effect;
  const palm={
   'unique:guiding-palm-of-the-heart:regular':['Heart',222,'Meteoric'],
   'unique:guiding-palm-of-the-eye:regular':['Eye',223,'Freezing'],
   'unique:guiding-palm-of-the-mind:regular':['Mind',224,'Tempest']
  }[row.id];
  const [palmEnding,palmId,shrineType]=palm||[];
  const shrineMatch=palm&&row.name==='Guiding Palm of the '+palmEnding&&row.slot==='Sceptre'&&
   profile.base==='Shrine Sceptre'&&record.current_item_reference?.item_id===palmId&&
   shrine?.replace==='Guided '+shrineType+' Shrine'&&shrine.line==='Grants effect of '+shrine.replace&&
   shrine.source==='https://poe2db.tw/us/Guiding_Palm_of_the_'+palmEnding&&
   shrine.corroboration==='https://mobalytics.gg/poe-2/database/weapons/guiding-palm-of-the-'+palmEnding.toLowerCase();
  const harpChords=row.id==='unique:death-s-harp:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==="Death's Harp"&&x.slot==='Bow'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.unique_id===217&&profile.base_id===2221&&profile.base==='Dualstring Bow'&&profile.build==='1.0.0b'&&
   profile.primary_source==='https://vaal.tools/uniques/death_s_harp/'&&
   profile.native.includes('+250–330% Surpassing chance for Bow Attacks to fire an additional Projectile');
  const sireProjectileScope=row.id==='unique:sire-of-shards:regular'&&envelope.id===row.id&&!row.historical_identity&&
   [row,record].every(x=>x.name==='Sire of Shards'&&x.slot==='Staff'&&x.kind==='unique'&&x.variant==='regular')&&
   profile.base==='Chiming Staff'&&profile.primary_source==='https://vaal.tools/uniques/sire_of_shards/'&&profile.build==='1.0.0b';
  const nativeLines=profile.native.flatMap(line=>sireProjectileScope&&line==='Spells fire 4 additional Projectiles in a circle'?
   ['Spells fire 4 additional Projectiles','Spells fire all their Projectiles in a circle']:
   [shrineMatch&&line===shrine.replace?shrine.line:line]);
  const chordTrigger="Projectile Attacks with this weapon advance Death’s Chords";
  if(harpChords&&!nativeLines.some(line=>/advance Death['’]s Chords/.test(line)))nativeLines.push(chordTrigger);
  list(nativeLines,'Item modifiers','itemWeaponNative');
  if(harpChords){
   const chord=create('details'),summary=create('summary','What Death’s Chords do');
   chord.dataset.deathsHarpChords='';
   const list=create('ol');
   for(const text of ['Hits inflict Bleeding.','Hits Impale.','Hits always Critically Hit.','Leech 100% of Hit damage as Life.','Arrows Pierce all targets.','Gain 2 Reaper’s Touch.','Gain all six earlier Chord effects.'])list.append(create('li',text));
   const listSources=create('p');
   for(const [label,url] of [['Named item ↗',profile.primary_source],['Chord reference ↗','https://vaal.tools/mechanics/death_s_chords/'],['Second Chord reference ↗','https://poe2db.tw/us/Deaths_Chords']]){
    const ref=create('a',label);ref.href=url;ref.target='_blank';ref.rel='noopener noreferrer';listSources.append(ref,' ');
   }
   chord.append(summary,list,listSources);section.append(chord);
  }
  const barrier=envelope.current_stalwart_barrier_context;
  if(row.id==='unique:stalwart-ode:regular'&&row.name==='Stalwart Ode'&&row.slot==='Buckler'&&
     profile.base==='Laminate Buckler'&&record.current_item_reference?.item_id===480&&
     profile.native.includes('Gain 1 Magic Barrier when you inflict Parried')&&barrier?.term==='Magic Barrier'&&
     barrier.maximum===5&&barrier.loss_on_damaging_deflected_hit===1&&
     barrier.source==='https://vaal.tools/mechanics/magic_barrier/'&&
     barrier.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json'){
   const context=create('p');context.dataset.itemStalwartBarrierContext='';
   const source=create('a','Magic Barrier definition ↗');source.href=barrier.source;source.target='_blank';source.rel='noopener noreferrer';
   context.append(create('strong','How Magic Barrier works: '),
    'It deflects incoming hits. You can hold up to 5 and lose 1 when you take damage from a deflected hit. ',source);
   section.append(context);
  }
  if(shrineMatch){
   const proof=create('p');proof.dataset.itemPalmShrineProof='';
   for(const [label,url] of [['PoE2DB shrine effect ↗',shrine.source],['Mobalytics shrine effect ↗',shrine.corroboration]]){
    const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    if(proof.childNodes.length)proof.append(' · ');
    proof.append(a);
   }
   section.append(proof);
  }
  const effigy=envelope.current_effigy_critical_weakness;
  if(row.id==='unique:effigy-of-cruelty:regular'&&row.name==='Effigy of Cruelty'&&row.slot==='Focus'&&
     profile.base==='Antler Focus'&&profile.primary_source==='https://vaal.tools/uniques/effigy_of_cruelty/'&&
     profile.native.includes('Critical Hits with Spells apply (1–3) Stack of Critical Weakness')&&
     effigy?.per_stack===1&&effigy.stack_limit===10&&effigy.default_seconds===8&&
     effigy.source==='https://vaal.tools/mechanics/critical_weakness/'&&
     effigy.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L946-L948'){
   const note=create('p');note.dataset.itemEffigyCriticalWeakness='';
   const source=create('a','Critical Weakness definition ↗');source.href=effigy.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','How Critical Weakness works: '),
    'Hits against that target gain +1 percentage point of total Critical Hit Chance per stack, up to 10 stacks. Each lasts 8 seconds by default. ',source);
   section.append(note);
  }
  const arrowEvidence=envelope.current_cadiro_arrow_modes;
  if(row.id==='unique:cadiro-s-gambit:regular'&&row.name==="Cadiro's Gambit"&&row.slot==='Quiver'&&
     profile.base==='Primed Quiver'&&profile.primary_source==='https://vaal.tools/uniques/cadiro_s_gambit/'&&
     record.change_source==='ggg-100-unique-cadiro-s-gambit'&&
     arrowEvidence?.keyword_source==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L4504-L4518'&&
     Object.keys(arrowEvidence.modes||{}).length===4){
   const arrowRows=[
    ['Splinter','splinter','Splits toward 6 targets.'],
    ['Reversing','reversing','Pierces all targets and returns to you.'],
    ['Covetous','covetous','Enemies killed by this arrow drop items with 600% increased rarity.'],
    ['Blunt','blunt','Causes 600% increased Stun Buildup.']
   ];
   if(arrowRows.every(([name,slug])=>arrowEvidence.modes[name]===slug)){
    const details=create('details');details.dataset.itemCadiroArrowModes='';
    const rows=create('dl');
    for(const [name,slug,description] of arrowRows){
     const source=create('a',name+' ↗');source.href='https://vaal.tools/mechanics/'+slug+'_arrows/';
     source.target='_blank';source.rel='noopener noreferrer';
     const term=create('dt');term.append(source);rows.append(term,create('dd',description));
    }
    details.append(create('summary','Four other arrow effects'),rows);section.append(details);
   }
  }
  const chaos=envelope.current_benevolence_chaos_incarnate;
  if(row.id==='unique:benevolence:regular'&&row.name==='Benevolence'&&row.slot==='One Hand Sword'&&
     profile.base==='Commander Sword'&&record.current_item_reference?.item_id===514&&
     profile.native.includes('Chaos Incarnate')&&chaos?.scope==='attacks'&&
     chaos.source==='https://vaal.tools/mechanics/chaos_incarnate/'&&
     chaos.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L2403-L2405'){
   const note=create('p');note.dataset.itemBenevolenceChaosIncarnate='';
   const link=create('a','Chaos Incarnate definition ↗');link.href=chaos.source;link.target='_blank';link.rel='noopener noreferrer';
   note.append(create('strong','How Chaos Incarnate works: '),
    'All attack damage converts to Chaos. Chaos damage from attacks counts toward Flammability and Ignite magnitude, and Ignites from attacks deal Chaos instead of Fire. ',link);
   section.append(note);
  }
  const bolts=envelope.current_liminal_coiling_bolts;
  if(row.id==='unique:liminal-coil:regular'&&row.name==='Liminal Coil'&&row.slot==='Wand'&&
     profile.base==='Twisted Wand'&&profile.grants.includes('Coiling Bolts')&&
     record.change_source==='ggg-100-unique-liminal-coil'&&bolts?.skill==='Coiling Bolts'&&
     Array.isArray(bolts.projectiles)&&bolts.projectiles.join(',')==='Physical,Chaos'&&bolts.chain_scope==='Cursed targets'&&
     bolts.source==='https://vaal.tools/skills/coiling_bolts/'&&bolts.corroboration==='https://poe2db.tw/us/Coiling_Bolts'){
   const note=create('p');note.dataset.itemLiminalCoilingBolts='';
   const source=create('a','Coiling Bolts skill data ↗');source.href=bolts.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','How Coiling Bolts chains: '),
    'It fires one Physical projectile and one Chaos projectile together. Both can chain through any number of cursed targets. ',source);
   section.append(note);
  }
  const starsGrant=envelope.current_runeseeker_grant_range;
  if(envelope.id===row.id&&row.id==='unique:runeseeker-s-call:regular'&&row.name==="Runeseeker's Call"&&row.slot==='Wand'&&
     row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&!record.historical_identity&&
     profile.build==='1.0.0b'&&profile.base==='Runic Fork'&&profile.grants.length===1&&
     profile.grants[0]==='The Stars Answer'&&record.change_source==='ggg-100-unique-runeseeker-s-call'&&
     profile.native.length===2&&['Only Runes can be Socketed in this item','100% increased effect of Socketed Runes'].every(line=>profile.native.includes(line))&&
     starsGrant?.build==='1.0.0c'&&starsGrant.unique_id===438&&starsGrant.base_id===2193&&
     starsGrant.skill==='The Stars Answer'&&starsGrant.min===1&&starsGrant.max===20&&
     starsGrant.source==='https://vaal.tools/uniques/runeseeker_s_call/'&&profile.primary_source===starsGrant.source){
   const note=create('p');note.dataset.itemRuneseekerGrantRange='';
   const source=create('a','1.0.0c item data ↗');source.href=starsGrant.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','The Stars Answer: '),'Levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. ',source);
   section.append(note);
  }
  const stars=envelope.current_runeseeker_starfall;
  if(row.id==='unique:runeseeker-s-call:regular'&&row.name==="Runeseeker's Call"&&row.slot==='Wand'&&
     profile.base==='Runic Fork'&&profile.grants.includes('The Stars Answer')&&
     record.change_source==='ggg-100-unique-runeseeker-s-call'&&stars?.skill==='The Stars Answer'&&
     stars.large_star_increment===15&&stars.same_target_seconds===2&&
     stars.source==='https://vaal.tools/skills/the_stars_answer/'&&stars.corroboration==='https://poe2db.tw/us/The_Stars_Answer'){
   const note=create('p');note.dataset.itemRuneseekerStarfall='';
   const source=create('a','The Stars Answer skill data ↗');source.href=stars.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','How Starfall targets: '),
    'It repeatedly targets a nearby enemy, or a random nearby spot if none can be targeted. Every 15th trigger creates a large star. Large stars can target the same enemy at most once every 2 seconds. ',source);
   section.append(note);
  }
  const unholy=envelope.current_deaths_hand_unholy_might;
  if(row.id==='unique:death-s-hand:regular'&&row.name==="Death's Hand"&&row.slot==='Sceptre'&&
     profile.base==='Clasped Sceptre'&&record.current_item_reference?.item_id===483&&
     record.change_source==='ggg-100-unique-name-only-death-s-hand'&&
     ['Gain Unholy Might for 10 seconds when your Minions Revive','Your Minions Gain Unholy Might for 10 seconds when they Revive'].every(line=>profile.native.includes(line))&&
     unholy?.extra_chaos_percent===30&&unholy.source==='https://vaal.tools/mechanics/unholy_might/'&&
     unholy.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L4484-L4486'){
   const note=create('p');note.dataset.itemDeathsHandUnholyMight='';
   const source=create('a','Unholy Might definition ↗');source.href=unholy.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','What Unholy Might does: '),
    'While active, the buff grants 30% of all damage as extra Chaos Damage to whoever has it. ',source);
   section.append(note);
  }
  const ferocity=envelope.current_redblade_ferocity;
  if(row.id==='unique:redblade-banner:regular'&&row.name==='Redblade Banner'&&row.slot==='Shield'&&
     profile.base==='Heraldric Tower Shield'&&record.current_item_reference?.item_id===317&&
     record.change_source==='ggg-100-catalogue-documented-redblade-banner'&&
     profile.native.includes('Gain Redblade Ferocity for 8 seconds when your Warcry counts at least 20 Power')&&
     ferocity?.scope==='Shield Skills'&&ferocity.duration_seconds===8&&
     ferocity.source==='https://vaal.tools/mechanics/redblade_ferocity/'&&
     ferocity.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L3721-L3723'){
   const note=create('p');note.dataset.itemRedbladeFerocity='';
   const source=create('a','Redblade Ferocity definition ↗');source.href=ferocity.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','What Redblade Ferocity does: '),
    'Your Shield Skills always critically hit while the buff is active. ',source);
   section.append(note);
  }
  const eyes=envelope.current_runefather_context;
  if(row.id==='unique:eyes-of-the-runefather:regular'&&row.name==='Eyes of the Runefather'&&row.slot==='Shield'&&
     profile.base==='Venerable Defender'&&record.current_item_reference?.item_id===420&&!record.change_source&&
     profile.native.includes("Gain 1 Runefather's Boast per Power of targets affected by Runefather's Challenge you kill")&&
     eyes?.challenge_power===5&&eyes.boast_maximum===10000&&eyes.boast_per_stat===1&&
     eyes.challenge_source==='https://vaal.tools/mechanics/runefather_s_challenge/'&&
     eyes.boast_source==='https://vaal.tools/mechanics/runefather_s_boast/'&&
     eyes.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L3861-L3867'){
   const parts=create('dl');parts.dataset.itemRunefatherContext='';
   for(const [label,url,text] of [
    ["Runefather's Challenge",eyes.challenge_source,'Adds 5 Power to affected enemies.'],
    ["Runefather's Boast",eyes.boast_source,'Each stack grants +1 Armour, +1 Evasion Rating and +1 Stun Threshold, up to 10,000 stacks. Stacks do not expire, but are lost on death or when you change areas.']
   ]){
    const source=create('a',label+' ↗');source.href=url;source.target='_blank';source.rel='noopener noreferrer';
    const term=create('dt');term.append(source);parts.append(term,create('dd',text));
   }
   section.append(parts);
  }
  const finality=envelope.current_duality_finality;
  if(row.id==='unique:duality:regular'&&row.name==='Duality'&&row.slot==='Warstaff'&&
     profile.base==='Warding Quarterstaff'&&profile.primary_source==='https://vaal.tools/uniques/duality/'&&
     profile.native.includes('Gain Finality for 0.5 seconds per Combo expended when using Skills')&&
     finality?.final_strike_increased_crit===100&&finality.source==='https://vaal.tools/mechanics/finality/'&&
     finality.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L1516-L1518'){
   const note=create('p');note.dataset.itemDualityFinality='';
   const source=create('a','Finality definition ↗');source.href=finality.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','While Finality is active: '),
    'Final Strikes get 100% increased Critical Hit Chance. Strike skills skip to their Final Strike if they have one, but skills cannot gain Combo. ',source);
   section.append(note);
  }
  const gloom=envelope.current_dreamer_gloom_shrine;
  if(row.id==='unique:palm-of-the-dreamer:regular'&&row.name==='Palm of the Dreamer'&&row.slot==='Sceptre'&&
     profile.base==='Shrine Sceptre'&&record.current_item_reference?.item_id===374&&
     record.change_source==='ggg-100-sceptre-palm-of-the-dreamer'&&profile.native.includes('Dreaming Gloom Shrine')&&
     gloom?.slain_enemy_max_life_percent===25&&gloom.source==='https://vaal.tools/mechanics/dreaming_gloom_shrine/'&&
     gloom.corroboration==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L4556-L4558'){
   const note=create('p');note.dataset.itemDreamerGloomShrine='';
   const source=create('a','Dreaming Gloom Shrine definition ↗');source.href=gloom.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','What the shrine effect does: '),
    'Slain enemies explode for Chaos damage equal to 25% of their maximum Life. ',source);
   section.append(note);
  }
  list(profile.conditional_grants||[],'Conditional skills','itemWeaponConditional');
  let byCopy=profile.by_copy||[];
  if(row.id==='unique:sunsplinter:regular'&&profile.name==='Sunsplinter'&&profile.base==='Array Buckler'&&
     profile.build==='1.0.0b'&&record.change_source==='ggg-1-0-dec11:unique:sunsplinter:regular'&&
     profile.primary_source==='https://vaal.tools/uniques/sunsplinter/'&&
     envelope.before_comparisons?.rows?.some(f=>isFormerSunsplinterDistribution(record,envelope.before_comparisons,f))){
   byCopy=byCopy.map(line=>line==='Fire, Cold and Lightning Skill levels receive +1, +1 and +2, one value per element.'?
     'Fire, Cold and Lightning Skills receive +2/+1/+1 levels at random, one bonus per element.':line);
  }
  list(byCopy,'Varies by copy','itemWeaponByCopy');
  const branches=envelope.current_unborn_grant_branches;
  const sixHis=['His Dark Horizon','His Foul Emergence','His Grave Command','His Scattering Calamity','His Vile Intrusion','His Winnowing Flame'];
  if(row.id==='unique:the-unborn-lich:regular'&&row.name==='The Unborn Lich'&&row.slot==='Staff'&&
     profile.base==='Ravenous Staff'&&profile.grants.includes('Feast of Flesh')&&
     record.change_source==='ggg-100-unique-the-unborn-lich'&&
     branches?.source==='https://vaal.tools/uniques/the_unborn_lich/'&&
     branches.corroboration==='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/staff.lua#L204-L234'&&
     Array.isArray(branches.skills)&&branches.skills.length===sixHis.length&&branches.skills.every((x,i)=>x===sixHis[i])){
   const disclosure=create('details');disclosure.dataset.itemUnbornSkillBranches='';
   const ul=create('ul');for(const skill of branches.skills)ul.append(create('li',skill));
   const proof=create('p');
   for(const [label,url] of [['Vaal item variants ↗',branches.source],['Path of Building item variants ↗',branches.corroboration]]){
    const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    if(proof.childNodes.length)proof.append(' · ');
    proof.append(a);
   }
   disclosure.append(create('summary','See the six possible His skills'),ul,proof);
   section.append(disclosure);
  }

  list(profile.role_held||[],'Other current modifiers','itemWeaponOther');
  if(/^https:\/\/poe2db\.tw\/us\/[A-Za-z0-9_]+$/.test(profile.secondary_source||'')){
   // These exact launch-name aliases already carried a links-only art credit before
   // the native tooltip replaced their selected-stat section. Reuse its comparison link.
   const art={
    'unique:ancestral-commander:regular':['Ancestral Commander','Ancestral Arbalest','Piercing Crossbow','Crossbow','ancestral_arbalest','Ancestral_Arbalest'],
    'unique:conqueror-s-demand:regular':["Conqueror's Demand","Pale Sovereign's Demand",'Diamond','Jewel','pale_sovereign_s_demand','Pale_Sovereigns_Demand'],
    'unique:ervig-s-ruin:regular':["Ervig's Ruin","Ervig's Cane",'Druidic Staff','Staff','ervig_s_cane','Ervigs_Cane']
   }[row.id];
   const credited=art&&!envelope.unique_art&&envelope.id===row.id&&record.name===row.name&&record.slot===row.slot&&
    record.change_source==='ggg-100-unique-name-only-'+row.id.split(':')[1]&&
    row.name===art[0]&&profile.source_name===art[1]&&profile.base===art[2]&&row.slot===art[3]&&
    profile.primary_source==='https://vaal.tools/uniques/'+art[4]+'/'&&profile.secondary_source==='https://poe2db.tw/us/'+art[5];
   const fallback=create('a',credited?'Stats and artwork on PoE2DB ↗':'Compare on PoE2DB ↗');
   fallback.href=profile.secondary_source;fallback.target='_blank';fallback.rel='noopener noreferrer';
   const reference=create('p');
   if(credited){
    reference.dataset.itemIconLinks='';fallback.dataset.uniqueArtworkReference='';
   }
   reference.append(fallback);section.append(reference);
  }
  return section;
 }
 function currentNamedBeltSlots(envelope,row){
  const p=envelope.current_accessory_base,s=p?.slotRule,profile=envelope.current_projected_tooltip,record=envelope.record;
  const patch='https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts';
  if(envelope.id!==row.id||row.historical_identity||row.slot!=='Belt'||row.kind!=='unique'||row.variant!=='regular'||
     record.name!==row.name||record.slot!==row.slot||record.kind!==row.kind||record.variant!==row.variant)return null;
  if(s&&p.name===row.name&&p.slot===row.slot&&s.modId===1756&&s.current?.join(',')==='1,2'&&
     s.source===p.source&&/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(s.source)&&s.patch===patch)return s;
  if(row.id==='unique:meginord-s-girdle:regular'&&row.name==="Meginord's Girdle"&&
     record.change_source==='ggg-1-0-meginord-s-girdle'&&record.fields?.base_name?.status==='unpublished'&&
     record.item_card_reference==='https://poe2db.tw/us/Meginords_Girdle'&&!p&&!profile&&
     envelope.current_unique_facts?.filter(f=>f.scope==='base_implicit'&&f.kind==='range'&&
      f.text==='(30–40)% increased Life Recovery from Flasks'&&f.current_source===record.item_card_reference).length===1){
   // Named Unique #180 on exact Rawhide #2640: the current raw modifier is 1756.
   return {source:'https://vaal.tools/uniques/meginord_s_girdle/',patch,current:[1,2],modId:1756,namedItemId:180,baseItemId:2640};
  }
  // Eight separately checked named v1.0.0b mod-1756 records; not a rule for other Uniques or their bases.
  const named={
   'unique:coward-s-legacy:regular':["Coward's Legacy",'Mail Belt','coward_s_legacy',188,2646],
   'unique:ryslatha-s-coil:regular':["Ryslatha's Coil",'Ornate Belt','ryslatha_s_coil',187,2645],
   'unique:siegebreaker:regular':['Siegebreaker','Ornate Belt','siegebreaker',500,2645],
   'unique:belmund-s-bandolier:regular':["Belmund's Bandolier",'Loaded Belt','belmund_s_bandolier',451,2655],
   'unique:solerai-s-radiance:regular':["Solerai's Radiance",'Plate Belt','solerai_s_radiance',508,2644],
   'unique:midnight-braid:regular':['Midnight Braid','Linen Belt','midnight_braid',181,2641],
   'unique:keelhaul:regular':['Keelhaul','Linen Belt','keelhaul',182,2641],
   'unique:umbilicus-immortalis:regular':['Umbilicus Immortalis','Rawhide Belt','umbilicus_immortalis',382,2640]
  }[row.id];
  if(!named||!profile||row.name!==named[0]||profile.name!==row.name||(profile.source_name&&profile.source_name!==row.name)||
     profile.slot!=='Belt'||profile.kind!=='unique'||profile.variant!=='regular'||profile.build!=='1.0.0b'||profile.base!==named[1]||
     profile.profile_kind!=='accessory'||profile.preserved_change_source!==(record.change_source||null)||
     profile.implicits.some(line=>/Charm Slots?/i.test(line)))return null;
  const source='https://vaal.tools/uniques/'+named[2]+'/';
  if(profile.primary_source!==source||(p&&(p.source!==source||p.name!==row.name||p.base!==profile.base)))return null;
  return {source,patch,current:[1,2],modId:1756,namedItemId:named[3],baseItemId:named[4]};
 }
 function renderNamedBeltSlotRule(body,rule,row,pane){
  const text=create('p','Built-in Charm Slots: 1–2. ');text.dataset.currentNamedBeltSlots='';
  if(rule.namedItemId){
   text.dataset.namedBeltItemId=String(rule.namedItemId);text.dataset.namedBeltBaseId=String(rule.baseItemId);
  }
  const link=(label,href)=>{const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
  if(![...body.querySelectorAll('a')].some(a=>a.href===rule.source))
   text.append(link('Named item data ↗',rule.source),' · ');
  text.append(link('1.0 belt implicit change ↗',rule.patch));
  const built=pane?.querySelector('[data-item-weapon-implicit]');
  if(built)built.after(text);
  else body.prepend(text);
 }
 function renderAccessoryBase(envelope,row,typed){
  const p=envelope.current_accessory_base;
  if(!p||envelope.id!==row.id||p.name!==row.name||p.slot!==row.slot||row.kind!=='unique'||row.variant!=='regular')return null;
  if(currentNamedBeltSlots(envelope,row)&&!p.observations.length&&!p.history.length)return null;
  const section=create('section');
  section.dataset.currentAccessoryBase='';
  if(!typed&&p.base&&!p.reuseCurrentNamedReference){
   const a=create('a','Vaal item data ↗');a.href=p.source;a.target='_blank';a.rel='noopener noreferrer';
   const line=create('p','Base: '+p.base+' · ');line.append(a);section.append(line);
  }
  if(p.observations.length){
   const dl=create('dl');
   for(const [label,value,source,sourceLabel] of p.observations){
    const voices=row.id==='unique:voices:regular'&&row.name==='Voices'&&row.slot==='Jewel'&&!row.historical_identity&&
     p.base==='Sapphire'&&p.source==='https://vaal.tools/uniques/voices/'&&
     label==='Sinister Jewel Sockets'&&source==='https://poe2db.tw/us/Sinister_Jewel_Sockets'&&
     value==='You can’t put Unique Jewels in them. Jewel Socket effect modifiers and jewel radius effects don’t apply.';
    const detail=create('dd',voices?'Look for these sockets on the left edge of your character portrait in the passive tree. '+value:value);
    if(source&&sourceLabel){
     const link=create('a',sourceLabel);
     link.href=source;link.target='_blank';link.rel='noopener noreferrer';
     detail.append(' ',link);
    }
    dl.append(create('dt',label),detail);
   }
   section.append(dl);
  }
  if(p.history.length){
   const details=create('details');details.dataset.accessoryEarlierPatch='';
   details.append(create('summary','Earlier patch changes'));
   for(const {version,source,change} of p.history){
    const line=create('p',change+' ');
    const link=create('a','GGG '+version+' notes ↗');link.href=source;link.target='_blank';link.rel='noopener noreferrer';
    line.prepend(link,' · ');details.append(line);
   }
   section.append(details);
  }
  return section.childNodes.length?section:null;
 }
 function renderNamedAmuletSkillPayoff(envelope,row){
  const r=envelope.record,a=envelope.current_accessory_base,u=envelope.current_unique_profile;
  if(envelope.id!==row.id||r.name!==row.name||row.kind!=='unique'||r.kind!=='unique'||row.slot!=='Amulet'||r.slot!==row.slot||
     row.variant!=='regular'||r.variant!==row.variant||row.historical_identity||r.renamed_to)return null;
  let title,copy,links;
  if(row.id==='unique:eventide-petals:regular'&&row.name==='Eventide Petals'&&a?.base==='Veridical Chain'&&
     a.source==='https://vaal.tools/uniques/eventide_petals/'&&envelope.reviewed?.some(([key,name,src])=>
     key==='Granted skill (built-in)'&&name==='Midnight Zenith'&&src==='https://poe2db.tw/us/Eventide_Petals')){
   title='Midnight Zenith';
   copy='While active, critical hits with your other skills grant Arctic Petals when they kill an enemy or hit a Rare or Unique enemy. Midnight Zenith can’t generate its own Petals. It spends 10 to create 5 Ice Crystals near the last target when able. Crystals last 10 seconds, with a base limit of 10.';
   links=[['Exact skill ↗','https://vaal.tools/skills/midnight_zenith/'],['Second skill reference ↗','https://poe2k.com/db/gems/spirit/midnight-zenith']];
  }else if(row.id==='unique:choir-of-the-storm:regular'&&row.name==='Choir of the Storm'&&u?.base==='Jade Amulet'&&
     u.unique_id===256&&u.pob_file==='amulet.lua'&&u.stats.some(([kind,text,line])=>
       kind==='fixed_effect'&&line===66&&text==='Trigger Lightning Bolt Skill on Critical Hit')){
   title='Triggered Lightning Bolt';
   copy='The amulet’s Lightning Bolt has a 0.5-second base cooldown and five cooldown uses.';
   links=[['Exact skill variant ↗','https://poe2k.com/db/gems/skills/lightning-bolt-unique-breach-lightning-bolt'],
    ['GGG 0.4.0 notes ↗','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Choir%20of%20the%20Storm%27s%20Lightning%20Bolt%20skill']];
  }else return null;
  const section=create('section'),text=create('p',copy+' ');section.dataset.namedAmuletSkillPayoff='';
  for(const [label,url] of links){
   const link=create('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';text.append(link,' ');
  }
  section.append(create('h4',title),text);
  if(row.id==='unique:eventide-petals:regular'){
   const range=create('p','The 1.0.0c item data lists Midnight Zenith at levels 1–20. That range isn’t the level of a specific copy or the level needed to equip the amulet. ');
   const source=create('a','Vaal Tools item data ↗');source.href=a.source;source.target='_blank';source.rel='noopener noreferrer';
   range.dataset.eventideItemGrantRange='';range.append(source);section.append(range);
  }
  return section;
 }
 function renderNamedAmuletKeyword(envelope,row){
  const k=envelope.current_named_amulet_keyword,r=envelope.record;
  const sight=row.id==='unique:hinekora-s-sight:regular';
  const feral=['unique:nighthowl:regular','unique:dreadroar:regular','unique:fellflight:regular'].includes(row.id);
  if(!k||(!sight&&!feral)||r.name!==row.name||k.name!==row.name||row.slot!=='Amulet'||r.slot!==row.slot||
     row.kind!=='unique'||r.kind!==row.kind||row.variant!=='regular'||r.variant!==row.variant||
     row.historical_identity||envelope.id!==row.id||k.role!==(sight?'inevitable_attack_crits':'feral'))return null;
  const supported=sight?['https://poe2db.tw/us/Hinekoras_Sight','https://vaal.tools/mechanics/inevitable_critical_hits/','https://vaal.tools/uniques/hinekora_s_sight/']:
   ['https://poe2db.tw/us/Feral','https://vaal.tools/mechanics/feral/'];
  if(k.sources?.length!==supported.length||k.sources.some((url,i)=>url!==supported[i]))return null;
  const section=create('section'),line=create('p',k.summary),links=create('p');
  section.dataset.currentNamedAmuletKeyword=k.role;
  for(const [title,url] of [['PoE2DB ↗',supported[0]],['Vaal Tools ↗',supported[1]]]){
   const link=create('a',title);link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   if(links.children.length)links.append(' · ');links.append(link);
  }
  section.append(create('h4',k.label),line,links);
  return section;
 }
 const patch100cCurrencyNames={
  'currency:crimson-copper:regular':['Crimson Copper','Sanguar Resin'],
  'currency:crimson-leather:regular':['Crimson Leather','Sanguar Thread'],
  'currency:crimson-silver:regular':['Crimson Silver','Sanguar Oil'],
 };
 function announcedCurrencyName100c(row){
  const pair=Object.hasOwn(patch100cCurrencyNames,row.id)&&patch100cCurrencyNames[row.id];
  return pair&&row.name===pair[0]&&row.kind==='currency'&&row.slot==='Stackable Currency'&&row.variant==='regular'&&!row.historical_identity&&!row.renamed_to?pair[1]:'';
 }
 function exactCurrentAtsak(envelope,row){
  const r=envelope?.record,p=envelope?.current_unique_profile,w=envelope?.current_atsak_poison,e=envelope?.named_armour_equip;
  return envelope?.id===row.id&&row.id==='unique:atsak-s-sight:regular'&&
   [row,r].every(x=>x?.kind==='unique'&&x.variant==='regular'&&x.slot==='Helmet'&&x.name==="Atsak's Sight")&&!row.historical_identity&&
   p?.unique_id===74&&p.base==='Veiled Mask'&&p.pob_file==='helmet.lua'&&p.base_metadata==='Metadata/Items/Armours/Helmets/FourHelmetDexInt4'&&
   e?.base===p.base&&e.equip?.level===28&&e.equip.dexterity===23&&e.equip.intelligence===23&&
   w?.build==='1.0.0c'&&w.unique_id===74&&w.base_id===2435&&w.current==='Ambushing Hits inflict Poison'&&
   w.source==='https://vaal.tools/uniques/atsak_s_sight/'&&w.source===e.source&&w.official==='https://pathofexile2.com/community/post/12865'&&
   JSON.stringify(w.replaces)===JSON.stringify(['fixed_effect','Critical Hits Poison the enemy',485])&&
   p.stats.filter(line=>JSON.stringify(line)===JSON.stringify(w.replaces)).length===1?w:null;
 }
 function renderAnnouncedItemPatch100c(envelope,row){
  const item=envelope.record;
  if(envelope.id!==row.id||!item||row.variant!=='regular'||row.historical_identity||
   !['name','slot','kind','variant'].every(k=>item[k]===row[k]))return null;
  // A current indexed card can retain a separate, same-name Older source.
  const older=item.identity_evidence;
  if(older&&(older.archive_name!==row.name||older.version!=='0.5.5'||
   !['historical','discontinued_historical'].includes(older.status)))return null;
  const currency=announcedCurrencyName100c(row);
  const named={
   'unique:igniferis:regular':['Igniferis','Amulet','Every 4 seconds, recover 4 Life per 0.5 Life Recovery per second from Regeneration. This affects existing copies. Warmth Quality gives the aura 0–10% increased Recoup speed, not more Recoup.'],
   'unique:atsak-s-sight:regular':["Atsak's Sight",'Helmet','Ambushing Hits inflict Poison instead of Critical Hits.'],
   'unique:thunderstep:regular':['Thunderstep','Boots','GGG fixed a bug that prevented these boots from dropping. The notes do not name a drop location.'],
   'unique:grip-of-kulemak:regular':['Grip of Kulemak','Ring','GGG fixed a bug that let this ring roll a Volatility-related modifier.'],
   'unique:solerai-s-radiance:regular':["Solerai's Radiance",'Belt','Blazing Glare no longer deals the same damage at all skill levels. GGG did not give replacement damage values.'],
   'unique:makoto:regular':['Makoto','Two Hand Sword','Perfect Draw Quality gives 0–20% increased Cooldown Recovery Rate. The Perfect Dash size mismatch and problem hitting enemies are separate fixes.'],
   'unique:agnar:regular':['Agnar','Two Hand Sword','Fangs of Agnar aftershocks no longer take their direction from the player’s current rotation.'],
   'unique:conqueror-s-demand:regular':["Conqueror's Demand",'Jewel','On Pale Sovereign’s Demand, Rage on Hit is fixed. Slow potency of Debuffs on You and Bleed Duration on You now have negative values; the notes give no ranges.'],
  };
  const exact=Object.hasOwn(named,row.id)&&named[row.id];
  if(!currency&&(!exact||row.kind!=='unique'||row.name!==exact[0]||row.slot!==exact[1]))return null;
  if(row.id==='unique:conqueror-s-demand:regular'){
   const profile=envelope.current_projected_tooltip;
   if(profile?.source_name!=="Pale Sovereign's Demand"||profile.base!=='Diamond'||
    profile.primary_source!=='https://vaal.tools/uniques/pale_sovereign_s_demand/'||
    profile.secondary_source!=='https://poe2db.tw/us/Pale_Sovereigns_Demand')return null;
  }
  const p=create('p'),label=create('strong','1.0.0c patch notes: ');
  const a=create('a','GGG’s patch notes ↗');a.href='https://pathofexile2.com/community/post/12865';a.target='_blank';a.rel='noopener noreferrer';
  p.dataset.itemPatchAnnouncement='1.0.0c';
  p.append(label,currency?'GGG renamed this currency to '+currency+'. ':exactCurrentAtsak(envelope,row)?'The Poison trigger changed in this patch (see Current stats). ':' '+exact[2]+' ',a);
  return p;
 }
 function exactPaleSovereignHotfix(row){
  return row.id==='unique:conqueror-s-demand:regular'&&row.name==="Conqueror's Demand"&&row.kind==='unique'&&row.slot==='Jewel'&&row.variant==='regular'&&
   !row.historical_identity&&!row.renamed_to&&!row.withdrawn_filter_notice&&!row.filter_statuses?.includes('removed');
 }
 function renderOfficialItemFollowup(envelope,row){
  const r=envelope.record;
  if(envelope.id!==row.id||row.variant!=='regular'||row.historical_identity||r?.renamed_to||
     !['name','slot','kind','variant'].every(k=>r?.[k]===row[k]))return null;
  if(exactPaleSovereignHotfix(row)){
   const p=envelope.current_projected_tooltip;
   if(p?.source_name!=="Pale Sovereign's Demand"||p.base!=='Diamond'||
      p.primary_source!=='https://vaal.tools/uniques/pale_sovereign_s_demand/'||
      p.secondary_source!=='https://poe2db.tw/us/Pale_Sovereigns_Demand')return null;
   const note=create('p');note.dataset.itemOfficialFollowup='24401';
   const link=create('a','GGG’s hotfix notes ↗');link.href='https://pathofexile2.com/community/post/24401';link.target='_blank';link.rel='noopener noreferrer';
   note.append(create('strong','1.0.1 Hotfix: '),'Pale Sovereign’s stats should now apply in all weapon sets. ',link);
   const affinityFix=create('p');affinityFix.dataset.itemOfficialFollowup='25208';
   const affinityLink=create('a','GGG’s Hotfix 3 notes ↗');affinityLink.href='https://pathofexile2.com/community/post/25208';affinityLink.target='_blank';affinityLink.rel='noopener noreferrer';
   affinityFix.append(create('strong','1.0.1 Hotfix 3: '),'Matching modifiers on equipped weapons should now count towards this jewel’s Affinities. ',affinityLink);
   const group=create('div');group.append(note,affinityFix);return group;
  }
  if(row.id==='unique:cradle-of-blood:regular'&&row.name==='Cradle of Blood'&&row.slot==='Flask'&&row.kind==='unique'){
   const exact=envelope.current_projected_tooltip;
   if(exact?.source_name!=='Cradle of Blood'||exact.base!=='Anemic Flask'||
      exact.primary_source!=='https://vaal.tools/uniques/cradle_of_blood/')return null;
   const p=create('p');p.dataset.itemOfficialFollowup='15301';
   const a=create('a','GGG’s hotfix notes ↗');a.href='https://pathofexile2.com/community/post/15301';a.target='_blank';a.rel='noopener noreferrer';
   p.append(create('strong','1.0.0c Hotfix 4: '),'You can use Cradle of Blood at most once per second. ',a);
   return p;
  }
  const proof={
   'unique:melting-maelstrom:regular':['Melting Maelstrom','Flask','unique','ggg-100-catalogue-documented-melting-maelstrom',
    '1.0.0c Hotfix 2','13417','Blocking no longer prevents this flask’s self-damage.'],
   'coin:prospero-s-coin:regular':["Prospero's Coin",'Coin','coin','ggg-100-prospero-s-coin-hotfix-7',
    '1.0.0c patch notes','12865','GGG corrected the Far Shot and Point Blank coin modifier names, fixed Intricate Sigils, and restored missing descriptions for Price of Power, Varashta’s Intuition, Force of Will, and The Lesser Harm.'],
  };
  const exact=Object.hasOwn(proof,row.id)&&proof[row.id];
  if(!exact||row.name!==exact[0]||row.slot!==exact[1]||row.kind!==exact[2]||
     r.change_source!==exact[3]||r.fields?.documented_update?.source!==exact[3]||
     envelope.sources?.[exact[3]]?.kind!=='official')return null;
  const p=create('p');p.dataset.itemOfficialFollowup=exact[5];
  const a=create('a','GGG’s patch notes ↗');
  a.href='https://pathofexile2.com/community/post/'+exact[5];a.target='_blank';a.rel='noopener noreferrer';
  p.append(create('strong',exact[4]+': '),exact[6]+' ',a);
  return p;
 }
 // Exact native base observations in 1.0.1, separate from official notes and ordinary/forged siblings.
 function renderSelectedNative101(envelope,row){
  const o=envelope.current_native_101,r=envelope.record;
  const expected={
   'base:enriched-crimson-amulet:regular':['Enriched Crimson Amulet','Amulet','regular',2622,'Amulets/FourAmuletVampire1','amulet_enriched_crimson_amulet',1713,'life_regeneration_percent_per_second',1.5,3],
   'base:enriched-bloodstone-amulet:regular':['Enriched Bloodstone Amulet','Amulet','regular',2623,'Amulets/FourAmuletVampire2','amulet_enriched_bloodstone_amulet',1714,'increased_maximum_life_percent',5,7],
   'base:exquisite-vest:runeforged':['Exquisite Vest','Body armour','runeforged',3114,'Armours/BodyArmours/FourBodyDex13Verisium','body_armour_runeforged_exquisite_vest',1809,'ignore_armour_movement_penalties']
  }[row.id];
  if(!expected||!o||envelope.id!==row.id||row.historical_identity||row.renamed_to||row.withdrawn_filter_notice||
     row.name!==expected[0]||row.slot!==expected[1]||row.variant!==expected[2]||row.kind!=='base'||
     !['name','kind','slot','variant'].every(k=>o[k]===r?.[k]&&r[k]===row[k])||
     o.version!=='1.0.1'||o.snapshot!=='320dfed2fa05'||o.base_id!==expected[3]||
     o.metadata_id!=='Metadata/Items/'+expected[4]||o.source!=='https://vaal.tools/items/'+expected[5]+'/'||
     o.implicit?.mod_id!==expected[6]||o.implicit?.effect!==expected[7])return null;
  const section=create('section');section.dataset.itemCurrentNative101='';
  const heading=create('h4','Built-in stats · 1.0.1');section.append(heading);
  if(expected.length===10){
   if(o.implicit.min!==expected[8]||o.implicit.max!==expected[9]||o.defences)return null;
   const range=expected[8]+'–'+expected[9]+'%';
   const copy=expected[7]==='life_regeneration_percent_per_second'?'Regenerates '+range+' of maximum Life every second.':range+' increased maximum Life.';
   section.append(create('p',copy));
  }else{
   if(o.defences?.runic_ward!==142||
      envelope.patch_delta_101?.version!=='1.0.1'||r.fields?.evasion?.value!==340)return null;
   section.append(create('p','142 base Runic Ward before quality and modifiers. Ignores movement penalties from armour.'));
  }
  const link=create('a','Vaal Tools · 1.0.1 base data ↗');
  link.href=o.source;link.target='_blank';link.rel='noopener noreferrer';section.append(link);
  return section;
 }
 function renderZerphi101(envelope,row){
  const o=envelope.current_zerphi_101,r=envelope.record;
  if(row.id!=='unique:zerphi-s-serape:regular'||envelope.id!==row.id||row.historical_identity||
     row.name!=="Zerphi's Serape"||row.kind!=='unique'||row.slot!=='Body armour'||row.variant!=='regular'||
     !o||!['name','kind','slot','variant'].every(k=>row[k]===o[k]&&r?.[k]===row[k])||
     r.change_source!=='ggg-100-unique-quantified-zerphi-s-serape'||o.version!=='1.0.1'||o.unique_id!==282||
     o.base_id!==2381||o.base_metadata!=='Metadata/Items/Armours/BodyArmours/FourBodyDexInt11'||o.implicit_mod_id!==1790||
     o.implicit!=='Gain 1 Tailwind when you enter Stealth.'||o.explicit!=='Lose 1% of maximum Life per second while you have a Soul.'||
     o.source!=='https://vaal.tools/uniques/zerphi_s_serape/'||o.corroboration!=='https://poe2db.tw/us/Zerphis_Serape')return null;
  const section=create('section');section.dataset.zerphi101='1.0.1';
  section.append(create('h4','1.0.1 item effects'),create('p',o.implicit),create('p',o.explicit));
  const links=create('p');
  for(const [label,url] of [['Vaal Tools · 1.0.1 item data ↗',o.source],['PoE2DB · item data ↗',o.corroboration]]){
   if(links.childNodes.length)links.append(' · ');
   const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  section.append(links);
  return section;
 }
 // Separate exact 1.0.1 observations, checked against two current community item pages.
 function renderSelectedNamed101(envelope,row){
  const o=envelope.current_named_observation_101,r=envelope.record;
  const pin={"unique:goldshaper:regular":["Goldshaper","One Hand Mace","Construct Hammer","https://poe2db.tw/us/Goldshaper","https://exilenexus.com/poe2/uniques/goldshaper",9,{"level":36,"str":65}],"unique:gatecrasher:regular":["Gatecrasher","Crossbow","Sturdy Crossbow","https://poe2db.tw/us/Gatecrasher","https://exilenexus.com/poe2/uniques/gatecrasher",6,{"level":10,"str":13,"dex":13}],"unique:zalatl-s-ire:regular":["Zalatl's Ire","Talisman","Condemned Talisman","https://poe2db.tw/us/Zalatls_Ire","https://exilenexus.com/poe2/uniques/zalatls-ire",8,{"level":61,"str":69,"int":49}],"unique:caged-mammoth:regular":["Caged Mammoth","Gloves","Titan Mitts","https://poe2db.tw/us/Caged_Mammoth","https://exilenexus.com/poe2/uniques/caged-mammoth",6,{"level":54,"str":67}]}[row.id];
  if(!pin||!o||envelope.id!==row.id||row.historical_identity||row.renamed_to||row.withdrawn_filter_notice||
     row.kind!=='unique'||row.variant!=='regular'||row.name!==pin[0]||row.slot!==pin[1]||o.base!==pin[2]||
     !['name','kind','slot','variant'].every(k=>o[k]===r?.[k]&&r[k]===row[k])||
     o.version!=='1.0.1'||r.item_card_reference!==pin[3]||o.db?.url!==pin[3]||o.nexus?.url!==pin[4]||
     !Array.isArray(o.lines)||o.lines.length!==pin[5]||!o.lines.every(t=>typeof t==='string'&&t.trim())||
     Object.keys(o.requirements||{}).length!==Object.keys(pin[6]).length||
     !Object.keys(pin[6]).every(k=>o.requirements[k]===pin[6][k])||typeof o.plain!=='string')return null;
  const transformed=row.id==='unique:caged-mammoth:regular';
  if(transformed?(!o.transformed||o.transformed.condition!=='Martial Artist · Way of the Stonefist'||
     o.transformed.passive_id!==39595||o.transformed.passive_source!=='https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json'||
     !Array.isArray(o.transformed.lines)||o.transformed.lines.length!==6||!o.transformed.lines.every(t=>typeof t==='string'&&t.trim())||
     o.raw_identity?.unique_id!==10041||o.raw_identity?.base_id!==2449||o.raw_identity?.base_armour!==137):o.transformed)return null;
  const section=create('section');section.dataset.itemCurrentNamed101='';
  const heading=create('h4','1.0.1 item stats · community data');
  const req=['Level '+pin[6].level,...['str','dex','int'].filter(k=>k in pin[6]).map(k=>pin[6][k]+' '+({str:'Str',dex:'Dex',int:'Int'})[k])].join(' · ');
  section.append(heading,create('p',pin[2]+' · Reported requirements: '+req));
  if(transformed)section.append(create('p','137 base Armour before quality and modifiers.'));
  const w=o.base_weapon_101;
  const basePin={"unique:gatecrasher:regular":[504,2234,"Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow3",11,25,690,500,750,null,"9d26d365d7caf13ac3d5fd8e6ba7510241eaed84d4a3643d8f3f2eef106f0dad","f3be0669b5dba33c1bb1c2c1e1f4d94e8aebcb249e3ae00d6d1c1e951ff92edc","https://vaal.tools/uniques/gatecrasher/"],"unique:zalatl-s-ire:regular":[493,2295,"Metadata/Items/Weapons/TwoHandWeapons/Talismans/Talisman13",63,106,870,900,null,12,"c13894a1a30396fb7ca39759b4798e45ef153a906b337100c1d0a0e422dc026a","a412eecf05371bfd0ad6f021b14014ad6586cd3b34158b8577f3c4147a8ac50d","https://vaal.tools/uniques/zalatl_s_ire/"],"unique:goldshaper:regular":[10042,2072,"Metadata/Items/Weapons/OneHandWeapons/OneHandMaces/FourOneHandMace8",37,45,769,500,null,13,"6dd35dfb5cb7c0f09a78af66e64f664f1e33d9766c253f43b829b7d6fcf5d847","84daf7c035e84b2225d1aacf496c24fe68da3852ed00b79efce2aa270fce4db4","https://vaal.tools/uniques/goldshaper/"]}[row.id];
  const exactGoldshaperRaw=row.id==='unique:goldshaper:regular'&&
    o.raw_identity?.unique_id===10042&&o.raw_identity?.base_id===2072&&o.raw_identity?.version==="1.0.1"&&o.raw_identity?.named_req_level===36&&o.raw_identity?.base_req_level===0&&o.raw_identity?.base_req_str===65&&o.raw_identity?.base_drop_level===36&&o.raw_identity?.metadata==="Metadata/Items/Weapons/OneHandWeapons/OneHandMaces/FourOneHandMace8"&&o.raw_identity?.url==="https://vaal.tools/uniques/goldshaper/"&&o.raw_identity?.sha256==="6dd35dfb5cb7c0f09a78af66e64f664f1e33d9766c253f43b829b7d6fcf5d847"&&o.raw_identity?.bundle_sha256==="768fe38667c16ec49a4aa3d6903e93f0c67e06abdd77cece69a2e681d973f6d2"&&
    w?.base_corroboration==='https://poe2db.tw/us/Construct_Hammer'&&w.base_corroboration_sha256==='b10b2d78107f1277ae7c8fdb6e404669e6ac51a56416ac48b06b0d7cc182a959'&&
    w.nexus_corroboration===pin[4]&&w.nexus_corroboration_sha256==='a8d6a2984c8f5658a4d4bfc0def2f765651e9d176dcab40729d20105e2213054';
  if(basePin&&w&&o.raw_identity?.unique_id===basePin[0]&&o.raw_identity?.url===basePin[11]&&(row.id==='unique:goldshaper:regular'?exactGoldshaperRaw:o.raw_identity?.snapshot==='320dfed2fa05')&&w.corroboration===pin[3]&&w.source_scope==='1.0.1 exact named raw weapon_type, regular base only'&&
     JSON.stringify([w.unique_id,w.base_id,w.metadata,...(Array.isArray(w.physical)?w.physical:[]),w.attack_time_ms,w.critical_hundredths,w.reload_time_ms??null,w.weapon_range_dm??null,w.raw_sha256,w.db_sha256,w.source])===JSON.stringify(basePin)){
   const stats=create('div');stats.dataset.itemNamed101BaseWeapon='';stats.dataset.uniqueId=String(w.unique_id);stats.dataset.baseId=String(w.base_id);
   stats.append(create('h5','Base weapon stats before quality and modifiers'),create('p',['Physical damage: '+w.physical.join('–'),'Attack time: '+w.attack_time_ms/1000+' s','Critical hit chance: '+w.critical_hundredths/100+'%',...(w.reload_time_ms!=null?['Reload time: '+w.reload_time_ms/1000+' s']:[]),...(w.weapon_range_dm!=null?['Weapon range: '+w.weapon_range_dm/10+' m']:[])].join(' · ')));
   const a=create('a','Vaal Tools · regular base data ↗');a.href=w.source;a.target='_blank';a.rel='noopener noreferrer';stats.append(a);
   if(exactGoldshaperRaw){const base=create('a','PoE2DB · Construct Hammer base ↗');base.href=w.base_corroboration;base.target='_blank';base.rel='noopener noreferrer';stats.append(' · ',base);}
   section.append(stats);
  }
  const list=create('ul');list.className='cheat-list';list.dataset.itemNamed101Regular='';
  const storm=o.stormhunt_101;
  const exactStormhunt=row.id==='unique:zalatl-s-ire:regular'&&o.raw_identity?.unique_id===493&&o.raw_identity?.snapshot==='320dfed2fa05'&&o.raw_identity?.url==='https://vaal.tools/uniques/zalatl_s_ire/'&&w?.unique_id===493&&w?.base_id===2295&&o.lines[0]==='Grants Stormhunt.'&&storm?.unique_id===493&&storm.base_id===2295&&storm.version==='1.0.1'&&storm.skill==='Stormhunt'&&storm.gem_id===419&&storm.skill_base_id===4044&&storm.granted_effect_id===372&&storm.active_skill_id===764&&storm.source==='https://vaal.tools/skills/stormhunt/'&&storm.corroboration==='https://poe2db.tw/us/Stormhunt';
  for(const [i,line] of o.lines.entries()){
   if(exactStormhunt&&i===0){const li=create('li');const link=create('a','Stormhunt');link.href=storm.corroboration;link.target='_blank';link.rel='noopener noreferrer';li.append('Grants ',link,'.');list.append(li);}
   else list.append(create('li',line));
  }
  section.append(list,create('p',o.plain));
  if(exactStormhunt){const note=create('p',"Channel and release with Perfect Timing to create a Stormshroud where you land. Miss the timing and Stormhunt goes on cooldown.");note.dataset.itemNamed101Stormhunt='';const link=create('a','Vaal Tools · skill data ↗');link.href=storm.source;link.target='_blank';link.rel='noopener noreferrer';note.append(' ',link);section.append(note);}
  if(transformed){
   const block=create('div');block.dataset.itemNamed101Transformed='';
   block.append(create('h5',o.transformed.condition),create('p','With Way of the Stonefist, the gloves become Fists of Stone while equipped. These six modifiers replace the regular ones above.'));
   const lines=create('ul');lines.className='cheat-list';
   for(const line of o.transformed.lines)lines.append(create('li',line));
   block.append(lines);
   const link=create('a','GGG passive tree ↗');link.href=o.transformed.passive_source;link.target='_blank';link.rel='noopener noreferrer';
   block.append(link);section.append(block);
  }
  const links=create('p');
  for(const [label,url] of [['PoE2DB · item stats ↗',pin[3]],['Exile Nexus · item stats ↗',pin[4]],...(transformed?[['Vaal Tools · regular data ↗','https://vaal.tools/uniques/caged_mammoth_10041/']]:[])]){
   if(links.childNodes.length)links.append(' · ');
   const link=create('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';links.append(link);
  }
  section.append(links);return section;
 }
 const namedRuneforgedWeapon101=Object.freeze({
   "unique:redbeak:regular": {
    "name": "Redbeak",
    "slot": "One Hand Sword",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/redbeak/",
     "source_sha256": "c81713938967a8ecf44775c6c19df9b8bdaf83f6c05c79f6f6b2cc988645adb5",
     "source_name": "Redbeak",
     "unique_id": 464,
     "craft_id": 539,
     "variant": "runeforged",
     "plain_base_id": 1970,
     "plain_base_name": "Shortsword",
     "plain_metadata_id": "Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword1",
     "base_id": 3667,
     "base_name": "Runeforged Shortsword",
     "metadata_id": "Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSwordVerisium1a",
     "plain_weapon": {
      "damage_min": 6,
      "damage_max": 9,
      "crit_chance_raw": 500
     },
     "weapon": {
      "damage_min": 74,
      "damage_max": 110,
      "crit_chance_raw": 500
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 340,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5198,
       "qty": 1,
       "name": "Medved's Crest of the Circle",
       "sha256": "60d7e70d0c8cf26b60f3537c77035f90131743b5219e843bb16d418c515111d4",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique1",
       "source": "https://vaal.tools/items/stackable_currency_medved_s_crest_of_the_circle/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:blue-tongue:regular": {
    "name": "Blue Tongue",
    "slot": "One Hand Sword",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/bluetongue/",
     "source_sha256": "fb21889512022220e0bc48e78dd26d5db559a2ac5a37381f8bcc253bb201ab93",
     "source_name": "Bluetongue",
     "unique_id": 465,
     "craft_id": 540,
     "variant": "runeforged",
     "plain_base_id": 1970,
     "plain_base_name": "Shortsword",
     "plain_metadata_id": "Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword1",
     "base_id": 3668,
     "base_name": "Runeforged Shortsword",
     "metadata_id": "Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSwordVerisium1b",
     "plain_weapon": {
      "damage_min": 6,
      "damage_max": 9,
      "crit_chance_raw": 500
     },
     "weapon": {
      "damage_min": 47,
      "damage_max": 71,
      "crit_chance_raw": 800
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 310,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5198,
       "qty": 1,
       "name": "Medved's Crest of the Circle",
       "sha256": "60d7e70d0c8cf26b60f3537c77035f90131743b5219e843bb16d418c515111d4",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique1",
       "source": "https://vaal.tools/items/stackable_currency_medved_s_crest_of_the_circle/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:greentusk:regular": {
    "name": "Greentusk",
    "slot": "One Hand Sword",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/greentusk/",
     "source_sha256": "0b89aec0a9c6febf99dc3d78765fedb2e6fe4de494660f5439a0b1c9db0b7412",
     "source_name": "Greentusk",
     "unique_id": 466,
     "craft_id": 541,
     "variant": "runeforged",
     "plain_base_id": 1972,
     "plain_base_name": "Sanctuary Sword",
     "plain_metadata_id": "Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword3",
     "base_id": 3669,
     "base_name": "Runeforged Sanctuary Sword",
     "metadata_id": "Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSwordVerisium3",
     "plain_weapon": {
      "damage_min": 10,
      "damage_max": 17,
      "crit_chance_raw": 500
     },
     "weapon": {
      "damage_min": 57,
      "damage_max": 95,
      "crit_chance_raw": 500
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 1720,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5200,
       "qty": 1,
       "name": "Uhtred's Crest of the Chalice",
       "sha256": "1bf24009e7a856606933662849bd88957dfcf1eb786700161ad90562c96ac8ea",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique3",
       "source": "https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:edge-of-confluence:regular": {
    "name": "Edge of Confluence",
    "slot": "Two Hand Sword",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/edge_of_confluence/",
     "source_sha256": "2c0d6f2b1da94c0b0051d4f0c8f362f592988fc1599d4927d4c92a3a79213a06",
     "source_name": "Edge of Confluence",
     "unique_id": 502,
     "craft_id": 479,
     "variant": "runeforged",
     "plain_base_id": 1999,
     "plain_base_name": "Arced Blade",
     "plain_metadata_id": "Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/FourTwoHandSword6",
     "base_id": 3575,
     "base_name": "Runeforged Arced Blade",
     "metadata_id": "Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/FourTwoHandSwordVerisium6b",
     "plain_weapon": {
      "damage_min": 30,
      "damage_max": 55,
      "crit_chance_raw": 500
     },
     "weapon": {
      "damage_min": 46,
      "damage_max": 85,
      "crit_chance_raw": 1000
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 2500,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5200,
       "qty": 1,
       "name": "Uhtred's Crest of the Chalice",
       "sha256": "1bf24009e7a856606933662849bd88957dfcf1eb786700161ad90562c96ac8ea",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique3",
       "source": "https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:seske-s-spoon:regular": {
    "name": "Seske's Spoon",
    "slot": "Dagger",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/seske_s_spoon/",
     "source_sha256": "619258b605728c2f7ed4558fafaf3bea75d27220508e1d7bf7a59d1b85768d41",
     "source_name": "Seske's Spoon",
     "unique_id": 513,
     "craft_id": 543,
     "variant": "runeforged",
     "plain_base_id": 2125,
     "plain_base_name": "Crone Knife",
     "plain_metadata_id": "Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger2",
     "base_id": 3671,
     "base_name": "Runeforged Crone Knife",
     "metadata_id": "Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDaggerVerisium2",
     "plain_weapon": {
      "damage_min": 6,
      "damage_max": 13,
      "crit_chance_raw": 1700
     },
     "weapon": {
      "damage_min": 27,
      "damage_max": 55,
      "crit_chance_raw": 1700
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 450,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5199,
       "qty": 1,
       "name": "Vorana's Crest of the Scythe",
       "sha256": "6b47847224ec5a89bfdd67ac4831edaa0e50d2cfb8b07b81d4fd93aaf8fd637a",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique2",
       "source": "https://vaal.tools/items/stackable_currency_vorana_s_crest_of_the_scythe/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:viper-s-pledge:regular": {
    "name": "Viper's Pledge",
    "slot": "Dagger",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/viper_s_pledge/",
     "source_sha256": "3c7f41118b810a5cfaa85784fa53129c7196dfa8e6d724d08019e54c86f227dd",
     "source_name": "Viper's Pledge",
     "unique_id": 472,
     "craft_id": 544,
     "variant": "runeforged",
     "plain_base_id": 2131,
     "plain_base_name": "Bloodletting Dagger",
     "plain_metadata_id": "Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger8",
     "base_id": 3672,
     "base_name": "Runeforged Bloodletting Dagger",
     "metadata_id": "Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDaggerVerisium8",
     "plain_weapon": {
      "damage_min": 13,
      "damage_max": 34,
      "crit_chance_raw": 1500
     },
     "weapon": {
      "damage_min": 20,
      "damage_max": 53,
      "crit_chance_raw": 1600
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 820,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5199,
       "qty": 1,
       "name": "Vorana's Crest of the Scythe",
       "sha256": "6b47847224ec5a89bfdd67ac4831edaa0e50d2cfb8b07b81d4fd93aaf8fd637a",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique2",
       "source": "https://vaal.tools/items/stackable_currency_vorana_s_crest_of_the_scythe/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:winter-s-bite:regular": {
    "name": "Winter's Bite",
    "slot": "Dagger",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/winter_s_bite/",
     "source_sha256": "237422c847e360b08676a7debebf93cd66e3781ba23630cf48442d0d36a11efc",
     "source_name": "Winter's Bite",
     "unique_id": 471,
     "craft_id": 542,
     "variant": "runeforged",
     "plain_base_id": 2124,
     "plain_base_name": "Glass Shank",
     "plain_metadata_id": "Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger1",
     "base_id": 3670,
     "base_name": "Runeforged Glass Shank",
     "metadata_id": "Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDaggerVerisium1",
     "plain_weapon": {
      "damage_min": 4,
      "damage_max": 7,
      "crit_chance_raw": 1500
     },
     "weapon": {
      "damage_min": 30,
      "damage_max": 56,
      "crit_chance_raw": 1500
     },
     "ingredients": [
      {
       "id": 5193,
       "qty": 3000,
       "name": "Verisium",
       "sha256": "412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal1",
       "source": "https://vaal.tools/items/stackable_currency_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5201,
       "qty": 1,
       "name": "Olroth's Crest of the Sun",
       "sha256": "b538ae9288be2c559cd2226dc5f646755a3cf5318f6cb0287722276f25fa337c",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique4",
       "source": "https://vaal.tools/items/stackable_currency_olroth_s_crest_of_the_sun/",
       "build": "1.0.1"
      }
     ]
    }
   },
   "unique:ancestral-commander:regular": {
    "name": "Ancestral Commander",
    "slot": "Crossbow",
    "witness": {
     "build": "1.0.1",
     "source": "https://vaal.tools/uniques/ancestral_arbalest/",
     "source_sha256": "f56e4246943f0162086b180fedb585e259b04de9c6297fa1803c46c9476aed9c",
     "source_name": "Ancestral Arbalest",
     "unique_id": 476,
     "craft_id": 532,
     "variant": "runeforged",
     "plain_base_id": 2241,
     "plain_base_name": "Piercing Crossbow",
     "plain_metadata_id": "Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow10",
     "base_id": 3628,
     "base_name": "Runeforged Piercing Crossbow",
     "metadata_id": "Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbowVerisium10",
     "plain_weapon": {
      "damage_min": 17,
      "damage_max": 78,
      "crit_chance_raw": 850
     },
     "weapon": {
      "damage_min": 27,
      "damage_max": 129,
      "crit_chance_raw": 1200
     },
     "ingredients": [
      {
       "id": 5194,
       "qty": 15,
       "name": "Exceptional Verisium",
       "sha256": "74dfdf7e9a6d17e4ca341331b3269aa114f98a93aff8ebec539ae5ae8d35d0b2",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetal2",
       "source": "https://vaal.tools/items/stackable_currency_exceptional_verisium/",
       "build": "1.0.1"
      },
      {
       "id": 5200,
       "qty": 1,
       "name": "Uhtred's Crest of the Chalice",
       "sha256": "1bf24009e7a856606933662849bd88957dfcf1eb786700161ad90562c96ac8ea",
       "metadata_id": "Metadata/Items/Currency/CurrencyVerisiumMetalUnique3",
       "source": "https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/",
       "build": "1.0.1"
      }
     ]
    }
   }
  });
 // Exact 1.0.1 utility item observations. These are item-page values, not a raw export or acquisition assertion.
 function renderSelectedUtility101(envelope,row){
  const pins={"socketable:bat-idol:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","kind":"socketable","name":"Bat Idol","slot":"Idol","variant":"regular","metadata_id":"Metadata/Items/SoulCores/IdolBat","official_source":"ggg-101-bat-idol","source":"https://vaal.tools/currency/bat_idol/","source_sha256":"cbfd6a071c602b19a5e3c86d367aeb702d0ead6f6233199eeff2edcbbc6e6e6f","corroboration":"https://poe2db.tw/us/Bat_Idol","corroboration_sha256":"0538ef4d166c743cdc66ca57249995a536b31ba8a6479fbc1e88bb035639249f","required_level":50,"limit":1,"socket_effects":[{"slot":"Boots","role":"ordinary","effect":"blood_ground_while_moving_physical_damage_percent_max_life_per_second","value":25},{"slot":"Boots","role":"bonded","effect":"life_regeneration_percent_per_second_while_sprinting","value":2},{"slot":"Sceptre","role":"ordinary","effect":"minions_leech_percent_physical_attack_damage_as_life","value":8},{"slot":"Sceptre","role":"bonded","effect":"wearer_leeches_percent_of_minion_life_leech_from_hits","value":25}]},"record":{"name":"Bat Idol","kind":"socketable","slot":"Idol","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-101-bat-idol","fields":{"documented_update":{"status":"official","value":"New Hunting Grounds reward.","source":"ggg-101-bat-idol"}}},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"Added the Bat Idol, a new Hunting Grounds reward.","item_keys":["socketable:bat-idol:regular"],"change_assertion":"documented_change"}},"crafting:essence-of-the-sanguar:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","kind":"crafting","name":"Essence of the Sanguar","slot":"Essence","variant":"regular","metadata_id":"Metadata/Items/Currency/CurrencyConquerorsSanguarEssence","official_source":"ggg-101-essence-sanguar","source":"https://vaal.tools/currency/essence_of_the_sanguar/","source_sha256":"9f85c7717e5c37368027e1b40c637f0a2a05019ddeb0a532c7b2a33026b6c4a8","corroboration":"https://poe2db.tw/us/Essence_of_the_Sanguar","corroboration_sha256":"6a1b3e727265f858427c2a90e44324740daaa8b24a4ff7e8df31ab0aa568e917","stack_max":10,"craft":{"rarity":"Rare","target":"caster_weapon","classes":["Staff","Wand"],"operation":"replace_random_modifier_with_guaranteed_modifier","modifier":"empowered_spell_hits_corrupted_blood_percent_damage_dealt","min":20,"max":30}},"record":{"name":"Essence of the Sanguar","kind":"crafting","slot":"Essence","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-101-essence-sanguar","fields":{"documented_update":{"status":"official","value":"New Sanguar-exclusive Essence.","source":"ggg-101-essence-sanguar"}}},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"New Essence: Essence of the Sanguar.","item_keys":["crafting:essence-of-the-sanguar:regular"],"change_assertion":"documented_change"}},"crafting:bloodbound-essence:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","kind":"crafting","name":"Bloodbound Essence","slot":"Essence","variant":"regular","metadata_id":"Metadata/Items/Currency/CurrencyConquerorsBloodboundEssence","official_source":"ggg-101-bloodbound-essence","source":"https://vaal.tools/currency/bloodbound_essence/","source_sha256":"44d56471e9546da58107728887fedc0bdbfc1182d50887d194c4ec82102d91f8","corroboration":"https://poe2db.tw/us/Bloodbound_Essence","corroboration_sha256":"d68d5ed3af030472dd96401d6282cb0b562606060c6a5889a06dae497aa0b2bd","stack_max":10,"craft":{"rarity":"Rare","target":"martial_weapon","operation":"replace_random_modifier_with_guaranteed_modifier","modifier":"critical_hits_with_this_weapon_corrupted_blood_percent_damage_dealt","min":21,"max":27}},"record":{"name":"Bloodbound Essence","kind":"crafting","slot":"Essence","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-101-bloodbound-essence","fields":{"documented_update":{"status":"official","value":"New Sanguar-exclusive Essence.","source":"ggg-101-bloodbound-essence"}}},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"New Essence: Bloodbound Essence.","item_keys":["crafting:bloodbound-essence:regular"],"change_assertion":"documented_change"}}};
  const pin=pins[row.id],o=envelope.current_utility_101,r=envelope.record;
  const same=(a,b)=>{
   if(a===b)return true;
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(b);return Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)&&same(a[k],b[k]));
  };
  if(!pin||!o||!r||envelope.id!==row.id||envelope.version!=='1.0.0'||row.historical_identity||
     row.renamed_to||row.withdrawn_filter_notice||row.filter_statuses?.includes('removed')||
     !['name','kind','slot','variant'].every(k=>row[k]===r[k])||
     !same(o,pin.observation)||!same(r,pin.record)||!same(envelope.sources?.[o.official_source],pin.source))return null;
  const section=create('section');section.dataset.itemCurrentUtility101='';
  section.append(create('h4','What it does · 1.0.1'));
  if(row.id==='socketable:bat-idol:regular'){
   const effects=o.socket_effects;
   section.append(create('p','Requires level '+o.required_level+' · Limit '+o.limit+'.'));
   const list=document.createElement('ul');list.className='cheat-list';
   list.append(
    create('li','Boots: While moving, leave Blood Ground that deals '+effects[0].value+'% of your maximum Life per second as Physical Damage.'),
    create('li','Bonded · Boots: Regenerate '+effects[1].value+'% of maximum Life per second while Sprinting.'),
    create('li','Sceptre: Minions leech '+effects[2].value+'% of Physical Attack Damage as Life.'),
    create('li','Bonded · Sceptre: When your minions leech Life from Hits, you also leech '+effects[3].value+'% of that amount.'));
   section.append(list);
  }else{
   const craft=o.craft,range=craft.min+'–'+craft.max+'%';
   const caster=craft.target==='caster_weapon';
   section.append(create('p','Removes a random modifier from a Rare '+(caster?'Staff or Wand':'martial weapon')+' and guarantees a new modifier:'));
   section.append(create('p',caster?'Empowered Spells inflict Corrupted Blood on Hit equal to '+range+' of damage dealt.':'Critical Hits with this weapon inflict Corrupted Blood on Hit equal to '+range+' of damage dealt.'));
   section.append(create('p','Maximum stack size: '+o.stack_max+'.'));
  }
  const sources=create('p');const a=create('a','Vaal Tools · 1.0.1 item data ↗'),b=create('a','PoE2DB · exact item ↗');
  a.href=o.source;b.href=o.corroboration;
  for(const link of [a,b]){link.target='_blank';link.rel='noopener noreferrer';}
  sources.append(a,' · ',b);section.append(sources);
  return section;
 }
 // An exact same-name sceptre report is separate from the official body-armour announcement.
 function renderSandsSceptreReference(envelope,row){
  const o=envelope.current_sands_sceptre_reference,r=envelope.record,official=envelope.sources?.['ggg-100-unique-sands-of-time-sand-blink'];
  if(row.id!=='unique:the-sands-of-time:regular'||envelope.id!==row.id||row.historical_identity||
     row.kind!=='unique'||row.variant!=='regular'||row.slot!=='Body armour'||row.name!=='The Sands of Time'||
     !['name','kind','slot','variant'].every(k=>r?.[k]===row[k])||r.aliases?.length||r.current_item_reference||
     envelope.unique_art||envelope.art_id||envelope.nonunique_art||row.thumbnail||
     official?.version!=='1.0.0'||official.kind!=='official'||r.fields?.granted_skill?.source!=='ggg-100-unique-sands-of-time-sand-blink'||
     o?.version!=='1.0.1'||o.name!==row.name||o.source_slot!=='Sceptre'||o.base!=='Chronal Sceptre'||o.source_unique_id!==491||o.source_base_id!==2258||
     o.raw_source!=='https://vaal.tools/uniques/the_sands_of_time/'||o.db_source!=='https://poe2db.tw/us/The_Sands_of_Time'||
     o.nexus_source!=='https://exilenexus.com/poe2/uniques/the-sands-of-time'||!Array.isArray(o.lines)||o.lines.length!==7||
     !o.lines.every(t=>typeof t==='string'&&t.trim())||typeof o.plain!=='string')return null;
  const section=create('section');section.dataset.sandsSceptreReference='1.0.1';
  section.append(create('h4','Same name: Chronal Sceptre · 1.0.1 community data'));
  const note=create('p','The 1.0 patch notes describe a body armour with this name. Current item data shows a sceptre with different skills. No exact armour artwork is confirmed.');
  note.dataset.sandsNoArmourArt='';section.append(note);
  const list=create('ul');list.className='cheat-list';list.dataset.sandsSceptreStats='';
  for(const line of o.lines)list.append(create('li',line));
  section.append(list,create('p',o.plain));
  const sources=create('p');
  for(const [label,url] of [['Vaal Tools · sceptre data ↗',o.raw_source],['PoE2DB · sceptre stats ↗',o.db_source],['Exile Nexus · sceptre stats ↗',o.nexus_source]]){
   if(sources.childNodes.length)sources.append(' · ');
   const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';sources.append(a);
  }
  section.append(sources);
  const other=create('p','Looking for Sand Blink armour? ');
  const a=create('a','See Sands of Silk ↗');a.href='#item=unique%3Asands-of-silk%3Aregular';other.append(a);section.append(other);
  return section;
 }
 // Exact 1.0.1 crafting item observations supplement, never replace, the 1.0.0 notes.
 function validatedCrafting101(envelope,row){
  if(!envelope?.current_crafting_101)return null;
  const pins={"crafting:ancient-concentrated-liquid-fear:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","name":"Ancient Concentrated Liquid Fear","kind":"crafting","variant":"regular","metadata_id":"Metadata/Items/Currency/DistilledEmotionTimeLost8","source":"https://vaal.tools/currency/ancient_concentrated_liquid_fear/","source_sha256":"b221b3e90f61555d064ea37b9e8ea529090c33d5c77431a3d31ad812b5cdbb16","corroboration":"https://poe2db.tw/us/Ancient_Concentrated_Liquid_Fear","corroboration_sha256":"c9e29ffa9628bcc5722853d8f6c88d74c07b86de801d3a1be879291c436340fd","craft":{"target":"rare_time_lost_jewel","operation":"replace_random_modifier","affix":"crafted_suffix","outcomes":[{"jewels":["Ruby","Sapphire","Emerald"],"scope":"notable_passives_in_radius","effect":"increased_critical_damage_bonus_percent","min":6,"max":9}]},"slot":"Liquid Emotion"},"record":{"name":"Ancient Concentrated Liquid Fear","kind":"crafting","slot":"Liquid Emotion","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-100-crafting-ancient-concentrated-liquid-fear","aliases":[],"ledger_ids":[],"fields":{"crafting_outcome":{"status":"official","value":"Grants Critical Hit Damage when used on any Jewel. Amount not published.","source":"ggg-100-crafting-ancient-concentrated-liquid-fear"}}},"sources":{"ggg-100-crafting-ancient-concentrated-liquid-fear":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Ancient%20Concentrated%20Liquid%20Fear%20now%20grants%20Critical%20Hit%20Damage","passage":"Grants Critical Hit Damage when used on any Jewel. Amount not published.","change_assertion":"documented_change","item_keys":["crafting:ancient-concentrated-liquid-fear:regular"]}}},"crafting:concentrated-liquid-fear:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","name":"Concentrated Liquid Fear","kind":"crafting","variant":"regular","metadata_id":"Metadata/Items/Currency/DistilledEmotion8","source":"https://vaal.tools/currency/concentrated_liquid_fear/","source_sha256":"ef6cddc1356e2f3fb9132a367c21f65000e9924881ea48a02527dccd0bf43cb0","corroboration":"https://poe2db.tw/us/Concentrated_Liquid_Fear","corroboration_sha256":"88ca90a28fa4d4f9f2d37e29d1341df2e20b9248a79899fde5f658a5b5bf992b","craft":{"target":"rare_basic_jewel","operation":"replace_random_modifier","affix":"crafted_suffix","outcomes":[{"jewels":["Ruby","Sapphire","Emerald"],"scope":"jewel","effect":"increased_critical_damage_bonus_percent","min":12,"max":18}],"instil_amulet_at_withered_willow":true},"slot":"Liquid Emotion"},"record":{"name":"Concentrated Liquid Fear","kind":"crafting","slot":"Liquid Emotion","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-100-crafting-concentrated-liquid-fear","aliases":[],"ledger_ids":[],"fields":{"crafting_outcome":{"status":"official","value":"Grants Critical Hit Damage when used on any Jewel. Amount not published.","source":"ggg-100-crafting-concentrated-liquid-fear"}}},"sources":{"ggg-100-crafting-concentrated-liquid-fear":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Concentrated%20Liquid%20Fear%20now%20grants%20Critical%20Hit%20Damage","passage":"Grants Critical Hit Damage when used on any Jewel. Amount not published.","change_assertion":"documented_change","item_keys":["crafting:concentrated-liquid-fear:regular"]}}},"crafting:ancient-liquid-despair:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","name":"Ancient Liquid Despair","kind":"crafting","variant":"regular","metadata_id":"Metadata/Items/Currency/DistilledEmotionTimeLost7","source":"https://vaal.tools/currency/ancient_liquid_despair/","source_sha256":"e09c7aa8f8259d4122b3050321361efbc51da96dd318354e8f6091ad95e442c4","corroboration":"https://poe2db.tw/us/Ancient_Liquid_Despair","corroboration_sha256":"b5b330632eaf52076b7cef41856cf73872969a0cd4cf27ff2caa65fba209a258","craft":{"target":"rare_time_lost_jewel","operation":"replace_random_modifier","outcomes":[{"jewels":["Ruby"],"scope":"notable_passives_in_radius","affix":"crafted_suffix","effect":"rage_on_melee_hit","value":1},{"jewels":["Sapphire"],"scope":"notable_passives_in_radius","affix":"crafted_suffix","effect":"increased_skill_effect_duration_percent","min":3,"max":5},{"jewels":["Emerald"],"scope":"notable_passives_in_radius","affix":"crafted_prefix","effect":"increased_ailment_magnitude_percent","min":4,"max":6}]},"slot":"Liquid Emotion"},"record":{"name":"Ancient Liquid Despair","kind":"crafting","slot":"Liquid Emotion","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-100-crafting-ancient-liquid-despair","aliases":[],"ledger_ids":[],"fields":{"emerald_outcome":{"status":"official","value":"Adds increased Ailment Magnitude to Emeralds. Amount not published.","source":"ggg-100-crafting-ancient-liquid-despair"},"sapphire_outcome":{"status":"official","value":"Adds increased Skill Effect Duration to Sapphires. Amount not published.","source":"ggg-100-crafting-ancient-liquid-despair-sapphire"}}},"sources":{"ggg-100-crafting-ancient-liquid-despair":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Ancient%20Liquid%20Despair%20now%20grants%20increased%20Ailment%20Magnitude","passage":"Adds increased Ailment Magnitude to Emeralds. Amount not published.","change_assertion":"documented_change","item_keys":["crafting:ancient-liquid-despair:regular"]},"ggg-100-crafting-ancient-liquid-despair-sapphire":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Ancient%20Liquid%20Despair%20now%20grants%20Increased%20Skill%20Effect%20Duration","passage":"Adds increased Skill Effect Duration to Sapphires. Amount not published.","change_assertion":"documented_change","item_keys":["crafting:ancient-liquid-despair:regular"]}}},"crafting:ancient-potent-liquid-melancholy:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","name":"Ancient Potent Liquid Melancholy","kind":"crafting","variant":"regular","metadata_id":"Metadata/Items/Currency/EndgameDistilledEmotionTimeLost1","source":"https://vaal.tools/currency/ancient_potent_liquid_melancholy/","source_sha256":"4360fd820f2b1c8f84adb857aad5b57470391783065152b96b749d7419b0567b","corroboration":"https://poe2db.tw/us/Ancient_Potent_Liquid_Melancholy","corroboration_sha256":"1633ed0118c14ed225b1cd4f5156395e23cdf0b035f803ea44a711ccd3888c63","craft":{"target":"rare_time_lost_jewel","operation":"replace_random_modifier","affix":"crafted_prefix","outcomes":[{"jewels":["Ruby","Sapphire","Emerald","Diamond"],"scope":"jewel_radius","effect":"upgrade_to_large_and_reduce_small_passive_effect_percent","radius":"Large","reduced":25}]},"slot":"Liquid Emotion"},"record":{"name":"Ancient Potent Liquid Melancholy","kind":"crafting","slot":"Liquid Emotion","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-100-crafting-ancient-potent-liquid-melancholy","aliases":["Ancient Potent Liquid Melancholy Emotion"],"ledger_ids":[],"fields":{"crafted_jewel_radius":{"status":"official","value":"Upgrades a Time-Lost Jewel’s radius to Large.","source":"ggg-100-crafting-ancient-potent-liquid-melancholy"},"crafted_small_passive_effect":{"status":"official","value":"25% reduced effect of Small Passive Skills in radius on the crafted Time-Lost Jewel.","source":"ggg-100-crafting-ancient-potent-liquid-melancholy"}}},"sources":{"ggg-100-crafting-ancient-potent-liquid-melancholy":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20Ancient%20Potent%20Liquid%20Melancholy%20now%20grants","passage":"Upgrades a Time-Lost Jewel’s radius to Large. 25% reduced effect of Small Passive Skills in radius on the crafted Time-Lost Jewel.","change_assertion":"documented_change","item_keys":["crafting:ancient-potent-liquid-melancholy:regular"]}}},"currency:fracturing-orb:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","name":"Fracturing Orb","kind":"currency","variant":"regular","metadata_id":"Metadata/Items/Currency/CurrencyFractureRare","source":"https://vaal.tools/currency/fracturing_orb/","source_sha256":"1697bd24e4ec620089b7e257155f8dc0d01c9c4b7ebcbd82fae716db135ea352","corroboration":"https://poe2db.tw/us/Fracturing_Orb","corroboration_sha256":"d1226708b5fcf37d42af8e96287e629c4bef13dde2050dbb884ec7c786b4d43d","craft":{"target":"rare_not_fractured","operation":"fracture_random_eligible_modifier","min_fracturable_modifiers":4},"slot":"Orb"},"record":{"name":"Fracturing Orb","kind":"currency","slot":"Orb","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-100-currency-fracturing-orb","aliases":["Fracturing Orbs"],"ledger_ids":[],"fields":{"target_requirement":{"status":"official","value":"Rare item with at least four Fracturable Modifiers.","source":"ggg-100-currency-fracturing-orb"}}},"sources":{"ggg-100-currency-fracturing-orb":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Fracturing%20Orbs%20can%20now%20only%20be%20used","passage":"Rare item with at least four Fracturable Modifiers.","change_assertion":"documented_change","item_keys":["currency:fracturing-orb:regular"]}}},"crafting:essence-of-the-breach:regular":{"observation":{"version":"1.0.1","snapshot":"320dfed2fa05","version_source":"https://vaal.tools/version.json","version_sha256":"aac13c81efd638008383c8a494c9e5238b5f0229a766a450acd8e9b84163dfda","name":"Essence of the Breach","kind":"crafting","variant":"regular","metadata_id":"Metadata/Items/Currency/CurrencyCorruptedEssenceBreach","source":"https://vaal.tools/currency/essence_of_the_breach/","source_sha256":"4951afdad9e69557b5afa11939b28a5ef9777437d67ded7da3192d3847b03014","corroboration":"https://poe2db.tw/us/Essence_of_the_Breach","corroboration_sha256":"bbab8d8c923db074d8b285c9d5db268dbf596c13d91268d070035012580c1b3e","craft":{"target":"rare_ring_or_amulet","operation":"replace_random_modifier","affix":"fractured_crafted_prefix","outcomes":[{"effect":"maximum_quality_percent","value":20}]},"slot":"Essence"},"record":{"name":"Essence of the Breach","kind":"crafting","slot":"Essence","variant":"regular","item_coverage":"partial","change_evidence":"documented_change","change_source":"ggg-100-crafting-essence-of-the-breach","aliases":[],"ledger_ids":[],"fields":{"crafting_outcome":{"status":"official","value":"Applies +20% to Maximum Quality as a Fractured Modifier.","source":"ggg-100-crafting-essence-of-the-breach"}}},"sources":{"ggg-100-crafting-essence-of-the-breach":{"kind":"official","version":"1.0.0","section":"Item Changes","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Essence%20of%20the%20Breach%20now%20applies","passage":"Applies +20% to Maximum Quality as a Fractured Modifier.","change_assertion":"documented_change","item_keys":["crafting:essence-of-the-breach:regular"]}}}};
  const pin=pins[row.id],o=envelope?.current_crafting_101,r=envelope?.record;
  const same=(a,b)=>{
   if(a===b)return true;
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(b);return Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)&&same(a[k],b[k]));
  };
  if(!pin||!o||!r||envelope.id!==row.id||envelope.version!=='1.0.0'||row.historical_identity||
     row.renamed_to||row.withdrawn_filter_notice||row.filter_statuses?.includes('removed')||
     !['name','kind','slot','variant'].every(k=>row[k]===r[k])||
     !same(o,pin.observation)||!same(r,pin.record)||
     !Object.entries(pin.sources).every(([sid,proof])=>same(envelope.sources?.[sid],proof)))return null;
  return o;
 }
 function renderSelectedCrafting101(envelope,row){
  const o=validatedCrafting101(envelope,row);
  if(!o)return null;
  const craft=o.craft,segments=craft.outcomes;
  const section=create('section');section.dataset.itemCurrentCrafting101='';
  section.append(create('h4','What it does · 1.0.1'));
  const range=v=>v.min+'–'+v.max+'%';
  if(craft.target==='rare_not_fractured'){
   section.append(create('p','Randomly fractures one eligible modifier on a Rare item with at least '+craft.min_fracturable_modifiers+' Fracturable Modifiers, locking it in place. Cannot be used on already Fractured items.'));
  }else if(craft.target==='rare_ring_or_amulet'){
   section.append(create('p','On a Rare ring or amulet, replaces a random modifier with a guaranteed Fractured Crafted prefix: +'+segments[0].value+'% to Maximum Quality.'));
  }else if(craft.target==='rare_basic_jewel'){
   section.append(create('p','On a Rare Basic Ruby, Sapphire or Emerald Jewel, replaces a random modifier with a guaranteed Crafted suffix: '+range(segments[0])+' increased Critical Damage Bonus.'));
   section.append(create('p','Can also be used to Instil Amulets at The Withered Willow.'));
  }else if(segments[0].effect==='upgrade_to_large_and_reduce_small_passive_effect_percent'){
   section.append(create('p','On a Rare Time-Lost Ruby, Sapphire, Emerald or Diamond, replaces a random modifier with a guaranteed Crafted prefix.'));
  }else{
   section.append(create('p','On a Rare Time-Lost Jewel, replaces a random modifier with a guaranteed Crafted modifier. Notable Passive Skills in Radius also grant:'));
   const list=document.createElement('ul');list.className='cheat-list';
   for(const v of segments){
    const jewels=v.jewels.join(', ');
    const text=v.effect==='increased_critical_damage_bonus_percent'?range(v)+' increased Critical Damage Bonus (suffix).':
      v.effect==='rage_on_melee_hit'?'Gain '+v.value+' Rage on Melee Hit (suffix).':
      v.effect==='increased_skill_effect_duration_percent'?range(v)+' increased Skill Effect Duration (suffix).':
      range(v)+' increased Magnitude of Ailments you inflict (prefix).';
    list.append(create('li',jewels+': '+text));
   }
   section.append(list);
  }
  const refs=create('p'),a=create('a','Vaal Tools · 1.0.1 item data ↗'),b=create('a','PoE2DB · exact item ↗');
  a.href=o.source;b.href=o.corroboration;
  for(const link of [a,b]){link.target='_blank';link.rel='noopener noreferrer';}
  refs.append(a,' · ',b);section.append(refs);
  return section;
 }
 // Versioned official patch notes supplement, never replace, pinned item stats.
 function renderItemPatch101(envelope,row){
  const d=envelope.patch_delta_101,r=envelope.record;
  const source='https://pathofexile2.com/community/post/24252';
  if(row.patch101!==true||envelope.id!==row.id||!d||d.version!=='1.0.1'||d.source!==source||
     row.historical_identity||row.renamed_to||row.withdrawn_filter_notice||row.filter_statuses?.includes('removed')||
     !['name','kind','slot','variant'].every(k=>d[k]===r?.[k]&&r[k]===row[k])||
     typeof d.summary!=='string'||!Array.isArray(d.notes)||!d.notes.length||
     !d.notes.every(n=>typeof n?.text==='string'&&typeof n.anchor==='string'&&n.anchor.trim()))return null;
  const section=document.createElement('section'),heading=create('h4','1.0.1 patch notes');
  heading.id='item-patch-101-'+row.id;section.setAttribute('aria-labelledby',heading.id);
  const gloomformHotfix=row.id==='unique:gloomform:regular'&&row.name==='Gloomform'&&row.kind==='unique'&&
   row.slot==='Body armour'&&row.variant==='regular'&&d.summary==='Sprint-hit trigger: no cooldown, despite misleading tooltip.'&&
   d.notes.length===1&&d.notes[0].anchor==='The change to Gloomform present in an earlier version of these patch notes has been removed.';
  section.dataset.itemPatch101='';section.append(heading,create('p',gloomformHotfix?'Sprint-hit trigger: no cooldown. Tooltip corrected.':d.summary));
  if(gloomformHotfix){
   const hotfix=create('p','Hotfix 3 removed the misleading Shadow Illusion tooltip information. The skill still works the same. ');
   hotfix.dataset.gloomformHotfix101='';
   const link=create('a','1.0.1 Hotfix 3 ↗');link.href='https://pathofexile2.com/community/post/25208';link.target='_blank';link.rel='noopener noreferrer';
   hotfix.append(link);section.append(hotfix);
  }
  if(typeof d.scope==='string')section.append(create('p',d.scope));
  // Only exact named Runemastered upgrades: these are base defences, not regular or finished rolled values.
  const observed=d.observed_upgrade_base;
  const expected={
   'unique:irongrasp:regular':['Irongrasp',28,580,2347,5460,'Knight Armour','FourBodyStrDex7','FourBodyStrDex7VerisiumUnique1',175,159,130],
   'unique:pragmatism:regular':['Pragmatism',251,589,2980,5463,'Maji Platemail','FourBodyStrDexUnique1','FourBodyStrDexVerisium1Unique1',232,211,193]
  }[row.id];
  if(expected&&observed&&row.name===expected[0]&&row.kind==='unique'&&row.slot==='Body armour'&&row.variant==='regular'&&
     observed.build==='1.0.1'&&observed.variant==='runemastered'&&observed.snapshot==='320dfed2fa05'&&
     observed.source==='https://vaal.tools/uniques/'+row.name.toLowerCase()+'/'&&
     observed.unique_id===expected[1]&&observed.craft_id===expected[2]&&observed.plain_base_id===expected[3]&&
     observed.base_id===expected[4]&&observed.base_name==='Runemastered '+expected[5]&&
     observed.plain_metadata_id==='Metadata/Items/Armours/BodyArmours/'+expected[6]&&
     observed.metadata_id==='Metadata/Items/Armours/BodyArmours/'+expected[7]&&
     observed.defences?.armour===expected[8]&&observed.defences?.evasion===expected[9]&&
     observed.defences?.runic_ward===expected[10]){
   const base=create('p','Runemastered base only: '+expected[8]+' Armour · '+expected[9]+' Evasion · '+expected[10]+' Runic Ward. Before quality and modifiers. ');
   const link=create('a','Vaal Tools · 1.0.1 base data ↗');
   link.href=observed.source;link.target='_blank';link.rel='noopener noreferrer';
   base.dataset.itemRunemasteredBase101='';base.append(link);section.append(base);
  }
  // Exact named 1.0.1 Runeforged weapon observations; never promote an ordinary/finished tooltip.
  const runeforged=d.observed_runeforged_weapon;
  const forgeExpected=namedRuneforgedWeapon101[row.id];
  const exactForgeJSON=v=>JSON.stringify(v,(_k,value)=>value&&typeof value==='object'&&!Array.isArray(value)
    ?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value);
  if(forgeExpected&&runeforged&&row.kind==='unique'&&row.variant==='regular'&&
     row.name===forgeExpected.name&&row.slot===forgeExpected.slot&&
     exactForgeJSON(runeforged)===exactForgeJSON(forgeExpected.witness)){
   const sub=create('section');sub.dataset.itemRuneforgedWeapon101='';
   const title=create('h5','Runeforged upgrade · 1.0.1 game-file data');
   sub.append(title);
   const plain=runeforged.plain_weapon,forged=runeforged.weapon;
   sub.append(create('p','Base damage: '+plain.damage_min+'–'+plain.damage_max+' → '+forged.damage_min+'–'+forged.damage_max+
    '. Base critical chance: '+plain.crit_chance_raw/100+'% → '+forged.crit_chance_raw/100+'%. Before quality and Unique item modifiers.'));
   const ingredients=runeforged.ingredients;
   const recipe=create('p');recipe.dataset.itemRuneforgedRecipe101='';
   recipe.append('Recipe: ');
   ingredients.forEach((ingredient,i)=>{
    if(i)recipe.append(' + ');
    recipe.append(ingredient.qty+' ');
    const link=create('a',ingredient.name);link.href=ingredient.source;link.target='_blank';link.rel='noopener noreferrer';
    recipe.append(link);
   });
   recipe.append('. Check the in-game Anvil before spending.');
   sub.append(recipe);
   const link=create('a','Vaal Tools · 1.0.1 weapon base and recipe data ↗');
   link.href=runeforged.source;link.target='_blank';link.rel='noopener noreferrer';sub.append(link);
   section.append(sub);
  }
  const details=document.createElement('details');
  details.append(create('summary','Read exact changes and sources'));
  const list=document.createElement('ul');list.className='cheat-list';
  for(const n of d.notes){
   const original=gloomformHotfix?'Before Hotfix 3: '+n.text:n.text;
   const li=create('li',original+' '),a=create('a','GGG’s note ↗');
   a.href=source+'#:~:text='+encodeURIComponent(n.anchor);a.target='_blank';a.rel='noopener noreferrer';
   a.setAttribute('aria-label','GGG’s note for '+n.anchor);
   li.append(a);list.append(li);
  }
  const history=create('a','Full 1.0.1 History ↗');history.href='#history-patch-101-24252';
  details.append(list,history);section.append(details);
  return section;
 }
 function renderNamedRingCopies(envelope,row){
  const p=envelope.current_named_ring_copies,r=envelope.record;
  const grip=row.id==='unique:grip-of-kulemak:regular',touch=row.id==='unique:kalandra-s-touch:regular';
  if(!p||(!grip&&!touch)||r.name!==row.name||p.name!==row.name||r.slot!=='Ring'||row.slot!==r.slot||
     row.kind!=='unique'||r.kind!==row.kind||row.variant!=='regular'||r.variant!==row.variant||
     row.historical_identity||envelope.id!==row.id||p.observations.length!==(grip?2:1))return null;
  const names={
   keyword_definition:['Vaal Tools','https://vaal.tools/mechanics/abyssal_wasting/'],
   'by-copy_range':['Mobalytics','https://mobalytics.gg/poe-2/database/rings/grip-of-kulemak-3'],
   observed_item_state:['Documented copy','https://www.poebuilds.cc/poe2/build/yct_OimNa_g'],
  };
  const sect=create('section'),list=create('dl');sect.dataset.currentNamedRingCopies='';
  for(const {role,row:[label,value,href]} of p.observations){
   const ref=Object.hasOwn(names,role)&&names[role];
   if(!ref||href!==ref[1])return null;
   const el=create('dd',value),a=create('a',ref[0]+' ↗');
   a.href=href;a.target='_blank';a.rel='noopener noreferrer';el.append(' ',a);
   list.append(create('dt',label),el);
  }
  sect.append(create('h4',grip?'Base effect and copy differences':'Observed on a current copy'),list);
  if(grip&&p.source==='https://vaal.tools/uniques/grip_of_kulemak/'&&
     p.observations.some(w=>w.role==='by-copy_range'&&w.row[0]==='Custom Desecrated modifiers')){
   const note=create('p','If your copy has an Allies in your Presence modifier, it won’t stack with the same type of modifier from another party member. ');
   note.dataset.kulemakPartyPresence='';
   const a=create('a','GGG’s 0.5.0 notes ↗');a.href='https://www.pathofexile.com/forum/view-thread/3932540#:~:text=Modifiers%20that%20applies%20to%20Allies%20in%20your%20Presence';
   a.target='_blank';a.rel='noopener noreferrer';note.append(a);sect.append(note);
  }
  return sect;
 }
 function renderNamedBeltVariants(envelope,row,mountedSlotSources){
  const p=envelope.current_named_belt_variants,r=envelope.record;
  const expected={
   'unique:mageblood:regular':['base_legacies',14,'Mage’s Legacy base effects (14 options)'],
   'unique:darkness-enthroned:regular':['augment_types',5,'Socketed Augment bonuses by variant'],
   'unique:byrnabas:regular':['elemental_immunity',2,'Immunities by variant'],
  };
  const scope=Object.hasOwn(expected,row.id)&&expected[row.id];
  if(!p||!scope||envelope.id!==row.id||row.kind!=='unique'||row.slot!=='Belt'||row.variant!=='regular'||
     row.historical_identity||row.name!==p.name||r.name!==p.name||r.slot!==row.slot||
     r.kind!==row.kind||r.variant!==row.variant||p.version!=='1.0.0b'||p.scope!==scope[0]||
     !Array.isArray(p.variants)||p.variants.length!==scope[1]||
     !/^https:\/\/poe2db\.tw\/us\/[A-Za-z0-9_-]+$/.test(p.source)||
     !/^https:\/\/github\.com\/repoe-fork\/poe2\/blob\/[a-f0-9]{40}\/data\/(mods|keywords)\.json$/.test(p.rawSource))return null;
  const details=create('details');details.dataset.currentNamedBeltVariants=p.scope;
  details.append(create('summary',scope[2]));
  if(p.rule)details.append(create('p',p.rule));
  if(row.id==='unique:mageblood:regular'&&p.base==='Utility Belt'&&p.source==='https://poe2db.tw/us/Mageblood'&&
     p.rule==='Only one instance of each Mage’s Legacy applies its own bonus at a time.'&&
     ['Legacy of Ruby','Legacy of Granite'].every(name=>p.variants.some(item=>item[0]===name))){
   const example=create('p','Two Ruby Legacies still give you one Ruby effect. The extra Ruby boosts every active Legacy, including a different one like Granite, by your belt’s 25–50% duplicate roll. ');
   example.dataset.magebloodDuplicateExample='';
   const itemUrl='https://vaal.tools/uniques/mageblood/';
   if(mountedSlotSources.filter(url=>url===itemUrl).length!==1){
    const source=create('a','Named item data ↗');source.href=itemUrl;
    source.target='_blank';source.rel='noopener noreferrer';example.append(source,' · ');
   }
   const rule=create('a','Legacy rule ↗');rule.href='https://vaal.tools/mechanics/mage_s_legacy/';
   rule.target='_blank';rule.rel='noopener noreferrer';example.append(rule);details.append(example);
  }
  const list=create('dl');
  for(const [name,effect,href] of p.variants){
   const value=create('dd',effect);
   if(href?.startsWith(p.source+'#:~:text=Legacy%20of%20')){
    const more=create('a','PoE2DB ↗');more.href=href;more.target='_blank';more.rel='noopener noreferrer';value.append(' ',more);
   }
   list.append(create('dt',name),value);
  }
  const source=create('p'),raw=create('a','Versioned game data ↗'),named=create('a','PoE2DB item ↗');
  for(const [link,url] of [[raw,p.rawSource],[named,p.source]]){
   link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  }
  source.append(raw,' · ',named);
  details.append(list,source);
  return details;
 }
 function renderNamedArmourVariant(envelope,row){
  const profile=envelope.current_armour_variant;
  if(!profile||envelope.id!==row.id||profile.name!==row.name||profile.slot!==row.slot||
      profile.kind!=='unique'||profile.variant!=='regular'||profile.source_build!=='1.0.0b'||
      row.historical_identity||!profile.equipment?.base)return null;
  const section=create('section');
  section.dataset.currentArmourVariant=profile.variant_key;
  section.append(create('h4',profile.section_label),create('p','1.0.0b · '+profile.equipment.base));
  const tabulaHold=row.id==='unique:tabula-rasa:regular'&&row.name==='Tabula Rasa'&&row.kind==='unique'&&row.variant==='regular'&&
   row.slot==='Body armour'&&envelope.record.name===row.name&&envelope.record.slot===row.slot&&
   profile.variant_key==='garment-current-equip'&&profile.mode==='current_equip_only'&&profile.equipment.base==='Garment'&&
   profile.equipment.requires?.level===1&&profile.sources.includes('https://vaal.tools/uniques/tabula_rasa/');
  const equip=create('dl');
  equip.dataset.itemArmourNamedRequirements='';
  for(const [key,label] of Object.entries({level:'Required level',str:'Strength required',dex:'Dexterity required',int:'Intelligence required'})){
   const value=profile.equipment.requires[key];
   if(key==='level'&&(tabulaHold||profile.equipment.equipLevelHold?.reason==='display_fallback_matches_drop_level_only'))continue;
   if(Number.isInteger(value)&&value>0)equip.append(create('dt',label),create('dd',String(value)));
  }
  if(profile.equipment.requires.no_attributes===true)equip.append(create('dt','Item attribute requirements'),create('dd','None'));
  if(equip.children.length)section.append(equip);
  if(tabulaHold){
   const note=create('p','Equip level unverified. The tooltip shows level 1, also the base’s drop level. ');
   const source=create('a','Exact item and base data ↗');source.href='https://vaal.tools/uniques/tabula_rasa/#:~:text=Raw%20Data%20from%20Game%20Files';
   source.target='_blank';source.rel='noopener noreferrer';note.dataset.tabulaDropLevelHold='';note.append(source);section.append(note);
  }
  if(profile.equipment.base_defence_before_modifiers){
   const values=create('dl');
   for(const [key,label] of Object.entries({armour:'Armour',evasion:'Evasion Rating',energy_shield:'Energy Shield'})){
    const n=profile.equipment.base_defence_before_modifiers[key];
    if(Number.isInteger(n))values.append(create('dt',label),create('dd',String(n)));
   }
   if(Number.isInteger(profile.equipment.base_movement_speed_percent))values.append(create('dt','Movement speed modifier'),create('dd',String(profile.equipment.base_movement_speed_percent)+'%'));
   section.append(create('h5','Base stats before item modifiers'),values);
  }
  const list=(title,lines)=>{
   if(!lines?.length)return;
   const ul=create('ul');for(const line of lines)ul.append(create('li',line));
   section.append(create('h5',title),ul);
  };
  const native=profile.native;
  if(row.id==='unique:atziri-s-splendour:regular'&&profile.equipment.built_in_augment_sockets===6){
   const sockets=create('p','6 built-in Augment Sockets');sockets.dataset.namedArmourSocketCount='';section.append(sockets);
   if(row.name==="Atziri's Splendour"&&profile.equipment.base==='Sacrificial Regalia'&&
      profile.sources.includes('https://vaal.tools/uniques/atziri_s_splendour/')&&
      envelope.reviewed?.some(([label,value,source])=>label==='Armour, Evasion and Energy Shield'&&
       value==='80–120% increased'&&source==='https://poe2db.tw/us/Atziris_Splendour')){
    const options=create('details');options.dataset.namedAtziriDefenceOptions='';
    options.append(create('summary','Other listed defence rolls'));
    const list=create('ul');
    for(const copy of ['One defence: 200–300% increased Armour, Evasion Rating, or Energy Shield.',
      'Two defences: 120–180% increased Armour and Evasion, Armour and Energy Shield, or Evasion and Energy Shield.',
      'All three defences: 80–120% increased Armour, Evasion and Energy Shield, as on the copy above.']){
     list.append(create('li',copy));
    }
    const a=create('a','1.0.0b named item data ↗'), b=create('a','Second item listing ↗');
    a.href='https://vaal.tools/uniques/atziri_s_splendour/#:~:text=unique_mod_cultivation_slot';
    b.href='https://poe2db.tw/us/Atziris_Splendour';
    for(const link of [a,b]){link.target='_blank';link.rel='noopener noreferrer';}
    const cite=create('p','The data lists these as alternatives, not combined rolls. ');cite.append(a,' · ',b);
    options.append(list,cite);section.append(options);
   }
  }
  if(row.id==='unique:morior-invictus:regular'&&profile.equipment.base==='Grand Regalia'&&profile.equipment.built_in_augment_sockets===4&&
     native?.explicit?.includes('Rolls three random socket modifiers.')&&profile.sources.includes('https://poe2db.tw/Augment#:~:text=Morior%20Invictus%20Grand%20Regalia')){
   const sockets=create('p','4 built-in Augment Sockets');sockets.dataset.namedArmourSocketCount='';
   const source=create('a','Socket count source ↗');source.href='https://poe2db.tw/Augment#:~:text=Morior%20Invictus%20Grand%20Regalia';source.target='_blank';source.rel='noopener noreferrer';
   sockets.append(' · ',source);section.append(sockets);
   if(row.name==='Morior Invictus'){
    const options=create('details');options.dataset.namedMoriorSpiritExample='';
    const a=create('a','1.0.0b named item data ↗'), b=create('a','GGG 0.4.0 patch notes ↗');
    a.href='https://vaal.tools/uniques/morior_invictus/';
    b.href='https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Morior%20Invictus%20now%20has';
    for(const link of [a,b]){link.target='_blank';link.rel='noopener noreferrer';}
    const note=create('p','One possible roll: +10–14 Spirit per filled socket. This is not guaranteed. ');
    const old=create('p','Before 0.4.0, that roll was +6–10. GGG said existing copies could be updated with a Divine Orb. ');
    note.append(a);old.append(b);
    options.append(create('summary','Example socket modifier'),note,old);section.append(options);
   }
   if(profile.equipment.equipLevelHold?.regularBaseId===2704){
    const caution=create('p','Equip level not verified. Level 65 is confirmed only as the base armour’s drop level in the 1.0.0b data.');
    caution.dataset.namedArmourEquipHold='';section.append(caution);
   }
  }
  if(row.id==='unique:thunderstep:regular'&&row.name==='Thunderstep'&&row.slot==='Boots'&&
     profile.equipment.base==='Studded Boots'&&envelope.record.change_source==='ggg-100-catalogue-documented-thunderstep'&&
     profile.sources.includes('https://vaal.tools/uniques/thunderstep/')&&
     envelope.official_launch_status?.state==='disabled_at_launch_reenable_planned'&&
     envelope.official_launch_status.source==='https://pathofexile2.com/news/11223'){
   const skill=create('section');skill.dataset.thunderousImpactPreview='';
   const note=create('p','Thunderous Impact has a 2.2 m impact radius and leaves Shocked Ground for 8 seconds. ');
   const a=create('a','1.0.0b skill data ↗'), b=create('a','Second skill reference ↗');
   a.href='https://vaal.tools/skills/thunderous_impact/#:~:text=Impact%20radius';
   b.href='https://poe2db.tw/us/Thunderous_Impact#:~:text=Impact%20radius';
   for(const link of [a,b]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(a,' · ',b);skill.append(create('h5',renderAnnouncedItemPatch100c(envelope,row)?'Thunderous Impact':'Reworked skill · return pending'),note);
   section.append(skill);
  }
  if(native?.grant?.name)list('Granted skill',[native.grant.name]);
  if(row.id==='unique:the-fallen-formation:regular'&&row.name==='The Fallen Formation'&&row.slot==='Body armour'&&
     profile.variant_key==='armour-and-evasion'&&profile.equipment.base==='Lamellar Mail'&&profile.source_build==='1.0.0b'&&
     native?.grant?.name==='Enduring Legacy'&&profile.sources.includes('https://vaal.tools/uniques/the_fallen_formation/')&&
     envelope.record.change_source==='ggg-100-catalogue-documented-the-fallen-formation'){
   const note=create('p','Enduring Legacy keeps socketed Banner auras active on you and nearby allies without placing the banners. Each socketed Banner skill reserves 60 Spirit before modifiers. The auras are weaker and cover less area. ');
   note.dataset.namedFallenEnduringLegacy='';
   const source=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   source.href='https://vaal.tools/skills/enduring_legacy/#:~:text=Applies%20the%20Auras';
   second.href='https://poe2db.tw/us/Enduring_Legacy#:~:text=Applies%20the%20Auras';
   for(const link of [source,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(source,' · ',second);section.append(note);
  }
  if(row.id==='unique:the-auspex:regular'&&row.name==='The Auspex'&&row.slot==='Body armour'&&
     profile.variant_key==='raven-touched-exquisite-vest'&&profile.equipment.base==='Exquisite Vest'&&
     native?.grant?.name==='Mist Raven'&&profile.sources.includes('https://vaal.tools/uniques/the_auspex/')&&
     envelope.record.change_source==='ggg-100-catalogue-documented-the-auspex'){
   const note=create('p','Mist Raven uses your Culling Strike threshold and gives you one Frenzy Charge for each enemy it culls. ');
   note.dataset.namedAuspexMistRaven='';
   const source=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   source.href='https://vaal.tools/skills/mist_raven/#:~:text=The%20raven%20grants%20you';
   second.href='https://poe2db.tw/us/Mist_Raven#:~:text=The%20raven%20grants%20you';
   for(const link of [source,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(source,' · ',second);section.append(note);
  }

  if(row.id==='unique:vow-of-noama:regular'&&row.name==='Vow of Noama'&&row.slot==='Body armour'&&
     profile.variant_key==='vow-naoma-named'&&profile.equipment.base==='Wayfarer Jacket'&&
     native?.grant?.name==='Dancing Mirages'&&profile.sources.includes('https://vaal.tools/uniques/vow_of_naoma/')&&
     envelope.record.change_source==='ggg-100-catalogue-documented-vow-of-noama'){
   const note=create('p','While active, Dancing Mirages leaves an afterimage every 0.25 seconds, up to 16. Cast it to return to the oldest afterimage. ');
   note.dataset.namedVowMirages='';
   const source=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
   source.href='https://vaal.tools/skills/dancing_mirages/#:~:text=oldest%20mirage';
   second.href='https://poe2db.tw/us/Dancing_Mirages#:~:text=oldest%20mirage';
   for(const link of [source,second]){link.target='_blank';link.rel='noopener noreferrer';}
   note.append(source,' · ',second);section.append(note);
  }
  list('Implicits (built-in modifiers)',native?.implicits);
  list('Item modifiers',native?.variant_mechanic?[native.variant_mechanic]:native?.explicit);
  if(profile.context_note)section.append(create('p',profile.context_note));
  const fear=profile.fear_incarnate;
  if(row.id==='unique:horror-s-flight:regular'&&profile.variant_key==='named-engraved-bracers-observation'&&
     profile.equipment.base==='Engraved Bracers'&&native?.explicit?.includes('Gain 1 Fear Incarnate when you Cull a target')&&
     fear?.subtype==='Raven-Touched'&&fear.threshold_increase_per_stack===10&&fear.duration_seconds===10&&fear.maximum_stacks===20&&
     fear.refreshes_on_gain===true&&fear.source==='https://vaal.tools/mechanics/fear_incarnate/'){
   const note=create('p','Each Fear Incarnate stack gives 10% increased Culling Strike threshold for 10 seconds, up to 20 stacks. Gaining a stack refreshes the timer. ');
   const source=create('a','Fear Incarnate mechanic ↗');
   source.href=fear.source;source.target='_blank';source.rel='noopener noreferrer';
   note.append(source);
   const group=create('section');group.dataset.namedHorrorFear='';group.append(create('h5','Fear Incarnate · Raven-Touched copy'),note);
   section.append(group);
   if(native?.grant?.name==='Crushing Fear'&&profile.source_build==='1.0.0b'){
    const skill=create('p','Crushing Fear dashes to an enemy and strikes with Culling Strike. If the skill kills the enemy, it releases a shockwave. ');
    skill.dataset.namedHorrorCrushingFear='';
    const source=create('a','1.0.0b skill data ↗'),second=create('a','Second skill reference ↗');
    source.href='https://vaal.tools/skills/crushing_fear/#:~:text=Dash%20to%20an%20enemy';
    second.href='https://poe2db.tw/us/Crushing_Fear#:~:text=Dash%20to%20an%20enemy';
    for(const link of [source,second]){link.target='_blank';link.rel='noopener noreferrer';}
    skill.append(source,' · ',second);section.append(skill);
   }
  }
  if(row.id==='unique:voll-s-protector:regular'&&profile.equipment.base==='Plated Vestments'&&
     profile.sources.includes('https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Voll%27s%20Protector')){
   const history=create('details');history.dataset.namedVollEarlierPatch='';
   const source=create('a','GGG 0.4.0 notes ↗');
   source.href='https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Voll%27s%20Protector';source.target='_blank';source.rel='noopener noreferrer';
   const note=create('p','New drops moved from Ironclad Vestments to Plated Vestments in 0.4.0. Existing copies kept their base. ');
   note.append(source);history.append(create('summary','Older Ironclad copies'),note);section.append(history);
  }
  const ringExample=profile.ring_example;
  if(row.id==='unique:loreweave:regular'&&profile.equipment.base==='Ornate Ringmail'&&ringExample?.ring==='Glowswarm'&&ringExample.guard_seconds===4&&
     ringExample.source==='https://poe2db.tw/us/Loreweave#:~:text=Using%20a%20Mana%20Flask%20grants%20Guard'&&ringExample.historical_patch==='0.5.3'&&
     ringExample.historical_source==='https://www.pathofexile.com/forum/view-thread/3968601#:~:text=is%20possible%20when%20found%20on%20the%20Loreweave'){
   const example=create('details');example.dataset.namedLoreweaveRingExample='';
   const list=create('a','Named item modifier ↗');list.href=ringExample.source;list.target='_blank';list.rel='noopener noreferrer';
   const old=create('a','GGG 0.5.3 note ↗');old.href=ringExample.historical_source;old.target='_blank';old.rel='noopener noreferrer';
   const now=create('p','Using a Mana Flask can grant Guard for 4 seconds on this copy. It is not guaranteed on every Loreweave. ');
   now.append(list);
   const history=create('p','In 0.5.3, GGG fixed how this modifier calculates Guard on Loreweave when its percentage differs from Glowswarm’s fixed 100%. ');history.append(old);
   example.append(create('summary','Ring-derived example: Glowswarm'),now,history);section.append(example);
  }
  if(profile.alternative_variants?.length){
   const out=create('details');
   out.append(create('summary','Other identified variants'));
   const equipment=profile.alternative_variants.find(v=>v.key==='equipment'&&v.state==='current_named_mechanic_verified');
   if(row.id==='unique:the-vertex:regular'&&equipment?.mechanic==='Equipment has no Attribute Requirements'){
    const detail=create('p',equipment.mechanic);detail.dataset.namedVertexEquipment='';out.append(detail,create('p',equipment.scope));
   }else if(row.id==='unique:the-fallen-formation:regular'&&row.name==='The Fallen Formation'&&row.slot==='Body armour'&&
      profile.variant_key==='armour-and-evasion'&&profile.equipment.base==='Lamellar Mail'&&native?.grant?.name==='Enduring Legacy'&&
      profile.alternative_variants.length===2&&profile.alternative_variants.every(v=>v.state==='identified_range_not_imported')&&
      profile.alternative_variants.some(v=>v.key==='attack-damage')&&profile.alternative_variants.some(v=>v.key==='life-and-mana-regeneration')&&
      envelope.record.change_source==='ggg-100-catalogue-documented-the-fallen-formation'){
    out.dataset.fallenFormationAlternatives='';
    const entries=[
     ['Attack Damage copy','Allies in your Presence gain added Attack Damage equal to 10–15% of your main-hand weapon’s damage.',
      'https://poe2db.tw/us/The_Fallen_Formation'],
     ['Life and Mana Regeneration copy','Allies in your Presence regenerate Life equal to 2–4% of your maximum Life per second and Mana equal to 2–4% of your maximum Mana per second.',
      'https://poe2db.tw/The_Fallen_Formation']
    ];
    out.append(create('p','The Armour and Evasion bonus above is a separate copy. These effects are alternatives, not combined rolls.'));
    for(const [name,text,url] of entries){
     const copy=create('section'),line=create('p',text+' '),ref=create('a','Exact variant ↗');
     ref.href=url;ref.target='_blank';ref.rel='noopener noreferrer';line.append(ref);copy.append(create('h5',name),line);out.append(copy);
    }
    const context=create('p'),other=create('a','Second variant reference ↗');
    other.href='https://poe2k.com/db/uniques/the-fallen-formation';other.target='_blank';other.rel='noopener noreferrer';context.append(other);out.append(context);
   }else out.append(create('p',profile.alternative_variants.map(v=>v.label).join(', ')+'. The stats above do not apply to these variants.'));

   section.append(out);
  }
  const refs=create('p');refs.className='entity-refs';
  for(const url of profile.sources.filter(url=>/^https:\/\/(vaal\.tools\/uniques\/[a-z0-9_]+\/|poe2db\.tw\/us\/[A-Za-z0-9_-]+)$/.test(url))){
   const a=create('a',url.startsWith('https://vaal.tools/')?'Vaal item data ↗':'PoE2DB ↗');
   a.href=url;a.target='_blank';a.rel='noopener noreferrer';refs.append(a);
  }
  if(refs.children.length)section.append(refs);
  return section;
 }
 // Exact display crosswalks: the full named 1.0.0b tooltip now shows these selected rolls.
 const helmetRollCorroboration=Object.freeze({
  'unique:abyssus:regular':['Conquerors_of_Wraeclast_uniques#:~:text=Abyssus',[
   ['Armour: 200–300% increased','(200–300)% increased Armour'],
   ['Critical Hit Chance: 30–40% increased','(30–40)% increased Critical Hit Chance'],
   ['All Attributes +10–20','+(10–20) to all Attributes']]],
  'unique:alpha-s-howl:regular':['Alphas_Howl',[
   ['Evasion Rating: 80–100% increased','(80–100)% increased Evasion Rating'],
   ['Cold Resistance +50–75%','+(50–75)% to Cold Resistance']]],
  'unique:corona-of-the-red-sun:regular':['Corona_of_the_Red_Sun',[
   ['Maximum Life +60–80','+(60–80) to maximum Life'],
   ['Fire Resistance +20–25%','+(20–25)% to Fire Resistance']]],
  'unique:fidelio:regular':['Conquerors_of_Wraeclast_uniques#:~:text=Fidelio',[
   ['Evasion and Energy Shield: 100–120% increased','(100–120)% increased Evasion and Energy Shield'],
   ['Dexterity and Intelligence +10–20','+(10–20) to Dexterity and Intelligence']]],
  'unique:myris-uxor:regular':['Myris_Uxor',[
   ['Evasion Rating: 40–60% increased','(40–60)% increased Evasion Rating'],
   ['Accuracy Rating +100–150','+(100–150) to Accuracy Rating'],
   ['Maximum Mana +40–60','+(40–60) to maximum Mana']]],
  'unique:the-black-insignia:regular':['The_Black_Insignia',[
   ['Evasion Rating: 70–100% increased','(70–100)% increased Evasion Rating'],
   ['Item rarity: 10–20% increased','(10–20)% increased Rarity of Items found'],
   ['Lightning Resistance +15–25%','+(15–25)% to Lightning Resistance']]]
 });
 function collapseHelmetRollCorroboration(body,row,envelope,profile){
  const proof=envelope.current_armour_next_v2;
  if(proof?.proof_pack!=='helmet8'||proof.source_build!=='1.0.0b'||
     ![...profile.querySelectorAll('a')].some(a=>a.href===proof.source))return;
  const review=helmetRollCorroboration[row.id];
  if(!review||row.kind!=='unique'||row.slot!=='Helmet'||row.variant!=='regular'||row.historical_identity)return;
  const [slug,pairs]=review,href='https://poe2db.tw/us/'+slug;
  const sections=[...body.querySelectorAll('[data-unique-roll-source]')].filter(el=>el.dataset.uniqueRollSource===href);
  if(sections.length!==1)return;
  const section=sections[0],[heading,rolls]=section.children;
  if(section.children.length!==2||heading.tagName!=='H4'||rolls.tagName!=='UL'||rolls.children.length!==pairs.length)return;
  const links=heading.querySelectorAll('a');
  if(links.length!==1||links[0].href!==href)return;
  const current=[...profile.querySelectorAll('li')].map(el=>el.firstChild?.textContent);
  if(!pairs.every(([shown,tooltip],index)=>rolls.children[index].tagName==='LI'&&rolls.children[index].textContent===shown&&
    current.filter(line=>line===tooltip).length===1))return;
  const link=links[0];
  if(link.parentElement!==heading)return;
  const prefix=link.previousSibling;
  if(prefix&&(prefix.nodeType!==3||prefix.textContent!=='Selected 1.0 rolls · '))return;
  if(!['PoE2DB ↗','Selected 1.0 rolls · PoE2DB ↗','Selected 1.0 rolls · PoE2DB'].includes(link.textContent))return;
  prefix?.remove();
  link.textContent='Matching 1.0 rolls · PoE2DB ↗';
  rolls.remove();
  section.dataset.helmetRollCorroboration='';
 }
 function renderNamedRingSocket(envelope,row,reviewed) {
  const data=envelope.current_named_ring_socket;
  const keyed={"unique:eshtera-s-path:regular": ["Sapphire", "https://vaal.tools/uniques/eshtera_s_path/"], "unique:safrin-s-resolve:regular": ["Ruby", "https://vaal.tools/uniques/safrin_s_resolve/"], "unique:zaida-s-longevity:regular": ["Emerald", "https://vaal.tools/uniques/zaida_s_longevity/"]};
  const expected=keyed[row.id];
  if(!data||!expected||row.kind!=='unique'||row.slot!=='Ring'||row.variant!=='regular'||row.historical_identity||
     data.build!=='1.0.0b'||data.socketCount!==1||data.jewel!==expected[0]||data.source!==expected[1]||
     !reviewed?.some(([label,value])=>label==='Compatible Jewels'&&value===data.jewel+' Jewels only'))return null;
  const block=create('section'),line=create('p','1 Jewel Socket · '+data.jewel+' Jewels only'),credit=create('p');
  const add=(label,url)=>{const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  block.dataset.currentNamedRingSocket='';credit.className='item-detail-source';
  credit.append(add('Named 1.0 item data ↗',data.source),' · ',add('Second socket source ↗',data.corroboration));
  block.append(create('h4','Jewel socket'),line,credit);
  const p=data.namedProfile;
  if(envelope.id===row.id&&p?.base==='Ring'&&p.explicit.length===3&&p.displayLevel===40&&
     /^https:\/\/poe2k\.com\/db\/uniques\/[a-z0-9-]+$/.test(p.rollSource)){
   const stats=create('section'), list=create('ul');
   stats.dataset.currentSocketRingNative='';
   stats.append(create('h4','Current item stats'),create('p','1.0.0b · Ring'));
   if(p.level===40&&p.effectiveRequirement?.effective===40&&
      /^https:\/\/poe2db\.tw\/us\/[A-Za-z_]+#:~:text=ItemFoundRarityIncrease$/.test(p.equipSource)){
    const gate=create('p','Equip requirements: level 40 · ');gate.className='item-detail-requirements';
    gate.append(add('Equip requirement source ↗',p.equipSource));stats.append(gate);
   }else if(row.id==='unique:eshtera-s-path:regular'&&p.level===null&&p.rawNamedLevel===0&&p.rawBaseLevel===0&&p.dropLevel===1){
    // Current Sapphire-jewel named tooltip reports Level 40; raw named/base requirements remain 0.
    // Vaal 1.0.1: 91ed102ec5f700c99bd234b5feee34442b0f98f8fe8f9e02ccc9d0edfe65108f
    // Poe2k named: 43eb594d23a6f00537c6d8cf80eb45db860343d2c716f42dc44c53c057705429
    // ExileNexus named: 93e1dbdea637ec09e50dbc3a38aa104294166b4df33b12dee4cbefd10e2f74ca
    const namedLevelSource=(
     [row,envelope.record].every(x=>x.name==="Eshtera's Path"&&x.kind==='unique'&&x.slot==='Ring'&&x.variant==='regular'&&!x.historical_identity)&&
     data.jewel==='Sapphire'&&data.socketCount===1&&data.source==='https://vaal.tools/uniques/eshtera_s_path/'&&
     data.corroboration==='https://exilenexus.com/poe2/uniques/eshteras-path'&&p.rollSource==='https://poe2k.com/db/uniques/eshteras-path'&&
     p.displayLevel===40&&p.effectiveRequirement===null&&p.equipSource===null&&p.level===null&&
     p.rawNamedLevel===0&&p.rawBaseLevel===0&&p.dropLevel===1&&p.archiveId==='unique:sekhema-s-resolve-cold:regular');
    const held=create('p',namedLevelSource?'Current named tooltips list Level 40 to equip.':
     'Tooltips show level 40. The level needed to equip this ring is unconfirmed.');
    held.dataset.socketRingEquipHold='';stats.append(held);
   }
   for(const text of p.explicit)list.append(create('li',text));
   list.dataset.socketRingModifiers='';
   const rolls=create('p');rolls.append(add('Second named stats source ↗',p.rollSource));
   stats.append(list,rolls);block.append(stats);
   const old=index.find(it=>it.id===p.archiveId&&it.historical_identity&&it.kind==='unique'&&it.slot==='Ring'&&it.variant==='regular');
   if(old&&p.historySource==='https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Sekhema%27s%20Resolve%20Unique%20Rings'){
    const past=create('details'),note=create('p','In 0.5.0, GGG renamed the variants and changed the resistance modifier on new copies. Existing copies did not get that change. ');
    past.dataset.socketRingHistory='';note.append(add('GGG 0.5.0 notes ↗',p.historySource));
    const previous=create('a','Open the archived '+old.name+' card');previous.href='#item='+encodeURIComponent(old.id);
    previous.dataset.socketRingArchiveLink='';
    const rememberArchiveKeyboard=event=>{
     const keyboard=event.type==='keydown'?event.key==='Enter'&&!event.repeat:event.detail===0;
     if(keyboard&&event.isTrusted&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)
      rememberItemLink(row.id,previous.hash,scrollY);
    };
    previous.addEventListener('keydown',rememberArchiveKeyboard);
    previous.addEventListener('click',rememberArchiveKeyboard);
    previous.addEventListener('pointerdown',event=>{
     if(event.isTrusted&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)
      rememberItemLink(row.id,previous.hash,null);
    });
    past.append(create('summary','Earlier version: '+old.name),note,previous);block.append(past);
   }
  }
  return block;
 }

 function renderSerpentHatch(envelope,row){
  const evidence=envelope.current_serpent_hatch;
  if(row.id!=='unique:serpent-s-egg:regular'||row.slot!=='Amulet'||row.variant!=='regular'||row.historical_identity||
     evidence?.build!=='1.0.0'||evidence.base!=='Gold Amulet'||
     evidence.sources.join('|')!=='https://www.poe2way.com/db/unique/serpent-s-egg/en|https://poe2k.com/db/uniques/serpents-egg')return null;
  const section=create('section'),list=create('ul'),credit=create('p');
  section.dataset.serpentHatch='';
  for(const type of evidence.types)list.append(create('li','+1–2 to Level of all '+type+' Spell Skills'));
  const add=(label,url)=>{const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  credit.className='item-detail-source';
  credit.append(add('1.0 named variants ↗',evidence.sources[0]),' · ',add('Second variant source ↗',evidence.sources[1]));
  section.append(create('h4','Hatched modifier'),create('p','Each documented hatched variant shows one of these modifiers.'),list,credit);
  return section;
 }

 function renderNamedJewelExamples(envelope,row){
  const data=envelope.current_named_jewel_examples;
  const expected={"unique:against-the-darkness:regular": ["https://poe2k.com/db/uniques/against-the-darkness", "https://poe2db.tw/us/Against_the_Darkness"], "unique:heart-of-the-well:regular": ["https://poe2k.com/db/uniques/heart-of-the-well", "https://poe2db.tw/us/Heart_of_the_Well"]}[row.id];
  if(!data||!expected||row.kind!=='unique'||row.slot!=='Jewel'||row.variant!=='regular'||row.historical_identity||
     data.version!=='1.0'||data.source!==expected[0]||data.corroboration!==expected[1]||
     data.base!==envelope.current_accessory_base?.base||data.examples.length!==3)return null;
  const section=create('section'),list=create('ul'),credit=create('p');
  section.dataset.namedJewelExamples='';
  for(const example of data.examples)list.append(create('li',example));
  const add=(label,url)=>{const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  credit.className='item-detail-source';
  credit.append(add('Named current rolls ↗',data.source),' · ',add('Second rolls source ↗',data.corroboration));
  section.append(create('h4',data.title),list,credit);
  return section;
 }

 function renderJewelsByCopyExtra(envelope,row){
  const jewel=envelope.current_named_jewel_examples,record=envelope.record;
  if(envelope.id!==row.id||record.kind!=='unique'||row.kind!=='unique'||row.slot!=='Jewel'||record.slot!==row.slot||
     row.variant!=='regular'||record.variant!==row.variant||row.historical_identity||record.name!==row.name||jewel?.version!=='1.0')return null;
  const data={
   'unique:heart-of-the-well:regular':['Heart of the Well','Diamond','Examples of Desecrated suffixes','heart-of-the-well','Heart_of_the_Well','Gain%201%20Rage%20on%20Melee%20Hit',
    ['Gain 1–2 Rage when Hit by an Enemy.','Gain 1 Rage on Melee Hit.']],
   'unique:against-the-darkness:regular':['Against the Darkness','Time-Lost Diamond','Possible extra-damage rolls','against-the-darkness','Against_the_Darkness','as%20Extra%20Chaos%20Damage',
    ['On some copies, allocated Notables in the jewel’s radius also grant 2–4% of Damage as extra Chaos, Cold, Fire, or Lightning, depending on the roll.']],
  }[row.id];
  if(!data)return null;
  const [name,base,title,slug,db,anchor,lines]=data;
  const src='https://poe2k.com/db/uniques/'+slug,dbSrc='https://poe2db.tw/us/'+db;
  if(row.name!==name||jewel.base!==base||envelope.current_accessory_base?.base!==base||
     jewel.source!==src||jewel.corroboration!==dbSrc)return null;
  const detail=create('section'),list=create('ul'),links=create('p');
  detail.dataset.namedJewelByCopyExtra=slug;
  for(const line of lines)list.append(create('li',line));
  for(const [label,href] of [['Named roll list ↗',src],['Second roll list ↗',dbSrc]]){
   const link=create('a',label);link.href=href+'#:~:text='+anchor;link.target='_blank';link.rel='noopener noreferrer';links.append(link,' ');
  }
  detail.append(create('h4',title),list,links);
  return detail;
 }

 function renderNamedRingNative(envelope,row){
  const amulet=row.slot==='Amulet';
  const data=amulet?envelope.current_named_amulet_native:envelope.current_named_ring_native;
  const expected=amulet?{"unique:astramentis:regular": "https://vaal.tools/uniques/astramentis/","unique:fixation-of-yix:regular": "https://vaal.tools/uniques/fixation_of_yix/","unique:idol-of-uldurn:regular": "https://vaal.tools/uniques/idol_of_uldurn/","unique:strugglescream:regular": "https://vaal.tools/uniques/strugglescream/","unique:carnage-heart:regular": "https://vaal.tools/uniques/carnage_heart/","unique:hinekora-s-sight:regular": "https://vaal.tools/uniques/hinekora_s_sight/","unique:surefooted-sigil:regular": "https://vaal.tools/uniques/surefooted_sigil/","unique:ligurium-talisman:regular": "https://vaal.tools/uniques/ligurium_talisman/", "unique:defiance-of-destiny:regular": "https://vaal.tools/uniques/defiance_of_destiny/", "unique:eye-of-chayula:regular": "https://vaal.tools/uniques/eye_of_chayula/", "unique:the-everlasting-gaze:regular": "https://vaal.tools/uniques/the_everlasting_gaze/", "unique:the-pandemonius:regular": "https://vaal.tools/uniques/the_pandemonius/", "unique:yoke-of-suffering:regular": "https://vaal.tools/uniques/yoke_of_suffering/", "unique:revered-resin:regular": "https://vaal.tools/uniques/revered_resin/", "unique:rondel-of-fragility:regular": "https://vaal.tools/uniques/rondel_of_fragility/", "unique:xoph-s-blood:regular": "https://vaal.tools/uniques/xoph_s_blood/"}:{"unique:perandus-seal:regular":"https://vaal.tools/uniques/perandus_seal/","unique:vigilant-view:regular":"https://vaal.tools/uniques/vigilant_view/","unique:snakepit:regular":"https://vaal.tools/uniques/snakepit/","unique:venopuncture:regular":"https://vaal.tools/uniques/venopuncture/","unique:icefang-s-orbit:regular":"https://vaal.tools/uniques/icefang_orbit/","unique:andvarius:regular": "https://vaal.tools/uniques/andvarius/","unique:berek-s-grip:regular": "https://vaal.tools/uniques/berek_s_grip/","unique:berek-s-pass:regular": "https://vaal.tools/uniques/berek_s_pass/","unique:berek-s-respite:regular": "https://vaal.tools/uniques/berek_s_respite/", "unique:blackheart:regular": "https://vaal.tools/uniques/blackheart/", "unique:death-rush:regular": "https://vaal.tools/uniques/death_rush/", "unique:ming-s-heart:regular": "https://vaal.tools/uniques/ming_s_heart/", "unique:original-sin:regular": "https://vaal.tools/uniques/original_sin/", "unique:seed-of-cataclysm:regular": "https://vaal.tools/uniques/seed_of_cataclysm/", "unique:the-taming:regular": "https://vaal.tools/uniques/the_taming/"};
  if(!data||row.kind!=='unique'||(!amulet&&row.slot!=='Ring')||row.variant!=='regular'||row.historical_identity||
     data.build!=='1.0.0b'||expected[row.id]!==data.source)return null;
  const section=create('section');
  if(amulet)section.dataset.namedAmuletNative='';
  else section.dataset.namedRingNative='';
  section.append(create('h4','Current stats'),create('p',data.base));
  if(Number.isInteger(data.level)&&data.level>0&&!data.equipHold){
   const requires=create('p','Equip requirements: level '+data.level);
   requires.className='item-detail-requirements';section.append(requires);
  }
  const groups=[['Built-in modifier',data.implicit],['Unique modifiers',data.explicit]];
  if(data.grants?.length)groups.push(['Granted skill',data.grants]);
  for(const [heading,lines] of groups){
   const list=create('ul');
   for(const line of lines)list.append(create('li',line));
   section.append(create('h5',heading),list);
  }
  const credit=create('p');credit.className='item-detail-source';
  const addLink=(label,url)=>{const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  credit.append(addLink('Named 1.0 item data ↗',data.source),' · ',
   addLink(data.corroborationScope==='native effects'?'Second native-effects source ↗':'Second named item source ↗',data.corroboration));
  const effectiveAmulet={
   'unique:carnage-heart:regular':'Carnage_Heart#:~:text=Strength',
   'unique:hinekora-s-sight:regular':'Hinekoras_Sight#:~:text=AllAttributes',
   'unique:surefooted-sigil:regular':'Surefooted_Sigil#:~:text=Dexterity',
   'unique:ligurium-talisman:regular':'Ligurium_Talisman#:~:text=LifeRegeneration',
   'unique:fixation-of-yix:regular':'Fixation_of_Yix#:~:text=AllAttributes',
   'unique:idol-of-uldurn:regular':'Idol_of_Uldurn#:~:text=Limit',
   'unique:strugglescream:regular':'Strugglescream#:~:text=MultipleEnchantmentsAllowed',
   'unique:revered-resin:regular':'Revered_Resin#:~:text=Strength',
   'unique:rondel-of-fragility:regular':'Rondel_of_Fragility#:~:text=IncreasedEnergyShield'
  }[row.id];
  if(amulet&&effectiveAmulet&&data.officialChange===envelope.record.change_source&&data.equipWitness?.effectiveRequirement===data.level&&
     data.equipWitness.source==='https://poe2db.tw/us/'+effectiveAmulet)
   credit.append(' · ',addLink('Equip requirement source ↗',data.equipWitness.source));
  const effectiveRing={
   'unique:perandus-seal:regular':['Perandus_Seal#:~:text=ItemFoundRarityIncrease',40],
   'unique:vigilant-view:regular':['Vigilant_View#:~:text=IncreasedAccuracy',26],
   'unique:snakepit:regular':['Snakepit#:~:text=IncreasedCastSpeed',32],
   'unique:original-sin:regular':['Original_Sin#:~:text=ChaosResistance',20],
   'unique:venopuncture:regular':['Venopuncture#:~:text=ChilledWhileBleeding',36],
   'unique:icefang-s-orbit:regular':['Icefang_Orbit#:~:text=ChilledWhilePoisoned',36]
  }[row.id];
  if(!amulet&&effectiveRing&&data.level===effectiveRing[1]&&data.equipProof?.effectiveLevel===data.level&&
     data.equipProof.source==='https://poe2db.tw/us/'+effectiveRing[0])
   credit.append(' · ',addLink('Equip requirement source ↗',data.equipProof.source));
  const berek={
   'unique:berek-s-grip:regular':['Grip','Shocked'],
   'unique:berek-s-pass:regular':['Pass','Chilled'],
   'unique:berek-s-respite:regular':['Respite','Ignited']
  }[row.id];
  if(!amulet&&berek&&data.equipProof?.effectiveLevel===42&&data.level===42&&
     data.equipProof.source==='https://poe2db.tw/us/Bereks_'+berek[0]+'#:~:text='+berek[1]+'GroundOnWindSkills')
   credit.append(' · ',addLink('Equip requirement source ↗',data.equipProof.source));
  section.append(credit);
  if(amulet&&row.id==='unique:the-everlasting-gaze:regular'&&envelope.id===row.id&&row.name==='The Everlasting Gaze'&&
     data.base==='Azure Amulet'&&data.grants?.includes('Blessing of Lunaris')&&
     data.corroboration==='https://poe2k.com/db/uniques/the-everlasting-gaze'&&
     envelope.record.change_source==='ggg-100-catalogue-documented-the-everlasting-gaze'){
   const note=create('p','Spend Energy Shield to gain a 10-second buff that adds Cold damage to spells. Cold spell hits call down Moonbeams during the buff. Blessing has a 20-second base cooldown; Moonbeam has its own 2.5-second base cooldown. ');
   note.dataset.blessingOfLunarisTiming='';
   note.append(addLink('1.0.0b skill data ↗','https://vaal.tools/skills/blessing_of_lunaris/'),' · ',
    addLink('Second skill reference ↗','https://poe2db.tw/us/Blessing_of_Lunaris'));
   section.append(note);
   const range=envelope.current_gaze_lunaris_range;
   if(data.level===null&&data.equipHold?.regularBaseId===2600&&range?.build==='1.0.0c'&&range.unique_id===142&&
      range.base_id===2600&&range.skill==='Blessing of Lunaris'&&range.line_index===0&&range.min===1&&range.max===20&&range.source===data.source){
    const rank=create('p','Blessing of Lunaris: item data lists levels 1–20; the levels you can actually obtain are not confirmed.');
    rank.dataset.gazeLunarisRange='';section.append(rank);
   }
  }
  if(amulet&&row.id==='unique:rondel-of-fragility:regular'&&row.name==='Rondel of Fragility'&&
     envelope.record?.name===row.name&&data.base==='Lunar Amulet'&&data.heldDisplayWitness?.namedId===149&&
     data.grants?.includes('Empower Medallion')&&data.officialChange==='ggg-100-unique-rondel-of-fragility'){
   const note=create('p','Channel Empower Medallion to add stages and refresh the buff. Each stage gives 50% increased bonuses from your equipped amulet. ');
   note.dataset.empowerMedallionStages='';
   note.append(addLink('Empower Medallion skill data ↗','https://vaal.tools/skills/empower_medallion/'));
   section.append(note);
   const range=envelope.current_rondel_empower_range;
   if(envelope.id===row.id&&data.level===14&&range?.build==='1.0.0c'&&range.unique_id===149&&range.base_id===2604&&
      range.skill==='Empower Medallion'&&range.line_index===0&&range.min===1&&range.max===20&&range.source===data.source){
    const rank=create('p','Empower Medallion: item data lists levels 1–20; the levels you can actually obtain are not confirmed.');
    rank.dataset.empowerMedallionRange='';
    section.append(rank);
   }
  }
  if(amulet&&row.id==='unique:ligurium-talisman:regular'&&row.name==='Ligurium Talisman'&&
     envelope.record?.name===row.name&&data.base==='Lapis Amulet'&&
     data.grants?.includes('Self Sacrifice')&&data.officialChange==='ggg-100-unique-ligurium-talisman'){
   const note=create('p','Self Sacrifice spends 20% of your maximum Life and recovers Energy Shield over 4 seconds. See the granted-skill reference.');
   note.dataset.liguriumSelfSacrifice='';
   section.append(note);
   const range=envelope.current_ligurium_self_sacrifice_range;
   if(envelope.id===row.id&&data.level===35&&range?.build==='1.0.0c'&&range.unique_id===148&&range.base_id===2603&&
      range.skill==='Self Sacrifice'&&range.line_index===0&&range.min===1&&range.max===20&&range.source===data.source){
    const rank=create('p','Self Sacrifice: item data lists levels 1–20; the levels you can actually obtain are not confirmed.');
    rank.dataset.liguriumSelfSacrificeRange='';section.append(rank);
   }
  }
  if(amulet&&row.id==='unique:surefooted-sigil:regular'&&row.name==='Surefooted Sigil'&&
     envelope.record?.name===row.name&&data.base==='Jade Amulet'&&data.officialChange==='ggg-100-unique-surefooted-sigil'&&
     data.explicit?.includes('Skills which leap into the air grant Agility when you land')){
   const note=create('p','Land after a leaping skill to gain Agility. It gives you the benefits of Sprinting until you move 6 metres. ');
   note.dataset.surefootedAgility='';
   note.append(addLink('Agility game data ↗','https://vaal.tools/mechanics/agility/'));
   section.append(note);
  }
  const instill=data.instillHistory;
  if(amulet&&row.id==='unique:strugglescream:regular'&&instill?.version==='0.4.0'&&
     instill.previousAdditional===2&&instill.currentAdditional===3&&
     instill.source==='https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Strugglescream%20now%20has'){
   const history=create('details'),note=create('p','In 0.4.0, GGG raised the number of additional Instilled modifiers from 2 to 3. ');
   history.dataset.namedAmuletInstillHistory='';
   note.append(addLink('GGG 0.4.0 notes ↗',instill.source));
   history.append(create('summary','0.4.0 change: one more Instilled modifier'),note);section.append(history);
  }
  return section;
 }

 function collapseOriginalSinRollDuplicates(body,row,record,profile){
  const vaal='https://vaal.tools/uniques/original_sin/', alternate='https://poe2k.com/db/uniques/original-sin', db='https://poe2db.tw/us/Original_Sin';
  const data=record.current_named_ring_native;
  if(row.id!=='unique:original-sin:regular'||record.id!==row.id||row.name!=='Original Sin'||record.record.name!==row.name||
     row.kind!=='unique'||record.record.kind!==row.kind||row.slot!=='Ring'||record.record.slot!==row.slot||
     row.variant!=='regular'||record.record.variant!==row.variant||row.historical_identity||
     data?.build!=='1.0.0b'||data.base!=='Amethyst Ring'||data.source!==vaal||data.corroboration!==alternate||
     profile.parentElement!==body||!profile.hasAttribute('data-named-ring-native'))return;
  const roleLine=(label,text)=>[...profile.querySelectorAll(':scope > h5')].filter(h=>h.textContent===label&&
   h.nextElementSibling?.tagName==='UL'&&[...h.nextElementSibling.children].filter(li=>li.tagName==='LI'&&li.textContent===text).length===1).length===1;
  if(!roleLine('Built-in modifier','+7–13% to Chaos Resistance')||
     !roleLine('Unique modifiers','+17–23% to Chaos Resistance')||
     ![vaal,alternate].every(href=>[...profile.querySelectorAll('a')].filter(a=>a.href===href).length===1))return;
  const selected=[...body.querySelectorAll('[data-unique-roll-source]')].filter(s=>s.dataset.uniqueRollSource===db);
  if(selected.length!==1)return;
  const [block]=selected,[heading,list]=block.children;
  if(block.children.length!==2||heading.tagName!=='H4'||list.tagName!=='UL'||list.children.length!==2||
     heading.querySelectorAll('a').length!==1||heading.querySelector('a').href!==db||
     !heading.textContent.startsWith('Selected 1.0 rolls')||
     !['Chaos Resistance (first roll) +7–13%','Additional Chaos Resistance +17–23%'].every((text,i)=>
      list.children[i].tagName==='LI'&&list.children[i].textContent===text))return;
  const link=heading.querySelector('a');
  link.textContent='Matching 1.0 resistance ranges · PoE2DB ↗';
  heading.replaceChildren(link);
  list.remove();
 }

 function renderCurrentUnique(envelope,row){
  const {record,current_unique_profile:profile,sources,before_comparisons}=envelope;
  if(!profile||row.kind!=='unique'||record.kind!=='unique'||row.variant!=='regular'||record.variant!=='regular'||
     row.historical_identity||row.name!==profile.name||record.name!==profile.name||
     row.slot!==profile.slot||record.slot!==profile.slot)return null;
  const link=(label,url)=>{
   const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  };
  const block=create('section');block.dataset.currentUniqueProfile='';
  if(profile.evidence==='pob_repoe'){
   const oldAtsak=envelope.id===row.id&&row.id==="unique:atsak-s-sight:regular"&&row.name==="Atsak's Sight"&&
    profile.unique_id===74&&profile.base==="Veiled Mask"&&profile.pob_file==="helmet.lua"&&
    profile.stats.filter(([k,v,l])=>k==="fixed_effect"&&v==="Critical Hits Poison the enemy"&&l===485).length===1;
   const atsak=exactCurrentAtsak(envelope,row);
   const [first,last]=profile.source_lines,heading=create('h4',oldAtsak&&!atsak?'1.0.0b reference stats':'Current stats'),info=create('p');
   block.dataset.currentUniqueReference='';
   const pob='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/'+profile.pob_file+'#L'+first+'-L'+last;
   const baseUrl='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items/'+encodeURIComponent(profile.base_file);
   info.className='item-detail-base';
   info.textContent=profile.base;
   block.append(heading,info);
   const fields=[];
   const verification=envelope.named_body_equip||envelope.named_armour_equip;
   const sources={'Body armour':'https://poe2db.tw/Body_Armours',Helmet:'https://poe2db.tw/us/Helmets',Gloves:'https://poe2db.tw/us/Gloves',Boots:'https://poe2db.tw/us/Boots'};
   const focus=row.slot==='Focus'&&envelope.named_focus_equip;
   const focusSources=new Set(["https://poe2k.com/db/uniques/apeps-supremacy", "https://vaal.tools/uniques/deathrattle/", "https://poe2k.com/db/uniques/serpents-lesson", "https://vaal.tools/uniques/the_eternal_spark/"]);
   const namedFocus=focus&&focus.base===profile.base&&focusSources.has(focus.source)?focus:null;
   const namedArmour=verification&&verification.base===profile.base&&Object.hasOwn(sources,row.slot)&&
     /^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(verification.source)&&
     verification.corroboration===sources[row.slot]?verification:null;
   const maceSource={
    'unique:quecholli:regular':'https://mobalytics.gg/poe-2/database/weapons/quecholli',
    'unique:the-hammer-of-faith:regular':'https://mobalytics.gg/poe-2/database/weapons/the-hammer-of-faith'
   }[row.id];
   const mace=envelope.named_mace_equip;
   const namedMace=maceSource&&row.slot==='Mace'&&mace?.source===maceSource&&mace.base===profile.base?mace:null;
   const ranged=(row.slot==='Bow'||row.slot==='Crossbow')&&envelope.named_ranged_equip;
   const rangedSources=new Set(["https://vaal.tools/uniques/lioneye_s_glare/", "https://vaal.tools/uniques/quill_rain/", "https://vaal.tools/uniques/splinterheart/", "https://vaal.tools/uniques/rampart_raptor/"]);
   const namedRanged=ranged&&ranged.base===profile.base&&rangedSources.has(ranged.source)?ranged:null;
   const heldArmour=(row.slot==='Body armour'||row.slot==='Boots')&&envelope.named_held_armour_equip;
   const heldArmourSources=new Set(["https://vaal.tools/uniques/corpsewade/", "https://vaal.tools/uniques/the_rat_cage/", "https://vaal.tools/uniques/vis_mortis/"]);
   const namedHeldArmour=heldArmour&&heldArmour.base===profile.base&&heldArmourSources.has(heldArmour.source)?heldArmour:null;
   const specialGate=(row.slot==='Talisman'||row.id==='unique:shyaba:regular')&&envelope.named_talisman_shyaba_equip;
   const specialGateSources=new Set(["https://vaal.tools/uniques/surge_of_the_tide/", "https://vaal.tools/uniques/the_flesh_poppet/", "https://vaal.tools/uniques/shyaba/"]);
   const namedSpecialGate=specialGate&&specialGate.base===profile.base&&specialGateSources.has(specialGate.source)?specialGate:null;
   const named=namedFocus||namedRanged||namedHeldArmour||namedSpecialGate||namedArmour||namedMace;
   const heldLevel=row.id==='unique:deathrattle:regular'&&namedFocus?.equipHold?.reason==='display_fallback_matches_drop_level_only';
   if(!heldLevel&&!named&&profile.unique_equip_level)fields.push('Unique equip level: '+profile.unique_equip_level[0]);
   const {level,strength:str,dexterity:dex,intelligence:int}=(named?.equip||profile.base_equip||{});
   const starterHelm={
    'unique:innsmouth:regular':['Innsmouth','Shabby Hood',49,'FourHelmetDex1','innsmouth',2392],
    'unique:wings-of-caelyn:regular':['Wings of Caelyn','Rusted Greathelm',43,'FourHelmetStr1','wings_of_caelyn',2381],
    'unique:luminous-pace:regular':['Luminous Pace','Straw Sandals',108,'FourBootsInt1','luminous_pace',2500]
   }[row.id];
   const heldHelmetLevel=starterHelm&&envelope.id===row.id&&['Helmet','Boots'].includes(row.slot)&&row.slot===profile.slot&&row.kind==='unique'&&row.variant==='regular'&&
    !row.historical_identity&&row.name===starterHelm[0]&&profile.base===starterHelm[1]&&profile.unique_id===starterHelm[2]&&
    profile.base_metadata==='Metadata/Items/Armours/'+(row.slot==='Boots'?'Boots/':'Helmets/')+starterHelm[3]&&
    profile.pob_file===(row.slot==='Boots'?'boots.lua':'helmet.lua')&&
    namedArmour?.source==='https://vaal.tools/uniques/'+starterHelm[4]+'/'&&profile.base_equip?.level===1&&level===1&&
    !str&&!dex&&!int&&!profile.unique_equip_level;
   const gates=[!heldHelmetLevel&&(named||!profile.unique_equip_level)&&level?'level '+level:'',str?str+' Strength':'',dex?dex+' Dexterity':'',int?int+' Intelligence':''].filter(Boolean);
   if(!heldLevel&&gates.length)fields.push((named?'Equip requirements: ':'Base requirements: ')+gates.join(', '));
   if(namedFocus&&!heldLevel)block.dataset.namedFocusEquip='verified';
   if(heldLevel)block.dataset.namedFocusLevelHeld='';
   if(namedRanged)block.dataset.namedRangedEquip='verified';
   if(namedHeldArmour)block.dataset.namedHeldArmourEquip='verified';
   if(namedSpecialGate)block.dataset.namedTalismanShyabaEquip='verified';
   if(namedSpecialGate&&row.id==='unique:shyaba:regular'&&profile.base_equip?.strength===52)fields.push('Bare base requirement: 52 Strength before the item’s modifiers');
   if(namedHeldArmour&&row.id==='unique:the-rat-cage:regular'&&profile.base_equip?.dexterity===54)fields.push('Bare base requirement: 54 Dexterity before the item’s modifier');
   if(namedFocus&&!heldLevel)block.dataset.namedFocusEquip='verified';
   if(heldLevel)block.dataset.namedFocusLevelHeld='';
   if(namedArmour&&!heldHelmetLevel){
    block.dataset.namedArmourEquip='1.0.0b';
    if(row.slot==='Body armour')block.dataset.namedBodyEquip='1.0.0b';
   }
   const names={armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',ward:'Ward'};
   const defence=Object.entries(profile.base_defences||{}).map(([key,value])=>value+' '+names[key]);
   if(defence.length)fields.push('Base defence before modifiers: '+defence.join(', '));
   if(fields.length){
    const base=create('p',fields.join(' · '));base.className='item-detail-requirements';block.append(base);
   }
   if(heldHelmetLevel){
    const note=create('p','Equip level unverified. In the 1.0 item data, level 1 is the base’s drop level. ');
    note.dataset.armourEquipLevelHold='';
    note.append(link('Exact item and base data ↗',namedArmour.source+'#:~:text='+starterHelm[5]));
    block.append(note);
   }
   const deathrattleSpell=row.id==='unique:deathrattle:regular'&&row.name==='Deathrattle'&&row.slot==='Focus'&&
    profile.unique_id===133&&profile.base==='Twig Focus'&&profile.pob_file==='focus.lua'&&
    namedFocus?.source==='https://vaal.tools/uniques/deathrattle/'&&
    profile.stats.filter(([kind,text,line])=>kind==='range'&&text==='(20-40)% increased Spell Damage'&&line===31).length===1;
   const spark=envelope.current_eternal_spark_recovery;
   const sparkCurrent=envelope.id===row.id&&row.id==='unique:the-eternal-spark:regular'&&row.slot==='Focus'&&row.name==='The Eternal Spark'&&row.kind==='unique'&&row.variant==='regular'&&
    profile.unique_id===137&&profile.base==='Crystal Focus'&&profile.pob_file==='focus.lua'&&spark?.build==='1.0.0c'&&spark.unique_id===137&&spark.base_id===2580&&
    spark.source==='https://vaal.tools/uniques/the_eternal_spark/'&&spark.corroboration==='https://poe2db.tw/us/The_Eternal_Spark'&&
    spark.retains==='40% increased Mana Regeneration Rate'&&spark.current==='100% more Mana Recovery from Flasks'&&
    JSON.stringify(spark.replaces)===JSON.stringify(['fixed_numeric','40% increased Mana Regeneration Rate while stationary',58])&&
    profile.stats.filter(x=>JSON.stringify(x)===JSON.stringify(spark.replaces)).length===1&&
    profile.stats.filter(([k,v])=>k==='fixed_numeric'&&v===spark.retains).length===1;
   const visibleProfile=deathrattleSpell?{...profile,stats:profile.stats.filter(([,text,line])=>
    !(text==='(20-40)% increased Spell Damage'&&line===31))}:sparkCurrent?{...profile,stats:profile.stats.filter(x=>
     JSON.stringify(x)!==JSON.stringify(spark.replaces))}:atsak?{...profile,stats:profile.stats.map(x=>
      JSON.stringify(x)===JSON.stringify(atsak.replaces)?[x[0],atsak.current,x[2]]:x)}:profile;
   block.append(...renderCurrentUniqueModifiers(row,visibleProfile));
   if(atsak){
    const current=[...block.querySelectorAll('[data-unique-modifier-kind]')].find(x=>x.textContent===atsak.current);
    if(current)current.dataset.atsakCurrentPoison='1.0.0c';
    const verified=create('p');verified.append(link('1.0.0c named item data ↗',atsak.source));block.append(verified);
    const previous=create('details');previous.dataset.atsakOlderPoison='';
    const text=create('p',atsak.replaces[1]+' · ');text.append(link('Old modifier reference ↗',pob));
    previous.append(create('summary','1.0.0b Poison trigger (older)'),text);block.append(previous);
   }
   if(sparkCurrent){
    const stats=block.querySelector('ul:last-of-type'),mod=create('li',spark.current);
    mod.dataset.uniqueModifierKind='fixed_numeric';
    mod.dataset.eternalSparkFlaskRecovery='1.0.0c';stats.append(mod);
    const note=create('p','You don’t need to stand still for the Mana regeneration bonus. Flasks give you twice as much Mana back. ');
    note.append(link('1.0.0c item tooltip ↗',spark.source),' · ',link('Matching item stats ↗',spark.corroboration));
    block.append(note);
   }
   if(deathrattleSpell){
    const note=create('p');
    note.dataset.itemDeathrattleSpellConflict='';
    note.append('Spell damage is unresolved: the shown tooltip says 13–16% more, but the raw 1.0.0b item text says 20–40% increased. ',
     link('Vaal tooltip and raw item data ↗',namedFocus.source),' · ',
     link('PoE2DB modifier ↗','https://poe2db.tw/us/Deathrattle#:~:text=more%20Spell%20Damage'));
    block.append(note);
   }
   const credit=create('p');credit.className='item-detail-source';
   credit.append(link('Path of Building reference ↗',pob));
   if(fields.length)credit.append(' · ',link('Base item data ↗',baseUrl));
   if(namedArmour&&!heldHelmetLevel)credit.append(' · ',link('Vaal equip requirements ↗',namedArmour.source),' · ',link('PoE2DB equip requirements ↗',namedArmour.corroboration));
   if(namedRanged){
    credit.append(' · ',link('Named weapon requirements ↗',namedRanged.source));
    if(namedRanged.corroboration)credit.append(' · ',link('Second requirements source ↗',namedRanged.corroboration));
   }
   if(namedHeldArmour){
    credit.append(' · ',link('Named armour requirements ↗',namedHeldArmour.source));
    if(namedHeldArmour.corroboration)credit.append(' · ',link('Second requirements source ↗',namedHeldArmour.corroboration));
   }
   if(namedSpecialGate){
    credit.append(' · ',link('Named weapon requirements ↗',namedSpecialGate.source));
    if(namedSpecialGate.corroboration)credit.append(' · ',link('Second requirements source ↗',namedSpecialGate.corroboration));
   }
   if(namedMace)credit.append(' · ',link('Mobalytics equip requirements ↗',namedMace.source));
   if(namedFocus){
    credit.append(' · ',link(heldLevel?'Named Focus reference ↗':'Named Focus requirements ↗',namedFocus.source));
    if(namedFocus.corroboration)credit.append(' · ',link('Second requirements source ↗',namedFocus.corroboration));
   }
   block.append(credit);
   return [block];
  }
  const base=create('p',profile.base),credit=create('p');
  base.className='item-detail-base';credit.className='item-detail-source';
  credit.append(link('1.0 item data ↗',profile.source));
  block.append(create('h4','Current stats'),base);
  // These directly verified card profiles carry the implicit role in their exact field labels.
  let stats=null,implicitMode=false;
  for(const [label,value] of profile.stats){
   const isImplicit=value.endsWith(' (implicit)')||(row.id==='unique:headhunter:regular'&&label==='Stun Threshold');
   if(!stats||isImplicit!==implicitMode){
    stats=create('dl');
    if(isImplicit){
     stats.dataset.itemProfileImplicits='';
     block.append(create('h5','Implicits (built-in modifiers)'));
    }else if(implicitMode){
     block.append(create('h5','Item modifiers'));
    }
    block.append(stats);implicitMode=isImplicit;
   }
   stats.append(create('dt',label),create('dd',value));
  }
  if(row.id==='unique:headhunter:regular'){
   const conflict=create('details');conflict.dataset.itemImplicitConflict='';
   const note=create('p','Path of Building lists 1–3 Charm Slots; the item reference above lists 1–2. ');
   note.append(link('Path of Building ↗','https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/belt.lua#L110-L118'));
   conflict.append(create('summary','Charm Slots: sources disagree'),note);
   block.append(conflict);
  }
  const hold=profile.equip_level_hold;
  if(row.id==='unique:crown-of-the-victor:regular'&&profile.unique_id===66&&profile.base_id===2423&&
     hold?.named_req_level===0&&hold.base_req_level===0&&hold.base_drop_level===5&&
     hold.source==='https://vaal.tools/uniques/crown_of_the_victor/#:~:text=Raw%20Data'){
   const note=create('p','Level 5 is the base helmet’s drop level. It doesn’t confirm what level you need to wear Crown of the Victor. ');
   note.dataset.crownEquipLevelHeld='';note.append(link('Item data ↗',hold.source));block.append(note);
  }
  block.append(credit);
  const out=[block],patch=create('details');
  patch.dataset.currentUniquePatch='';
  const field=record.fields.documented_update,policy=record.fields.existing_copy_policy,proof=sources[record.change_source];
  if(row.id==='unique:headhunter:regular'){
   const prefix='1.0 patch notes: +10–20 Strength; +10–20 Dexterity. ';
   const before=renderBeforeComparisons(record,before_comparisons);
   if(record.change_evidence!=='documented_change'||field?.source!==record.change_source||
      policy?.source!==record.change_source||field.status!=='official'||policy.status!=='official'||
      !field.value.startsWith(prefix)||proof?.kind!=='official'||proof.version!=='1.0.0'||!proof.item_keys?.includes(row.id)||!before)return null;
   const corruption=create('p',field.value.slice(prefix.length)+' ');
   corruption.append(link('Read official source ↗',proof.url));
   patch.append(create('summary','Patch changes · 1.0'),
    create('p','Strength and Dexterity now roll lower.'),
    create('p',policy.value),corruption,before);
   out.push(patch);
   const earlier=create('details');earlier.dataset.headhunterEarlierDuration='';
   const note=create('p','In 0.2.1, stolen enemy modifiers went from 20 to 60 seconds. Existing copies changed automatically. ');
   note.append(link('GGG 0.2.1 notes ↗','https://www.pathofexile.com/forum/view-thread/3787044#:~:text=Headhunter%20now%20steals'));
   earlier.append(create('summary','Earlier change · stolen modifier duration'),note);
   out.push(earlier);
  }else if(profile.older_patch){
   const note=create('p','Before 0.2.0, item rarity rolled 10–20%. The patch lowered the top roll. ');
   note.append(link('Read official source ↗',profile.older_patch));
   patch.append(create('summary','Patch changes · 0.2.0'),note);
   out.push(patch);
  }
  return out;
 }
 const parryOffhandSwords=new Set(["base:broadsword:regular","base:charred-shortsword:regular","base:commander-sword:regular","base:cutlass:regular","base:dark-blade:regular","base:falchion:regular","base:gothic-sword:regular","base:imperial-sword:regular","base:kalguuran-shortsword:regular","base:kopis:regular","base:machete:regular","base:messer:regular","base:molten-shortsword:regular","base:mortuary-sword:regular","base:runic-shortsword:regular","base:sabre:regular","base:sanctuary-sword:regular","base:scimitar:regular","base:shortsword:regular","base:sickle-sword:regular","base:slaughter-blade:regular","base:treasured-blade:regular","base:vampiric-sword:regular"]);
 function exactTrapGrant(record,row,trait) {
  const slug=row.id.match(/^base:(amphora|arsonist-s|basket|bladed|brazier|clamping|clay|clockwork|conduit|heavy|hook|jaw|lead|lethal|masterwork|mechanised|medallion|refined|snare|spike|urn|voltaic)-trap:regular$/)?.[1];
  const fixed={amphora:['Release Toxins',16],conduit:['Conduit',10],urn:['Release Toxins',5],voltaic:['Conduit',17]}[slug];
  const expected=fixed?[1,fixed[1]]:[1], build=fixed?'1.0.0c':slug==='arsonist-s'?'1.0.0b':'1.0';
  const data=trait?.grant_levels;
  if(!slug||row.kind!=='base'||record.kind!=='base'||row.slot!=='Trap'||record.slot!==row.slot||
     row.variant!=='regular'||record.variant!==row.variant||row.historical_identity||row.renamed_to||
     trait.name!==row.name||record.name!==row.name||trait.role!=='granted_skill'||trait.value!=='Shrapnel Trap'||
     data?.build!==build||data.aux!==(fixed?.[0]??null)||
     data.levels?.length!==expected.length||!expected.every((n,i)=>n===data.levels[i])||data.source!=='https://vaal.tools/items/trap_tool_'+slug.replaceAll('-','_')+'_trap/')return null;
  return data;
 }
 function currentBaseTrait(record,row,trait) {
  if(!trait||row.kind!=='base'||record.kind!=='base'||row.historical_identity||row.renamed_to||
    trait.name!==row.name||row.name!==record.name||trait.slot!==row.slot||row.slot!==record.slot||
    trait.variant!==row.variant||row.variant!==record.variant)return [];
  if(trait.role==='base_movement_penalty'&&row.slot==='Body armour'&&row.variant==='regular'&&
     [3,4,5].includes(trait.value)&&trait.sources?.[0]==='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json'){
   const list=create('dl'), value=create('dd',trait.value+'% reduced Movement Speed'), link=create('a','1.0 game files ↗');
   link.href=trait.sources[0];link.target='_blank';link.rel='noopener noreferrer';
   list.dataset.itemBaseMovementPenalty='';value.append(' ',link);
   if(trait.base_reference_only===true)value.append(' · Base reference only');
   list.append(create('dt','Base movement penalty'),value);return [list];
  }
  if(trait.role==='shield_base_movement_penalty'){
   const movement=shieldBaseMovement(row,trait);
   return movement?[movement]:[];
  }
  if(trait.role!=='granted_skill')return [];
  const trap=exactTrapGrant(record,row,trait);
  if(trap){
   const list=create('dl'), skill=create('dd','Shrapnel Trap: level 1'+(trap.aux?'; '+trap.aux+': level '+trap.levels[1]:'')+'. ');
   const v=create('a',trap.build+' game-file extract ↗'), n=create('a','PoE2DB grant names ↗');
   v.href=trap.source;n.href=trait.sources[0];
   for(const link of [v,n]){link.target='_blank';link.rel='noopener noreferrer';}
   skill.append(v,' · ',n);list.dataset.currentBaseTrait=trait.role;list.dataset.exactTrapGrantLevels='';
   list.append(create('dt','Base grant levels'),skill);return [list];
  }
  const swordOffhand=trait.value==='Parry'&&trait.variant==='regular'&&trait.slot==='One Hand Sword'&&parryOffhandSwords.has(row.id);
  const daggerOffhand=row.id==='base:parrying-dagger:regular'&&row.name==='Parrying Dagger'&&
   row.slot==='Dagger'&&row.variant==='regular'&&trait.value==='Parry'&&
   trait.sources[0]==='https://poe2db.tw/us/Daggers#:~:text=Parrying%20Dagger';
  const grantText=daggerOffhand?'Parry (when equipped in your off hand)':
   swordOffhand?'Parry (off-hand sword when dual-wielding swords)':trait.value;
  const list=create('dl'),value=create('dd',grantText),link=create('a','PoE2DB ↗');
  if(daggerOffhand)list.dataset.daggerParryCondition='';
  link.href=trait.sources[0];link.target='_blank';link.rel='noopener noreferrer';
  value.append(' ',link);
  if(swordOffhand){
   const condition=create('a','Sword rules ↗');condition.href='https://poe2db.tw/us/Swords';
   condition.target='_blank';condition.rel='noopener noreferrer';
   value.append(' · ',condition);list.dataset.swordParryCondition='';
  }
  list.append(create('dt','Granted skill'),value);
  list.dataset.currentBaseTrait=trait.role;
  if(row.id==='base:war-spear:runeforged'&&row.name==='War Spear'&&row.slot==='Spear'&&row.variant==='runeforged'&&
     trait.value==='Spear Throw'&&trait.sources[0]==='https://poe2db.tw/us/Spears#:~:text=Runeforged%20War%20Spear'){
   const builtIn=create('dl'),amt=create('dd','25–35% increased Projectile Speed with this Weapon. ');
   builtIn.dataset.runeforgedWarSpearImplicit='';
   for(const [label,href] of [['1.0.0b item data ↗','https://vaal.tools/items/spear_runeforged_war_spear/'],
    ['Exact spear reference ↗','https://poe2db.tw/us/Runeforged_War_Spear']]){
    const source=create('a',label);source.href=href;source.target='_blank';source.rel='noopener noreferrer';amt.append(source,' ');
   }
   builtIn.append(create('dt','Implicit (built-in modifier)'),amt);
   return [list,builtIn];
  }
  const movement=shieldBaseMovement(row,trait.movement);
  return movement?[list,movement]:[list];
 }
 function shieldBaseMovement(row,mv) {
  const shieldPrefixes={'Tower Shield':'tower_shield','Crest Shield':'crest_shield','Targe':'targe'};
  const prefix=shieldPrefixes[row.slot], slug=row.id.match(/^base:([a-z-]+):regular$/)?.[1];
  if(!mv||!prefix||!slug||row.variant!=='regular'||mv.role!=='shield_base_movement_penalty'||
     mv.name!==row.name||mv.slot!==row.slot||mv.variant!==row.variant||
     mv.value!==(row.slot==='Tower Shield'?3:1.5)||
     mv.source!=='https://vaal.tools/items/'+prefix+'_'+slug.replaceAll('-','_')+'/')return null;
  const movement=create('dl'), amount=create('dd',mv.value+'% reduced Movement Speed'), ref=create('a',mv.evidence==='1.0 game-file extract'?'1.0 game-file extract ↗':'1.0.0b item data ↗');
  movement.dataset.itemShieldBaseMovementPenalty='';
  ref.href=mv.source;ref.target='_blank';ref.rel='noopener noreferrer';
  amount.append(' ',ref);movement.append(create('dt','Base movement penalty'),amount);
  return movement;
 }
 function renderExactSilksRegular(envelope,row,record){
  const p=envelope?.current_silks_regular_profile;
  if(envelope?.id!==row.id||row.id!=='unique:silks-of-veneration:regular'||row.historical_identity||
     ![row,record].every(x=>x.name==='Silks of Veneration'&&x.kind==='unique'&&x.variant==='regular'&&x.slot==='Body armour')||
     record.identity_evidence?.status!=='historical'||record.identity_evidence.version!=='0.5.5'||record.change_source||
     p?.build!=='1.0.0c'||p.unique_id!==294||p.base_id!==2336||p.base!=='Arcane Raiment'||p.base_metadata!=='FourBodyInt14'||
     p.excluded_forged_base_id!==5440||p.named_req_level!==0||p.base_req_level!==0||p.base_drop_level!==67||
     p.tooltip_level!==67||p.intelligence!==121||
     p.sources?.join('|')!=='https://vaal.tools/uniques/silks_of_veneration/|https://mobalytics.gg/poe-2/database/armours/silks-of-veneration'||
     p.implicits?.join('|')!=='+1 to maximum Elemental Infusions'||
     p.explicit?.join('|')!=='150–200% increased Energy Shield|+30–50 to Spirit|+20–30 to Intelligence|30–50% increased Energy Shield Recharge Rate|Current Energy Shield also grants Elemental Damage reduction')return null;
  const section=create('section');section.dataset.currentSilksRegular='1.0.0c';
  section.append(create('h4','Regular item stats'),create('p','1.0.0c · Arcane Raiment'));
  const requires=create('dl');requires.dataset.silksEquipment='';
  requires.append(create('dt','Tooltip level'),create('dd',String(p.tooltip_level)),create('dt','Intelligence required'),create('dd',String(p.intelligence)));
  section.append(requires,create('p','The tooltips show level 67, which is also the base drop level. Equip level is not independently confirmed.'));
  for(const [title,lines,key] of [['Built-in modifier',p.implicits,'silksImplicits'],['Other modifiers',p.explicit,'silksModifiers']]){
   const list=create('ul');list.dataset[key]='';for(const line of lines)list.append(create('li',line));section.append(create('h5',title),list);
  }
  const refs=create('p');
  for(const [label,href] of [['1.0.0c item data ↗',p.sources[0]],['Second named tooltip ↗',p.sources[1]]]){
   const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';
   if(refs.childNodes.length)refs.append(' · ');refs.append(link);
  }
  section.append(refs);
  return section;
 }
 function namedUpgradeOutputFacts(g,o){
 const b=o?.output_base,c=o?.craft;
 const allowed={
  Bow:['Bow'],Crossbow:['Crossbow'],Sword:['One Hand Sword','Two Hand Sword'],
  Mace:['One Hand Mace','Two Hand Mace'],Dagger:['Dagger'],Spear:['Spear'],
  Quarterstaff:['Warstaff'],Talisman:['Talisman'],Wand:['Wand'],Focus:['Focus'],
  Shield:['CrestShield','TowerShield','Targe','Buckler']
 };
 const result={weapon:[],implicit:[],grants:[]};
 if(!b||!c||!Object.hasOwn(allowed,g?.category)||!allowed[g.category].includes(b.item_class_name)||
    c.unique_item_id!==g.unique_id||c.variant!==g.variant||c.new_base_id!==b.id||
    c.plain_base_id!==o?.input_base?.id||o.outcome_id!==b.internal_id?.split('/').at(-1))return result;
 const native=(Array.isArray(o.native)?o.native:[]).filter(n=>n?.base_item_id===b.id);
 const ints=(...values)=>values.every(Number.isInteger);
 if(native.length===1){
  const n=native[0];
  if(ints(n.damage_min,n.damage_max,n.speed,n.crit_chance)&&
     n.damage_min>=0&&n.damage_max>=n.damage_min&&n.speed>=100&&n.speed<=10000&&
     n.crit_chance>=0&&n.crit_chance<=10000){
   // Raw integer damage range is the weapon's total base damage, before
   // modifiers. Hidden element shares below are composition, not added damage.
   result.weapon.push('Base weapon damage: '+n.damage_min+'–'+n.damage_max,
    'Base attacks per second: '+String(Math.round(100000/n.speed)/100),
    'Base critical hit chance: '+String(n.crit_chance/100)+'%');
   if(b.item_class_name==='Crossbow'&&Number.isInteger(n.reload_time)&&n.reload_time>0)
    result.weapon.push('Base reload time: '+String(n.reload_time/1000)+' s');
  }
 }
 const rows=(Array.isArray(o.implicit)?o.implicit:[]).filter(i=>i?.item_base_id===b.id&&
  Number.isInteger(i.ordinal)&&Number.isInteger(i.mod_id)&&typeof i.stat_text==='string');
 const shares=new Map();
 let badShare=false;
 for(const i of rows){
  const raw=i.stat_text.trim();
  if(!raw)continue; // Blank base-implicit rows are not missing text to invent.
  const hidden=/^\+(\d+) to Weapon Implicit Hidden\s+Base Damage Is (Cold|Fire|Lightning|Chaos)$/.exec(raw);
  if(hidden){
   const value=Number(hidden[1]),element=hidden[2];
   if(!Number.isInteger(value)||value<1||value>100||shares.has(element))badShare=true;
   else shares.set(element,value);
   continue;
  }
  // Do not expose internal-only stats or unparsed glossary keys.
  if(/\bhidden\b/i.test(raw))continue;
  const text=raw==='Fangs of Agnar inflicts [Bleeding]\n[Cold|Cold Damage] also [Contributes] to [Bleeding] [BuffMagnitude|Magnitude]'&&
    g.unique_id===463&&b.id===3571?'Fangs of Agnar inflicts Bleeding. Cold Damage also contributes to Bleeding Magnitude.':raw;
  const plain=text.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key)
    .replace(/\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g,'$1–$2').replace(/\s+/g,' ').trim();
  if(plain&&!/[\[\]|]/.test(plain)&&!result.implicit.includes(plain))result.implicit.push(plain);
 }
 if(!badShare&&[...shares.values()].reduce((sum,n)=>sum+n,0)<=100)
  for(const [element,share] of shares)
   result.implicit.push(share===100?'All of this weapon’s base damage is '+element+'.':
    share+'% of this weapon’s base damage is '+element+'.');
 // These are exact base-inherent identities, not named-modifier skill grants.
 // Never turn raw granted_skill_level or no_reservation into a usable rank/cost.
 const grantKeys=new Map([
  ['4045:420:Raise Shield:null','Raise Shield'],
  ['4868:1010:Parry:null','Parry'],
  ['4869:1011:Parry:while dual wielding Swords','Parry while dual wielding swords'],
  ['4441:563:Spear Throw:null','Spear Throw']
 ]);
 for(const i of Array.isArray(o.inherent)?o.inherent:[]){
  if(i?.item_base_id!==b.id)continue;
  const text=grantKeys.get(i.granted_skill_base_id+':'+i.gem_id+':'+i.granted_skill_name+':'+String(i.grant_condition));
  if(text&&!result.grants.includes(text))result.grants.push(text);
 }
 return result;
}
// Block is a native output-base value, not the named item's final chance to block.
function namedUpgradeBaseBlock(g,o){
 const b=o?.output_base,c=o?.craft,w=o?.base_block;
 if(!b||!c||!w||g?.category!=='Shield'||g.variant!=='runemastered'||
    !['CrestShield','TowerShield','Targe','Buckler'].includes(b.item_class_name)||
    c.unique_item_id!==g.unique_id||c.variant!==g.variant||c.new_base_id!==b.id||
    c.plain_base_id!==o?.input_base?.id||o.outcome_id!==b.internal_id?.split('/').at(-1)||
    w.unique_id!==g.unique_id||w.craft_id!==c.id||w.input_base_id!==c.plain_base_id||
    w.output_base_id!==b.id||w.outcome_id!==o.outcome_id||w.base_class!==b.item_class_name||
    w.source?.url!==g.source?.url||w.source?.version!=='1.0.1'||g.source?.version!=='1.0.1'||
    !/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(w.source.url)||
    !/^[0-9a-f]{64}$/.test(w.source.sha256)||!Number.isInteger(w.base_block)||w.base_block<0||w.base_block>100)return null;
 return w.base_block;
}
// Only exact output-bound rows or separately versioned bundle-listed output text.
function listedNamedUpgradeModifiers(g,o){
 const b=o?.output_base,c=o?.craft;
 if(!b||!c||!['Body Armour','Helmet','Gloves','Boots','Amulet','Belt'].includes(g?.category)||
    c.unique_item_id!==g.unique_id||c.new_base_id!==b.id||c.plain_base_id!==o.input_base?.id||
    c.variant!==g.variant||o.outcome_id!==b.internal_id?.split('/').at(-1))return [];
 const rows=Array.isArray(o.implicit)?o.implicit.filter(x=>x?.item_base_id===b.id&&typeof x.stat_text==='string').map(x=>x.stat_text):
   o.implicit===null&&Array.isArray(o.bundle_output_implicits)?o.bundle_output_implicits:[];
 const parsed=[];
 for(const raw of rows){
  if(typeof raw!=='string'||/\bhidden\b/i.test(raw))continue;
  const line=raw.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key).replace(/\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g,'$1–$2').replace(/\s+/g,' ').trim();
  if(line&&!/[\[\]|]/.test(line)&&!parsed.includes(line))parsed.push(line);
 }
 return parsed;
}

 // Standard-item visual references only. Nothing here is an upgraded-item icon.
 const standardUpgradeArtPins=Object.freeze({"unique:aegis-aurora:runemastered":{"parent":"unique:aegis-aurora:regular","name":"Aegis Aurora","slot":"Shield","variant":"runemastered","parent_sha":"e29e80d2f5c238731cc89ff8a041019ed3a41bd12dcdb92760c6da079c115a51","upgrade_sha":"6a27568f2c83bd8b0a99447cf3e208eeb1296f611cbc2c01eb2e4b1be8a42a3b","unique_id":501,"source":"https://poe2db.tw/us/Aegis_Aurora","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/AegisAurora.webp","width":212,"height":316,"outcomes":["FourShieldStrInt11VerisiumUnique1"]},"unique:ancestral-commander:runeforged":{"parent":"unique:ancestral-commander:regular","name":"Ancestral Commander","slot":"Crossbow","variant":"runeforged","parent_sha":"3fdcad5478cd1b6ab81d422e7a23f0b1037f70374cfb60d0007c0fb50e5587b8","upgrade_sha":"92b5e9d695dafe832a2d3befa085f6eb8f20c725edd1c69fe501112f3874b357","unique_id":476,"source":"https://poe2db.tw/us/Ancestral_Arbalest","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/IronCommander.webp","width":212,"height":420,"outcomes":["FourCrossbowVerisium10"]},"unique:blue-tongue:runeforged":{"parent":"unique:blue-tongue:regular","name":"Blue Tongue","slot":"One Hand Sword","variant":"runeforged","parent_sha":"a10a3439a8cb619eb4d996a1a066596a9e1719d8a8bfb574288addd81a2c8976","upgrade_sha":"b7aa7a6637ca1f1faefe87e59b2e55428ad26dc2f0a91eac0503417ed9753a62","unique_id":465,"source":"https://poe2db.tw/us/Bluetongue","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Bluetongue.webp","width":212,"height":316,"outcomes":["FourOneHandSwordVerisium1b"]},"unique:daresso-s-defiance:runemastered":{"parent":"unique:daresso-s-defiance:regular","name":"Daresso's Defiance","slot":"Body armour","variant":"runemastered","parent_sha":"e1895cded40197b9386772af9383d588aff44755ac110429336b79b17f1d21ba","upgrade_sha":"2fdb16fd784e6eceaaa62013f3079209ce065d2cefdc11e404e879081feb15e7","unique_id":477,"source":"https://poe2db.tw/us/Daressos_Defiance","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/DaressosDefiance.webp","width":212,"height":316,"outcomes":["FourBodyStrDex10VerisiumUnique1"]},"unique:doryani-s-prototype:runemastered":{"parent":"unique:doryani-s-prototype:regular","name":"Doryani's Prototype","slot":"Body armour","variant":"runemastered","parent_sha":"663b460d76ca3bda4bd72723e1bcf5850dec5cc9b3a39caceae4d0629f3f6330","upgrade_sha":"130166a83ce4ea7fc938855dc3a339982104a9d8d360e8521e39ac6c7becedca","unique_id":31,"source":"https://poe2db.tw/us/Doryanis_Prototype","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/DoryanisPrototype.webp","width":212,"height":316,"outcomes":["FourBodyStrDex6VerisiumUnique1"]},"unique:dreamer-s-benediction:runemastered":{"parent":"unique:dreamer-s-benediction:regular","name":"Dreamer's Benediction","slot":"Gloves","variant":"runemastered","parent_sha":"5ed16421d9e99e0e2540dcf71b7225b63367629cc13cbfaddf83a256e9f9d0dd","upgrade_sha":"a71fdd5f8ea1ff6d8d318af02b5286a54ce0da17675d6dae2d70189b721cd23e","unique_id":507,"source":"https://poe2db.tw/us/Dreamers_Benediction","version":"1.0.1","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/HandOfTheLords.webp","width":212,"height":212,"outcomes":["FourGlovesDexInt3VerisiumUnique2"]},"unique:duskblight:runemastered":{"parent":"unique:duskblight:regular","name":"Duskblight","slot":"Boots","variant":"runemastered","parent_sha":"166d8520da10f5b4551d9a7b8f9e542d80a4bb9378a6c69fc5de93e540b8fa2b","upgrade_sha":"78d7bdc33e385aed838597e26ff3ab4502205898eb6060b320942432ecdf25c7","unique_id":486,"source":"https://poe2db.tw/us/Duskblight","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Duskblight.webp","width":212,"height":212,"outcomes":["FourBootsStrDex6VerisiumUnique1"]},"unique:edge-of-confluence:runeforged":{"parent":"unique:edge-of-confluence:regular","name":"Edge of Confluence","slot":"Two Hand Sword","variant":"runeforged","parent_sha":"45c446e416c52224abfacae82a8b6156fb495908de0e0a94b747489dcc28a5c4","upgrade_sha":"c58ec571c402670d43a6b1730fc6014f025969fdbcda0e406306fd1a68d7a84c","unique_id":502,"source":"https://poe2db.tw/us/Edge_of_Confluence","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/EdgeOfConfluence.webp","width":212,"height":420,"outcomes":["FourTwoHandSwordVerisium6b"]},"unique:edyrn-s-tusks:runemastered":{"parent":"unique:edyrn-s-tusks:regular","name":"Edyrn's Tusks","slot":"Body armour","variant":"runemastered","parent_sha":"35956a01abdf68244204719fb17397b940e6cb209124237b144cafc87a3aa9b8","upgrade_sha":"813eb1b0e963e930daf156354544174362e2ea2eb99f03c8083d40a9acfbf45e","unique_id":2,"source":"https://poe2db.tw/us/Edyrns_Tusks","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/EdyrnsTusks.webp","width":212,"height":316,"outcomes":["FourBodyStr3VerisiumUnique1"]},"unique:gatecrasher:runeforged":{"parent":"unique:gatecrasher:regular","name":"Gatecrasher","slot":"Crossbow","variant":"runeforged","parent_sha":"60c180923d08ad580fd93b2f97f29ff8affd0a7d34a2056868e3125303bc9ef1","upgrade_sha":"082b2ed10b3accac94de9fb3fd98efa9eba5778b4570426b5cdb23e9ba9d1414","unique_id":504,"source":"https://poe2db.tw/us/Gatecrasher","version":"1.0.1","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/ImpactCrossbow.webp","width":212,"height":420,"outcomes":["FourCrossbowVerisium3"]},"unique:greentusk:runeforged":{"parent":"unique:greentusk:regular","name":"Greentusk","slot":"One Hand Sword","variant":"runeforged","parent_sha":"a02e1576e28e8448c9bf93bc0b20b25fafd1cd6e08d4ac7a189f9fa1f53ebf64","upgrade_sha":"22848a80c5fe225ebc94a4e8d1ac5d51099c8d668a3c6790e59af6615a4a0e10","unique_id":466,"source":"https://poe2db.tw/us/Greentusk","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Greentusk.webp","width":212,"height":316,"outcomes":["FourOneHandSwordVerisium3"]},"unique:hrimnor-s-hymn:runeforged":{"parent":"unique:hrimnor-s-hymn:regular","name":"Hrimnor's Hymn","slot":"Two Hand Mace","variant":"runeforged","parent_sha":"b485c14b06df6e93348bbaf5b49e5accde12ce7d6f7cd2872f851697bd3985ce","upgrade_sha":"9643de5df66e236cd0358046cb98b75f68990686d6c5965604fc0c262c26bfc2","unique_id":197,"source":"https://poe2db.tw/us/Hrimnors_Hymn","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/HrimnorsHymn.webp","width":212,"height":420,"outcomes":["FourTwoHandMaceVerisium2a"]},"unique:hrimnor-s-hymn:runemastered":{"parent":"unique:hrimnor-s-hymn:regular","name":"Hrimnor's Hymn","slot":"Two Hand Mace","variant":"runemastered","parent_sha":"b485c14b06df6e93348bbaf5b49e5accde12ce7d6f7cd2872f851697bd3985ce","upgrade_sha":"b9a46b9d67488f275e4f2423471b5163b44a32d39cfe139261406dd3a79358b4","unique_id":197,"source":"https://poe2db.tw/us/Hrimnors_Hymn","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/HrimnorsHymn.webp","width":212,"height":420,"outcomes":["FourTwoHandMaceVerisium2b"]},"unique:quatl-s-molt:runemastered":{"parent":"unique:quatl-s-molt:regular","name":"Quatl's Molt","slot":"Body armour","variant":"runemastered","parent_sha":"b3d0e7b78d4fa9658a6d47c41df5b130d2db8dc0dcc4af4e115e40b303d68e09","upgrade_sha":"b7d6d03760c1c3c113e38442eeadaa75a8b46d53ab67d5ec50202bfba90158ef","unique_id":16,"source":"https://poe2db.tw/us/Quatls_Molt","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/QuatlsMolt.webp","width":212,"height":316,"outcomes":["FourBodyDex8VerisiumUnique1"]},"unique:redbeak:runeforged":{"parent":"unique:redbeak:regular","name":"Redbeak","slot":"One Hand Sword","variant":"runeforged","parent_sha":"ceabd2ecdca2c06478ea8f1a52aae2161b35665e1c694b94434d2cb3713634e6","upgrade_sha":"66f3fe15e942964c628af02818204e481cd0ec583c76d1b4436bc3a565acbdd4","unique_id":464,"source":"https://poe2db.tw/us/Redbeak","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Redbeak.webp","width":212,"height":316,"outcomes":["FourOneHandSwordVerisium1a"]},"unique:rise-of-the-phoenix:runemastered":{"parent":"unique:rise-of-the-phoenix:regular","name":"Rise of the Phoenix","slot":"Shield","variant":"runemastered","parent_sha":"78eb2a3025af2cded259d072b41c86ba3fe3379d0dca0fde215f7011735ce077","upgrade_sha":"b31814c50200b9a44da5746d2592c56f453247e1b77fcf78e11da634262de643","unique_id":132,"source":"https://poe2db.tw/us/Rise_of_the_Phoenix","version":"1.0.1","image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/RisenPhoenix.webp","width":212,"height":316,"outcomes":["FourShieldStrInt6VerisiumUnique1"]},"unique:seske-s-spoon:runeforged":{"parent":"unique:seske-s-spoon:regular","name":"Seske's Spoon","slot":"Dagger","variant":"runeforged","parent_sha":"d585ce05513ed40020ce5d3864392494e3e086f296fb501f28a4ae0ffc692034","upgrade_sha":"3212cb1d0f1bb3e01d42db3feedb0a4b9be994a81571ad8b6530616055e252d4","unique_id":513,"source":"https://poe2db.tw/us/Seskes_Spoon","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/Headscrambler.webp","width":108,"height":316,"outcomes":["FourDaggerVerisium2"]},"unique:seven-league-step:runemastered":{"parent":"unique:seven-league-step:regular","name":"Seven-League Step","slot":"Boots","variant":"runemastered","parent_sha":"b3dbc2032a4c78e0d87e533379f01a857c31ed4fcad1a5a75757f1a7838574b7","upgrade_sha":"dd7e440b5d9af445d4d977c53f66fe2d407a8d509712c5dcd99a979cdab192ac","unique_id":479,"source":"https://poe2db.tw/us/Seven-League_Step","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/SevenLeagueStep.webp","width":212,"height":212,"outcomes":["FourBootsDexUnique1VerisiumUnique1"]},"unique:shiversting:runeforged":{"parent":"unique:shiversting:regular","name":"Shiversting","slot":"Two Hand Sword","variant":"runeforged","parent_sha":"26d38a618f36949e5f11d5d0c65a1bc157d91a706d31ebd788006de940130926","upgrade_sha":"bffcd829d3cd1b8076f4b999874714f30100ff07605b0f1ea6b038e613bd4fc6","unique_id":516,"source":"https://poe2db.tw/us/Shiversting","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/Shiversting.webp","width":212,"height":420,"outcomes":["FourTwoHandSwordVerisium2"]},"unique:snakebite:runemastered":{"parent":"unique:snakebite:regular","name":"Snakebite","slot":"Gloves","variant":"runemastered","parent_sha":"23f79d0bfdad574194ea8143c07864dd97fece52310ccf6492cc1555a9d30982","upgrade_sha":"59fda2e7579b43b712b762c76462527b981d941a25a57b59105196674fd5d583","unique_id":83,"source":"https://poe2db.tw/us/Snakebite","version":"1.0.1","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Snakebite.webp","width":212,"height":212,"outcomes":["FourGlovesDex5VerisiumUnique1"]},"unique:sorrowshroud:runemastered":{"parent":"unique:sorrowshroud:regular","name":"Sorrowshroud","slot":"Body armour","variant":"runemastered","parent_sha":"8716358a6bfe8d66f04cfe144e39d04c123d094e0545b6fb8f72590d8547d191","upgrade_sha":"b79c3874ab07c4e5d0d544b0d838405cee4fd417cd3d0cc79fc27ead8186c881","unique_id":495,"source":"https://poe2db.tw/us/Sorrowshroud","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Sorrowshroud.webp","width":212,"height":316,"outcomes":["FourBodyDexInt8VerisiumUnique1"]},"unique:stalwart-ode:runemastered":{"parent":"unique:stalwart-ode:regular","name":"Stalwart Ode","slot":"Buckler","variant":"runemastered","parent_sha":"83180d0d795ae519b20f1372d37421aa8cff07746b233933702cde038598bf17","upgrade_sha":"70b6b6a00f1626e7a23223cdefd1c6ef49ca352f6737bd063610429c1d4662a2","unique_id":480,"source":"https://poe2db.tw/us/Stalwart_Ode","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Mageguard.webp","width":212,"height":212,"outcomes":["FourShieldDex9VerisiumUnique1"]},"unique:the-celestial-brace:runemastered":{"parent":"unique:the-celestial-brace:regular","name":"The Celestial Brace","slot":"Gloves","variant":"runemastered","parent_sha":"16a67fa399290e3d9643f52d0741a4afd5c03fbad9e7db89df09d8db9e074fef","upgrade_sha":"28b4c5a773579122c1209d921470810785761ace8d067cb008dd4b3fdb12c80c","unique_id":499,"source":"https://poe2db.tw/us/The_Celestial_Brace","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/TheCelestialBrace.webp","width":212,"height":212,"outcomes":["FourGlovesStr8VerisiumUnique1"]},"unique:the-hallowed-monarch:runemastered":{"parent":"unique:the-hallowed-monarch:regular","name":"The Hallowed Monarch","slot":"Helmet","variant":"runemastered","parent_sha":"d4446e5a006c1a13d95242c71096cad3fa8ade218e1182a75a4c2004c7b30912","upgrade_sha":"bd9043187989c3d655190dcd74330be6daf449ca3148b5dffef39f8d39380d4f","unique_id":510,"source":"https://poe2db.tw/us/The_Hallowed_Monarch","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheHallowedMonarch.webp","width":212,"height":212,"outcomes":["FourHelmetStrInt7VerisiumUnique1"]},"unique:the-honoured-dead:runemastered":{"parent":"unique:the-honoured-dead:regular","name":"The Honoured Dead","slot":"Helmet","variant":"runemastered","parent_sha":"ab0565afed4e2a836b3104a3d2b28c07adec6ef1ff89c4d5d9eb0dcf3837e093","upgrade_sha":"a2cd11f700124ae97048beaccf954cf5d706512fa80427256595259c04ff412f","unique_id":478,"source":"https://poe2db.tw/us/The_Honoured_Dead","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/DevotionHelm.webp","width":212,"height":212,"outcomes":["FourHelmetStrDex6VerisiumUnique1"]},"unique:the-splinter-of-lorrata:runeforged":{"parent":"unique:the-splinter-of-lorrata:regular","name":"The Splinter of Lorrata","slot":"Spear","variant":"runeforged","parent_sha":"68c30235e461d910cdd4cfa300b25eba874517df8a56a31d83c4dae1033a393a","upgrade_sha":"ffa963c29b1b264b3daa8fdfd33e89ced36af171a48e8b01870453ecc065f799","unique_id":336,"source":"https://poe2db.tw/us/Splinter_of_Lorrata","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/SplinterOfLorrata.webp","width":108,"height":420,"outcomes":["FourSpearVerisium1"]},"unique:torchoak-step:runemastered":{"parent":"unique:torchoak-step:regular","name":"Torchoak Step","slot":"Boots","variant":"runemastered","parent_sha":"30ff325d7c8c27c2ad82538e4c29d87760846bdc1a203bf4084877e7bfec4d0d","upgrade_sha":"ed9212e53edddf01606f0e6ecf4abd23bb9157b0b1441ea737e8d7023d310664","unique_id":515,"source":"https://poe2db.tw/us/Torchoak_Step","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/TorchoakStep.webp","width":212,"height":212,"outcomes":["FourBootsStr6VerisiumUnique1"]},"unique:viper-s-pledge:runeforged":{"parent":"unique:viper-s-pledge:regular","name":"Viper's Pledge","slot":"Dagger","variant":"runeforged","parent_sha":"6d565806b54a24721caf5131ff84738761829a1e48887fb66a1c4fdf91cf2621","upgrade_sha":"3b1bcc911038986f3bba91bb05058731a6cf358c4b6e57c8e612361faa69d063","unique_id":472,"source":"https://poe2db.tw/us/Vipers_Pledge","version":"1.0.1","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/TheRiver.webp","width":108,"height":316,"outcomes":["FourDaggerVerisium8"]},"unique:winter-s-bite:runeforged":{"parent":"unique:winter-s-bite:regular","name":"Winter's Bite","slot":"Dagger","variant":"runeforged","parent_sha":"ac803a0d63597d0a3c9d8f0eea2f6aa3a3d469f870338d2da7f22810ea67fd4e","upgrade_sha":"17e810f6525185c826cfda252034fc9945428b67c87178c8d1493c27fd82e1a9","unique_id":471,"source":"https://poe2db.tw/us/Winters_Bite","version":"1.0.0","image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/Nevermelt.webp","width":108,"height":316,"outcomes":["FourDaggerVerisium1"]}});
 const currentStandardUpgradeArtParents=Object.freeze({"unique:ab-aeterno:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/AbAeterno.webp","ledger_entry":null,"mode":"historic_standalone","name":"Ab Aeterno","parent_sha":"2ee24e28dce1f613677cfabb8b580624eb26ccade4dc54aa71b5d294eec6c08a","slot":"Boots","source":"https://poe2db.tw/us/Ab_Aeterno","unique_id":228,"vaal_source":"https://vaal.tools/uniques/ab_aeterno/","version":"1.0.1","width":212},"unique:alkem-eira:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/AlkemEira.webp","ledger_entry":null,"mode":"historic_standalone","name":"Alkem Eira","parent_sha":"378c41c65d2f4f54cebf47d5962716931daa742b4261bc52e3dec05edcf05350","slot":"Shield","source":"https://poe2db.tw/us/Alkem_Eira","unique_id":128,"vaal_source":"https://vaal.tools/uniques/alkem_eira/","version":"1.0.1","width":212},"unique:amor-mandragora:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/Uniques/AmorMandragora.webp","ledger_entry":null,"mode":"historic_standalone","name":"Amor Mandragora","parent_sha":"b82a5075dc884c86ef53165a60a2381680ec991c2ce52a362fd5e1202fd5d6c5","slot":"Talisman","source":"https://poe2db.tw/us/Amor_Mandragora","unique_id":394,"vaal_source":"https://vaal.tools/uniques/amor_mandragora/","version":"1.0.1","width":212},"unique:apep-s-supremacy:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/ApepsSupremacy.webp","ledger_entry":null,"mode":"historic_standalone","name":"Apep's Supremacy","parent_sha":"6edb7454037c2ba31d64495fa70a900c40a73ee98b6a60897ca3a4e86e20c107","slot":"Focus","source":"https://poe2db.tw/us/Apeps_Supremacy","unique_id":313,"vaal_source":"https://vaal.tools/uniques/apep_s_supremacy/","version":"1.0.1","width":212},"unique:apron-of-emiran:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/ApronOfEmiran.webp","ledger_entry":null,"mode":"historic_standalone","name":"Apron of Emiran","parent_sha":"48ea11ea31a6258ce7a80b873126c8823e2b425f8c663da530bdc29eb0873722","slot":"Body armour","source":"https://poe2db.tw/us/Apron_of_Emiran","unique_id":37,"vaal_source":"https://vaal.tools/uniques/apron_of_emiran/","version":"1.0.1","width":212},"unique:arvil-s-wheel:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/ArvilsWheel.webp","ledger_entry":null,"mode":"historic_standalone","name":"Arvil's Wheel","parent_sha":"d83e5a58f8797775897f9ce420167c202c34beafc0b7b2a9bec4da1b0ab519c4","slot":"Shield","source":"https://poe2db.tw/us/Arvils_Wheel","unique_id":125,"vaal_source":"https://vaal.tools/uniques/arvil_s_wheel/","version":"1.0.1","width":212},"unique:ashrend:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Ashrend.webp","ledger_entry":"p100-uni-3-ashrend","mode":"approved_ledger_standalone","name":"Ashrend","parent_sha":"177d66aecde83cf8728e5cedbd3064caa18b323edf4bb3e64513fe997b177438","slot":"Body armour","source":"https://poe2db.tw/us/Ashrend","unique_id":12,"vaal_source":"https://vaal.tools/uniques/ashrend/","version":"1.0.1","width":212},"unique:atsak-s-sight:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/BalefulTemperance.webp","ledger_entry":null,"mode":"historic_standalone","name":"Atsak's Sight","parent_sha":"8b04726fcdb13cdc7f71b5ee18e3b3cdf0429cd7b17dddeac7c49df74f1b0e7b","slot":"Helmet","source":"https://poe2db.tw/us/Atsaks_Sight","unique_id":74,"vaal_source":"https://vaal.tools/uniques/atsak_s_sight/","version":"1.0.1","width":212},"unique:atziri-s-acuity:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/AtzirisAcuity.webp","ledger_entry":null,"mode":"historic_standalone","name":"Atziri's Acuity","parent_sha":"f5ac02cab75f704e457435c850b10a6269b1306b14cf7f9e312158811d6f7a6c","slot":"Gloves","source":"https://poe2db.tw/us/Atziris_Acuity","unique_id":79,"vaal_source":"https://vaal.tools/uniques/atziri_s_acuity/","version":"1.0.1","width":212},"unique:atziri-s-disdain:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/AtzirisDisdain.webp","ledger_entry":null,"mode":"historic_standalone","name":"Atziri's Disdain","parent_sha":"be0a539aea7b4ed8f0da8321d7682827ce9c6bb9e014bbcb84d704d3210e96e7","slot":"Helmet","source":"https://poe2db.tw/us/Atziris_Disdain","unique_id":60,"vaal_source":"https://vaal.tools/uniques/atziri_s_disdain/","version":"1.0.1","width":212},"unique:atziri-s-splendour:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/AtzirisSplendour.webp","ledger_entry":null,"mode":"historic_standalone","name":"Atziri's Splendour","parent_sha":"ac5215973431f2920622ef86e496d5f4c1ed52b3ab26baffaf2a6c5c628c6494","slot":"Body armour","source":"https://poe2db.tw/us/Atziris_Splendour","unique_id":396,"vaal_source":"https://vaal.tools/uniques/atziri_s_splendour/","version":"1.0.1","width":212},"unique:atziri-s-step:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/AtzirisStep.webp","ledger_entry":null,"mode":"historic_standalone","name":"Atziri's Step","parent_sha":"e293104550c231a373d443782053c80eed54ff2709ce5bb5b9043a44468c7f7b","slot":"Boots","source":"https://poe2db.tw/us/Atziris_Step","unique_id":397,"vaal_source":"https://vaal.tools/uniques/atziri_s_step/","version":"1.0.1","width":212},"unique:aurseize:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Aurseize.webp","ledger_entry":null,"mode":"historic_standalone","name":"Aurseize","parent_sha":"3b9fce5f0a86d981b0b4cd2e70cced9f3e8ca8c2e52b6eb492bfc6a587d9ebb7","slot":"Gloves","source":"https://poe2db.tw/us/Aurseize","unique_id":91,"vaal_source":"https://vaal.tools/uniques/aurseize/","version":"1.0.1","width":212},"unique:belly-of-the-beast:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/BellyOfTheBeast.webp","ledger_entry":null,"mode":"historic_standalone","name":"Belly of the Beast","parent_sha":"47a9c5255f18f43f6791fcefa94ee7c0d73782f587c4d7ebd1490b36e0b53d4b","slot":"Body armour","source":"https://poe2db.tw/us/Belly_of_the_Beast","unique_id":30,"vaal_source":"https://vaal.tools/uniques/belly_of_the_beast/","version":"1.0.1","width":212},"unique:birth-of-fury:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/BirthOfFury.webp","ledger_entry":"p100-uni-3-birth-of-fury","mode":"approved_ledger_standalone","name":"Birth of Fury","parent_sha":"05f2f9b7bf2ad73badd6ffbb672392245667ba385dc15c9a29ac8f34d4fb0b3b","slot":"Boots","source":"https://poe2db.tw/us/Birth_of_Fury","unique_id":103,"vaal_source":"https://vaal.tools/uniques/birth_of_fury/","version":"1.0.1","width":212},"unique:bitterbloom:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/DarkwoodPerianth.webp","ledger_entry":null,"mode":"historic_standalone","name":"Bitterbloom","parent_sha":"2611fe03a43957c07a175edf961b9463ae8e28a20bb2b76881fcbf1f7d1572c4","slot":"Body armour","source":"https://poe2db.tw/us/Bitterbloom","unique_id":19,"vaal_source":"https://vaal.tools/uniques/bitterbloom/","version":"1.0.1","width":212},"unique:black-sun-crest:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/BlackSunCrest.webp","ledger_entry":null,"mode":"historic_standalone","name":"Black Sun Crest","parent_sha":"0235c2bf31ee795e7d1bc6c282bfd8ee8604f38cd0e1803071ad3e643057c854","slot":"Helmet","source":"https://poe2db.tw/us/Black_Sun_Crest","unique_id":45,"vaal_source":"https://vaal.tools/uniques/black_sun_crest/","version":"1.0.1","width":212},"unique:blackbraid:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Blackbraid.webp","ledger_entry":null,"mode":"historic_standalone","name":"Blackbraid","parent_sha":"bc4d8816a1e49656dd8e26fa0d51eb47e081c50e2c399b4427c26fcc845d1719","slot":"Body armour","source":"https://poe2db.tw/us/Blackbraid","unique_id":1,"vaal_source":"https://vaal.tools/uniques/blackbraid/","version":"1.0.1","width":212},"unique:blood-price:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/BloodPrice.webp","ledger_entry":null,"mode":"historic_standalone","name":"Blood Price","parent_sha":"6fdc0640941995120e3dafcda659e21cf15db8cd5eac96b8655ca4eb17cfc320","slot":"Helmet","source":"https://poe2db.tw/us/Blood_Price","unique_id":300,"vaal_source":"https://vaal.tools/uniques/blood_price/","version":"1.0.1","width":212},"unique:bloodbarrier:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/BloodBarrier.webp","ledger_entry":"p100-uni-3-bloodbarrier","mode":"approved_ledger_standalone","name":"Bloodbarrier","parent_sha":"8007f5baaa7b68fc955082b34e32d63ebbc37f3bbbb1e26a9e5cc03383d3297a","slot":"Buckler","source":"https://poe2db.tw/us/Bloodbarrier","unique_id":322,"vaal_source":"https://vaal.tools/uniques/bloodbarrier/","version":"1.0.1","width":212},"unique:bones-of-ullr:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/BonesOfUllr.webp","ledger_entry":null,"mode":"historic_standalone","name":"Bones of Ullr","parent_sha":"fdbf208e5917dcd0a5655bc0cab1bd7cb7c3bbd4401c85cbe18dd1a9e5a8da5c","slot":"Boots","source":"https://poe2db.tw/us/Bones_of_Ullr","unique_id":110,"vaal_source":"https://vaal.tools/uniques/bones_of_ullr/","version":"1.0.1","width":212},"unique:brain-rattler:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/Brainrattler.webp","ledger_entry":null,"mode":"historic_standalone","name":"Brain Rattler","parent_sha":"b8d9728a94308cd42d582d391f18589e735e74917e6489f08e5db1605c2a88d5","slot":"Mace","source":"https://poe2db.tw/us/Brain_Rattler","unique_id":199,"vaal_source":"https://vaal.tools/uniques/brain_rattler/","version":"1.0.1","width":212},"unique:bramblejack:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Bramblejack.webp","ledger_entry":null,"mode":"historic_standalone","name":"Bramblejack","parent_sha":"273714519e3f0cc08b49cc63186f0c44f597ef5e1f5212e5d14309a30e2e61c8","slot":"Body armour","source":"https://poe2db.tw/us/Bramblejack","unique_id":0,"vaal_source":"https://vaal.tools/uniques/bramblejack/","version":"1.0.1","width":212},"unique:briarpatch:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Briarpatch.webp","ledger_entry":null,"mode":"historic_standalone","name":"Briarpatch","parent_sha":"2aef853f7bdedf3d94b281a8ced0a650848201837511f032036fbc8f31b7ac85","slot":"Boots","source":"https://poe2db.tw/us/Briarpatch","unique_id":104,"vaal_source":"https://vaal.tools/uniques/briarpatch/","version":"1.0.1","width":212},"unique:briskwrap:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Briskwrap.webp","ledger_entry":null,"mode":"historic_standalone","name":"Briskwrap","parent_sha":"f0566bc8ac7cfc54f858e0cb3ffe3f3c0a860981b30c2219fc18d7e48593931d","slot":"Body armour","source":"https://poe2db.tw/us/Briskwrap","unique_id":13,"vaal_source":"https://vaal.tools/uniques/briskwrap/","version":"1.0.1","width":212},"unique:bristleboar:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Bristleboar.webp","ledger_entry":null,"mode":"historic_standalone","name":"Bristleboar","parent_sha":"db6b357ff9cede7e90dfd08e9cd98499c9cf671447ac60e1cdb2b4f74f12ba09","slot":"Body armour","source":"https://poe2db.tw/us/Bristleboar","unique_id":10,"vaal_source":"https://vaal.tools/uniques/bristleboar/","version":"1.0.1","width":212},"unique:bronzebeard:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Bronzebeard.webp","ledger_entry":null,"mode":"historic_standalone","name":"Bronzebeard","parent_sha":"7fe4712a98d2701005f60f2ccc813f0cdd6d0c783590a7cc4bdddcd321086175","slot":"Helmet","source":"https://poe2db.tw/us/Bronzebeard","unique_id":67,"vaal_source":"https://vaal.tools/uniques/bronzebeard/","version":"1.0.1","width":212},"unique:brutus-lead-sprinkler:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/BrutusLeadSprinkler.webp","ledger_entry":null,"mode":"historic_standalone","name":"Brutus' Lead Sprinkler","parent_sha":"d63d3b73a95055c5d311cfa8685e9735f65e9a1692c2996122037ed744439e16","slot":"Mace","source":"https://poe2db.tw/us/Brutus_Lead_Sprinkler","unique_id":431,"vaal_source":"https://vaal.tools/uniques/brutus_lead_sprinkler/","version":"1.0.1","width":212},"unique:brynhand-s-mark:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/BrynhandsMark.webp","ledger_entry":null,"mode":"historic_standalone","name":"Brynhand's Mark","parent_sha":"1ad9bf002ff6af285e41e268f3cade582ab7f59be269f1698f7b5843e88b4db5","slot":"Mace","source":"https://poe2db.tw/us/Brynhands_Mark","unique_id":191,"vaal_source":"https://vaal.tools/uniques/brynhand_s_mark/","version":"1.0.1","width":212},"unique:bushwhack:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Bushwack.webp","ledger_entry":null,"mode":"historic_standalone","name":"Bushwhack","parent_sha":"3a48b7c19a5289e023bcfaf1bc246a76e3c01c7088b12ffbb08ab268b0ae9685","slot":"Boots","source":"https://poe2db.tw/us/Bushwhack","unique_id":107,"vaal_source":"https://vaal.tools/uniques/bushwhack/","version":"1.0.1","width":212},"unique:calgyra-s-arc:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/CalgyrasArc.webp","ledger_entry":null,"mode":"historic_standalone","name":"Calgyra's Arc","parent_sha":"84f2650b531d93ef1b75d2319a8f6a563fe023c95afc2e9a4d744384262c3b60","slot":"Shield","source":"https://poe2db.tw/us/Calgyras_Arc","unique_id":324,"vaal_source":"https://vaal.tools/uniques/calgyra_s_arc/","version":"1.0.1","width":212},"unique:candlemaker:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Candlemaker.webp","ledger_entry":null,"mode":"historic_standalone","name":"Candlemaker","parent_sha":"d69aea7b324cd26abec395f54af0a060d10c8aebeddbe0c3414c9a7012bf0138","slot":"Gloves","source":"https://poe2db.tw/us/Candlemaker","unique_id":86,"vaal_source":"https://vaal.tools/uniques/candlemaker/","version":"1.0.1","width":212},"unique:carrion-call:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/CarrionCall.webp","ledger_entry":null,"mode":"historic_standalone","name":"Carrion Call","parent_sha":"16fc2e97be14515aa4a4f289dc4a50ec395956cf905c020414b8283965fb4c2f","slot":"Focus","source":"https://poe2db.tw/us/Carrion_Call","unique_id":135,"vaal_source":"https://vaal.tools/uniques/carrion_call/","version":"1.0.1","width":212},"unique:chainsting:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/Chainsting.webp","ledger_entry":null,"mode":"historic_standalone","name":"Chainsting","parent_sha":"47243dcb6b4da910a2c013cf97ce9335ff6824b359c7793005803c82331a7c47","slot":"Spear","source":"https://poe2db.tw/us/Chainsting","unique_id":338,"vaal_source":"https://vaal.tools/uniques/chainsting/","version":"1.0.1","width":108},"unique:chernobog-s-pillar:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/ChernobogsPillar.webp","ledger_entry":null,"mode":"historic_standalone","name":"Chernobog's Pillar","parent_sha":"02d2649b40d6692b511b9d95c1c57bbb6ed53e012396bca9131f5e973e885c7c","slot":"Shield","source":"https://poe2db.tw/us/Chernobogs_Pillar","unique_id":318,"vaal_source":"https://vaal.tools/uniques/chernobog_s_pillar/","version":"1.0.1","width":212},"unique:chober-chaber:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/ChoberChaber.webp","ledger_entry":null,"mode":"historic_standalone","name":"Chober Chaber","parent_sha":"f25b1b611ba2154e543fd360ae808d26fadcc43a11452765d992f908959b6f67","slot":"Mace","source":"https://poe2db.tw/us/Chober_Chaber","unique_id":200,"vaal_source":"https://vaal.tools/uniques/chober_chaber/","version":"1.0.1","width":212},"unique:cloak-of-defiance:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/CloakOfDefiance.webp","ledger_entry":null,"mode":"historic_standalone","name":"Cloak of Defiance","parent_sha":"1bce8822de13f4868ae227edd212dad9f080a42f94361201a805bf8cb3688014","slot":"Body armour","source":"https://poe2db.tw/us/Cloak_of_Defiance","unique_id":290,"vaal_source":"https://vaal.tools/uniques/cloak_of_defiance/","version":"1.0.1","width":212},"unique:cloak-of-flame:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/CloakOfFlame.webp","ledger_entry":null,"mode":"historic_standalone","name":"Cloak of Flame","parent_sha":"3194a5e3f355c9d07937a8e2c561f5e6908d43b3d9107a6cee68f1bc58e28ee5","slot":"Body armour","source":"https://poe2db.tw/us/Cloak_of_Flame","unique_id":22,"vaal_source":"https://vaal.tools/uniques/cloak_of_flame/","version":"1.0.1","width":212},"unique:coat-of-red:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/CoatOfRed.webp","ledger_entry":null,"mode":"historic_standalone","name":"Coat of Red","parent_sha":"efaaf14046d936c9c423be14a6f356e621240414ab2d50de7acfe3728e070f41","slot":"Body armour","source":"https://poe2db.tw/us/Coat_of_Red","unique_id":26,"vaal_source":"https://vaal.tools/uniques/coat_of_red/","version":"1.0.1","width":212},"unique:constricting-command:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/ConstrictingCommand.webp","ledger_entry":null,"mode":"historic_standalone","name":"Constricting Command","parent_sha":"21c54613c8a248836b4023e992b993f0cbf7676c4e70625129951e3bdd9900b0","slot":"Helmet","source":"https://poe2db.tw/us/Constricting_Command","unique_id":370,"vaal_source":"https://vaal.tools/uniques/constricting_command/","version":"1.0.1","width":212},"unique:cornathaum:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Cornathaum.webp","ledger_entry":null,"mode":"historic_standalone","name":"Cornathaum","parent_sha":"eab7d171b5799e2e9590fc57b026d155454e7d76afd513aa75ae8cb0cc1e8d6a","slot":"Helmet","source":"https://poe2db.tw/us/Cornathaum","unique_id":70,"vaal_source":"https://vaal.tools/uniques/cornathaum/","version":"1.0.1","width":212},"unique:corona-of-the-red-sun:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CoronaOfTheRedSun.webp","ledger_entry":null,"mode":"historic_standalone","name":"Corona of the Red Sun","parent_sha":"136c0fba8c66c9b17835e9667ffd7d05cced742770034e6f5acb25d6bf123573","slot":"Helmet","source":"https://poe2db.tw/us/Corona_of_the_Red_Sun","unique_id":48,"vaal_source":"https://vaal.tools/uniques/corona_of_the_red_sun/","version":"1.0.1","width":212},"unique:corpsewade:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Corpsewade.webp","ledger_entry":null,"mode":"historic_standalone","name":"Corpsewade","parent_sha":"db8196a033c867b345eb92af09915ad45b736bc42ada76b29619a256020d47bc","slot":"Boots","source":"https://poe2db.tw/us/Corpsewade","unique_id":100,"vaal_source":"https://vaal.tools/uniques/corpsewade/","version":"1.0.1","width":212},"unique:cospri-s-will:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/CosprisWill.webp","ledger_entry":null,"mode":"historic_standalone","name":"Cospri's Will","parent_sha":"d1302b5528a5d11504f07922d116f0fc80021b98f1b6866652dd919e1d3fd3d0","slot":"Body armour","source":"https://poe2db.tw/us/Cospris_Will","unique_id":377,"vaal_source":"https://vaal.tools/uniques/cospri_s_will/","version":"1.0.1","width":212},"unique:couture-of-crimson:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/CoutureOfCrimson.webp","ledger_entry":null,"mode":"historic_standalone","name":"Couture of Crimson","parent_sha":"108b3a04c84b9b2779c7682910ba92b605b34a4a436c701dd1731a2e56a6ff4b","slot":"Body armour","source":"https://poe2db.tw/us/Couture_of_Crimson","unique_id":36,"vaal_source":"https://vaal.tools/uniques/couture_of_crimson/","version":"1.0.1","width":212},"unique:crest-of-ardura:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/CrestOfArdura.webp","ledger_entry":null,"mode":"historic_standalone","name":"Crest of Ardura","parent_sha":"8b75d88fa88e76aa93dc5b79bf6f949c41329f0c7161e4f307d8f5702b7642f1","slot":"Shield","source":"https://poe2db.tw/us/Crest_of_Ardura","unique_id":131,"vaal_source":"https://vaal.tools/uniques/crest_of_ardura/","version":"1.0.1","width":212},"unique:crown-of-eyes:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CrownOfEyes.webp","ledger_entry":null,"mode":"historic_standalone","name":"Crown of Eyes","parent_sha":"4c9cb71bb500e8123b7b7b049b33af0ece5ba1c3313c10455e913ba5489cc47c","slot":"Helmet","source":"https://poe2db.tw/us/Crown_of_Eyes","unique_id":299,"vaal_source":"https://vaal.tools/uniques/crown_of_eyes/","version":"1.0.1","width":212},"unique:crown-of-the-pale-king:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CrownOfThePaleKing.webp","ledger_entry":null,"mode":"historic_standalone","name":"Crown of the Pale King","parent_sha":"280d7ff01320389c514b854089e42f72ca3f444928f705f785f706dcf9356b17","slot":"Helmet","source":"https://poe2db.tw/us/Crown_of_the_Pale_King","unique_id":68,"vaal_source":"https://vaal.tools/uniques/crown_of_the_pale_king/","version":"1.0.1","width":212},"unique:crown-of-the-victor:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CrownOfTheVictor.webp","ledger_entry":null,"mode":"historic_standalone","name":"Crown of the Victor","parent_sha":"d750b5f6a4236f7a20254d5980e65d07b8ebc4533d2b5d1583cf68cb345d0f90","slot":"Helmet","source":"https://poe2db.tw/us/Crown_of_the_Victor","unique_id":66,"vaal_source":"https://vaal.tools/uniques/crown_of_the_victor/","version":"1.0.1","width":212},"unique:crown-of-thorns:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CrownOfThorns.webp","ledger_entry":null,"mode":"historic_standalone","name":"Crown of Thorns","parent_sha":"d150bffb00a83aa1f42a79bddad9492faadde34ffe91532db1d70892569c493b","slot":"Helmet","source":"https://poe2db.tw/us/Crown_of_Thorns","unique_id":55,"vaal_source":"https://vaal.tools/uniques/crown_of_thorns/","version":"1.0.1","width":212},"unique:daevata-s-wind:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/DaevatasWind.webp","ledger_entry":null,"mode":"historic_standalone","name":"Daevata's Wind","parent_sha":"d0e96096bdc61dede714309dfd413b92bdd23f43368f01c797fbc494a598230c","slot":"Spear","source":"https://poe2db.tw/us/Daevatas_Wind","unique_id":340,"vaal_source":"https://vaal.tools/uniques/daevata_s_wind/","version":"1.0.1","width":108},"unique:darkray-vectors:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/DarkrayVectors.webp","ledger_entry":null,"mode":"historic_standalone","name":"Darkray Vectors","parent_sha":"b65556804c8360d936404e1d6c151e897e8f4d87d115826ba35fe20f9125462a","slot":"Boots","source":"https://poe2db.tw/us/Darkray_Vectors","unique_id":114,"vaal_source":"https://vaal.tools/uniques/darkray_vectors/","version":"1.0.1","width":212},"unique:death-s-harp:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/DeathsHarp.webp","ledger_entry":null,"mode":"historic_standalone","name":"Death's Harp","parent_sha":"97cc16c5cfc761e7b5666f937c1150c36d4ef14e2e213daaa16c58a3853108c4","slot":"Bow","source":"https://poe2db.tw/us/Deaths_Harp","unique_id":217,"vaal_source":"https://vaal.tools/uniques/death_s_harp/","version":"1.0.1","width":212},"unique:deathblow:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Deathblow.webp","ledger_entry":null,"mode":"historic_standalone","name":"Deathblow","parent_sha":"0c4347c3ae28a2b7cbe3ba1e35e2f430a8b4a8d2b4060d39eac1b7591e92f3d7","slot":"Gloves","source":"https://poe2db.tw/us/Deathblow","unique_id":92,"vaal_source":"https://vaal.tools/uniques/deathblow/","version":"1.0.1","width":212},"unique:deathrattle:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/DeathRattle.webp","ledger_entry":null,"mode":"historic_standalone","name":"Deathrattle","parent_sha":"e1aab19cd929405492080ce8fe575bf4e03af06c5e7f4ca1b1c983e0d0701644","slot":"Focus","source":"https://poe2db.tw/us/Deathrattle","unique_id":133,"vaal_source":"https://vaal.tools/uniques/deathrattle/","version":"1.0.1","width":212},"unique:decree-of-acuity:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/SightlessConviction.webp","ledger_entry":null,"mode":"historic_standalone","name":"Decree of Acuity","parent_sha":"08df1c0118b7dc403633e8803002e057a62c637efd13972aad079debcc7fe1d9","slot":"Helmet","source":"https://poe2db.tw/us/Decree_of_Acuity","unique_id":414,"vaal_source":"https://vaal.tools/uniques/decree_of_acuity/","version":"1.0.1","width":212},"unique:decree-of-flight:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/BoundlessAuthority.webp","ledger_entry":null,"mode":"historic_standalone","name":"Decree of Flight","parent_sha":"540370ccf8c50479c90163e8740ba691272478ed6a0476ea75f6069f1d837b26","slot":"Boots","source":"https://poe2db.tw/us/Decree_of_Flight","unique_id":418,"vaal_source":"https://vaal.tools/uniques/decree_of_flight/","version":"1.0.1","width":212},"unique:decree-of-loyalty:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/UnfalteringFaith.webp","ledger_entry":"p100-gear-unique-decree-of-loyalty","mode":"approved_ledger_standalone","name":"Decree of Loyalty","parent_sha":"fc9850b18fef5c78bcfaf86cb25fa74f51acd76e78f6c6c6fa9c937e0a27c5eb","slot":"Body armour","source":"https://poe2db.tw/us/Decree_of_Loyalty","unique_id":412,"vaal_source":"https://vaal.tools/uniques/decree_of_loyalty/","version":"1.0.1","width":212},"unique:deidbell:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Deidbell.webp","ledger_entry":null,"mode":"historic_standalone","name":"Deidbell","parent_sha":"77043244461e6c2b9f039e2318faa2db5a5052182ff3b0904eccf46169fc225d","slot":"Helmet","source":"https://poe2db.tw/us/Deidbell","unique_id":47,"vaal_source":"https://vaal.tools/uniques/deidbell/","version":"1.0.1","width":212},"unique:demon-stitcher:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/DemonStitcher.webp","ledger_entry":null,"mode":"historic_standalone","name":"Demon Stitcher","parent_sha":"4c21641a54bd6180c60dcaf88ded58c0b3fe891016a1a01e340b787ed9b213b3","slot":"Gloves","source":"https://poe2db.tw/us/Demon_Stitcher","unique_id":89,"vaal_source":"https://vaal.tools/uniques/demon_stitcher/","version":"1.0.1","width":212},"unique:dionadair:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Dionadair.webp","ledger_entry":null,"mode":"historic_standalone","name":"Dionadair","parent_sha":"2f5faef663fdc4f4d09d065712a21d68ac513fea81756934e2689d2f04a4e278","slot":"Shield","source":"https://poe2db.tw/us/Dionadair","unique_id":119,"vaal_source":"https://vaal.tools/uniques/dionadair/","version":"1.0.1","width":212},"unique:doedre-s-tenure:regular":{"height":94,"image":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvVW5pcXVlcy9FbnJhcHRIYW5kcyIsInciOjIsImgiOjIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/e11537f12a/EnraptHands.png","ledger_entry":"p100-gear-unique-doedre-s-tenure","mode":"approved_ggg_ledger_standalone","name":"Doedre's Tenure","parent_sha":"13aed52ed729febb7ca3bc05d3e998c29360e669e76e31e5b11672d6c5fff3ed","slot":"Gloves","source":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvVW5pcXVlcy9FbnJhcHRIYW5kcyIsInciOjIsImgiOjIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/e11537f12a/EnraptHands.png","unique_id":87,"vaal_source":"https://vaal.tools/uniques/doedre_s_tenure/","version":"1.0.1","width":94},"unique:doomfletch:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/Doomfletch.webp","ledger_entry":null,"mode":"historic_standalone","name":"Doomfletch","parent_sha":"b0f0afdf6098d55ddd847eaae19d82cb944e4a9e34aecf64402022f33a866199","slot":"Bow","source":"https://poe2db.tw/us/Doomfletch","unique_id":344,"vaal_source":"https://vaal.tools/uniques/doomfletch/","version":"1.0.1","width":212},"unique:doomgate:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Doomgate.webp","ledger_entry":null,"mode":"historic_standalone","name":"Doomgate","parent_sha":"a6970084286c30c16c692659c7390a659ef120616c6156b61f8a0b1b911798c3","slot":"Shield","source":"https://poe2db.tw/us/Doomgate","unique_id":121,"vaal_source":"https://vaal.tools/uniques/doomgate/","version":"1.0.1","width":212},"unique:double-vision:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/DoubleVision.webp","ledger_entry":null,"mode":"historic_standalone","name":"Double Vision","parent_sha":"b51d9cba4da3c28b9b661eb706bac81683e890e0bf183753e83971c3be33b595","slot":"Crossbow","source":"https://poe2db.tw/us/Double_Vision","unique_id":388,"vaal_source":"https://vaal.tools/uniques/double_vision/","version":"1.0.1","width":212},"unique:dreadfist:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Dreadfist.webp","ledger_entry":null,"mode":"historic_standalone","name":"Dreadfist","parent_sha":"3084dd6f89c78971c5ec45168233b57b79044d5aef70ea11c3873cff1b2312e6","slot":"Gloves","source":"https://poe2db.tw/us/Dreadfist","unique_id":305,"vaal_source":"https://vaal.tools/uniques/dreadfist/","version":"1.0.1","width":212},"unique:duality:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Uniques/Stjorvar.webp","ledger_entry":null,"mode":"historic_standalone","name":"Duality","parent_sha":"5ccd5f2656cdf2c31fb213e14c818644eb5d5220860091de326fcad60859ec3d","slot":"Warstaff","source":"https://poe2db.tw/us/Duality","unique_id":436,"vaal_source":"https://vaal.tools/uniques/duality/","version":"1.0.1","width":108},"unique:dunkelhalt:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Dunkelhalt.webp","ledger_entry":null,"mode":"historic_standalone","name":"Dunkelhalt","parent_sha":"51ff8048eca021c179acb564dd0d0bbe65385bb000ab4799bc38590443320805","slot":"Shield","source":"https://poe2db.tw/us/Dunkelhalt","unique_id":319,"vaal_source":"https://vaal.tools/uniques/dunkelhalt/","version":"1.0.1","width":212},"unique:dustbloom:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Dustbloom.webp","ledger_entry":null,"mode":"historic_standalone","name":"Dustbloom","parent_sha":"c75168bec7c33cab68c58037690ceaa636db26bf38df38a2549425fb52802679","slot":"Body armour","source":"https://poe2db.tw/us/Dustbloom","unique_id":14,"vaal_source":"https://vaal.tools/uniques/dustbloom/","version":"1.0.1","width":212},"unique:effigy-of-cruelty:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/EffigyOfCruelty.webp","ledger_entry":null,"mode":"historic_standalone","name":"Effigy of Cruelty","parent_sha":"03a820cebb3f3e062a896c420535aafba1504b1141fd9b648a4f37be9c43b9ab","slot":"Focus","source":"https://poe2db.tw/us/Effigy_of_Cruelty","unique_id":312,"vaal_source":"https://vaal.tools/uniques/effigy_of_cruelty/","version":"1.0.1","width":212},"unique:elevore:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Elevore.webp","ledger_entry":null,"mode":"historic_standalone","name":"Elevore","parent_sha":"110822278b094c0dc738dae3d32928d7cd6eefe81ca16564d18aa6359c7fec75","slot":"Helmet","source":"https://poe2db.tw/us/Elevore","unique_id":52,"vaal_source":"https://vaal.tools/uniques/elevore/","version":"1.0.1","width":212},"unique:empire-s-grasp:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/EmpiresGrasp.webp","ledger_entry":null,"mode":"historic_standalone","name":"Empire's Grasp","parent_sha":"5427471138d8b57b3382e472436ffe5519b36b85b68133cf01a5b85b4f701172","slot":"Gloves","source":"https://poe2db.tw/us/Empires_Grasp","unique_id":309,"vaal_source":"https://vaal.tools/uniques/empire_s_grasp/","version":"1.0.1","width":212},"unique:enfolding-dawn:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/EnfoldingDawn.webp","ledger_entry":null,"mode":"historic_standalone","name":"Enfolding Dawn","parent_sha":"a8b03bf31d34bc4f6123e1dab5d9c4035004e300c9b8d904b77b897e88a3da57","slot":"Body armour","source":"https://poe2db.tw/us/Enfolding_Dawn","unique_id":32,"vaal_source":"https://vaal.tools/uniques/enfolding_dawn/","version":"1.0.1","width":212},"unique:erian-s-cobble:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/GrimrotCoif.webp","ledger_entry":null,"mode":"historic_standalone","name":"Erian's Cobble","parent_sha":"32600848c17f2b7df8bb2532526ea41965078b838f2276e2be8dd71d6607a375","slot":"Helmet","source":"https://poe2db.tw/us/Erians_Cobble","unique_id":62,"vaal_source":"https://vaal.tools/uniques/erian_s_cobble/","version":"1.0.1","width":212},"unique:essentia-sanguis:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/EssentiaSanguis.webp","ledger_entry":null,"mode":"historic_standalone","name":"Essentia Sanguis","parent_sha":"32afdc0c024e1c18a61b563efc3bc57a1e49fdf0934a3d3f3d84227417dfc704","slot":"Gloves","source":"https://poe2db.tw/us/Essentia_Sanguis","unique_id":310,"vaal_source":"https://vaal.tools/uniques/essentia_sanguis/","version":"1.0.1","width":212},"unique:eventide-petals:regular":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/Nattblom.webp","ledger_entry":null,"mode":"historic_standalone","name":"Eventide Petals","parent_sha":"78be6469684a3d7859d412ef7c2df6ab42da7f348e70499f39173a7201cadacb","slot":"Amulet","source":"https://poe2db.tw/us/Eventide_Petals","unique_id":421,"vaal_source":"https://vaal.tools/uniques/eventide_petals/","version":"1.0.1","width":108},"unique:eyes-of-the-runefather:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Vindromyr.webp","ledger_entry":null,"mode":"historic_standalone","name":"Eyes of the Runefather","parent_sha":"d7583901ad8b88aeec1c4c6f6a4560afe5f839d56c36198d7583f7cb3f8ce9d3","slot":"Shield","source":"https://poe2db.tw/us/Eyes_of_the_Runefather","unique_id":420,"vaal_source":"https://vaal.tools/uniques/eyes_of_the_runefather/","version":"1.0.1","width":212},"unique:ezomyte-peak:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/EzomytePeak.webp","ledger_entry":"p100-gear-unique-ezomyte-peak","mode":"approved_ledger_standalone","name":"Ezomyte Peak","parent_sha":"e0556969a583a20b7d819402c809c4a3c8e1ee22084b850c09c230d81263e9f5","slot":"Helmet","source":"https://poe2db.tw/us/Ezomyte_Peak","unique_id":44,"vaal_source":"https://vaal.tools/uniques/ezomyte_peak/","version":"1.0.1","width":212},"unique:facebreaker:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Facebreaker.webp","ledger_entry":null,"mode":"historic_standalone","name":"Facebreaker","parent_sha":"73b6efc6f6188d7b4ef101ae50eb1ea64d60295173055094856c4568030b435d","slot":"Gloves","source":"https://poe2db.tw/us/Facebreaker","unique_id":416,"vaal_source":"https://vaal.tools/uniques/facebreaker/","version":"1.0.1","width":212},"unique:feathered-fortress:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/FeatheredFortress.webp","ledger_entry":null,"mode":"historic_standalone","name":"Feathered Fortress","parent_sha":"bec6024cba6f5a3e31e113f5d6611079a29e47cb64c053870f24f1bb555862e4","slot":"Shield","source":"https://poe2db.tw/us/Feathered_Fortress","unique_id":127,"vaal_source":"https://vaal.tools/uniques/feathered_fortress/","version":"1.0.1","width":212},"unique:forgotten-warden:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheAncientOrder.webp","ledger_entry":null,"mode":"historic_standalone","name":"Forgotten Warden","parent_sha":"bd619387ec38cdedafdba68c3c9571a70d3a5b16915c4f7b18eb25d20ef4b6c1","slot":"Body armour","source":"https://poe2db.tw/us/Forgotten_Warden","unique_id":413,"vaal_source":"https://vaal.tools/uniques/forgotten_warden/","version":"1.0.1","width":212},"unique:foxshade:regular":{"height":141,"image":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9VbmlxdWVzL0ZveGZvcm0iLCJ3IjoyLCJoIjozLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/f0823ddf72/Foxform.png","ledger_entry":"p100-gear-unique-foxshade","mode":"approved_ggg_ledger_standalone","name":"Foxshade","parent_sha":"7a860c4e517bb7776809d2de2f1e48e95464e2a6970c630e12c6389b37e1d9fc","slot":"Body armour","source":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9VbmlxdWVzL0ZveGZvcm0iLCJ3IjoyLCJoIjozLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/f0823ddf72/Foxform.png","unique_id":11,"vaal_source":"https://vaal.tools/uniques/foxshade/","version":"1.0.1","width":94},"unique:frostbreath:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/Frostbreath.webp","ledger_entry":null,"mode":"historic_standalone","name":"Frostbreath","parent_sha":"d7d4e1cab5e0f004968f88d803a7b781d1b9a1de2b2610b2066215644e5f1f61","slot":"Mace","source":"https://poe2db.tw/us/Frostbreath","unique_id":193,"vaal_source":"https://vaal.tools/uniques/frostbreath/","version":"1.0.1","width":212},"unique:gamblesprint:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Gamblesprint.webp","ledger_entry":null,"mode":"historic_standalone","name":"Gamblesprint","parent_sha":"af43fd76b33d2009f28a16040b2ea4735cb58a9a83f6656a56168864ec8e5fbb","slot":"Boots","source":"https://poe2db.tw/us/Gamblesprint","unique_id":105,"vaal_source":"https://vaal.tools/uniques/gamblesprint/","version":"1.0.1","width":212},"unique:ghostmarch:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Ghostmarch.webp","ledger_entry":null,"mode":"historic_standalone","name":"Ghostmarch","parent_sha":"e40f89219806aea3527a4ee71ecebc063da68e0f25f41fea43abd1a223cdb20e","slot":"Boots","source":"https://poe2db.tw/us/Ghostmarch","unique_id":117,"vaal_source":"https://vaal.tools/uniques/ghostmarch/","version":"1.0.1","width":212},"unique:ghostwrithe:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Ghostwrithe.webp","ledger_entry":null,"mode":"historic_standalone","name":"Ghostwrithe","parent_sha":"4b56ee493c2ed2f8b04b1b1e07830df0aedd68da975d66f61ffc69434968c8d1","slot":"Body armour","source":"https://poe2db.tw/us/Ghostwrithe","unique_id":18,"vaal_source":"https://vaal.tools/uniques/ghostwrithe/","version":"1.0.1","width":212},"unique:glimpse-of-chaos:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/GlimpseOfChaos.webp","ledger_entry":null,"mode":"historic_standalone","name":"Glimpse of Chaos","parent_sha":"9fd87efc4f453d1a4477a011eae7dffd1b83864127a848b2f009d6e8e9f2b05b","slot":"Helmet","source":"https://poe2db.tw/us/Glimpse_of_Chaos","unique_id":236,"vaal_source":"https://vaal.tools/uniques/glimpse_of_chaos/","version":"1.0.1","width":212},"unique:gloamgown:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Gloamgown.webp","ledger_entry":null,"mode":"historic_standalone","name":"Gloamgown","parent_sha":"a9073af521711307053eb48e1318a65ac4ed40201a551ef10d71f4f1f74deeb9","slot":"Body armour","source":"https://poe2db.tw/us/Gloamgown","unique_id":288,"vaal_source":"https://vaal.tools/uniques/gloamgown/","version":"1.0.1","width":212},"unique:gloomform:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/GatheringGloom.webp","ledger_entry":null,"mode":"historic_standalone","name":"Gloomform","parent_sha":"e275378339d51ec0c99e5bb8b78f8930729c9b187fa80aecff63fee5fcb57838","slot":"Body armour","source":"https://poe2db.tw/us/Gloomform","unique_id":38,"vaal_source":"https://vaal.tools/uniques/gloomform/","version":"1.0.1","width":212},"unique:goldrim:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Goldrim.webp","ledger_entry":null,"mode":"historic_standalone","name":"Goldrim","parent_sha":"4808625e7c68aaead75bf092476ad5b21d487e25e367575fc789aef9b2cd437b","slot":"Helmet","source":"https://poe2db.tw/us/Goldrim","unique_id":50,"vaal_source":"https://vaal.tools/uniques/goldrim/","version":"1.0.1","width":212},"unique:gravebind:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Gravebind.webp","ledger_entry":null,"mode":"historic_standalone","name":"Gravebind","parent_sha":"4eeaac4d2d9b95791c6ebbec9d8c42a908e5174c1ee03977072c7aa17d7bf879","slot":"Gloves","source":"https://poe2db.tw/us/Gravebind","unique_id":94,"vaal_source":"https://vaal.tools/uniques/gravebind/","version":"1.0.1","width":212},"unique:greed-s-embrace:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/GreedsEmbrace.webp","ledger_entry":null,"mode":"historic_standalone","name":"Greed's Embrace","parent_sha":"3c0ac71103021f43aedf44603e7b87b30c698056a43e1ffb5f45ffa7012bc43d","slot":"Body armour","source":"https://poe2db.tw/us/Greeds_Embrace","unique_id":7,"vaal_source":"https://vaal.tools/uniques/greed_s_embrace/","version":"1.0.1","width":212},"unique:greymake:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Greymake.webp","ledger_entry":null,"mode":"historic_standalone","name":"Greymake","parent_sha":"f59f1bc4faab5e7c23e269ffb0761696b2345567b41fee2937b66ffb40fcf6e2","slot":"Helmet","source":"https://poe2db.tw/us/Greymake","unique_id":61,"vaal_source":"https://vaal.tools/uniques/greymake/","version":"1.0.1","width":212},"unique:grip-of-winter:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/GripOfWinter.webp","ledger_entry":null,"mode":"historic_standalone","name":"Grip of Winter","parent_sha":"4e9b8b77d5fbc9522444bc6c955a573db264423e44aaee1a73cb092845d43736","slot":"Gloves","source":"https://poe2db.tw/us/Grip_of_Winter","unique_id":81,"vaal_source":"https://vaal.tools/uniques/grip_of_winter/","version":"1.0.1","width":212},"unique:hand-of-wisdom-and-action:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/HandOfWisdomAndAction.webp","ledger_entry":null,"mode":"historic_standalone","name":"Hand of Wisdom and Action","parent_sha":"39ec8d91cfe78ab41ea1b6812df3b2736f8382bd295434cf3aa782211be20541","slot":"Gloves","source":"https://poe2db.tw/us/Hand_of_Wisdom_and_Action","unique_id":253,"vaal_source":"https://vaal.tools/uniques/hand_of_wisdom_and_action/","version":"1.0.1","width":212},"unique:hateforge:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Hateforge.webp","ledger_entry":null,"mode":"historic_standalone","name":"Hateforge","parent_sha":"2da9ce1c68385cf1fafbdd2fc263c326d3223bbb554f603f11b26d9dd2059a9e","slot":"Gloves","source":"https://poe2db.tw/us/Hateforge","unique_id":239,"vaal_source":"https://vaal.tools/uniques/hateforge/","version":"1.0.1","width":212},"unique:heatshiver:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Heatshiver.webp","ledger_entry":null,"mode":"historic_standalone","name":"Heatshiver","parent_sha":"d485812fca87f58c6a0b8092e1e530b2f7f928f6a8f270273ed433dce03ffc0c","slot":"Helmet","source":"https://poe2db.tw/us/Heatshiver","unique_id":302,"vaal_source":"https://vaal.tools/uniques/heatshiver/","version":"1.0.1","width":212},"unique:hoghunt:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/Hoghunt.webp","ledger_entry":null,"mode":"historic_standalone","name":"Hoghunt","parent_sha":"90894f2f81084857530c017231883b5541e73a93c59bc9851a16d5f12317b329","slot":"Mace","source":"https://poe2db.tw/us/Hoghunt","unique_id":196,"vaal_source":"https://vaal.tools/uniques/hoghunt/","version":"1.0.1","width":212},"unique:horns-of-bynden:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/HornsOfBrynden.webp","ledger_entry":null,"mode":"historic_standalone","name":"Horns of Brynden","parent_sha":"4fbde53097361010c0138220a18399065bc4e23e663d65439081b386c24df01b","slot":"Helmet","source":"https://poe2db.tw/us/Horns_of_Brynden","unique_id":42,"vaal_source":"https://vaal.tools/uniques/horns_of_brynden/","version":"1.0.1","width":212},"unique:hyrri-s-ire:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/HyrrisIre.webp","ledger_entry":null,"mode":"historic_standalone","name":"Hyrri's Ire","parent_sha":"641ba721d1d01ee18db08f88a22125819295c49613b9cf043afd341ecb60e1b7","slot":"Body armour","source":"https://poe2db.tw/us/Hyrris_Ire","unique_id":291,"vaal_source":"https://vaal.tools/uniques/hyrri_s_ire/","version":"1.0.1","width":212},"unique:hysseg-s-claw:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/Uniques/HandOfTheClan.webp","ledger_entry":null,"mode":"historic_standalone","name":"Hysseg's Claw","parent_sha":"c8930f2d5aa658b802536399e5234cdf112f0fe9cd18426cf73c30ea4989a6d7","slot":"Talisman","source":"https://poe2db.tw/us/Hyssegs_Claw","unique_id":400,"vaal_source":"https://vaal.tools/uniques/hysseg_s_claw/","version":"1.0.1","width":212},"unique:icetomb:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Icetomb.webp","ledger_entry":null,"mode":"historic_standalone","name":"Icetomb","parent_sha":"47eb1bace42b7b1574832f1627452e03d3ad77c38019eebd7ec0ad2e24eecb57","slot":"Body armour","source":"https://poe2db.tw/us/Icetomb","unique_id":33,"vaal_source":"https://vaal.tools/uniques/icetomb/","version":"1.0.1","width":212},"unique:idle-hands:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/IdleHands.webp","ledger_entry":"p100-gear-unique-idle-hands","mode":"approved_ledger_standalone","name":"Idle Hands","parent_sha":"47e23a2da4cfc84c4fb0dbcbfd0fb306951a34ce53943bb782dc2b438501093e","slot":"Gloves","source":"https://poe2db.tw/us/Idle_Hands","unique_id":82,"vaal_source":"https://vaal.tools/uniques/idle_hands/","version":"1.0.1","width":212},"unique:indigon:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Indigon.webp","ledger_entry":null,"mode":"historic_standalone","name":"Indigon","parent_sha":"59cc2e48d97fefca8f396de038d3d2bd471e03ce4bb3b72dccbedd6d73184fd0","slot":"Helmet","source":"https://poe2db.tw/us/Indigon","unique_id":303,"vaal_source":"https://vaal.tools/uniques/indigon/","version":"1.0.1","width":212},"unique:innsmouth:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Innsmouth.webp","ledger_entry":null,"mode":"historic_standalone","name":"Innsmouth","parent_sha":"28515206a862fb1f448b003586e4e9330a51b41e50d097bdefc780c1aea50b15","slot":"Helmet","source":"https://poe2db.tw/us/Innsmouth","unique_id":49,"vaal_source":"https://vaal.tools/uniques/innsmouth/","version":"1.0.1","width":212},"unique:ironbound:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/Ironbound.webp","ledger_entry":null,"mode":"historic_standalone","name":"Ironbound","parent_sha":"b8ece9d7a18b449d43f8e38c1c7d2152aa4cd2df10684951ef2db4afef1338a6","slot":"Bow","source":"https://poe2db.tw/us/Ironbound","unique_id":440,"vaal_source":"https://vaal.tools/uniques/ironbound/","version":"1.0.1","width":212},"unique:irongrasp:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Irongrasp.webp","ledger_entry":"p100-gear-unique-irongrasp","mode":"approved_ledger_standalone","name":"Irongrasp","parent_sha":"b7271db797b494cb10a2e3e563507da1d741c61e181eb4869b12293f2cabab2b","slot":"Body armour","source":"https://poe2db.tw/us/Irongrasp","unique_id":28,"vaal_source":"https://vaal.tools/uniques/irongrasp/","version":"1.0.1","width":212},"unique:ironride:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Ironride.webp","ledger_entry":null,"mode":"historic_standalone","name":"Ironride","parent_sha":"011be684f7861be5fd465a3acaa501c0ef54a4cf5f7701c4c8eb54cafdcbf721","slot":"Helmet","source":"https://poe2db.tw/us/Ironride","unique_id":63,"vaal_source":"https://vaal.tools/uniques/ironride/","version":"1.0.1","width":212},"unique:jarngreipr:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Jarngreipr.webp","ledger_entry":null,"mode":"historic_standalone","name":"Jarngreipr","parent_sha":"e08f410eae09b76a6e2978a9b9c0e989541ece18b20fdfc6bf87a797a597ba86","slot":"Gloves","source":"https://poe2db.tw/us/Jarngreipr","unique_id":90,"vaal_source":"https://vaal.tools/uniques/jarngreipr/","version":"1.0.1","width":212},"unique:kaltenhalt:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Kaltenhalt.webp","ledger_entry":null,"mode":"historic_standalone","name":"Kaltenhalt","parent_sha":"872a0f5097f40178c9429c8901719b214be94c69c8beb008122b931810c11d60","slot":"Shield","source":"https://poe2db.tw/us/Kaltenhalt","unique_id":380,"vaal_source":"https://vaal.tools/uniques/kaltenhalt/","version":"1.0.1","width":212},"unique:kaom-s-heart:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/KaomsHeart.webp","ledger_entry":null,"mode":"historic_standalone","name":"Kaom's Heart","parent_sha":"658d4b8526d4b8b78129e023897d1adcd8f708a8e07720b7e99da1f449877095","slot":"Body armour","source":"https://poe2db.tw/us/Kaoms_Heart","unique_id":9,"vaal_source":"https://vaal.tools/uniques/kaom_s_heart/","version":"1.0.1","width":212},"unique:keeper-of-the-arc:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/KeeperOfTheArc.webp","ledger_entry":"p100-gear-unique-keeper-of-the-arc","mode":"approved_ledger_standalone","name":"Keeper of the Arc","parent_sha":"465851d86f2165e749c2bf23d7cbe10291f1d10915a89b50f41618025b1e9d74","slot":"Helmet","source":"https://poe2db.tw/us/Keeper_of_the_Arc","unique_id":241,"vaal_source":"https://vaal.tools/uniques/keeper_of_the_arc/","version":"1.0.1","width":212},"unique:killjoy:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Killjoy.webp","ledger_entry":"p100-gear-unique-killjoy","mode":"approved_ledger_standalone","name":"Killjoy","parent_sha":"401cac34133422608e7e286f820dcceb84685748beabd983381d40621de30a44","slot":"Gloves","source":"https://poe2db.tw/us/Killjoy","unique_id":98,"vaal_source":"https://vaal.tools/uniques/killjoy/","version":"1.0.1","width":212},"unique:kitoko-s-current:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/GaruksCurrent.webp","ledger_entry":null,"mode":"historic_standalone","name":"Kitoko's Current","parent_sha":"c78d00e7d3ee1f5522fecb3920bc6679966e921a3a1645272c5569b1515c0f00","slot":"Gloves","source":"https://poe2db.tw/us/Kitokos_Current","unique_id":88,"vaal_source":"https://vaal.tools/uniques/kitoko_s_current/","version":"1.0.1","width":212},"unique:leer-cast:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Leercast.webp","ledger_entry":null,"mode":"historic_standalone","name":"Leer Cast","parent_sha":"0d57cbf869c180381c6253b0d2d871948c8416451169656fd56c3a204df541f9","slot":"Helmet","source":"https://poe2db.tw/us/Leer_Cast","unique_id":73,"vaal_source":"https://vaal.tools/uniques/leer_cast/","version":"1.0.1","width":212},"unique:legionstride:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Legionstride.webp","ledger_entry":"p100-gear-unique-legionstride","mode":"approved_ledger_standalone","name":"Legionstride","parent_sha":"79854b7bacc870c21dad79dab7255ce0fd2b4ef860cdf25f00e77a1eb13b1077","slot":"Boots","source":"https://poe2db.tw/us/Legionstride","unique_id":99,"vaal_source":"https://vaal.tools/uniques/legionstride/","version":"1.0.1","width":212},"unique:leopold-s-applause:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/LeopoldsApplause.webp","ledger_entry":null,"mode":"historic_standalone","name":"Leopold's Applause","parent_sha":"5f5d8dc7d6f630cf597d4423a6018ce0ec65dfc1accdb28aeb784097a522cc12","slot":"Gloves","source":"https://poe2db.tw/us/Leopolds_Applause","unique_id":311,"vaal_source":"https://vaal.tools/uniques/leopold_s_applause/","version":"1.0.1","width":212},"unique:lightning-coil:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/LightningCoil.webp","ledger_entry":null,"mode":"historic_standalone","name":"Lightning Coil","parent_sha":"0ca528de0f9a38cc8e604f2a07e48e94931aefffd04ec375f8970fb87f282f7d","slot":"Body armour","source":"https://poe2db.tw/us/Lightning_Coil","unique_id":376,"vaal_source":"https://vaal.tools/uniques/lightning_coil/","version":"1.0.1","width":212},"unique:lochtonial-caress:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/LochtonialCaress.webp","ledger_entry":null,"mode":"historic_standalone","name":"Lochtonial Caress","parent_sha":"01ee4b6f0309e40c9921048dc2019db4a6ca119c1c043dbbd54cefafbd8fbb2a","slot":"Gloves","source":"https://poe2db.tw/us/Lochtonial_Caress","unique_id":78,"vaal_source":"https://vaal.tools/uniques/lochtonial_caress/","version":"1.0.1","width":212},"unique:loreweave:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Loreweave.webp","ledger_entry":null,"mode":"historic_standalone","name":"Loreweave","parent_sha":"a58f1cfd1773f467502d7563bf5e771892c6a004de018f218059f780234d87db","slot":"Body armour","source":"https://poe2db.tw/us/Loreweave","unique_id":410,"vaal_source":"https://vaal.tools/uniques/loreweave/","version":"1.0.1","width":212},"unique:luminous-pace:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/BatedPace.webp","ledger_entry":null,"mode":"historic_standalone","name":"Luminous Pace","parent_sha":"5c7d1856d7c27cb7b06db203484c28dd6ed696d6f2de97b01546504d267d86e0","slot":"Boots","source":"https://poe2db.tw/us/Luminous_Pace","unique_id":108,"vaal_source":"https://vaal.tools/uniques/luminous_pace/","version":"1.0.1","width":212},"unique:lycosidae:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Lycosa.webp","ledger_entry":null,"mode":"historic_standalone","name":"Lycosidae","parent_sha":"9820b11f9099cedc28d95f7efbf4530385433b6218f906c00ed50b7bdce9dfc6","slot":"Shield","source":"https://poe2db.tw/us/Lycosidae","unique_id":123,"vaal_source":"https://vaal.tools/uniques/lycosidae/","version":"1.0.1","width":212},"unique:maligaro-s-virtuosity:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/MaligarosVirtuosity.webp","ledger_entry":null,"mode":"historic_standalone","name":"Maligaro's Virtuosity","parent_sha":"46b1c0d8c380e1167d87107fcad8de05c0ca1f33537901d00e7381fa877ee679","slot":"Gloves","source":"https://poe2db.tw/us/Maligaros_Virtuosity","unique_id":84,"vaal_source":"https://vaal.tools/uniques/maligaro_s_virtuosity/","version":"1.0.1","width":212},"unique:mask-of-the-sanguimancer:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/PhantomBlood.webp","ledger_entry":null,"mode":"historic_standalone","name":"Mask of the Sanguimancer","parent_sha":"92bd35929516cf7b6d8c6576a8f64a862f25b475a7d69fe7753c43f201a630f5","slot":"Helmet","source":"https://poe2db.tw/us/Mask_of_the_Sanguimancer","unique_id":72,"vaal_source":"https://vaal.tools/uniques/mask_of_the_sanguimancer/","version":"1.0.1","width":212},"unique:mask-of-the-stitched-demon:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/MaskOfTheStitchedDemon.webp","ledger_entry":null,"mode":"historic_standalone","name":"Mask of the Stitched Demon","parent_sha":"4eafd4e3e3ae0db06e0e417ea6cc35abf0e3c8a96152511ed6460d719ae8d14e","slot":"Helmet","source":"https://poe2db.tw/us/Mask_of_the_Stitched_Demon","unique_id":59,"vaal_source":"https://vaal.tools/uniques/mask_of_the_stitched_demon/","version":"1.0.1","width":212},"unique:matsya:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Uniques/Matsya.webp","ledger_entry":null,"mode":"historic_standalone","name":"Matsya","parent_sha":"7f39542b1ff940d27c5ff00962d114557af89f8342ed0a62a4df5b75e96e7819","slot":"Warstaff","source":"https://poe2db.tw/us/Matsya","unique_id":205,"vaal_source":"https://vaal.tools/uniques/matsya/","version":"1.0.1","width":108},"unique:mind-of-the-council:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/MindOfTheCouncil.webp","ledger_entry":null,"mode":"historic_standalone","name":"Mind of the Council","parent_sha":"34bf33986d2b2a031c1f20a3329567bb0ff93428bf31ab7267b82ec930aaa22e","slot":"Helmet","source":"https://poe2db.tw/us/Mind_of_the_Council","unique_id":375,"vaal_source":"https://vaal.tools/uniques/mind_of_the_council/","version":"1.0.1","width":212},"unique:mist-whisper:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/MistWhisper.webp","ledger_entry":null,"mode":"historic_standalone","name":"Mist Whisper","parent_sha":"5e00c9f1b78582898de77baaf2b4e9d8f458297c8c28aace4157c433d5be3b09","slot":"Crossbow","source":"https://poe2db.tw/us/Mist_Whisper","unique_id":218,"vaal_source":"https://vaal.tools/uniques/mist_whisper/","version":"1.0.1","width":212},"unique:mj-lner:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/Mjolner.webp","ledger_entry":null,"mode":"historic_standalone","name":"Mjölner","parent_sha":"874efa1460bad4f004a62a590c1844cd2ad2954970666d5723c734baba465803","slot":"Mace","source":"https://poe2db.tw/us/Mj%C3%B6lner","unique_id":331,"vaal_source":"https://vaal.tools/uniques/mj_lner/","version":"1.0.1","width":212},"unique:morior-invictus:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/MoriorInvictus_M.webp","ledger_entry":null,"mode":"historic_standalone","name":"Morior Invictus","parent_sha":"24583ca5899a9f29ac561ef7fde3a7d9cf53390f4403f16bde2e7c62af77bd4e","slot":"Body armour","source":"https://poe2db.tw/us/Morior_Invictus","unique_id":225,"vaal_source":"https://vaal.tools/uniques/morior_invictus/","version":"1.0.1","width":212},"unique:myris-uxor:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/MyrisUxor.webp","ledger_entry":null,"mode":"historic_standalone","name":"Myris Uxor","parent_sha":"5a163dbb0f59604f03f915e99564ee18465580b1b460c9dd5d44157bab690011","slot":"Helmet","source":"https://poe2db.tw/us/Myris_Uxor","unique_id":53,"vaal_source":"https://vaal.tools/uniques/myris_uxor/","version":"1.0.1","width":212},"unique:nazir-s-judgement:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Uniques/NazirsJudgement.webp","ledger_entry":null,"mode":"historic_standalone","name":"Nazir's Judgement","parent_sha":"964b92bac2a4d7ff52fa567432592b465b31aa8f283305b2f75a7b66756c4a65","slot":"Warstaff","source":"https://poe2db.tw/us/Nazirs_Judgement","unique_id":206,"vaal_source":"https://vaal.tools/uniques/nazir_s_judgement/","version":"1.0.1","width":108},"unique:necromantle:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Necromantle.webp","ledger_entry":null,"mode":"historic_standalone","name":"Necromantle","parent_sha":"9f987250125dc1304064984865449dcee508c6dc31f98ec7d72b21f772745fec","slot":"Body armour","source":"https://poe2db.tw/us/Necromantle","unique_id":21,"vaal_source":"https://vaal.tools/uniques/necromantle/","version":"1.0.1","width":212},"unique:nightfall:regular":{"height":188,"image":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvT2ZmaGFuZC9TaGllbGRzL1VuaXF1ZXMvVHVsU2hpZWxkIiwidyI6MiwiaCI6NCwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/7e5689a37a/TulShield.png","ledger_entry":"p100-gear-unique-nightfall","mode":"approved_ggg_ledger_standalone","name":"Nightfall","parent_sha":"66edbb4581888b890b6ab057c707e26dcd8144cc3cd21ad1d7a3f5dd77f2aec0","slot":"Shield","source":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvT2ZmaGFuZC9TaGllbGRzL1VuaXF1ZXMvVHVsU2hpZWxkIiwidyI6MiwiaCI6NCwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/7e5689a37a/TulShield.png","unique_id":419,"vaal_source":"https://vaal.tools/uniques/nightfall/","version":"1.0.1","width":94},"unique:nightscale:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Nightscale.webp","ledger_entry":null,"mode":"historic_standalone","name":"Nightscale","parent_sha":"1ecf69bc51397777949d81c7186d2f225f0059debb0208f944c1af5c2ac9c51e","slot":"Gloves","source":"https://poe2db.tw/us/Nightscale","unique_id":306,"vaal_source":"https://vaal.tools/uniques/nightscale/","version":"1.0.1","width":212},"unique:nocturne:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Nocturne.webp","ledger_entry":null,"mode":"historic_standalone","name":"Nocturne","parent_sha":"78e09738c51d46241efd97f8d64bfd4c635f8e82c9448f0fde79ed23ad4fbf41","slot":"Shield","source":"https://poe2db.tw/us/Nocturne","unique_id":320,"vaal_source":"https://vaal.tools/uniques/nocturne/","version":"1.0.1","width":212},"unique:northpaw:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Northpaw.webp","ledger_entry":null,"mode":"historic_standalone","name":"Northpaw","parent_sha":"f28758738a49b23c471406e78aa6c1b24bd1b5f69691c151651e063d92b2d5dc","slot":"Gloves","source":"https://poe2db.tw/us/Northpaw","unique_id":80,"vaal_source":"https://vaal.tools/uniques/northpaw/","version":"1.0.1","width":212},"unique:oaksworn:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Oaksworn.webp","ledger_entry":null,"mode":"historic_standalone","name":"Oaksworn","parent_sha":"c1f5103b5d8214269f7f00fbe9f4bf383a702cddc951b49b32d5cc7088b9ddd9","slot":"Shield","source":"https://poe2db.tw/us/Oaksworn","unique_id":129,"vaal_source":"https://vaal.tools/uniques/oaksworn/","version":"1.0.1","width":212},"unique:obern-s-bastion:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/ObernsBastion.webp","ledger_entry":null,"mode":"historic_standalone","name":"Obern's Bastion","parent_sha":"3461879e4ac8112f3b9a248a0a2c6267c9f2a2c1e70a63e1b00c86bf2ca55ca4","slot":"Boots","source":"https://poe2db.tw/us/Oberns_Bastion","unique_id":115,"vaal_source":"https://vaal.tools/uniques/obern_s_bastion/","version":"1.0.1","width":212},"unique:olrovasara:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/Olrovasara.webp","ledger_entry":null,"mode":"historic_standalone","name":"Olrovasara","parent_sha":"745e56070a4ba4144557b7df920a8e4525d5e348f6637a60a2046a6a9d65c48e","slot":"Mace","source":"https://poe2db.tw/us/Olrovasara","unique_id":243,"vaal_source":"https://vaal.tools/uniques/olrovasara/","version":"1.0.1","width":212},"unique:painter-s-servant:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/PaintersServant.webp","ledger_entry":null,"mode":"historic_standalone","name":"Painter's Servant","parent_sha":"35f2b16b9d444f996ae00145bd704e2b82e7bfd78261f930d536532193e9f65a","slot":"Gloves","source":"https://poe2db.tw/us/Painters_Servant","unique_id":85,"vaal_source":"https://vaal.tools/uniques/painter_s_servant/","version":"1.0.1","width":212},"unique:pariah-s-embrace:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/PariahsEmbrace.webp","ledger_entry":null,"mode":"historic_standalone","name":"Pariah's Embrace","parent_sha":"3fc5247c6f3e0ff90e80e3a9b2723103c4b5ddbf988da1c7397ce23cde3858b5","slot":"Body armour","source":"https://poe2db.tw/us/Pariahs_Embrace","unique_id":29,"vaal_source":"https://vaal.tools/uniques/pariah_s_embrace/","version":"1.0.1","width":212},"unique:perfidy:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Perfidy.webp","ledger_entry":null,"mode":"historic_standalone","name":"Perfidy","parent_sha":"cb7246a8ca5955c36456320932fc5d16eaa11c3010248351a47358d19143ef7d","slot":"Body armour","source":"https://poe2db.tw/us/Perfidy","unique_id":245,"vaal_source":"https://vaal.tools/uniques/perfidy/","version":"1.0.1","width":212},"unique:pillar-of-the-caged-god:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Uniques/PillarOfTheCagedGod.webp","ledger_entry":null,"mode":"historic_standalone","name":"Pillar of the Caged God","parent_sha":"86e31d23ffbbae753086e9e433d18fbf72850fd8d43a9baac1a4794e20abfa8a","slot":"Warstaff","source":"https://poe2db.tw/us/Pillar_of_the_Caged_God","unique_id":203,"vaal_source":"https://vaal.tools/uniques/pillar_of_the_caged_god/","version":"1.0.1","width":108},"unique:plaguefinger:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Plaguefinger.webp","ledger_entry":null,"mode":"historic_standalone","name":"Plaguefinger","parent_sha":"03c60ad88c98749c85de534f9471a809074b38df75537bf1289ba58bfc984d5b","slot":"Gloves","source":"https://poe2db.tw/us/Plaguefinger","unique_id":97,"vaal_source":"https://vaal.tools/uniques/plaguefinger/","version":"1.0.1","width":212},"unique:powertread:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Powertread.webp","ledger_entry":null,"mode":"historic_standalone","name":"Powertread","parent_sha":"252a0e3247a9b2f1d4f4688e036660ee39b2e2538b89af832d8a1b90c7ef222d","slot":"Boots","source":"https://poe2db.tw/us/Powertread","unique_id":118,"vaal_source":"https://vaal.tools/uniques/powertread/","version":"1.0.1","width":212},"unique:pragmatism:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Pragmatism.webp","ledger_entry":null,"mode":"historic_standalone","name":"Pragmatism","parent_sha":"4b9e8766707f89db64baf71cc2b4a41c9052cab2f47d39f3ea760cc20ac35fbe","slot":"Body armour","source":"https://poe2db.tw/us/Pragmatism","unique_id":251,"vaal_source":"https://vaal.tools/uniques/pragmatism/","version":"1.0.1","width":212},"unique:prayers-for-rain:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/PrayersForRain.webp","ledger_entry":null,"mode":"historic_standalone","name":"Prayers for Rain","parent_sha":"68d38c9e7ecc9bb85ccbabdc79768c3b05cd7f4caefc8a0fd35d4b76e4490add","slot":"Body armour","source":"https://poe2db.tw/us/Prayers_for_Rain","unique_id":23,"vaal_source":"https://vaal.tools/uniques/prayers_for_rain/","version":"1.0.1","width":212},"unique:prism-guardian:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/PrismGuardian.webp","ledger_entry":null,"mode":"historic_standalone","name":"Prism Guardian","parent_sha":"7530cecaea3648bbe4ae76bfbd47158c76bc751b38cfa113afe27da754e268fd","slot":"Shield","source":"https://poe2db.tw/us/Prism_Guardian","unique_id":315,"vaal_source":"https://vaal.tools/uniques/prism_guardian/","version":"1.0.1","width":212},"unique:quecholli:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/Quecholli.webp","ledger_entry":null,"mode":"historic_standalone","name":"Quecholli","parent_sha":"895376a4038b4c1ebaa989994b918f553284138357e0cb6267fa057977e17835","slot":"Mace","source":"https://poe2db.tw/us/Quecholli","unique_id":201,"vaal_source":"https://vaal.tools/uniques/quecholli/","version":"1.0.1","width":212},"unique:queen-of-the-forest:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/QueenOfTheForest.webp","ledger_entry":null,"mode":"historic_standalone","name":"Queen of the Forest","parent_sha":"0e0fc2f6aac4475de91a4b63b396763886df483428981f75c5362206e71da5a1","slot":"Body armour","source":"https://poe2db.tw/us/Queen_of_the_Forest","unique_id":17,"vaal_source":"https://vaal.tools/uniques/queen_of_the_forest/","version":"1.0.1","width":212},"unique:quill-rain:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/QuillRain.webp","ledger_entry":null,"mode":"historic_standalone","name":"Quill Rain","parent_sha":"bcf9e050bdc37ffc7e8f447c0ba5090c23518e2a765395dd375922765d2a623f","slot":"Bow","source":"https://poe2db.tw/us/Quill_Rain","unique_id":215,"vaal_source":"https://vaal.tools/uniques/quill_rain/","version":"1.0.1","width":212},"unique:radiant-grief:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/RadiantGrief.webp","ledger_entry":"p100-gear-unique-radiant-grief","mode":"approved_ledger_standalone","name":"Radiant Grief","parent_sha":"9dec62119835e7f35f4380b1b98a30c61ed434a79fcc7c6133dfac32e639fc93","slot":"Helmet","source":"https://poe2db.tw/us/Radiant_Grief","unique_id":51,"vaal_source":"https://vaal.tools/uniques/radiant_grief/","version":"1.0.1","width":212},"unique:rampart-raptor:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/RampartRaptor.webp","ledger_entry":null,"mode":"historic_standalone","name":"Rampart Raptor","parent_sha":"ebccdc450f5d18838e9f37ced7702e8475b91d7213acb781837ad2880d7f9b02","slot":"Crossbow","source":"https://poe2db.tw/us/Rampart_Raptor","unique_id":219,"vaal_source":"https://vaal.tools/uniques/rampart_raptor/","version":"1.0.1","width":212},"unique:rathpith-globe:regular":{"height":94,"image":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvT2ZmaGFuZC9Gb2NpL1VuaXF1ZXMvUmF0aHBpdGhHbG9iZSIsInciOjIsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/51e4da7cb9/RathpithGlobe.png","ledger_entry":"p100-gear-unique-rathpith-globe","mode":"approved_ggg_ledger_standalone","name":"Rathpith Globe","parent_sha":"16260840baef77fa4a81ae0fc40f55dd248f947a4abb4e5999789a8600b7c85c","slot":"Focus","source":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvT2ZmaGFuZC9Gb2NpL1VuaXF1ZXMvUmF0aHBpdGhHbG9iZSIsInciOjIsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/51e4da7cb9/RathpithGlobe.png","unique_id":314,"vaal_source":"https://vaal.tools/uniques/rathpith_globe/","version":"1.0.1","width":94},"unique:redflare-conduit:regular":{"height":141,"image":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9VbmlxdWVzL1JlZGZsYXJlQ29uZHVpdCIsInciOjIsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/6b4425ca6d/RedflareConduit.png","ledger_entry":"p100-gear-unique-redflare-conduit","mode":"approved_ggg_ledger_standalone","name":"Redflare Conduit","parent_sha":"882713245c70d8ab5450598353185b6b77825c70476db4970b1f85819adf4940","slot":"Body armour","source":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9VbmlxdWVzL1JlZGZsYXJlQ29uZHVpdCIsInciOjIsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/6b4425ca6d/RedflareConduit.png","unique_id":41,"vaal_source":"https://vaal.tools/uniques/redflare_conduit/","version":"1.0.1","width":94},"unique:reverie:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/HuskOfDreams.webp","ledger_entry":"p100-gear-unique-reverie","mode":"approved_ledger_standalone","name":"Reverie","parent_sha":"b6c0630a0c4a87169d27475fb21ff181004f4f6e65c1fd0ea09666596ef3c317","slot":"Body armour","source":"https://poe2db.tw/us/Reverie","unique_id":34,"vaal_source":"https://vaal.tools/uniques/reverie/","version":"1.0.1","width":212},"unique:rondel-de-ezo:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/RondelDeEzo.webp","ledger_entry":null,"mode":"historic_standalone","name":"Rondel de Ezo","parent_sha":"b01423fcd12da970664ee6554e7e70f04df93b359ed1015d778948da09044aec","slot":"Shield","source":"https://poe2db.tw/us/Rondel_de_Ezo","unique_id":321,"vaal_source":"https://vaal.tools/uniques/rondel_de_ezo/","version":"1.0.1","width":212},"unique:runeseeker-s-call:regular":{"height":142,"image":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9PbmVIYW5kV2VhcG9ucy9XYW5kcy9VbmlxdWVzL1J1bmljRGl2aW5lciIsInciOjIsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/df89e6455f/RunicDiviner.png","ledger_entry":"p100-gear-unique-runeseeker-s-call","mode":"approved_ggg_ledger_standalone","name":"Runeseeker's Call","parent_sha":"d86ecea0ae390c3ddfbfdb7c7c05861046b2c3b56d936076727688d8947f916b","slot":"Wand","source":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9PbmVIYW5kV2VhcG9ucy9XYW5kcy9VbmlxdWVzL1J1bmljRGl2aW5lciIsInciOjIsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/df89e6455f/RunicDiviner.png","unique_id":438,"vaal_source":"https://vaal.tools/uniques/runeseeker_s_call/","version":"1.0.1","width":47},"unique:sacrosanctum:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Sacrosanctum.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sacrosanctum","parent_sha":"8c5caea439a589b83ac81b067e0355b9818443e28b0e9220a564e8acc3b9a811","slot":"Body armour","source":"https://poe2db.tw/us/Sacrosanctum","unique_id":289,"vaal_source":"https://vaal.tools/uniques/sacrosanctum/","version":"1.0.1","width":212},"unique:saffell-s-frame:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/SaffelsFrame.webp","ledger_entry":null,"mode":"historic_standalone","name":"Saffell's Frame","parent_sha":"52f545dc1e667b344632892d1a478f65ca2daac4b5538b2b5c9fc722840a8cdb","slot":"Shield","source":"https://poe2db.tw/us/Saffells_Frame","unique_id":130,"vaal_source":"https://vaal.tools/uniques/saffell_s_frame/","version":"1.0.1","width":212},"unique:saitha-s-spear:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/SaithasSpear.webp","ledger_entry":null,"mode":"historic_standalone","name":"Saitha's Spear","parent_sha":"ad37046e0a18ed3af5949ee832a3641118d743276661cc38e35e3d4180e85aab","slot":"Spear","source":"https://poe2db.tw/us/Saithas_Spear","unique_id":342,"vaal_source":"https://vaal.tools/uniques/saitha_s_spear/","version":"1.0.1","width":108},"unique:sands-of-silk:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/SandsOfSilk.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sands of Silk","parent_sha":"cb8ed9a1b88b7f9f7286551f87f6b9a4bf9082eabacebca7eda01630b90a9855","slot":"Body armour","source":"https://poe2db.tw/us/Sands_of_Silk","unique_id":280,"vaal_source":"https://vaal.tools/uniques/sands_of_silk/","version":"1.0.1","width":212},"unique:sandstorm-visage:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/SandstormVisage.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sandstorm Visage","parent_sha":"c797af719ffbbc2773a6d057656d505c9d504a4a92c41186a356c3a79f02d47b","slot":"Helmet","source":"https://poe2db.tw/us/Sandstorm_Visage","unique_id":231,"vaal_source":"https://vaal.tools/uniques/sandstorm_visage/","version":"1.0.1","width":212},"unique:scold-s-bridle:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/ScoldsBridle.webp","ledger_entry":null,"mode":"historic_standalone","name":"Scold's Bridle","parent_sha":"88d31be8160f3b1b5ce2b7a0f16f1016b0423aa24c44de8c8dead36263a88b91","slot":"Helmet","source":"https://poe2db.tw/us/Scolds_Bridle","unique_id":297,"vaal_source":"https://vaal.tools/uniques/scold_s_bridle/","version":"1.0.1","width":212},"unique:sculpted-suffering:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/SculptedSuffering.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sculpted Suffering","parent_sha":"52bf7315a4aab1012eccd6fa4458298180adeb2ad0608df829a3529c221a9a35","slot":"Mace","source":"https://poe2db.tw/us/Sculpted_Suffering","unique_id":329,"vaal_source":"https://vaal.tools/uniques/sculpted_suffering/","version":"1.0.1","width":212},"unique:seeing-stars:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/SeeingStars.webp","ledger_entry":null,"mode":"historic_standalone","name":"Seeing Stars","parent_sha":"1671d7626855f9a9231dcede3894044215de755a9f9292a50fdd5fb96f64c06c","slot":"Mace","source":"https://poe2db.tw/us/Seeing_Stars","unique_id":195,"vaal_source":"https://vaal.tools/uniques/seeing_stars/","version":"1.0.1","width":212},"unique:serle-s-grit:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/SerlesMasterwork.webp","ledger_entry":null,"mode":"historic_standalone","name":"Serle's Grit","parent_sha":"df1a756ce89f35241cc429bb6a99f13483014a0c811562dbfc7115ce52c51591","slot":"Mace","source":"https://poe2db.tw/us/Serles_Grit","unique_id":433,"vaal_source":"https://vaal.tools/uniques/serle_s_grit/","version":"1.0.1","width":212},"unique:serpent-s-lesson:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/TonesOfFate.webp","ledger_entry":null,"mode":"historic_standalone","name":"Serpent's Lesson","parent_sha":"ec986146ada8b654b2bd6cfcd579e6f46802a968852bb47a8fb3cd5300622fae","slot":"Focus","source":"https://poe2db.tw/us/Serpents_Lesson","unique_id":136,"vaal_source":"https://vaal.tools/uniques/serpent_s_lesson/","version":"1.0.1","width":212},"unique:shackles-of-the-wretched:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/ShacklesOfTheWretched.webp","ledger_entry":null,"mode":"historic_standalone","name":"Shackles of the Wretched","parent_sha":"b02b8d67a8e7356f1bb4e51af80fad1c40eb8a051dc97c52a4cd886c7e479b30","slot":"Gloves","source":"https://poe2db.tw/us/Shackles_of_the_Wretched","unique_id":95,"vaal_source":"https://vaal.tools/uniques/shackles_of_the_wretched/","version":"1.0.1","width":212},"unique:shankgonne:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Shankgonne.webp","ledger_entry":null,"mode":"historic_standalone","name":"Shankgonne","parent_sha":"6571771c6163001f9514f8d6e5dc9131c76dd9ce487be13cea2ebea98b1a1be6","slot":"Boots","source":"https://poe2db.tw/us/Shankgonne","unique_id":379,"vaal_source":"https://vaal.tools/uniques/shankgonne/","version":"1.0.1","width":212},"unique:shyaba:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/Shyaba.webp","ledger_entry":null,"mode":"historic_standalone","name":"Shyaba","parent_sha":"88f335b113502e193546596fdba2cfc6b59a05d3b6e0e67e5a1cc5c8eaadae7c","slot":"Mace","source":"https://poe2db.tw/us/Shyaba","unique_id":333,"vaal_source":"https://vaal.tools/uniques/shyaba/","version":"1.0.1","width":212},"unique:sierran-inheritance:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/MutewindSail.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sierran Inheritance","parent_sha":"4d8828f00b49921c697230b44d44dc44e86b610b00853093e6d285f119afae50","slot":"Body armour","source":"https://poe2db.tw/us/Sierran_Inheritance","unique_id":39,"vaal_source":"https://vaal.tools/uniques/sierran_inheritance/","version":"1.0.1","width":212},"unique:silks-of-veneration:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/SilksOfVeneration.webp","ledger_entry":null,"mode":"historic_standalone","name":"Silks of Veneration","parent_sha":"42b0a03233a88a065382723d97019284c63dfea25f947ce67728d245e7f1675f","slot":"Body armour","source":"https://poe2db.tw/us/Silks_of_Veneration","unique_id":294,"vaal_source":"https://vaal.tools/uniques/silks_of_veneration/","version":"1.0.1","width":212},"unique:silverthorne:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Silverthorne.webp","ledger_entry":null,"mode":"historic_standalone","name":"Silverthorne","parent_sha":"0042a2744fdd9c307c1fa115b51d3fb7dc0e837c0573d9d2f81438b88099c890","slot":"Shield","source":"https://poe2db.tw/us/Silverthorne","unique_id":323,"vaal_source":"https://vaal.tools/uniques/silverthorne/","version":"1.0.1","width":212},"unique:sine-aequo:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/SineAequo.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sine Aequo","parent_sha":"e85db0307ebfc07cb51d4510bcb02ce4ff177c12322f71e68df81748d7e26a6c","slot":"Gloves","source":"https://poe2db.tw/us/Sine_Aequo","unique_id":227,"vaal_source":"https://vaal.tools/uniques/sine_aequo/","version":"1.0.1","width":212},"unique:skin-of-the-loyal:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/SkinOfTheLoyal.webp","ledger_entry":null,"mode":"historic_standalone","name":"Skin of the Loyal","parent_sha":"3212870cdb5b0a6cd6df5daeaa04b6cbae3697d580f83c7fce290a2ba82af8c9","slot":"Body armour","source":"https://poe2db.tw/us/Skin_of_the_Loyal","unique_id":252,"vaal_source":"https://vaal.tools/uniques/skin_of_the_loyal/","version":"1.0.1","width":212},"unique:skysliver:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Skysliver.webp","ledger_entry":null,"mode":"historic_standalone","name":"Skysliver","parent_sha":"32e6529dfb6c93c4d250d8d3d0d32d1198fc4786b240276558fb2a4f43ed4662","slot":"Spear","source":"https://poe2db.tw/us/Skysliver","unique_id":339,"vaal_source":"https://vaal.tools/uniques/skysliver/","version":"1.0.1","width":108},"unique:slivertongue:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/Slivertongue.webp","ledger_entry":null,"mode":"historic_standalone","name":"Slivertongue","parent_sha":"13a75140431ca0117fce9407472f45402ae0b88f0bf5082515f4c26c5520d19d","slot":"Bow","source":"https://poe2db.tw/us/Slivertongue","unique_id":346,"vaal_source":"https://vaal.tools/uniques/slivertongue/","version":"1.0.1","width":212},"unique:solus-ipse:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/SolusIpse.webp","ledger_entry":null,"mode":"historic_standalone","name":"Solus Ipse","parent_sha":"435704d5cb5798b3f8027b2dbb2642ef5acd688ce23d1c758651ca97ce0745ce","slot":"Helmet","source":"https://poe2db.tw/us/Solus_Ipse","unique_id":226,"vaal_source":"https://vaal.tools/uniques/solus_ipse/","version":"1.0.1","width":212},"unique:soul-mantle:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/SoulMantle.webp","ledger_entry":null,"mode":"historic_standalone","name":"Soul Mantle","parent_sha":"e7ac0827ccea7c2895e1693c88233127de6c47124630b6651d7421add431ce9c","slot":"Body armour","source":"https://poe2db.tw/us/Soul_Mantle","unique_id":281,"vaal_source":"https://vaal.tools/uniques/soul_mantle/","version":"1.0.1","width":212},"unique:spiteful-floret:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/Uniques/CrimsonChrysalis.webp","ledger_entry":null,"mode":"historic_standalone","name":"Spiteful Floret","parent_sha":"c6a06132e1a9f4beef5ed726ed28edadc02639da40217281b225340684ef7e7d","slot":"Talisman","source":"https://poe2db.tw/us/Spiteful_Floret","unique_id":444,"vaal_source":"https://vaal.tools/uniques/spiteful_floret/","version":"1.0.1","width":212},"unique:splinterheart:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/Splinterheart.webp","ledger_entry":null,"mode":"historic_standalone","name":"Splinterheart","parent_sha":"7fa3a337df24ce4107e98a8a8d491697ae371bfc44b620e64b61cf68e3965047","slot":"Bow","source":"https://poe2db.tw/us/Splinterheart","unique_id":216,"vaal_source":"https://vaal.tools/uniques/splinterheart/","version":"1.0.1","width":212},"unique:starkonja-s-head:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/StarkonjasHead.webp","ledger_entry":null,"mode":"historic_standalone","name":"Starkonja's Head","parent_sha":"2190c0d0422843b8a7844c73626087e0973e57f0dfc342fdf6157f1a8a7799a7","slot":"Helmet","source":"https://poe2db.tw/us/Starkonjas_Head","unique_id":301,"vaal_source":"https://vaal.tools/uniques/starkonja_s_head/","version":"1.0.1","width":212},"unique:sunsplinter:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Sunsplinter.webp","ledger_entry":null,"mode":"historic_standalone","name":"Sunsplinter","parent_sha":"2810e0deb6a5fd1ae92ac54e87ca70bbe2e924c129844f866cb2c8b92d62b8d0","slot":"Shield","source":"https://poe2db.tw/us/Sunsplinter","unique_id":325,"vaal_source":"https://vaal.tools/uniques/sunsplinter/","version":"1.0.1","width":212},"unique:svalinn:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Svalinn.webp","ledger_entry":null,"mode":"historic_standalone","name":"Svalinn","parent_sha":"a119f7d33c51bd974eb21afbb38239d4e08425681aed6fc35fe5dda0d7eed6dd","slot":"Shield","source":"https://poe2db.tw/us/Svalinn","unique_id":240,"vaal_source":"https://vaal.tools/uniques/svalinn/","version":"1.0.1","width":212},"unique:tabula-rasa:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TabulaRasa.webp","ledger_entry":null,"mode":"historic_standalone","name":"Tabula Rasa","parent_sha":"6c4cd61ff6f6bbab7b98401a21de17ca79aecccc801abc617998479d8bfd588b","slot":"Body armour","source":"https://poe2db.tw/us/Tabula_Rasa","unique_id":292,"vaal_source":"https://vaal.tools/uniques/tabula_rasa/","version":"1.0.1","width":212},"unique:tangletongue:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/Tangletongue.webp","ledger_entry":"p100-gear-unique-tangletongue","mode":"approved_ledger_standalone","name":"Tangletongue","parent_sha":"14bd922a8f046201f5e10bf733e797d72df7b197c7c98f6aa8a13b556707d70f","slot":"Spear","source":"https://poe2db.tw/us/Tangletongue","unique_id":341,"vaal_source":"https://vaal.tools/uniques/tangletongue/","version":"1.0.1","width":108},"unique:temporalis:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/PilgrimsImage.webp","ledger_entry":null,"mode":"historic_standalone","name":"Temporalis","parent_sha":"70ad070d4b463abb0c3225556e4eff4ddc1a6d17f5ae4b70cff0a3b6e6452d29","slot":"Body armour","source":"https://poe2db.tw/us/Temporalis","unique_id":230,"vaal_source":"https://vaal.tools/uniques/temporalis/","version":"1.0.1","width":212},"unique:tetzlapokal-s-desire:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TetzlapokalsDesire.webp","ledger_entry":null,"mode":"historic_standalone","name":"Tetzlapokal's Desire","parent_sha":"a072fbefba763aedc71edd9ed208fb87d37c288370d6304a399a3661febae58f","slot":"Body armour","source":"https://poe2db.tw/us/Tetzlapokals_Desire","unique_id":24,"vaal_source":"https://vaal.tools/uniques/tetzlapokal_s_desire/","version":"1.0.1","width":212},"unique:the-auspex:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/The%20Auspex.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Auspex","parent_sha":"bc075be8333ab3c4428ab4a4d78928340477d25c0ee97d16a84c0165bc2e6899","slot":"Body armour","source":"https://poe2db.tw/us/The_Auspex","unique_id":407,"vaal_source":"https://vaal.tools/uniques/the_auspex/","version":"1.0.1","width":212},"unique:the-barrow-dweller:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheBarrowDweller.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Barrow Dweller","parent_sha":"98d5547a57dd384a9a4e60702b972b06313f7cfeccc1a794335c2c22f5a3c094","slot":"Body armour","source":"https://poe2db.tw/us/The_Barrow_Dweller","unique_id":27,"vaal_source":"https://vaal.tools/uniques/the_barrow_dweller/","version":"1.0.1","width":212},"unique:the-black-doubt:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheBlackDoubt.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Black Doubt","parent_sha":"087fcb6d2c061b654a3ef2b5a097eb6f902b13b5603ef5a23d91fc764c371436","slot":"Body armour","source":"https://poe2db.tw/us/The_Black_Doubt","unique_id":20,"vaal_source":"https://vaal.tools/uniques/the_black_doubt/","version":"1.0.1","width":212},"unique:the-black-insignia:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheBlackCrest.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Black Insignia","parent_sha":"0287675c5829435600d2f3d5fb33b2abdb12539cd66026235b45103fa9f868de","slot":"Helmet","source":"https://poe2db.tw/us/The_Black_Insignia","unique_id":298,"vaal_source":"https://vaal.tools/uniques/the_black_insignia/","version":"1.0.1","width":212},"unique:the-blood-thorn:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Uniques/TheBloodThorn.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Blood Thorn","parent_sha":"e1084d9af563b8a1490433daaa8c08da183042601a7741cae25475c8735de811","slot":"Warstaff","source":"https://poe2db.tw/us/The_Blood_Thorn","unique_id":202,"vaal_source":"https://vaal.tools/uniques/the_blood_thorn/","version":"1.0.1","width":108},"unique:the-brass-dome:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/BrassDome.webp","ledger_entry":"p100-gear-unique-the-brass-dome","mode":"approved_ledger_standalone","name":"The Brass Dome","parent_sha":"63045cd1834dffed7e6ab296276b57340032456565940c58d9ad7f812b379c88","slot":"Body armour","source":"https://poe2db.tw/us/The_Brass_Dome","unique_id":8,"vaal_source":"https://vaal.tools/uniques/the_brass_dome/","version":"1.0.1","width":212},"unique:the-bringer-of-rain:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/BringerOfRain.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Bringer of Rain","parent_sha":"819d70a111f2a4f820bc9dae0fbca32dfc58b65e1a6fb8a76f1101915f8e17c7","slot":"Helmet","source":"https://poe2db.tw/us/The_Bringer_of_Rain","unique_id":304,"vaal_source":"https://vaal.tools/uniques/the_bringer_of_rain/","version":"1.0.1","width":212},"unique:the-coming-calamity:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheComingCalamity.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Coming Calamity","parent_sha":"2cc4b7253cb8295041f3c7d2b6b818449160caae7541edd30629603a80b40666","slot":"Body armour","source":"https://poe2db.tw/us/The_Coming_Calamity","unique_id":285,"vaal_source":"https://vaal.tools/uniques/the_coming_calamity/","version":"1.0.1","width":212},"unique:the-covenant:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheCovenant.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Covenant","parent_sha":"c33d4ad079a01eff6b15398a6c248eda4f456e73046747b821641bd9a3a7d7e4","slot":"Body armour","source":"https://poe2db.tw/us/The_Covenant","unique_id":25,"vaal_source":"https://vaal.tools/uniques/the_covenant/","version":"1.0.1","width":212},"unique:the-devouring-diadem:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/DevouringDiadem.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Devouring Diadem","parent_sha":"b6c44826fb9fb94da3a64912fa1489e55ec9b1e30660da72f16d7b3e192d8e4e","slot":"Helmet","source":"https://poe2db.tw/us/The_Devouring_Diadem","unique_id":56,"vaal_source":"https://vaal.tools/uniques/the_devouring_diadem/","version":"1.0.1","width":212},"unique:the-empty-roar:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/TheEmptyRoar.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Empty Roar","parent_sha":"714ac3792fbc40e9436e4de688783528e4d0c31d2de1014989d6a059bf645824","slot":"Mace","source":"https://poe2db.tw/us/The_Empty_Roar","unique_id":332,"vaal_source":"https://vaal.tools/uniques/the_empty_roar/","version":"1.0.1","width":212},"unique:the-eternal-spark:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/EternalSpark.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Eternal Spark","parent_sha":"deec847126c17a55c86f27d24d81fec08ba0b0cc200632465b4be92c25284518","slot":"Focus","source":"https://poe2db.tw/us/The_Eternal_Spark","unique_id":137,"vaal_source":"https://vaal.tools/uniques/the_eternal_spark/","version":"1.0.1","width":212},"unique:the-flesh-poppet:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/Uniques/TheSkinThief.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Flesh Poppet","parent_sha":"c0cd19ae75fa9ed42434c29b2b625b795224d85379faae71c35b6ba8b318c61d","slot":"Talisman","source":"https://poe2db.tw/us/The_Flesh_Poppet","unique_id":395,"vaal_source":"https://vaal.tools/uniques/the_flesh_poppet/","version":"1.0.1","width":212},"unique:the-hollow-mask:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/MaskOfTheHollow.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Hollow Mask","parent_sha":"9417c11c02af83a14e85d8a5e3465c57a202abd0eb641d3e823f22f2038bcd5e","slot":"Helmet","source":"https://poe2db.tw/us/The_Hollow_Mask","unique_id":71,"vaal_source":"https://vaal.tools/uniques/the_hollow_mask/","version":"1.0.1","width":212},"unique:the-infinite-pursuit:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/TheInfinitePursuit.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Infinite Pursuit","parent_sha":"9db7b4a1ad71bdd82b8fb51957730d76420af4897a5ec63a864dee0b1a33999a","slot":"Boots","source":"https://poe2db.tw/us/The_Infinite_Pursuit","unique_id":101,"vaal_source":"https://vaal.tools/uniques/the_infinite_pursuit/","version":"1.0.1","width":212},"unique:the-knight-errant:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/KnightErrant.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Knight-errant","parent_sha":"78aa448f3c9cb5eeb37e1015c6bc507382b1d8bb6dbc01150bc185addccc483a","slot":"Boots","source":"https://poe2db.tw/us/The_Knight-errant","unique_id":113,"vaal_source":"https://vaal.tools/uniques/the_knight_errant/","version":"1.0.1","width":212},"unique:the-mutable-star:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/MutableStar.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Mutable Star","parent_sha":"8cd8f9849da23101cf591176b66f060efc735a901fce6d84e21e684a3bf10cd9","slot":"Body armour","source":"https://poe2db.tw/us/The_Mutable_Star","unique_id":287,"vaal_source":"https://vaal.tools/uniques/the_mutable_star/","version":"1.0.1","width":212},"unique:the-prisoner-s-manacles:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/PrisonersManacles.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Prisoner's Manacles","parent_sha":"4909c1e538fad5d6d6904d09b7043af0569c924fb8417ba269a86cff85ef5849","slot":"Gloves","source":"https://poe2db.tw/us/The_Prisoners_Manacles","unique_id":307,"vaal_source":"https://vaal.tools/uniques/the_prisoner_s_manacles/","version":"1.0.1","width":212},"unique:the-rat-cage:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheRatCage.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Rat Cage","parent_sha":"8f9d909feac2b8f2ce8dee6917f036ccf5b9433483c1453d316317127156c488","slot":"Body armour","source":"https://poe2db.tw/us/The_Rat_Cage","unique_id":15,"vaal_source":"https://vaal.tools/uniques/the_rat_cage/","version":"1.0.1","width":212},"unique:the-sentry:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Uniques/TheSentry.webp","ledger_entry":"p100-gear-unique-the-sentry","mode":"approved_ledger_standalone","name":"The Sentry","parent_sha":"df663ca656ce66f5500281305709bdd924e95cd9730fac5f217284c954de6a9d","slot":"Quarterstaff","source":"https://poe2db.tw/us/The_Sentry","unique_id":204,"vaal_source":"https://vaal.tools/uniques/the_sentry/","version":"1.0.1","width":108},"unique:the-smiling-knight:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheSmilingKnight.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Smiling Knight","parent_sha":"dc8f919aa575f445f23d3e694071086ee843c8d23d498157846ff9c4fc312c8d","slot":"Helmet","source":"https://poe2db.tw/us/The_Smiling_Knight","unique_id":64,"vaal_source":"https://vaal.tools/uniques/the_smiling_knight/","version":"1.0.1","width":212},"unique:the-sunken-vessel:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheSunkenVessel.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Sunken Vessel","parent_sha":"99a946bb64b5d8e8fd1ff50fe8128ce366ebcf7587936242ddd99e48d714830a","slot":"Body armour","source":"https://poe2db.tw/us/The_Sunken_Vessel","unique_id":408,"vaal_source":"https://vaal.tools/uniques/the_sunken_vessel/","version":"1.0.1","width":212},"unique:the-surrender:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/TheSurrender.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Surrender","parent_sha":"6ecb8daf8804578f66ca3a30a05192d811e99f0ee79dd679f181197100133331","slot":"Shield","source":"https://poe2db.tw/us/The_Surrender","unique_id":124,"vaal_source":"https://vaal.tools/uniques/the_surrender/","version":"1.0.1","width":212},"unique:the-three-dragons:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheThreeDragons.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Three Dragons","parent_sha":"88b3e95cbfccd7372b649f994c17c251f541eaae2c897f737cc5d2709fe3b479","slot":"Helmet","source":"https://poe2db.tw/us/The_Three_Dragons","unique_id":76,"vaal_source":"https://vaal.tools/uniques/the_three_dragons/","version":"1.0.1","width":212},"unique:the-unleashed:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Endurfaedyr.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Unleashed","parent_sha":"bbcaf860230c3041e0e5f5a6bb693e028e35aec6b5f4587abfaedfbae484bd48","slot":"Body armour","source":"https://poe2db.tw/us/The_Unleashed","unique_id":411,"vaal_source":"https://vaal.tools/uniques/the_unleashed/","version":"1.0.1","width":212},"unique:the-vertex:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheVertex.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Vertex","parent_sha":"7d594441b8c15386f5536ed2be4b59792d9fa566855572bbc4999caeb345e439","slot":"Helmet","source":"https://poe2db.tw/us/The_Vertex","unique_id":75,"vaal_source":"https://vaal.tools/uniques/the_vertex/","version":"1.0.1","width":212},"unique:the-vile-knight:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheVileKnight.webp","ledger_entry":null,"mode":"historic_standalone","name":"The Vile Knight","parent_sha":"d6eba7e26f0e79b90f3ec4046de366b7fce54c113be712489fd4dc90aff35c04","slot":"Helmet","source":"https://poe2db.tw/us/The_Vile_Knight","unique_id":65,"vaal_source":"https://vaal.tools/uniques/the_vile_knight/","version":"1.0.1","width":212},"unique:threaded-light:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Foci/Uniques/ThreadedLight.webp","ledger_entry":null,"mode":"historic_standalone","name":"Threaded Light","parent_sha":"0a6fdf55535d5be3b327c59292a82821abe2fa33427c4d319cd02651c2bf9bc2","slot":"Focus","source":"https://poe2db.tw/us/Threaded_Light","unique_id":134,"vaal_source":"https://vaal.tools/uniques/threaded_light/","version":"1.0.1","width":212},"unique:thrillsteel:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/Thrillsteel.webp","ledger_entry":null,"mode":"historic_standalone","name":"Thrillsteel","parent_sha":"caefa7094edc6ab176172098969d08c2849ea957375ba1c053cbb154b5c74a6c","slot":"Helmet","source":"https://poe2db.tw/us/Thrillsteel","unique_id":46,"vaal_source":"https://vaal.tools/uniques/thrillsteel/","version":"1.0.1","width":212},"unique:thunderfist:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Thunderfist.webp","ledger_entry":null,"mode":"historic_standalone","name":"Thunderfist","parent_sha":"97b820e9c9f8c4dde0c484726d00e21d4dc7b26b8d848bf5427413d0e80bf1d6","slot":"Gloves","source":"https://poe2db.tw/us/Thunderfist","unique_id":378,"vaal_source":"https://vaal.tools/uniques/thunderfist/","version":"1.0.1","width":212},"unique:thunderstep:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/ThunderousSilence.webp","ledger_entry":null,"mode":"historic_standalone","name":"Thunderstep","parent_sha":"5bf9d148728f38d3c024443111080d4900b4b0a103fc11e6adf0b8f2b03d9a1a","slot":"Boots","source":"https://poe2db.tw/us/Thunderstep","unique_id":106,"vaal_source":"https://vaal.tools/uniques/thunderstep/","version":"1.0.1","width":212},"unique:tidebreaker:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/Tidebreaker.webp","ledger_entry":"p100-gear-unique-tidebreaker","mode":"approved_ledger_standalone","name":"Tidebreaker","parent_sha":"2f08cec2c0291a7dfed2c1491f5372a59bfadf01047ea8d42509c2de70e02e72","slot":"Two Hand Mace","source":"https://poe2db.tw/us/Tidebreaker","unique_id":334,"vaal_source":"https://vaal.tools/uniques/tidebreaker/","version":"1.0.1","width":212},"unique:titanrot-cataphract:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TitanrotCataphract.webp","ledger_entry":null,"mode":"historic_standalone","name":"Titanrot Cataphract","parent_sha":"5eaf289597983a186f4cbb284b5cced59a9eed1552d9dbee269556a22879ff52","slot":"Body armour","source":"https://poe2db.tw/us/Titanrot_Cataphract","unique_id":4,"vaal_source":"https://vaal.tools/uniques/titanrot_cataphract/","version":"1.0.1","width":212},"unique:trampletoe:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Trampletoe.webp","ledger_entry":null,"mode":"historic_standalone","name":"Trampletoe","parent_sha":"eb2505af38f23b71140742d447ae2f41a4b2b062f35fa07637c3cc00ec64daf9","slot":"Boots","source":"https://poe2db.tw/us/Trampletoe","unique_id":102,"vaal_source":"https://vaal.tools/uniques/trampletoe/","version":"1.0.1","width":212},"unique:treefingers:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Treefingers.webp","ledger_entry":"p100-gear-unique-treefingers","mode":"approved_ledger_standalone","name":"Treefingers","parent_sha":"2fa0b5f775618c3f21463e39f5955fcbb2a7d8ccaf62da2b1d1b0596377bc217","slot":"Gloves","source":"https://poe2db.tw/us/Treefingers","unique_id":77,"vaal_source":"https://vaal.tools/uniques/treefingers/","version":"1.0.1","width":212},"unique:trenchtimbre:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/Trenchtimbre.webp","ledger_entry":null,"mode":"historic_standalone","name":"Trenchtimbre","parent_sha":"107d1972e699ed7517e34a862a61e99dfaf67a8190b430fb504b95685d83887a","slot":"Mace","source":"https://poe2db.tw/us/Trenchtimbre","unique_id":194,"vaal_source":"https://vaal.tools/uniques/trenchtimbre/","version":"1.0.1","width":212},"unique:trephina:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/Trephina.webp","ledger_entry":null,"mode":"historic_standalone","name":"Trephina","parent_sha":"65cff55b970c83ff60f16781f9aa154cfb975b0d974929b6d644d94a9c7c3918","slot":"Mace","source":"https://poe2db.tw/us/Trephina","unique_id":198,"vaal_source":"https://vaal.tools/uniques/trephina/","version":"1.0.1","width":212},"unique:twisted-empyrean:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/SpiderVerisiumMaul.webp","ledger_entry":"p100-gear-unique-twisted-empyrean","mode":"approved_ledger_standalone","name":"Twisted Empyrean","parent_sha":"a90bd52a8344af4b97f10fbbe414f5d726df15d363d41794149d32b1aa049e7a","slot":"Two Hand Mace","source":"https://poe2db.tw/us/Twisted_Empyrean","unique_id":434,"vaal_source":"https://vaal.tools/uniques/twisted_empyrean/","version":"1.0.1","width":212},"unique:tyranny-s-grip:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/ArmsLength.webp","ledger_entry":null,"mode":"historic_standalone","name":"Tyranny's Grip","parent_sha":"42a1bc76f2c3500f874efb1d4ca0f1cd8ea602139c5b729b27267ab3d862683a","slot":"Spear","source":"https://poe2db.tw/us/Tyrannys_Grip","unique_id":337,"vaal_source":"https://vaal.tools/uniques/tyranny_s_grip/","version":"1.0.1","width":108},"unique:valako-s-vice:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/ValakosVice.webp","ledger_entry":null,"mode":"historic_standalone","name":"Valako's Vice","parent_sha":"d903febce32d3c413597c0abc125feb2ddc2f5776ead52a2ac02948c4cedcc09","slot":"Gloves","source":"https://poe2db.tw/us/Valakos_Vice","unique_id":308,"vaal_source":"https://vaal.tools/uniques/valako_s_vice/","version":"1.0.1","width":212},"unique:veil-of-the-night:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/VeilOfTheNight.webp","ledger_entry":null,"mode":"historic_standalone","name":"Veil of the Night","parent_sha":"2468bdc9f7e10a23f159b23600b037e7e4f52fc4b8f4be83aaa88e960e500141","slot":"Helmet","source":"https://poe2db.tw/us/Veil_of_the_Night","unique_id":69,"vaal_source":"https://vaal.tools/uniques/veil_of_the_night/","version":"1.0.1","width":212},"unique:vestige-of-darkness:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CrownOfTheWendigo.webp","ledger_entry":null,"mode":"historic_standalone","name":"Vestige of Darkness","parent_sha":"0acb833562983a5d6a9ab7bae9e0fe4c7df0dbfbd3a11d4be40b065b61e40ad2","slot":"Helmet","source":"https://poe2db.tw/us/Vestige_of_Darkness","unique_id":415,"vaal_source":"https://vaal.tools/uniques/vestige_of_darkness/","version":"1.0.1","width":212},"unique:vis-mortis:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/VisMortis.webp","ledger_entry":null,"mode":"historic_standalone","name":"Vis Mortis","parent_sha":"143a60f000e3bf9fff058203e2c3e342fc6cd5b6a762ffaf977cd17a51978cfa","slot":"Body armour","source":"https://poe2db.tw/us/Vis_Mortis","unique_id":295,"vaal_source":"https://vaal.tools/uniques/vis_mortis/","version":"1.0.1","width":212},"unique:visage-of-ayah:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/VisageOfAyah.webp","ledger_entry":null,"mode":"historic_standalone","name":"Visage of Ayah","parent_sha":"ed4d84d7981cae8b06fabd31e0c5cceaab8745d419d84e507e694dd6bcd7d7dc","slot":"Helmet","source":"https://poe2db.tw/us/Visage_of_Ayah","unique_id":57,"vaal_source":"https://vaal.tools/uniques/visage_of_ayah/","version":"1.0.1","width":212},"unique:voll-s-protector:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/VollsProtector.webp","ledger_entry":null,"mode":"historic_standalone","name":"Voll's Protector","parent_sha":"c55c5c81a76931b2e43b8e3e314b778ac6b944ae8b937a697668677f50b3af85","slot":"Body armour","source":"https://poe2db.tw/us/Volls_Protector","unique_id":35,"vaal_source":"https://vaal.tools/uniques/voll_s_protector/","version":"1.0.1","width":212},"unique:waistgate:regular":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Waistgate.webp","ledger_entry":null,"mode":"historic_standalone","name":"Waistgate","parent_sha":"8e00639027263815d4328bc18a8b523c4a036e8c528205b6a7b3523543a78a19","slot":"Belt","source":"https://poe2db.tw/us/Waistgate","unique_id":279,"vaal_source":"https://vaal.tools/uniques/waistgate/","version":"1.0.1","width":212},"unique:wake-of-destruction:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/WakeOfDestruction.webp","ledger_entry":null,"mode":"historic_standalone","name":"Wake of Destruction","parent_sha":"ee4527e5c3e5f841733f5196b15d479bf9b10c949c6d8274120284277a23c0c2","slot":"Boots","source":"https://poe2db.tw/us/Wake_of_Destruction","unique_id":116,"vaal_source":"https://vaal.tools/uniques/wake_of_destruction/","version":"1.0.1","width":212},"unique:wandering-reliquary:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/WanderingReliquary.webp","ledger_entry":null,"mode":"historic_standalone","name":"Wandering Reliquary","parent_sha":"9c0f3160f6e3a4394a6bf533d37146cd8a325a9152f2c94b193dfc79f81ce4a8","slot":"Body armour","source":"https://poe2db.tw/us/Wandering_Reliquary","unique_id":5,"vaal_source":"https://vaal.tools/uniques/wandering_reliquary/","version":"1.0.1","width":212},"unique:wanderlust:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Wanderlust.webp","ledger_entry":null,"mode":"historic_standalone","name":"Wanderlust","parent_sha":"360049e7906f5f8f112bdf4b6bdd7085d60b4b1205f32c35847c4171e0b95bd5","slot":"Boots","source":"https://poe2db.tw/us/Wanderlust","unique_id":109,"vaal_source":"https://vaal.tools/uniques/wanderlust/","version":"1.0.1","width":212},"unique:waveshaper:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Waveshaper.webp","ledger_entry":null,"mode":"historic_standalone","name":"Waveshaper","parent_sha":"202b3ba23d2e6afbb61072bd122c8a7659612c3b4d668e982f23594055468734","slot":"Body armour","source":"https://poe2db.tw/us/Waveshaper","unique_id":286,"vaal_source":"https://vaal.tools/uniques/waveshaper/","version":"1.0.1","width":212},"unique:widow-s-reign:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/WidowsReign.webp","ledger_entry":null,"mode":"historic_standalone","name":"Widow's Reign","parent_sha":"40206c55d15a0b62840f7f72ac9d781ff71866c0b3d2900ecb658bd8d99d5d46","slot":"Body armour","source":"https://poe2db.tw/us/Widows_Reign","unique_id":293,"vaal_source":"https://vaal.tools/uniques/widow_s_reign/","version":"1.0.1","width":212},"unique:widowhail:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/Widowhail.webp","ledger_entry":null,"mode":"historic_standalone","name":"Widowhail","parent_sha":"4cb2680a24581462c57085b1b751fc56934d4392894a73edf996698b24800d2a","slot":"Bow","source":"https://poe2db.tw/us/Widowhail","unique_id":214,"vaal_source":"https://vaal.tools/uniques/widowhail/","version":"1.0.1","width":212},"unique:window-to-paradise:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/WindowToParadise.webp","ledger_entry":null,"mode":"historic_standalone","name":"Window to Paradise","parent_sha":"308e7cb9f0fbc0567805d9c16d53937d1ff92e7777a4bdb1e03e0a2f6cefe05c","slot":"Shield","source":"https://poe2db.tw/us/Window_to_Paradise","unique_id":316,"vaal_source":"https://vaal.tools/uniques/window_to_paradise/","version":"1.0.1","width":212},"unique:windscream:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Windscream.webp","ledger_entry":null,"mode":"historic_standalone","name":"Windscream","parent_sha":"767acb799cf1f7acee6154fd17adb844b82f9fef47f1104e5e2ad9848bac8ac0","slot":"Boots","source":"https://poe2db.tw/us/Windscream","unique_id":112,"vaal_source":"https://vaal.tools/uniques/windscream/","version":"1.0.1","width":212},"unique:wings-of-caelyn:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/WingsOfCaelyn.webp","ledger_entry":null,"mode":"historic_standalone","name":"Wings of Caelyn","parent_sha":"52693423a5d65708a27a9e723b58a44dc5fbb23235555c87a4f2b0d5d6d9f41c","slot":"Helmet","source":"https://poe2db.tw/us/Wings_of_Caelyn","unique_id":43,"vaal_source":"https://vaal.tools/uniques/wings_of_caelyn/","version":"1.0.1","width":212},"unique:wondertrap:regular":{"height":212,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Wondertrap.webp","ledger_entry":null,"mode":"historic_standalone","name":"Wondertrap","parent_sha":"49a7b6749ef9112d50d317c4e9d9eb91b019088cbba1c12d344439762df83e7c","slot":"Boots","source":"https://poe2db.tw/us/Wondertrap","unique_id":111,"vaal_source":"https://vaal.tools/uniques/wondertrap/","version":"1.0.1","width":212},"unique:wulfsbane:regular":{"height":420,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Wulfsbane.webp","ledger_entry":null,"mode":"historic_standalone","name":"Wulfsbane","parent_sha":"ac74fa9c4fee35de0c861bd03ebb5a7faa0e85d49bc07bed8f3388bff0c60a52","slot":"Shield","source":"https://poe2db.tw/us/Wulfsbane","unique_id":120,"vaal_source":"https://vaal.tools/uniques/wulfsbane/","version":"1.0.1","width":212},"unique:yriel-s-fostering:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/YrielsFostering.webp","ledger_entry":null,"mode":"historic_standalone","name":"Yriel's Fostering","parent_sha":"201e5e0bb1c0557bc957216df62dde2c5ada51b0d2ba7d08278bcc0a0e2ba8f5","slot":"Body armour","source":"https://poe2db.tw/us/Yriels_Fostering","unique_id":283,"vaal_source":"https://vaal.tools/uniques/yriel_s_fostering/","version":"1.0.1","width":212},"unique:zerphi-s-serape:regular":{"height":316,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/ZerphisSerape.webp","ledger_entry":null,"mode":"historic_standalone","name":"Zerphi's Serape","parent_sha":"78e0e2a1bd615aebac9190c7873113bf2c4252536aba30c9f13a14f8f5da78d5","slot":"Body armour","source":"https://poe2db.tw/us/Zerphis_Serape","unique_id":282,"vaal_source":"https://vaal.tools/uniques/zerphi_s_serape/","version":"1.0.1","width":212}});
 const currentStandardUpgradeArtRefs=Object.freeze({"unique:ab-aeterno:runemastered":{"outcomes":["FourBootsStrDexInt1VerisiumUnique1"],"parent":"unique:ab-aeterno:regular","parent_base_ids":[2723],"recipe_source_sha":"50385e26e61ad697310b4056dd8ab9dbb5fa8b12971f997277671152725e00a3","upgrade_sha":"8433c9091f48aab85bd0888ac332747f33335dde368bec90190c319cb137f48a","variant":"runemastered"},"unique:alkem-eira:runemastered":{"outcomes":["FourShieldStrInt1VerisiumUnique1"],"parent":"unique:alkem-eira:regular","parent_base_ids":[2554],"recipe_source_sha":"cf62903f99a2eba8ba89d0558a47521ad0fa48df4fde1a39f9f5900278e6aea4","upgrade_sha":"a7da56807c6b6bea607f8214a0d34324d375b6420896b887c0e844c8c6f97529","variant":"runemastered"},"unique:amor-mandragora:runeforged":{"outcomes":["TalismanVerisium1"],"parent":"unique:amor-mandragora:regular","parent_base_ids":[2283],"recipe_source_sha":"be4faaf0efc6fc86c7bad47f0c73ce466692f8cbe35b16e124f2696f8ab1b091","upgrade_sha":"f00496fa82115a843ac26879446f19eac1954269a36447ac93624793972b9179","variant":"runeforged"},"unique:apep-s-supremacy:runemastered":{"outcomes":["FourFocus7VerisiumUnique1"],"parent":"unique:apep-s-supremacy:regular","parent_base_ids":[2584],"recipe_source_sha":"3698f30489d5a7994436cb586670b34584ff9d2714339cff8fa7f6fa6f588304","upgrade_sha":"752d5d8cc811fef8745b9c71411868cce0e5d1e6d98db474e998a9a90f449261","variant":"runemastered"},"unique:apron-of-emiran:runemastered":{"outcomes":["FourBodyDexInt1VerisiumUnique1"],"parent":"unique:apron-of-emiran:regular","parent_base_ids":[2371],"recipe_source_sha":"cbf1011c1d36108053a3ea2dc103b626569725848a616bd4e568571e3fb85558","upgrade_sha":"d8b981fd5ef6443acf158191dc109e157dcd52994332bba9483fec6e34f751e0","variant":"runemastered"},"unique:arvil-s-wheel:runemastered":{"outcomes":["FourShieldStrDex1VerisiumUnique1"],"parent":"unique:arvil-s-wheel:regular","parent_base_ids":[2543],"recipe_source_sha":"c81bd903cc4f429eb26fd170a1afdbf12e74c1b663a533ca7b2bfeb306c0be71","upgrade_sha":"d9c39b24c85b855250c3248eb663218c2adfac34fdda894459403568196770ce","variant":"runemastered"},"unique:ashrend:runemastered":{"outcomes":["FourBodyDex3VerisiumUnique1"],"parent":"unique:ashrend:regular","parent_base_ids":[2313],"recipe_source_sha":"28cd439f1be98643b9f1756c809e8c974c83779538fd66e31d5bcdee21f48c94","upgrade_sha":"8a25640fbee6154cd5b95a9748e028fe9082fc36a720534e3f153824ed83eb26","variant":"runemastered"},"unique:atsak-s-sight:runemastered":{"outcomes":["FourHelmetDexInt4VerisiumUnique1"],"parent":"unique:atsak-s-sight:regular","parent_base_ids":[2438],"recipe_source_sha":"24f57b24267926928e79bae9c603ddff0d6ca44e58bd7506e091c39714f19fb9","upgrade_sha":"197aaa4408140ff3adcafb314bdeb7e4edcc84f54cf61417b34ef02d736acee8","variant":"runemastered"},"unique:atziri-s-acuity:runemastered":{"outcomes":["FourGlovesStr5VerisiumUnique1"],"parent":"unique:atziri-s-acuity:regular","parent_base_ids":[2447],"recipe_source_sha":"f4c67bdbbdf8a5a878dcaf064f4a5a899c7ca85a2f9afb222b3736207dac9eb3","upgrade_sha":"7657f30875698adb945357bf13fce98c1f002951d5f9f0d7de437f9895829ffb","variant":"runemastered"},"unique:atziri-s-disdain:runemastered":{"outcomes":["FourHelmetInt6VerisiumUnique1"],"parent":"unique:atziri-s-disdain:regular","parent_base_ids":[2411],"recipe_source_sha":"0d5242900395b3396713550cf677f97deab8ea131ae517d1b553c3739ebcd408","upgrade_sha":"fac945046cc999e0080a3dd1ab65a6f851d1dfaf7499739c049e3ba214b35f7e","variant":"runemastered"},"unique:atziri-s-splendour:runemastered":{"outcomes":["FourBodyStrDexInt2VerisiumUnique1"],"parent":"unique:atziri-s-splendour:regular","parent_base_ids":[2710],"recipe_source_sha":"784801b90f64de41a465038c0bd109a0bba1f5b39f6636f91efa160b5bcb4044","upgrade_sha":"01f024f057980f795baf8f8f66b255377f9ea526114301fc3f386bedd64a60d3","variant":"runemastered"},"unique:atziri-s-step:runemastered":{"outcomes":["FourBootsDex2EndgameVerisiumUnique1"],"parent":"unique:atziri-s-step:regular","parent_base_ids":[3045],"recipe_source_sha":"6d2672bb87bd2a7c1b589888a32932002975416885f1bf30eeb0f3fd084c9473","upgrade_sha":"0513ba790cff2feb79bc71448c22ed610c413af0443481e15f1e93464dbdb381","variant":"runemastered"},"unique:aurseize:runemastered":{"outcomes":["FourGlovesStrDex2VerisiumUnique1"],"parent":"unique:aurseize:regular","parent_base_ids":[2468],"recipe_source_sha":"899e888787a3f101110034b4c55341152b89aab22ccf1ed358e31a6252799c1a","upgrade_sha":"258978a9f64c2dc3fc108a16fa442e04d79ede2a1a1669c744d80454e2cf8964","variant":"runemastered"},"unique:belly-of-the-beast:runemastered":{"outcomes":["FourBodyStrDex5VerisiumUnique1"],"parent":"unique:belly-of-the-beast:regular","parent_base_ids":[2345],"recipe_source_sha":"ad77dc1628f42a3d62febd184e73a5b23698a6efe40a988c7675e628d3101200","upgrade_sha":"2f1de4c6721780db8cfc2530fc379e420adb54b7b40627d65355d24ae6cc8d20","variant":"runemastered"},"unique:birth-of-fury:runemastered":{"outcomes":["FourBootsStr5VerisiumUnique1"],"parent":"unique:birth-of-fury:regular","parent_base_ids":[2490],"recipe_source_sha":"c9a618345bc9aad844ab57d627c8f16434f715368f843ef9e31a45dd0d22152c","upgrade_sha":"3d5598587cc288139b6d1952e3f9b45e83bcc707fe68e9807c43c5f58551223e","variant":"runemastered"},"unique:bitterbloom:runemastered":{"outcomes":["FourBodyInt2VerisiumUnique1"],"parent":"unique:bitterbloom:regular","parent_base_ids":[2327],"recipe_source_sha":"1ab29bab2f98abf80df0408d2a7ec3cbe6b51ca6dc30d5817ec09ee20a7f12b1","upgrade_sha":"b5056bd61997f825b55c8ce5a13b63b2a7f5bff5acd9ea2fdd6210bb4282bf19","variant":"runemastered"},"unique:black-sun-crest:runemastered":{"outcomes":["FourHelmetStr3VerisiumUnique1"],"parent":"unique:black-sun-crest:regular","parent_base_ids":[2386],"recipe_source_sha":"c672f74c7f326a5ab0131b76564440e1863f53b8f3f1f612e698eedcc002e0fe","upgrade_sha":"31a768e82d8fe71cf674bb3005f91063a7f500c681cd15ebeb17329026422dcc","variant":"runemastered"},"unique:blackbraid:runeforged":{"outcomes":["FourBodyStr2VerisiumUnique1"],"parent":"unique:blackbraid:regular","parent_base_ids":[2297],"recipe_source_sha":"b5b810abbf09ec2631e75ae1f3b25c667c895919920417675dddf00db371a9b0","upgrade_sha":"a4b2e987f45941405bc5426fa3b6655a59c7c26288821046d67209f510e73843","variant":"runeforged"},"unique:blood-price:runemastered":{"outcomes":["FourHelmetStr8VerisiumUnique1"],"parent":"unique:blood-price:regular","parent_base_ids":[2391],"recipe_source_sha":"a27d8c566ce2b5c223a03ed30f18f10a87cb78d595ea9a60700e895d2cf0d9c2","upgrade_sha":"bfc18cdd8356c9c959eaf1e93972a8f654dee6b60263fb6dd528eff4634bc31e","variant":"runemastered"},"unique:bloodbarrier:runemastered":{"outcomes":["FourShieldDex4VerisiumUnique1"],"parent":"unique:bloodbarrier:regular","parent_base_ids":[2568],"recipe_source_sha":"d6b3391e040015e7b603730c4da746e00c16b5100aa5ce06bb8e4e4938038d2c","upgrade_sha":"6e08e6a600620aa555b852c7bb10bd955f9cd3691e200251e41783e3136a75f3","variant":"runemastered"},"unique:bones-of-ullr:runemastered":{"outcomes":["FourBootsInt3VerisiumUnique1"],"parent":"unique:bones-of-ullr:regular","parent_base_ids":[2505],"recipe_source_sha":"974cc6194ec8da1aa52f3cabf20832addb806028374ea746c01b1bd4b38abc07","upgrade_sha":"986fbd4b3ff20d57978c0ce78d087ff96038a0c116fa9dabe2c87b96fd459185","variant":"runemastered"},"unique:brain-rattler:runeforged":{"outcomes":["FourTwoHandMaceVerisium4a"],"parent":"unique:brain-rattler:regular","parent_base_ids":[2088],"recipe_source_sha":"bda97207c3eab6cd60cd673110b4789498b99fcdb113ce1419bb735ff001fba0","upgrade_sha":"7f2cc31cc4ec32ba29976832702d5a8c406b1f6ff2ee330b58c7c75735e0a04c","variant":"runeforged"},"unique:brain-rattler:runemastered":{"outcomes":["FourTwoHandMaceVerisium4b"],"parent":"unique:brain-rattler:regular","parent_base_ids":[2088],"recipe_source_sha":"bda97207c3eab6cd60cd673110b4789498b99fcdb113ce1419bb735ff001fba0","upgrade_sha":"8f940aacae3058c78e4065ff7ed7a8f6aa2350d226f15f464defca195ff93741","variant":"runemastered"},"unique:bramblejack:runemastered":{"outcomes":["FourBodyStr1VerisiumUnique1"],"parent":"unique:bramblejack:regular","parent_base_ids":[2296],"recipe_source_sha":"4f93b781a5ccc1aa1fe5691adbd1df124bc8dc8da67a42ba7cd5be1caec99d79","upgrade_sha":"ba8fbd2ad37b14041b595e30ce0bad251731f8fac196b9868955f4eb4d8b5999","variant":"runemastered"},"unique:briarpatch:runemastered":{"outcomes":["FourBootsDex2VerisiumUnique1"],"parent":"unique:briarpatch:regular","parent_base_ids":[2495],"recipe_source_sha":"1e8d6854601c41fed0711c280d1df57405df99d7ca014ebd7b2bbd9a201b5213","upgrade_sha":"6522418d052754ed1d8c280740fdaa98e1af6e1abe60efeb390b60512f17e6ee","variant":"runemastered"},"unique:briskwrap:runemastered":{"outcomes":["FourBodyDex5VerisiumUnique1"],"parent":"unique:briskwrap:regular","parent_base_ids":[2315],"recipe_source_sha":"a1282205e2d459592dbe7e299d40d0bc7e6326fd42eb491d0a981a2245d2c37b","upgrade_sha":"9f3ce0d1533a453a13f71cbdd35593986bf6c7008bcfe645cb5fd6f94c13ea67","variant":"runemastered"},"unique:bristleboar:runemastered":{"outcomes":["FourBodyDex1VerisiumUnique1"],"parent":"unique:bristleboar:regular","parent_base_ids":[2311],"recipe_source_sha":"fdc7d5d265dfe7aef3b5daa6a73fef55e899767093cb8532316bde4d4fb137fd","upgrade_sha":"0ed115bda2e50ac55af6b11add5a0c0c9ec6750e2a3b54a35a6f47804e73ccab","variant":"runemastered"},"unique:bronzebeard:runemastered":{"outcomes":["FourHelmetStrInt2VerisiumUnique1"],"parent":"unique:bronzebeard:regular","parent_base_ids":[2427],"recipe_source_sha":"a9532b689ef616e35e6d49d95934fcbc6eb28f9ca682a4c03ac2c72775c1ae54","upgrade_sha":"b4416db56a1594dec561da14585d1b9467284de9e0f84aa1cc68821bc884c8df","variant":"runemastered"},"unique:brutus-lead-sprinkler:runeforged":{"outcomes":["FourOneHandMaceVerisium9"],"parent":"unique:brutus-lead-sprinkler:regular","parent_base_ids":[2073],"recipe_source_sha":"082f47dda065ad37e0e044996676ea8ceeeb6539df68bd4556972802eaccc16e","upgrade_sha":"bc90a7f53f024f2dbf37ec88061ad96716500dd6795d87ab7ec1369f1ad665e1","variant":"runeforged"},"unique:brynhand-s-mark:runeforged":{"outcomes":["FourOneHandMaceVerisium1a"],"parent":"unique:brynhand-s-mark:regular","parent_base_ids":[2065],"recipe_source_sha":"02d23ad771a5863379b07b55c7d953be49099eb6101cc78e3c8604b085d9c52f","upgrade_sha":"3d093710b30e3d9245af8505108e13b11504e5951a16ceda854d934cbccbd5db","variant":"runeforged"},"unique:brynhand-s-mark:runemastered":{"outcomes":["FourOneHandMaceVerisium1b"],"parent":"unique:brynhand-s-mark:regular","parent_base_ids":[2065],"recipe_source_sha":"02d23ad771a5863379b07b55c7d953be49099eb6101cc78e3c8604b085d9c52f","upgrade_sha":"7f586a2fd0973f74d4ecff83968bee4192e5574f31bbf6acfccdb54503045355","variant":"runemastered"},"unique:bushwhack:runemastered":{"outcomes":["FourBootsDex5VerisiumUnique1"],"parent":"unique:bushwhack:regular","parent_base_ids":[2498],"recipe_source_sha":"1ce384ad7f113683e786be3bb520e66ce01044bda34b059e2760809e3bc0c6f8","upgrade_sha":"ff76a5cce2580db9209d7748025ba5ee697c49f2bd24acfbd9dcaae50f001168","variant":"runemastered"},"unique:calgyra-s-arc:runemastered":{"outcomes":["FourShieldDex11VerisiumUnique1"],"parent":"unique:calgyra-s-arc:regular","parent_base_ids":[2575],"recipe_source_sha":"d50d7e6d4fd868b6a34c98b5b4d9a9a29df49e4d3a6e3dc818610bdb03c3a406","upgrade_sha":"f2b561722395e50fb1faeacc053fc9c8d220d45b462f73cc09469015e9fc265d","variant":"runemastered"},"unique:candlemaker:runemastered":{"outcomes":["FourGlovesInt2VerisiumUnique1"],"parent":"unique:candlemaker:regular","parent_base_ids":[2460],"recipe_source_sha":"2a24521d758dd74e2347b78661905a552ddcd0b848494efd4f2a9d18e5dfa4db","upgrade_sha":"9983a8fbad5f3c4cb7d4fedbe9bc0e0b6b275251a01632e9d7e47e6f2d8db429","variant":"runemastered"},"unique:carrion-call:runemastered":{"outcomes":["FourFocus4VerisiumUnique1"],"parent":"unique:carrion-call:regular","parent_base_ids":[2581],"recipe_source_sha":"f740fba6937e770705ff371f9bc35b23d0b8e6c0ee4f0440334c04fd5d4ac14d","upgrade_sha":"93faafe44481ff8166d7ac45430d42e1eeab3379396ea3e9fd1e1a3af1225016","variant":"runemastered"},"unique:chainsting:runeforged":{"outcomes":["FourSpearVerisium3"],"parent":"unique:chainsting:regular","parent_base_ids":[2100],"recipe_source_sha":"74c9a98dfc05606e966342ba747744788fdcf0b2ed624dea783ee2646baa153f","upgrade_sha":"9122dc09558ee69d01f8d10c29c0cbd2a8e8d488348451a16f268d03f26bbb15","variant":"runeforged"},"unique:chernobog-s-pillar:runemastered":{"outcomes":["FourShieldStr13VerisiumUnique1"],"parent":"unique:chernobog-s-pillar:regular","parent_base_ids":[2542],"recipe_source_sha":"0560c56bcfd2ccf7428cf46cd8fc2b806d45536bb84a2132b8b99b9048d5ef02","upgrade_sha":"60119bc4d39955e5124bdebe88c2d3d26aeaa11011705efd62fdf16af144e083","variant":"runemastered"},"unique:chober-chaber:runeforged":{"outcomes":["FourTwoHandMaceVerisium7"],"parent":"unique:chober-chaber:regular","parent_base_ids":[2091],"recipe_source_sha":"613e4c9b7ef9e26c15e343cf057ab1201bc1542241f183e3ab088ea808a6f454","upgrade_sha":"fab567edb29e22d08e6209bfb57043632bee780e2e955e8c59ee9225180ace11","variant":"runeforged"},"unique:cloak-of-defiance:runemastered":{"outcomes":["FourBodyInt13VerisiumUnique1"],"parent":"unique:cloak-of-defiance:regular","parent_base_ids":[2338],"recipe_source_sha":"db5ee4a8a545057795f762a9c274877a2ad2a8813d7f9a7d05580243dc2b8880","upgrade_sha":"1526de504b8c3cdff5709bb3831447bc87cb46ae1198f6feadba84c09b0d69c9","variant":"runemastered"},"unique:cloak-of-flame:runemastered":{"outcomes":["FourBodyInt5VerisiumUnique1"],"parent":"unique:cloak-of-flame:regular","parent_base_ids":[2330],"recipe_source_sha":"784b5c22876556be5b00d8240c0248f5906f235dfea0cbc4554219e5c145bc27","upgrade_sha":"0d7ef93196324266ded3f6b7d0fa856a63ce8b1c97f0c48fd2a2e403fc20e908","variant":"runemastered"},"unique:coat-of-red:runemastered":{"outcomes":["FourBodyStrDex1VerisiumUnique1"],"parent":"unique:coat-of-red:regular","parent_base_ids":[2341],"recipe_source_sha":"7149512b7ab1960d0b6f05287c9499f0796e59b88c45e7e85fe459d298274058","upgrade_sha":"8fa0da6da63c21f35719853f852e5c75fff84246661e826622766149993d7819","variant":"runemastered"},"unique:constricting-command:runemastered":{"outcomes":["FourHelmetDex6VerisiumUnique1"],"parent":"unique:constricting-command:regular","parent_base_ids":[2400],"recipe_source_sha":"1c86316e5ef220b11395ee555c5622a5dcf1aa3a44df4851744851509f428dd9","upgrade_sha":"854aa1a2b3e584fdd54afc05349ce1142c1c25fb1f6dab6378104e392aac185a","variant":"runemastered"},"unique:cornathaum:runemastered":{"outcomes":["FourHelmetStrInt5VerisiumUnique1"],"parent":"unique:cornathaum:regular","parent_base_ids":[2430],"recipe_source_sha":"8ae4d2901c6bd3e52c0184c7d98d056c0f3a5c1916fc87a6fbdafacba4c5bc95","upgrade_sha":"94e22a46870b1181884b8ef3cb21f9535a1684040755abb412239593ae37ea2a","variant":"runemastered"},"unique:corona-of-the-red-sun:runemastered":{"outcomes":["FourHelmetStr6VerisiumUnique1"],"parent":"unique:corona-of-the-red-sun:regular","parent_base_ids":[2389],"recipe_source_sha":"86c4ec7e5f4ee9d097bff583ef75196e45b95a4040a200fd54c65981e066bc8a","upgrade_sha":"8a149aa4dfffa8bef97339903b5e3d6f4ee1b3df4d625af9a401a493fad38e34","variant":"runemastered"},"unique:corpsewade:runemastered":{"outcomes":["FourBootsStr2VerisiumUnique1"],"parent":"unique:corpsewade:regular","parent_base_ids":[2487],"recipe_source_sha":"f2c4a50a7455c24effa013d23c3da9bf35c7c144d9da060a697dce4628098e2f","upgrade_sha":"fdbd45a4e7b5c7128109f72e3bd17757b0c92ac63d91062629ba4fd26736474c","variant":"runemastered"},"unique:cospri-s-will:runemastered":{"outcomes":["FourBodyDexInt13VerisiumUnique1"],"parent":"unique:cospri-s-will:regular","parent_base_ids":[2383],"recipe_source_sha":"2061bbda233d2d1508b86d006262fff02a884168e1bc5962ab8f707ad703eb00","upgrade_sha":"32945fb6643a5d0e3b78b2f8a7977ffddf489d64e74cb36c6e11090e7f97efac","variant":"runemastered"},"unique:couture-of-crimson:runemastered":{"outcomes":["FourBodyStrInt9VerisiumUnique1"],"parent":"unique:couture-of-crimson:regular","parent_base_ids":[2364],"recipe_source_sha":"b83e18dd6c3a9a23b23c86f1379ab5bcdb9a2bb4f3c0508212c0a2c63329b2a1","upgrade_sha":"9ad54e0bc427a5f8cee76116ad9c2ee7981079ecff7c847c25ef12b48a4c7dc3","variant":"runemastered"},"unique:crest-of-ardura:runemastered":{"outcomes":["FourShieldStrInt4VerisiumUnique1"],"parent":"unique:crest-of-ardura:regular","parent_base_ids":[2557],"recipe_source_sha":"dc319528168252d07e1e76bf434e71dbe4f59878e970b44a91a3abad2ea849a8","upgrade_sha":"712f53fc366ef61299b777e9c2dccec495960227ecedd9a26c07005c67cc66f1","variant":"runemastered"},"unique:crown-of-eyes:runemastered":{"outcomes":["FourHelmetInt7VerisiumUnique1"],"parent":"unique:crown-of-eyes:regular","parent_base_ids":[2412],"recipe_source_sha":"c2821b7caba1b942dde921d896f2086a93a87752300e51ceb152f4db7c396329","upgrade_sha":"2d5a21c886e587e5a9fe173536569ccddd04202199ba5b08a59bae3aa5998743","variant":"runemastered"},"unique:crown-of-the-pale-king:runemastered":{"outcomes":["FourHelmetStrInt3VerisiumUnique1"],"parent":"unique:crown-of-the-pale-king:regular","parent_base_ids":[2428],"recipe_source_sha":"83bb1aea5e047bd1939aaed82059228d5928d2e8addb25001aea4181a4cd1d8f","upgrade_sha":"0c46e8e8c37774c8346a447f4c93d756b764fc2e903bd1ea605e0a2264908f02","variant":"runemastered"},"unique:crown-of-the-victor:runemastered":{"outcomes":["FourHelmetStrInt1VerisiumUnique1"],"parent":"unique:crown-of-the-victor:regular","parent_base_ids":[2426],"recipe_source_sha":"e1e8fae2dd1d8bdf39f57cceccc2f026125da543ad31bb13df8b9e7872d15a8c","upgrade_sha":"3eaed387c681cc53db0a33eb4b44f5ea5f144d8cb6d6a3c9a1af40553e8ade7e","variant":"runemastered"},"unique:crown-of-thorns:runemastered":{"outcomes":["FourHelmetInt1VerisiumUnique1"],"parent":"unique:crown-of-thorns:regular","parent_base_ids":[2406],"recipe_source_sha":"9066ceda4977a1344eefc9c1f8b58bb03117d139751541403ab73d41f87ab90a","upgrade_sha":"537785a3f893fc15476cbbd30b5a879657b8e52a09ad98ff3c800147f8e6706f","variant":"runemastered"},"unique:daevata-s-wind:runeforged":{"outcomes":["FourSpearVerisium5"],"parent":"unique:daevata-s-wind:regular","parent_base_ids":[2102],"recipe_source_sha":"fd16bb7f16141d9d5e4bd02a6a02585c6e05fad7019abc7976bb689d32d289ed","upgrade_sha":"3dc2790326a6a45db154cc8728aadb874e1a7cc4212c492de3f7bba830fd4d41","variant":"runeforged"},"unique:darkray-vectors:runemastered":{"outcomes":["FourBootsStrDex2VerisiumUnique1"],"parent":"unique:darkray-vectors:regular","parent_base_ids":[2512],"recipe_source_sha":"62c1ccac63a99a0a810f38efba963fe87d8b8f7442c0818c19bbc9152153a317","upgrade_sha":"db09c76e954ca1e4f53a6696ebf3c48faafd34e185591708bd0a9a03489115d3","variant":"runemastered"},"unique:death-s-harp:runeforged":{"outcomes":["FourBowVerisium6"],"parent":"unique:death-s-harp:regular","parent_base_ids":[2224],"recipe_source_sha":"2dd219460c0068d6a45a998ec1286dd5e041eefb4c4eb9cef1373c2253617b08","upgrade_sha":"0af0b52477034831594fc47b8e3caaafd1674d7056a416adda2ecb58456bea8e","variant":"runeforged"},"unique:deathblow:runemastered":{"outcomes":["FourGlovesStrDex3VerisiumUnique1"],"parent":"unique:deathblow:regular","parent_base_ids":[2469],"recipe_source_sha":"d6ece0633af62bd000a3307e492873eff93112651dd3af80e64d693c4c819a4a","upgrade_sha":"4de0506ff8893f45cab50d6934e8c08d9c9c4321254ce899def2ab4eac716a90","variant":"runemastered"},"unique:deathrattle:runemastered":{"outcomes":["FourFocus1VerisiumUnique1"],"parent":"unique:deathrattle:regular","parent_base_ids":[2578],"recipe_source_sha":"bd95d73aebcad470db0163e2b253d00ee87dc4419379fc50b0c8f122d94a6c7c","upgrade_sha":"e0af8555c9cb15402a198c4a7dc77b7e8f71cf02e84772b2213124e84fe69a26","variant":"runemastered"},"unique:decree-of-acuity:runemastered":{"outcomes":["FourHelmetStrDexVerisiumUnique1"],"parent":"unique:decree-of-acuity:regular","parent_base_ids":[2425],"recipe_source_sha":"8f9430cc9b95c13fa84f9d609303998958aec4a435ecb818b3e9003e75d16ff3","upgrade_sha":"d412afc0e53337abc0190149538aa7f524dcf2935858f0d899823b0c6231d055","variant":"runemastered"},"unique:decree-of-flight:runemastered":{"outcomes":["FourBootsStrIntVerisiumUnique1"],"parent":"unique:decree-of-flight:regular","parent_base_ids":[2523],"recipe_source_sha":"b61fc465f9f3538541c9d40b1e33531c05a37d3b2a0a03a298054e7743347d0b","upgrade_sha":"f5c769b7a826242b0aae2dd82a5211c861a79609131abc251b35f9c914c37d91","variant":"runemastered"},"unique:decree-of-loyalty:runemastered":{"outcomes":["FourBodyStrIntUnique2VerisiumUnique1"],"parent":"unique:decree-of-loyalty:regular","parent_base_ids":[2370],"recipe_source_sha":"c309f1cc6fe278e883133813f68b2a9b91e8837afb1dddac20a6c8b3698224eb","upgrade_sha":"5b248bf484effbaad2a26f0163de5d44cf902a5896656d67ca2e542c733d93cb","variant":"runemastered"},"unique:deidbell:runemastered":{"outcomes":["FourHelmetStr5VerisiumUnique1"],"parent":"unique:deidbell:regular","parent_base_ids":[2388],"recipe_source_sha":"cf9c57070a7c22a558764e2b0cff5e18d013be661f72e8513a8d0ab17c83f41e","upgrade_sha":"18d72f61eec8b78eb57f82f8e8308239663f7813a9f08f86c90910e8b42b3abc","variant":"runemastered"},"unique:demon-stitcher:runemastered":{"outcomes":["FourGlovesInt5VerisiumUnique1"],"parent":"unique:demon-stitcher:regular","parent_base_ids":[2463],"recipe_source_sha":"ce37c334ca87846efda3bea283a7e138035ccbad86d9bc531a7c10bc5cca06ac","upgrade_sha":"f34c37336dcbe41f9cea5c9d2db4d883414a2e97b5209137f8b59918d0dddaed","variant":"runemastered"},"unique:dionadair:runemastered":{"outcomes":["FourShieldStr1VerisiumUnique1"],"parent":"unique:dionadair:regular","parent_base_ids":[2530],"recipe_source_sha":"6ecc15c306e4322194c56b419b458b2b9c4ff8eb52dd6f603d966a3e29069ce1","upgrade_sha":"b13f0f7c54a4e6d13e763c74119aff980b4c99e4a9594487aae58f3cc0e1024c","variant":"runemastered"},"unique:doedre-s-tenure:runemastered":{"outcomes":["FourGlovesInt3VerisiumUnique1"],"parent":"unique:doedre-s-tenure:regular","parent_base_ids":[2461],"recipe_source_sha":"b2d5863d1feb959ad12aa9e96d1e12a0f38a26db6965efaef8e98a32c67a125c","upgrade_sha":"0ae68577c462b22112c74e9faf9e10f7911bb58ae56c37d1fd0afa2519fff5f7","variant":"runemastered"},"unique:doomfletch:runeforged":{"outcomes":["FourBowVerisium5"],"parent":"unique:doomfletch:regular","parent_base_ids":[2223],"recipe_source_sha":"8926f8b93928b5a1cee9b4aebe6ba283b54a385758e1bc738f76d78d30591f8a","upgrade_sha":"cfd0058e2f4724fdda79942f121a3db52dde6ea6e79a49c2b379b5be7974fa67","variant":"runeforged"},"unique:doomgate:runemastered":{"outcomes":["FourShieldStr3VerisiumUnique1"],"parent":"unique:doomgate:regular","parent_base_ids":[2532],"recipe_source_sha":"ce78525195724ed8027df1cdcc614a364ad878ba33f82f835cfb59c2fc983f4d","upgrade_sha":"482aa4df9e512c4935cd37c73666bb5fca90ef7135eba3a35dc05d854595a273","variant":"runemastered"},"unique:double-vision:runeforged":{"outcomes":["FourCrossbowVerisium5a"],"parent":"unique:double-vision:regular","parent_base_ids":[2236],"recipe_source_sha":"7668822918688889a23eca3d471f4b4bf61f64b96d9d4abd74a7cc87d2194f85","upgrade_sha":"bcfca205d5d18aea09f6f6878d0bac916b359e8e0ee16a02db0ed9856466853a","variant":"runeforged"},"unique:double-vision:runemastered":{"outcomes":["FourCrossbowVerisium5b"],"parent":"unique:double-vision:regular","parent_base_ids":[2236],"recipe_source_sha":"7668822918688889a23eca3d471f4b4bf61f64b96d9d4abd74a7cc87d2194f85","upgrade_sha":"31a7f1de93f61b05628825ac3c95b0d7be353583978e1770cd41a55e0395312e","variant":"runemastered"},"unique:dreadfist:runemastered":{"outcomes":["FourGlovesStr4VerisiumUnique1"],"parent":"unique:dreadfist:regular","parent_base_ids":[2446],"recipe_source_sha":"5ed4820b1dcf8d6873426ecfde9913c5dfe055ac55e5f20e041d0e018eb2ab74","upgrade_sha":"f31c30eaffc4bdb282468c66c432aeb6dca0c0f2c113ab5317bfa3626083a504","variant":"runemastered"},"unique:duality:runemastered":{"outcomes":["FourQuarterstaffUnique1VerisiumUnique1","FourQuarterstaffUnique1VerisiumUnique2","FourQuarterstaffUnique1VerisiumUnique3"],"parent":"unique:duality:regular","parent_base_ids":[3663],"recipe_source_sha":"03c5fc41b19f85921e9b1f7d494a77898bb6701123847c82243835db239315c8","upgrade_sha":"8fb054fbfdbd25242f8daf76ef570fc4f60b9809e5f896b5966c56526dff126d","variant":"runemastered"},"unique:dunkelhalt:runemastered":{"outcomes":["FourShieldDex1VerisiumUnique1"],"parent":"unique:dunkelhalt:regular","parent_base_ids":[2565],"recipe_source_sha":"6687394516c3dc11003d9cd2fe73189fa442bd061946da1fb4510e8f56f1e378","upgrade_sha":"3688f29fa83f19aa033f9fa52f62750334ebc3d00083673350fccc67d3f88d65","variant":"runemastered"},"unique:dustbloom:runemastered":{"outcomes":["FourBodyDex6VerisiumUnique1"],"parent":"unique:dustbloom:regular","parent_base_ids":[2316],"recipe_source_sha":"e0f1bb845966774bff798899ed3b1947bedc79feb706c659b1f2bfbb6d63ff9d","upgrade_sha":"91f2a20dab06b36cb7067c48617459d6bf400d6ad57593d6ee71b01ee1b56cc6","variant":"runemastered"},"unique:effigy-of-cruelty:runemastered":{"outcomes":["FourFocus3VerisiumUnique1"],"parent":"unique:effigy-of-cruelty:regular","parent_base_ids":[2580],"recipe_source_sha":"a0dec1f4f4766038c7df26cd99b87e894d0dfd19ea061a2e01f62a6350f0a8c5","upgrade_sha":"020854dbc5bf18d56ceb45e4a7210fed42728cfbd8021f468579c5c354b9b24a","variant":"runemastered"},"unique:elevore:runemastered":{"outcomes":["FourHelmetDex5VerisiumUnique1"],"parent":"unique:elevore:regular","parent_base_ids":[2399],"recipe_source_sha":"41da1dd4bc462a9a4deaba07fb630440045c47633f9d0335682b5b69e1e16a5e","upgrade_sha":"4b67d96d46e36612c86ce02aa971b2d31c8f2916b87ba2826ce3cc7a41620d4c","variant":"runemastered"},"unique:empire-s-grasp:runemastered":{"outcomes":["FourGlovesStr7VerisiumUnique1"],"parent":"unique:empire-s-grasp:regular","parent_base_ids":[2449],"recipe_source_sha":"79a701d4ad55589542931c1b39832ffcb2dd77dbc7c9811b656a56fac33d3097","upgrade_sha":"235fb964254e4a0ca7dc995364e0b671a9f1f2f8158f66557c191598864c8f91","variant":"runemastered"},"unique:enfolding-dawn:runemastered":{"outcomes":["FourBodyStrInt1VerisiumUnique1"],"parent":"unique:enfolding-dawn:regular","parent_base_ids":[2356],"recipe_source_sha":"77cc324acec731feb9a371fd3f2b5826a65a45bb7ca36f8240ea74b4aa802e01","upgrade_sha":"d0fbfa161260a698abc9f3cb375ab8db316271727b5a760c3c81f618dc376be0","variant":"runemastered"},"unique:erian-s-cobble:runemastered":{"outcomes":["FourHelmetStrDex2VerisiumUnique1"],"parent":"unique:erian-s-cobble:regular","parent_base_ids":[2418],"recipe_source_sha":"47a6b2162f8391e209b49c57400f14099276a4dc9541b6dc0f1d6159f11c2cbc","upgrade_sha":"51620bb36b6b8b37cbc33dadffaca70ef5f0894197e7c138bcaa132454935189","variant":"runemastered"},"unique:essentia-sanguis:runemastered":{"outcomes":["FourGlovesDexInt5VerisiumUnique1"],"parent":"unique:essentia-sanguis:regular","parent_base_ids":[2484],"recipe_source_sha":"351d51d761c49d166991d8e1f8c73d6c149ebe994165bcef70a5ed4a40c8e0a6","upgrade_sha":"7601765ce3b3a6b33e59783366c788fd9a15730be4b7d87847c9635bea9c01a5","variant":"runemastered"},"unique:eventide-petals:runemastered":{"outcomes":["FourAmuletUnique1VerisiumUnique1","FourAmuletUnique1VerisiumUnique2","FourAmuletUnique1VerisiumUnique3"],"parent":"unique:eventide-petals:regular","parent_base_ids":[2613],"recipe_source_sha":"7860278da87ab77705bcfa713eca2982de99b8c4e1c7272fda1c904b9d3bbdfd","upgrade_sha":"4032882054840f71006c0ac7f468ca74a4363339b4c0f8de9ca43de5006799d3","variant":"runemastered"},"unique:eyes-of-the-runefather:runemastered":{"outcomes":["FourShieldStrDexUnique1VerisiumUnique1","FourShieldStrDexUnique1VerisiumUnique2","FourShieldStrDexUnique1VerisiumUnique3"],"parent":"unique:eyes-of-the-runefather:regular","parent_base_ids":[3074],"recipe_source_sha":"a283a222217892f1d02de1533031834753b40e771824ed6254433bed481ea53d","upgrade_sha":"49f8cc6d768ba23ed8580776eb99f42473da706ce139bc74b7c527913e46d5cb","variant":"runemastered"},"unique:ezomyte-peak:runemastered":{"outcomes":["FourHelmetStr2VerisiumUnique1"],"parent":"unique:ezomyte-peak:regular","parent_base_ids":[2385],"recipe_source_sha":"279c5480e90740e9b494aaa548cbdad0a233faffca3de8dd73b885f61f9b9319","upgrade_sha":"7643477f83fcc45609e12a9a469a7550900a595fe5a82bf9ecb4960703104ef5","variant":"runemastered"},"unique:facebreaker:runemastered":{"outcomes":["FourGlovesStr1VerisiumUnique1"],"parent":"unique:facebreaker:regular","parent_base_ids":[2443],"recipe_source_sha":"5e8d56a593884b6155e2b14c22984501ee302fd3b10dfa3674dca4e02798cdf5","upgrade_sha":"5fc91de2f49755fdd5c196e420c7acdf8a71b56d783c4b29d6258f78a25cfdf4","variant":"runemastered"},"unique:feathered-fortress:runemastered":{"outcomes":["FourShieldStrDex4VerisiumUnique1"],"parent":"unique:feathered-fortress:regular","parent_base_ids":[2546],"recipe_source_sha":"db9ea84df6d3aac46b5e9d2018f064c918c2da235179846a00be11b18c417e9f","upgrade_sha":"fb3e98a91ba953f76bc02f187ecbc3414fd6584ca8023752e7595102bed18900","variant":"runemastered"},"unique:forgotten-warden:runemastered":{"outcomes":["FourBodyDexIntUnique1VerisiumUnique1"],"parent":"unique:forgotten-warden:regular","parent_base_ids":[2989],"recipe_source_sha":"7336e2e03e2182274db81da644fe149276175e01fda4985e42d6d303277c7b0f","upgrade_sha":"747328a7a61107c01f5781d5bf6f3982088656f874ee36980c24a0ad7c51ede0","variant":"runemastered"},"unique:foxshade:runemastered":{"outcomes":["FourBodyDex2VerisiumUnique1"],"parent":"unique:foxshade:regular","parent_base_ids":[2312],"recipe_source_sha":"60515ce1f15669bd9ac145b66e1e665f4d1a6d44ddc5b1cafa74f158bd8950d5","upgrade_sha":"d64c50919529abf3b370996568d1785f58cb536bb7e2cf8fadcc8c1e0bf17de4","variant":"runemastered"},"unique:frostbreath:runeforged":{"outcomes":["FourOneHandMaceVerisium3"],"parent":"unique:frostbreath:regular","parent_base_ids":[2067],"recipe_source_sha":"da26042e6e50fc84c4bc3a61ce7acbd6eae499a6dbca15e3febf0249c22d0fb3","upgrade_sha":"1eb250b791d56e8a89d093e3c30971d81d9c9cf00bb9674e4626c9de3c6f6905","variant":"runeforged"},"unique:gamblesprint:runemastered":{"outcomes":["FourBootsDex3VerisiumUnique1"],"parent":"unique:gamblesprint:regular","parent_base_ids":[2496],"recipe_source_sha":"d83a117a2b692c3f29acb0d43ae08a3c4fd483b8c5e7305c0dd5fdecb1e09a69","upgrade_sha":"f8d8b08bf25cdc9fd344ba4f62fe20f9f3685599ed6460dca79f12bc0cb2b253","variant":"runemastered"},"unique:ghostmarch:runemastered":{"outcomes":["FourBootsDexInt2VerisiumUnique1"],"parent":"unique:ghostmarch:regular","parent_base_ids":[2525],"recipe_source_sha":"aa2339a8e577430857d0541d958712242f566b0c2267bf6b849c74d7af30946e","upgrade_sha":"340516b907994bd606fb7c33552ff4db311d11d6fd40fcf330c857ce1f8f689c","variant":"runemastered"},"unique:ghostwrithe:runemastered":{"outcomes":["FourBodyInt1VerisiumUnique1"],"parent":"unique:ghostwrithe:regular","parent_base_ids":[2326],"recipe_source_sha":"033842cbb4255849b374eefe6b9423ef491ef026ef09dbba534d59a7b2102fb9","upgrade_sha":"3cca12638079c974e5f853d64cccdb3af383d5488ef4c447f4f8664376f09757","variant":"runemastered"},"unique:glimpse-of-chaos:runemastered":{"outcomes":["FourHelmetDexInt5VerisiumUnique1"],"parent":"unique:glimpse-of-chaos:regular","parent_base_ids":[2439],"recipe_source_sha":"ba21f4e1eb834a8b0a913e24759b551e3b0c7265e73802d83150329f6c2a674c","upgrade_sha":"bc38ba54f29a6dbfaa3d543d81970635911ed1d30568a6373e89ddb783f6f457","variant":"runemastered"},"unique:gloamgown:runemastered":{"outcomes":["FourBodyInt9VerisiumUnique1"],"parent":"unique:gloamgown:regular","parent_base_ids":[2334],"recipe_source_sha":"1e18c05557da7d6807dec780e4aae18a8eecd53fe3ac1fc21534c2109eb69904","upgrade_sha":"a515f94223108ed2a129bba7bbbcf3a10d8f71cb7c8b67c2792c118481736361","variant":"runemastered"},"unique:gloomform:runemastered":{"outcomes":["FourBodyDexInt2VerisiumUnique1"],"parent":"unique:gloomform:regular","parent_base_ids":[2372],"recipe_source_sha":"07a306b84d000725d483d62dc01bcd600025685a17416f66ac7c2671596ba424","upgrade_sha":"4811d9a33fee15b4602baa86b0f82ea2580083e165e82b1ab5e12b3010179ac1","variant":"runemastered"},"unique:goldrim:runemastered":{"outcomes":["FourHelmetDex2VerisiumUnique1"],"parent":"unique:goldrim:regular","parent_base_ids":[2396],"recipe_source_sha":"2627f33784544f3df2828399aeef15ebaf6c052e056311ea502376b5902a19e9","upgrade_sha":"4d4a5bbd9023ac6c69bf638117925990e36f689a3fc07a9e3e95d42dde4d58c4","variant":"runemastered"},"unique:gravebind:runemastered":{"outcomes":["FourGlovesStrInt1VerisiumUnique1"],"parent":"unique:gravebind:regular","parent_base_ids":[2474],"recipe_source_sha":"dd67831867d36e29ba7642c20c2bedcca7a0f87a12ea2549bfc95f94bece5f29","upgrade_sha":"e839d0c872bf3dab71c357cf0fd12d9b1b6cd4e2d90bd94ddfef4b45c3074519","variant":"runemastered"},"unique:greed-s-embrace:runemastered":{"outcomes":["FourBodyStr8VerisiumUnique1"],"parent":"unique:greed-s-embrace:regular","parent_base_ids":[2303],"recipe_source_sha":"eec1ff0b00c73f9680a34c72b3f2e378348af3d56a41baa681ba981f6c132446","upgrade_sha":"2a924430a7a55bd59c44526e358cc15fc87d68b294545eb3172b944a9eb58037","variant":"runemastered"},"unique:greymake:runemastered":{"outcomes":["FourHelmetStrDex1VerisiumUnique1"],"parent":"unique:greymake:regular","parent_base_ids":[2417],"recipe_source_sha":"10266d4e60e72ce9f5a32f4cf974c7d8e6b4dd20a9c5ad15a30207855aa2627e","upgrade_sha":"70a19e087c15920bb012fa79e0e32aa6973f7b0eef4f247999dfa3ed393e935c","variant":"runemastered"},"unique:grip-of-winter:runemastered":{"outcomes":["FourGlovesDex2VerisiumUnique1"],"parent":"unique:grip-of-winter:regular","parent_base_ids":[2452],"recipe_source_sha":"16979d61fb19fcdd7471e05b84dd41c39e393be94681472473158357080b52ee","upgrade_sha":"bb3b9ed3e845e0aa8b3b93bb98af3ac7bf7452f3b6aa7fa11e4f60887c6b57e4","variant":"runemastered"},"unique:hand-of-wisdom-and-action:runemastered":{"outcomes":["FourGlovesDexInt3VerisiumUnique1"],"parent":"unique:hand-of-wisdom-and-action:regular","parent_base_ids":[2482],"recipe_source_sha":"286efc54c70d1887699de9eaaab812bef448322389ae231046b9d343df588d5f","upgrade_sha":"504a0ef50d466f1f8db77c9095c86c65141c535199de71889a0115fca7941974","variant":"runemastered"},"unique:hateforge:runemastered":{"outcomes":["FourGlovesStr5VerisiumUnique1"],"parent":"unique:hateforge:regular","parent_base_ids":[2447],"recipe_source_sha":"e00bb6547c6107efa2f62344ed191d85666494df43852f3adfb712b1be44b420","upgrade_sha":"2c933be6a52952ce975afbd3718e37eb5d2bbcbce15d86f72f44dad5893586fe","variant":"runemastered"},"unique:heatshiver:runemastered":{"outcomes":["FourHelmetDex9VerisiumUnique1"],"parent":"unique:heatshiver:regular","parent_base_ids":[2403],"recipe_source_sha":"19811a03bea30d5531046c4fb06198dc5910e95eab2b0f05a6b65a37f3df37d2","upgrade_sha":"8a27576a5f075c7d4f85a2bd9148ac2e7701be5b5daa1f96f17bde60665725f3","variant":"runemastered"},"unique:hoghunt:runeforged":{"outcomes":["FourTwoHandMaceVerisium1a"],"parent":"unique:hoghunt:regular","parent_base_ids":[2085],"recipe_source_sha":"7465e6c2406a2ff33d0922607b10d3eb30c324180c8a16813d2106299f5315ad","upgrade_sha":"c19fcfca7f32fa3c34a0b2ba316f94779232e480245383cc7c70d7d90531f615","variant":"runeforged"},"unique:hoghunt:runemastered":{"outcomes":["FourTwoHandMaceVerisium1b"],"parent":"unique:hoghunt:regular","parent_base_ids":[2085],"recipe_source_sha":"7465e6c2406a2ff33d0922607b10d3eb30c324180c8a16813d2106299f5315ad","upgrade_sha":"9b4544aceab8cf8a276176bfbe473898f705ddb654d2dfec865d2f349f8c277e","variant":"runemastered"},"unique:horns-of-bynden:runemastered":{"outcomes":["FourHelmetStr1VerisiumUnique1"],"parent":"unique:horns-of-bynden:regular","parent_base_ids":[2384],"recipe_source_sha":"be1456f98a79414aac5a2bc29fb82dde3d9073f303193271fe87bb24cb70dc7e","upgrade_sha":"c6ac676ab52e14b1d18c60e00825168fc6f85452f0809eb266ba91a7d070bd50","variant":"runemastered"},"unique:hyrri-s-ire:runemastered":{"outcomes":["FourBodyDex15VerisiumUnique1"],"parent":"unique:hyrri-s-ire:regular","parent_base_ids":[2325],"recipe_source_sha":"3c0bc2d15d8f7b6d1986e76675bea73b2e284e965a6e6fe633ed7a5fce857503","upgrade_sha":"53a5bec9137cbfb67e3348c157c5dda36cf3e550e078905eb084bbf315e579b1","variant":"runemastered"},"unique:hysseg-s-claw:runeforged":{"outcomes":["TalismanVerisium4a"],"parent":"unique:hysseg-s-claw:regular","parent_base_ids":[2286],"recipe_source_sha":"519e25f6da0d3e4dd3bf0a8af38428948b94352414fc10821496621a65385863","upgrade_sha":"268fbc03e82a292810bb502a4f077024014527efb3df5ac66b1d90c262238029","variant":"runeforged"},"unique:hysseg-s-claw:runemastered":{"outcomes":["TalismanVerisium4b"],"parent":"unique:hysseg-s-claw:regular","parent_base_ids":[2286],"recipe_source_sha":"519e25f6da0d3e4dd3bf0a8af38428948b94352414fc10821496621a65385863","upgrade_sha":"edf44008e502a791055ca0c10193512bdbf35a6e43d89b079c16d8be3383f46d","variant":"runemastered"},"unique:icetomb:runemastered":{"outcomes":["FourBodyStrInt3VerisiumUnique1"],"parent":"unique:icetomb:regular","parent_base_ids":[2358],"recipe_source_sha":"389134d892eb8332ee43484ba73dbfcf90df43832279f054402f19c7c03be462","upgrade_sha":"601f7e74bfb1c07602b7db1c7ad5c6d67ab515dd5bd5c1b5dc68088366ac2b54","variant":"runemastered"},"unique:idle-hands:runemastered":{"outcomes":["FourGlovesDex4VerisiumUnique1"],"parent":"unique:idle-hands:regular","parent_base_ids":[2454],"recipe_source_sha":"3594ccd90d384d455d8c44aa356c4e19dceaa7098279d29c05f2490cf95fdb33","upgrade_sha":"3ac39849d7e3b25c7a36d69d14e6b294227720b17509e7f9473cf40064d80f77","variant":"runemastered"},"unique:indigon:runemastered":{"outcomes":["FourHelmetInt11VerisiumUnique1"],"parent":"unique:indigon:regular","parent_base_ids":[2416],"recipe_source_sha":"a8fc48be376c425f6ba6eff26be8e13af5e6ca69e9c9de5b379c5a1ee5c115e5","upgrade_sha":"79316bf77c998041ef11217e1605ed2df28f8665c48753b219cb7aeaeff1a6f2","variant":"runemastered"},"unique:innsmouth:runemastered":{"outcomes":["FourHelmetDex1VerisiumUnique1"],"parent":"unique:innsmouth:regular","parent_base_ids":[2395],"recipe_source_sha":"126974d2ca18dc69023047b82d06438742bf5e6ace77bf5f2e59b0ec58158b0f","upgrade_sha":"654336c967bcc2768c0bbafc13fb3b5dde57c27acedb9b299fff55134d615d2b","variant":"runemastered"},"unique:ironbound:runeforged":{"outcomes":["FourBowVerisium3"],"parent":"unique:ironbound:regular","parent_base_ids":[2221],"recipe_source_sha":"c7ce15ba2c215aa13776671a5f6d1bb297eae7b6b608bfb675c99233907e8c1c","upgrade_sha":"46c1209ffff73d2389603813ec176de0b872adb4bff25a2d086d1e0a9f05bb70","variant":"runeforged"},"unique:irongrasp:runemastered":{"outcomes":["FourBodyStrDex7VerisiumUnique1"],"parent":"unique:irongrasp:regular","parent_base_ids":[2347],"recipe_source_sha":"69649cb6c9cfd6af81bbccf46dd4e38c29b34054d846d1fa37d67548ebbde4ba","upgrade_sha":"4d7344fa4c06206441a66bbed2dd6858f7ca2b591e602416db62f6fcd63afad6","variant":"runemastered"},"unique:ironride:runemastered":{"outcomes":["FourHelmetStrDex3VerisiumUnique1"],"parent":"unique:ironride:regular","parent_base_ids":[2419],"recipe_source_sha":"14ad85819ea6baeff46527a5b05c84401fa260c29abc6aa76d2ef972dffe44c7","upgrade_sha":"366ed9cda8ee330c5dd02cd51d865c8f5e9d90c8b3ad4707b6d39fce28b09cc2","variant":"runemastered"},"unique:jarngreipr:runemastered":{"outcomes":["FourGlovesStrDex1VerisiumUnique1"],"parent":"unique:jarngreipr:regular","parent_base_ids":[2467],"recipe_source_sha":"17836ac297c0071e6e0f6fc402755bfcd65a0476c9015149fa0e33a36485d648","upgrade_sha":"1bbf2eab4a6b77ada281e22b37df95e403a8e5ca85f733e8f773a3c2c5888220","variant":"runemastered"},"unique:kaltenhalt:runemastered":{"outcomes":["FourShieldDex5VerisiumUnique1"],"parent":"unique:kaltenhalt:regular","parent_base_ids":[2569],"recipe_source_sha":"9cdfa76643fe7b28175be9dd092749335243a86de542ee886fe5fe408260aeca","upgrade_sha":"60c5fbe52af2ea68cad61730cfa695a040eee3462cb34a690b23abad7f7b5d59","variant":"runemastered"},"unique:kaom-s-heart:runeforged":{"outcomes":["FourBodyStr14Verisium"],"parent":"unique:kaom-s-heart:regular","parent_base_ids":[2309],"recipe_source_sha":"8c4f93510a402b8fc68de599653bca4b6ce364c4098f954ef1551827a8f6e28e","upgrade_sha":"aa31d2e6a5c441ff9607cbae30ccd9fa270b446fc908152d229446c7321e8a62","variant":"runeforged"},"unique:keeper-of-the-arc:runemastered":{"outcomes":["FourHelmetStrInt6VerisiumUnique1","FourHelmetStrInt6VerisiumUnique2","FourHelmetStrInt6VerisiumUnique3"],"parent":"unique:keeper-of-the-arc:regular","parent_base_ids":[2431],"recipe_source_sha":"9526ecb81a81999a7665d346a812a261127378731b1a400d30f388a318f0f5a1","upgrade_sha":"c67431bd972f7c099c9e9cad0c171fa7faf025e80a877dfc775e19d918be73f7","variant":"runemastered"},"unique:killjoy:runemastered":{"outcomes":["FourGlovesDexInt4VerisiumUnique1"],"parent":"unique:killjoy:regular","parent_base_ids":[2483],"recipe_source_sha":"59418915cd331bbbc3bc21664f86f675b372272f544f3cdf04d902d306de0fec","upgrade_sha":"c6ecdd623f404798d627339cf8b40c8eda1c2f1e56859d40e35761dc076962fb","variant":"runemastered"},"unique:kitoko-s-current:runemastered":{"outcomes":["FourGlovesInt4VerisiumUnique1"],"parent":"unique:kitoko-s-current:regular","parent_base_ids":[2462],"recipe_source_sha":"6bfe12215e138fdb159c775dbe3fed0a1f4c3739e8858f108545dc9b94527592","upgrade_sha":"0219b0b557d559e465ef8bb904783163764b4b26d5db6c02ffe207fc0793ded7","variant":"runemastered"},"unique:leer-cast:runemastered":{"outcomes":["FourHelmetDexInt3VerisiumUnique1"],"parent":"unique:leer-cast:regular","parent_base_ids":[2437],"recipe_source_sha":"12787d1dccbb35bcce2d97220ad6bdb006f630e0ceb63c3991d033b7d637398e","upgrade_sha":"474045b54a5a52026e34751cef00d81dd54f385fd256d9ef673d4e73104e1b99","variant":"runemastered"},"unique:legionstride:runemastered":{"outcomes":["FourBootsStr1VerisiumUnique1"],"parent":"unique:legionstride:regular","parent_base_ids":[2486],"recipe_source_sha":"8ecd603643b11a52dad004318ff88f568f5fb68a7550dc4c8e589089048420a0","upgrade_sha":"9241dd3c0aa5a729789ffa4689f2de7a99faf699efa855784b1cc8113143e23a","variant":"runemastered"},"unique:leopold-s-applause:runemastered":{"outcomes":["FourGlovesInt7VerisiumUnique1"],"parent":"unique:leopold-s-applause:regular","parent_base_ids":[2465],"recipe_source_sha":"c9bbd21aef69e3d74d3a4d03ff12de45a2c2fc694b2deebf810d402a2a3f0881","upgrade_sha":"18df5ca8be5ef57cf8eeac47b1bd4440a1d71dc5cfadaa3baaf2069a4e085b6c","variant":"runemastered"},"unique:lightning-coil:runemastered":{"outcomes":["FourBodyStrDex8VerisiumUnique1"],"parent":"unique:lightning-coil:regular","parent_base_ids":[2348],"recipe_source_sha":"2bc4375e3039d57718fab154eafe10875234988c9edc1042af9cf492f4742475","upgrade_sha":"12ef8c5114f41b3b81617641178fab828788239729b54d177b6f150434f5d587","variant":"runemastered"},"unique:lochtonial-caress:runemastered":{"outcomes":["FourGlovesStr3VerisiumUnique1"],"parent":"unique:lochtonial-caress:regular","parent_base_ids":[2445],"recipe_source_sha":"d2d5d8df4fb004cc4bd7294b5f86331ce06a0295b9a86dbf3a72d502a6ffa302","upgrade_sha":"a0929f3ea4fbce4014dccfa8689072a6b7beca4fdd0affe235f11d99621b7ef8","variant":"runemastered"},"unique:loreweave:runemastered":{"outcomes":["FourBodyStrIntUnique1VerisiumUnique1"],"parent":"unique:loreweave:regular","parent_base_ids":[2369],"recipe_source_sha":"1a166ac830b75f9b8d2a57d7e048fbb98e67eb7819e73f8136fa1d285a8f72dc","upgrade_sha":"d64a650ac89e230a5153493e748120ce0eb54902a4a1067f9540ce1d5a88f050","variant":"runemastered"},"unique:luminous-pace:runemastered":{"outcomes":["FourBootsInt1VerisiumUnique1"],"parent":"unique:luminous-pace:regular","parent_base_ids":[2503],"recipe_source_sha":"3deb86c0755449e8eb9a5c9074c24787c75b234b92415a7fa38df6965b8dc162","upgrade_sha":"b01850886ae081c6c270cd3e31e7b9a4036da83287f63662608959dcb2217ba5","variant":"runemastered"},"unique:lycosidae:runemastered":{"outcomes":["FourShieldStr6VerisiumUnique1"],"parent":"unique:lycosidae:regular","parent_base_ids":[2535],"recipe_source_sha":"44bbedc1d174ea78b97468ff8367a84cf2488f100fbcf2a61b1639585729846e","upgrade_sha":"073c84cedce65c45d15caaf1aafe6cee544e0901c0ef973cebb079302d37e37f","variant":"runemastered"},"unique:maligaro-s-virtuosity:runemastered":{"outcomes":["FourGlovesDex6VerisiumUnique1"],"parent":"unique:maligaro-s-virtuosity:regular","parent_base_ids":[2456],"recipe_source_sha":"b3b3553a0deb9afb67bc03663476af16c3607ff4b9f66f7bb5a692f201900af7","upgrade_sha":"1c8191d9beb6ade0aa10af148054ac5d19fdf84495cacba83a41062a01acdbaf","variant":"runemastered"},"unique:mask-of-the-sanguimancer:runemastered":{"outcomes":["FourHelmetDexInt2VerisiumUnique1"],"parent":"unique:mask-of-the-sanguimancer:regular","parent_base_ids":[2436],"recipe_source_sha":"023e40ac081d47f16fd14ecb52971a938354e1dcbaa60ef43e7769b7599681d3","upgrade_sha":"5cc2099f506ef74b456306c5762f909575bd2a643bc80b1274e842b427f87905","variant":"runemastered"},"unique:mask-of-the-stitched-demon:runemastered":{"outcomes":["FourHelmetInt5VerisiumUnique1"],"parent":"unique:mask-of-the-stitched-demon:regular","parent_base_ids":[2410],"recipe_source_sha":"ce274dad233c1f4d6116ce54826e037b43064037b59ee5aecf1b4ab5061ad4d6","upgrade_sha":"d1285ae49cd1e31f936aab80ef8c723cfcd1c42814fbaa3dd25af06ac72a0249","variant":"runemastered"},"unique:matsya:runeforged":{"outcomes":["FourQuarterstaffVerisium5"],"parent":"unique:matsya:regular","parent_base_ids":[2151],"recipe_source_sha":"1f75d7599b75d8ae433169f005bf2ac7d9ed836ed67f62a1853a206d7db9dd20","upgrade_sha":"2347daadecf267a2a2abac0b9532baca3be83bb9e828a091d602bf231aa7b3fd","variant":"runeforged"},"unique:mind-of-the-council:runemastered":{"outcomes":["FourHelmetDexInt8VerisiumUnique1"],"parent":"unique:mind-of-the-council:regular","parent_base_ids":[2442],"recipe_source_sha":"34fdf556cb677089af5c5c8705d0f855df7f2de60774c9f84d0546567ff9105c","upgrade_sha":"6aca9b040ced0b2d8b68ac9935b8a92bb8abab62691153416491c57d7a5e9f91","variant":"runemastered"},"unique:mist-whisper:runeforged":{"outcomes":["FourCrossbowVerisium1"],"parent":"unique:mist-whisper:regular","parent_base_ids":[2232],"recipe_source_sha":"face47935cf851d46456c4b58503133941f18f6b215209086051d103e52c5b55","upgrade_sha":"fb973a635b191ad152ba9db8f7a63053041d0ed3750dbf2a49a3538d55e3d3c7","variant":"runeforged"},"unique:mj-lner:runemastered":{"outcomes":["FourOneHandMace13VerisiumUnique4","FourOneHandMace13VerisiumUnique5","FourOneHandMace13VerisiumUnique6"],"parent":"unique:mj-lner:regular","parent_base_ids":[2077],"recipe_source_sha":"2af145326d10d93bf43b57c43ac6516002d958c8ed18c1a82a05da02cda05192","upgrade_sha":"471ee627eb73f9ccc8179b37b957fe8e8015809cd2cc95ba1b24211786f79a3d","variant":"runemastered"},"unique:morior-invictus:runemastered":{"outcomes":["FourBodyStrDexInt1VerisiumUnique1"],"parent":"unique:morior-invictus:regular","parent_base_ids":[2709],"recipe_source_sha":"669047174e60c67873f78638852aec4a7f2159dd0af41c968c72b14fce7a936e","upgrade_sha":"0e9848ec1f6b7954220f205a0d803a41440a8da2d0133ae85e9d20dab8e35c44","variant":"runemastered"},"unique:myris-uxor:runemastered":{"outcomes":["FourHelmetDex10VerisiumUnique1"],"parent":"unique:myris-uxor:regular","parent_base_ids":[2404],"recipe_source_sha":"65085e39b4b032d09f145222ee118aa1b8ffc3a7ce3a0e581ef52d71f5ee9ad7","upgrade_sha":"53e10d736a0f0e1ac52c004eb0d64c60f629b6118870c5532c86da989248b7c8","variant":"runemastered"},"unique:nazir-s-judgement:runeforged":{"outcomes":["FourQuarterstaffVerisium6"],"parent":"unique:nazir-s-judgement:regular","parent_base_ids":[2152],"recipe_source_sha":"86fc11dc2e4ad70f6acc04d685f6c852bea7518cc3d7224bd500666a9ea2b342","upgrade_sha":"1503e4835f7c8837910f42d58a861a87bd2e639d9fb6f549b5e320a1fc731c15","variant":"runeforged"},"unique:necromantle:runemastered":{"outcomes":["FourBodyInt4VerisiumUnique1"],"parent":"unique:necromantle:regular","parent_base_ids":[2329],"recipe_source_sha":"7538238c5fc2ab6ebd13c9d1eb228d56fbcbf9cd7713f746fab1482bc7a8a9de","upgrade_sha":"63ecde0303aa622dce5b19b81c0159952882274852ddcd1ebe6e66ad9c1ea996","variant":"runemastered"},"unique:nightfall:runemastered":{"outcomes":["FourShieldStrUnique1VerisiumUnique1"],"parent":"unique:nightfall:regular","parent_base_ids":[3069],"recipe_source_sha":"e3735df71a6f006b1d2ccf267c573d176178094fe9dbcf2d3b9d108afdbc59c0","upgrade_sha":"f8aa2704890405f2a9f5ab2d351d2e70d23a274e12b4e8bb18415f8f8fc2b09b","variant":"runemastered"},"unique:nightscale:runemastered":{"outcomes":["FourGlovesInt6VerisiumUnique1"],"parent":"unique:nightscale:regular","parent_base_ids":[2464],"recipe_source_sha":"812015b0fa22c0198be0eb76a0d3595ae2d5536d782726c15fbf1213d4e4f322","upgrade_sha":"e80a3646270c5b143241c803da900dcb35eb2cba743170e28578d735f65e9e62","variant":"runemastered"},"unique:nocturne:runemastered":{"outcomes":["FourShieldDex2VerisiumUnique1"],"parent":"unique:nocturne:regular","parent_base_ids":[2566],"recipe_source_sha":"63b5d911aa0176d0d51ccf6daab451335543c767f211487b140703f0dc0b5f17","upgrade_sha":"064f57168fca5af3dd20fd10f23c3b4d5e690fb0768ef834a37724e928bd5670","variant":"runemastered"},"unique:northpaw:runemastered":{"outcomes":["FourGlovesDex1VerisiumUnique1"],"parent":"unique:northpaw:regular","parent_base_ids":[2451],"recipe_source_sha":"6a47c0b3cc06356fd519fc1b97367628898eef2508aec54a27a5d3dbefafbbf7","upgrade_sha":"23cfa098990ace1058895a2a9d8f4649e6f129d1862d2f6beaf40a723c5b1f84","variant":"runemastered"},"unique:oaksworn:runemastered":{"outcomes":["FourShieldStrInt2VerisiumUnique1"],"parent":"unique:oaksworn:regular","parent_base_ids":[2555],"recipe_source_sha":"ecc7dc493603810a0bc27fa7ddbe922b9b8b2ba8c5bdf8261ba0685115c6f06c","upgrade_sha":"f68c064bf1266de7d8eac69d97f2d25075f249d8425d05d8803a8ce1f9b01d2f","variant":"runemastered"},"unique:obern-s-bastion:runemastered":{"outcomes":["FourBootsStrDex3VerisiumUnique1"],"parent":"unique:obern-s-bastion:regular","parent_base_ids":[2513],"recipe_source_sha":"b5d015ffc37c7b077c88b0e79092bcec7bb38366e4065ef5327c083c9f0382e0","upgrade_sha":"237ab3a2db6ca1a69e26348c987d75a5e6cf98bafaaa7a2353d0c8fa4046c6f6","variant":"runemastered"},"unique:olrovasara:runemastered":{"outcomes":["FourOneHandMace13VerisiumUnique1","FourOneHandMace13VerisiumUnique2","FourOneHandMace13VerisiumUnique3"],"parent":"unique:olrovasara:regular","parent_base_ids":[2077],"recipe_source_sha":"ead19ddeef3d7d88ec47fa9a82561aaf7e96417e06def29e1cae694cfb4e0191","upgrade_sha":"71969c5d2622def37ac45b5b21f19e507b8ce2c31aff783d2ea0e80f1fa4c5ff","variant":"runemastered"},"unique:painter-s-servant:runemastered":{"outcomes":["FourGlovesInt1VerisiumUnique1"],"parent":"unique:painter-s-servant:regular","parent_base_ids":[2459],"recipe_source_sha":"a37bbd3bca5bb8ab5ad397ea017cfc9f83ad1db50ff55a5f57f5685aac2213e7","upgrade_sha":"5e11e6e9b31e31376dc929a73464e70d844ce1d59c5b52832907a41928b78099","variant":"runemastered"},"unique:pariah-s-embrace:runemastered":{"outcomes":["FourBodyStrDex4VerisiumUnique1"],"parent":"unique:pariah-s-embrace:regular","parent_base_ids":[2344],"recipe_source_sha":"fe8b6279b71c0cdc582a481c9590edf631380948265ffb2b68086335270a61af","upgrade_sha":"7deb91ae788c6b2719acf37cebee6546a8117f003fdc9d3bad8a6931f94e7073","variant":"runemastered"},"unique:perfidy:runemastered":{"outcomes":["FourBodyStrDex7VerisiumUnique1"],"parent":"unique:perfidy:regular","parent_base_ids":[2347],"recipe_source_sha":"9bc7d52c92da246ebcf1a4f552208376795b4c7904908c52d5d04782dd5c8b74","upgrade_sha":"9b5aa30c9e9d0250577c00cf639f65c10c8a0a19144487825f2f20011025c9f1","variant":"runemastered"},"unique:pillar-of-the-caged-god:runeforged":{"outcomes":["FourQuarterstaffVerisium2a"],"parent":"unique:pillar-of-the-caged-god:regular","parent_base_ids":[2148],"recipe_source_sha":"6482cef4e775f01ecc2326e157f474a6997107cd8ee3bf11c5896d8552a314db","upgrade_sha":"25ff4b4709008fc30803d5c1da241dfbd6906a59c46594829946bbfb1e3532ff","variant":"runeforged"},"unique:pillar-of-the-caged-god:runemastered":{"outcomes":["FourQuarterstaffVerisium2b"],"parent":"unique:pillar-of-the-caged-god:regular","parent_base_ids":[2148],"recipe_source_sha":"6482cef4e775f01ecc2326e157f474a6997107cd8ee3bf11c5896d8552a314db","upgrade_sha":"1340a39a82b7cf493589ab936797f8821ea0e92e640927b862459a7902f19ab0","variant":"runemastered"},"unique:plaguefinger:runemastered":{"outcomes":["FourGlovesDexInt1VerisiumUnique1"],"parent":"unique:plaguefinger:regular","parent_base_ids":[2480],"recipe_source_sha":"f87019bdfc0be7588b6ae0af7aac7238d378ae1c9788a0597fffd661d619ab8a","upgrade_sha":"3f0da8e9d9455bec81f613e99ff5bb256d6de79250e5daaf44b78838e5336b1a","variant":"runemastered"},"unique:powertread:runemastered":{"outcomes":["FourBootsDexInt3VerisiumUnique1"],"parent":"unique:powertread:regular","parent_base_ids":[2526],"recipe_source_sha":"b17e363864c17c428f004a57dd29c6386ab233a33fb5a4e5d111f3f25603911a","upgrade_sha":"01944467f3d764aa50f32ff11f9a0c3a8d85b99cea822b8ce7110900b10d1378","variant":"runemastered"},"unique:pragmatism:runemastered":{"outcomes":["FourBodyStrDexVerisium1Unique1"],"parent":"unique:pragmatism:regular","parent_base_ids":[2980],"recipe_source_sha":"2c441f0ba9d0c8c2809dd1eb5e2d99653892f9fbd1e2805032ac7d91568e405c","upgrade_sha":"4fa5ede8d939bfc25b85b024b6deb7b6982d8eafcb08cf59c05a6651d924aaa3","variant":"runemastered"},"unique:prayers-for-rain:runemastered":{"outcomes":["FourBodyInt6VerisiumUnique1"],"parent":"unique:prayers-for-rain:regular","parent_base_ids":[2331],"recipe_source_sha":"6b30590a480f8844013956e38f6a2015898f9161d84e9ea9a8d7f6077a82e9a5","upgrade_sha":"34236a9749a73228cb4f58b301457825a55350c40ba53151166c62324dbade82","variant":"runemastered"},"unique:prism-guardian:runemastered":{"outcomes":["FourShieldStrInt2EndgameVerisiumUnique1"],"parent":"unique:prism-guardian:regular","parent_base_ids":[3075],"recipe_source_sha":"15c42eb45b86752e8c8e89f7251459f517b3498bbef8c2d8ffbdba753b0017b2","upgrade_sha":"1076143457fdeac8603b9d890a2353149f8c14f4a4726212936f5660e9b81b17","variant":"runemastered"},"unique:quecholli:runeforged":{"outcomes":["FourTwoHandMaceVerisium8"],"parent":"unique:quecholli:regular","parent_base_ids":[2092],"recipe_source_sha":"d15715cfaf0da486da76356e6961679cdedc81ecb188002cc98efba31b5a077b","upgrade_sha":"77fdcc33727bae052c3143a86d849b8a4f5f2935a6e75b0eab5b16b0e6dc1089","variant":"runeforged"},"unique:queen-of-the-forest:runemastered":{"outcomes":["FourBodyDex10VerisiumUnique1"],"parent":"unique:queen-of-the-forest:regular","parent_base_ids":[2320],"recipe_source_sha":"ffd974975c654f96ecf6a52b18e8ad8bcd3510a6db528841614168692b6a3bb5","upgrade_sha":"f39d8e6e2dc6d234a13dcad5363a40386ed26d6058014b61bd0c65c56c8afc99","variant":"runemastered"},"unique:quill-rain:runeforged":{"outcomes":["FourBowVerisium2a","FourBowVerisium2b"],"parent":"unique:quill-rain:regular","parent_base_ids":[2220],"recipe_source_sha":"f5d8a7b7af1fd852fbad2d750bb2da06762c76e9e7fc3541119e3f0ce7b76ecd","upgrade_sha":"e905522d1a013f0a54965da308682f10e6f95924d27b2588d672fc3855ca2f40","variant":"runeforged"},"unique:radiant-grief:runemastered":{"outcomes":["FourHelmetDex3VerisiumUnique1"],"parent":"unique:radiant-grief:regular","parent_base_ids":[2397],"recipe_source_sha":"4e10d19ab95edb543decf47bd5a3fc3920b42d5cccc0406053e710bd5b2455ad","upgrade_sha":"f328305aaf3e602a33787f39ec6eb63c180d4db265eced818388d0b09d6d0ef2","variant":"runemastered"},"unique:rampart-raptor:runeforged":{"outcomes":["FourCrossbowVerisium2a"],"parent":"unique:rampart-raptor:regular","parent_base_ids":[2233],"recipe_source_sha":"231cb166c5b2c75efe151bd70982edb52f6d754a6a12ee0d3d2d7206c16d29b0","upgrade_sha":"fa42beb6df064570f8d995f38ae0849389b93eaac7f7df6ef92b2f85344e6637","variant":"runeforged"},"unique:rampart-raptor:runemastered":{"outcomes":["FourCrossbowVerisium2b"],"parent":"unique:rampart-raptor:regular","parent_base_ids":[2233],"recipe_source_sha":"231cb166c5b2c75efe151bd70982edb52f6d754a6a12ee0d3d2d7206c16d29b0","upgrade_sha":"5d5faf91e31a8c331acb65fed0453fc91d108d4f7eada4a9d0eeb2a139a3f47f","variant":"runemastered"},"unique:rathpith-globe:runemastered":{"outcomes":["FourFocus8VerisiumUnique1"],"parent":"unique:rathpith-globe:regular","parent_base_ids":[3085],"recipe_source_sha":"becb0b006478aea04583e51d04efb36bc21a1fa090391807a29cd80e51ebf529","upgrade_sha":"d84d15fa4e6172d40846c6afd612888c87d0345cfdca109e037faa14e6e41e18","variant":"runemastered"},"unique:redflare-conduit:runemastered":{"outcomes":["FourBodyDexInt5VerisiumUnique1"],"parent":"unique:redflare-conduit:regular","parent_base_ids":[2375],"recipe_source_sha":"471354ddd080f24d06cd8977d7bbc317cddbb4e99e83d6a07d7ee277e11384ad","upgrade_sha":"1c1f841e3eaa55e3c3763b0404bb8b3167fe6a7c6fe9df80cbf520c2fe54861e","variant":"runemastered"},"unique:reverie:runemastered":{"outcomes":["FourBodyStrInt4VerisiumUnique1"],"parent":"unique:reverie:regular","parent_base_ids":[2359],"recipe_source_sha":"86ace2d5871131b5c102348a7be0dc5ff14f96bfa81b60d705d97011ed4c127b","upgrade_sha":"d80ff30cc66ac4dab222c34abed68baff32934786bce12f56e4d2c0a3b8ccb3c","variant":"runemastered"},"unique:rondel-de-ezo:runemastered":{"outcomes":["FourShieldDex3VerisiumUnique1"],"parent":"unique:rondel-de-ezo:regular","parent_base_ids":[2567],"recipe_source_sha":"0e3ea93cff39cc66a48149d8d294012978d0ab1d39dd9c8b94c8ca7f8478d160","upgrade_sha":"24dbe19bcfa1528bdd572a2c7730206714396775bb86fc2901d26f6392a3d04e","variant":"runemastered"},"unique:runeseeker-s-call:runemastered":{"outcomes":["FourWandUnique2VerisiumUnique1","FourWandUnique2VerisiumUnique2","FourWandUnique2VerisiumUnique3"],"parent":"unique:runeseeker-s-call:regular","parent_base_ids":[2196],"recipe_source_sha":"db70ff95bf9a1931f1ef6d32aa2c3800d1200be2251f26ef429063628cdff5ac","upgrade_sha":"e3f51e991ce7b027974314cf7ad942927b85b51e649bfac3aa9cd559c3ff0675","variant":"runemastered"},"unique:sacrosanctum:runemastered":{"outcomes":["FourBodyStrInt12VerisiumUnique1"],"parent":"unique:sacrosanctum:regular","parent_base_ids":[2367],"recipe_source_sha":"0eb0c94043658d169ed91c0aee9e335beb55357ce9a994123d04f7a2925f1b8e","upgrade_sha":"d34b3a132cba87a8eddfa491b375b28005f649b14dd015ce6d5313194d66be32","variant":"runemastered"},"unique:saffell-s-frame:runemastered":{"outcomes":["FourShieldStrInt3VerisiumUnique1"],"parent":"unique:saffell-s-frame:regular","parent_base_ids":[2556],"recipe_source_sha":"209eb1a2ce6bcbade295fc9989bc5cec596775bb3604fff9969b93bc5e110d77","upgrade_sha":"5e2d943c40c85818f5b9a953f98cd4e4dadf431d0048bcff08ba96c6e68c04d7","variant":"runemastered"},"unique:saitha-s-spear:runeforged":{"outcomes":["FourSpearVerisium7"],"parent":"unique:saitha-s-spear:regular","parent_base_ids":[2104],"recipe_source_sha":"5eb660ab2687dbbf04bbe31676d390222e010ab391e274812daab544ec85e669","upgrade_sha":"508527c84a12438069e06fc6d7de238e6d485ec4a7fb01f13d1e82673093c506","variant":"runeforged"},"unique:sands-of-silk:runemastered":{"outcomes":["FourBodyDex4VerisiumUnique1"],"parent":"unique:sands-of-silk:regular","parent_base_ids":[2314],"recipe_source_sha":"7aabd732192b45921cd53d2c0d370fe756df376378257046ffab194e0240cca3","upgrade_sha":"c5694f97e7023c236f669d10e25cfa2f9e9eebfa26cad46d0c013bd7bc6a4ebb","variant":"runemastered"},"unique:sandstorm-visage:runemastered":{"outcomes":["FourHelmetInt4VerisiumUnique1"],"parent":"unique:sandstorm-visage:regular","parent_base_ids":[2409],"recipe_source_sha":"cf92e3d67b470fd50d98274d93aede19a28049a3b34781ea107f792e006d5a5e","upgrade_sha":"c5e00294475a5af974b9516ec4b04d42e05f85c2f2f7a93219ca13d90185b07e","variant":"runemastered"},"unique:scold-s-bridle:runemastered":{"outcomes":["FourHelmetInt8VerisiumUnique1"],"parent":"unique:scold-s-bridle:regular","parent_base_ids":[2413],"recipe_source_sha":"db823ad725d1bb050cd01821636d5c29ed7f3d8d52a8a22175fef0ccb99efd3a","upgrade_sha":"bdd1a5720880fc68883392803e1ef52cb80302ef4d9bdaf8a700e57157b7f99a","variant":"runemastered"},"unique:sculpted-suffering:runeforged":{"outcomes":["FourOneHandMaceVerisium5"],"parent":"unique:sculpted-suffering:regular","parent_base_ids":[2069],"recipe_source_sha":"892df354f2ebb8a5dedc1705803aff2d340e76e062f00442e7bb56492fe470ec","upgrade_sha":"209c7fef67bc40ed4c12e81b5a8603be262509dbff43595cb22df5cda6b2c8c7","variant":"runeforged"},"unique:seeing-stars:runeforged":{"outcomes":["FourOneHandMace6CruelVerisiumUnique1"],"parent":"unique:seeing-stars:regular","parent_base_ids":[2787],"recipe_source_sha":"7036cfd24ccef195932b496e77f19dd3cf5b7e6cf207bd125225b7966ca460b8","upgrade_sha":"99350b7d2f166a2fd1836bd6639b690a9aa49b3243defca726521aec3af70952","variant":"runeforged"},"unique:serle-s-grit:runeforged":{"outcomes":["FourOneHandMace14Verisium1","FourOneHandMace14Verisium2","FourOneHandMace14Verisium3","FourOneHandMace14Verisium4"],"parent":"unique:serle-s-grit:regular","parent_base_ids":[2084],"recipe_source_sha":"1ff133e5c84811eaa96d35172f125734aa93e31ba4462ae79f473dc9583503a8","upgrade_sha":"f90aa459aca5630b61cf82a7a0ca1e9defe82c8766693205ec3817eebd1f6b65","variant":"runeforged"},"unique:serpent-s-lesson:runemastered":{"outcomes":["FourFocus5VerisiumUnique1"],"parent":"unique:serpent-s-lesson:regular","parent_base_ids":[2582],"recipe_source_sha":"fb8c46a7db603f88c92c9bf28ddc01ac1d49fe72afdf3fe03a09ad4b216611a5","upgrade_sha":"eebef8e3d17e587501af8e3c1ddf2eaac05fa6db354b6367d39d505a313d3141","variant":"runemastered"},"unique:shackles-of-the-wretched:runemastered":{"outcomes":["FourGlovesStrInt2VerisiumUnique1"],"parent":"unique:shackles-of-the-wretched:regular","parent_base_ids":[2475],"recipe_source_sha":"628b89454f979fe7291bd2a731dfce7cba56b2918ffa0b1894b2ab13ccc1451a","upgrade_sha":"575e9d87baf15d5670e2502a923c44b5c472a4c9613cf95c83d7d648dff02938","variant":"runemastered"},"unique:shankgonne:runemastered":{"outcomes":["FourBootsStrDex4VerisiumUnique1"],"parent":"unique:shankgonne:regular","parent_base_ids":[2514],"recipe_source_sha":"f64d8a3df7fb2eda80cc0fcaef8122345fe459cc8acb16ed9c41f6ca846260f5","upgrade_sha":"af4e78b501d69c00d4e4f49d165e9561403c599a5ca7b3d12fef3d00ac354f67","variant":"runemastered"},"unique:shyaba:runeforged":{"outcomes":["FourTwoHandMaceVerisium6"],"parent":"unique:shyaba:regular","parent_base_ids":[2090],"recipe_source_sha":"ce59c3c4ac1c8458ed12a3b76cac89ac36f495579a7477d6479c9050f28e21d0","upgrade_sha":"4c303ef7507de5c5a3c4635f78d8c84906478d0ac39edb309109a44461699cb2","variant":"runeforged"},"unique:sierran-inheritance:runemastered":{"outcomes":["FourBodyDexInt3VerisiumUnique1"],"parent":"unique:sierran-inheritance:regular","parent_base_ids":[2373],"recipe_source_sha":"8573b237a97a0984c226e75321d279b23d56a1f50e08b3fc7e78fe78d9795005","upgrade_sha":"ef7b03ae3667be7595f2f1287cc87cd06f93111151534a4e91f78e7f282710c2","variant":"runemastered"},"unique:silks-of-veneration:runemastered":{"outcomes":["FourBodyInt14VerisiumUnique1"],"parent":"unique:silks-of-veneration:regular","parent_base_ids":[2339],"recipe_source_sha":"8e8fc7b7cbd1f0cd3d183aaf99322b49ce747fabe804c09d19a0b09a7a7bd6ad","upgrade_sha":"a9fb5a8705fa8e8d64162dcabb49d1238a15baf9d2abe0cae42040d7ea7527a5","variant":"runemastered"},"unique:silverthorne:runemastered":{"outcomes":["FourShieldDex6VerisiumUnique1"],"parent":"unique:silverthorne:regular","parent_base_ids":[2570],"recipe_source_sha":"a70e444cdd156367e730b89f9743b298fca71c4634fd081dc744d205f0c7ae98","upgrade_sha":"ec4f4ff58e579e7c9fe6b64f74326fb4a81c4711eb2596a89e08b0db5ad335b7","variant":"runemastered"},"unique:sine-aequo:runemastered":{"outcomes":["FourGlovesStrDexInt1VerisiumUnique1"],"parent":"unique:sine-aequo:regular","parent_base_ids":[2722],"recipe_source_sha":"9a354c7ad1c33287fd5907e3571bf0e4e42c594bd74efdfab68e42079e78b977","upgrade_sha":"92741034ec4a8db791d188bf13ec58c838932081f4610900ce246aba67e74da2","variant":"runemastered"},"unique:skin-of-the-loyal:runeforged":{"outcomes":["FourBodyStrDexIntBaseVerisium"],"parent":"unique:skin-of-the-loyal:regular","parent_base_ids":[2708],"recipe_source_sha":"578966fb279a9128d33b1409b12b1095f7ba65255cfddd6146204421fd88ce76","upgrade_sha":"35f0c742195abb45527c3cbb24ab37875eb96ff91f028a9979a14c7192a9c985","variant":"runeforged"},"unique:skysliver:runeforged":{"outcomes":["FourSpearVerisium4"],"parent":"unique:skysliver:regular","parent_base_ids":[2101],"recipe_source_sha":"1bf6d76d37378e000b309e30193a73054df5351664441417fc0102ab28d60451","upgrade_sha":"3eedcf598ccf0fd8f40399157eff27703d2e7d0384354d6cde69c7e4e94b7ce6","variant":"runeforged"},"unique:slivertongue:runeforged":{"outcomes":["FourBowVerisium8"],"parent":"unique:slivertongue:regular","parent_base_ids":[2226],"recipe_source_sha":"7e68d35289248d2e225eac0f2cf889161bec87277e55805d72ac37566e9fb820","upgrade_sha":"ea3f0a738c786603734376eaebbf86e3e19ef38209bf5767736867212add16d7","variant":"runeforged"},"unique:solus-ipse:runemastered":{"outcomes":["FourHelmetStrDexInt1VerisiumUnique1"],"parent":"unique:solus-ipse:regular","parent_base_ids":[2721],"recipe_source_sha":"3f38b2c369c1d1cc8857555f4efd9bd03f7f5de0ec3f00e36598f2591844fa9b","upgrade_sha":"f7c71167f8544ac5fe566bafcc13bee8512230a911848437fdc2c7a4b8a6fd2d","variant":"runemastered"},"unique:soul-mantle:runemastered":{"outcomes":["FourBodyStrInt6VerisiumUnique1"],"parent":"unique:soul-mantle:regular","parent_base_ids":[2361],"recipe_source_sha":"fe7e1be7460adaff49dbd2858d537a6a4013d5768d0aa8ca80365cfd812d313f","upgrade_sha":"c4ba95beb702497d7c1473e8bf3f5e5c6522b858c505642201ec4e0aeb3a3d8b","variant":"runemastered"},"unique:spiteful-floret:runeforged":{"outcomes":["TalismanVerisium2a"],"parent":"unique:spiteful-floret:regular","parent_base_ids":[2284],"recipe_source_sha":"b08c7b6cefe4d24580ab2e05aef3518c26da8f64500a7d347b200f82a4e83113","upgrade_sha":"cf03fae75530bb673fba7abd7115be75ceb66d148d593233fb28f00917a11435","variant":"runeforged"},"unique:spiteful-floret:runemastered":{"outcomes":["TalismanVerisium2b"],"parent":"unique:spiteful-floret:regular","parent_base_ids":[2284],"recipe_source_sha":"b08c7b6cefe4d24580ab2e05aef3518c26da8f64500a7d347b200f82a4e83113","upgrade_sha":"12de39d7a723e796325eb31b8704dad0ec5634f2accebd8433adb6eade2628cf","variant":"runemastered"},"unique:splinterheart:runeforged":{"outcomes":["FourBowVerisium4"],"parent":"unique:splinterheart:regular","parent_base_ids":[2222],"recipe_source_sha":"e44dc16ec46a199c3ddc95fba4cce4bcc7035e502ac6d146ffcbd06dbb64a6c1","upgrade_sha":"a779e89db096e688c03884343346707f6ad6a9216906a2233aa45694ee046979","variant":"runeforged"},"unique:starkonja-s-head:runemastered":{"outcomes":["FourHelmetDex8VerisiumUnique1"],"parent":"unique:starkonja-s-head:regular","parent_base_ids":[2402],"recipe_source_sha":"03820270ead7597e132cf9b77d7be95c5965d5f3a41a3727a17a39dfa883af15","upgrade_sha":"1992a5a9999132b2e63409877827160e8a0b921f4f22f73e7592b1e6cdcbba98","variant":"runemastered"},"unique:sunsplinter:runemastered":{"outcomes":["FourShieldDex12VerisiumUnique1"],"parent":"unique:sunsplinter:regular","parent_base_ids":[2576],"recipe_source_sha":"02d70f5f18609e7d36e0325e8ccc5ea97b38ae8ea207e1866dae12628f4d1c87","upgrade_sha":"ba5840f4f605550720998e6f60076b251e2ab85dc4f1dfedde6a2538dd625c31","variant":"runemastered"},"unique:svalinn:runemastered":{"outcomes":["FourShieldStr9VerisiumUnique1","FourShieldStr9VerisiumUnique2","FourShieldStr9VerisiumUnique3","FourShieldStr9VerisiumUnique4"],"parent":"unique:svalinn:regular","parent_base_ids":[2538],"recipe_source_sha":"8ba843873c842cc94652efb69e6d62d153f13f0deff57ad05221885814538bcb","upgrade_sha":"dd5bdb7df7de581415d8db611200de6470ac724fddf5dbffd890377346772be9","variant":"runemastered"},"unique:tabula-rasa:runeforged":{"outcomes":["FourBodyStrDexIntBaseVerisium"],"parent":"unique:tabula-rasa:regular","parent_base_ids":[2708],"recipe_source_sha":"ce53918cbf77fc0f3b9eb816b8b9415a7f8ff448a19ea24f8dafee911a0d5560","upgrade_sha":"417029361aadc7520e183c0cee7fa13150f3e2de12ee8df8c209fb242adcc5e6","variant":"runeforged"},"unique:tangletongue:runeforged":{"outcomes":["FourSpearVerisium6"],"parent":"unique:tangletongue:regular","parent_base_ids":[2103],"recipe_source_sha":"704f440512c57648fd0d0a9cb06e3df250b1504624d5aaaf63dea5fbfba6f1f1","upgrade_sha":"e8c736dc12ac666ab734299ea1a4383c93401d4fff03a9b6be4a047f09d67056","variant":"runeforged"},"unique:temporalis:runemastered":{"outcomes":["FourBodyInt5VerisiumUnique1"],"parent":"unique:temporalis:regular","parent_base_ids":[2330],"recipe_source_sha":"3a33eb72f9bfb06cb7f38b314c654e3d4a0bb6d7ae90ed5938526f0a2d2c1e9d","upgrade_sha":"ee8809dc617d7a2524030d76a9af0cb8b5d5fecc7d236caf6008288c927d0cc4","variant":"runemastered"},"unique:tetzlapokal-s-desire:runemastered":{"outcomes":["FourBodyInt7VerisiumUnique1"],"parent":"unique:tetzlapokal-s-desire:regular","parent_base_ids":[2332],"recipe_source_sha":"753b0dfe7fe8e933776b26a0dee27dc6588afa34e1bbeb4a8dc8fb80a2ffcdba","upgrade_sha":"95382e3bbb9885a410ce0561e5ba66370aac3780924de7dbaa9926d945d370da","variant":"runemastered"},"unique:the-auspex:runemastered":{"outcomes":["FourBodyDex13VerisiumUnique1"],"parent":"unique:the-auspex:regular","parent_base_ids":[2323],"recipe_source_sha":"2f5a4fc025dc6d80df457e27041f937e1142ad376b9c72fefd0c2cc75a32144c","upgrade_sha":"61064ccc153ea19830dec1192754dbe7a8ab244cc6027bf484c3ff13721f751f","variant":"runemastered"},"unique:the-barrow-dweller:runemastered":{"outcomes":["FourBodyStrDex2VerisiumUnique1"],"parent":"unique:the-barrow-dweller:regular","parent_base_ids":[2342],"recipe_source_sha":"c080b46f9882c49bb5f0bd1fb674b3fb7808fb8482872afedf60627f5c07429d","upgrade_sha":"56e29da68bcd1af863edd44cccd47a32680447c4273f393e3a9ece44c3e41160","variant":"runemastered"},"unique:the-black-doubt:runemastered":{"outcomes":["FourBodyInt3VerisiumUnique1"],"parent":"unique:the-black-doubt:regular","parent_base_ids":[2328],"recipe_source_sha":"8b374a008f2a57086a6ed2093aab9403ee2d33d6a1bfa8008d3cf04e4387aa38","upgrade_sha":"3d7a214fae0e76cc2016714ca54b5902545dd97235fd161e3310adbd0a04a51f","variant":"runemastered"},"unique:the-black-insignia:runemastered":{"outcomes":["FourHelmetDex7VerisiumUnique1"],"parent":"unique:the-black-insignia:regular","parent_base_ids":[2401],"recipe_source_sha":"392613e2c6fc002a86d33799453cd2041ffc4c0f0597089807b2628ac619eb50","upgrade_sha":"ff7dfc7e37ecdf7f3d777bdb4d45c2a3eb3aad50af360ca6f758d2d3f6fa21db","variant":"runemastered"},"unique:the-blood-thorn:runeforged":{"outcomes":["FourQuarterstaffVerisium1"],"parent":"unique:the-blood-thorn:regular","parent_base_ids":[2147],"recipe_source_sha":"1678e6d3076da615e7a514b167a0dd848ae2c6d74a88efcf23e9463576e15acd","upgrade_sha":"e3147ccf031bf0d1e887a932b0624361b3c0ab71835df8ca3c4eb0f95b108c93","variant":"runeforged"},"unique:the-brass-dome:runeforged":{"outcomes":["FourBodyStr12Verisium"],"parent":"unique:the-brass-dome:regular","parent_base_ids":[2307],"recipe_source_sha":"43c16709dff4b5b9eca709d954b37ed05dbd8474f1fdd033b5a6d73f6113a6aa","upgrade_sha":"71ec36eb3eb1c38698a2d7ea7465162d20a1e19c938fb889d3f26e404f4439f0","variant":"runeforged"},"unique:the-bringer-of-rain:runemastered":{"outcomes":["FourHelmetStrDex7VerisiumUnique1"],"parent":"unique:the-bringer-of-rain:regular","parent_base_ids":[2423],"recipe_source_sha":"ada0ab0c6d8b9394adb8195ee0d27dc2424992ac717550eb9bcdfbdb234fc369","upgrade_sha":"58f7d24c1544f84839c572295717369073bfa74a191f3d200df5fc42481b0ff0","variant":"runemastered"},"unique:the-coming-calamity:runemastered":{"outcomes":["FourBodyStrDex11VerisiumUnique1"],"parent":"unique:the-coming-calamity:regular","parent_base_ids":[2351],"recipe_source_sha":"0217c5e5694d7e62213bab345f454f955fb6f31025d926476282d4d5ac9c2639","upgrade_sha":"bba2829260a11e67a7f095d69877ca1d32c2651f6cb3aca1f17adb54803db05f","variant":"runemastered"},"unique:the-covenant:runemastered":{"outcomes":["FourBodyInt8VerisiumUnique1"],"parent":"unique:the-covenant:regular","parent_base_ids":[2333],"recipe_source_sha":"b0be0dd7b77d6c9729c09683bf8615ba02e02840e982f1cb307282ea3b0ede7d","upgrade_sha":"f2a880e160eda06849eab996798981bf7a67a9eae4842d96fc6d7b799f03c99a","variant":"runemastered"},"unique:the-devouring-diadem:runemastered":{"outcomes":["FourHelmetInt2VerisiumUnique1"],"parent":"unique:the-devouring-diadem:regular","parent_base_ids":[2407],"recipe_source_sha":"d589cbb0ba89889cbfdc47859fb53bc08da9ff3f68e6e7683008592041ba24ed","upgrade_sha":"77016e102d041a4c3d5b9683b470d4178f54a9be67b428b2a45ca46d9b4d44f8","variant":"runemastered"},"unique:the-empty-roar:runeforged":{"outcomes":["FourTwoHandMaceVerisium5"],"parent":"unique:the-empty-roar:regular","parent_base_ids":[2089],"recipe_source_sha":"a52bf9ae8dcfe1f41aed04af1a57f0a4e4e8c508f4210a1d728740df8e99292e","upgrade_sha":"6c8a567622f7711d4607f182459378c021a81bee2c9ded7cbd0c84114fa8e2f1","variant":"runeforged"},"unique:the-eternal-spark:runemastered":{"outcomes":["FourFocus6VerisiumUnique1"],"parent":"unique:the-eternal-spark:regular","parent_base_ids":[2583],"recipe_source_sha":"aafe17b569ce52a5032fd4589a9c45c4c2857c349ae63f9636d65bd5f1f2059a","upgrade_sha":"33c430c3b0e3879fd95db7fb7fe7b4214da74cdd4bd6ca383281346f68db4025","variant":"runemastered"},"unique:the-flesh-poppet:runeforged":{"outcomes":["TalismanVerisium8"],"parent":"unique:the-flesh-poppet:regular","parent_base_ids":[2290],"recipe_source_sha":"a534720a174a9e311e6c2113f64e7c9f8ae0d2159cca84128c2299305bfd15df","upgrade_sha":"6724d1eb7a9c228a2aea6fa2e20272d813b4b0c0752a8b2bc75e979d0dbe675e","variant":"runeforged"},"unique:the-hollow-mask:runemastered":{"outcomes":["FourHelmetDexInt1VerisiumUnique1"],"parent":"unique:the-hollow-mask:regular","parent_base_ids":[2435],"recipe_source_sha":"dbfcdc80b2eb3ac2e695206b49af266e9ac8aed2e4260b6b64cde49ff3c38dd3","upgrade_sha":"63eca348edaab2cfd3313a19944181daa1194f416000768dc1c492b22139a712","variant":"runemastered"},"unique:the-infinite-pursuit:runemastered":{"outcomes":["FourBootsStr3VerisiumUnique1"],"parent":"unique:the-infinite-pursuit:regular","parent_base_ids":[2488],"recipe_source_sha":"a80a4614e820847fcddd9a8d83fed7cdf2cc893f40335f378c180f0f866dc7ce","upgrade_sha":"88c4966e5a93fc0820e7beeebacb194824c2a40e56afadd411d480652d0773e5","variant":"runemastered"},"unique:the-knight-errant:runemastered":{"outcomes":["FourBootsStrDex1VerisiumUnique1"],"parent":"unique:the-knight-errant:regular","parent_base_ids":[2511],"recipe_source_sha":"0de6397fc06aa8e8302c1b58f557cb7b7124af0b3baaa76ae94ac915f984c989","upgrade_sha":"0dc2bfe96ec466e89fc98cb509238e066d2bdbe65a098c7e87268f91cea11c56","variant":"runemastered"},"unique:the-mutable-star:runemastered":{"outcomes":["FourBodyStrInt7VerisiumUnique1"],"parent":"unique:the-mutable-star:regular","parent_base_ids":[2362],"recipe_source_sha":"a6a68d77587033ecfcebaa42a8f476df792448273c489d6bdfa6512e597d099d","upgrade_sha":"e9d541c5551e34c5ac6c4b9ce0dfa9e975ac71a5c9b09b1f1fbb04b692a17ad8","variant":"runemastered"},"unique:the-prisoner-s-manacles:runemastered":{"outcomes":["FourGlovesStrInt4VerisiumUnique1"],"parent":"unique:the-prisoner-s-manacles:regular","parent_base_ids":[2477],"recipe_source_sha":"f87c92f46e54b32e9461a44737471fd75cfc30a2986938e8c42e443a8f2d51a0","upgrade_sha":"db46a4bdc7615ad05bc46d508c807ca2d15ea33a38d4d52f0c1d4fc186a1792b","variant":"runemastered"},"unique:the-rat-cage:runemastered":{"outcomes":["FourBodyDex7VerisiumUnique1"],"parent":"unique:the-rat-cage:regular","parent_base_ids":[2317],"recipe_source_sha":"259d8fe822e7e5fbd0734e19fe1cd12b025df1a9bc227700fb55f82bcc39f1c9","upgrade_sha":"27c01f2f52c9204b2ec20ffd806df363a4534ad7ec25698f07e42caebd79ca0f","variant":"runemastered"},"unique:the-sentry:runeforged":{"outcomes":["FourQuarterstaffVerisium3a"],"parent":"unique:the-sentry:regular","parent_base_ids":[2149],"recipe_source_sha":"fbca5b1d47fe197c3ab33e6542af30cab1fd2ed153a734f9610dd0af57f890d9","upgrade_sha":"61a0d0c2a6462ba33a65d3be616e3ad3f9648c9c8737205ded4f4f21667174cf","variant":"runeforged"},"unique:the-sentry:runemastered":{"outcomes":["FourQuarterstaffVerisium3b"],"parent":"unique:the-sentry:regular","parent_base_ids":[2149],"recipe_source_sha":"fbca5b1d47fe197c3ab33e6542af30cab1fd2ed153a734f9610dd0af57f890d9","upgrade_sha":"79c899ff7b35dc813772a737544f3d25bf20f3120c6c9eba26e0e8a7ad3a3aa7","variant":"runemastered"},"unique:the-smiling-knight:runemastered":{"outcomes":["FourHelmetStrDex4VerisiumUnique1"],"parent":"unique:the-smiling-knight:regular","parent_base_ids":[2420],"recipe_source_sha":"3131ba4ee747a3c4e2623f329e4e95259ef179b2497d0eef349a6a93f3b99692","upgrade_sha":"57e2796f509845d21a4706dbcf0f4d100e8770a5c4df4a0e505f16dc931604bb","variant":"runemastered"},"unique:the-sunken-vessel:runemastered":{"outcomes":["FourBodyStrDex7VerisiumUnique1"],"parent":"unique:the-sunken-vessel:regular","parent_base_ids":[2347],"recipe_source_sha":"56f16d8581b8dad59b53a6adf57e02e2f9ce7bce594019bfe7511bf92f51bbac","upgrade_sha":"c837b8afec869dec806bd86c6c5809063ecc54d31e2d62455594c3445720dd67","variant":"runemastered"},"unique:the-surrender:runemastered":{"outcomes":["FourShieldStr8EndgameVerisiumUnique1"],"parent":"unique:the-surrender:regular","parent_base_ids":[3067],"recipe_source_sha":"62665543b19325d10fd8eef4fddc9a898151e023df57caed1c1238fdcceff2a4","upgrade_sha":"dc341e0b8777430418e5aff83ff0472eb4e366bcfe428e24189ec32b4a296a1a","variant":"runemastered"},"unique:the-three-dragons:runemastered":{"outcomes":["FourHelmetDexInt6VerisiumUnique1"],"parent":"unique:the-three-dragons:regular","parent_base_ids":[2440],"recipe_source_sha":"2074ee046c368f45a2ebd2af5ce409c519240fcc4c891016eab47ba74ead9c11","upgrade_sha":"07846c1f570ce8724aa11afdf281d12c7e206afe3c1922ec19f0e2e1c7c39825","variant":"runemastered"},"unique:the-unleashed:runemastered":{"outcomes":["FourBodyStrInt11VerisiumUnique1","FourBodyStrInt11VerisiumUnique2","FourBodyStrInt11VerisiumUnique3"],"parent":"unique:the-unleashed:regular","parent_base_ids":[2366],"recipe_source_sha":"a67e5b3c09c0f9775955d52b5c5f59e08c20d0bbb8fc355effdce91800c32f29","upgrade_sha":"0b52b84b365586de0895abc5c413d51f94c0e0844bde53d9a37634765abdc7ff","variant":"runemastered"},"unique:the-vertex:runemastered":{"outcomes":["FourHelmetDexInt5VerisiumUnique1"],"parent":"unique:the-vertex:regular","parent_base_ids":[2439],"recipe_source_sha":"29b4da9f6e1ee6fb481c67d7e53915ca17786ae7cbe80801056dc42f477f60b1","upgrade_sha":"abeab8d88e1e7fbe93c0a0e579c51e65477661523f0731ead30b17175fb2afdb","variant":"runemastered"},"unique:the-vile-knight:runemastered":{"outcomes":["FourHelmetStrDex5VerisiumUnique1"],"parent":"unique:the-vile-knight:regular","parent_base_ids":[2421],"recipe_source_sha":"edc8c3db27bfb765f8f7d74c9c164afe2a3bd2a8ca1fbff4c1be2605d34d10f8","upgrade_sha":"4dfc87fcf7e9ee798e5517ea82a00e3d45d21a8ca11e2e0e67c14eeac90ef618","variant":"runemastered"},"unique:threaded-light:runemastered":{"outcomes":["FourFocus2VerisiumUnique1"],"parent":"unique:threaded-light:regular","parent_base_ids":[2579],"recipe_source_sha":"e77c00786b48b4a9f0e156199152c46f247e64ea98a971e0eb02cfc31b3e6cee","upgrade_sha":"d74e48f50c77dc631af4ef18ee8a68cc85aae08b0f0fd5ca0f28f9f717c9a960","variant":"runemastered"},"unique:thrillsteel:runemastered":{"outcomes":["FourHelmetStr4VerisiumUnique1"],"parent":"unique:thrillsteel:regular","parent_base_ids":[2387],"recipe_source_sha":"d04c4281fea8add148e6e21ad0df33235544cf123d64f08a7da7c8cc5e84cb6c","upgrade_sha":"461bfce0bad558e2e8f871b4e6e0e4658927b50adce122d610bdcc1349284476","variant":"runemastered"},"unique:thunderfist:runemastered":{"outcomes":["FourGlovesDexInt6VerisiumUnique1"],"parent":"unique:thunderfist:regular","parent_base_ids":[2485],"recipe_source_sha":"f2b8f689a7d6f229408e073d2fa85f23991771de3d2a782191a4fbed9db1513a","upgrade_sha":"43e8eb39814367c2d00e230a547cc90edf9163ae152772d14f80bcd1a2914253","variant":"runemastered"},"unique:thunderstep:runemastered":{"outcomes":["FourBootsDex4VerisiumUnique1"],"parent":"unique:thunderstep:regular","parent_base_ids":[2497],"recipe_source_sha":"1c13e3938a5e909e05dc801522b8cf31e7474bafac53e4468b804dbe76e9ff21","upgrade_sha":"0c0d77c31dccaad198a8b97b4bf20f74865037bda2fa8f947f29b77a263dac4e","variant":"runemastered"},"unique:tidebreaker:runeforged":{"outcomes":["FourTwoHandMaceVerisium9"],"parent":"unique:tidebreaker:regular","parent_base_ids":[2093],"recipe_source_sha":"d08063a0be674514ab46ac379def33dd0fdccf2aaf6ccf3f4f47e1784411c8d3","upgrade_sha":"10f27fd746a4b0dfbcf58d4e6718bca75b56ba7c38bd6588e989fcc3b335b076","variant":"runeforged"},"unique:titanrot-cataphract:runemastered":{"outcomes":["FourBodyStr5VerisiumUnique1"],"parent":"unique:titanrot-cataphract:regular","parent_base_ids":[2300],"recipe_source_sha":"c185d349f230d4e2d6697e8f0e4050731b85a45f97438038affc7dd6fe0b146e","upgrade_sha":"34f917f037c387ac8c7b1ba2006e2321afc10827af63a6230760bfe7d4672578","variant":"runemastered"},"unique:trampletoe:runemastered":{"outcomes":["FourBootsStr4VerisiumUnique1"],"parent":"unique:trampletoe:regular","parent_base_ids":[2489],"recipe_source_sha":"196e0236d3e54f0d4c4cd25d2933bd4a3a1eb0b5f45fb10f85edbbae00924f82","upgrade_sha":"8f9fc35b9babc89708aa1e7fd706c4e91dac1cbe84a496b1a74222718718750d","variant":"runemastered"},"unique:treefingers:runemastered":{"outcomes":["FourGlovesStr2VerisiumUnique1"],"parent":"unique:treefingers:regular","parent_base_ids":[2444],"recipe_source_sha":"45c1576f582a8f1d1057a113d12463745c02c2d44cd596382141e8b82f7b72b1","upgrade_sha":"8fdbe3ebb4eeedb1cf918a38b5c3f4755aabe517a4fbf80e365095411361cb10","variant":"runemastered"},"unique:trenchtimbre:runeforged":{"outcomes":["FourOneHandMaceVerisium4"],"parent":"unique:trenchtimbre:regular","parent_base_ids":[2068],"recipe_source_sha":"895907edefee40d6ff27207ae6018501d36175e9d6d2d09175d2848011b6d990","upgrade_sha":"f70f8d4ecf4a169db4a0ff2a8fad89d0cfb8e8904df81dad21ae642f3e9f9877","variant":"runeforged"},"unique:trephina:runeforged":{"outcomes":["FourTwoHandMaceVerisium3"],"parent":"unique:trephina:regular","parent_base_ids":[2087],"recipe_source_sha":"e42fb68c6367fe1b5b66170b1c29b53018560ae71ebd85a269590bcb5b43c99f","upgrade_sha":"8ef3756ab7b8595d7d9bc6a1831304c5f0321aae4c9b7b416cad3e1e3a119384","variant":"runeforged"},"unique:twisted-empyrean:runemastered":{"outcomes":["FourTwoHandMaceUnique1VerisiumUnique1","FourTwoHandMaceUnique1VerisiumUnique2","FourTwoHandMaceUnique1VerisiumUnique3","FourTwoHandMaceUnique1VerisiumUnique4"],"parent":"unique:twisted-empyrean:regular","parent_base_ids":[3649],"recipe_source_sha":"96a577fd8912b968d443cbacc8bd8d4dd506cb98f2a62f4a47113e121c35d827","upgrade_sha":"78200a5ecd6d61eafbb1993b6b1967c2e693faf1bbb179fddd0eb1af95e7bd37","variant":"runemastered"},"unique:tyranny-s-grip:runeforged":{"outcomes":["FourSpearVerisium2a"],"parent":"unique:tyranny-s-grip:regular","parent_base_ids":[2099],"recipe_source_sha":"5dfa3027c215c54ce73555a025884a2e5d47767bffd9955625b3e58837590434","upgrade_sha":"64d72446143bd7ab231afbbcbdf9e573c28bbb193dd0f0c0a53c933feaa6eae9","variant":"runeforged"},"unique:tyranny-s-grip:runemastered":{"outcomes":["FourSpearVerisium2b"],"parent":"unique:tyranny-s-grip:regular","parent_base_ids":[2099],"recipe_source_sha":"5dfa3027c215c54ce73555a025884a2e5d47767bffd9955625b3e58837590434","upgrade_sha":"47b078b9a32bc42570ad3b31dc47829863de5d28fef5b79216015c5f2a2e2122","variant":"runemastered"},"unique:valako-s-vice:runemastered":{"outcomes":["FourGlovesStrDex4VerisiumUnique1"],"parent":"unique:valako-s-vice:regular","parent_base_ids":[2470],"recipe_source_sha":"2d88558613149fddc6871f99ad1612e0ad9ea209de56b3beeca61517251b80ab","upgrade_sha":"6aa3af7134966ff26fce85556a3b40af8793f83ed814342e8d579e489e36cf8a","variant":"runemastered"},"unique:veil-of-the-night:runemastered":{"outcomes":["FourHelmetStrInt4VerisiumUnique1"],"parent":"unique:veil-of-the-night:regular","parent_base_ids":[2429],"recipe_source_sha":"384f91114c414babf544f9427ec3b167df52e8672c068e155d8c182faf37024a","upgrade_sha":"c0af5d13e15c36b585c27a42a61ecc55d1e1367b8314743efc0113d11b335a20","variant":"runemastered"},"unique:vestige-of-darkness:runemastered":{"outcomes":["FourHelmetStrIntVerisiumUnique1"],"parent":"unique:vestige-of-darkness:regular","parent_base_ids":[2434],"recipe_source_sha":"4dc0785539c10765eb3dac26b5aad55a16d9567bed3609f683c0e67141e6a465","upgrade_sha":"4b86f8895a0fa3ec2cd96c7bb6314ebffee00a4f0368188e2e33fd7d6de55fc7","variant":"runemastered"},"unique:vis-mortis:runemastered":{"outcomes":["FourBodyInt12VerisiumUnique1"],"parent":"unique:vis-mortis:regular","parent_base_ids":[2337],"recipe_source_sha":"c95fc89edde6a783e70047e723903865f7e7676fea4e16ef597312d104aa9317","upgrade_sha":"e317792d49c83808db2fd996dead519326a12f2edd50f521fc3c449cc7aaba5d","variant":"runemastered"},"unique:visage-of-ayah:runemastered":{"outcomes":["FourHelmetInt3VerisiumUnique1"],"parent":"unique:visage-of-ayah:regular","parent_base_ids":[2408],"recipe_source_sha":"860c4ca26fc446654656a6aad13e05d038d666ee8fd1058e621687bdfbcc21f8","upgrade_sha":"7ef14ae37eca54a3ca160ea893999d6d1a7188f34b8ef49421ebf2754551cf70","variant":"runemastered"},"unique:voll-s-protector:runemastered":{"outcomes":["FourBodyStrInt5VerisiumUnique1"],"parent":"unique:voll-s-protector:regular","parent_base_ids":[2852],"recipe_source_sha":"ecb6773d1fe4726d2a80ad4e23e5a6e113062c8a70d00b1b88005e6ad13ecce7","upgrade_sha":"fa7eb657d5fd71f3ba0530b022865c874409a64451c974482cb1afd3187f584a","variant":"runemastered"},"unique:waistgate:runemastered":{"outcomes":["FourBelt9VerisiumUnique1","FourBelt9VerisiumUnique2","FourBelt9VerisiumUnique3","FourBelt9VerisiumUnique4"],"parent":"unique:waistgate:regular","parent_base_ids":[2653],"recipe_source_sha":"49cab2a77d961455e606691721572f58878626a0e915ed06467c86dd5354faa3","upgrade_sha":"4603c6edfd29dcc5773714e8b38775bc2e8ab0d18d5b5bdde514418fe9d01c80","variant":"runemastered"},"unique:wake-of-destruction:runemastered":{"outcomes":["FourBootsStrInt2VerisiumUnique1"],"parent":"unique:wake-of-destruction:regular","parent_base_ids":[2518],"recipe_source_sha":"032a9542deb6d382bcb200693c66b593eafef539a3e61a98d35243d9c2727928","upgrade_sha":"defe792eb9f68cf6a8109737dfd223b35308f242f07ebab07019c7b212cd1cbf","variant":"runemastered"},"unique:wandering-reliquary:runemastered":{"outcomes":["FourBodyStr6VerisiumUnique1"],"parent":"unique:wandering-reliquary:regular","parent_base_ids":[2301],"recipe_source_sha":"0e9faa427a91e27ef7d4f1ce71c844f63f7ee3a3c9c1753a357efab051f2fc48","upgrade_sha":"a2c4d1907e1da30485cfcb966f307021e783ca32bb2b5c51cb7117d0ee2408e3","variant":"runemastered"},"unique:wanderlust:runemastered":{"outcomes":["FourBootsInt2VerisiumUnique1"],"parent":"unique:wanderlust:regular","parent_base_ids":[2504],"recipe_source_sha":"34d4de523d21ed83ceb93b417d0b5049c3b97356cf99f5a4e6518b9b8e0da32c","upgrade_sha":"08e09e75dcd9f159b31fa367f4ba8f78a09a81f504c3fb14bb82ea578fefae1c","variant":"runemastered"},"unique:waveshaper:runemastered":{"outcomes":["FourBodyStrInt8VerisiumUnique1"],"parent":"unique:waveshaper:regular","parent_base_ids":[2363],"recipe_source_sha":"63c165b93b591d9e46aacd58f183a741edc2ce6dcc9d96eb5a2dec66ca5cfb52","upgrade_sha":"4b91fcea4433961689f4a48c06d5f792509068341fae766bf7ec88783dd72fff","variant":"runemastered"},"unique:widow-s-reign:runemastered":{"outcomes":["FourBodyStrDex7VerisiumUnique1"],"parent":"unique:widow-s-reign:regular","parent_base_ids":[2347],"recipe_source_sha":"086895951e79c6eaf0ede9f271a6cd421e14ea9da9441b2b0b14748e7283c5ab","upgrade_sha":"d4069affd47940002ed16dedbfdf80f6d4f9c1744a843420a05c59509b8f4e2d","variant":"runemastered"},"unique:widowhail:runeforged":{"outcomes":["FourBowVerisium1"],"parent":"unique:widowhail:regular","parent_base_ids":[2219],"recipe_source_sha":"0347526f36850ff442e58b01bc6c8ce39a5bbbb07a594fd728ca7f1bafd9746a","upgrade_sha":"6cba78d71108671e2963f110074458879eed8a361c87066444f75ad660fe2f40","variant":"runeforged"},"unique:window-to-paradise:runemastered":{"outcomes":["FourShieldStr4VerisiumUnique1"],"parent":"unique:window-to-paradise:regular","parent_base_ids":[2533],"recipe_source_sha":"4d468fa2f11e67a02af46bfcd389492a919a80e9df56fa5dfb267b18df29640e","upgrade_sha":"aa5c4677c0d222e72412926a4c6956e536243eca5d7866b098a84fb124cf5f43","variant":"runemastered"},"unique:windscream:runemastered":{"outcomes":["FourBootsInt5VerisiumUnique1"],"parent":"unique:windscream:regular","parent_base_ids":[2507],"recipe_source_sha":"ef2612ba0ff7255468b108861f59583eb8f9e2c84d18b4251dd2314fbede9027","upgrade_sha":"3e903487fb49db7038af5b8c4da2cbc4476698ae871151a97cf53fc24e8a70e2","variant":"runemastered"},"unique:wings-of-caelyn:runemastered":{"outcomes":["FourHelmetStr1VerisiumUnique1"],"parent":"unique:wings-of-caelyn:regular","parent_base_ids":[2384],"recipe_source_sha":"d3cbdff9a59fdf795681502b0b8aa6c7f823104471957f4db643d951f42c3fd0","upgrade_sha":"3de3fd9b14d1809ce5d872b7e6ee58c73f47573e082fdbe0603df1e6e19ae7ae","variant":"runemastered"},"unique:wondertrap:runemastered":{"outcomes":["FourBootsInt4VerisiumUnique1"],"parent":"unique:wondertrap:regular","parent_base_ids":[2506],"recipe_source_sha":"2e6028afa9d51b453c7794207cca90b861b44e7913716bccb2e3957c38368049","upgrade_sha":"4e764f6f302f0200d72720ff5b92fb90972fcfce01b6117222f1ecee2af75d71","variant":"runemastered"},"unique:wulfsbane:runemastered":{"outcomes":["FourShieldStr2VerisiumUnique1"],"parent":"unique:wulfsbane:regular","parent_base_ids":[2531],"recipe_source_sha":"397fef24b3217add27a74c75262d19f080d57f3ce34bc593de6a7ae66d901331","upgrade_sha":"2c5add3fbec67dd5793e9701ed003f54407c46f02c827c099c9f6fb454469206","variant":"runemastered"},"unique:yriel-s-fostering:runemastered":{"outcomes":["FourBodyDex11VerisiumUnique1"],"parent":"unique:yriel-s-fostering:regular","parent_base_ids":[2321],"recipe_source_sha":"c3872f34d780e6f1ea7077fa6857f1d98bbe7cd54440e5ae8254917e1439c970","upgrade_sha":"29087bbc067c72aab581c7a97676bdcf5ed242de44a6b44126d47efa9a952213","variant":"runemastered"},"unique:zerphi-s-serape:runemastered":{"outcomes":["FourBodyDexInt11VerisiumUnique1"],"parent":"unique:zerphi-s-serape:regular","parent_base_ids":[2381],"recipe_source_sha":"50828adb33bae0def01f0c8fae2b2ec153512edf12fec2ba2f914b35c3bfad5e","upgrade_sha":"5b9ace8e06f194218cc368ebd19f08bf5ca83dda9c1698ff31352d68914a8d6a","variant":"runemastered"}});
 function standardUpgradeArtReference(row){
  const witness=currentStandardUpgradeArtRefs[row.id],current=witness&&currentStandardUpgradeArtParents[witness.parent];
  const pin=standardUpgradeArtPins[row.id]||(current?{...current,...witness,current_witness:true}:null);
  if(!pin||row.kind!=='unique'||row.variant!==pin.variant||row.name!==pin.name||row.slot!==pin.slot||
     row.historical_identity||row.renamed_to||row.withdrawn_filter_notice||row.filter_statuses?.includes('removed')||row.thumbnail||
     row.named_upgrade_of!==pin.parent||row.id!==pin.parent.replace(/:regular$/,':'+pin.variant)||
     row.detail?.sha256!==pin.upgrade_sha)return null;
  const parent=index?.find(x=>x.id===pin.parent);
  if(!parent||parent.kind!=='unique'||parent.variant!=='regular'||parent.name!==pin.name||parent.slot!==pin.slot||
     parent.historical_identity||parent.renamed_to||parent.withdrawn_filter_notice||parent.filter_statuses?.includes('removed')||
     parent.detail?.sha256!==pin.parent_sha)return null;
  const art=parent.thumbnail;
  if(pin.current_witness){
   if(pin.version!=='1.0.1'||!art||!Number.isInteger(pin.unique_id)||!/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(pin.vaal_source))return null;
   if(pin.mode==='historic_standalone'){
    if(art.image!==pin.image||art.width!==pin.width||art.height!==pin.height||art.badge!=='0.5.5 art'||art.entry_id||Object.keys(art).length!==4)return null;
   }else if(pin.mode==='approved_ggg_ledger_standalone'){
    if(art.entry_id!==pin.ledger_entry||!parent.ledger_ids?.includes(pin.ledger_entry)||Object.keys(art).length!==1||pin.source!==pin.image||!/^https:\/\/web\.poecdn\.com\/gen\/image\/[A-Za-z0-9_=-]+\/[a-f0-9]+\/[A-Za-z0-9]+\.png$/.test(pin.image))return null;
   }else if(pin.mode==='approved_ledger_standalone'){
    if(art.entry_id!==pin.ledger_entry||!parent.ledger_ids?.includes(pin.ledger_entry)||Object.keys(art).length!==1)return null;
   }else return null;
  }else if(art?.image!==pin.image||art.width!==pin.width||art.height!==pin.height||art.badge||art.entry_id)return null;
  return {pin,parent};
 }

function renderNamedUpgrade(envelope,row){
 const g=envelope?.current_named_upgrade_101,r=envelope?.record;
 if(!g||!r||envelope.id!==row.id||g.id!==row.id||g.regular_id!==row.named_upgrade_of||
    !['runeforged','runemastered'].includes(row.variant)||g.variant!==row.variant||
    row.kind!=='unique'||r.kind!=='unique'||r.variant!==row.variant||r.name!==row.name||
    r.slot!==row.slot||g.guide_name!==row.name||g.slot!==row.slot||row.historical_identity||
    g.source?.version!=='1.0.1'||!/^https:\/\/vaal\.tools\/uniques\/[a-z0-9_]+\/$/.test(g.source.url)||!Array.isArray(g.outcomes)||!g.outcomes.length)return null;
 const section=create('section');section.dataset.currentNamedUpgrade='';
 section.append(create('h4','Upgrade recipe · 1.0.1'));
 for(const [ordinal,o] of g.outcomes.entries()){
  if(o.craft?.unique_item_id!==g.unique_id||o.craft.variant!==row.variant||
      o.craft.plain_base_id!==o.input_base?.id||o.craft.new_base_id!==o.output_base?.id||
      o.outcome_id!==o.output_base.internal_id?.split('/').at(-1)||!Array.isArray(o.ingredients))return null;
  const b=o.output_base,entry=create('section');entry.dataset.outcomeId=o.outcome_id;
  const input=o.input_base,prior=input.name.startsWith('Runemastered ')?'Runemastered ':input.name.startsWith('Runeforged ')?'Runeforged ':'';
  entry.append(create('h5',(g.outcomes.length>1?'Option '+(ordinal+1)+' · ':'')+b.name),create('p','Upgrade from '+prior+row.name+' ('+input.name+').'));
  const recipe=create('ul');
  for(const x of o.ingredients){if(!Number.isInteger(x.qty)||x.qty<=0||x.craft_id!==o.craft.id)return null;recipe.append(create('li',String(x.qty)+' × '+x.name));}
  entry.append(recipe);
  const facts=create('ul');let defences=0;
  for(const n of o.native||[]){
   if(n?.base_item_id!==b.id)continue;
   for(const [key,label] of [['armour','Armour'],['evasion','Evasion'],['energy_shield','Energy Shield'],['ward','Runic Ward']])
    if(Number.isInteger(n[key])&&n[key]>0){facts.append(create('li',label+': '+n[key]));defences++;}
  }
  const block=namedUpgradeBaseBlock(g,o);
  if(block!==null){const li=create('li','Base chance to block: '+block+'%');li.dataset.namedUpgradeBaseBlock='';facts.append(li);defences++;}
  if(defences)entry.append(create('p','Base defences (before modifiers)'),facts);
  const extra=namedUpgradeOutputFacts(g,o), listed=listedNamedUpgradeModifiers(g,o);
  for(const [title,lines] of [['Base weapon stats (before modifiers)',extra.weapon],['Built-in modifiers',extra.implicit],['Built-in skills (base item)',extra.grants],['Listed built-in modifiers',listed]]) {
   if(lines.length){const ul=create('ul');for(const line of lines)ul.append(create('li',line));entry.append(create('p',title),ul);}
  }
  const req=[['req_str','Strength'],['req_dex','Dexterity'],['req_int','Intelligence']].filter(([k])=>Number.isInteger(b[k])&&b[k]>0).map(([k,label])=>b[k]+' '+label);
  if(req.length)entry.append(create('p','Base attribute requirements: '+req.join(', ')));
  const q=o.reported_requirements;
  if(q&&g.id==='unique:snakebite:runemastered'&&q.level===38&&q.dex===48&&q.source==='https://poe2db.tw/us/Snakebite'){
   const p=create('p','Reported equip level: 38 '),a=create('a','PoE2DB ↗');a.href=q.source;a.target='_blank';a.rel='noopener noreferrer';p.append(a);entry.append(p);
  }
  if(q&&g.id==='unique:pledge-of-absolution:runemastered'&&g.unique_id===93&&o.craft.id===689&&
     o.craft.plain_base_id===2471&&o.craft.new_base_id===5561&&b.req_level===0&&b.req_str===36&&b.req_dex===36&&
     q.level===52&&q.str===36&&q.dex===36&&q.source==='https://poe2db.tw/us/Pledge_of_Absolution'){
   const p=create('p','Reported equip level: 52 '),a=create('a','PoE2DB ↗');a.href=q.source;a.target='_blank';a.rel='noopener noreferrer';p.append(a);entry.append(p);
  }
  section.append(entry);
 }
 const p=create('p'),a=create('a','Game-file recipe ↗'),regular=create('a','Standard '+row.name+' →');
 a.href=g.source.url;a.target='_blank';a.rel='noopener noreferrer';regular.href='#item='+encodeURIComponent(g.regular_id);
 p.append(a,' · ',regular);section.append(p);
 const artReference=standardUpgradeArtReference(row);
 if(artReference&&g.unique_id===artReference.pin.unique_id&&g.regular_id===artReference.pin.parent&&
    JSON.stringify(g.outcomes.map(o=>o.outcome_id))===JSON.stringify(artReference.pin.outcomes)&&
    (!artReference.pin.current_witness||(g.source.url===artReference.pin.vaal_source&&g.source.sha256===artReference.pin.recipe_source_sha&&
      JSON.stringify(g.regular_parent_bases.map(b=>b.id).sort((a,b)=>a-b))===JSON.stringify([...artReference.pin.parent_base_ids].sort((a,b)=>a-b))))){
  const pin=artReference.pin,note=create('p','Standard item image: '+pin.name+' · '+pin.version+' · Artwork: Grinding Gear Games. ');
  note.dataset.standardItemImageDetails=row.id;
  const source=create('a',pin.mode==='approved_ggg_ledger_standalone'?'GGG · standard item artwork source ↗':'PoE2DB · standard item artwork source ↗');source.href=pin.source;source.target='_blank';source.rel='noopener noreferrer';
  note.append(source);
  if(pin.current_witness){const currentSource=create('a','Vaal Tools · current standard item ↗');currentSource.href=pin.vaal_source;currentSource.target='_blank';currentSource.rel='noopener noreferrer';note.append(' · ',currentSource);}
  section.append(note);
 }
 return section;
}
 function renderDetails(parent, record, sources, sample, ranges, comparisons, chargeObservation, row, reviewed, importedProfile=false, officialArmourFields=[], envelope=null, mountedSocketStats=false, named101Stats=false) {
  const special=envelope?.historical_special_lookup;
  const specialExact={
    'unique:demigod-s-virtue:regular':["Demigod's Virtue",'Helmet','Golden Visage','race_prize','https://www.pathofexile.com/forum/view-thread/3782632','https://poe2db.tw/us/Demigods_Virtue','https://poe2db.tw/us/Unrevealed'],
    'unique:the-dancing-dervish:regular':['The Dancing Dervish','One Hand Sword','Scimitar','drop_disabled_report','https://poe2db.tw/us/Unrevealed','https://poe2db.tw/us/The_Dancing_Dervish','https://www.poe2wiki.net/wiki/The_Dancing_Dervish']
  }[row.id];
  if(special&&specialExact&&row.historical_identity===true&&row.historical_special_lookup===specialExact[3]&&envelope.id===row.id&&
     row.kind==='unique'&&record.kind==='unique'&&row.variant==='regular'&&record.variant==='regular'&&
     row.name===record.name&&row.name===specialExact[0]&&special.name===row.name&&row.slot===record.slot&&row.slot===specialExact[1]&&special.slot===row.slot&&
     special.base===specialExact[2]&&special.type===specialExact[3]&&special.primary===specialExact[4]&&special.db===specialExact[5]&&special.secondary===specialExact[6]){
   const section=create('section');section.dataset.historicalSpecialLookup=special.type;
   section.append(create('p',special.note),create('h4',special.base+' · Older item'));
   const details=create('ul');for(const line of special.details)details.append(create('li',line));section.append(details);
   const refs=create('p');for(const [i,[label,url]] of [[special.primary_label,special.primary],['PoE2DB item ↗',special.db],[special.secondary_label||'Drop-disabled item list ↗',special.secondary]].entries()){
    const link=create('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';if(i)refs.append(' · ');refs.append(link);
   }
   section.append(refs);parent.replaceChildren(section);return false;
  }
  const oldDisabled=envelope?.historical_disabled_101;
  const disabledExact={'unique:forgotten-by-time:regular':['Forgotten By Time','Tablet',10009,'0.5.0'],
    'unique:the-remembered-tales:regular':['The Remembered Tales','Sanctum Relic',10016,'0.3.0']}[row.id];
  if(disabledExact&&oldDisabled&&row.historical_identity&&row.historical_disabled_101===true&&envelope.id===row.id&&
     row.kind==='unique'&&record.kind==='unique'&&row.variant==='regular'&&record.variant==='regular'&&
     row.name===record.name&&row.name===disabledExact[0]&&row.slot===record.slot&&row.slot===disabledExact[1]&&
     oldDisabled.raw_id===disabledExact[2]&&oldDisabled.patch_version===disabledExact[3]&&oldDisabled.version==='1.0.1'){
   const section=create('section');section.dataset.historicalDisabled101='';
   const note=create('p',oldDisabled.note),official=create('a','GGG '+oldDisabled.patch_version+' notes ↗');
   official.href=oldDisabled.official;official.target='_blank';official.rel='noopener noreferrer';note.append(' ',official);
   const effects=create('ul');for(const line of oldDisabled.older_effects)effects.append(create('li',line));
   const refs=create('p'),archive=create('a','Older item record ↗'),database=create('a','PoE2DB item ↗');
   archive.href=oldDisabled.raw_source;database.href=oldDisabled.db;
   for(const a of [archive,database]){a.target='_blank';a.rel='noopener noreferrer';}
   refs.append(archive,' · ',database);
   section.append(note,create('h4','Older '+oldDisabled.base+' effects'),effects,refs);parent.replaceChildren(section);return false;
  }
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
  const updateRows=document.createElement('dl');
  const proofOfChange=sources?.[record.change_source];
  const separatedPatch=record.kind==='unique'&&row.kind==='unique'&&record.name===row.name&&
   record.variant===row.variant&&record.change_evidence==='documented_change'&&
   proofOfChange?.kind==='official'&&proofOfChange.version==='1.0.0'&&proofOfChange.item_keys?.includes(row.id);
  const standard=[['Base item','base_name'],['Required level','required_level'],['Strength requirement','str'],
   ['Dexterity requirement','dex'],['Intelligence requirement','int'],['Armour','armour'],['Evasion','evasion'],
   ['Energy Shield','energy_shield'],['Runic Ward','runic_ward'],['Implicit modifiers','implicits'],
   ['Explicit modifiers','mods'],['Roll ranges','rolls']];
  const labels={movement_speed_percent:'Movement speed bonus',added_physical_attack_damage:'Added Physical damage to Attacks',
   granted_skill:'Granted skill',attacks_per_second:'Attacks per second',reload_time_seconds:'Reload time',base_critical_hit_chance_percent:'Base critical hit chance',
   day2_launch_hotfix:'Earlier Hotfix 5 recovery',re_enablement:'Availability in the patch notes',documented_update:'Documented change',existing_copy_policy:'Existing copies and Divine Orbs',new_copy_policy:'What needs a new copy',
   max_life:'Maximum Life',evasion_and_energy_shield_percent:'Increased Evasion and Energy Shield',
   maximum_power_charges:'Maximum Power Charges',physical_attack_damage_leeched_as_life_percent:'Physical Attack Damage leeched as Life',
   damage_while_leeching_percent:'Increased damage while leeching',area_of_effect_percent:'Increased area of effect',
   movement_speed_at_full_life_percent:'Increased movement speed at full Life',added_strength:'Added Strength',added_evasion_rating:'Added Evasion Rating'};
  const fieldLabel=k=>labels[k]||k.charAt(0).toUpperCase()+k.slice(1).replace(/_(?:percent|seconds)$/,'').replaceAll('_',' ');
  const leagueReference=reviewed?.length?null:uniqueRollReference(record,row,sources,!!(envelope&&currentNamedBeltSlots(envelope,row)));
  const lookup=record.kind==='unique'?itemCardReferenceLink(record,row,sources,reviewed):null;
  const namedCharm=importedProfile==='projected'&&row.slot==='Charm'&&envelope?.current_projected_tooltip?.profile_kind==='charm'&&
   envelope.current_projected_tooltip.name===row.name&&envelope.current_projected_tooltip.slot===row.slot&&envelope.id===row.id;
  const direct=namedCharm?null:directCardReference(record,row,sources,reviewed,lookup);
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
  // Order the supplied facts. Missing fields are not stats, even for gear.
  const knownKeys=new Set(standard.map(([,k])=>k));
  const supplemental=Object.keys(record.fields||{}).filter(k=>!knownKeys.has(k)&&
   /^[a-z][a-z0-9_]{0,79}$/.test(k)&&record.fields[k].status==='official').sort((a,b)=>
   Number(a.includes('copy_policy'))-Number(b.includes('copy_policy'))||a.localeCompare(b));
  const timing={
   'unique:twisted-empyrean:regular':['Twisted Empyrean','Two Hand Mace','Aberrant Sledge','twisted_empyrean',
    'granted_skill_attack_time','Starborn Onslaught','starborn_onslaught','1.5','1.2',
    'Starborn Onslaught now adds 1.5 seconds to attack time. Previously its total attack time was 1.2 seconds.'],
   'unique:fury-of-the-king:regular':['Fury of the King','Talisman','Ashbark Talisman','fury_of_the_king',
    'molten_crash_attack_time','Molten Crash','molten_crash','0.65','0.55',
    'Molten Crash now has 0.65 seconds Added Attack Time. The old 0.55 seconds was Total Attack Time.'],
   'unique:the-ordained:regular':['The Ordained','Spear','Grand Spear','the_ordained',
    'righteous_descent_change','Righteous Descent','righteous_descent','2.5','2',
    'Righteous Descent now works with supports for skills that leap into the air. It now has 2.5 seconds added to its attack time; the previous note specified 2 seconds total.']
  };
  for(const [label,key] of [...standard,...supplemental.map(k=>[fieldLabel(k),k])]){
   const field=record.fields?.[key];
   if(field?.status!=='official'||field.value==null)continue;
   const value=field.value;
   const unit=typeof value==='string'?'':key.endsWith('_percent')?'%':key.endsWith('_seconds')?' s':'';
   const status=envelope?.official_launch_status;
   const thunderstepReturn=row.id==='unique:thunderstep:regular'&&record.name==='Thunderstep'&&
    !row.historical_identity&&status?.name===record.name&&status.state==='disabled_at_launch_reenable_planned'&&
    status.source==='https://pathofexile2.com/news/11223'&&status.announced==='2026-12-16T04:45:35Z'&&
    field.source==='ggg-100-catalogue-documented-thunderstep';
   const message=thunderstepReturn&&key==='re_enablement'?
    'The 1.0 launch notes listed Thunderstep as obtainable again, without naming a drop source.':
    thunderstepReturn&&key==='existing_copy_policy'?
    'Existing copies are unaffected by this rework. Thunderous Impact requires a new copy.':format(value)+unit;
   const knightErrantChange=key==='documented_update'&&row.id==='unique:the-knight-errant:regular'&&
    record.name==='The Knight-errant'&&row.name===record.name&&row.slot==='Boots'&&record.slot===row.slot&&
    row.variant==='regular'&&record.variant===row.variant&&!row.historical_identity&&
    field.source==='ggg-100-catalogue-documented-the-knight-errant'&&record.change_source===field.source&&
    proofOfChange?.kind==='official'&&proofOfChange.version==='1.0.0'&&
    proofOfChange.passage==='The Knight-errant: Iron Reflexes removed; Valour replaces Rage'&&
    typeof message==='string'&&message.startsWith('1.0 patch notes: Gain 1 Valour per metre travelled;');
   const exactOldCopy=key==='existing_copy_policy'&&row.variant==='regular'&&record.variant===row.variant&&
    row.name===record.name&&!row.historical_identity&&field.source===record.change_source&&
    proofOfChange?.kind==='official'&&proofOfChange.version==='1.0.0'&&proofOfChange.item_keys?.includes(row.id);
   const carnageOldCopy=exactOldCopy&&row.id==='unique:carnage-heart:regular'&&record.name==='Carnage Heart'&&
    field.source==='ggg-1-0-carnage-heart'&&record.fields.damage_while_leeching_percent?.value===50&&
    record.fields.physical_attack_damage_leeched_as_life_percent?.value===25;
   const alphasOldCopy=exactOldCopy&&row.id==='unique:alpha-s-howl:regular'&&record.name==="Alpha's Howl"&&
    field.source==='ggg-100-unique-quantified-alpha-s-howl'&&
    envelope?.before_comparisons?.source===proofOfChange.url&&
    envelope.before_comparisons.rows?.some(prior=>prior.field==='base_spirit'&&prior.unit==='points'&&prior.value===100)&&
    record.fields.documented_update?.value?.startsWith('1.0 patch notes: +60 Spirit. New copies grant Werewolf Pack.');
   const displayed=knightErrantChange?message.replace('1.0 patch notes: ','1.0 patch notes: No longer grants Iron Reflexes. '):
    carnageOldCopy?'Check your old copy for increased Damage while Leeching before spending a Divine Orb. If it already has that modifier, a Divine can update it to 50%. It won’t add the new 25% Physical Attack Damage life leech; that requires a new copy. Older copies keep their old Life Leech modifiers.':
    alphasOldCopy?'If your old Alpha’s Howl has +100 Spirit, keep it as-is to keep that bonus. A Divine Orb changes it to +60 Spirit; it won’t add Werewolf Pack or apply the other rework changes.':message;
   const earlierCraftAmount=validatedCrafting101(envelope,row)&&
    ((['crafting:ancient-concentrated-liquid-fear:regular','crafting:concentrated-liquid-fear:regular'].includes(row.id)&&key==='crafting_outcome')||
     (row.id==='crafting:ancient-liquid-despair:regular'&&['emerald_outcome','sapphire_outcome'].includes(key)));
   const officialDisplay=earlierCraftAmount?displayed.replace('Amount not published.','Amount not listed in the 1.0.0 patch notes.'):displayed;
   const source=field?.source&&sources?.[field.source];
   // Scope the name-only wording to the original 1.0 announcement, not the
   // separately displayed current item stats or its availability.
   const exactNameOnly=key==='announcement'&&record.kind==='unique'&&row.kind==='unique'&&
    record.name===row.name&&record.variant==='regular'&&row.variant==='regular'&&!row.historical_identity&&
    source?.kind==='official'&&source.version==='1.0.0'&&source.item_keys?.includes(row.id)&&
    ['GGG announced this Unique in 1.0. This entry does not verify its stats, roll ranges, or how to get it.',
     'GGG announced this Unique in 1.0. The patch note does not give its item stats or where to get it.'].includes(officialDisplay);
   const conciseAnnouncement=key==='announcement'&&(leagueReference||direct||importedProfile==='projected'||
    importedProfile&&['unique:abyssus:regular','unique:fidelio:regular','unique:kaom-s-roots:regular','unique:nightwalker:regular','unique:the-leviathan:regular','unique:the-wanderer:regular'].includes(row.id)||
    exactNameOnly&&named101Stats);
   const dd=create('dd',conciseAnnouncement?'GGG announced this Unique in 1.0.':
    exactNameOnly?'GGG’s 1.0 notes: name only.':officialDisplay);
   if(key==='announcement'&&row.id==='unique:echo-of-kalandra:regular'&&envelope?.id===row.id&&
      [row,record].every(x=>x.name==='Echo of Kalandra'&&x.kind==='unique'&&x.slot==='Two Hand Sword'&&x.variant==='regular'&&!x.historical_identity)&&
      field.source==='ggg-100-unique-name-only-echo-of-kalandra'&&field.source===record.change_source&&
      source?.kind==='official'&&source.version==='1.0.0'&&source.item_keys?.includes(row.id)&&
      source.url==='https://pathofexile2.com/community/post/683#:~:text=New%20Unique%20item%3A%20Echo%20of%20Kalandra.%20%28previously%20Iter%20Exilium%29'){
    const note=create('span','Not obtainable yet. GGG hasn’t enabled this sword because of crashes. Wait for their availability announcement. ');
    note.dataset.echoAvailability101='';
    const link=create('a','GGG’s Dec. 24 update ↗');
    link.href='https://www.reddit.com/r/PathOfExile2/comments/1yo2f7m/comment/19ul86r0e5p1h/';
    link.target='_blank';link.rel='noopener noreferrer';note.append(link);
    dd.replaceChildren(note);
   }
   const soulProof=envelope?.current_caster_grant_baseline;
   if(key==='granted_skill'&&row.id==='base:rending-staff:regular'&&envelope?.id===row.id&&!row.historical_identity&&
      [row,record].every(x=>x.name==='Rending Staff'&&x.slot==='Staff'&&x.kind==='base'&&x.variant==='regular')&&
      value==='Soul Rend'&&field.source==='ggg-1-0-rending-staff-soul-rend'&&field.source===record.change_source&&
      source?.url==='https://pathofexile2.com/community/post/683#:~:text=New%20Skill%3A%20Soul%20Rend'&&
      soulProof?.build==='1.0.0c'&&soulProof.skill==='Soul Rend'&&soulProof.skill_id===566&&soulProof.level===9&&
      soulProof.base_id===2203&&soulProof.metadata_id==='Metadata/Items/Weapons/TwoHandWeapons/Staves/FourStaff7'&&
      soulProof.source==='https://vaal.tools/items/staff_rending_staff/'){
    const note=create('small','Base skill level: 9 · '),link=create('a','1.0.0c game files ↗');
    note.dataset.itemCasterGrantBaseline='';
    link.href=soulProof.source;link.target='_blank';link.rel='noopener noreferrer';note.append(link);
    dd.append(create('br'),note);
   }
   if(key==='granted_gem_level_roll'&&row.id==='unique:sunsplinter:regular'&&separatedPatch&&
      source?.url==='https://pathofexile2.com/community/post/683#:~:text=Sunsplinter'&&field.source===record.change_source&&
      value==='+2/+1/+1 to Fire/Cold/Lightning skills at random (previously +3/+2/+1)'&&before&&
      comparisons?.rows?.some(f=>isFormerSunsplinterDistribution(record,comparisons,f))&&
      envelope?.current_weapon_tooltip?.build==='1.0.0b'&&
      envelope.current_weapon_tooltip.by_copy?.includes('Fire, Cold and Lightning Skill levels receive +1, +1 and +2, one value per element.')){
    const link=create('a','Read official source ↗');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
    dd.replaceChildren('GGG rebalanced how the three Skill level bonuses are distributed. ',link);
    updateRows.append(create('dt','Random elemental Skill level bonuses'),dd);
    continue;
   }
   const conflict={
    'unique:atziri-s-contempt:regular':["Atziri's Contempt",'Spear','Pronged Spear','atziri_s_contempt',
     'granted_skill_attack_time','Shattering Spite','shattering_spite','Shattering_Spite',
     'Shattering Spite now adds 0.45 seconds to attack time. Previously its total attack time was 0.35 seconds.',
     'Added attack time disagrees between the sources.',
     '1.0.0b skill data: +0.50 s added attack time.',
     'GGG 1.0 launch notes: +0.45 s added attack time. Earlier: 0.35 s total attack time.'],
    'unique:atziri-s-rule:regular':["Atziri's Rule",'Staff','Reflecting Staff','atziri_s_rule',
     'granted_skill_projectiles','Mirror of Refraction','mirror_of_refraction','Mirror_of_Refraction',
     'Shattering the mirrors from Mirror of Refraction no longer creates additional projectiles.',
     'The skill data lists copies. The launch notes discuss additional projectiles.',
     '1.0.0b skill data: a projectile that shatters a mirror is copied 7 times.',
     'GGG 1.0 launch notes: shattering mirrors no longer creates additional projectiles. The notes do not say how this relates to the listed copies.']
   };
   if(Object.hasOwn(conflict,row.id)){
    const [name,slot,base,itemSlug,fieldKey,skill,skillSlug,dbSlug,officialCopy,summary,current,launch]=conflict[row.id];
    const profile=envelope?.current_weapon_tooltip;
    if(key===fieldKey&&value===officialCopy&&separatedPatch&&field.source===record.change_source&&
       [row,record].every(item=>item.name===name&&item.slot===slot&&item.kind==='unique'&&item.variant==='regular')&&
       !row.historical_identity&&profile?.build==='1.0.0b'&&profile.name===name&&profile.base===base&&profile.grants?.includes(skill)&&
       profile.primary_source==='https://vaal.tools/uniques/'+itemSlug+'/'&&source?.kind==='official'&&source.version==='1.0.0'&&
       source.item_keys?.includes(row.id)&&source.url?.startsWith('https://pathofexile2.com/community/post/683/comment/1831#:~:text=')){
     const sourceLink=(href,text)=>{
      const a=create('a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
     };
     const shown=create('p',current+' ');
     shown.append(sourceLink('https://vaal.tools/skills/'+skillSlug+'/','Vaal skill data ↗'),' · ',
      sourceLink('https://poe2db.tw/us/'+dbSlug,'PoE2DB skill data ↗'));
     const official=create('p',launch+' ');
     official.append(sourceLink(source.url,'GGG launch notes ↗'));
     dd.dataset.itemSkillSourceConflict=skillSlug;
     dd.replaceChildren(create('p',summary),shown,official);
     updateRows.append(create('dt',skill),dd);
     continue;
    }
   }
   if(Object.hasOwn(timing,row.id)){
    const [name,slot,base,itemSlug,fieldKey,skill,skillSlug,added,older,officialCopy]=timing[row.id];
    const profile=envelope?.current_weapon_tooltip;
    if(key===fieldKey&&value===officialCopy&&separatedPatch&&field.source===record.change_source&&
       [row,record].every(item=>item.name===name&&item.slot===slot&&item.kind==='unique'&&item.variant==='regular')&&
       !row.historical_identity&&profile?.build==='1.0.0b'&&profile.base===base&&profile.grants?.includes(skill)&&
       profile.primary_source==='https://vaal.tools/uniques/'+itemSlug+'/'&&source?.kind==='official'&&source.version==='1.0.0'&&
       source.item_keys?.includes(row.id)&&source.url?.startsWith('https://pathofexile2.com/community/post/683/comment/1831#:~:text=')){
     dd.dataset.itemSkillTimingComparison=skillSlug;
     const timingLink=(url,text)=>{
      const a=create('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
     };
     const live=create('p','1.0 · Added attack time: +'+added+' s · ');
     live.dataset.itemSkillTimingCurrent='';
     live.append(timingLink('https://vaal.tools/skills/'+skillSlug+'/','Current skill data ↗'));
     const prior=create('p','Before 1.0 · Total attack time: '+older+' s · ');
     prior.dataset.itemSkillTimingOlder='';
     prior.append(timingLink(source.url,'GGG patch comparison ↗'));
     dd.replaceChildren(live,prior);
     if(skill==='Righteous Descent')dd.append(create('p','Righteous Descent now works with supports for skills that leap into the air.'));
     updateRows.append(create('dt',skill),dd);
     continue;
    }
   }
   if(key==='glory_per_second_during_life_flask'&&value===10&&row.id==='unique:meginord-s-girdle:regular'&&
      envelope?.id===row.id&&!row.historical_identity&&separatedPatch&&field.source==='ggg-1-0-meginord-s-girdle'&&
      [row,record].every(item=>item.name==="Meginord's Girdle"&&item.slot==='Belt'&&item.kind==='unique'&&item.variant==='regular')){
    dd.dataset.itemGloryRecent='';
    dd.replaceChildren('Skills that require Glory generate 10 Glory per second if you used a Life Flask in the past 4 seconds. ');
    for(const [caption,href] of [['Current item ↗','https://vaal.tools/uniques/meginord_s_girdle/'],
     ['Current wording ↗','https://poe2k.com/db/uniques/meginords-girdle'],['GGG 1.0 change ↗',source.url]]){
     const link=create('a',caption);link.href=href;link.target='_blank';link.rel='noopener noreferrer';dd.append(link,' ');
    }
    wrap.append(create('dt','Glory after Life Flask use'),dd);
    continue;
   }
   const maceCurrent=key==='implicits'&&record.kind==='base'&&row.kind==='base'&&
    record.slot==='One Hand Mace'&&row.slot===record.slot&&!row.historical_identity&&
    record.variant===row.variant&&record.name===row.name&&
    ['base:crown-mace:regular','base:plated-mace:regular','base:marching-mace:runeforged'].includes(row.id)&&
    Array.isArray(value)&&value.length===1&&value[0]==='Empowered Slams have a 20–25% chance to Aftershock'&&
    source?.kind==='official'&&source.version==='1.0.0'&&source.item_keys?.includes(row.id);
   if(maceCurrent){
    const current=create('dd','(20–25)% Surpassing chance for Empowered Slams to cause an Aftershock');
    const dataLink=create('a','Current item data ↗'), oldLink=create('a','Read official source ↗');
    // The Marching Mace source has the exact Runeforging subsection on this URL.
    dataLink.href='https://poe2db.tw/us/'+row.name.replaceAll(' ','_');
    oldLink.href=source.url;
    for(const a of [dataLink,oldLink]){a.target='_blank';a.rel='noopener noreferrer';}
    current.append(' ',dataLink);dd.append(' ',oldLink);
    wrap.append(create('dt',label),current);
    updateRows.append(create('dt',label),dd);
    continue;
   }
   if(!(paired&&key===modKey)&&source?.kind==='official'&&/^https:\/\/(?:www\.)?(?:pathofexile2\.com|pathofexile\.com|store\.steampowered\.com|steamcommunity\.com)\//.test(source.url||'')){
    // Regular bases only. Preserve the launch notes when the 1.0 item records disagree.
    const regular=record.kind==='base'&&row.kind==='base'&&record.variant==='regular'&&row.variant==='regular'&&
     !row.historical_identity&&row.name===record.name&&source.version==='1.0.0'&&source.item_keys?.includes(row.id);
    const listed=regular&&row.id==='base:enlightened-robe:regular'&&record.name==='Enlightened Robe'&&key==='required_level'&&value===67?'73':
     regular&&row.id==='base:gemini-crossbow:regular'&&record.name==='Gemini Crossbow'&&key==='reload_time_seconds'&&value===1.1?'0.8 s':null;
    if(listed){
     const current=create('dd',listed+' · '),dataLink=create('a','1.0 item data ↗');
     dataLink.href='https://pathofmuffins.com/items/'+row.id.split(':')[1];
     dataLink.target='_blank';dataLink.rel='noopener noreferrer';current.append(dataLink);
     wrap.append(create('dt',label),current,create('dt','GGG notes'),dd);
    }
    const link=create('a','Read official source ↗'); link.href=source.url;
    link.target='_blank';link.rel='noopener noreferrer';dd.append(' ',link);
    if(listed)continue;
   }
   const crossbowImplicit={
    'base:dyad-crossbow:regular':['Dyad Crossbow','ggg-1-0-equipment','Rain Skills fire one additional projectile.','rain'],
    'base:gemini-crossbow:regular':['Gemini Crossbow','ggg-1-0-equipment','Rain skills fire one additional projectile','rain'],
    'base:varnished-crossbow:regular':['Varnished Crossbow','ggg-1-0-dec11','Loads an additional bolt.','bolt'],
    'base:engraved-crossbow:regular':['Engraved Crossbow','ggg-1-0-dec11','Loads an additional bolt.','bolt']
   }[row.id];
   if(crossbowImplicit&&[row,record].every(x=>x.name===crossbowImplicit[0]&&x.kind==='base'&&x.slot==='Crossbow'&&x.variant==='regular'&&!x.historical_identity&&!x.renamed_to)&&
      field.source===crossbowImplicit[1]+':'+row.id+':implicit'&&source?.kind==='official'&&source.version==='1.0.0'&&source.item_keys?.includes(row.id)){
    if(key==='implicits'&&Array.isArray(value)&&value.length===1&&value[0]===crossbowImplicit[2]){
     const note=create('p',crossbowImplicit[3]==='rain'?'Rain skills fire one extra projectile. This doesn’t add a projectile to ordinary bolt shots.':
      'You can fire one more bolt before reloading. This doesn’t add a projectile to each shot.');
     note.dataset.exactOfficialCrossbow=crossbowImplicit[3];dd.append(note);
    }
    if(key==='existing_copy_policy'&&row.id==='base:gemini-crossbow:regular'&&value==='Not affected by this implicit change'){
     // Keep the official source link and clarify that the change does not apply to older copies.
     dd.firstChild.textContent='Existing copies do not gain this new implicit.';
    }
   }
   if(paired&&key==='implicits'&&row.id==='base:tribal-bow:regular'&&row.kind==='base'&&record.kind==='base'&&
      row.variant==='regular'&&record.variant===row.variant&&row.slot==='Bow'&&record.slot===row.slot&&
      row.name==='Tribal Bow'&&record.name===row.name&&!row.historical_identity&&
      field.source==='ggg-1-0-dec11:base:tribal-bow:regular:implicit'&&value[0]==='+1 to Poison target limit.'){
    const help=create('span','Each enemy can have one more of your Poisons at the same time. ');
    const link=create('a','Current item data ↗');
    help.dataset.tribalPoisonClarity='';
    link.href='https://vaal.tools/items/bow_tribal_bow/';link.target='_blank';link.rel='noopener noreferrer';
    help.append(link);dd.append(' ',help);
   }
   if(paired&&key===modKey)decision.append(create('dt',key==='mods'?'1.0 · Explicit modifier':'1.0 · Implicit modifier'),dd);
   else if(paired&&key==='existing_copy_policy')decision.append(create('dt','Your existing copy'),dd);
   else if(separatedPatch&&field.source===record.change_source&&
    (['documented_update','existing_copy_policy','new_copy_policy'].includes(key)||officialArmourFields.includes(key)))updateRows.append(create('dt',label),dd);
   else wrap.append(create('dt',label),dd);
  }
  // Reuse the lookup once the exact name, base and current announcement have passed the league check.
  let lookupNote=leagueReference?leagueWeaponNote(record,row,lookup):null;
  if(!namedCharm&&!lookupNote&&lookup&&!direct){
   lookupNote=create('p');
   lookupNote.append(lookup,' · Version may differ.');
  }
  const currentReference=currentItemReference(record,row,envelope);
  const silksRegular=renderExactSilksRegular(envelope,row,record);if(silksRegular)currentReference.unshift(silksRegular);
  if(row.id==='unique:the-dark-defiler:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(item=>item.name==='The Dark Defiler'&&item.kind==='unique'&&item.slot==='Sceptre'&&item.variant==='regular')&&
     record.current_item_reference?.item_id===220&&envelope.current_weapon_tooltip?.base==='Rattling Sceptre'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/the_dark_defiler/'&&
     envelope.current_weapon_tooltip.native.includes('Gain 5% of Damage as Chaos Damage per Undead Minion')){
   const note=create('p'),source=create('a','GGG’s 0.1.1 notes ↗');
   note.dataset.olderNamedUniqueNote='';
   source.href='https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Dark%20Defiler%20Unique%20Sceptre';
   source.target='_blank';source.rel='noopener noreferrer';
   note.append(create('strong','Early Access 0.1.1:'),' The bonus rose from 3% to 5% of damage as extra Chaos Damage per Undead Minion. A Divine Orb could update existing copies in that patch. ',source);
   currentReference.push(note);
  }
  const affinity=envelope.current_projected_tooltip;
  if(row.id==='unique:conqueror-s-demand:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(item=>item.name==="Conqueror's Demand"&&item.kind==='unique'&&item.slot==='Jewel'&&item.variant==='regular')&&
     affinity?.source_name==="Pale Sovereign's Demand"&&affinity.base==='Diamond'&&
     affinity.primary_source==='https://vaal.tools/uniques/pale_sovereign_s_demand/'&&
     affinity.secondary_source==='https://poe2db.tw/us/Pale_Sovereigns_Demand'&&
     affinity.native.includes('Grants a random Lesser Affinity')&&affinity.native.includes('Grants a random Moderate Affinity')){
   const note=create('p','Affinity bonuses unlock as you equip items with a matching modifier. Each item counts once per Affinity, even if it has several matching modifiers. ');
   note.dataset.paleSovereignAffinity='';
   const src=create('a','How Affinity works ↗');src.href='https://vaal.tools/mechanics/affinity_modifier/';
   src.target='_blank';src.rel='noopener noreferrer';note.append(src);
   currentReference.push(note);
   if(affinity.build==='1.0.0b'&&affinity.native.includes('Limited to: 1')){
    const greater=create('p','Pale Sovereign’s Demand can roll zero or one random Greater Affinity. ');
    greater.dataset.paleSovereignGreaterCount='1.0.0c';
    const proof=create('a','1.0.0c named item data ↗');
    proof.href='https://vaal.tools/uniques/pale_sovereign_s_demand/#:~:text=Greater%20Affinity';
    proof.target='_blank';proof.rel='noopener noreferrer';greater.append(proof);currentReference.push(greater);
   }
  }
  if(row.id==='unique:the-watcher-in-the-dark:regular'&&envelope?.id===row.id&&!row.historical_identity&&
     [row,record].every(item=>item.name==='The Watcher in the Dark'&&item.kind==='unique'&&item.slot==='Staff'&&item.variant==='regular')&&
     record.current_item_reference?.item_id===482&&envelope.current_weapon_tooltip?.base==='Rotwood Oar'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/the_watcher_in_the_dark/'&&
     envelope.current_weapon_tooltip.grants.includes('Abyssal Pact')){
   const note=create('p','Cast Abyssal Pact to take some Life from a minion that can take damage and deal that much Physical damage around it. The staff’s separate explosion happens when a minion dies. ');
   note.dataset.watcherAbyssalPact='';
   const src=create('a','Exact Abyssal Pact skill ↗');
   src.href='https://vaal.tools/skills/abyssal_pact/';src.target='_blank';src.rel='noopener noreferrer';note.append(src);
   currentReference.push(note);
  }
  if(row.id==='unique:igniferis:regular'&&envelope?.id===row.id&&!row.historical_identity&&
     [row,record].every(item=>item.name==='Igniferis'&&item.kind==='unique'&&item.slot==='Amulet'&&item.variant==='regular')&&
     record.change_source==='ggg-100-catalogue-documented-igniferis'&&
     envelope.reviewed?.filter(r=>r[0]==='Granted skill (built-in)'&&r[1]==='Warmth'&&r[2]==='https://poe2db.tw/us/Igniferis').length===1){
   const note=create('p','Warmth helps you and allies in your Presence recover some of the damage you each take from hits as Life and Mana over time. ');
   note.dataset.igniferisWarmthPayoff='';
   for(const [label,href] of [['Exact Warmth skill ↗','https://vaal.tools/skills/warmth/'],['Second skill reference ↗','https://poe2db.tw/us/Warmth']]){
    const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
   }
   currentReference.push(note);
   const range=envelope.current_igniferis_warmth_range;
   if(range?.build==='1.0.0c'&&range.unique_id===140&&range.base_id===2599&&range.skill==='Warmth'&&
      range.min===1&&range.max===20&&range.source==='https://vaal.tools/uniques/igniferis/'){
    const rank=create('p','Warmth: Levels 1–20 in the 1.0.0c item data. Which levels you can actually find isn’t confirmed. ');
    rank.dataset.igniferisWarmthRange='';
    const link=create('a','Igniferis item data ↗');link.href=range.source;link.target='_blank';link.rel='noopener noreferrer';
    rank.append(link);currentReference.push(rank);
   }
  }
  const forgedBoot={
   'unique:wanderlust:regular':['Wanderlust','Wrapped Sandals','wanderlust',5570,5,envelope.current_unique_profile?.unique_id===109&&envelope.current_unique_profile.base,'https://vaal.tools/uniques/wanderlust/'],
   'unique:bones-of-ullr:regular':['Bones of Ullr','Lattice Sandals','bones_of_ullr',5571,5,envelope.current_armour_profile_v2?.identity?.base,envelope.current_armour_profile_v2?.source],
   'unique:the-knight-errant:regular':['The Knight-errant','Mail Sabatons','the_knight_errant',5574,5,envelope.current_armour_variant?.equipment?.base,envelope.current_armour_variant?.sources?.[0]],
   'unique:darkray-vectors:regular':['Darkray Vectors','Braced Sabatons','darkray_vectors',5575,5,envelope.current_unique_profile?.unique_id===114&&envelope.current_unique_profile.base,'https://vaal.tools/uniques/darkray_vectors/'],

   'unique:the-infinite-pursuit:regular':['The Infinite Pursuit','Bronze Greaves','the_infinite_pursuit',5561,5,envelope.current_armour_next_v2?.base,envelope.current_armour_next_v2?.source],
   'unique:trampletoe:regular':['Trampletoe','Trimmed Greaves','trampletoe',5562,5,envelope.current_armour_next_v2?.base,envelope.current_armour_next_v2?.source],
   'unique:gamblesprint:regular':['Gamblesprint','Embossed Boots','gamblesprint',5565,5,envelope.named_armour_equip?.base,envelope.named_armour_equip?.source],
   'unique:luminous-pace:regular':['Luminous Pace','Straw Sandals','luminous_pace',5569,5,envelope.named_armour_equip?.base,envelope.named_armour_equip?.source],
   'unique:briarpatch:regular':['Briarpatch','Laced Boots','briarpatch',5564,5,envelope.current_armour_profile_v2?.identity?.base,envelope.current_armour_profile_v2?.source],
   'unique:obern-s-bastion:regular':["Obern's Bastion",'Stacked Sabatons','obern_s_bastion',5576,10,envelope.current_armour_next_v2?.base,envelope.current_armour_next_v2?.source],
   'unique:ghostmarch:regular':['Ghostmarch','Threaded Shoes','ghostmarch',5580,5,envelope.named_armour_equip?.base,envelope.named_armour_equip?.source],
   'unique:beetlebite:regular':['Beetlebite','Threaded Shoes','beetlebite',5580,5,envelope.current_armour_coexist_v2?.profile?.base,envelope.current_armour_coexist_v2?.profile?.source],
  }[row.id];
  if(forgedBoot&&envelope.id===row.id&&!row.historical_identity){
   const [name,base,slug,outcome,speed,inputBase,inputSource]=forgedBoot;
   if([row,record].every(x=>x.name===name&&x.slot==='Boots'&&x.kind==='unique'&&x.variant==='regular')&&
      inputBase===base&&inputSource==='https://vaal.tools/uniques/'+slug+'/'){
    const note=create('p','The Runemastered '+base+' outcome has '+speed+'% increased Movement Speed as a built-in modifier. It is a separate crafted outcome, not a bonus on the regular Unique. ');
    note.dataset.namedForgedBootOutcome=String(outcome);
    for(const [label,href] of [['Named input and outcome ↗',inputSource],['Exact recipe ↗','https://poe2db.tw/us/Runemastered_'+base.replaceAll(' ','_')]]){
     const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
    }
    currentReference.push(note);
   }
  }
  if(row.id==='unique:twisted-empyrean:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==='Twisted Empyrean'&&x.slot==='Two Hand Mace'&&x.kind==='unique'&&x.variant==='regular')&&
     envelope.current_weapon_tooltip?.base==='Aberrant Sledge'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/twisted_empyrean/'&&
     envelope.current_weapon_tooltip.native.includes('Convert 100% of Fire Damage with Mace Skills to Cold Damage')){
   const details=create('details'),list=create('ul'),refs=create('p');
   details.dataset.twistedEmpyreanForge='';
   for(const [id,text] of [
    [3644,'Skills that create Fissures have a 50% chance to create one more.'],
    [3645,'200–300% increased Freeze Buildup.'],
    [3646,'80% of this weapon’s base damage is Cold. This is separate from the regular Unique’s Fire-to-Cold conversion.'],
   ]){const li=create('li',text);li.dataset.forgeOutcome=String(id);list.append(li);}
   for(const [title,href] of [['Exact named forge data ↗','https://vaal.tools/uniques/twisted_empyrean/'],
    ['Second recipe and outcome reference ↗','https://poe2db.tw/us/Runemastered_Aberrant_Sledge']]){
    const link=create('a',title);link.href=href;link.target='_blank';link.rel='noopener noreferrer';refs.append(link,' ');
   }
   details.append(create('summary','Runemastered Aberrant Sledge'),create('p','These are three different crafted outcomes, not three bonuses on one weapon or on the original Unique.'),list,refs);
   currentReference.push(details);
  }
  if(row.id==='unique:olrovasara:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==='Olrovasara'&&x.slot==='Mace'&&x.kind==='unique'&&x.variant==='regular')&&
     envelope.current_weapon_tooltip?.base==='Torment Club'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/olrovasara/'){
   const details=create('details'),list=create('ul'),refs=create('p');
   details.dataset.olrovasaraForge='';
   for(const [id,text] of [
    [2075,'All base weapon damage is Cold. Separately, 100% of Lightning Damage is converted to Cold.'],
    [2076,'Skills gain 4–6% of Damage as Extra Lightning Damage per 50 Runic Ward Cost.'],
    [2077,'+1.5–2 m to Melee Strike Range.'],
   ]){const li=create('li',text);li.dataset.forgeOutcome=String(id);list.append(li);}
   for(const [title,href] of [['Exact named forge data ↗','https://vaal.tools/uniques/olrovasara/'],
    ['Second recipe and outcome reference ↗','https://poe2db.tw/us/Runemastered_Torment_Club']]){
    const link=create('a',title);link.href=href;link.target='_blank';link.rel='noopener noreferrer';refs.append(link,' ');
   }
   details.append(create('summary','Runemastered Torment Club'),create('p','Three separate Olrovasara outcomes. These don’t belong to the ordinary club or to Mjölner’s same-name outcomes.'),list,refs);
   currentReference.push(details);
  }
  if(row.id==='unique:mj-lner:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==='Mjölner'&&x.slot==='Mace'&&x.kind==='unique'&&x.variant==='regular')&&
     record.current_item_reference?.item_id===331&&envelope.current_weapon_tooltip?.base==='Torment Club'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/mj_lner/'){
   const details=create('details'),list=create('ul'),ref=create('p');
   details.dataset.mjolnerForge='';
   const source=(title,href)=>{const a=create('a',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   for(const [id,text] of [
    [2078,'40–60% increased Lightning Damage. All of this weapon’s base damage is Lightning.'],
    [2079,'50–100% chance for Lightning Skills to Chain an additional time.'],
   ]){const li=create('li',text+' ');li.dataset.forgeOutcome=String(id);li.append(source('Exact outcome '+id+' ↗','https://vaal.tools/items/one_hand_mace_runemastered_torment_club_'+id+'/'));list.append(li);}
   ref.append(source('Named recipe records ↗','https://poe2db.tw/us/Runemastered_Torment_Club'));
   details.append(create('summary','Runemastered Torment Club outcomes'),create('p','Two verified Mjölner outcomes, separate from the regular club and Olrovasara’s outcomes.'),list,ref);
   currentReference.push(details);
  }
  if(row.id==='unique:apep-s-supremacy:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==="Apep's Supremacy"&&x.slot==='Focus'&&x.kind==='unique'&&x.variant==='regular')&&
     envelope.current_unique_profile?.unique_id===313&&envelope.current_unique_profile.base==='Voodoo Focus'&&
     envelope.current_unique_profile.stats.some(x=>x[1]==='(30-50)% increased Energy Shield Recharge Rate')){
   const details=create('details'),note=create('p','In 0.5.0, GGG removed 30–50% faster start of Energy Shield Recharge. The current 30–50% increased Recharge Rate makes recharge faster once it starts. '),link=create('a','GGG 0.5.0 patch notes ↗');
   details.dataset.apepDatedRecharge='';
   link.href='https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Apep%27s%20Supremacy';link.target='_blank';link.rel='noopener noreferrer';note.append(link);
   details.append(create('summary','Older recharge change · 0.5.0'),note);
   currentReference.push(details);
  }
  if(row.id==='unique:eyes-of-the-runefather:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==='Eyes of the Runefather'&&x.slot==='Shield'&&x.kind==='unique'&&x.variant==='regular')&&
     record.current_item_reference?.item_id===420&&envelope.current_weapon_tooltip?.base==='Venerable Defender'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/eyes_of_the_runefather/'){
   const details=create('details'),list=create('ul'),ref=create('p');
   details.dataset.runefatherForge='';
   const source=(title,href)=>{const a=create('a',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   for(const [id,text] of [[5613,'Grants Raise Shield. Vaal also lists Parry; the second source does not show it.'],
     [5614,'Grants Parry.'],[5615,'Grants Parry.']]){
    const li=create('li',text+' ');li.dataset.forgeOutcome=String(id);
    li.append(source('Exact outcome '+id+' ↗','https://vaal.tools/items/targe_runemastered_venerable_defender_'+id+'/'));list.append(li);
   }
   ref.append(source('Named recipe records ↗','https://poe2db.tw/us/Runemastered_Venerable_Defender'));
   details.append(create('summary','Runemastered Venerable Defender outcomes'),list,ref);
   currentReference.push(details);
  }
  if(row.id==='unique:brynhand-s-mark:regular'&&row.name==="Brynhand's Mark"&&row.slot==='Mace'&&
     envelope.id===row.id&&!row.historical_identity&&[row,record].every(x=>x.name===row.name&&x.kind==='unique'&&x.variant==='regular')&&
     envelope.current_weapon_tooltip?.base==='Wooden Club'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/brynhand_s_mark/'){
   const details=create('details'),list=create('ul');
   details.dataset.brynhandForge='';
   const source=(title,href)=>{const a=create('a',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   for(const [id,stage] of [[3570,'Runeforged'],[3571,'Runemastered']]){
    const li=create('li',stage+' Wooden Club: 20–30% increased Area of Effect for Attacks. ');
    li.dataset.forgeOutcome=String(id);
    li.append(source('Exact outcome '+id+' ↗','https://vaal.tools/items/one_hand_mace_'+stage.toLowerCase()+'_wooden_club/'),
     ' · ',source('Recipe ↗','https://poe2db.tw/us/'+stage+'_Wooden_Club'));list.append(li);
   }
   details.append(create('summary','Named Wooden Club forge outcomes'),
    create('p','The first recipe uses Brynhand’s Mark. The second uses its Runeforged Wooden Club. These are separate outcomes, not two bonuses on one item.'),list);
   currentReference.push(details);
  }
  if(row.id==='unique:hrimnor-s-hymn:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==="Hrimnor's Hymn"&&x.slot==='Two Hand Mace'&&x.kind==='unique'&&x.variant==='regular')&&
     record.change_source==='ggg-100-unique-hrimnor-s-hymn'&&envelope.current_weapon_tooltip?.base==='Oak Greathammer'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/hrimnor_s_hymn/'){
   const details=create('details'),list=create('ul');details.dataset.hrimnorHymnForge='';
   const source=(title,href)=>{const a=create('a',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   for(const [id,stage] of [[3582,'Runeforged'],[3583,'Runemastered']]){
    const li=create('li',stage+' Oak Greathammer: 20–40% increased Stun Buildup. ');li.dataset.forgeOutcome=String(id);
    li.append(source('Exact outcome '+id+' ↗','https://vaal.tools/items/two_hand_mace_'+stage.toLowerCase()+'_oak_greathammer/'),
     ' · ',source('Recipe ↗','https://poe2db.tw/us/'+stage+'_Oak_Greathammer'));list.append(li);
   }
   details.append(create('summary','Named Oak Greathammer forge outcomes'),
    create('p','The first recipe uses Hrimnor’s Hymn. The second uses its Runeforged Oak Greathammer. This is a weapon modifier on each separate outcome, not two stacking bonuses.'),list);
   currentReference.push(details);
  }
  if(row.id==='unique:tyranny-s-grip:regular'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.name==="Tyranny's Grip"&&x.slot==='Spear'&&x.kind==='unique'&&x.variant==='regular')&&
     envelope.current_weapon_tooltip?.base==='Ironhead Spear'&&
     envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/tyranny_s_grip/'&&
     envelope.current_weapon_tooltip.grants.includes('Spear Throw')){
   const details=create('details'),list=create('ul');details.dataset.tyrannyForge='';
   const src=(label,href)=>{const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   for(const [id,stage] of [[3593,'Runeforged'],[3594,'Runemastered']]){
    const li=create('li',stage+' Ironhead Spear grants Spear Throw. ');li.dataset.forgeOutcome=String(id);
    li.append(src('Exact outcome '+id+' ↗','https://vaal.tools/items/spear_'+stage.toLowerCase()+'_ironhead_spear/'),
     ' · ',src('Recipe ↗','https://poe2db.tw/us/'+stage+'_Ironhead_Spear'));list.append(li);
   }
   details.append(create('summary','Named Ironhead Spear forge outcomes'),create('p','The first recipe uses Tyranny’s Grip. The second uses its Runeforged Ironhead Spear. These are separate granted skills on the resulting items, not rolled modifiers.'),list);
   currentReference.push(details);
  }
  const spearGrantOutcome={
   'unique:tangletongue:regular':['Tangletongue','Forked Spear','tangletongue',3598],
   'unique:the-splinter-of-lorrata:regular':['The Splinter of Lorrata','Hardwood Spear','splinter_of_lorrata',3592],
  }[row.id];
  if(spearGrantOutcome&&envelope.id===row.id&&!row.historical_identity){
   const [name,base,slug,id]=spearGrantOutcome;
   if([row,record].every(x=>x.name===name&&x.slot==='Spear'&&x.kind==='unique'&&x.variant==='regular')&&
      envelope.current_weapon_tooltip?.base===base&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/'+slug+'/'&&
      envelope.current_weapon_tooltip.grants.includes('Spear Throw')){
    const note=create('p','The separate Runeforged '+base+' outcome grants Spear Throw. It is a granted skill on that outcome, not a rolled modifier. ');
    note.dataset.namedSpearGrantOutcome=String(id);
    for(const [label,href] of [['Exact forged item ↗','https://vaal.tools/items/spear_runeforged_'+base.toLowerCase().replaceAll(' ','_')+'/'],
     ['Named recipe ↗','https://poe2db.tw/us/Runeforged_'+base.replaceAll(' ','_')]]){
     const link=create('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
    }
    currentReference.push(note);
   }
  }
  const keywordNotes={
   'unique:hinekora-s-will:regular':["Hinekora's Will",'Amulet','hinekora-will-future-past',
    record.change_source==='ggg-100-unique-name-only-hinekora-s-will'&&
    envelope.current_projected_tooltip?.base==='Stellar Amulet'&&
    envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/hinekora_s_will/'&&
    envelope.current_projected_tooltip.grants.includes('Future-Past'),
    'During Foresight, Dodge Roll stops avoiding hits. A hit while rolling restores you to full Life before its damage lands, then Sight Beyond Sight briefly prevents death.',
    'https://vaal.tools/skills/future_past/','https://poe2db.tw/us/Hinekoras_Will'],
   'unique:wake-of-destruction:regular':['Wake of Destruction','Boots','wake-of-destruction-shocked-ground',
    envelope.current_armour_profile_v2?.identity?.unique_id===116&&envelope.current_armour_profile_v2.identity.base==='Secured Leggings'&&
     envelope.current_armour_profile_v2.source==='https://vaal.tools/uniques/wake_of_destruction/'&&
     envelope.current_armour_profile_v2.explicit_modifiers.includes('Drop Shocked Ground while moving, lasting 8 seconds'),
    'The ground shocks enemies standing on it, making them take 20% increased damage by default. These boots’ patches last 8 seconds.',
    'https://vaal.tools/mechanics/shocked_ground/','https://poe2k.com/db/uniques/wake-of-destruction'],
   'unique:asphyxia-s-wrath:regular':["Asphyxia's Wrath",'Quiver','asphyxia-chill-magnitude',
    envelope.current_weapon_tooltip?.base==='Broadhead Quiver'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/asphyxia_s_wrath/'&&
     envelope.current_weapon_tooltip.native.includes('Enemies Chilled by your Hits increase damage taken by Chill Magnitude'),
    'If your hit applies a 20% Chill, that enemy takes 20% increased damage from this modifier while the Chill lasts. The bonus depends on the Chill from your hit.',
    'https://vaal.tools/uniques/asphyxia_s_wrath/','https://poe2db.tw/us/Asphyxias_Wrath'],

   'unique:spinehail:regular':['Spinehail','Quiver','spinehail-pin-threshold',
    record.change_source==='ggg-100-unique-name-only-spinehail'&&envelope.current_projected_tooltip?.base==='Penetrating Quiver'&&
    envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/spinehail/'&&
    envelope.current_projected_tooltip.native.includes('Bow Attacks that Sacrifice a Minion are Pinning'),
    'Bow Attacks that sacrifice a Minion build up Pin. When the enemy’s threshold is met, it is Light Stunned on application and can’t move, be moved, or Evade while Pinned. Pin lasts 3 seconds on enemies by default.',
    'https://vaal.tools/mechanics/pinned/','https://poe2db.tw/us/Pinned'],
   'unique:atziri-s-step:regular':["Atziri's Step",'Boots','atziris-step-deflection-payoff',
    envelope.current_armour_next_v2?.unique_id===397&&envelope.current_armour_next_v2.base==='Cinched Boots'&&
    envelope.current_armour_next_v2.source==='https://vaal.tools/uniques/atziri_s_step/'&&
    ['Gain Deflection Rating equal to (40-60)% of Evasion Rating','(-12 to -6)% to amount of Damage Prevented by Deflection','Cannot be Light Stunned by Deflected Hits'].every(x=>envelope.current_armour_next_v2.explicit_modifiers.includes(x)),
    'Deflection Rating helps you Deflect a hit. A Deflected hit normally has 40% of its damage prevented, but these boots reduce the amount prevented. Their Light Stun protection applies only to hits you Deflect.',
    'https://poe2db.tw/us/Deflect','https://poe2k.com/db/uniques/atziris-step'],

   'unique:sacrosanctum:regular':['Sacrosanctum','Body armour','sacrosanctum-recoup-window',
    envelope.current_armour_profile_v2?.identity?.base==='Corvus Mantle'&&
    envelope.current_armour_profile_v2.source==='https://vaal.tools/uniques/sacrosanctum/'&&
    ['(10-20)% of Damage taken Recouped as Life','Damage taken Recouped as Life is also Recouped as Energy Shield'].every(x=>envelope.current_armour_profile_v2.explicit_modifiers.includes(x)),
    'When a hit damages you, the portion you Recoup comes back as both Life and Energy Shield over 8 seconds by default, not instantly. Damage over time doesn’t trigger Recoup.',
    'https://vaal.tools/mechanics/recoup/','https://poe2k.com/db/uniques/sacrosanctum'],
   'unique:the-flame-of-hope:regular':['The Flame of Hope','Bow','flame-of-hope-avatar-of-fire',
    record.change_source==='ggg-100-unique-name-only-the-flame-of-hope'&&envelope.current_projected_tooltip?.base==='Tribal Bow'&&
    envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/the_flame_of_hope/'&&
    envelope.current_projected_tooltip.native.includes('Avatar of Fire'),
    'Avatar of Fire converts 75% of damage you deal to Fire. It also stops you from dealing any non-Fire damage. That applies beyond attacks with this bow.',
    'https://vaal.tools/mechanics/avatar_of_fire/','https://poe2db.tw/us/Avatar_of_Fire'],

   'unique:amor-mandragora:regular':['Amor Mandragora','Talisman','amor-druidic-prowess',
    envelope.current_weapon_tooltip?.base==='Changeling Talisman'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/amor_mandragora/'&&
    envelope.current_weapon_tooltip.native.includes('Gain 1 Druidic Prowess for every 20 total Rage spent'),
    'Druidic Prowess grants 10% increased Skill Speed. It stacks up to three times, and each stack lasts 10 seconds on its own. Hits that deal spell damage grant 3 Rage per stack.',
    'https://vaal.tools/mechanics/druidic_prowess/','https://poe2k.com/db/uniques/amor-mandragora'],
   'unique:the-lethal-draw:regular':['The Lethal Draw','Quiver','lethal-draw-surpassing-pierce',
    envelope.current_weapon_tooltip?.base==='Sacral Quiver'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/the_lethal_draw/'&&
    envelope.current_weapon_tooltip.native.includes('+(15–25)% Surpassing chance to Pierce a target'),
    'Surpassing Pierce chance can go over 100%. Each full 100% guarantees one Pierce. The remainder is your chance to pierce another target. The quiver’s own 15–25% does not guarantee a Pierce.',
    'https://vaal.tools/mechanics/surpassing_chance/','https://poe2db.tw/Chance_can_Surpass_100%25'],

   'unique:hand-of-weeping-black:regular':['Hand of Weeping Black','Sceptre','weeping-black-zombies',
    envelope.current_weapon_tooltip?.unique_id===487&&envelope.current_weapon_tooltip.base==='Rattling Sceptre'&&
    envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/hand_of_weeping_black/'&&
    envelope.current_weapon_tooltip.native.includes('Raised Zombies are always Empowered')&&
    envelope.current_weapon_tooltip.grants.includes('Skeletal Warrior')&&!envelope.current_weapon_tooltip.grants.includes('Raise Zombie'),
    'Equip your Raise Zombie gem separately. At base, Empowered Zombies take 30% less damage and have 25% more movement speed. At Raise Zombie gem levels 5–20, Empowered Zombies deal 122–253% more damage with Hits before quality and other modifiers.',
    'https://vaal.tools/skills/raise_zombie/','https://poe2db.tw/us/Raise_Zombie'],

   'unique:cradle-of-blood:regular':['Cradle of Blood','Flask','cradle-bloodwell',
    envelope.current_projected_tooltip?.base==='Anemic Flask'&&envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/cradle_of_blood/'&&
    envelope.current_projected_tooltip.native.includes('Consumes all charges when used to grant Bloodwell for (8-12) seconds'),
    'Bloodwell grants 1% of Damage as Extra Physical Damage per 10 flask charges you spend to gain the buff. It uses the charges spent, not the flask’s capacity.',
    'https://vaal.tools/mechanics/bloodwell/','https://poe2db.tw/us/Bloodwell'],
   'unique:redemption:regular':['Redemption','Crossbow','redemption-explosive-fervour',
    record.change_source==='ggg-100-unique-redemption'&&envelope.current_weapon_tooltip?.base==='Trarthan Cannon'&&
    envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/redemption/'&&
    envelope.current_weapon_tooltip.native.includes('Gain 1 Explosive Rhythm every 1–2 Grenade Skill uses; reaching 10 removes all Rhythm and grants Explosive Fervour for 10 seconds'),
    'While Explosive Fervour is active, Grenade Skills fire one extra projectile and your Grenades explode on impact. You can’t build Explosive Rhythm during the buff.',
    'https://vaal.tools/mechanics/explosive_fervour/','https://poe2db.tw/us/Explosive_Fervour'],
   'unique:the-infinite-pursuit:regular':['The Infinite Pursuit','Boots','infinite-pursuit-bonespear-duration',
    envelope.current_armour_next_v2?.unique_id===101&&envelope.current_armour_next_v2.base==='Bronze Greaves'&&
    envelope.current_armour_next_v2.source==='https://vaal.tools/uniques/the_infinite_pursuit/'&&
    envelope.current_armour_next_v2.implicits.includes('Grants Skill: Bonespear Field'),
    'Bonespear Field’s spears last up to 10 seconds if they aren’t destroyed first.',
    'https://vaal.tools/skills/bonespear_field/','https://poe2k.com/db/gems/skills/bonespear-field'],

   // Exact regular Crown of Thorns #55, current 1.0.1 named record bb691995e5bc707ece2fb85e2f981489fe8b53b63be41fbcfd9ffa6f494b11e1.
   // GGG 1.0.1 passive node55048, exact tree commit1a72b08b75823aae3110523a81f164a99511e7e7.
   // Current linked mechanic f0190b3e065dd3ef98884c53301a0f73b6fe3e376aa669dfbc446b2316b1a718; PoE2DB 08c0265aa38d5b2d78b533f8cd7872aa511e5b503b35a55ebc8d95706fc0bfa2.
   'unique:crown-of-thorns:regular':['Crown of Thorns','Helmet','crown-of-thorns-pain-attunement',
    envelope.current_armour_profile_v2?.identity?.unique_id===55&&envelope.current_armour_profile_v2.identity.base==='Twig Circlet'&&
    envelope.current_armour_profile_v2.source==='https://vaal.tools/uniques/crown_of_thorns/'&&
    envelope.current_armour_profile_v2.explicit_modifiers.includes('Pain Attunement')&&
    row.detail?.sha256==='d150bffb00a83aa1f42a79bddad9492faadde34ffe91532db1d70892569c493b',
    'If an enemy hits you while you’re on Low Life, you deal 20% more damage for 8 seconds. Hits against you have 50% more Critical Damage Bonus, even when you’re not on Low Life.',
    'https://vaal.tools/mechanics/pain_attunement/','https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json'],
   'unique:the-smiling-knight:regular':['The Smiling Knight','Helmet','smiling-knight-aggravated-bleeding',
    envelope.current_unique_profile?.unique_id===64&&envelope.current_unique_profile.base==='Cowled Helm'&&
    envelope.current_unique_profile.stats.some(f=>f[1]==='Aggravate Bleeding on targets you Critically Hit with Attacks'),
    'Aggravated Bleeding deals the same extra damage as Bleeding on a moving target, even if the enemy stands still.',
    'https://vaal.tools/mechanics/aggravated_bleeding/','https://poe2k.com/db/uniques/the-smiling-knight'],
   'unique:bloodbarrier:regular':['Bloodbarrier','Buckler','bloodbarrier-corrupted-blood',
    record.current_item_reference?.item_id===322&&record.change_source==='ggg-100-unique-bloodbarrier'&&
    envelope.current_weapon_tooltip?.base==='Iron Buckler'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/bloodbarrier/'&&
    envelope.current_weapon_tooltip.native.includes('Inflict Corrupted Blood equal to 200% of your maximum Life when you Block'),
    'The 200% of your maximum Life is the amount of Corrupted Blood you apply on Block, not damage dealt. By default, the target can hold up to half of its own maximum Life as Corrupted Blood. It causes extra Life loss when the target takes damage; it is not Bleeding damage over time.',
    'https://vaal.tools/mechanics/corrupted_blood/','https://poe2db.tw/us/Corrupted_Blood'],

   'unique:meginord-s-girdle:regular':["Meginord's Girdle",'Belt','meginords-named-base',
    record.change_source==='ggg-1-0-meginord-s-girdle'&&record.fields?.base_name?.status==='unpublished',
    'Base: Rawhide Belt. This is the named 1.0 item’s base, not a separate roll or a drop claim.',
    'https://vaal.tools/uniques/meginord_s_girdle/','https://metabot.gg/en/path-of-exile-2/uniques/meginords-girdle'],
   'unique:coward-s-legacy:regular':["Coward's Legacy",'Belt','cowards-legacy-despair',
    envelope.current_projected_tooltip?.base==='Mail Belt'&&envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/coward_s_legacy/'&&
    envelope.current_projected_tooltip.native.includes('You are Cursed with Despair')&&envelope.current_projected_tooltip.native.includes('You count as on Low Life'),
    'This belt lets Low Life effects apply even at full Life. It doesn’t lower your current Life, but its Despair curse lowers your Chaos Resistance.',
    'https://poe2k.com/db/uniques/cowards-legacy','https://vaal.tools/skills/despair/'],
   'unique:silverthorne:regular':['Silverthorne','Shield','silverthorne-critical-weakness',
    record.current_item_reference?.item_id===323&&envelope.current_weapon_tooltip?.base==='Spiked Buckler'&&
    envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/silverthorne/'&&
    envelope.current_weapon_tooltip.native.includes('Parrying applies 10 Stacks of Critical Weakness'),
    'A successful Parry applies all 10 stacks. Each stack adds 1 percentage point to the total Critical Hit chance of hits against that enemy and lasts 8 seconds by default.',
    'https://vaal.tools/mechanics/critical_weakness/','https://poe2db.tw/us/Critical_Weakness'],

   'unique:window-to-paradise:regular':['Window to Paradise','Shield','window-to-paradise-exposure',
    record.current_item_reference?.item_id===316&&envelope.current_weapon_tooltip?.base==='Barricade Tower Shield'&&
    envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/window_to_paradise/'&&
    envelope.current_weapon_tooltip.native.includes('Inflict Elemental Exposure to enemies 3 metres in front of you for 4 seconds, every 0.25 seconds while Raised'),
    'Hold the shield up to lower the Fire, Cold, and Lightning resistances of enemies in front. You don’t have to block a hit.',
    'https://vaal.tools/mechanics/exposure/','https://poe2db.tw/us/Exposure'],
   'unique:bonemeld:regular':['Bonemeld','Amulet','bonemeld-undead-defences',
    record.change_source==='ggg-100-unique-name-only-bonemeld'&&
    envelope.current_projected_tooltip?.base==='Gold Amulet'&&envelope.current_projected_tooltip.profile_kind==='accessory'&&
    envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/bonemeld/'&&
    envelope.current_projected_tooltip.secondary_source==='https://poe2db.tw/us/Bonemeld'&&
    ['+1% Chance to Block per Undead Minion','+50 to Armour per Undead Minion','Minions Revive (30-50)% slower'].every(x=>envelope.current_projected_tooltip.native.includes(x)),
    'Only active Undead Minions count toward the Armour and Block bonuses. The slower revival applies to any minion that revives.',
    'https://vaal.tools/uniques/bonemeld/','https://poe2db.tw/us/Bonemeld'],
   'unique:dreadroar:regular':['Dreadroar','Amulet','dreadroar-warcry-rage',
    record.change_source==='ggg-100-unique-name-only-dreadroar'&&
    envelope.current_projected_tooltip?.base==='Bloodstone Amulet'&&envelope.current_projected_tooltip.profile_kind==='accessory'&&
    envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/dreadroar/'&&
    envelope.current_projected_tooltip.secondary_source==='https://poe2db.tw/us/Dreadroar'&&
    ['Lose all Rage when you use a Warcry to empower 1 additional Attack per 15 Rage Lost','Recover 1% of maximum Life per maximum Rage over 4 seconds when you Warcry while at maximum Rage'].every(x=>envelope.current_projected_tooltip.native.includes(x)),
    'Using a Warcry removes all your Rage and empowers one extra attack for every 15 Rage you lose. You only get the Life recovery if you Warcry at full Rage, and that recovery takes 4 seconds.',
    'https://vaal.tools/uniques/dreadroar/','https://poe2db.tw/us/Dreadroar'],
   'unique:reins-of-the-lord:regular':['Reins of the Lord','Amulet','reins-petrified-blood',
    envelope.current_projected_tooltip?.base==='Scarlet Pendant'&&envelope.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/reins_of_the_lord/'&&
    envelope.current_projected_tooltip.native.includes('When Corrupted Blood reaches half your maximum Life, remove it to gain Petrified Blood'),
    'Petrified Blood lasts 10 seconds. It adds Armour equal to your unreserved maximum Life and prevents 20% of the Life you would lose from hits up front. You then lose 150% of that prevented amount over 4 seconds.',
    'https://vaal.tools/mechanics/petrified_blood/','https://poe2k.com/db/uniques/reins-of-the-lord'],

   'unique:the-hollow-mask:regular':['The Hollow Mask','Helmet','hollow-mask-ancient-blooms',
    envelope.current_unique_profile?.unique_id===71&&envelope.current_unique_profile.base==='Hewn Mask'&&
    envelope.current_unique_profile.stats.some(f=>f[1]==="Grants Skill: Level (1-20) Wildwood's Gifts"),
    'Wildwood’s Gifts reveals Ancient Blooms within 5 m of you. Uncollected blooms fade after 25 seconds.',
    'https://vaal.tools/skills/wildwood_s_gifts/','https://pathofmuffins.com/gems/wildwoods-gifts'],
   'unique:sandstorm-visage:regular':['Sandstorm Visage','Helmet','sandstorm-critical-weakness',
    envelope.current_armour_profile_v2?.source==='https://vaal.tools/uniques/sandstorm_visage/'&&
    envelope.current_armour_profile_v2.explicit_modifiers.includes('Every second, inflicts Critical Weakness on enemies in your Presence for (15-20) seconds'),
    'Each Critical Weakness stack adds 1 percentage point to the total Critical Hit chance of hits against that enemy, up to 10 stacks.',
    'https://vaal.tools/mechanics/critical_weakness/','https://poe2k.com/db/uniques/sandstorm-visage'],
   'unique:winter-s-bite:regular':["Winter's Bite",'Dagger','winters-bite-opening-blow',
    envelope.current_weapon_tooltip?.base==='Glass Shank'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/winter_s_bite/'&&
    envelope.current_weapon_tooltip.native.includes('Opening Blows freeze targets'),
    'An Opening Blow checks the target’s Life before the hit: at least 65% for Normal, 80% for Magic, 90% for Rare, or 95% for Unique enemies. It doesn’t have to be the first hit of the fight.',
    'https://vaal.tools/mechanics/opening_blows/','https://poe2db.tw/us/Opening_Blows'],
   'unique:vis-mortis:regular':['Vis Mortis','Body armour','vis-mortis-unholy-might',
    envelope.current_unique_profile?.unique_id===295&&envelope.current_unique_profile.stats.some(f=>f[1]==='Minions have Unholy Might'),
    'Unholy Might gives your minions 30% of their damage as extra Chaos Damage. This modifier does not grant the buff to you.',
    'https://vaal.tools/mechanics/unholy_might/','https://poe2k.com/db/uniques/vis-mortis'],
   'unique:the-covenant:regular':['The Covenant','Body armour','the-covenant-life-remnants',
    envelope.current_unique_profile?.unique_id===25&&envelope.current_unique_profile.base==='Altar Robe'&&
    envelope.current_unique_profile.stats.some(f=>f[1]==='Grants Skill: Level (1-20) Life Remnants'),
    'While Life Remnants is active, hits can create a Remnant at most once every 3 seconds, and kills have a chance to create one too. Pick one up to heal, even above your normal maximum Life.',
    'https://vaal.tools/skills/life_remnants/','https://poe2db.tw/us/Life_Remnants'],
   'unique:cospri-s-will:regular':["Cospri's Will",'Body armour','cospri-withering-presence',
    envelope.current_unique_profile?.unique_id===377&&envelope.current_unique_profile.base==='Assassin Garb'&&
    envelope.current_unique_profile.stats.some(f=>f[1]==='Grants Skill: Level (1-20) Withering Presence'),
    'While Withering Presence is active, it periodically inflicts Withered on enemies in your Presence.',
    'https://vaal.tools/skills/withering_presence/','https://poe2db.tw/us/Withering_Presence'],
   'unique:chernobog-s-pillar:regular':["Chernobog's Pillar",'Shield','chernobog-fire-from-block',
    record.current_item_reference?.item_id===318&&envelope.current_weapon_tooltip?.base==='Blacksteel Tower Shield'&&
    envelope.current_weapon_tooltip.native.includes('Gain 1% of damage as Fire damage per 1% Chance to Block'),
    'Your chance to Block sets how much extra Fire Damage you gain. You don’t need to successfully Block first, and this doesn’t convert your existing damage.',
    'https://vaal.tools/uniques/chernobog_s_pillar/','https://poe2db.tw/us/Chernobogs_Pillar'],
   'unique:lycosidae:regular':['Lycosidae','Shield','lycosidae-poison-on-block',
    record.current_item_reference?.item_id===123&&envelope.current_weapon_tooltip?.base==='Rampart Tower Shield'&&
    envelope.current_weapon_tooltip.native.includes('Blocking Damage Poisons the Enemy as though dealing 200 Base Chaos Damage'),
    'Blocking damage Poisons the enemy. The 200 base Chaos damage is used to calculate the Poison. It isn’t an instant hit or the final Poison damage.',
    'https://vaal.tools/mechanics/poison/','https://poe2db.tw/us/Poison'],
   'unique:vestige-of-darkness:regular':['Vestige of Darkness','Helmet','vestige-blind',
    envelope.current_unique_profile?.unique_id===415&&envelope.current_unique_profile.base==='Tenebrous Crown'&&
    envelope.current_unique_profile.stats.some(f=>f[1]==='Enemies in your Presence are Blinded'),
    'Enemies Blinded this way have 20% less Accuracy Rating and 20% less Evasion Rating by default.',
    'https://poe2k.com/db/uniques/vestige-of-darkness','https://poe2db.tw/us/Blind'],
   'unique:shankgonne:regular':['Shankgonne','Boots','shankgonne-black-powder',
    envelope.current_unique_profile?.unique_id===379&&envelope.current_unique_profile.base==='Covered Sabatons'&&
    envelope.current_unique_profile.stats.some(f=>f[1]==='Grants Skill: Level (1-20) Black Powder Blitz'),
    'Black Powder Blitz replaces your dodge roll with a leap. It Blinds and Ignites enemies where you started, and the blast detonates Grenades within it.',
    'https://vaal.tools/skills/black_powder_blitz/','https://www.poe2wiki.net/wiki/Shankgonne'],
   'unique:the-empty-roar:regular':['The Empty Roar','Mace','empty-roar-runeforged-3587',
    envelope.current_weapon_tooltip?.base==='Cultist Greathammer'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/the_empty_roar/'&&
    envelope.current_weapon_tooltip.implicits.includes('Strikes deal Splash Damage'),
    'The separate Runeforged Cultist Greathammer outcome keeps Strike Splash and has 20–30% increased Bleeding Duration. That extends Bleeding, not its damage per second.',
    'https://vaal.tools/items/two_hand_mace_runeforged_cultist_greathammer/','https://poe2db.tw/us/Runeforged_Cultist_Greathammer'],
   'unique:forgotten-warden:regular':['Forgotten Warden','Body armour','forgotten-warden-spirit-vessel',
    envelope.current_armour_next_v2?.base==='Primal Markings'&&envelope.current_armour_next_v2.source==='https://vaal.tools/uniques/forgotten_warden/'&&
    envelope.current_armour_next_v2.implicits.includes('Grants Skill: Spirit Vessel'),
    'Socket Bear, Werewolf, or Wyvern skills into Spirit Vessel and your companion uses copies of them. The companion deals 20% more damage per different skill socketed.',
    'https://vaal.tools/skills/spirit_vessel/','https://poe2db.tw/us/Spirit_Vessel'],
   'unique:reverie:regular':['Reverie','Body armour','reverie-rite-restoration',
    envelope.current_armour_next_v2?.base==='Shaman Mantle'&&envelope.current_armour_next_v2.source==='https://vaal.tools/uniques/reverie/'&&
    envelope.current_armour_next_v2.implicits.includes('Grants Skill: Rite of Restoration'),
    'Rite of Restoration puts down a sigil. Stand inside it to gain Life regeneration and more Armour, Evasion and Energy Shield; allies inside benefit too. Spending Mana inside strengthens it.',
    'https://vaal.tools/skills/rite_of_restoration/','https://poe2db.tw/us/Rite_of_Restoration'],
   'unique:lightning-coil:regular':['Lightning Coil','Body armour','lightning-coil-valako',
    envelope.current_armour_next_v2?.unique_id===376&&envelope.current_armour_next_v2.base==='Ancestral Mail'&&
    envelope.current_armour_next_v2.implicits.includes("Grants Skill: Valako's Charge"),
    'While Valako’s Charge is active, taking Lightning Damage builds charge. When full, it spends that charge to trigger a chaining lightning bolt.',
    'https://vaal.tools/skills/valako_s_charge/','https://poe2db.tw/us/Valakos_Charge'],
   'unique:kaltenhalt:regular':['Kaltenhalt','Shield','kaltenhalt-cold-thorns',
    record.current_item_reference?.item_id===380&&envelope.current_weapon_tooltip?.base==='Ridged Buckler'&&
    envelope.current_weapon_tooltip.native.includes('25 to 35 Cold Thorns damage'),
    'Cold Thorns hit back when an enemy hits you with a melee attack by default. They don’t add damage to your own attacks or require you to Parry or Block.',
    'https://vaal.tools/mechanics/thorns/','https://poe2db.tw/us/Thorns'],
   'unique:perfidy:regular':['Perfidy','Body armour','perfidy-intimidated',
    envelope.current_armour_profile_v2?.identity?.unique_id===245&&envelope.current_armour_profile_v2.identity.base==='Knight Armour'&&
    envelope.current_armour_profile_v2.explicit_modifiers.includes('Enemies in your Presence are Intimidated'),
    'Perfidy Intimidates enemies in your Presence. By default, they take 10% increased damage and deal 10% reduced damage while Intimidated.',
    'https://vaal.tools/mechanics/intimidate/','https://poe2k.com/db/uniques/perfidy#:~:text=Intimidate%20is%20a'],
   'unique:brain-rattler:regular':['Brain Rattler','Mace','brain-rattler-electrocution',
    envelope.current_weapon_tooltip?.base==='Studded Greatclub'&&envelope.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/brain_rattler/'&&
    envelope.current_weapon_tooltip.native.includes('All damage with this Weapon causes Electrocution buildup'),
    'Hits with this weapon build toward Electrocution. Once enough buildup accumulates, Electrocution interrupts the target and stops it from acting for 5 seconds by default. It doesn’t happen on every hit.',
    'https://vaal.tools/mechanics/electrocution/','https://poe2db.tw/us/Electrocution'],
   'unique:rondel-de-ezo:regular':['Rondel de Ezo','Shield','rondel-enfeeble',
    record.current_item_reference?.item_id===321&&envelope.current_weapon_tooltip?.base==='Plated Buckler'&&
    envelope.current_weapon_tooltip.native.includes('Curse Enemies with Enfeeble on Block'),
    'When you Block, this shield applies Enfeeble. Cursed enemies deal less damage, not just less Attack Damage.',
    'https://vaal.tools/skills/enfeeble/','https://poe2db.tw/us/Enfeeble'],
   'unique:bramblejack:regular':['Bramblejack','Body armour','bramblejack-surrounded',
    envelope.current_unique_profile?.base==='Rusted Cuirass'&&
    envelope.current_unique_profile.stats.some(f=>f[0]==='fixed_numeric'&&f[1]==='Regenerate 5% of maximum Life per second while Surrounded'),
    'By default, you’re Surrounded when at least five enemies are within 3 metres of you. That’s when Bramblejack’s 5% Life regeneration turns on.',
    'https://vaal.tools/mechanics/surrounded/','https://poe2db.tw/us/Surrounded'],
   'unique:radiant-grief:regular':['Radiant Grief','Helmet','radiant-grief-radius',
    envelope.current_armour_next_v2?.unique_id===51&&envelope.current_armour_next_v2.source==='https://vaal.tools/uniques/radiant_grief/'&&
    envelope.current_armour_next_v2.implicits.includes('Grants Skill: Radiance'),
    'Radiance has a 2.4 m base Ignite radius, before Light Radius and quality modifiers.',
    'https://vaal.tools/skills/radiance/','https://poe2db.tw/us/Radiance'],
   'unique:olroth-s-resolve:regular':["Olroth's Resolve",'Flask','olroth-guard',
    envelope?.current_accessory_base?.base==='Ultimate Life Flask'&&envelope.current_accessory_base.source==='https://vaal.tools/uniques/olroth_s_resolve/'&&
    envelope.current_unique_facts?.some(f=>f.kind==='fixed_numeric'&&f.text==='When the effect ends, lose 50% of current Runic Ward and gain 200% of the Ward lost as Guard for 10 seconds.'),
    'Guard absorbs hit damage before Life or Energy Shield. You can have only one active Guard buff, and Guard is capped at 200% of maximum Life. That cap is separate from the flask’s Ward conversion.',
    'https://vaal.tools/mechanics/guard/','https://poe2db.tw/us/Guard'],
   'unique:death-rush:regular':['Death Rush','Ring','death-rush-onslaught',
    envelope?.current_named_ring_native?.base==='Emerald Ring'&&envelope.current_named_ring_native.source==='https://vaal.tools/uniques/death_rush/'&&
    envelope.current_named_ring_native.explicit.includes('You gain Onslaught for 4 seconds on Kill'),
    'Onslaught gives 20% increased Skill Speed and 10% increased Movement Speed.',
    'https://vaal.tools/mechanics/onslaught/','https://poe2k.com/db/uniques/death-rush'],
   'unique:corpsewade:regular':['Corpsewade','Boots','corpsewade-forge',
    envelope?.current_unique_profile?.base==='Iron Greaves'&&envelope.named_held_armour_equip?.source==='https://vaal.tools/uniques/corpsewade/',
    'The Runemastered Iron Greaves outcome has 5% increased Movement Speed as a built-in modifier. This is a separate crafted outcome, not a change to regular Corpsewade.',
    'https://vaal.tools/items/boots_runemastered_iron_greaves/','https://poe2db.tw/us/Runemastered_Iron_Greaves'],
  }[row.id];
  if(keywordNotes&&envelope?.id===row.id&&!row.historical_identity&&keywordNotes[3]&&
     [row,record].every(x=>x.name===keywordNotes[0]&&x.slot===keywordNotes[1]&&x.kind==='unique'&&x.variant==='regular')){
   const note=create('p',keywordNotes[4]+' ');note.dataset.exactCurrentItemNote=keywordNotes[2];
   for(const [label,href] of [['Current reference ↗',keywordNotes[5]],['Second reference ↗',keywordNotes[6]]]){
    const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ');
   }
   currentReference.push(note);
   const profile=envelope.current_projected_tooltip;
   if(keywordNotes[2]==='hinekora-will-future-past'&&profile?.build==='1.0.0b'&&
      profile.profile_kind==='accessory'&&profile.source_name==="Hinekora's Will"&&profile.variant==='regular'&&
      profile.equip?.level===44&&JSON.stringify(profile.grants)===JSON.stringify(['Future-Past'])&&
      ['+1 to Level of all Spell Skills','(20-30)% of Damage taken Recouped as Life','(20-30)% of Damage taken Recouped as Mana'].every(mod=>profile.native?.includes(mod))){
    const rank=create('p','Game files list Levels 1–20; which levels can actually roll isn’t confirmed. ');
    rank.dataset.itemHinekoraWillEncodedRange='';
    const link=create('a','1.0.0c named item data ↗');link.href='https://vaal.tools/uniques/hinekora_s_will/#:~:text=Raw%20Data%20from%20Game%20Files';
    link.target='_blank';link.rel='noopener noreferrer';rank.append(link);currentReference.push(rank);
   }
  }
  const belt=beltNote(row,record,sources);
  if(belt)currentReference.push(belt);
  const change=onItemPatch(row.id,record.name);
  if(change){
   const p=create('p');p.className='launch-fix';p.dataset.patch100b='';
   const link=create('a',change.label||'1.0.0b patch ↗');link.href=change.url;
   link.target='_blank';link.rel='noopener noreferrer';link.className='entity-link';
   p.append(link,' '+change.text);currentReference.unshift(p);
  }
  const heroic=envelope?.current_heroic_101;
  const heroicNow=row.id==='unique:heroic-tragedy:regular'&&row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&
    row.name===record.name&&row.name==='Heroic Tragedy'&&row.slot===record.slot&&row.slot==='Jewel'&&
    heroic?.build==='1.0.1'&&heroic.unique_id===262&&heroic.base_id===625&&heroic.league==='Conquerors of Wraeclast'&&
    heroic.source==='https://vaal.tools/uniques/heroic_tragedy/'&&heroic.market_source==='https://www.poestash.com/poe2/market/item/heroic-tragedy';
  if(heroicNow){
   const note=create('p','Seen in Conquerors of Wraeclast trade listings. ');note.dataset.currentHeroic101='';
   const item=create('a','1.0.1 item data ↗'),market=create('a','Current league listings ↗');
   item.href=heroic.source;market.href=heroic.market_source;
   for(const a of [item,market]){a.target='_blank';a.rel='noopener noreferrer';}
   note.append(item,' · ',market);currentReference.push(note);
  }
  const historic=record.identity_evidence;
  const history=[];
  if(historic){
   const hasCurrent=record.change_evidence==='documented_change'||heroicNow;
   const note=create('p',historic.status==='discontinued_historical'
    ? (hasCurrent?'Historical record only: the 0.5.5 source listed this item as no longer obtainable. The 1.0 patch note above is separate.':'Historical record. The 0.5.5 source listed this item as no longer obtainable. Its 1.0 stats and availability are not verified here.')
    : currentReference.length||hasUniqueStats(row,reviewed)||mountedSocketStats?'Older source (0.5.5).':'Older source (0.5.5): item name only.');
   const sourceList=document.createElement('p');
   if(!importedProfile||historic.status!=='historical')sourceList.append(create('span','Older 0.5.5 item sources: '));
   for(const [url,label,pattern] of [[historic.origin,'Historical item record ↗',/^https:\/\/exiledb\.com\/uniques\/[a-z0-9-]+$/],[historic.corroboration,'Second 0.5.5 item record ↗',/^https:\/\/pathofmuffins\.com\/uniques\/[a-z0-9-]+$/]]){
    if(!pattern.test(url||''))continue;
    const link=create('a',label); link.href=url;link.target='_blank';link.rel='noopener noreferrer';sourceList.append(link,' ');
   }
   if(historic.archive_name!==record.name)sourceList.append(create('span','Listed in 0.5.5 as '+historic.archive_name+'.'));
   let historyNodes=[note,sourceList];
   const renamedArchive={
    'unique:husk-of-dreams:regular':['Husk of Dreams','Reverie','unique:reverie:regular','0.5.0',
      'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Husk%20of%20Dreams%20Unique%20Body%20Armour',true],
    'unique:the-immortan:regular':['The Immortan','The Road Warrior','unique:the-road-warrior:regular','0.1.1',
      'https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Immortan%20Unique%20Body%20Armour',false],
   }[row.id];
   if(renamedArchive&&row.historical_identity&&row.kind==='unique'&&row.variant==='regular'&&
      row.name===record.name&&record.name===renamedArchive[0]&&historic.status==='historical'&&historic.archive_name===record.name){
    const [,target,id,version,official,hasVerifiedCurrent]=renamedArchive;
    const cross=create('p');cross.dataset.historicalRenameLink='';
    const source=create('a','GGG '+version+' notes ↗'), related=create('a',target+' item details');
    source.href=official;source.target='_blank';source.rel='noopener noreferrer';related.href='#item='+encodeURIComponent(id);
    cross.append('Renamed to '+target+' and reworked in '+version+'. ',
     hasVerifiedCurrent?'See the current profile. ':'This successor is listed as an older item, not a verified 1.0 drop. ',source,' · ',related);
    historyNodes.push(cross);
   }
   const archiveOnly=row.historical_identity&&row.kind==='unique'&&row.variant==='regular'&&
      row.name===record.name&&historic.archive_name===record.name&&historic.version==='0.5.5'&&historic.build==='0.5.5.5';
   if(archiveOnly&&row.id==='unique:the-road-warrior:regular'&&record.name==='The Road Warrior'&&
      row.slot==='Body armour'&&historic.status==='discontinued_historical'&&historic.origin==='https://exiledb.com/uniques/the-road-warrior'){
    note.dataset.historicalWithdrawal='';
    note.textContent='GGG stopped new acquisition in 0.5.0. This older record does not establish 1.0 availability. ';
    const ref=create('a','GGG 0.5.0 notes ↗');
    ref.href='https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Road%20Warrior%20Unique%20Body%20Armour%20can%20no%20longer%20be%20obtained';
    ref.target='_blank';ref.rel='noopener noreferrer';note.append(ref);
   }
   if((archiveOnly||silksRegular)&&row.id==='unique:silks-of-veneration:regular'&&record.name==='Silks of Veneration'&&
      row.slot==='Body armour'&&historic.status==='historical'&&!record.change_source){
    const older=create('p');const ref=create('a','GGG 0.4.0 notes ↗');
    ref.href='https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Silks%20of%20Veneration%20now';
    ref.target='_blank';ref.rel='noopener noreferrer';
    older.append('In 0.4.0, newly obtained copies gained 150–200% increased Energy Shield and lost +10–20% to all Elemental Resistances. Copies already owned kept the old Resistance bonus and did not gain the Energy Shield modifier. ',ref);
    historyNodes.push(older);
   }
   const withdrawnIn03={
    'unique:forbidden-gaze:regular':['Forbidden Gaze','Helmet','forbidden-gaze'],
    'unique:the-deepest-tower:regular':['The Deepest Tower','Helmet','the-deepest-tower'],
    'unique:the-wailing-wall:regular':['The Wailing Wall','Shield','the-wailing-wall']
   }[row.id];
   if(archiveOnly&&withdrawnIn03&&record.name===withdrawnIn03[0]&&row.slot===withdrawnIn03[1]&&
      record.slot===row.slot&&historic.status==='discontinued_historical'&&!record.change_source&&
      historic.origin==='https://exiledb.com/uniques/'+withdrawnIn03[2]){
    note.dataset.historicalWithdrawal='';
    note.textContent='GGG stopped this item from dropping in 0.3.0. This older record does not establish 1.0 availability. ';
    const ref=create('a','GGG 0.3.0 notes ↗');
    ref.href='https://www.pathofexile.com/forum/view-thread/3826682#:~:text=The%20following%20Uniques%20can%20no%20longer%20drop';
    ref.target='_blank';ref.rel='noopener noreferrer';note.append(ref);
   }
   if(archiveOnly&&row.id==='unique:merit-of-service:regular'&&record.name==='Merit of Service'&&
      row.slot==='Shield'&&record.slot===row.slot&&historic.status==='discontinued_historical'&&!record.change_source){
    const prior=create('p');const ref=create('a','GGG 0.3.0 notes ↗');
    ref.href='https://www.pathofexile.com/forum/view-thread/3826682#:~:text=The%20Merit%20of%20Service%20Unique%20Shield%20now%20has';
    ref.target='_blank';ref.rel='noopener noreferrer';
    prior.append('In 0.3.0, increased Block Chance fell from 30–50% to 20–25%. Existing copies could be updated with a Divine Orb. ',ref);
    historyNodes.push(prior);
   }
   const sekhema={
    'unique:sekhema-s-resolve-cold:regular':['Cold','Sapphire','unique:eshtera-s-path:regular',"Eshtera's Path"],
    'unique:sekhema-s-resolve-fire:regular':['Fire','Ruby','unique:safrin-s-resolve:regular',"Safrin's Resolve"],
    'unique:sekhema-s-resolve-lightning:regular':['Lightning','Emerald','unique:zaida-s-longevity:regular',"Zaida's Longevity"]
   }[row.id];
   if(sekhema&&archiveOnly&&row.slot==='Ring'&&historic.status==='historical'){
    const [element,jewel,targetId,targetName]=sekhema;
    const target=index.find(item=>item.id===targetId&&item.name===targetName&&item.slot==='Ring'&&item.kind==='unique'&&
       item.variant==='regular'&&!item.historical_identity);
    if(target&&record.name==="Sekhema's Resolve "+element&&historic.origin==='https://exiledb.com/uniques/sekhemas-resolve-'+element.toLowerCase()){
     const cross=create('p');cross.dataset.historicalRenameLink='';
     const ref=create('a','GGG 0.5.0 notes ↗'),related=create('a',targetName+' item details');
     ref.href='https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Sekhema%27s%20Resolve%20Unique%20Rings';
     ref.target='_blank';ref.rel='noopener noreferrer';related.href='#item='+encodeURIComponent(targetId);
     cross.append('Renamed to '+targetName+' in 0.5.0. See its current '+jewel+' socket. ',ref,' · ',related);
     historyNodes.push(cross);
    }
   }
   for(const node of historyNodes)node.dataset.itemHistoricalSourceBlock='';
   if(importedProfile&&historic.status==='historical'){
    const older=create('details');
    older.dataset.itemOlderSources='';
    older.dataset.itemHistoricalSourceBlock='';
    older.append(create('summary','Older sources (0.5.5)'),sourceList);
    historyNodes=[older];
   }
   if(!hasCurrent){
    const available=(!row.historical_identity||importedProfile)?renderRangeObservations(record,ranges,row,charges):[];
    parent.replaceChildren(...available,...currentReference,...(direct?[direct]:[]),...(lookupNote?[lookupNote]:[]),...historyNodes,...(before?[before]:[]));return;
   }
   history.push(...historyNodes);
  }
  const notices=(record.filter_notices||[]).map(n=>{
   const text={
    new:'New name in the 1.0 loot filter: '+n.item_class+'.',
    class:'1.0 loot-filter class: '+n.item_class+'.',
    renamed:'Former filter name: '+n.former+'.',
    removed:'Name removed from the 1.0 loot filter.'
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
    const note=create('p','Former name. The new item card has the 1.0 stats.');
    link.className='btn';
    parent.replaceChildren(note,link,...renderRangeObservations(record,ranges,row,charges));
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
  }else if(wrap.children.length){
   const rathpithSource='https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Rathpith%20Globe';
   if(row.id==='unique:rathpith-globe:regular'&&row.name===record.name&&row.slot==='Focus'&&
      !row.historical_identity&&row.variant==='regular'&&record.change_source==='ggg-100-unique-rathpith-globe'&&
      proofOfChange?.url===rathpithSource&&wrap.children.length===10){
    const rows=[...wrap.children];
    const labels=['Increased spell crit per 100 max life','Increased spell damage per 100 max life',
     'Vaal cultivation damage over time','Vaal cultivation minions','Vaal cultivation spell modifier'];
    const links=labels.map((_,i)=>rows[i*2+1].querySelector(':scope > a:only-of-type'));
    if(labels.every((text,i)=>rows[i*2].textContent===text&&links[i]?.href===rathpithSource)){
     links.slice(0,-1).forEach(link=>{
      if(link.previousSibling?.nodeType===Node.TEXT_NODE&&link.previousSibling.textContent===' ')link.previousSibling.remove();
      link.remove();
     });
     links.at(-1).textContent='GGG source for these five changes ↗';
    }
   }
   first.push(wrap);
  }
  if(row.inventory_size_only)notices.push(create('p','Gameplay stats aren’t listed here.'));
  const facts=[...first,...currentReference];
  if(observed)facts.push(observed);
  if(observed&&row.id==='base:morning-star:runeforged'&&envelope.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.kind==='base'&&x.name==='Morning Star'&&x.slot==='One Hand Mace'&&x.variant==='runeforged')&&
     record.change_source==='ggg-1-0-runeforged-morning-star-base_attacks_per_second'&&
     elemental?.element==='fire'&&elemental.bounds?.join(',')==='98,147'){
   const note=create('p','100% of this weapon’s base damage is Fire. ');note.dataset.morningStarForgedFire='';
   for(const [label,url] of [['Exact forged base ↗','https://vaal.tools/items/one_hand_mace_runeforged_morning_star/'],
    ['Named recipe and base damage ↗','https://poe2db.tw/us/Runeforged_Morning_Star']]){
    const link=create('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(link,' ');
   }
   facts.push(note);
  }
  if(row.id==='unique:the-adorned:regular'&&envelope?.id===row.id&&!row.historical_identity&&
     [row,record].every(x=>x.kind==='unique'&&x.slot==='Jewel'&&x.name==='The Adorned'&&x.variant==='regular')&&
     record.change_source==='ggg-100-unique-quantified-the-adorned'&&
     envelope.current_accessory_base?.base==='Diamond'&&
     envelope.current_accessory_base.source==='https://vaal.tools/uniques/the_adorned/'){
   const details=create('details'),list=create('ul'),refs=create('p');
   details.dataset.adornedCultivated='';
   for(const line of ['−30 to +30 maximum Energy Shield','−30% to +30% change to Physical, Fire, Cold, Lightning or Chaos Damage','−30% to +30% change to Armour, Evasion Rating or Minion Damage'])
    list.append(create('li',line));
   for(const [label,url] of [['Cultivated comparison ↗','https://poe2db.tw/us/The_Adorned'],['Named variant list ↗','https://poe2k.com/db/uniques/the-adorned']]){
    const link=create('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';refs.append(link,' ');
   }
   details.append(create('summary','Cultivated copy modifiers'),
    create('p','These databases list the following modifiers on some Cultivated copies, not on every Diamond. The 1.0 Divine Orb note covers the jewel-effect rolls, not these variant modifiers.'),
    list,refs);
   facts.push(details);
  }
  if(charges)facts.push(charges);
  const extras=renderRangeObservations(record,ranges,row,charges);
  const upgrade=renderNamedUpgrade(envelope,row);if(upgrade)extras.push(upgrade);
  const patchNotes=[];
  if(updateRows.children.length){
   // These exact patch and copy-policy rows cite the same official passage.
   // Keep the citation in this block once; the other evidence sections stay independent.
   const sharedPatchCitation={
    'unique:icetomb:regular':'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Icetomb',
    'unique:alpha-s-howl:regular':'https://pathofexile2.com/community/post/683#:~:text=Alpha%27s%20Howl'
   }[row.id];
   if(separatedPatch&&!row.historical_identity&&row.variant==='regular'&&
      sharedPatchCitation&&proofOfChange.url===sharedPatchCitation&&updateRows.children.length===4&&
      record.fields.documented_update?.source===record.change_source&&
      record.fields.existing_copy_policy?.source===record.change_source){
    const [change,changeCopy,policy,policyCopy]=updateRows.children;
    const first=changeCopy.querySelector(':scope > a');
    const second=policyCopy.querySelector(':scope > a');
    if(change.textContent==='Documented change'&&policy.textContent==='Existing copies and Divine Orbs'&&
       first?.href===sharedPatchCitation&&second?.href===sharedPatchCitation){
     if(second.previousSibling?.nodeType===Node.TEXT_NODE&&second.previousSibling.textContent===' ')second.previousSibling.remove();
     second.remove();
    }
   }
   const section=create('section');section.dataset.itemOfficialChanges='';
   const label=row.id==='unique:the-mutable-star:regular'&&officialArmourFields.includes('documented_update')&&
    record.change_source==='ggg-100b-hotfix-the-mutable-star'?'Hotfix · 1.0.0b':
    proofOfChange?.version==='1.0.1'&&proofOfChange?.url==='https://pathofexile2.com/community/post/24252'?'Patch changes · 1.0.1':'Patch changes · 1.0';
   section.append(create('h4',label),updateRows);patchNotes.push(section);
  }
  if(!facts.length&&!reviewed?.length&&!notices.length&&!extras.length&&!direct&&!before&&!history.length&&!patchNotes.length)
   facts.push(create('p','No 1.0 stats listed.'));
  parent.replaceChildren(...facts,...extras,...patchNotes,...notices,...(direct?[direct]:[]),...(before?[before]:[]),...history);
  return paired;
 }
 // Reveal the first useful piece of an inline card, without moving focus off Details.
 const phoneCatalogue=matchMedia('(max-width:600px)');
 function revealPhoneDetails(opener,body){
  if(!phoneCatalogue.matches||document.activeElement!==opener)return;
  const edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
   .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky')
   .map(el=>el.getBoundingClientRect().bottom));
  const limit=window.visualViewport?.height||window.innerHeight;
  const start=opener.getBoundingClientRect();
  if(start.top<edge-.5||start.bottom>limit+.5||
     !opener.contains(document.elementFromPoint(start.left+start.width/2,start.top+start.height/2)))return;
  const title=body.querySelector('h4');
  if(!title)return;
  const content=[...title.parentElement.children];
  const group=content.slice(content.indexOf(title)+1).find(el=>el.matches('ul,dl,details'));
  const lead=group?.matches('ul')?group.children[group.matches('[data-item-weapon-implicit]')&&group.children.length>1?1:0]:
   group?.matches('dl')?group.querySelector('dd'):group?.querySelector('summary');
  if(lead&&!lead.getClientRects().length)return;
  const titleBottom=title.getBoundingClientRect().bottom;
  const end=Math.max(titleBottom,lead?.getBoundingClientRect().bottom||0);
  const move=Math.ceil(Math.max(0,end-limit+8)),available=Math.floor(Math.max(0,start.top-edge-8));
  const headingMove=Math.ceil(Math.max(0,titleBottom-limit+8));
  const visibleMove=Math.ceil(Math.max(0,end-limit));
  // Keep the focused opener clear of the sticky chrome, but give up bottom padding
  // before giving up the first useful line when that line can actually fit.
  const nearest=move<=available?move:visibleMove<=available?available:headingMove<=available?headingMove:0;
  if(nearest)window.scrollBy({top:nearest,behavior:'instant'});
 }
 async function render(openId, requestedPage, {focusId,focusPager,focusPatch,focusItemBlock='nearest',arrival,renameReturn,namedUpgradeReturn,phoneReveal,olderComparison} = {}) {
  if (!mode) return;
  const generation = ++ticket;
  // A pending index response may only publish the controls committed at render start.
  const committedQuery=search.value, committedVersion=evidenceFilter.value;
  olderDisclosureObserver?.disconnect();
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
  const literal=trim(committedQuery), loose=x=>trim(x).replace(/'/g,'');
  const normalized=loose(literal),tokens = normalized.split(/\s+/).filter(Boolean);
  const displayName=r=>{
   const native=r.variant==='runeforged'?'Runeforged '+r.name:r.variant==='runemastered'?'Runemastered '+r.name:r.variant==='legacy'?r.name+' (legacy)':r.name;
   return r.archive_variant_qualifier?native+' ('+r.archive_variant_qualifier+')':native;
  };
  const category=tokens.length>1&&(uniqueMarker.test(tokens[0])?tokens.slice(1):uniqueMarker.test(tokens.at(-1))?tokens.slice(0,-1):null);
  const key=category&&slotKey(category.join(' '));
  const keys=key&&[key,key.replace(/s$/,'')];
  const slot=keys&&index.find(r=>r.kind==='unique'&&keys.includes(slotKey(searchSlot(r))));
  // Keep exact item names above any matching category syntax.
  const exactName=slot&&index.some(r=>loose(displayName(r))===normalized);
  const matchesQuery=r=>{
   if(slot)return exactName?loose(displayName(r))===normalized:r.kind==='unique'&&slotKey(searchSlot(r))===slotKey(searchSlot(slot));
   const text=loose([displayName(r),searchSlot(r),kindLabels[r.kind],...(r.aliases||[]),announcedCurrencyName100c(r)].join(' '));
   const slotWords=loose(searchSlot(r)).split(/[^a-z0-9]+/);
   return tokens.every(t=>{
    if(uniqueMarker.test(t))return r.kind==='unique';
    return text.includes(t)||(t.endsWith('s')&&slotWords.includes(t.slice(0,-1)));
   });
  };
  const matches=index.filter(r=>(committedVersion==='all'||!!r.historical_identity===(committedVersion==='historic'))&&matchesQuery(r));
  const rank=r=>{
   if(r.renamed_to)return -1;
   const display=displayName(r),name=loose(display);
   if(trim(display)===literal)return 4;
   if(name===normalized)return 3;
   // A named current Unique plus its exact slot still names that item.
   // Do not sort a Runemastered copy ahead just because of its prefix.
   if(r.kind==='unique'&&!r.historical_identity){
    const namedQuery=category?category.join(' '):normalized;
    const slot=loose(searchSlot(r));
    if(name===namedQuery||Boolean(slot&&(namedQuery===name+' '+slot||namedQuery===name+' '+slot.replace(/s$/,''))))return 2;
   }
   return 0;
  };
  const ordered = [...matches].sort((a,b) => rank(b)-rank(a) || displayName(a).localeCompare(displayName(b)));
  const exact=openId&&index.find(r=>r.id===openId);
  if(arrival&&exact){focusId=exact.id;if(focusItemBlock==='nearest')focusItemBlock='center';}
  const exactIndex=exact?ordered.findIndex(r=>r.id===exact.id):-1;
  // An explicit item link wins over an incompatible saved query without adding a 26th row.
  const unfiltered=!!exact&&exactIndex<0;
  const results=unfiltered?[exact]:ordered;
  if(!results.length&&tokens.length&&!openId&&committedVersion!=='all'){
   const showHistorical=committedVersion==='current';
   if(index.some(r=>!!r.historical_identity===showHistorical&&matchesQuery(r))){
    otherVersion.hidden=false;
    otherVersionNote.textContent=showHistorical?'Matching items are under Older gear.':'These matches are under 1.0 gear. Some cards also list older stats separately.';
    otherVersionButton.textContent=showHistorical?'Show older matches':'Show 1.0 matches';
    otherVersionButton.onclick=event=>{
     if(generation!==ticket)return;
     const owned=document.activeElement===otherVersionButton;
     if(owned)evidenceFilter.focus({preventScroll:true});
     const version=showHistorical?'historic':'current';
     navigate({scope:'items',q:search.value,page:1,replace:true,open:true,version});
     if(owned&&event.detail===0)requestAnimationFrame(()=>{
      if(document.activeElement!==evidenceFilter||evidenceFilter.value!==version)return;
      const edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
       .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
      const box=evidenceFilter.getBoundingClientRect();
      if(box.top<edge||box.bottom>(visualViewport?.height||innerHeight))
       evidenceFilter.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
     });
    };
   }
  }
  const pageCount=Math.max(1,Math.ceil(results.length/PAGE_SIZE));
  const linkedPage=exactIndex<0?1:Math.floor(exactIndex/PAGE_SIZE)+1;
  const page=exact?linkedPage:Math.min(pageCount,Math.max(1,requestedPage||1));
  const start=(page-1)*PAGE_SIZE, shown=results.slice(start,start+PAGE_SIZE);
  refreshItemCount=()=>{status.textContent=!results.length?'No match in the item catalogue.':unfiltered?(committedVersion!=='all'&&!!exact.historical_identity!==(committedVersion==='historic')?'This link opened an item from a different version. Your filter hasn’t changed.':'This link opened an item outside your search. Your search hasn’t changed.'):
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
  const thumbnailSlots=[];
  list.replaceChildren(...shown.map(row=>{
   const article = document.createElement('article');
   const name=displayName(row);
   const kind=isChieftainSword(row)?null:kindLabels[row.kind],slot=/^(?:Unverified slot|Class not stated)$/.test(row.slot)?'':row.slot;
   const version=row.withdrawn_filter_notice?'Availability unverified':row.renamed_to?'Former name':row.historical_identity?'Older version':row.named_upgrade_of?'1.0.1':'1.0';
   const removed=row.filter_statuses?.includes('removed');
   const evidence=removed||row.historical_identity||row.withdrawn_filter_notice||row.renamed_to?'':row.current_charge_observed?'From the game files':row.change_evidence==='documented_change'?'Patch notes':row.change_evidence==='documented_unchanged'?'Confirmed unchanged':row.inventory_size_only?'Inventory size only':row.acquisition_only?'How to get it':row.reviewed_properties&&row.kind!=='unique'?'Some stats':!row.reviewed_properties&&row.current_item_reference?'Item reference':'';
   const meta=create('p',[kind!==slot?kind:null,slot,version,evidence].filter(Boolean).join(' · '));
   meta.className='item-result-meta';
   const heading=create('h3',name);
   if(row.thumbnail){
    const thumb=document.createElement('span');
    thumb.className='card-art-thumb';thumb.dataset.itemCardArt=row.id;heading.setAttribute('aria-label',name);
    heading.classList.add('card-heading-with-image');
    heading.replaceChildren(thumb,create('span',name));
    thumbnailSlots.push([thumb,row]);
   }
   const standardArt=standardUpgradeArtReference(row);
   if(standardArt){
    const {pin,parent}=standardArt,thumb=document.createElement('span');
    thumb.className='card-art-thumb standard-item-reference-thumb';thumb.dataset.standardItemImageReference=row.id;thumb.dataset.standardParentId=parent.id;
    const label=create('p','Standard item image · '+pin.version);
    label.className='item-result-meta standard-item-reference-label';label.dataset.standardItemImageLabel=row.id;label.id='standard-item-image-label-'+row.id;
    heading.classList.add('card-heading-with-image');heading.setAttribute('aria-label',name);heading.setAttribute('aria-describedby',label.id);
    heading.replaceChildren(thumb,create('span',name));
    article.append(heading,label,meta);
    // Render a reference-only visual, without mutating the standard parent's archived or ledger provenance.
    thumbnailSlots.push([thumb,pin.current_witness?{...parent,thumbnail:{image:pin.image,width:pin.width,height:pin.height}}:parent]);
   }else article.append(heading,meta);
   if(row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&!row.renamed_to&&!row.withdrawn_filter_notice&&!removed){
 const upgrades=index.filter(x=>x.named_upgrade_of===row.id&&x.kind==='unique'&&x.name===row.name&&x.slot===row.slot&&['runeforged','runemastered'].includes(x.variant)&&x.id===row.id.replace(/:regular$/,':'+x.variant));
 if(upgrades.length){const p=create('p','Upgrade options: ');p.className='item-result-meta';p.dataset.namedUpgradeOptions='';
   for(const [i,x] of upgrades.entries()){if(i)p.append(' · ');const a=create('a',displayName(x)+' →');a.href='#item='+encodeURIComponent(x.id);
    // Firefox can dispatch a trusted Enter click with mouse-style detail=1.
    // Capture only this exact focused, unmodified Enter, as the Classes links do.
    let fromEnter=false;
    a.addEventListener('keydown',event=>{
     fromEnter=event.isTrusted&&!event.defaultPrevented&&event.key==='Enter'&&!event.isComposing&&!event.repeat&&
      !event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&document.activeElement===a;
    });
    for(const type of ['blur','pointerdown','keyup'])a.addEventListener(type,()=>{fromEnter=false;});
    a.addEventListener('click',event=>{
     const keyboard=event.isTrusted&&document.activeElement===a&&(fromEnter||event.detail===0);
     fromEnter=false;
     // Keyboard owns this exact return only. Pointer, middle/modified clicks and copied URLs stay native.
     if(event.defaultPrevented||!keyboard||event.button!==0||generation!==ticket||!a.isConnected||
        event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     navigate({scope:'items',id:x.id,q:search.value,page,focusId:x.id,namedUpgradeFrom:row.id,...openState()});
    });
    p.append(a);
   }article.append(p);}
}
   if(row.patch101===true&&!removed&&!row.historical_identity&&!row.renamed_to&&!row.withdrawn_filter_notice){
    const patchCue=create('p','1.0.1 patch notes in Details');
    patchCue.className='item-result-meta';patchCue.dataset.itemPatch101Cue='';
    article.append(patchCue);
   }
   if(exactPaleSovereignHotfix(row)){
    const fix=create('p','1.0.1 Hotfix: Pale Sovereign’s stats should now apply in all weapon sets.');
    fix.className='item-result-meta';fix.dataset.paleSovereignHotfixCue='';article.append(fix);
    const affinityFix=create('p','1.0.1 Hotfix 3: Matching weapon modifiers should now count towards this jewel’s Affinities.');
    affinityFix.className='item-result-meta';affinityFix.dataset.paleSovereignHotfix3Cue='';article.append(affinityFix);
   }
   const hint=row.equip_hint;
   if(row.kind==='unique'&&row.variant==='regular'&&!removed&&!row.historical_identity&&!row.renamed_to&&!row.withdrawn_filter_notice&&
      hint&&typeof hint==='object'&&!Array.isArray(hint)&&Number.isInteger(hint.level)&&hint.level>1&&
      Object.keys(hint).every(k=>['level','strength','dexterity','intelligence'].includes(k))&&
      Object.values(hint).every(v=>Number.isInteger(v)&&v>0)){
    const req=create('p');req.className='item-result-meta item-result-equip';req.dataset.itemEquipHint='';
    const full=['Requires level '+hint.level],short=['Level '+hint.level];
    for(const [key,label,abbr] of [['strength','Strength','Str'],['dexterity','Dexterity','Dex'],['intelligence','Intelligence','Int']]){
     if(hint[key]){full.push(hint[key]+' '+label);short.push(hint[key]+' '+abbr);}
    }
    const visible=create('span',short.join(' · '));visible.setAttribute('aria-hidden','true');
    const spoken=create('span',full.join(', '));spoken.className='item-equip-hint-sr';
    req.append(visible,spoken);article.append(req);
   }
   if(row.filter_statuses?.length){
    const filterLabels={new:'New filter name',class:'Shield class in filter notice',renamed:'Renamed in filter notice',removed:'Listed as removed'};
    // Keep removal prominent; the filter scope carries the less relevant class and name metadata.
    const filterMeta=create('p',row.filter_statuses.map(k=>filterLabels[k]).filter(Boolean).join(' · '));
    filterMeta.className='item-result-meta';article.append(filterMeta);
    if(!removed&&!row.historical_identity&&!row.filter_statuses.includes('renamed'))filterMeta.hidden=true;
   }
   const btn = create('button','Details for '+name); btn.type='button'; btn.dataset.itemId=row.id;
   const box = document.createElement('div'); box.id='item-panel-'+row.id; box.hidden=row.id!==openId;
   btn.setAttribute('aria-controls',box.id); btn.setAttribute('aria-expanded',String(!box.hidden));
   const choose=event=>navigate({scope:'items',id:box.hidden?row.id:null,q:search.value,page,focusId:row.id,
    phoneReveal:box.hidden&&event?.isTrusted&&event.currentTarget===btn&&phoneCatalogue.matches,...openState()});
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
    const docked=()=>getComputedStyle(box).position==='fixed';
    box.addEventListener('keydown',e=>{
     if(e.key!=='Escape'||e.defaultPrevented||!docked())return;
     e.preventDefault();choose();
    });
    let usedPhoneReveal=false;
    const request = async () => {
     let readyForReveal=false;
     body.replaceChildren(create('p','Loading item details…'));
     try {
      const record=await loadDetails(row.id);
      if(generation!==ticket)return;
      if(record.schema_version!==1||record.id!==row.id||record.version!=='1.0.0'
       ||record.record.archive_variant_qualifier!==row.archive_variant_qualifier
       ||(row.archive_variant_qualifier&&((!row.historical_identity&&!row.reviewed_properties)||record.record.name!==row.name
        ||record.record.slot!==row.slot||record.record.variant!==row.variant||record.record.kind!=='base')))throw Error('Wrong item or version');
      const stillHere=Math.abs(scrollY-atOpen)<2;
      const projectedTooltip=record.current_projected_tooltip?renderNamedWeaponTooltip(record,row):null;
      const armourNext=renderNextArmour(record,row);
      const armourCoexist=renderArmourPatchCoexist(record,row);
      const namedRing=renderNamedRingNative(record,row);
      const profile=renderCurrentUnique(record,row);
      const reference=profile&&record.current_unique_profile.evidence==='pob_repoe';
      const armour=renderFrozenArmour(record,row);
      const replaced=new Set(reference?record.current_unique_profile.retain_reviewed_except.map(line=>JSON.stringify(line)):
       armour?record.current_armour_profile_v2.replace_reviewed.map(x=>JSON.stringify(x.original)):[]);
      const nextReview=armourNext?new Map(record.current_armour_next_v2.reviewed_display.map(x=>[JSON.stringify(x.original),x])):null;
      const unfilteredReviewed=nextReview?record.reviewed?.flatMap(line=>{
       const match=nextReview.get(JSON.stringify(line));
       return match?(match.remaining_note?[[line[0],match.remaining_note,line[2]]]:[]):[line];
      }):(reference||armour)?record.reviewed?.filter(line=>!replaced.has(JSON.stringify(line))):record.reviewed;
      const matchingAmuletReference=namedRing?.hasAttribute('data-named-amulet-native')&&
        record.current_named_amulet_native?.source===record.current_accessory_base?.source;
      const matchingAilmentRingReference=namedRing?.hasAttribute('data-named-ring-native')&&
        ['unique:venopuncture:regular','unique:icefang-s-orbit:regular'].includes(row.id)&&
        record.current_named_ring_native?.source===record.current_accessory_base?.source;
      const accessory=renderAccessoryBase(record,row,projectedTooltip||matchingAmuletReference||matchingAilmentRingReference);
      const beltSlots=currentNamedBeltSlots(record,row);
      const replaceAccessory=accessory||beltSlots||projectedTooltip&&record.current_accessory_base;
      const accessoryDuplicates=new Set(replaceAccessory?(record.current_accessory_base?.replaceReviewed||[]).map(line=>JSON.stringify(line)):[]);
      const serpentHatch=renderSerpentHatch(record,row);
      const trap=exactTrapGrant(record.record,row,record.current_base_trait);
      const displayedReviewed=trap?unfilteredReviewed?.filter(([label,value,source])=>!(label==='Granted skill'&&value===trap.aux&&source==='steam-27351993')):unfilteredReviewed;
      const reviewed=namedRing?displayedReviewed?.filter(([label])=>label==='How to get it'):serpentHatch?displayedReviewed?.filter(([label])=>label!=='Required level'):accessoryDuplicates.size?displayedReviewed?.filter(line=>!accessoryDuplicates.has(JSON.stringify(line))):displayedReviewed;
      if(profile&&!reference){
       const observed=renderRangeObservations(record.record,record.range_observations,row,record.charge_observations);
       const current=observed.find(section=>Object.hasOwn(section.dataset,'itemCurrentImplicits'));
       if(current){
        const normalize=text=>text.trim().replace(/[–—−]/g,'-').replace(/\.$/,'');
        const existing=new Set([...profile[0].querySelectorAll('[data-item-profile-implicits] dd')].map(el=>normalize(el.textContent)));
        const list=current.querySelector('ul');
        for(const li of [...list.children])if(existing.has(normalize(li.textContent)))li.remove();
        if(list.children.length)profile[0].append(current);
       }
       body.replaceChildren(...profile,...observed.filter(section=>section!==current));
      }
      const ringSocket=renderNamedRingSocket(record,row,reviewed);
      const named101=renderSelectedNamed101(record,row);
      const paired=(!profile||reference)&&renderDetails(body,record.record,record.sources,record.base_observations,record.range_observations,record.before_comparisons,record.charge_observations,row,reviewed,projectedTooltip?(row.id==='unique:molten-tenet:regular'&&projectedTooltip.hasAttribute('data-current-named-belt-profile')?false:'projected'):namedRing?.querySelector('a[href*="GroundOnWindSkills"]')?'named-berek':!!reference||!!armourNext,armourCoexist?record.current_armour_coexist_v2.official_fields_to_patch_presentation.concat(record.current_armour_coexist_v2.protected_official_fields.filter(k=>k.startsWith("removed_"))):armourNext?record.current_armour_next_v2.exact_official_patch_fields:[],record,!!ringSocket?.querySelector('[data-current-socket-ring-native]'),!!named101);
      if((!profile||reference)&&reviewed?.length){
       const routine=routineNamedCharm(row,reviewed);
       const normal=body.querySelector(':scope > [data-unique-use]');
       const routineFirst=routine&&normal?.dataset.uniqueUse===routine.source;
       const socketMoved=ringSocket?.querySelector('[data-current-socket-ring-native]')&&
         new Set(record.current_named_ring_socket.namedProfile.replaceReviewed.map(line=>JSON.stringify(line)));
       const shown=routineFirst?reviewed.filter(line=>!routine.shown.has(JSON.stringify(line))):
         socketMoved?reviewed.filter(line=>!socketMoved.has(JSON.stringify(line))):
         ringSocket?reviewed.filter(([label])=>label!=='Compatible Jewels'):reviewed;
       const currentShown=namedIdolReplaceability(record,row,exactOxIdolTargets(record,row,currentAncientRuneRules(record,row,shown)));
       const ringImplicit=namedRingImplicitWitness(record,row,currentShown);
       const section=reviewedProperties(ringImplicit?.lines||currentShown,row);
       if(record.record.kind==='base'&&record.record.variant==='regular'&&
         row.kind==='base'&&row.variant==='regular'&&!row.historical_identity&&
         record.record.name===row.name&&record.record.slot===row.slot&&
         ['Bow','Buckler','Crossbow'].includes(row.slot)&&
         record.nonunique_art?.image&&record.nonunique_art.image===row.thumbnail?.image){
        const oldArt=section.querySelector('[data-reviewed-base-art]');
        if(oldArt?.getAttribute('href')===record.nonunique_art.source)oldArt.closest('p')?.remove();
       }
       appendExactCasterGrantBaseline(section,record,row);
       appendExactSpearThrowFrenzy101(section,record,row);
       appendExactShrineGrantAlternatives(section,record,row);
       if(ringImplicit)section.prepend(ringImplicit.block);
       section.append(...currentSoulCoreTargetNotes(record,row,shown));
       appendNamedSocketBound(section,record,row,shown);
       appendJiquaniUsageLimit(section,record,row,shown);
       appendCurrentSocketEffects(section,record,row);
       const primary=paired?body.querySelector('.item-decision'):
        reviewed.every(([label])=>label==='Inventory size')&&(body.querySelector('[data-item-base-observation]')||body.querySelector(':scope > dl'));
       if(routineFirst){body.prepend(normal);normal.after(section);}
       else if(primary)primary.after(section);
       else body.prepend(section);
       if(ringSocket)section.before(ringSocket);
       const jewelExamples=renderNamedJewelExamples(record,row);
       if(jewelExamples){
        section.after(jewelExamples);
        const byCopy=renderJewelsByCopyExtra(record,row);
        if(byCopy)jewelExamples.after(byCopy);
       }
       if(serpentHatch)section.after(serpentHatch);
      }
      if(renameReturn){
       const link=Array.from(body.querySelectorAll('[data-item-rename-link],[data-socket-ring-archive-link]')).find(a=>a.hash===renameReturn.hash);
       if(link?.hash===renameReturn.hash)requestAnimationFrame(()=>{
        if(generation!==ticket||!root.classList.contains('active')||!renameReturn.allowed())return;
        if(link.hasAttribute('data-socket-ring-archive-link')){
         const drawer=link.closest('[data-socket-ring-history]');
         if(!drawer)return;
         drawer.open=true;
        }
        link.focus({preventScroll:true});
        window.scrollTo({top:renameReturn.y,behavior:'instant'});
        const top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
         .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky')
         .map(el=>el.getBoundingClientRect().bottom));
        const r=link.getBoundingClientRect();
        if(r.top<top||r.bottom>innerHeight)link.scrollIntoView({block:'center',behavior:'instant'});
       });
      }
      const hornsArmour=renderHornsArmour101(record,row);
      if(hornsArmour)body.prepend(hornsArmour);
      const mountedDamageSplit=body.querySelector('[data-item-calculated-spear-damage],[data-item-calculated-trap-damage]');
      body.prepend(...baseReference(row,record.record,record.base_reference,mountedDamageSplit),...equipRequirement(record.record,row),
       ...currentBaseTrait(record.record,row,record.current_base_trait));
      const slotSlug={
       'Double Belt':'double','Utility Belt':'utility','Fine Belt':'fine','Long Belt':'long',
       'Wide Belt':'wide','Heavy Belt':'heavy','Linen Belt':'linen','Rawhide Belt':'rawhide',
       'Mail Belt':'mail','Ornate Belt':'ornate','Plate Belt':'plate','Loaded Belt':'loaded'
      }[row.name];
      if(typeof slotSlug==='string'&&row.id==='base:'+slotSlug+'-belt:regular'&&
         row.kind==='base'&&record.record.kind==='base'&&row.name===record.record.name&&
         row.slot==='Belt'&&record.record.slot==='Belt'&&row.variant==='regular'&&
         record.record.variant==='regular'&&!row.historical_identity&&!row.renamed_to){
       const line=create('p',slotSlug==='loaded'?'Built-in Charm Slots: 1–2 on this base reference. ':'Built-in Charm Slots: 1–2. ');
       const source=create('a','1.0.0b item data ↗');
       source.href='https://vaal.tools/items/belt_'+slotSlug+'_belt/';
       source.target='_blank';source.rel='noopener noreferrer';
       line.dataset.itemExactBaseCharmSlots='';line.append(source);body.prepend(line);
      }
      const plainAvailability=exactPlainBaseAvailability101(record,row);
      if(plainAvailability){
       const note=create('p','Vaal Tools lists this base only as '+plainAvailability.named+', not as a regular drop. ');
       const link=create('a','Vaal 1.0.1 item data ↗');
       link.href=plainAvailability.source;link.target='_blank';link.rel='noopener noreferrer';
       note.dataset.itemPlainBaseAvailability='';note.append(link);body.prepend(note);
      }
      const retiredSource=record.retired_quarterstaff_filter_source;
      if(row.historical_identity&&row.filter_statuses?.includes('removed')&&row.slot==='Quarterstaff'&&
         row.kind==='base'&&row.variant==='regular'&&
         /^https:\/\/pathofexile2\.com\/news\/1420#:~:text=/.test(retiredSource||'')){
       const refs=body.querySelector('[data-reviewed-properties] h4');
       if(refs)refs.textContent='Archived item reference';
       const note=create('p','GGG’s 1.0 filter notice lists this name as removed. These reference stats are not proof of current availability. ');
       const link=create('a','Read GGG filter notice ↗');link.href=retiredSource;link.target='_blank';link.rel='noopener noreferrer';
       note.append(link);note.dataset.itemRetiredQuarterstaff='';body.prepend(note);
      }
      const crescent=record.runeforged_crescent_split;
      if(row.id==='base:crescent-quarterstaff:runeforged'&&row.variant==='runeforged'&&!row.historical_identity&&
         record.record.name==='Crescent Quarterstaff'&&record.record.slot==='Quarterstaff'&&
         crescent?.source==='https://vaal.tools/items/warstaff_runeforged_crescent_quarterstaff/'&&
         Array.isArray(crescent.cold)&&Array.isArray(crescent.lightning)&&
         crescent.cold.join('–')==='38–79.5'&&crescent.lightning.join('–')==='38–79.5'){
       const section=create('section'),note=create('p','Calculated from the 50% Cold and 50% Lightning conversions. ');
       const dl=create('dl'),link=create('a','1.0 item data ↗');
       link.href=crescent.source;link.target='_blank';link.rel='noopener noreferrer';note.append(link);
       dl.append(create('dt','Base Cold damage'),create('dd',crescent.cold.join('–')),
        create('dt','Base Lightning damage'),create('dd',crescent.lightning.join('–')));
       section.dataset.itemRuneforgedCrescentSplit='';
       section.append(create('h4','Calculated base damage split · 1.0'),note,dl);
       body.prepend(section);
      }
      if(reference)body.prepend(...profile);
      if(armour)body.prepend(armour);
      if(armourCoexist)body.prepend(armourCoexist);
      if(armourNext){
       body.prepend(armourNext);
       collapseHelmetRollCorroboration(body,row,record,armourNext);
      }
      if(namedRing){
       body.prepend(namedRing);
       collapseOriginalSinRollDuplicates(body,row,record,namedRing);
      }else{
       const beltProof=projectedTooltip?.hasAttribute('data-current-named-belt-profile')&&record.current_projected_tooltip.belt_current;
       const consumed=beltProof?.duplicate_facts||[];
       const remaining=consumed.length?(record.current_unique_facts||[]).filter(f=>
        !consumed.some(c=>sameArmourNativeFact(f,c)&&record.current_projected_tooltip.native.includes(c.text))):record.current_unique_facts;
       mergeVerifiedUniqueFacts(body,row,consumed.length?{...record,current_unique_facts:remaining}:record);
      }
      const namedWeapon=projectedTooltip||renderNamedWeaponTooltip(record,row);
      if(namedWeapon){
       body.prepend(namedWeapon);
       collapseExactNamedWeaponPresentation(body,row,record,namedWeapon);
       collapseNamedWeaponTooltipDuplicates(body,row,record,namedWeapon);
       collapseNamedQuiverDuplicates(body,row,record,namedWeapon);
       // Sable Edge's exact effects heading already links to the same named card.
       // Keep that scoped link, and remove only the redundant tooltip comparison.
       if(row.id==='unique:sable-edge:regular'&&row.name==='Sable Edge'&&row.slot==='Two Hand Sword'&&
          record.id===row.id&&record.current_projected_tooltip?.base==='Covetous Blade'&&
          record.current_projected_tooltip.primary_source==='https://vaal.tools/uniques/sable_edge/'){
        const href='https://poe2db.tw/us/Sable_Edge';
        const effects=body.querySelectorAll(':scope > [data-unique-use] a[data-item-card-reference]');
        const comparison=[...namedWeapon.querySelectorAll(':scope > p > a')].filter(a=>a.href===href&&a.textContent==='Compare on PoE2DB ↗');
        if(effects.length===1&&effects[0].href===href&&comparison.length===1)comparison[0].parentElement.remove();
       }
      }
      const namedAmuletPayoff=renderNamedAmuletSkillPayoff(record,row);
      if(namedAmuletPayoff)body.insertBefore(namedAmuletPayoff,body.querySelector(':scope > [data-item-historical-source-block]'));
      const forgeOutcomes=namedWeapon&&renderNamedForgeOutcomes(record,row);
      if(forgeOutcomes)namedWeapon.after(forgeOutcomes);
      const maceForgeOutcome=renderNamedWeaponForgeOutcome(record,row);
      if(maceForgeOutcome)body.insertBefore(maceForgeOutcome,body.querySelector(':scope > [data-item-historical-source-block]'));
      const baseForgeOutcomes=renderSacrificialRegaliaOutcomes(record,row)||renderFlowingRaimentForge(record,row);
      if(baseForgeOutcomes)body.append(baseForgeOutcomes);
      const armourForgeOutcomes=renderNamedArmourForgeOutcomes(record,row);
      if(armourForgeOutcomes&&(armour||armourNext||armourCoexist))(armour||armourNext||armourCoexist).after(armourForgeOutcomes);
      if(accessory){
       if(namedWeapon)namedWeapon.after(accessory);
       else body.prepend(accessory);
      }
      if(beltSlots)renderNamedBeltSlotRule(body,beltSlots,row,projectedTooltip);
      // The exact old-stat disclosure belongs to this history entry, not to a
      // different item's drawer or a fresh visit to its public bookmark.
      const old=body.querySelectorAll('details[data-item-historical-ranges]');
      if(old.length===1){
       const disclosure=old[0];
       if(olderComparison)disclosure.open=true;
       const saveOlderComparison=()=>{
        if(generation===ticket&&disclosure.isConnected)rememberOlderComparison(row.id,disclosure.open);
       };
       // The native toggle event is queued. Save the actual open attribute
       // before a fast Back gesture can leave this history entry.
       if(typeof MutationObserver==='function'){
        olderDisclosureObserver=new MutationObserver(saveOlderComparison);
        olderDisclosureObserver.observe(disclosure,{attributes:true,attributeFilter:['open']});
       }else disclosure.addEventListener('toggle',saveOlderComparison);
      }
      const namedArmourVariant=renderNamedArmourVariant(record,row);
      if(namedArmourVariant){
       body.prepend(namedArmourVariant);
       if(namedArmourVariant.querySelector('[data-fallen-formation-alternatives]')){
        const selected=body.querySelector(':scope > [data-unique-roll-source="https://poe2db.tw/us/The_Fallen_Formation"]');
        const legacyList=selected?.querySelector(':scope > ol'),heading=legacyList?.previousElementSibling;
        if(legacyList?.children.length===3&&heading?.textContent==='Allies in your Presence get one of these three bonuses'){
         legacyList.remove();heading.remove();
        }
       }
      }
      const mountedSlotSources=[...body.querySelectorAll('[data-current-named-belt-slots] a')].map(a=>a.href);
      const namedBeltVariants=renderNamedBeltVariants(record,row,mountedSlotSources);
      const sockets=record.current_named_belt_variants?.sockets;
      if(namedBeltVariants?.dataset.currentNamedBeltVariants==='augment_types'&&row.id==='unique:darkness-enthroned:regular'&&
         sockets?.kind==='Augment'&&sockets.count===2&&sockets.raw==='Sockets: S S'&&
         sockets.named==='https://vaal.tools/uniques/darkness_enthroned/#:~:text=Has%202'&&
         sockets.pob==='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/belt.lua#L899-L917'){
       const line=create('p','Augment Sockets: 2. '),src=create('a','Named socket reference ↗');
       line.dataset.darknessAugmentSockets='';src.href=sockets.named;src.target='_blank';src.rel='noopener noreferrer';
       line.append(src);body.insertBefore(line,body.querySelector(':scope > [data-item-historical-source-block]'));
      }
      if(namedBeltVariants){
       body.insertBefore(namedBeltVariants,body.querySelector(':scope > [data-item-historical-source-block]'));
       const named=record.current_named_belt_variants;
       if(row.id==='unique:darkness-enthroned:regular'&&named.base==='Fine Belt'&&
          named.source==='https://poe2db.tw/us/Darkness_Enthroned'&&named.scope==='augment_types'){
        const note=create('p','Level to equip: PoE2k shows 62, matching PoE2DB’s effective modifier level. Vaal shows 61, which its raw data lists as the Fine Belt’s drop level, not an equip requirement. See the named Vaal item data above. ');
        note.dataset.darknessEquipEvidence='';
        for(const [label,href] of [['Named tooltip','https://poe2k.com/db/uniques/darkness-enthroned'],
         ['Effective level',named.source+'#:~:text=Effective%3A%2062']]){
         if(note.querySelector('a'))note.append(' · ');
         const a=create('a',label+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a);
        }
        body.insertBefore(note,namedBeltVariants);
       }
       if(row.id==='unique:byrnabas:regular'&&namedBeltVariants.dataset.currentNamedBeltVariants==='elemental_immunity'){
        const jump=create('button','Compare Cold and Lightning immunities');
        jump.type='button';jump.className='btn';jump.dataset.byrnabasVariantJump='';
        jump.setAttribute('aria-controls',namedBeltVariants.id='byrnabas-current-variants');
        jump.addEventListener('click',()=>{
         if(generation!==ticket||!namedBeltVariants.isConnected)return;
         namedBeltVariants.open=true;
         const summary=namedBeltVariants.querySelector('summary');
         summary.focus({preventScroll:true});
         summary.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        });
        heading.after(jump);
        const cadence=create('p','Storm Caster sends out a tornado every 6 seconds at base. It chases and slows enemies, lasts 6 seconds and deals damage every 0.2 seconds within its 2.5 m base radius. It deals Cold or Lightning damage to match your belt. ');
        cadence.dataset.byrnabasStormCadence='';
        const slots=create('p','Built-in Charm Slots: 1–2. ');slots.dataset.byrnabasCharmSlots='';
        for(const [line,label,href] of [[cadence,'Storm Caster skill data ↗','https://poe2db.tw/us/Storm_Caster'],
          [slots,'Named item data ↗','https://vaal.tools/uniques/byrnabas/']]){
         const a=create('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';line.append(a);
         body.insertBefore(line,namedBeltVariants);
        }
       }
      }
      const pol=record.current_unique_profile;
      if(record.id===row.id&&row.id==='unique:polcirkeln:regular'&&row.kind==='unique'&&row.variant==='regular'&&
         !row.historical_identity&&row.name==='Polcirkeln'&&row.slot==='Ring'&&pol?.unique_id===163&&
         pol.base==='Sapphire Ring'&&pol.stats.some(([kind,line])=>kind==='fixed_effect'&&
          line==='Enemies Chilled by your Hits can be Shattered as though Frozen')){
       const payoff=create('p','An enemy Chilled by your hit can shatter when killed, even if it never froze. Shattering destroys the corpse, so it can’t be used by corpse skills. ');
       payoff.dataset.polcirkelnShatter='';
       const a=create('a','Shatter explained ↗');a.href='https://poe2db.tw/us/Shatter#:~:text=destroying%20their%20corpse';
       a.target='_blank';a.rel='noopener noreferrer';payoff.append(a);
       body.insertBefore(payoff,body.querySelector(':scope > [data-item-historical-source-block]'));
      }
      const focusHistory=record.current_unique_profile;
      const ringHistory=record.current_named_ring_native;
      let oldNamed=null;
      if(row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&row.id==='unique:the-eternal-spark:regular'&&
         row.name==='The Eternal Spark'&&row.slot==='Focus'&&focusHistory?.unique_id===137&&focusHistory.base==='Crystal Focus'){
       oldNamed=['Early Access 0.1.1:', 'Mana regeneration while stationary dropped from 50% to 40%. The same patch added a separate 40% that doesn’t require standing still. ', 'GGG’s 0.1.1 notes', 'https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Eternal%20Spark%20Unique%20Focus'];
      }else if(row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&row.id==='unique:icefang-s-orbit:regular'&&
         row.name==="Icefang's Orbit"&&row.slot==='Ring'&&ringHistory?.uniqueId===272&&ringHistory.base==='Iron Ring'){
       oldNamed=['Pre-1.0 build reference:', 'Icefang’s Orbit had 15–25% increased Poison Magnitude. This is the old magnitude roll, not the separate chance to Poison on Hit. ', 'Older Path of Building profile', 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/9a094f80853e72e5ca4a71530363dd5ea478dcb0/src/Data/Uniques/ring.lua#L216-L227'];
      }else if(row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&row.id==='unique:carrion-call:regular'&&
         row.name==='Carrion Call'&&row.slot==='Focus'&&record.current_weapon_tooltip?.base==='Engraved Focus'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/carrion_call/'){
       oldNamed=['Early Access 0.1.1:', 'This update added 20–30% increased Minion Damage to Carrion Call. ', 'GGG’s 0.1.1 notes', 'https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Carrion%20Call%20Unique%20Focus'];
      }else if(row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&row.id==='unique:seed-of-cataclysm:regular'&&
         row.name==='Seed of Cataclysm'&&row.slot==='Ring'&&ringHistory?.base==='Lazuli Ring'&&ringHistory.source==='https://vaal.tools/uniques/seed_of_cataclysm/'){
       oldNamed=['Early Access 0.5.0:', 'New copies lost 30–50% increased Critical Spell Damage Bonus. They gained the penalty for recent spell crits and the chance for critical spell damage to be Lucky. Copies that already existed were unchanged. This is separate from the 1.0 critical hit chance change. ', 'GGG’s 0.5.0 notes', 'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Seed%20of%20Cataclysm'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:rathpith-globe:regular'&&row.name==='Rathpith Globe'&&row.slot==='Focus'&&
         record.record?.name===row.name&&record.record.slot==='Focus'&&
         record.record.change_source==='ggg-100-unique-rathpith-globe'&&record.current_weapon_tooltip?.base==='Sacred Focus'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/rathpith_globe/'&&
         record.before_comparisons?.name===row.name&&record.before_comparisons.rows?.some(r=>r.field==='spell_crit_per_100_max_life'&&r.value===3)&&
         record.before_comparisons.rows.some(r=>r.field==='spell_damage_per_100_max_life'&&r.value===6)){
       oldNamed=['Early Access 0.4.0:', 'Per 100 maximum Life, non-Channelling spell crit chance went from 5% to 3%, and spell damage went from 10% to 6%. GGG said a Divine Orb could update the damage roll on existing copies. ', 'GGG’s 0.4.0 notes', 'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Rathpith%20Globe%20now%20has'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:dream-fragments:regular'&&row.name==='Dream Fragments'&&row.slot==='Ring'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         focusHistory?.unique_id===164&&focusHistory.base==='Sapphire Ring'&&
         focusHistory.stats.some(([kind,text])=>kind==='range'&&text==='(10-15)% increased maximum Mana')){
       oldNamed=['Early Access maximum Mana:', 'In 0.2.0, increased maximum Mana went from 20% to 10%. In 0.4.0, it went from 10% to a 10–15% roll. Both updates allowed a Divine Orb to update that roll on existing copies. ',
        'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Dream%20Fragments%20Unique%20Ring',
        ['GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Dream%20Fragments%20now%20has']];
      }
      const acuity=record.current_armour_profile_v2;
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:decree-of-acuity:regular'&&row.name==='Decree of Acuity'&&row.slot==='Helmet'&&
         acuity?.identity.unique_id===414&&acuity.identity.base_id===2422&&acuity.identity.base==='Ancient Visor'&&
         acuity.source==='https://vaal.tools/uniques/decree_of_acuity/'&&
         acuity.explicit_modifiers.includes('The Effect of Blind on you is reversed')){
       oldNamed=['Early Access 0.5.2:', 'GGG fixed Runic Ward not being granted when this helm was Runeforged at the Verisium Anvil. The fix didn’t change how this helm reverses Blind. ',
        'GGG’s 0.5.2 notes','https://www.pathofexile.com/forum/view-thread/3960375#:~:text=Fixed%20a%20bug%20where%20the%20Unique%20Helmet%20Decree%20of%20Acuity'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:fireflower:regular'&&row.name==='Fireflower'&&row.slot==='Amulet'&&
         focusHistory?.unique_id===154&&focusHistory.name===row.name&&focusHistory.base==='Solar Amulet'&&
         focusHistory.stats.some(([kind,text])=>kind==='range'&&text==='(10-15)% increased Rarity of Items found')){
       oldNamed=['Early Access 0.2.0:', 'Increased Rarity of Items Found went from a 10–20% roll to 10–15%. GGG didn’t specify how the change affects older copies. ',
        'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Fireflower%20Unique%20Amulet%20now%20grants'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:the-anvil:regular'&&row.name==='The Anvil'&&row.slot==='Amulet'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         focusHistory?.unique_id===150&&focusHistory.base==='Bloodstone Amulet'&&
         focusHistory.stats.some(([kind,text])=>kind==='range'&&text==='+(5-10)% to maximum Block chance')&&
         focusHistory.stats.some(([kind,text])=>kind==='fixed_numeric'&&text==='25% increased Block chance')){
       oldNamed=['Early Access 0.4.0:', 'The maximum Block Chance bonus rose from +3–5% to +5–10%. GGG said a Divine Orb could update this roll on older copies. That’s separate from the 25% increased Block Chance modifier. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=The%20Anvil%20now%20has'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.slot==='Amulet'&&record.record?.name===row.name&&record.record.slot===row.slot){
       const amulet=record.current_named_amulet_native;
       if(row.id==='unique:ungil-s-harmony:regular'&&row.name==="Ungil's Harmony"&&
          focusHistory?.unique_id===143&&focusHistory.name===row.name&&focusHistory.base==='Azure Amulet'&&
          focusHistory.stats.some(([kind,text])=>kind==='range'&&text==='(100-200)% increased Critical Hit Chance')){
        oldNamed=['Early Access 0.1.1:', 'Increased Critical Hit Chance went from a flat 100% to a 100–200% roll. GGG said a Divine Orb could update that roll on older copies. ',
         'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Ungil%27s%20Harmony'];
       }else if(row.id==='unique:defiance-of-destiny:regular'&&row.name==='Defiance of Destiny'&&
          amulet?.base==='Jade Amulet'&&amulet.source==='https://vaal.tools/uniques/defiance_of_destiny/'&&
          amulet.explicit.includes('Recover 20–30% of Missing Life before being Hit by an Enemy')){
        oldNamed=['Early Access Life recovery:', 'In 0.2.1, recovery before a hit went from a flat 10% of missing Life to a 10–20% roll. GGG said a Divine Orb could update older copies for that change. In 0.4.0 it rose to 20–30% before an enemy hits you. GGG didn’t say whether a Divine Orb updates that later roll. ',
         'GGG’s 0.2.1 notes','https://www.pathofexile.com/forum/view-thread/3787044#:~:text=Defiance%20of%20Destiny%20now%20grants',
         ['GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Defiance%20of%20Destiny%20now%20has']];
       }else if(row.id==='unique:eye-of-chayula:regular'&&row.name==='Eye of Chayula'&&
          amulet?.base==='Gold Amulet'&&amulet.source==='https://vaal.tools/uniques/eye_of_chayula/'&&
          amulet.explicit.includes('Cannot be Light Stunned')){
        oldNamed=['Early Access 0.2.0:', 'Eye of Chayula traded +2,500 Stun Threshold for immunity to Light Stuns. ',
         'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Eye%20of%20Chayula%20Unique%20Amulet'];
       }else if(row.id==='unique:astramentis:regular'&&row.name==='Astramentis'&&
          amulet?.base==='Stellar Amulet'&&amulet.source==='https://vaal.tools/uniques/astramentis/'&&
          amulet.explicit.includes('+50–100 to all Attributes')&&amulet.implicit.includes('+5–7 to all Attributes')){
        oldNamed=['Early Access 0.2.0:', 'Check the +all Attributes roll on your old Astramentis before using a Divine Orb. The 0.2.0 change lowered the minimum from +80 to +50 and kept the maximum at +100, so a Divine can make an older copy worse. This is separate from the amulet’s built-in Attribute bonus. ',
         'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Astramentis%20Unique%20Amulet'];
       }else if(row.id==='unique:yoke-of-suffering:regular'&&row.name==='Yoke of Suffering'&&
          amulet?.base==='Bloodstone Amulet'&&amulet.source==='https://vaal.tools/uniques/yoke_of_suffering/'&&
          amulet.explicit.includes('Enemies take 15–20% increased Damage for each Elemental Ailment type among your Ailments on them')&&
          amulet.explicit.includes('30–40% reduced Duration of Ignite, Shock and Chill on Enemies')){
        oldNamed=['Early Access 0.2.1:', 'Enemies went from taking 5–10% to 15–20% increased damage per type of your Elemental Ailment on them. The reduction to Ignite, Shock, and Chill duration rose from 20–30% to 30–40%. GGG said a Divine Orb could update both rolls on existing copies. ',
         'GGG’s 0.2.1 notes','https://www.pathofexile.com/forum/view-thread/3787044#:~:text=Yoke%20of%20Suffering%20now%20causes'];
       }else if(row.id==='unique:carnage-heart:regular'&&row.name==='Carnage Heart'&&
          amulet?.base==='Amber Amulet'&&amulet.source==='https://vaal.tools/uniques/carnage_heart/'&&
          amulet.explicit.includes('Leech 25% of Physical Attack Damage as Life')&&
          amulet.explicit.includes('50% increased Damage while Leeching')){
        oldNamed=['Early Access 0.5.0:', 'Damage while Leeching was added without updating existing copies. Check that your copy has the roll before spending a Divine Orb. ',
         'GGG’s 0.5.0 notes','https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Carnage%20Heart%20Unique%20Amulet%20now%20has'];
       }else if(row.id==='unique:xoph-s-blood:regular'&&row.name==="Xoph's Blood"&&
          amulet?.base==='Amber Amulet'&&amulet.source==='https://vaal.tools/uniques/xoph_s_blood/'&&
          amulet.explicit.includes('+50–100% to Fire Resistance')&&
          amulet.explicit.includes('Enemies in your Presence have −25% to Fire Resistance')){
        oldNamed=['Early Access 0.4.0:', 'Your Fire Resistance roll rose from +30–40% to +50–100%. Separately, enemies in your Presence went from −10% to −25% Fire Resistance. ',
         'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Xoph%27s%20Blood%20now%20has'];
       }
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:prism-guardian:regular'&&row.name==='Prism Guardian'&&row.slot==='Shield'&&
         record.record?.name===row.name&&record.record.current_item_reference?.item_id===315&&
         record.current_weapon_tooltip?.base==='Intricate Crest Shield'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/prism_guardian/'&&
         record.current_weapon_tooltip.native.includes('+50 to Spirit')&&
         record.current_weapon_tooltip.native.includes('1% increased Spirit Reservation Efficiency of Buff Skills per 100 Maximum Life')){
       oldNamed=['Early Access 0.4.0:', 'New copies replaced +1 maximum Spirit per 25 maximum Life with 1% increased Spirit Reservation Efficiency for Buff Skills per 100 maximum Life, and gained a flat +50 Spirit. GGG left existing copies unchanged. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Prism%20Guardian%20now%20has'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:feathered-fortress:regular'&&row.name==='Feathered Fortress'&&row.slot==='Shield'&&
         record.record?.name===row.name&&record.record.current_item_reference?.item_id===127&&
         record.current_weapon_tooltip?.base==='Crescent Targe'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/feathered_fortress/'&&
         ['+(20–30) to Strength','+(20–30) to Dexterity','+(20–30)% to Fire Resistance','+(20–30)% to Cold Resistance']
          .every(line=>record.current_weapon_tooltip.native.includes(line))){
       oldNamed=['Early Access 0.1.1:', 'Fire and Cold Resistance each rose from 10–20% to 20–30%. Strength and Dexterity each rose from +10–20 to +20–30. GGG said a Divine Orb could update these rolls on older copies. ',
        'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Feathered%20Fortress%20Unique%20Shield'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:oaksworn:regular'&&row.name==='Oaksworn'&&row.slot==='Shield'&&
         record.record?.name===row.name&&record.record.current_item_reference?.item_id===129&&
         record.current_weapon_tooltip?.base==='Sigil Crest Shield'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/oaksworn/'&&
         record.current_weapon_tooltip.native.includes('50% increased Life Regeneration rate')){
       oldNamed=['Early Access 0.2.0:', 'Oaksworn traded +50 Spirit for 50% increased Life Regeneration Rate. ',
        'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Oaksworn%20Unique%20Shield'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:levinstone:regular'&&row.name==='Levinstone'&&row.slot==='Ring'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         focusHistory?.unique_id===166&&focusHistory.name===row.name&&focusHistory.base==='Topaz Ring'&&
         focusHistory.stats.some(([type,line])=>type==='fixed_numeric'&&line==='Lightning Skills Chain +1 times')){
       oldNamed=['Early Access 0.5.0:', 'Levinstone traded +1 to the level of all Lightning Skills for one extra chain on Lightning Skills. ',
        'GGG’s 0.5.0 notes','https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Levinstone%20Unique%20Ring'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:blackheart:regular'&&row.name==='Blackheart'&&row.slot==='Ring'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_named_ring_native?.base==='Iron Ring'&&
         record.current_named_ring_native.source==='https://vaal.tools/uniques/blackheart/'&&
         record.current_named_ring_native.explicit.includes('Adds (4–6) to (8–10) Chaos Damage to Attacks')&&
         record.current_named_ring_native.implicit.includes('Adds 1 to 4 Physical Damage to Attacks')){
       oldNamed=['Early Access 0.1.1:', 'Added Chaos Damage to Attacks changed: the low end went from 2–3 to 4–6, and the high end from 4–5 to 8–10. GGG said a Divine Orb could update the Chaos roll on older copies. ',
        'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Blackheart%20Unique%20Ring'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:mahuxotl-s-machination:regular'&&row.name==="Mahuxotl's Machination"&&row.slot==='Shield'&&
         record.record?.name===row.name&&record.record.current_item_reference?.item_id===238&&
         record.current_weapon_tooltip?.base==='Omen Crest Shield'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/mahuxotl_s_machination/'&&
         record.current_weapon_tooltip.native.includes('(66–333)% increased effect of Socketed Soul Cores')){
       oldNamed=['Early Access 0.4.0:', 'Socketed Soul Cores went from a flat 100% increased effect to a 66–333% roll. GGG warned a Divine Orb could make an older copy’s roll better or worse. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Mahuxotl%27s%20Machination%20now%20has'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:seeing-stars:regular'&&row.name==='Seeing Stars'&&row.slot==='Mace'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_weapon_tooltip?.base==='Marching Mace'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/seeing_stars/'&&
         record.current_weapon_tooltip.native.includes('Adds (1–5) to (66–90) Lightning Damage')&&
         record.current_weapon_tooltip.native.includes('Adds (24–31) to (36–46) Cold Damage')){
       oldNamed=['Early Access 0.4.0:', 'New drops switched from Plated Mace to Marching Mace. Added Lightning Damage went from 1 to (40–45) up to (1–5) to (66–90). Added Cold Damage went from (12–16) to (22–25) up to (24–31) to (36–46). GGG left existing copies unchanged. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Seeing%20Stars%20now%20drops'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:ming-s-heart:regular'&&row.name==="Ming's Heart"&&row.slot==='Ring'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_named_ring_native?.base==='Amethyst Ring'&&
         record.current_named_ring_native.source==='https://vaal.tools/uniques/ming_s_heart/'&&
         record.current_named_ring_native.explicit.includes('Gain 30–40% of Damage as Extra Chaos Damage')){
       oldNamed=['Early Access 0.2.0:', 'GGG fixed a bug that kept Chayula’s Catalysts from affecting this ring’s Extra Chaos Damage modifier. The fix didn’t change the base roll. ',
        'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Fixed%20a%20bug%20where%20the%20Gain%20Damage%20as%20Extra%20Chaos%20Damage'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:olrovasara:regular'&&row.name==='Olrovasara'&&row.slot==='Mace'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_weapon_tooltip?.base==='Torment Club'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/olrovasara/'&&
         record.current_weapon_tooltip.native.includes("On Hitting an enemy, gains maximum added Lightning damage equal to the enemy's Power for 20 seconds, up to a total of 500")){
       oldNamed=['Early Access 0.4.0:', 'The Lightning Damage bonus from hitting enemies lasts 20 seconds instead of 6. ', 
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Olrovasara%20now%20has'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:the-everlasting-gaze:regular'&&row.name==='The Everlasting Gaze'&&row.slot==='Amulet'&&
         record.record?.name===row.name&&record.record.change_source==='ggg-100-catalogue-documented-the-everlasting-gaze'&&
         record.current_named_amulet_native?.base==='Azure Amulet'&&
         record.current_named_amulet_native.source==='https://vaal.tools/uniques/the_everlasting_gaze/'&&
         ['Gain 4–6% of maximum Mana as Extra maximum Energy Shield','40–60% increased Mana Regeneration Rate','+40–60 to maximum Mana']
          .every(line=>record.current_named_amulet_native.explicit.includes(line))){
       oldNamed=['Early Access 0.2.0:', 'Maximum Mana gained as extra Energy Shield went from 20–30% to 4–6%. The amulet’s own Mana Regeneration bonus went from 50% to 40–60%, and maximum Mana from +50 to +40–60. GGG said a Divine Orb could update those rolls on older copies in 0.2.0. That’s separate from the 1.0 rework, which did not update existing copies. ',
        'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Everlasting%20Gaze%20Unique%20Amulet'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:adonia-s-ego:regular'&&row.name==="Adonia's Ego"&&row.slot==='Wand'&&
         record.record?.name===row.name&&record.record.change_source==='ggg-100-unique-adonia-s-ego'&&
         record.current_weapon_tooltip?.base==='Siphoning Wand'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/adonia_s_ego/'&&
         record.current_weapon_tooltip.grants.includes('Pinnacle of Power')){
       oldNamed=['Early Access 0.4.0:', 'Pinnacle of Power went from 8% to 15% more Elemental Damage per Power Charge spent. This is separate from its 1.0 duration change. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Adonia%27s%20Ego%20Pinnacle%20of%20Power'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:death-s-harp:regular'&&row.name==="Death's Harp"&&row.slot==='Bow'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_weapon_tooltip?.unique_id===217&&record.current_weapon_tooltip.base_id===2221&&
         record.current_weapon_tooltip.base==='Dualstring Bow'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/death_s_harp/'&&
         record.current_weapon_tooltip.native.includes('+250–330% Surpassing chance for Bow Attacks to fire an additional Projectile')){
       oldNamed=['Early Access 0.5.0:', 'GGG replaced the bow’s three extra arrows with +250–330% Surpassing Chance to fire an extra arrow. That’s separate from the Dualstring Bow’s own +50% modifier. ',
        'GGG’s 0.5.0 notes','https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Death%27s%20Harp%20Unique%20Bow'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:original-sin:regular'&&row.name==='Original Sin'&&row.slot==='Ring'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_named_ring_native?.uniqueId===171&&record.current_named_ring_native.base==='Amethyst Ring'&&
         record.current_named_ring_native.source==='https://vaal.tools/uniques/original_sin/'&&
         record.current_named_ring_native.explicit.includes('+17–23% to Chaos Resistance')&&
         record.current_named_ring_native.explicit.includes('Chaos Resistance of Enemies in your Presence is 0')){
       oldNamed=['Early Access 0.1.1:', 'GGG replaced the wearer’s “Chaos Resistance is Zero” modifier with +17–23% Chaos Resistance. That’s different from the current modifier that makes enemies in your Presence have zero Chaos Resistance. ',
        'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Original%20Sin%20Unique%20Ring'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:splinterheart:regular'&&row.name==='Splinterheart'&&row.slot==='Bow'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         focusHistory?.unique_id===216&&focusHistory.name===row.name&&focusHistory.base==='Recurve Bow'&&
         focusHistory.stats.some(([type,line])=>type==='range'&&line==='(120-160)% increased Physical Damage')&&
         record.named_ranged_equip?.source==='https://vaal.tools/uniques/splinterheart/'){
       oldNamed=['Early Access 0.1.1:', 'The bow’s increased Physical Damage roll went from 60–80% to 120–160%. GGG said a Divine Orb could update that roll on older copies. ',
        'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Splinterheart%20Unique%20Bow'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:lioneye-s-glare:regular'&&row.name==="Lioneye's Glare"&&row.slot==='Bow'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         focusHistory?.unique_id===373&&focusHistory.name===row.name&&focusHistory.base==='Heavy Bow'&&
         focusHistory.stats.some(([type,line])=>type==='fixed_numeric'&&line==='Repeatable Attacks with this Bow Repeat +2 times if no enemies are in your Presence')){
       oldNamed=['Early Access 0.4.0:', 'With no enemies in your Presence, eligible attacks with this bow went from one extra repeat to two. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Lioneye%27s%20Glare%20now%20has'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:zerphi-s-genesis:regular'&&row.name==="Zerphi's Genesis"&&row.slot==='Belt'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_accessory_base?.base==='Heavy Belt'&&
         record.current_accessory_base.slotRule?.baseId===2648&&record.current_accessory_base.slotRule.addOn===null&&
         record.current_accessory_base.source==='https://vaal.tools/uniques/zerphi_s_genesis/'){
       oldNamed=['Early Access 0.2.0f:', 'New copies stopped rolling extra Charm Slots. GGG left existing copies unchanged. This was separate from the Heavy Belt’s built-in slots. ',
        'GGG’s 0.2.0f notes','https://www.pathofexile.com/forum/view-thread/3762929#:~:text=The%20Zerphi%27s%20Genesis%20and%20Ingenuity'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:ingenuity:regular'&&row.name==='Ingenuity'&&row.slot==='Belt'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_accessory_base?.base==='Utility Belt'&&record.current_accessory_base.slotRule?.baseId===2653&&
         record.current_accessory_base.source==='https://vaal.tools/uniques/ingenuity/'){
       oldNamed=['Early Access 0.2.0:', 'New copies replaced one 40–80% increase to bonuses from equipped rings with separate 20–30% bonuses for the left and right rings. Existing copies kept their old modifier. This was separate from the later Charm Slot change. ',
        'GGG’s 0.2.0 notes','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=20%2D30%25%20increased%20bonuses%20gained%20from%20Equipped%20Left%20Ring'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:hrimnor-s-hymn:regular'&&row.name==="Hrimnor's Hymn"&&row.slot==='Two Hand Mace'&&
         record.record?.name===row.name&&record.record.change_source==='ggg-100-unique-hrimnor-s-hymn'&&
         record.current_weapon_tooltip?.base==='Oak Greathammer'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/hrimnor_s_hymn/'&&
         record.current_weapon_tooltip.native.includes('(80–120)% increased Physical Damage')){
       oldNamed=['Early Access 0.1.1:', 'Increased Physical Damage went from 60–80% to 80–120%. GGG said a Divine Orb could update that roll on older copies. This was separate from the 1.0 Aftershock stacking fix. ',
        'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Hrimnor%27s%20Hymn%20Unique%20Mace'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:the-last-lament:regular'&&row.name==='The Last Lament'&&row.slot==='Crossbow'&&
         record.record?.name===row.name&&record.record.change_source==='ggg-100-catalogue-documented-the-last-lament'&&
         record.current_weapon_tooltip?.base==='Desolate Crossbow'&&
         record.current_weapon_tooltip.primary_source==='https://vaal.tools/uniques/the_last_lament/'){
       oldNamed=['Early Access 0.4.0:', 'The last loaded bolt is only preserved if you actually sacrifice the Life. This is separate from the 1.0 Compose Requiem Mana cost change. ',
        'GGG’s 0.4.0 notes','https://www.pathofexile.com/forum/view-thread/3883495#:~:text=The%20Last%20Lament%20Unique%20Crossbow'];
      }
      if(!oldNamed&&row.variant==='regular'&&row.kind==='unique'&&!row.historical_identity&&record.id===row.id&&
         row.id==='unique:keelhaul:regular'&&row.name==='Keelhaul'&&row.slot==='Belt'&&
         record.record?.name===row.name&&record.record.slot===row.slot&&
         record.current_accessory_base?.base==='Linen Belt'&&
         record.current_accessory_base.source==='https://vaal.tools/uniques/keelhaul/'&&
         record.current_projected_tooltip?.kind==='unique'&&record.current_projected_tooltip.variant==='regular'&&
         record.current_projected_tooltip.grants.includes('Geyser')&&
         record.record.change_source==='ggg-100-catalogue-documented-keelhaul'){
       oldNamed=['Early Access 0.1.1:', 'Life Flask and Mana Flask charge gain each went from a 0–0.25 roll to a fixed 0.25 charges per second. GGG said a Divine Orb could update those two rolls on older copies at the time. That note didn’t cover the later Geyser skill. ',
        'GGG’s 0.1.1 notes','https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Keelhaul%20Unique%20Belt%20now%20has'];
      }
      if(oldNamed){
       const [label,copy,title,href,second]=oldNamed, note=create('p');note.dataset.olderNamedUniqueNote='';
       const link=(title,href)=>{const a=create('a',title+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
       note.append(create('strong',label),' '+copy,link(title,href));
       if(second)note.append(' · ',link(...second));
       body.append(note);
      }
      const namedRingCopies=renderNamedRingCopies(record,row);
      if(namedRingCopies)body.insertBefore(namedRingCopies,body.querySelector(':scope > [data-item-historical-source-block]'));
      const keyword=renderNamedAmuletKeyword(record,row);
      if(keyword)body.append(keyword);
      if(row.id==='unique:rathpith-globe:regular'&&row.kind==='unique'&&row.variant==='regular'&&
         record.record.name==='Rathpith Globe'&&record.record.slot==='Focus'&&
         record.record.change_source==='ggg-100-unique-rathpith-globe'){
       const note=create('p','Life cost: sources disagree. A 1.0.0b item reference shows an extra 6% of maximum Life; GGG lists 7% for the grouped Vaal Cultivation modifier. Do not assume either value applies to every copy. ');
       note.dataset.rathpithLifeCostConflict='';
       const source=create('a','Compare the named item reference ↗');
       source.href='https://vaal.tools/uniques/rathpith_globe/';source.target='_blank';source.rel='noopener noreferrer';
       note.append(source);
       body.append(note);
      }
      if(row.id==='unique:the-adorned:regular'&&row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&
         record.record.name==='The Adorned'&&record.record.slot==='Jewel'&&
         record.record.change_source==='ggg-100-unique-quantified-the-adorned'&&
         record.record.fields?.documented_update?.status==='official'&&
         record.record.fields.documented_update.source===record.record.change_source&&
         /13–127%.*Corrupted Magic Jewels; 3–29%.*Corrupted Rare Jewels/.test(record.record.fields.documented_update.value)){
       const note=create('p','The Magic Jewel range is the regular roll. The Rare Jewel range belongs to a separate Cultivated outcome, not a second regular modifier. ');
       note.dataset.adornedVariantScope='';
       for(const [label,url] of [['Regular item data','https://vaal.tools/uniques/the_adorned/'],
         ['Compare the Cultivated outcome','https://poe2db.tw/us/The_Adorned']]){
        if(note.querySelector('a'))note.append(' · ');
        const link=create('a',label+' ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(link);
       }
       body.prepend(note);
      }
      const rollout=record.official_launch_status;
      if(rollout&&row.kind==='unique'&&row.variant==='regular'&&!row.historical_identity&&row.name===rollout.name&&
          rollout.source==='https://pathofexile2.com/news/11223'&&rollout.announced==='2026-12-16T04:45:35Z'){
       const returnedAnchor={'unique:gatecrasher:regular':'Enabled the Unique Crossbow Gatecrasher to drop.','unique:zalatl-s-ire:regular':"Enabled the Unique Talisman Zalatl's Ire to drop."}[row.id];
       const delta=record.patch_delta_101;
       const returned=rollout.state==='disabled_at_launch_reenable_planned'&&returnedAnchor&&row.patch101===true&&
        delta?.version==='1.0.1'&&delta.source==='https://pathofexile2.com/community/post/24252'&&
        ['name','kind','slot','variant'].every(k=>delta[k]===row[k]&&record.record[k]===row[k])&&
        delta.notes?.some(n=>n.anchor===returnedAnchor);
       const thunderstepReturned=row.id==='unique:thunderstep:regular'&&row.name==='Thunderstep'&&row.slot==='Boots'&&
        rollout.state==='disabled_at_launch_reenable_planned'&&record.record.change_source==='ggg-100-catalogue-documented-thunderstep'&&
        renderAnnouncedItemPatch100c(record,row);
       const copy=thunderstepReturned?'The 1.0.0c patch fixed the bug that prevented Thunderstep from dropping. ':returned?'GGG disabled this for the 1.0 launch; the 1.0.1 notes enabled it to drop. ':rollout.state==='disabled_at_launch_reenable_planned'?
        (row.id==='unique:gatecrasher:regular'&&rollout.name==='Gatecrasher'?
         'GGG disabled Gatecrasher at the 1.0 launch and said it would return. We haven’t verified that it’s back, so don’t plan a farm around it yet. ':
         'GGG plans to bring this back. Its return hasn’t been confirmed yet. '):
        rollout.state==='held_out_no_date'?
         'Disabled. GGG hasn’t given a return date. ':'';
       if(copy){
        const status=create('p',copy);
        status.dataset.officialLaunchAvailability='11223';
        const link=create('a','GGG’s Dec. 15 update ↗');link.href=rollout.source;link.target='_blank';link.rel='noopener noreferrer';
        status.append(link);body.prepend(status);
       }
      }
      if(paired){
       inner.append(art);
       if(stillHere&&!focusPatch&&!arrival&&!phoneReveal)requestAnimationFrame(()=>{
        if(generation!==ticket||!root.classList.contains('active')||docked())return;
        if(document.activeElement===btn||(!focusId&&document.activeElement===focusBeforeHandoff))
         btn.scrollIntoView({block:'start',behavior:'instant'});
       });
      }
      const announced=renderAnnouncedItemPatch100c(record,row);
      if(announced)body.prepend(announced);
      const followup=renderOfficialItemFollowup(record,row);
      if(followup)body.prepend(followup);
      const patch101=renderItemPatch101(record,row);
      if(patch101)body.prepend(patch101);
      const native101=renderSelectedNative101(record,row);
      if(native101)body.prepend(native101);
      const zerphi=renderZerphi101(record,row);
      if(zerphi)body.prepend(zerphi);
      if(named101)body.prepend(named101);
      const sameNameSceptre=renderSandsSceptreReference(record,row);
      if(sameNameSceptre)body.prepend(sameNameSceptre);
      const utility101=renderSelectedUtility101(record,row);
      if(utility101)body.prepend(utility101);
      const crafting101=renderSelectedCrafting101(record,row);
      if(crafting101)body.prepend(crafting101);
      readyForReveal=true;
      if(!record.art_id&&!record.nonunique_art&&!record.unique_art){
       // Credit the exact artwork on an existing source link, never duplicate its destination.
       const ref=record.record.current_item_reference;
       let linked=reviewedBaseArtworkLink(body,row,record.record,record.reviewed)
        ||bodyArmourReviewedArtworkLink(body,row,record.record,record.reviewed)||body.querySelector('a[data-unique-artwork-reference]');
       if(row.id==='unique:rise-of-the-phoenix:regular'){
        linked=body.querySelector('[data-shield-rolls] a');
        if(linked)linked.textContent='1.0 rolls and artwork · PoE2DB ↗';
       }else if(ref&&!row.historical_identity&&row.variant==='regular'&&row.name===record.record.name&&
          ref.vaal_name===row.name&&ref.item_url==='https://vaal.tools/uniques/'+row.name.toLowerCase().replaceAll(' ','_')+'/'&&
          ((row.id==='unique:sable-edge:regular'&&row.name==='Sable Edge'&&ref.item_id===455&&ref.base==='Covetous Blade')||
           (row.id==='unique:stalwart-ode:regular'&&row.name==='Stalwart Ode'&&ref.item_id===480&&ref.base==='Laminate Buckler'))){
        linked=body.querySelector('[data-current-item-reference] > p > a');
       }
       if(linked){
        const heading=linked.parentElement;
        heading.classList.add('entity-refs');heading.dataset.itemIconLinks='';
        heading.append(create('span','Artwork: Grinding Gear Games'));
        art.hidden=true;return;
       }
       const icons=itemArtLinks(row,record.record,record.reviewed);
       if(icons){
        const iconLink=icons.length===1&&icons[0].querySelector('a');
        const sharedUnique=row.kind==='unique'&&iconLink&&[...body.querySelectorAll('[data-item-card-reference]')]
         .find(link=>link.href===iconLink.href);
        const sharedJewelry=row.kind==='base'&&['Ring','Amulet'].includes(row.slot)&&iconLink&&
         [...body.querySelectorAll('[data-reviewed-properties] dd a')].find(link=>
          !link.closest('[data-item-acquisition]')&&link.href===iconLink.href);
        const shared=sharedUnique||sharedJewelry;
        if(sharedJewelry)sharedJewelry.setAttribute('aria-label',iconLink.getAttribute('aria-label'));
        if(shared){
         const refs=shared.parentElement;
         refs.dataset.itemIconLinks='';
         refs.append(' · ',create('span','Artwork: Grinding Gear Games'));
         art.hidden=true;
        }else art.replaceChildren(...icons);
        return;
       }
      }
      if(row.withdrawn_filter_notice||row.historical_identity&&!record.unique_art){art.hidden=true;return;}
      const item=record.record;
      const exactBase=row.name===item.name&&row.kind==='base'&&item.kind==='base'&&row.slot===item.slot&&
       row.variant==='regular'&&item.variant===row.variant&&!row.historical_identity&&!item.identity_evidence&&
       !row.withdrawn_filter_notice&&!row.renamed_to&&!item.filter_notices?.some(note=>note.type==='removed');
      const exactGlove=exactBase&&row.slot==='Gloves'&&
       ((row.id==='base:destroyer-mitts:regular'&&row.name==='Destroyer Mitts'&&item.item_card_reference===baseItemHref(row))||
        (row.id==='base:buckled-wraps:regular'&&row.name==='Buckled Wraps'&&!item.item_card_reference));
      // These exact regular Boot cards match the pinned 1.0 base visual IDs.
      const bootArt=exactBase&&row.slot==='Boots'&&
       ((row.id==='base:featherweight-boots:regular'&&row.name==='Featherweight Boots'&&item.item_card_reference===baseItemHref(row))||
        ((row.id==='base:threaded-shoes:regular'&&row.name==='Threaded Shoes'||
         Object.hasOwn(correctedBootArtworkCards,row.id)&&correctedBootArtworkCards[row.id]===row.name)&&!item.item_card_reference));
      // Knight Armour's defence stats use game files, so it has no exact PoE2DB stats link to reuse.
      const knightArt=row.id==='base:knight-armour:regular'&&row.name==='Knight Armour'&&exactCurrentBodyArmourArt(row,item);
      const lookupItem=(exactGlove||bootArt||knightArt)&&!item.item_card_reference?{...item,item_card_reference:baseItemHref(row)}:item;
      const link=item.kind!=='unique'&&!record.art_id&&!record.nonunique_art&&!record.unique_art
       ? itemCardReferenceLink(lookupItem,row,record.sources,record.reviewed) : null;
      if(link){
       // Plumed Cap's exact regular card and pinned FourHelmetDex11 icon agree.
       const helmetArt=exactBase&&row.id==='base:plumed-cap:regular'&&row.name==='Plumed Cap'&&row.slot==='Helmet';
       const bodyArt=exactBase&&row.slot==='Body armour'&&Object.hasOwn(bodyArmourArtworkCards,row.id)&&bodyArmourArtworkCards[row.id]===row.name;
       const checked=(helmetArt||bodyArt||exactGlove||bootArt||knightArt)&&link.href===baseItemHref(row);
       const note=create('p',checked?'Artwork: Grinding Gear Games':'Item card reference; no artwork embedded.');
       note.className='starter-note';
       if(checked){
        link.textContent=row.name+((bootArt||knightArt)?' artwork':' stats and artwork')+' on PoE2DB ↗';
        art.dataset[helmetArt?'helmetArtSource':exactGlove?'gloveArtSource':bootArt?'bootArtSource':'bodyArmourArtSource']='';
       }
       art.replaceChildren(link,note);
      } else {
       attachArt(art,row,record,()=>generation===ticket&&root.classList.contains('active'));
       // No-art cards need no warning. Exact artwork load failures still explain what happened.
       if(!row.historical_identity&&!record.art_id&&!record.nonunique_art&&!record.unique_art&&
          art.childElementCount===1&&art.firstElementChild===artStatus&&artStatus.textContent==='No exact artwork verified for this item.')art.hidden=true;
      }
     }
     catch {
      readyForReveal=false;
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
     }finally{
      if(phoneReveal&&!usedPhoneReveal){
       usedPhoneReveal=true;
       const reveal=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!phoneReveal()||!readyForReveal||generation!==ticket||!root.classList.contains('active')||docked())return;
        revealPhoneDetails(btn,body);
       }));
       if(readyForReveal&&art.nextElementSibling===body&&!art.hidden&&art.hasAttribute('data-item-art-pending')){
        // Artwork ahead of the text can still grow or collapse. Never measure a placeholder.
        const geometry=new MutationObserver(()=>{
         if(art.hasAttribute('data-item-art-pending'))return;
         geometry.disconnect();clearTimeout(deadline);reveal();
        });
        geometry.observe(art,{attributes:true,attributeFilter:['data-item-art-pending']});
        const deadline=setTimeout(()=>{geometry.disconnect();phoneReveal();},1500);
       }else reveal();
      }
     }
    }; onRailOpen(); request();

   }
   return article;
  }));
  pruneCardArt();
  artCredit.hidden=!thumbnailSlots.length;
  for(const [thumb,row] of thumbnailSlots)attachThumbnail(thumb,row,()=>generation===ticket&&thumb.isConnected);
  // A keyboard Retry or another control may claim focus after this render
  // but before the scheduled navigation handoff. Leave that focus alone.
  let atOpen=scrollY;
  const focusBeforeHandoff=document.activeElement;
  // The browser can clear a now-hidden patch or filter link after render.
  const hiddenOrigin=(arrival||focusPatch&&!root.contains(focusBeforeHandoff))&&
   focusBeforeHandoff!==document.body&&!focusBeforeHandoff?.getClientRects().length;
  if(namedUpgradeReturn)requestAnimationFrame(()=>{
   if(generation!==ticket||!root.classList.contains('active')||home.hidden||
      document.activeElement!==focusBeforeHandoff||!namedUpgradeReturn.allowed())return;
   const link=[...list.querySelectorAll('[data-named-upgrade-options] a')].find(a=>a.hash===namedUpgradeReturn.to&&
    a.closest('article')?.querySelector(':scope > button[data-item-id]')?.dataset.itemId===namedUpgradeReturn.id);
   if(!link?.getClientRects().length)return;
   link.focus({preventScroll:true});
   window.scrollTo({top:namedUpgradeReturn.y,behavior:'instant'});
   const top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
    .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
   const r=link.getBoundingClientRect();
   if(r.top<top||r.bottom>innerHeight)link.scrollIntoView({block:'center',behavior:'instant'});
  });
  else if(focusPager||focusId)requestAnimationFrame(()=>{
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
 // A rejected history write must not publish stale controls or allow an
 // in-flight index/detail render to replace the honest pending state.
 function suspendHistoryUpdate(){
  ++ticket;
  olderDisclosureObserver?.disconnect();
  const controls=[status,disclosure.toggle,disclosure.results,otherVersion,pager];
  const saved=controls.map(node=>({node,hidden:node.hidden,inert:node.inert}));
  for(const {node} of saved){node.hidden=true;node.inert=true;}
  let resumed=false;
  return ()=>{
   if(resumed)return;
   resumed=true;
   for(const {node,hidden,inert} of saved){node.hidden=hidden;node.inert=inert;}
  };
 }
 function apply({scope: target, id, q, page, focusId,focusPager,focusPatch,focusItemBlock, arrival, renameReturn, namedUpgradeReturn, phoneReveal, olderComparison, open, version} = {}) {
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
   render(selection,page,{focusId,focusPager,focusPatch,focusItemBlock,arrival,renameReturn,namedUpgradeReturn,phoneReveal,olderComparison});
  }
  else { olderDisclosureObserver?.disconnect(); pager.hidden=true; list.replaceChildren(); onPatchQuery(); }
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
 return {apply,input,suspendHistoryUpdate};
}
