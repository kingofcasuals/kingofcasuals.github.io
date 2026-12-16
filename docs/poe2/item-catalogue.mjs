// Standalone prototype. No fixture is added to the patch ledger.
export function mountItemCatalogue(root, {search, patchOnly, loadIndex, loadDetails, navigate, onPatchQuery = () => {}, bindScope = true, onRailOpen = () => {}, onItemPatch = () => null, lookupEntry = () => null, attachArt = () => {}, iconReferences, rememberDisplay = () => {}, rememberItemLink = () => {}}) {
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
 home.prepend(status,evidenceLabel,otherVersion);
 list.before(disclosure.toggle,disclosure.results);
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
   for(const element of ['Physical','Fire','Cold','Lightning','Chaos'])if(e.damage[element])
    pair(element+' Damage',e.damage[element].join('–'));
   pair('Critical hit chance',e.crit_percent+'%');pair('Attacks per second',String(e.attacks_per_second));
   if(e.weapon_range!=null)pair('Weapon range',String(e.weapon_range));
   if(e.reload_seconds!=null)pair('Reload time (PoE2DB)',e.reload_seconds+' s');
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
 // Show the database's equip gate next to the item name. Do not mix it
 // into attributes from game files or apply base stats to a named Unique.
 function baseReference(row,record,ref){
  if(!ref||row.kind!=='base'||record.kind!=='base'||row.historical_identity||row.filter_statuses?.includes('removed')||
     row.variant!==record.variant||row.name!==ref.name||record.name!==ref.name||row.slot!==ref.slot||record.slot!==ref.slot)return [];
  const lines=[];
  const add=(parts,url)=>{
   if(!parts.length)return;
   const host=new URL(url).hostname;
   const caption={'poe2db.tw':'PoE2DB','www.poe2way.com':'PoE2Way','vaal.tools':'Vaal Tools'}[host];
   if(!caption||!url.startsWith('https://'))return;
   const p=create('p',parts.join(' · ')),a=create('a',caption+' ↗');
   p.dataset.baseReference='';a.href=url;a.target='_blank';a.rel='noopener noreferrer';
   p.append(' · ',a);lines.push(p);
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
  if(ref.split)parts.push('Base damage: '+Object.entries(ref.split).map(([type,pair])=>pair.join('–')+' '+type).join(' + '));
  add(parts,ref.url);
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
     row.change_evidence==='no_documented_change'&&lines.every(line=>line[2]==='https://poe2db.tw/us/'+row.name.replaceAll("'","").replaceAll(' ','_'));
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
 function reviewedProperties(lines,row) {
  const acquisition=lines.find(([label])=>label==='How to get it');
  if(acquisition){
   const facts=lines.filter(line=>line!==acquisition);
   const section=facts.length?reviewedProperties(facts,row):create('section');
   const note=create('p',acquisition[1]),link=create('a','PoE2DB ↗');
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
   heading.append(row.fixed_unique_effects?'Fixed 1.0 effects · ':'Selected 1.0 rolls · ',link);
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
  const references=source=>source.startsWith('https://vaal.tools/items/')||source.startsWith('https://poe2db.tw/us/');
  const initial=lines.filter(([, ,source])=>!references(source));
  const itemReferences=lines.filter(([label,,source])=>label!=='How to get it'&&references(source));
  function append(title,rows){
   if(!rows.length)return;
   const list=document.createElement('dl');
   for(const [label,value,source] of rows){
    const dd=create('dd',value);
    const caption=source.startsWith('https://pathofexile2.com/community/post/683')?'GGG 1.0'
     :source.startsWith('https://vaal.tools/items/')?'Vaal item data'
     :source.startsWith('https://poe2db.tw/us/')?'PoE2DB':null;
    const linkedCharmRequirement=row.kind==='charm'&&row.variant==='regular'&&label==='Required level'&&
     itemIcons[row.id]?.[3]?.[0]?.[1]===source;
    if(caption&&!linkedCharmRequirement){
     const a=create('a',caption+' ↗');a.href=source;a.target='_blank';a.rel='noopener noreferrer';dd.append(' ',a);
    }
    list.append(create('dt',label),dd);
   }
   section.append(create('h4',title),list);
  }
  append(initial.some(line=>line[2]==='steam-27351993')?'From the 1.0 game files':'From the 1.0 patch notes',initial);
  append('1.0 item references',itemReferences);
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
  'unique:echo-of-kalandra:regular':["Echo of Kalandra","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/echo_of_kalandra/"]]],
  'unique:graveturn-bell:regular':["Graveturn Bell","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/graveturn_bell/"]]],
  'unique:hinekora-s-will:regular':["Hinekora's Will","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/hinekora_s_will/"]]],
  'unique:penance:regular':["Penance","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/penance/"]]],
  'unique:requiem:regular':["Requiem","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/requiem/"]]],
  'unique:seven-league-step:regular':["Seven-League Step","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/seven_league_step/"]]],
  'unique:silver-wolves-heirloom:regular':["Silver Wolves Heirloom","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/silver_wolves_heirloom/"]]],
  'unique:the-honoured-dead:regular':["The Honoured Dead","Unverified slot","1.0.0",[["View on Vaal","https://vaal.tools/uniques/the_honoured_dead/"]]],
  // Pinned Unique image pages: two archived 0.5.5 identities, all others 1.0.
  'unique:blackflame:regular':["Blackflame","Ring","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Rings/Uniques/Blackflame.png"]]],
  'unique:blue-tongue:regular':["Blue Tongue","Unverified slot","1.0.0",[["View icon","https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Bluetongue.png"]]],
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
 // These fixed effects come from the exact item cards, not the league index above.
 const weaponEffects=Object.freeze({
  "unique:belmund-s-bane:regular":["Belmunds_Bane","Level 14 Batwing Brume","Projectile Attacks Chain once more.","Each hit with this weapon Impales 5 times.","Extracting Impales restores 1% of the extracted damage as Life over 4 seconds.","Enemies you extract Impales from can never recover Life."],
  "unique:sable-edge:regular":["Sable_Edge","Level 15 Feasting Blade","Bleeding you inflict deals damage 100% faster.","25% increased Attack Speed while Leeching.","Life Leech continues when your unreserved Life is full."]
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
  "unique:seven-league-step:regular":["Seven-League Step","Unverified slot","Seven-League_Step",{"property":"Featherweight Boots · Requires level 1 · 40% increased Movement Speed."}],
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
 function currentItemReference(record,row){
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
   for(const skill of proof.skills){
    const title=source('https://vaal.tools/skills/'+skill.slug+'/',skill.name);
    const term=document.createElement('dt');
    term.append(title);
    const value=create('dd',types[skill.role]+(skill.note?' · '+skill.note:''));
    details.append(term,value);
   }
   section.append(details);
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
   const sourceTitle=url=>new URL(url).hostname==='vaal.tools'?'Vaal Tools item ↗':'PoE2DB item ↗';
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
  const facts=(envelope.current_unique_facts||[]).filter(fact=>!(
   mounted.length===1&&bridge&&sameArmourNativeFact(fact,bridge.approved_projection)&&
   mounted[0].dataset.armourBridgeLine===fact.text));
  if (!facts?.length||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity||record.renamed_to||
      record.name!==row.name||record.slot!==row.slot) return;
  const required=facts.find(fact=>fact.kind==='required_level');
  const modifiers=facts.filter(fact=>fact.kind!=='required_level');
  const nodes=renderVerifiedUniqueFacts({required_level:required?{level:required.level,source:required.current_source}:null,modifiers},create);
  const profile=body.querySelector(':scope > [data-current-unique-profile]');
  if (profile) {profile.append(...nodes);return;}
  const section=create('section');
  section.dataset.uniqueVerifiedFacts='';
  section.append(create('h4','Current stats'),...nodes);
  body.prepend(section);
 }
 // The pinned talisman.lua tooltip wraps one fixed effect across L22–23.
 // Join only that exact evidence pair for presentation; the source payload stays verbatim.
 function approvedUniqueContinuation(row,profile,first,second,roles){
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
 function renderFrozenArmour(envelope,row){
  const profile=envelope.current_armour_profile_v2;
  if(!profile||row.kind!=='unique'||row.variant!=='regular'||row.historical_identity
     ||profile.identity.name!==row.name||profile.identity.slot!==row.slot)return null;
  const block=create('section');block.dataset.currentUniqueProfile='';block.dataset.currentArmourV2='';
  const heading=create('h4','Current stats'),base=create('p',profile.identity.base);
  if(profile.requirements)base.append(' · '+profile.requirements);
  const names={armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',ward:'Ward'};
  const defence=Object.entries(profile.base_defences).map(([key,value])=>value+' '+names[key]);
  block.append(heading,base);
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
   const [first,last]=profile.source_lines,heading=create('h4','Current stats'),info=create('p');
   block.dataset.currentUniqueReference='';
   const pob='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/'+profile.pob_file+'#L'+first+'-L'+last;
   const baseUrl='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items/'+encodeURIComponent(profile.base_file);
   info.className='item-detail-base';
   info.textContent=profile.base;
   block.append(heading,info);
   const fields=[];
   if(profile.unique_equip_level)fields.push('Unique equip level: '+profile.unique_equip_level[0]);
   const {level,strength:str,dexterity:dex,intelligence:int}=profile.base_equip||{};
   const gates=[!profile.unique_equip_level&&level?'level '+level:'',str?str+' Strength':'',dex?dex+' Dexterity':'',int?int+' Intelligence':''].filter(Boolean);
   if(gates.length)fields.push('Base requirements: '+gates.join(', '));
   const names={armour:'Armour',evasion:'Evasion',energy_shield:'Energy Shield',ward:'Ward'};
   const defence=Object.entries(profile.base_defences||{}).map(([key,value])=>value+' '+names[key]);
   if(defence.length)fields.push('Base defence before modifiers: '+defence.join(', '));
   if(fields.length){
    const base=create('p',fields.join(' · '));base.className='item-detail-requirements';block.append(base);
   }
   block.append(...renderCurrentUniqueModifiers(row,profile));
   const credit=create('p');credit.className='item-detail-source';
   credit.append(link('Path of Building reference ↗',pob));
   if(fields.length)credit.append(' · ',link('Base item data ↗',baseUrl));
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
  }else if(profile.older_patch){
   const note=create('p','Before 0.2.0, item rarity rolled 10–20%. The patch lowered the top roll. ');
   note.append(link('Read official source ↗',profile.older_patch));
   patch.append(create('summary','Patch changes · 0.2.0'),note);
   out.push(patch);
  }
  return out;
 }
 function currentBaseTrait(record,row,trait) {
  if(!trait||row.kind!=='base'||record.kind!=='base'||row.historical_identity||row.renamed_to||
    trait.name!==row.name||row.name!==record.name||trait.slot!==row.slot||row.slot!==record.slot||
    trait.variant!==row.variant||row.variant!==record.variant)return [];
  if(trait.role!=='granted_skill')return [];
  const list=create('dl'),value=create('dd',trait.value),link=create('a','PoE2DB ↗');
  link.href=trait.sources[0];link.target='_blank';link.rel='noopener noreferrer';
  value.append(' ',link);list.append(create('dt','Granted skill'),value);
  list.dataset.currentBaseTrait=trait.role;
  return [list];
 }
 function renderDetails(parent, record, sources, sample, ranges, comparisons, chargeObservation, row, reviewed, importedProfile=false, officialArmourFields=[]) {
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
   day2_launch_hotfix:'Current temporary recovery',re_enablement:'Availability in the patch notes',documented_update:'Documented change',existing_copy_policy:'Existing copies and Divine Orbs',new_copy_policy:'What needs a new copy',
   max_life:'Maximum Life',evasion_and_energy_shield_percent:'Increased Evasion and Energy Shield',
   maximum_power_charges:'Maximum Power Charges',physical_attack_damage_leeched_as_life_percent:'Physical Attack Damage leeched as Life',
   damage_while_leeching_percent:'Increased damage while leeching',area_of_effect_percent:'Increased area of effect',
   movement_speed_at_full_life_percent:'Increased movement speed at full Life',added_strength:'Added Strength',added_evasion_rating:'Added Evasion Rating'};
  const fieldLabel=k=>labels[k]||k.charAt(0).toUpperCase()+k.slice(1).replace(/_(?:percent|seconds)$/,'').replaceAll('_',' ');
  const leagueReference=reviewed?.length?null:uniqueRollReference(record,row,sources);
  const lookup=record.kind==='unique'?itemCardReferenceLink(record,row,sources,reviewed):null;
  const direct=directCardReference(record,row,sources,reviewed,lookup);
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
  for(const [label,key] of [...standard,...supplemental.map(k=>[fieldLabel(k),k])]){
   const field=record.fields?.[key];
   if(field?.status!=='official'||field.value==null)continue;
   const value=field.value;
   const unit=typeof value==='string'?'':key.endsWith('_percent')?'%':key.endsWith('_seconds')?' s':'';
   const message=format(value)+unit;
   const dd=create('dd',(leagueReference||direct)&&key==='announcement'?'GGG announced this Unique in 1.0.':message);
   const source=field?.source&&sources?.[field.source];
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
   if(paired&&key===modKey)decision.append(create('dt',key==='mods'?'1.0 · Explicit modifier':'1.0 · Implicit modifier'),dd);
   else if(paired&&key==='existing_copy_policy')decision.append(create('dt','Your existing copy'),dd);
   else if(separatedPatch&&field.source===record.change_source&&
    (['documented_update','existing_copy_policy','new_copy_policy'].includes(key)||officialArmourFields.includes(key)))updateRows.append(create('dt',label),dd);
   else wrap.append(create('dt',label),dd);
  }
  // Reuse the lookup once the exact name, base and current announcement have passed the league check.
  let lookupNote=leagueReference?leagueWeaponNote(record,row,lookup):null;
  if(!lookupNote&&lookup&&!direct){
   lookupNote=create('p');
   lookupNote.append(lookup,' · Database lookup only; check its patch version.');
  }
  const currentReference=currentItemReference(record,row);
  const belt=beltNote(row,record,sources);
  if(belt)currentReference.push(belt);
  const change=onItemPatch(row.id,record.name);
  if(change){
   const p=create('p');p.className='launch-fix';p.dataset.patch100b='';
   const link=create('a',change.label||'1.0.0b patch ↗');link.href=change.url;
   link.target='_blank';link.rel='noopener noreferrer';link.className='entity-link';
   p.append(link,' '+change.text);currentReference.unshift(p);
  }
  const historic=record.identity_evidence;
  const history=[];
  if(historic){
   const hasCurrent=record.change_evidence==='documented_change';
   const note=create('p',historic.status==='discontinued_historical'
    ? (hasCurrent?'Historical record only: the 0.5.5 source listed this item as no longer obtainable. The 1.0 patch note above is separate.':'Historical record. The 0.5.5 source listed this item as no longer obtainable. Its 1.0 stats and availability are not verified here.')
    : currentReference.length||hasUniqueStats(row,reviewed)?'Older 0.5.5 reference, separate from the 1.0 item data above.':'Historical record. This 0.5.5 source verifies the item identity only, not its 1.0 stats or availability.');
   const sourceList=document.createElement('p');
   if(!importedProfile||historic.status!=='historical')sourceList.append(create('span','Older 0.5.5 item sources: '));
   for(const [url,label,pattern] of [[historic.origin,'Historical item record ↗',/^https:\/\/exiledb\.com\/uniques\/[a-z0-9-]+$/],[historic.corroboration,'Second 0.5.5 item record ↗',/^https:\/\/pathofmuffins\.com\/uniques\/[a-z0-9-]+$/]]){
    if(!pattern.test(url||''))continue;
    const link=create('a',label); link.href=url;link.target='_blank';link.rel='noopener noreferrer';sourceList.append(link,' ');
   }
   if(historic.archive_name!==record.name)sourceList.append(create('span','Listed in 0.5.5 as '+historic.archive_name+'.'));
   let historyNodes=[note,sourceList];
   if(importedProfile&&historic.status==='historical'){
    const older=create('details');
    older.dataset.itemOlderSources='';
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
  }else if(wrap.children.length)first.push(wrap);
  if(row.inventory_size_only)notices.push(create('p','Gameplay stats aren’t listed here.'));
  const facts=[...first,...currentReference];
  if(observed)facts.push(observed);
  if(charges)facts.push(charges);
  const extras=renderRangeObservations(record,ranges,row,charges);
  const patchNotes=[];
  if(updateRows.children.length){
   const section=create('section');section.dataset.itemOfficialChanges='';
   section.append(create('h4','Patch changes · 1.0'),updateRows);patchNotes.push(section);
  }
  if(!facts.length&&!reviewed?.length&&!notices.length&&!extras.length&&!direct&&!before&&!history.length&&!patchNotes.length)
   facts.push(create('p','No 1.0 stats listed.'));
  parent.replaceChildren(...facts,...extras,...patchNotes,...notices,...(direct?[direct]:[]),...(before?[before]:[]),...history);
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
  const category=tokens.length>1&&(uniqueMarker.test(tokens[0])?tokens.slice(1):uniqueMarker.test(tokens.at(-1))?tokens.slice(0,-1):null);
  const key=category&&slotKey(category.join(' '));
  const keys=key&&[key,key.replace(/s$/,'')];
  const slot=keys&&index.find(r=>r.kind==='unique'&&keys.includes(slotKey(searchSlot(r))));
  // Keep exact item names above any matching category syntax.
  const exactName=slot&&index.some(r=>loose(displayName(r))===normalized);
  const matchesQuery=r=>{
   if(slot)return exactName?loose(displayName(r))===normalized:r.kind==='unique'&&slotKey(searchSlot(r))===slotKey(searchSlot(slot));
   const text=loose([displayName(r),searchSlot(r),kindLabels[r.kind],...(r.aliases||[])].join(' '));
   const slotWords=loose(searchSlot(r)).split(/[^a-z0-9]+/);
   return tokens.every(t=>{
    if(uniqueMarker.test(t))return r.kind==='unique';
    return text.includes(t)||(t.endsWith('s')&&slotWords.includes(t.slice(0,-1)));
   });
  };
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
   const evidence=removed||row.historical_identity||row.withdrawn_filter_notice||row.renamed_to?'':row.current_charge_observed?'From the game files':row.change_evidence==='documented_change'?'Patch notes':row.change_evidence==='documented_unchanged'?'Confirmed unchanged':row.inventory_size_only?'Inventory size only':row.acquisition_only?'How to get it':row.reviewed_properties&&row.kind!=='unique'?'Some stats':!row.reviewed_properties&&row.current_item_reference?'Item reference':'';
   const meta=create('p',[kind!==slot?kind:null,slot,version,evidence].filter(Boolean).join(' · '));
   meta.className='item-result-meta';article.append(create('h3',name),meta);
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
    const docked=()=>getComputedStyle(box).position==='fixed';
    box.addEventListener('keydown',e=>{
     if(e.key!=='Escape'||e.defaultPrevented||!docked())return;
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
      const armourCoexist=renderArmourPatchCoexist(record,row);
      const profile=renderCurrentUnique(record,row);
      const reference=profile&&record.current_unique_profile.evidence==='pob_repoe';
      const armour=renderFrozenArmour(record,row);
      const replaced=new Set(reference?record.current_unique_profile.retain_reviewed_except.map(line=>JSON.stringify(line)):
       armour?record.current_armour_profile_v2.replace_reviewed.map(x=>JSON.stringify(x.original)):[]);
      const reviewed=(reference||armour)?record.reviewed?.filter(line=>!replaced.has(JSON.stringify(line))):record.reviewed;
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
      const paired=(!profile||reference)&&renderDetails(body,record.record,record.sources,record.base_observations,record.range_observations,record.before_comparisons,record.charge_observations,row,reviewed,!!reference,armourCoexist?record.current_armour_coexist_v2.official_fields_to_patch_presentation.concat(record.current_armour_coexist_v2.protected_official_fields.filter(k=>k.startsWith("removed_"))):[]);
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
      if((!profile||reference)&&reviewed?.length){
       const section=reviewedProperties(reviewed,row);
       appendCurrentSocketEffects(section,record,row);
       const primary=paired?body.querySelector('.item-decision'):
        reviewed.every(([label])=>label==='Inventory size')&&(body.querySelector('[data-item-base-observation]')||body.querySelector(':scope > dl'));
       if(primary)primary.after(section);
       else body.prepend(section);
      }
      body.prepend(...baseReference(row,record.record,record.base_reference),...equipRequirement(record.record,row),
       ...currentBaseTrait(record.record,row,record.current_base_trait));
      if(reference)body.prepend(...profile);
      if(armour)body.prepend(armour);
      if(armourCoexist)body.prepend(armourCoexist);
      mergeVerifiedUniqueFacts(body,row,record);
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
      if(paired){
       inner.append(art);
       if(stillHere&&!focusPatch&&!arrival)requestAnimationFrame(()=>{
        if(generation!==ticket||!root.classList.contains('active')||docked())return;
        if(document.activeElement===btn||(!focusId&&document.activeElement===focusBeforeHandoff))
         btn.scrollIntoView({block:'start',behavior:'instant'});
       });
      }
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
