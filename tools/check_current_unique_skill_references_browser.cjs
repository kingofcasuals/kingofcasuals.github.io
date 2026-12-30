'use strict';
const moved=require('./named_weapon_dedup_expectations.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_current_unique_skill_references_browser.cjs PREVIEW_URL [chromium|firefox|webkit]');
const base=new URL('/',process.argv[2]).href;
const engine=process.argv[3]||process.env.GUIDE_BROWSER||'chromium';
const data=JSON.parse(fs.readFileSync(new URL('../docs/poe2/data/item-catalogue-1.0.0.json','file://'+__filename))).items;
const changes=Object.entries(data).filter(([,r])=>r.current_item_reference);
const masterReach='unique:the-master-s-reach:regular';
const dreamer='unique:dreamer-s-benediction:regular';
const priorChanges=changes.filter(([id])=>id!==masterReach&&id!==dreamer);
assert.equal(priorChanges.length,86);
assert.equal(priorChanges.reduce((n,[,r])=>n+r.current_item_reference.skills.length,0),92);
assert.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(priorChanges.map(([id])=>id).sort())).digest('hex'),
 '0743a5b3c2879ccc7d93715a7d8e08cd2ebe7e93b1aa07c24558aa92b2d9922b','exact prior reference membership');
assert.equal(changes.length,88);
assert.equal(changes.reduce((n,[,r])=>n+r.current_item_reference.skills.length,0),94);
assert.deepEqual(data[masterReach].current_item_reference,{item_id:10040,vaal_name:"The Master's Reach",base:'Tethering Bands',
 item_url:'https://vaal.tools/uniques/the_master_s_reach/',skills:[{slug:'untether',name:'Untether',base_item_id:4388,skill_gem_id:517,granted_effect_id:9020,role:'item_cast'}]});
assert.deepEqual(data[dreamer].current_item_reference,{item_id:507,vaal_name:"Dreamer's Benediction",base:'Spiral Wraps',
 item_url:'https://vaal.tools/uniques/dreamer_s_benediction/',skills:[{slug:'chayula_s_grasp',name:"Chayula's Grasp",base_item_id:5770,skill_gem_id:1364,granted_effect_id:714,role:'item_cast'}]});
assert.equal(data['base:spiral-wraps:regular'].current_item_reference,undefined);
const important=new Set(['sable-edge','stalwart-ode','the-raven-s-flock','death-s-hand','guiding-palm-of-the-eye','screamcatcher','the-watcher-in-the-dark','ashcaller','svalinn','viper-s-pledge','grasp-of-undeath','seske-s-spoon','tyranny-s-grip','ervig-s-ruin','the-master-s-reach','dreamer-s-benediction']);
const itemKey=s=>'unique:'+s+':regular';
const namedCasterRefs=new Map([
 [itemKey('enezun-s-charge'),['volatile_dead','enezun_s_charge']],
 [itemKey('cursecarver'),['decompose','cursecarver']],
 [itemKey('sanguine-diviner'),['bone_blast','sanguine_diviner']],
 [itemKey('sire-of-shards'),['sigil_of_power','sire_of_shards']],
 [itemKey('taryn-s-shiver'),['freezing_shards','taryn_s_shiver']],
 [itemKey('the-wicked-quill'),['chaos_bolt','the_wicked_quill']],
 [itemKey('font-of-power'),['malice','font_of_power']],
]);
const roleLabel={base_skill:'Base skill',item_cast:'Item cast',persistent_grant:'Persistent item skill',trigger:'Triggered effect',conditional:'Conditional'};
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const width of [390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  const homeSearch=page.locator('#home-build-query');
  await homeSearch.fill('The Raven’s Flock');await homeSearch.press('Enter');
  const active=page.locator('#page-search-roadmap.active');await active.waitFor();
  await active.getByRole('button',{name:'Item catalogue',exact:true}).click();
  const search=page.getByRole('combobox',{name:'Search item catalogue'});
  const details=n=>page.getByRole('button',{name:'Details for '+n,exact:true});
  const panel=n=>active.getByRole('region',{name:n+' item details',exact:true});
  const section=n=>panel(n).locator('[data-current-item-reference]');
  const open=async(id)=>{await page.goto(base+'#item='+encodeURIComponent(id));return panel(data[id].name);};
  await search.fill('The Raven’s Flock');
  await details("The Raven's Flock").click();
  const raven=section("The Raven's Flock");
  await raven.getByText(/Up to 30 ravens count as one minion/).waitFor();
  assert.match(await raven.textContent(),/Mad Flight sends 10 out/);
  const raven101=raven.locator('[data-item-raven-flock101]');
  await raven101.waitFor({state:'visible'});await raven101.scrollIntoViewIfNeeded();
  assert.equal(await raven101.count(),1);
  assert.match(await raven101.innerText(),/You or your minions gain one Raven per point of enemy Power killed/);
  assert.match(await raven101.innerText(),/A Rare or Unique enemy in your Presence adds a Raven every 2–1.05 seconds at skill levels 1–20/);
  assert.match(await raven101.innerText(),/Mad Flight sends 10 ravens out, has a 10-second base cooldown, and attacks between mirrors for 5 seconds, hitting every 0.12 seconds/);
  assert.match(await raven101.innerText(),/converts 70% of its Physical damage to Chaos/);
  assert.deepEqual(await raven101.locator('a').evaluateAll(as=>as.map(x=>[x.href,x.textContent,x.target,x.rel])),[
   ['https://vaal.tools/skills/spiralling_conspiracy/','Vaal Tools 1.0.1 skill data ↗','_blank','noopener noreferrer'],
   ['https://poe2db.tw/us/Spiralling_Conspiracy','PoE2DB skill data ↗','_blank','noopener noreferrer']]);
  await page.goBack();await search.waitFor();
  assert.equal(await search.inputValue(),'The Raven’s Flock');
  for(const [query,title] of [["Ervig's Cane","Ervig's Ruin"],['Bluetongue','Blue Tongue'],['Ancestral Arbalest','Ancestral Commander'],['Brutus’ Lead Sprinkler',"Brutus' Lead Sprinkler"]]){
   await search.fill(query);
   await details(title).waitFor();
  }
  // Qualified database spellings find the same current upgrade, never a regular or older copy.
  const version=active.getByRole('combobox',{name:'Version'});
  const itemStatus=active.locator('[data-item-status]');
  const resultIds=()=>active.locator('#item-catalogue-list button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId).sort());
  for(const [alias,title,id,regularIds] of [
   ['Ancestral Arbalest','Ancestral Commander','unique:ancestral-commander:runeforged',['unique:ancestral-commander:regular','unique:ancestral-commander:runeforged']],
   ['Bluetongue','Blue Tongue','unique:blue-tongue:runeforged',['socketable:legacy-of-bluetongue:regular','unique:blue-tongue:regular','unique:blue-tongue:runeforged']]
  ]){
   await search.fill(alias);
   await itemStatus.getByText('Showing 1–'+regularIds.length+' of '+regularIds.length+' matching items.',{exact:true}).waitFor();
   assert.deepEqual(await resultIds(),regularIds);
   for(const query of ['Runeforged '+alias,'Runeforged '+title]){
    await search.fill(query);await search.press('Enter');
    await itemStatus.getByText('Showing 1–1 of 1 matching item.',{exact:true}).waitFor();
    const opener=details('Runeforged '+title);
    await opener.waitFor();
    assert.deepEqual(await resultIds(),[id]);
    const originHash=await page.evaluate(()=>location.hash);
    await opener.press('Enter');
    await panel('Runeforged '+title).locator('[data-current-named-upgrade]').waitFor();
    assert.equal(await page.evaluate(()=>decodeURIComponent(location.hash)),'#item='+id);
    await page.goBack({waitUntil:'commit'});
    await page.waitForURL(url=>url.hash===originHash);
    await page.waitForFunction(id=>document.activeElement?.dataset.itemId===id,id);
    assert.equal(await search.inputValue(),query);
    assert.equal(await version.inputValue(),'current');
    assert.equal(await opener.getAttribute('aria-expanded'),'false');
    assert.deepEqual(await resultIds(),[id]);
   }
   await version.selectOption('historic');
   await itemStatus.getByText('No match in the item catalogue.',{exact:true}).waitFor();
   assert.deepEqual(await resultIds(),[]);
   await version.selectOption('all');
   await itemStatus.getByText('Showing 1–1 of 1 matching item.',{exact:true}).waitFor();
   assert.deepEqual(await resultIds(),[id]);
   await version.selectOption('current');
   await search.fill('Runemastered '+alias);
   await itemStatus.getByText('No match in the item catalogue.',{exact:true}).waitFor();
   assert.deepEqual(await resultIds(),[]);
  }
  await search.fill('Legacy of Bluetongue');
  await itemStatus.getByText('Showing 1–1 of 1 matching item.',{exact:true}).waitFor();
  assert.deepEqual(await resultIds(),['socketable:legacy-of-bluetongue:regular']);
  await search.fill("Seske's Spoon");
  await details("Seske's Spoon").waitFor();
  await details("Legacy of Seske's Spoon").waitFor();
  // All nine Sceptres: six retain their existing sections, and three have exact new regular rolls.
  const sceptres=Object.entries(data).filter(([,r])=>r.kind==='unique'&&r.slot==='Sceptre');
  assert.equal(sceptres.length,9);
  const newSceptres=new Map([
   [itemKey('font-of-power'),['Font_of_Power',['Spirit: 30–50% increased','Maximum Mana +40–60','Mana Regeneration Rate: 20–30% increased']]],
   [itemKey('sylvan-s-effigy'),['Sylvans_Effigy',['Spirit: 50–75% increased','Allies in your Presence regenerate 50–100 Life per second','All Attributes +6–12','Companions deal 50–100% increased damage to your Marked targets']]],
   [itemKey('the-dark-defiler'),['The_Dark_Defiler',['Maximum Mana +20–30','Intelligence +5–10','Mana Regeneration Rate: 10–30% increased']]]
  ]);
  for(const [id,record] of sceptres){
   const pane=await open(id), expected=newSceptres.get(id);
   const section=pane.locator('[data-unique-roll-source]');
   await section.waitFor();
   const rolls=pane.locator('[data-sceptre-rolls]');
   assert.equal(await rolls.count(),expected?1:0,id);
   if(expected){
    const [slug,values]=expected;
    const corroborates=await moved.corroborated(pane,rolls,id,values,'https://poe2db.tw/us/'+slug);
    assert.deepEqual(await rolls.locator('li').allTextContents(),corroborates?[]:values,id);
    assert.equal(await rolls.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+slug,id);
    assert.match(await pane.innerText(),/0\.5\.5 reference\./,id);
    const source=await rolls.innerText(), whole=await pane.innerText();
    assert.doesNotMatch(source,/Older|Drop|Obtainable|added in|new in/i,id);
    const caption=corroborates?'Matching 1.0 rolls':'Selected 1.0 rolls';
    if(corroborates)assert.equal(await rolls.innerText(),'Matching 1.0 rolls · PoE2DB ↗',id);
    assert.ok(whole.indexOf(caption)>=0&&whole.indexOf(caption)<whole.indexOf('0.5.5 reference.'),id);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }
  }
  // Prove all current regular shield references via the player-facing Search and Details paths.
  const shields=changes.filter(([id,r])=>r.slot==='Shield'&&r.change_evidence==='no_documented_change'&&id!==itemKey('prism-guardian'));
  assert.equal(shields.length,23);
  let ranges=0;
  for(const [id,r] of shields){
   await search.fill(r.name);
   await details(r.name).press('Enter');
   const pane=panel(r.name),rolls=pane.locator('[data-shield-rolls]');
   await rolls.waitFor();
   const values=await rolls.locator('li').allTextContents();
   ranges+=values.length;
   assert.ok(values.length&&values.every(x=>/\d+–\d+/.test(x)),id);
   assert.equal(await rolls.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+r.name.replaceAll("'","").replaceAll(' ','_'));
   assert.match(await pane.innerText(),/0\.5\.5 reference\./,id);
   assert.doesNotMatch(await rolls.innerText(),/drop|obtainable|new in|Runemastered|Divine Orb/i);
   if(id===itemKey('svalinn'))assert.ok(values.includes('Damage you take from blocked hits: 0–20%'));
   if(id===itemKey('doomgate'))assert.ok(values.includes('Damage you take from blocked hits: 25–40%'));
   if(id===itemKey('dunkelhalt'))assert.ok(values.includes('Evasion Rating +20–30'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   await page.goBack();await search.waitFor();
   assert.equal(await search.inputValue(),r.name);
  }
  assert.equal(ranges,63);
  for(const key of ['prism-guardian','merit-of-service','the-wailing-wall','redblade-banner','aegis-aurora','nightfall','bloodbarrier','sunsplinter','stalwart-ode']){
   const pane=await open(itemKey(key));
   await pane.locator('.entry-rail-header h3').waitFor();
   await pane.locator('.entry-detail-inner [aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
   assert.equal(await pane.locator('[data-shield-rolls]').count(),0,key);
  }
  const rows=width===1920?changes:changes.filter(([id])=>important.has(id.split(':')[1]));
  for(const [id,record] of rows){
   const card=await open(id), s=card.locator('[data-current-item-reference]');
   const ref=record.current_item_reference;
   await s.waitFor();
   assert.equal(await s.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),ref.item_url,id);
   assert.ok((await s.textContent()).includes(ref.base),id);
   if([455,480].includes(ref.item_id)){
    // With approved named art, this route blocks external image bytes. The
    // exact credited fallback must replace the superseded link-only credit.
    const sable=ref.item_id===455;
    const art=card.locator('.item-catalogue-art'),fallback=art.locator('p');
    const source='https://poe2db.tw/us/'+(sable?'Sable_Edge':'Stalwart_Ode');
    await fallback.getByRole('link',{name:'PoE2DB',exact:true}).waitFor();
    assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),source,id);
    assert.equal(await fallback.textContent(),sable?'Artwork matched to 1.0.1 item · PoE2DB · © Grinding Gear Games':'Artwork · PoE2DB · © Grinding Gear Games',id);
    assert.equal(await fallback.locator('a').count(),1,id);
    assert.equal(await art.locator('img,iframe').count(),0,id);
    assert.equal(await card.locator('[data-item-icon-links]').count(),0,id);
    assert.equal(await card.locator('a[data-unique-artwork-reference]').count(),0,id);
    if(sable){
     const effects=card.locator('[aria-live="polite"] [data-unique-use] a[data-item-card-reference]');
     assert.equal(await effects.count(),1,id);
     assert.equal(await effects.getAttribute('href'),source,id);
     assert.equal(await card.locator('a[href="'+source+'"]').count(),2,id+' exact named effects and art source roles');
    }
    // Native current stats and named skill evidence each cite one Vaal item source.
    const current=card.locator('[data-current-projected-tooltip="1.0.0b"]');
    assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),ref.item_url,id);
    assert.equal(await current.locator('a[href="'+ref.item_url+'"]').count(),1,id);
    assert.equal(await s.locator('a[href="'+ref.item_url+'"]').count(),1,id);
    assert.equal(await card.locator('a[href="'+ref.item_url+'"]').count(),2,id);
   }
   if([503,513].includes(ref.item_id)){
    const art=card.locator('.item-catalogue-art');
    const fallback=art.locator('p');
    await fallback.getByRole('link',{name:'PoE2DB',exact:true}).waitFor();
    assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+record.name.replaceAll("'","").replaceAll(' ','_'),id);
    assert.equal(await fallback.textContent(),'Artwork · PoE2DB · © Grinding Gear Games',id);
    assert.equal(await fallback.locator('a').count(),1,id);
    assert.equal(await card.locator('[data-item-icon-links]').count(),0,id);
    assert.equal(await art.locator('img,iframe').count(),0,id);
   }
   if(ref.item_id===472){
    // Exact Viper's Pledge 1.0.1 artwork is now mapped. External bytes are
    // intentionally blocked above, so the credited fallback replaces link-only art.
    assert.equal(id,itemKey('viper-s-pledge'));
    const art=card.locator('.item-catalogue-art'),fallback=art.locator('p');
    await fallback.getByRole('link',{name:'PoE2DB',exact:true}).waitFor();
    assert.equal(await fallback.textContent(),'Artwork matched to 1.0.1 item · PoE2DB · © Grinding Gear Games',id);
    assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Vipers_Pledge',id);
    assert.equal(await fallback.locator('a').count(),1,id);
    assert.equal(await art.locator('img,iframe').count(),0,id);
    assert.equal(await card.locator('[data-item-icon-links]').count(),0,id);
    assert.equal(await card.locator('a[data-unique-artwork-reference]').count(),0,id);
   }
   assert.equal(await s.locator('[data-item-raven-flock101]').count(),id===itemKey('the-raven-s-flock')?1:0,id);
   const list=s.locator('dl');
   assert.equal(await list.locator('dt a').count(),ref.skills.length,id);
   const proofs=list.locator('dd a');
   if(id===itemKey('shattered-moon')){
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[
     ['PoE2DB tooltip example ↗','https://poe2db.tw/us/Shattered_Moon'],
     ['Mobalytics tooltip example ↗','https://mobalytics.gg/poe-2/database/weapons/shattered-moon']
    ]);
    assert.equal(await list.locator('dt').first().textContent(),'Bloodmoon Crystals ↗ (Level 11 shown on named tooltips)');
   }else if(id===itemKey('tidebreaker')){
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[
     ['PoE2DB skill data ↗','https://poe2db.tw/us/Anchor_Drop'],
     ['PoE2DB named tooltip ↗','https://poe2db.tw/us/Tidebreaker'],
     ['Mobalytics named tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/tidebreaker']
    ],id);
    const reported=list.locator('[data-item-reported-grant-level="anchor_drop"]');
    assert.equal(await reported.count(),1,id);
    assert.match(await reported.textContent(),/^Reported skill level: 11\./,id);
    assert.equal(await reported.locator('a').count(),2,id);
    const cooldown=list.locator('[data-item-anchor-drop-cooldown]');
    assert.equal(await cooldown.count(),1,id);
    assert.equal(await cooldown.textContent(),'2-second base cooldown',id);
    assert.match(await card.textContent(),/After you Heavy Stun a Rare or Unique enemy.*after a short delay/,id);
    assert.doesNotMatch(await card.textContent(),/lands after 2 seconds|always triggers every 2 seconds/,id);
   }else if(id===itemKey('spire-of-ire')){
    const skill=list.locator('[data-item-reported-grant-level="chaotic_surge"]');
    assert.equal(await skill.count(),1,id);
    assert.match(await skill.textContent(),/^Reported skill level: 14\. The item data lists skill levels 1–20\./);
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[
     ['PoE2DB tooltip ↗','https://poe2db.tw/us/Spire_of_Ire'],
     ['Mobalytics tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/spire-of-ire']
    ],id);
    assert.equal(await skill.locator('a').count(),2,id);
    assert.equal(await list.locator('dt').getByText('Chaotic Surge ↗',{exact:true}).count(),1,id);
    assert.match(await card.textContent(),/2 Chaos Surges/);
   }else if(id===itemKey('palm-of-the-dreamer')){
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[
     ['Impurity skill stats ↗','https://poe2db.tw/us/Impurity']
    ],id);
    const impurity=list.locator('[data-exact-impurity-note]');
    assert.equal(await impurity.count(),1,id);
    assert.equal(await impurity.locator('a').count(),1,id);
   }else if(id===itemKey('ervig-s-ruin')){
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[
     ['Level 4 on Ervig’s tooltip ↗','https://poe2k.com/db/uniques/ervigs-cane']
    ],id);
    const rank=list.locator('[data-item-ervig-inherited-level]');
    assert.equal(await rank.count(),1,id);
    assert.equal(await rank.textContent(),'Level 4 from the Druidic Staff base',id);
    assert.match(await rank.locator('xpath=parent::dd/preceding-sibling::dt[1]').textContent(),/^Crushing Earth/,id);
   }else if(id===itemKey('viper-s-pledge')){
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[['1.0.0c grant source ↗','https://vaal.tools/uniques/viper_s_pledge/'],['Level 10 tooltip ↗','https://poe2db.tw/us/Vipers_Pledge']],id);
    assert.equal(await list.locator('[data-viper-blood-sacrifice-range]').count(),1,id);
   }else if(id===itemKey('the-burden-of-shadows')){
    const expected=['1.0.0c grant source ↗','https://vaal.tools/uniques/the_burden_of_shadows/'];
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[expected],id);
    const witness=list.locator('[data-burden-sigil-range]');
    assert.equal(await witness.count(),1,id);
    assert.equal(await witness.locator('a').count(),1,id);
    assert.equal(await witness.locator('a').getAttribute('href'),expected[1],id);
    assert.equal((await witness.textContent()).trim(),'· Levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed. 1.0.0c grant source ↗',id);
    assert.equal(await witness.locator('xpath=parent::dd/preceding-sibling::dt[1]').getByRole('link',{name:'Sigil of Power ↗',exact:true}).count(),1,id);
    assert.equal(await card.locator('[data-current-weapon-tooltip] [data-burden-sigil-range]').count(),0,id);
   }else if(namedCasterRefs.has(id)){
    const [skill,item]=namedCasterRefs.get(id);
    const expected=['1.0.0c grant source ↗','https://vaal.tools/uniques/'+item+'/'];
    assert.deepEqual(await proofs.evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[expected],id);
    const witness=list.locator('[data-named-caster-grant-range]');
    assert.equal(await witness.count(),1,id);
    assert.equal(await witness.getAttribute('data-named-caster-grant-range'),skill,id);
    assert.equal(await witness.locator('a').count(),1,id);
    assert.equal(await witness.locator('a').getAttribute('href'),expected[1],id);
    assert.equal((await witness.textContent()).trim(),'· 1.0.0c item data lists skill levels 1–20, not character level requirements. Which levels you can find isn’t confirmed. 1.0.0c grant source ↗',id);
   }else assert.equal(await proofs.count(),0,id);
   for(let i=0;i<ref.skills.length;i++){
    const row=ref.skills[i],a=list.locator('dt a').nth(i);
    assert.equal(await a.getAttribute('href'),'https://vaal.tools/skills/'+row.slug+'/',id);
    assert.match(await a.textContent(),new RegExp('^'+row.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    const effect=list.locator('dd').nth(i);
    const wording=id===itemKey('shattered-moon')
     ?await effect.evaluate(el=>el.textContent.split(' · PoE2DB tooltip example')[0])
     :id===itemKey('tidebreaker')
      ?await effect.evaluate(el=>el.textContent.split(' · 2-second base cooldown')[0])
      :id===itemKey('spire-of-ire')&&row.slug==='chaotic_surge'
       ?await effect.evaluate(el=>el.textContent.split(' · Reported skill level: 14.')[0])
       :id===itemKey('palm-of-the-dreamer')&&row.slug==='impurity'
        ?await effect.evaluate(el=>el.firstChild.textContent)
        :id===itemKey('ervig-s-ruin')&&row.slug==='crushing_earth'
         ?await effect.evaluate(el=>el.firstChild.textContent)
        :id===itemKey('viper-s-pledge')&&row.slug==='blood_sacrifice'
         ?await effect.evaluate(el=>[...el.childNodes].filter(n=>!n.matches?.('[data-viper-blood-sacrifice-range]')).map(n=>n.textContent).join(''))
        :id===itemKey('the-burden-of-shadows')&&row.slug==='sigil_of_power'
         ?await effect.evaluate(el=>[...el.childNodes].filter(n=>!n.matches?.('[data-burden-sigil-range]')).map(n=>n.textContent).join(''))
         :namedCasterRefs.get(id)?.[0]===row.slug
          ?await effect.evaluate(el=>[...el.childNodes].filter(n=>!n.matches?.('[data-named-caster-grant-range]')).map(n=>n.textContent).join(''))
         :await effect.textContent();
    const note=id===itemKey('palm-of-the-dreamer')&&row.slug==='impurity'
     ?'While active, the aura raises Chaos Resistance for you and allies in your Presence.':id===itemKey('viper-s-pledge')&&row.slug==='blood_sacrifice'?'At level 10, Blood Sacrifice costs 25% of maximum Life to grant Blood Sacrament.':row.note;
    assert.equal(wording,roleLabel[row.role]+(note?' · '+note:''),id);
   }
   const watcher=card.locator('[data-watcher-lightless-stalker-101]');
   assert.equal(await watcher.count(),id===itemKey('the-watcher-in-the-dark')?1:0,id);
   if(id===itemKey('the-watcher-in-the-dark')){
    assert.equal(await watcher.getAttribute('data-watcher-lightless-stalker-101'),'1.0.1');
    assert.match(await watcher.innerText(),/your or your minions’ hits against Rare or Unique enemies have a 20% chance to trigger Foul Eye.*When you or your minions kill an enemy under the Gaze, the chance is 75% Surpassing per enemy Power.*Each Foul Eye lasts 10 seconds; the base limit is 12 before modifiers/s);
    assert.deepEqual(await watcher.locator('a').evaluateAll(as=>as.map(a=>[a.href,a.target,a.rel])),[
     ['https://vaal.tools/skills/lightless_stalker/','_blank','noopener noreferrer'],
     ['https://poe2db.tw/us/Lightless_Stalker','_blank','noopener noreferrer']]);
    assert.doesNotMatch(await watcher.innerText(),/Level [0-9]|quality|Abyssal Pact|2 metres/);
    const copy=await s.textContent();
    assert.match(copy,/Lightless Stalker.*Persistent item skill.*stalker applies Watcher’s Gaze for 6 seconds.*under the Gaze.*can trigger Foul Eye/s);
    assert.doesNotMatch(copy,/Triggered effect|Triggered by Foul Eye/);
    const payoff=card.locator('[data-watcher-abyssal-pact]');
    assert.equal(await payoff.count(),1);
    assert.match(await payoff.textContent(),/Physical damage around it.*separate explosion happens when a minion dies/);
    assert.equal(await payoff.locator('a').getAttribute('href'),'https://vaal.tools/skills/abyssal_pact/');
   }
   if(id===itemKey('guiding-palm-of-the-eye'))assert.equal(await s.getByText('Purity of Fire',{exact:true}).count(),0);
   if(id===itemKey('screamcatcher'))assert.match(await s.textContent(),/Base skill.*Eternal Screams.*Triggered effect/s);
   if(id===itemKey('grasp-of-undeath'))assert.doesNotMatch(await s.textContent(),/Mana Drain|Galvanic Field/);
   const masterDefence=card.locator('[data-item-master-reach-base-defence101]');
   assert.equal(await masterDefence.count(),id===masterReach?1:0,id);
   if(id===masterReach){
    assert.equal(await masterDefence.getAttribute('data-unique-id'),'10040',id);
    assert.equal(await masterDefence.getAttribute('data-base-id'),'3034',id);
    assert.equal(await masterDefence.textContent(),'Base defences before quality and modifiers: 98 Armour · 27 Energy Shield. Vaal Tools 1.0.1 base data ↗ · 9SKY base stats ↗',id);
    assert.deepEqual(await masterDefence.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/uniques/the_master_s_reach/','https://ninthskygames.com/en/poe2/items/gloves/the-masters-reach'],id);
    assert.doesNotMatch(await masterDefence.textContent(),/353|470|97–130|Fists of Stone|Untether/);
   }
   const dreamDefence=card.locator('[data-item-dreamer-base-defence101]');
   assert.equal(await dreamDefence.count(),id===dreamer?1:0,id);
   if(id===dreamer){
    assert.equal(await dreamDefence.getAttribute('data-unique-id'),'507',id);
    assert.equal(await dreamDefence.getAttribute('data-base-id'),'2482',id);
    assert.equal(await dreamDefence.textContent(),'Base defences before quality and modifiers: 43 Evasion · 15 Energy Shield. Vaal Tools 1.0.1 base data ↗ · PoE2 Database base stats ↗',id);
    assert.deepEqual(await dreamDefence.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/uniques/dreamer_s_benediction/','https://poe2database.com/uniques/dreamers-benediction'],id);
    assert.doesNotMatch(await dreamDefence.textContent(),/Runic Ward|60–100|Level 13|48 Dexterity/);
   }
  }
  for(const id of ['base:tethering-bands:regular','unique:caged-mammoth:regular']){
   const card=await open(id);
   await card.locator(id.startsWith('base:')?'[data-reviewed-properties]':'[data-item-current-named101]').waitFor();
   assert.equal(await card.locator('[data-item-master-reach-base-defence101]').count(),0,id);
   if(id.startsWith('base:')){
    const p=await card.locator('[data-reviewed-properties]').innerText();
    assert.match(p,/Armour[\s\S]*98/);assert.match(p,/Energy Shield[\s\S]*27/);
   }else assert.equal(await card.locator('[data-item-named101-transformed]').count(),1,id);
  }
  for(const [id,name,settled] of [
   ['base:spiral-wraps:regular','Spiral Wraps','[data-reviewed-properties]'],
   ['unique:hand-of-wisdom-and-action:regular','Hand of Wisdom and Action','[data-current-unique-profile]'],
   ['unique:dreamer-s-benediction:runemastered',"Runemastered Dreamer's Benediction",'[data-current-named-upgrade]']
  ]){
   await page.goto(base+'#item='+encodeURIComponent(id));
   const card=panel(name),section=card.locator(settled);
   await section.first().waitFor();
   assert.equal(await card.locator('[data-item-dreamer-base-defence101]').count(),0,id);
   assert.equal(await card.locator('[data-item-raven-flock101]').count(),0,id);
   assert.equal(await card.locator('[data-watcher-lightless-stalker-101]').count(),0,id);
   if(id.endsWith(':runemastered')){
    for(const text of ['Evasion: 6','Energy Shield: 2','Runic Ward: 98'])assert.ok((await section.innerText()).includes(text),id+': '+text);
   }
  }
  await page.goto(base+'#item='+encodeURIComponent('base:ravenous-staff:regular'));
  const ravenous=panel('Ravenous Staff'),ravenousProof=ravenous.locator('[data-reviewed-properties]');
  await ravenousProof.waitFor({state:'visible'});await ravenousProof.scrollIntoViewIfNeeded();
  assert.match(await ravenousProof.innerText(),/Feast of Flesh/);
  assert.equal(await ravenous.locator('[data-item-raven-flock101]').count(),0);
  // Exact alias cards now carry separate credit alongside their native comparison links.
  for(const [key,slug] of [['ervig-s-ruin','Ervigs_Cane'],['ancestral-commander','Ancestral_Arbalest'],['conqueror-s-demand','Pale_Sovereigns_Demand']]){
   const id=itemKey(key),card=await open(id),credit=card.locator('[data-current-projected-tooltip] [data-item-icon-links]');
   const href='https://poe2db.tw/us/'+slug;
   if(['ervig-s-ruin','ancestral-commander','conqueror-s-demand'].includes(key)){
    const art=card.locator('.item-catalogue-art');
    const fallback=art.locator('p');
    await fallback.getByRole('link',{name:'PoE2DB',exact:true}).waitFor();
    assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),href,id);
    assert.equal(await fallback.textContent(),'Artwork · PoE2DB · © Grinding Gear Games',id);
    assert.equal(await card.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),href,id);
    assert.equal(await card.locator('a[href="'+href+'"]').count(),2,id);
    assert.equal(await card.locator('[data-item-icon-links],a[data-unique-artwork-reference]').count(),0,id);
    assert.equal(await art.locator('img,iframe').count(),0,id);
   }else{
    await credit.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    const link=credit.getByRole('link',{name:'Stats and artwork on PoE2DB ↗',exact:true});
    assert.equal(await link.getAttribute('href'),href,id);
    assert.equal(await link.getAttribute('data-unique-artwork-reference'),'',id);
    assert.equal(await card.locator('a[href="'+href+'"]').count(),1,id);
    assert.equal(await card.locator('[data-item-icon-links]').count(),1,id);
    assert.equal(await card.locator('a[data-unique-artwork-reference]').count(),1,id);
    assert.equal(await card.locator('.item-catalogue-art:visible,.item-catalogue-art img,.item-catalogue-art iframe').count(),0,id);
   }
   const affinity=card.locator('[data-pale-sovereign-affinity]');
   assert.equal(await affinity.count(),key==='conqueror-s-demand'?1:0,id);
   const greater=card.locator('[data-pale-sovereign-greater-count="1.0.0c"]');
   assert.equal(await greater.count(),key==='conqueror-s-demand'?1:0,id);
   const hotfix=card.locator('[data-item-official-followup="24401"]');
   assert.equal(await hotfix.count(),key==='conqueror-s-demand'?1:0,id);
   const hotfix3=card.locator('[data-item-official-followup="25208"]');
   assert.equal(await hotfix3.count(),key==='conqueror-s-demand'?1:0,id);
   assert.equal(await active.locator('[data-item-id='+JSON.stringify(id)+']').locator('..').locator('[data-pale-sovereign-hotfix3-cue]').count(),key==='conqueror-s-demand'?1:0,id);
   if(key==='conqueror-s-demand'){
    assert.match(await hotfix3.innerText(),/Matching modifiers on equipped weapons should now count towards this jewel’s Affinities/);
    assert.equal(await hotfix3.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
    assert.match(await active.locator('[data-pale-sovereign-hotfix3-cue]').textContent(),/Matching weapon modifiers should now count/);
    assert.match(await hotfix.innerText(),/Pale Sovereign’s stats should now apply in all weapon sets/);
    assert.equal(await hotfix.locator('a').getAttribute('href'),'https://pathofexile2.com/community/post/24401');
    assert.equal(await active.locator('[data-pale-sovereign-hotfix-cue]').count(),1);
    assert.match(await active.locator('[data-pale-sovereign-hotfix-cue]').textContent(),/all weapon sets/);
    assert.match(await greater.textContent(),/Pale Sovereign’s Demand can roll zero or one random Greater Affinity/);
    assert.equal(await greater.locator('a').getAttribute('href'),'https://vaal.tools/uniques/pale_sovereign_s_demand/#:~:text=Greater%20Affinity');
    assert.equal(await card.locator('[data-current-projected-tooltip="1.0.0b"] [data-pale-sovereign-greater-count]').count(),0);
    assert.doesNotMatch(await card.locator('[data-current-projected-tooltip="1.0.0b"]').innerText(),/Greater Affinity/);
    assert.match(await affinity.textContent(),/Each item counts once per Affinity.*several matching modifiers/);
    assert.equal(await affinity.locator('a').getAttribute('href'),'https://vaal.tools/mechanics/affinity_modifier/');
    assert.match(await card.textContent(),/Rage on Hit is fixed/);
   }
  }
  for(const id of ['base:time-lost-diamond:regular','unique:prism-of-belief:regular','unique:controlled-metamorphosis:regular']){
   const card=await open(id);
   await card.locator('.entry-detail-inner [aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
   assert.equal(await card.locator('[data-pale-sovereign-greater-count]').count(),0,id);
   assert.equal(await card.locator('[data-item-official-followup="24401"]').count(),0,id);
   assert.equal(await card.locator('[data-item-official-followup="25208"]').count(),0,id);
  }
  for(const id of ['socketable:legacy-of-seske-s-spoon:regular','socketable:legacy-of-ervig-s-cane:regular','socketable:legacy-of-bluetongue:regular',itemKey('hand-of-the-lords'),itemKey('the-river'),itemKey('the-sands-of-time'),itemKey('requiem'),itemKey('the-wailing-wall'),itemKey('merit-of-service')]){
   const card=await open(id);
   await card.locator('.entry-detail-inner [aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
   if(id===itemKey('the-river')||id==='socketable:legacy-of-seske-s-spoon:regular')
    assert.equal(await card.locator('[data-item-icon-links]').count(),0,id);
   assert.equal(await card.locator('[data-current-item-reference]').count(),0,id);
   assert.equal(await card.locator('[data-watcher-lightless-stalker-101]').count(),0,id);
   assert.equal(await card.locator('a[data-unique-artwork-reference]').count(),0,id);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width,rows.length,'exact detail links and roles, catalogue Search/Back, aliases, holds and separate Legacy Augment');
  await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
