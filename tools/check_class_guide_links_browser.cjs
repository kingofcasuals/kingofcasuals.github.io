'use strict';
const assert=require('node:assert/strict');
const source='https://www.poe-vault.com/poe2/';
const lanes={
 minions:[
  ['Minion Witch leveling','witch/infernalist/minion-leveling-build#67-act-i-notes','1.0 update · Campaign · PoE Vault · Lollash & GhazzyTV'],
  ['Spirit Walker Huntress leveling','huntress/spirit-walker/companion-leveling-build#73-act-i','1.0 update · Campaign · PoE Vault · Lollash & GhazzyTV'],
  ['Acolyte of Chayula Monk reference','monk/acolyte-of-chayula/chaos-minion-leveling-build','0.5.5 · Campaign reference only · PoE Vault · Lollash & GhazzyTV'],
  ['Djinn Commander Sorceress leveling','sorceress/disciple-of-varashta/djinn-commander-leveling-build','0.5.5 · Campaign · PoE Vault · Dook'],
  ['Spectre Shaman Druid leveling','druid/shaman/spectre-leveling-build','0.5-series · Campaign · PoE Vault · Lollash & GhazzyTV'],
  ['Raging Spectres Shaman','druid/shaman/raging-spectre-build-guide','0.5 · Endgame · PoE Vault · Lollash & GhazzyTV'],
  ['Unearth Gemling Mercenary','mercenary/gemling-legionnaire/unearth-minions-build-guide','0.5 · Endgame · 1.0 update pending · PoE Vault · Lollash & GhazzyTV']
 ],
 ranged:[
  ['Galvanic Rounds Mercenary leveling','mercenary/witchhunter/galvanic-rounds-leveling-build','1.0 · Campaign · PoE Vault · KingdomTwelve'],
  ['Poison Pathfinder Ranger leveling','ranger/pathfinder/poison-leveling-build','1.0 preview · Campaign · PoE Vault · Path of Evening'],
  ['Grenadier Gemling Mercenary leveling','mercenary/gemling-legionnaire/grenadier-leveling-build','0.5 · Campaign · PoE Vault · Dook & EMP1241']
 ],
 'totems-later':[
  ['Totems Shaman Druid leveling','druid/shaman/spell-totems-leveling-guide','1.0 guide · Campaign · PoE Vault · POEGuy · Includes a 0.5.5 video'],
  ['Totems Warbringer Warrior leveling','warrior/warbringer/totems-leveling-build','0.5-series · Campaign · Archived reference · PoE Vault · POEGuy']
 ],
 'ambush-traps':[
  ['Shadow stealth and traps','news/path-of-exile-2s-shadow-is-a-stealth-and-trap-class-with-assassin-and-infiltrator-ascendancies','1.0 preview · Reveal · PoE Vault'],
  ['GGG: official Assassin preview ↗','https://pathofexile2.com/news/1240','1.0 preview · Reveal · Grinding Gear Games']
 ],
 'sword-stances':[
  ['Blade Plunge Duelist leveling','duelist/master-at-arms/blade-plunge-leveling-guide','1.0 campaign · Start with two swords, then switch to a two-hander for Blade Plunge · PoE Vault · KingdomTwelve'],
  ['Duelist stances and the Knight','news/path-of-exile-2s-duelist-knight-gets-a-squire-you-gear-yourself-war-banners-and-a-chariot-charge','1.0 preview · Reveal · PoE Vault']
 ],
 'heavy-melee':[
  ['Stampede Titan Warrior leveling','warrior/titan/stampede-leveling-build#61-act-i','0.5.5 · Campaign · PoE Vault · Path of Evening'],
  ['Thunderstruck Monk leveling','monk/invoker/thunderstruck-monk-leveling-build#99-act-i-notes','0.5.5 · Campaign · PoE Vault · Rynze']
 ],
 spells:[
  ['Arc Sorceress or Witch leveling','sorceress/stormweaver/arc-leveling-guide#75-act-1-notes','0.5-series · Campaign · PoE Vault · Lexyu']
 ]
};
const expectedTag={
 minions:'Campaign and endgame guides',ranged:'1.0 campaign guide · Poison preview · Older grenade guide','totems-later':'Shaman and Warbringer guides',
 'ambush-traps':'1.0 preview','sword-stances':'Campaign guide and reveal','heavy-melee':'Titan and Invoker guides',spells:'Arc leveling guide'
};
async function verifyLanes(page){
 const chapter=page.locator('#page-classes.active');
 const starter=chapter.locator('#starter-playstyles');
 assert.deepEqual(await starter.locator('details[data-starter-lane]').evaluateAll(all=>all.map(d=>d.dataset.starterLane)),Object.keys(lanes));
 for(const [id,expected] of Object.entries(lanes)){
  const lane=starter.locator('details[data-starter-lane="'+id+'"]'),summary=lane.locator(':scope > summary');
  await summary.press('Enter');
  assert.equal(await lane.getAttribute('open'),'',id);
  assert.equal(await summary.locator('span').innerText(),expectedTag[id],id);
  assert.deepEqual(await lane.evaluate(d=>[...d.children].map(e=>e.tagName)),id==='minions'?['SUMMARY','H3','UL','H3','UL','P']:['ranged','sword-stances'].includes(id)?['SUMMARY','UL','P']:['SUMMARY','UL'],id+' exact lane structure');
  if(id==='minions'){
   const groups=lane.locator(':scope > ul');
   assert.deepEqual(await groups.evaluateAll(uls=>uls.map(ul=>({
    heading:ul.previousElementSibling.textContent,
    labelled:ul.getAttribute('aria-labelledby')===ul.previousElementSibling.id,
    names:[...ul.children].map(li=>li.firstElementChild.textContent)
   }))),[
    {heading:'1.0 campaign guides',labelled:true,names:expected.slice(0,2).map(row=>row[0])},
    {heading:'Older reference guides',labelled:true,names:expected.slice(2).map(row=>row[0])}
   ]);
   for(const title of ['1.0 campaign guides','Older reference guides']){
    const heading=lane.getByRole('heading',{name:title,level:3,exact:true});
    assert.equal(await heading.count(),1);assert.ok(await heading.isVisible());
    assert.equal(await heading.getAttribute('tabindex'),null);
   }
  }
  const lists=await lane.locator('li').evaluateAll(rows=>rows.map(li=>({
   parts:[...li.children].map(e=>e.tagName),
   extra:[...li.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent.trim()).filter(Boolean),
   text:li.firstElementChild.textContent,href:li.firstElementChild.getAttribute('href'),
   label:li.lastElementChild.textContent,target:li.firstElementChild.target,rel:li.firstElementChild.rel
  })));
  assert.deepEqual(lists,expected.map(([text,href,label])=>({
   parts:['A','SMALL'],extra:[],text,href:href.startsWith('https:')?href:source+href,label,target:'_blank',rel:'noopener noreferrer'
  })),id+' exact outbound links/versions/credits and nothing after them');
  if(id==='ranged'){
   const note=lane.locator(':scope > #galvanic-101-sustain-note');
   assert.equal(await note.count(),1);
   assert.equal(await note.innerText(),'1.0.1 patch notes: Galvanic Rounds costs about 62% less Mana. In Act 4, test your current setup in a pack and a longer fight before dropping Mana Remnants or buying gear. Keep your Mana Flask.');
   assert.equal(await note.getByRole('link',{name:'1.0.1 patch notes',exact:true}).getAttribute('href'),'#history-patch-101-24252');
   assert.equal(await starter.locator('a[href*="gemling-legionnaire/galvanic-rounds-leveling-build"]').count(),0);
  }
  if(id==='sword-stances'){
   const note=lane.locator(':scope > #knight-101-hotfix3-squire');
   assert.equal(await note.count(),1);
   assert.equal(await note.innerText(),'Playing Knight? 1.0.1 Hotfix 3 ↗ fixed a bug that removed your Squire’s weapons when changing areas.');
   assert.equal(await note.getByRole('link',{name:'1.0.1 Hotfix 3 ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/25208');
  }else assert.equal(await lane.locator('#knight-101-hotfix3-squire').count(),0);
  if(id==='minions'||id==='totems-later'||id==='sword-stances'){
   for(const [name] of expected){
    await page.keyboard.press('Tab');
    assert.equal(await lane.getByRole('link',{name,exact:true}).evaluate(el=>el===document.activeElement),true,name+' keyboard link');
   }
  }
  if(id==='minions'){
   const note=lane.locator(':scope > #companion-revival-note');
   const sourceLink=note.getByRole('link',{name:"GGG: revival timers ↗",exact:true});
   assert.equal(await note.count(),1);
   assert.equal(await note.innerText(),"In 1.0, Companions revive after 15 seconds. Other minions that revive still use the 7.5-second timer. If your Companion goes down, give it time to return. GGG: revival timers ↗");
   assert.deepEqual(await sourceLink.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),["https://pathofexile2.com/community/post/683#:~:text=Companions%20now%20have%20a%20separate%20Revival%20Timer",'_blank','noopener noreferrer']);
   const beforeSource=await page.evaluate(()=>[location.hash,history.length]);
   await page.keyboard.press('Tab');
   assert.ok(await sourceLink.evaluate(e=>e===document.activeElement));
   assert.deepEqual(await page.evaluate(()=>[location.hash,history.length]),beforeSource);
  }else assert.equal(await lane.locator('#companion-revival-note').count(),0);
  await summary.press('Enter');
  assert.equal(await lane.getAttribute('open'),null,id);
 }
 assert.equal(await starter.getByRole('link',{name:'Browse patch history',exact:true}).getAttribute('href'),'#page=p100');
 assert.equal(await page.locator('#page-classes.active .classes-route-actions #classes-skill-synergy').getAttribute('href'),'#skill-synergy');
 assert.equal(await chapter.getByRole('link',{name:'Skill picker',exact:true}).getAttribute('id'),'classes-skill-synergy');
 const evidence=chapter.locator('.classes-sources');
 assert.equal(await evidence.count(),1);
 assert.equal(await evidence.getAttribute('open'),null);
 const monkEvidence=evidence.locator(':scope > #monk-first-night-sources');
 assert.equal(await monkEvidence.count(),1);assert.equal(await monkEvidence.isVisible(),false);
 await evidence.getByText('About these suggestions',{exact:true}).press('Enter');
 assert.ok(await evidence.getByText('Based on patch notes and game data, not in-game testing.',{exact:true}).isVisible());
 assert.equal(await evidence.getByText('“Mechanics & patch changes” covers basic class mechanics and earlier patch changes, not full builds.',{exact:true}).count(),1);
 assert.ok(await monkEvidence.isVisible());
 assert.equal(await monkEvidence.innerText(),'Monk crystal example (1.0.1 community game data, Dec. 27): Frozen Locus ↗ · Glacial Cascade ↗');
 const monkSources=monkEvidence.locator('a');assert.equal(await monkSources.count(),2);
 const beforeMonkSource=await page.evaluate(()=>[location.hash,history.length]);
 for(const [n,u] of [["Frozen Locus ↗","https://raiddex.com/en/path-of-exile-2/gems/frozen-locus"],["Glacial Cascade ↗","https://raiddex.com/en/path-of-exile-2/gems/glacial-cascade"]]){
  const link=monkEvidence.getByRole('link',{name:n,exact:true});
  assert.deepEqual(await link.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),[u,'_blank','noopener noreferrer']);
  await page.keyboard.press('Tab');assert.ok(await link.evaluate(e=>document.activeElement===e));
 }
 assert.deepEqual(await page.evaluate(()=>[location.hash,history.length]),beforeMonkSource);
 const core=chapter.locator('#class-grid-container > .class-card > details[data-class-core-kit] > summary');
 assert.equal(await core.count(),10,'each playable class keeps its kit disclosure');
 assert.equal(await chapter.locator('#class-grid-container > .class-card').count(),10);
 assert.equal(await chapter.locator('#class-grid-container .class-card').count(),11);
 assert.deepEqual([...new Set(await core.allTextContents())],['Mechanics & patch changes']);
 const futureCore=chapter.locator('#class-future-roadmap > #cls-unreleased > details[data-class-core-kit] > summary');
 assert.equal(await futureCore.count(),1,'the original optional future card retains its kit disclosure');
 assert.equal(await futureCore.textContent(),'Mechanics & patch changes');
 await evidence.getByText('About these suggestions',{exact:true}).press('Enter');
 const chooser=chapter.getByRole('button',{name:'Let minions help',exact:true});
 await chooser.press('Enter');
 const tiles=chapter.locator('#starter-grid article').filter({has:page.locator('a[href="#starter-minion-routes"]')});
 const minionTiles=await tiles.evaluateAll(cards=>cards.map(card=>({
  title:card.querySelector('h3').textContent,
  label:card.querySelector('.starter-type').textContent,
  paragraphs:[...card.querySelectorAll('p')].map(p=>({label:p.textContent,url:p.firstElementChild?.getAttribute('href')}))
 })));
 assert.deepEqual(minionTiles.map(t=>t.title).sort(),['Druid','Huntress','Mercenary','Sorceress','Witch']);
 assert.equal(minionTiles.find(tile=>tile.title==='Mercenary').label,'Endgame · Gemling Legionnaire · 1.0 update pending');
 for(const tile of minionTiles)assert.deepEqual(tile.paragraphs,[{label:'Minion and companion links →',url:'#starter-minion-routes'}],tile.title+' does not copy the external walkthrough');
}
module.exports={verifyLanes};
if(require.main===module)(async()=>{
 const base=new URL('/',process.argv[2]).href,engine=process.env.GUIDE_BROWSER||'chromium';
 const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const [width,height] of [[320,640],[390,844],[1920,1080]]){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:width<600&&engine!=='firefox',hasTouch:width<600,reducedMotion:'reduce'});
   try{
    await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const page=await ctx.newPage();page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'#page=classes');await page.locator('#page-classes.active').waitFor();
    const chapter=page.locator('#page-classes.active');
    const first=chapter.locator('#class-grid-container .class-card .class-name').first();
    await first.waitFor();
    // The chooser and base-attribute disclosures must leave the full authored class coaching intact.
    const playable=require('../docs/poe2/ledger.json').classes.filter(cls=>cls.casual);
    assert.equal(playable.length,10);
    const detailRows=await chapter.locator('#class-grid-container > .class-card').evaluateAll(cards=>cards.map(card=>{
     const properties=card.querySelector(':scope > details[data-reviewed-properties]');
     const plain=el=>{
      const copy=el.cloneNode(true);
      for(const a of copy.querySelectorAll('a.entity-link')){
       a.querySelector(':scope > span[aria-hidden=true]')?.remove();
       a.replaceWith(a.textContent.trimEnd());
      }
      return copy.textContent;
     };
     const coach=[...card.querySelectorAll(':scope > .class-guide > div')].filter(el=>['First night:','What to watch for:'].includes(el.querySelector(':scope > strong')?.textContent)).map(plain);
     return {id:card.id,open:properties.open,heading:properties.querySelector(':scope > summary').textContent,
      children:[...properties.children].map(el=>el.tagName),
      attributes:[...properties.querySelectorAll(':scope > ul > li')].map(el=>el.textContent),coach};
    }));
    assert.deepEqual(detailRows,playable.map(cls=>({id:cls.id,open:false,heading:'From the 1.0 game files',
     children:['SUMMARY','UL'],attributes:cls.reviewed.map(([label,value])=>label+' — '+value),
     coach:['First night: '+cls.casual.first_session,'What to watch for: '+cls.casual.watch]})),'all ten exact base attributes and full detailed coaching, without a gem caveat');
    assert.equal(detailRows.find(row=>row.id==='cls-ranger').coach[0],'First night: Once both gems are usable, plant a Lightning Rod. Fire Lightning Arrow at an enemy or wall near the rod. Keep moving between shots; try poison before committing gear.');
    const rangerFirst=chapter.locator('#cls-ranger .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await rangerFirst.count(),1);
    const rangerArrow=rangerFirst.locator('a.entity-link');
    assert.equal(await rangerArrow.count(),1,'only the existing exact named reference is linked automatically');
    assert.equal(await rangerArrow.getAttribute('href'),'https://poe2db.tw/us/Lightning_Arrow');
    assert.equal(await rangerArrow.getAttribute('target'),'_blank');
    assert.equal(await rangerArrow.getAttribute('rel'),'noopener noreferrer');
    assert.equal(detailRows.find(row=>row.id==='cls-shadow').coach[0],"First night: Using a dagger? Once both gems are usable, poison an enemy with Viper Strike, then spread it with Cobra Lash (level 5 Uncut Skill Gem). Prefer traps? Start with one trap.");
    const shadowFirst=chapter.locator('#cls-shadow .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await shadowFirst.count(),1);assert.equal(await shadowFirst.isVisible(),true);
    assert.equal(await shadowFirst.innerText(),"First night: Using a dagger? Once both gems are usable, poison an enemy with Viper Strike, then spread it with Cobra Lash (level 5 Uncut Skill Gem). Prefer traps? Start with one trap.");
    assert.equal(await shadowFirst.locator('a,button,input,select').count(),0,'plain existing coach; no new control or relabelled catalog link');
    assert.equal(await chapter.locator('#cls-shadow .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: Trap combos ask for more planning. Start with one piece at a time before chaining skills together.");
    assert.equal(detailRows.find(row=>row.id==='cls-witch').coach[0],"First night: Once both gems are usable, cast Contagion on an enemy, then hit it with Essence Drain. If it dies with both active, they spread nearby. Minions? Try one setup; check Spirit.");
    const witchFirst=chapter.locator('#cls-witch .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await witchFirst.count(),1);assert.equal(await witchFirst.isVisible(),true);
    assert.equal(await witchFirst.innerText(),"First night: Once both gems are usable, cast Contagion on an enemy, then hit it with Essence Drain. If it dies with both active, they spread nearby. Minions? Try one setup; check Spirit.");
    assert.equal(await witchFirst.locator('a,button,input,select').count(),0,'plain existing coach; no new control or relabelled catalog link');
    assert.equal(await chapter.locator('#cls-witch .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: If you choose minions, check their Spirit cost and how well they stay alive. Blood Mage and Infernalist changed substantially in 1.0.");
    assert.equal(detailRows.find(row=>row.id==='cls-monk').coach[0],"First night: Using a quarterstaff? Once both gems are usable, place a crystal with Frozen Locus, then aim the final spike of Glacial Cascade at it. Prefer unarmed? Look at Martial Artist.");
    const monkFirst=chapter.locator('#cls-monk .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await monkFirst.count(),1);assert.equal(await monkFirst.isVisible(),true);
    const monkLink=monkFirst.locator('a.entity-link');
    assert.equal(await monkLink.count(),1);assert.equal(await monkLink.innerText(),'Glacial Cascade ↗');
    assert.deepEqual(await monkLink.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),['https://poe2db.tw/us/Glacial_Cascade','_blank','noopener noreferrer']);
    assert.equal(await monkFirst.locator('a,button,input,select').count(),1);
    assert.equal(await chapter.locator('#cls-monk .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: Close-range skills give you less room to miss the timing. Add a combo only once you’re landing the first hit reliably.");
    assert.equal(detailRows.find(row=>row.id==='cls-warrior').coach[0],"First night: Using a mace? Once both gems are usable, build Stun with Rolling Slam. Hit a Primed for Stun enemy with Boneshatter for Heavy Stun and a shockwave. Prefer blocking? Try a shield.");
    const warriorFirst=chapter.locator('#cls-warrior .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await warriorFirst.count(),1);assert.equal(await warriorFirst.isVisible(),true);
    const warriorLink=warriorFirst.locator('a.entity-link');
    assert.equal(await warriorLink.count(),1);assert.equal(await warriorLink.innerText(),'Boneshatter ↗');
    assert.deepEqual(await warriorLink.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),['https://poe2db.tw/us/Boneshatter','_blank','noopener noreferrer']);
    assert.equal(await warriorFirst.locator('a,button,input,select').count(),1,'existing Boneshatter reference only; Rolling Slam patch reference remains plain');
    assert.equal(await chapter.locator('#cls-warrior .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: Big swings take time. If you keep getting hit mid-swing, work on when you attack before chasing more damage.");
    assert.equal(detailRows.find(row=>row.id==='cls-mercenary').coach[0],"First night: Using a crossbow? Start with Explosive Grenade. Once Gas Grenade is usable (level 5 Uncut Skill Gem), fire it, wait for the cloud, then set it off with Explosive Grenade’s blast.");
    const mercenaryFirst=chapter.locator('#cls-mercenary .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await mercenaryFirst.count(),1);assert.equal(await mercenaryFirst.isVisible(),true);
    const mercenaryLink=mercenaryFirst.locator('a.entity-link');
    assert.equal(await mercenaryLink.count(),1);assert.equal(await mercenaryLink.innerText(),'Gas Grenade ↗');
    assert.deepEqual(await mercenaryLink.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),['https://poe2db.tw/us/Gas_Grenade','_blank','noopener noreferrer']);
    assert.equal(await mercenaryFirst.locator('a,button,input,select').count(),1,'existing Gas Grenade reference only; Explosive Grenade patch reference remains plain');
    assert.equal(await chapter.locator('#cls-mercenary .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: Check grenade cooldowns if you use them. On Gemling Legionnaire, check the quality bonus on your main skill rather than assuming it stayed the same.");
    assert.equal(detailRows.find(row=>row.id==='cls-huntress').coach[0],"First night: Using a spear? Once both gems are usable, use Whirling Slash to create a Whirlwind. Stay inside and send Twister through it for extra twisters. Both use level 1 Uncut Skill Gems.");
    const huntressFirst=chapter.locator('#cls-huntress .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await huntressFirst.count(),1);assert.equal(await huntressFirst.isVisible(),true);
    assert.equal(await huntressFirst.locator('a,button,input,select').count(),0,'existing plain names; no new actions');
    assert.equal(await chapter.locator('#cls-huntress .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: Add parry or a companion one at a time so you can tell what actually helps.");
    assert.equal(detailRows.find(row=>row.id==='cls-druid').coach[0],"First night: Using a talisman? Once both gems are usable, cast Volcano, then use Furious Slam on it while active for more projectiles. Prefer to stay casting? Try Entangle to slow enemies.");
    const druidFirst=chapter.locator('#cls-druid .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await druidFirst.count(),1);assert.equal(await druidFirst.isVisible(),true);
    assert.equal(await druidFirst.locator('a,button,input,select').count(),0,'existing plain names; no new actions');
    assert.equal(await chapter.locator('#cls-druid .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: You don’t have to learn form swaps or totems on day one. Get comfortable with your first choice before adding more.");
    assert.equal(detailRows.find(row=>row.id==='cls-duelist').coach[0],"First night: Using a sword? Once both gems are usable, hold Bloodied Blade. If you enter Ready Stance, use Charged Slash to fire chaining lightning projectiles.");
    const duelistFirst=chapter.locator('#cls-duelist .class-guide > div').filter({hasText:'First night:'});
    assert.equal(await duelistFirst.count(),1);assert.equal(await duelistFirst.isVisible(),true);
    assert.equal(await duelistFirst.locator('a,button,input,select').count(),0,'existing plain names; no new actions');
    assert.equal(await chapter.locator('#cls-duelist .class-guide > div').filter({hasText:'What to watch for:'}).innerText(),"What to watch for: If the setup gets in the way of landing hits, keep it simple. You don’t need an endgame rotation to start.");
    // Exact current class-choice advice must be present before expanding patch history.
    for(const [id,answer] of [
     ['cls-mercenary',"Witch Hunter: ward and monster-focused tools. Take Obsessive Rituals for Sorcery Ward only if you’re okay with 50% less Armour and Evasion. Gemling Legionnaire: tune your gems; Advanced Thaumaturgy gives socketed skills an extra effect from gem quality. Before choosing Enhanced Effectiveness, check you still meet gear and gem requirements: 20% less Attributes, but their inherent bonuses are doubled. Tactician: Glory, banners and artillery. Cannons, Ready! adds one to your maximum summoned Totems, but they only use skills when you fire an attack projectile."],
     ['cls-sorceress',"Stormweaver: elemental spells. Chronomancer: time and cooldown tools. Before taking Now and Again, check your main spell: Cascadable Spells have a 20% chance to Echo, and Repeatable Spells have a 20% chance to repeat one extra time. If you take Phased Form, you take 30% less damage, but 4 seconds after taking damage from an enemy hit you take damage equal to 30% of that hit. Disciple of Varashta: Djinns."]
    ]){
     const card=chapter.locator('#'+id),choices=card.locator('.class-guide > div').filter({hasText:'Which Ascendancy?'});
     assert.equal(await choices.count(),1,id+' one practical choice');
     assert.equal(await choices.isVisible(),true,id+' practical choice visible by default');
     assert.equal(await choices.innerText(),'Which Ascendancy? '+answer,id+' exact current optional-node tradeoffs');
     assert.equal(await card.locator('.asc-box.open').count(),0,id+' history remains optional');
     assert.ok(await card.evaluate(el=>{
      const guide=el.querySelector(':scope > .class-guide');
      return [...el.querySelectorAll(':scope > .asc-box')].every(box=>guide.compareDocumentPosition(box)&Node.DOCUMENT_POSITION_FOLLOWING);
     }),id+' practical decision before historic choices');
    }
    const unfiltered=await chapter.locator('#class-grid-container .class-card').count();
    assert.ok(unfiltered>=10);
    const firstBox=await first.boundingBox();
    const fold=Math.min(height*.85,640);
    if(!(firstBox?.y<fold)){
     const layout=await chapter.evaluate(root=>Object.fromEntries(['.sec-head','.classes-route-actions','#classes-101-tree-notice','.classes-roster-toolbar','.toolbar-row','#classFilterChips','#class-grid-container'].map(selector=>{
      const n=root.querySelector(selector),r=n.getBoundingClientRect(),s=getComputedStyle(n);
      return [selector,{y:r.y,height:r.height,width:r.width,marginBottom:s.marginBottom,paddingBlock:s.paddingBlock,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth}];
     })));
     assert.fail('first class appears before the fold: '+JSON.stringify({engine,width,height,firstBox,fold,layout}));
    }
    const broken=chapter.locator('#class-grid-container .class-background').first();
    assert.equal(await broken.evaluate(image=>getComputedStyle(image).visibility),'hidden','blocked decorative image doesn’t show a broken frame');
    const lookup=chapter.getByRole('textbox',{name:'Search classes and ascendancies'});
    await lookup.fill('Knight');
    await chapter.getByText('Duelist',{exact:true}).filter({visible:true}).first().waitFor();
    assert.ok(await chapter.locator('#class-grid-container .class-card').count()<unfiltered);
    await lookup.clear();
    const playstyle=chapter.getByRole('link',{name:'Playstyles',exact:true});
    assert.equal(await playstyle.getAttribute('id'),'classes-playstyle-ideas');
    await playstyle.press('Enter');
    await page.waitForURL('**/#home-playstyle-paths');
    await page.waitForFunction(()=>document.activeElement.id==='home-playstyle-paths');
    assert.ok(await chapter.locator('#starter-filters').isVisible());
    assert.equal(await chapter.locator('#starter-playstyles [data-starter-lane]').count(),7);
    const assertShortChooser=async ids=>{
     const rows=await chapter.locator('#starter-grid .starter-card').evaluateAll(cards=>cards.map(card=>{
      const plain=el=>{
       const copy=el.cloneNode(true);
       for(const a of copy.querySelectorAll('a.entity-link')){
        a.querySelector(':scope > span[aria-hidden=true]')?.remove();
        a.replaceWith(a.textContent.trimEnd());
       }
       return copy.textContent;
      };
      const a=card.querySelector(':scope > a[data-starter-class]'),save=card.querySelector(':scope > button');
      return {id:a.dataset.starterClass,href:a.getAttribute('href'),explore:a.textContent,save:save.textContent,
       paragraphs:[...card.querySelectorAll(':scope > p:not([data-sorceress-starter-combo])')].map(plain),
       caster:card.querySelectorAll(':scope > [data-sorceress-starter-combo]').length};
     }));
     assert.deepEqual(rows,ids.map(id=>{
      const cls=playable.find(c=>c.id===id);
      return {id,href:'#'+id,explore:'Explore '+cls.name+' →',save:'Save as my starter',
       paragraphs:[cls.casual.overview],caster:id==='cls-sorceress'?1:0};
     }),'short chooser overview and exact actions, not duplicated coaching');
    };
    await assertShortChooser(['cls-witch','cls-warrior','cls-ranger']);
    const witch=chapter.locator('#starter-grid .starter-card').filter({has:page.locator('a[data-starter-class="cls-witch"]')});
    const explore=witch.getByRole('link',{name:'Explore Witch →',exact:true});
    const save=witch.getByRole('button',{name:'Save as my starter',exact:true});
    const boxes=await witch.evaluate(card=>{
      const b=n=>{const {x,y,right,bottom,width,height}=n.getBoundingClientRect();return {x,y,right,bottom,width,height};};
      const a=card.querySelector(':scope > a[data-starter-class]'),s=card.querySelector(':scope > button');
      return {title:b(card.querySelector('h3')),explore:b(a),save:b(s),layout:getComputedStyle(card).display,small:matchMedia('(max-width:375px)').matches};
    });
    assert.equal(await explore.getAttribute('href'),'#cls-witch');
    assert.equal(await save.count(),1);
    const {title,explore:e,save:v,small}=boxes;
    if(small){
     assert.ok(e.height>=44&&e.width>=44&&e.y<title.bottom&&e.bottom>title.y,JSON.stringify(boxes));
     assert.ok(e.x>=title.right-1&&e.right<=width+1&&e.bottom<=v.y+1,JSON.stringify(boxes));
    }else {
     assert.equal(boxes.layout,'flex');
     assert.ok(e.y>=title.bottom-1,JSON.stringify(boxes));
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

    if(width===320){
     const targetHit=async locator=>{
      return locator.evaluate(el=>{
       const {left,right,top,bottom}=el.getBoundingClientRect(),x=(left+right)/2,y=(top+bottom)/2;
       return x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
      });
     };
     const mini=await ctx.newPage();
     try{
      await mini.goto(base+'#home-playstyle-paths');
      const card=mini.locator('#starter-grid .starter-card').filter({has:mini.locator('a[data-starter-class="cls-witch"]')});
      const open=card.getByRole('link',{name:'Explore Witch →',exact:true});
      const pin=card.getByRole('button',{name:'Save as my starter',exact:true});
      await open.waitFor();
      await open.focus();await mini.keyboard.press('Tab');
      assert.ok(await pin.evaluate(el=>el===document.activeElement),'Save immediately follows Explore in keyboard order');
      await mini.keyboard.press('Shift+Tab');
      assert.ok(await open.evaluate(el=>el===document.activeElement));
      await mini.keyboard.press('Enter');
      await mini.waitForURL(base+'#cls-witch');
      await mini.locator('#page-classes.active #cls-witch .class-name').waitFor();
      await mini.goBack({waitUntil:'commit'});await mini.waitForURL(base+'#home-playstyle-paths');
      await mini.waitForFunction(()=>document.activeElement.matches('#starter-grid a[data-starter-class="cls-witch"]'));
      await mini.goto('about:blank');
      await mini.goto(base+'#home-playstyle-paths');await open.waitFor();
      await card.getByRole('heading',{name:'Witch',exact:true}).scrollIntoViewIfNeeded();
      assert.ok(await targetHit(open),'Explore is hittable when only the heading is revealed');
      await open.tap();await mini.waitForURL(base+'#cls-witch');
      await mini.locator('#page-classes.active #cls-witch .class-name').waitFor();
      await mini.goBack({waitUntil:'commit'});await mini.waitForURL(base+'#home-playstyle-paths');
      await pin.scrollIntoViewIfNeeded();
      assert.ok(await targetHit(pin),'Save has a separate visible touch target');
      await pin.tap();await mini.waitForURL(base+'#launch-plan');
      await mini.locator('#page-tips.active #launch-plan[open]').waitFor();
      await mini.waitForFunction(()=>document.querySelector('#starter-choice')?.value==='cls-witch');
      assert.equal(await mini.locator('#plan-status').innerText(),'Starter saved.');
      assert.equal(await mini.locator('#starter-picked a[href="#cls-witch"]').count(),1);
      assert.equal(await mini.evaluate(()=>JSON.parse(localStorage.getItem('emp1241-poe2-launch-plan-v1'))?.starter),'cls-witch');
      // Double the actual heading and Explore font sizes, not the viewport. This
      // exercises text-only wrapping on every card that receives the new grid.
      await mini.goto('about:blank');
      await mini.goto(base+'#home-playstyle-paths');
      const all=mini.locator('#page-classes.active #starter-filters').getByRole('button',{name:'All 10 classes',exact:true});
      await all.waitFor();
      assert.equal(await all.getAttribute('data-goal'),'All');
      await all.click();
      assert.equal(await all.getAttribute('aria-pressed'),'true');
      const eligible=mini.locator('#starter-grid .starter-card:not(:has(p :any-link))');
      assert.ok(await eligible.count()>=3);
      await eligible.evaluateAll(cards=>{
       for(const card of cards)for(const el of card.querySelectorAll(':scope > h3, :scope > a[data-starter-class]')){
        el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*2+'px';
       }
      });
      for(const enlarged of await eligible.all()){
       const fit=await enlarged.evaluate(card=>{
        const title=card.querySelector(':scope > h3'),link=card.querySelector(':scope > a[data-starter-class]');
        const rect=el=>el.getBoundingClientRect(), c=rect(card), a=rect(title),b=rect(link);
        const horizontallyInside=(r,outer)=>r.left>=outer.left-1&&r.right<=outer.right+1;
        const textInside=(e,r)=>{
         const range=document.createRange();range.selectNodeContents(e);
         const fragments=[...range.getClientRects()].filter(x=>x.width>0&&x.height>0);
         return fragments.length>0&&fragments.every(x=>horizontallyInside(x,r));
        };
        const checks={grid:getComputedStyle(card).display==='grid',
         boxes:horizontallyInside(a,c)&&horizontallyInside(b,c),
         separated:a.right<=b.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1,
         headingText:textInside(title,a),linkText:textInside(link,b),hitSize:b.width>=44&&b.height>=44,
         cardFits:card.scrollWidth<=card.clientWidth+1,documentFits:document.documentElement.scrollWidth<=innerWidth+1};
        return {id:link.dataset.starterClass,linkFont:getComputedStyle(link).fontSize,
         bounds:[a.toJSON(),b.toJSON()],checks,fit:Object.values(checks).every(Boolean)};
       });
       assert.equal(fit.fit,true,'Doubled heading/Explore text: '+JSON.stringify(fit));
      }
      const longestId=await eligible.evaluateAll(cards=>cards.map(c=>c.querySelector('a[data-starter-class]'))
       .sort((a,b)=>b.textContent.length-a.textContent.length)[0].dataset.starterClass);
      const largest=eligible.filter({has:mini.locator('a[data-starter-class="'+longestId+'"]')});
      await largest.getByRole('heading').scrollIntoViewIfNeeded();
      const uncovered=await largest.locator('a[data-starter-class]').evaluate(link=>{
       const range=document.createRange();range.selectNodeContents(link);
       return [...range.getClientRects()].some(r=>{
        const x=r.left+r.width/2,y=r.top+r.height/2;
        return r.width>0&&r.height>0&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&link.contains(document.elementFromPoint(x,y));
       });
      });
      assert.equal(uncovered,true,longestId+' longest Explore label has a hittable text fragment');

     }finally{await mini.close();}
    }
    const screenshot=process.env.ROSTER_SCREENSHOT_DIR;
    if(screenshot){
     const next=await ctx.newPage();
     await next.goto(base+'#page=classes');
     await next.locator('#class-grid-container .class-card .class-name').first().waitFor();
     await next.screenshot({path:screenshot+'/'+engine+'-'+width+'.png'});
     await next.close();
    }
    console.log('PASS',engine,width,'first class title at y='+Math.round(firstBox.y)+', Knight filter, accessible playstyle jump');
    // These are overlapping starter suggestions, not class restrictions.
    // Keep exact display labels separate from the stable history goal keys.
    const starterFilters=chapter.locator('#starter-filters');
    const starterCases=[
     ['Start here','Start here',['cls-witch','cls-warrior','cls-ranger']],
     ['All 10 classes','All',['cls-duelist','cls-shadow','cls-witch','cls-monk','cls-mercenary','cls-sorceress','cls-warrior','cls-ranger','cls-huntress','cls-druid']],
     ['Fight from range','Fight from range',['cls-witch','cls-mercenary','cls-sorceress','cls-ranger','cls-huntress']],
     ['Let minions help','Let minions help',['cls-witch','cls-huntress','cls-sorceress','cls-druid','cls-mercenary']],
     ['Heavy melee','Heavy melee',['cls-warrior']],
     ['Fight up close','Active melee',['cls-duelist','cls-shadow','cls-monk','cls-warrior','cls-huntress','cls-druid']],
     ['Spear melee or throws','Active melee or companions',['cls-huntress']],
     ['Explore different forms','Explore different forms',['cls-druid']],
     ['Explore something new','Explore something new',['cls-duelist','cls-shadow']]
    ];
    assert.deepEqual(await starterFilters.locator('button').evaluateAll(bs=>bs.map(b=>[b.textContent,b.dataset.goal])),starterCases.map(([label,goal])=>[label,goal]));
    if(width<600){
     const geometry=await starterFilters.evaluate(group=>{
      const row=group.getBoundingClientRect();
      const chips=[...group.querySelectorAll('button.chip')].map(chip=>{
       const {left,right,top,bottom,width,height}=chip.getBoundingClientRect();
       return {goal:chip.dataset.goal,left,right,top,bottom,width,height};
      });
      return {row:{left:row.left,right:row.right,top:row.top,bottom:row.bottom},clientWidth:document.documentElement.clientWidth,chips};
     });
     const {row,chips,clientWidth}=geometry;
     assert.equal(chips.length,starterCases.length);
     assert.ok(chips.every(c=>c.width>=44&&c.height>=44&&c.left>=Math.max(0,row.left)-1&&c.right<=Math.min(clientWidth,row.right)+1&&c.top>=row.top-1&&c.bottom<=row.bottom+1),JSON.stringify(geometry));
     assert.ok(chips.every((c,i)=>chips.slice(i+1).every(d=>c.right<=d.left+0.5||d.right<=c.left+0.5||c.bottom<=d.top+0.5||d.bottom<=c.top+0.5)),JSON.stringify(geometry));
    }
    const assertStarter=async([label,goal,ids])=>{
     assert.deepEqual(await starterFilters.locator('button[aria-pressed=true]').evaluateAll(bs=>bs.map(b=>[b.textContent,b.dataset.goal])),[[label,goal]]);
     const cards=await chapter.locator('#starter-grid .starter-card').evaluateAll(cs=>cs.map(c=>{
      const a=c.querySelector('a[data-starter-class]');
      return [a.dataset.starterClass,a.getAttribute('href')];
     }));
     assert.deepEqual(cards,ids.map(id=>[id,'#'+id]),label+' exact distinct playable classes');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' fits viewport');
    };
    const selectStarter=async row=>{
     const chip=starterFilters.getByRole('button',{name:row[0],exact:true});
     if(width===320&&row[1]==='Active melee'){
      await chip.scrollIntoViewIfNeeded();
      await chip.evaluate(el=>{
       el.__starterTapReceipt=null;
       el.addEventListener('pointerdown',event=>{
        const {width,height}=el.getBoundingClientRect();
        el.__starterTapReceipt={trusted:event.isTrusted,width,height,hit:el.contains(document.elementFromPoint(event.clientX,event.clientY)),target:el.contains(event.target)};
       },{once:true,capture:true,passive:true});
      });
      await chip.tap();
      const target=await chip.evaluate(el=>{
       const receipt=el.__starterTapReceipt;delete el.__starterTapReceipt;return receipt;
      });
      assert.ok(target&&target.trusted&&target.width>=44&&target.height>=44&&target.hit&&target.target,JSON.stringify(target));
     }else await chip.press('Enter');
     await assertStarter(row);
    };
    const beforeStarterFilters=await page.evaluate(()=>history.length);
    await assertStarter(starterCases[0]);
    for(const row of starterCases){
     await selectStarter(row);
     if(row[1]==='All')await assertShortChooser(row[2]);
    }
    assert.equal(page.url(),base+'#home-playstyle-paths');
    assert.equal(await page.evaluate(()=>history.length),beforeStarterFilters,'playstyle filters do not add History entries');
    // Reuse the existing keyboard Explore and native return behavior on the
    // two corrected filters. Do not assume history length grows after Back.
    for(const [row,id,name] of [[starterCases[5],'cls-duelist','Duelist'],[starterCases[6],'cls-huntress','Huntress']]){
     await selectStarter(row);
     const opener=chapter.locator('#starter-grid').getByRole('link',{name:'Explore '+name+' →',exact:true});
     await opener.scrollIntoViewIfNeeded();await opener.press('Enter');
     await page.waitForURL(base+'#'+id);
     await page.waitForFunction(id=>document.activeElement.matches('#'+id+' .class-name'),id);
     assert.equal(await chapter.locator('#'+id+' .class-name').innerText(),name);
     await page.goBack({waitUntil:'commit'});await page.waitForURL(base+'#home-playstyle-paths');
     await page.waitForFunction(id=>document.activeElement.matches('#starter-grid a[data-starter-class="'+id+'"]'),id);
     await assertStarter(row);
     assert.ok(await opener.evaluate(e=>e===document.activeElement));
    }
    console.log('PASS',engine,width,'exact overlapping playstyle suggestions, stable keys, and native same-filter Explore Back');
    // The first-night ordinary caster example is visible without expanding an Ascendancy.
    await chapter.locator('#starter-filters').getByRole('button',{name:'Fight from range',exact:true}).press('Enter');
    const sorc=chapter.locator('#starter-grid .starter-card').filter({has:page.locator('a[data-starter-class="cls-sorceress"]')});
    const combo=sorc.locator('[data-sorceress-starter-combo]');
    await combo.scrollIntoViewIfNeeded();
    assert.match(await combo.innerText(),/both tier 1 skill gems.*4 Intelligence.*Flame Wall between you and the enemies.*cast Spark through it.*cross the wall gain extra Fire damage.*No Infusion or Unique item needed/);
    assert.equal(await chapter.locator('#starter-grid [data-sorceress-starter-combo]').count(),1);
    assert.equal(await combo.locator('a').count(),0,'ordinary starter keeps its existing layout');
    const sorcExplore=sorc.getByRole('link',{name:'Explore Sorceress →',exact:true});
    await sorcExplore.scrollIntoViewIfNeeded();await sorcExplore.press('Enter');
    await page.waitForURL(base+'#cls-sorceress');
    await page.waitForFunction(()=>document.activeElement.matches('#cls-sorceress .class-name'));
    const full=chapter.locator('#class-grid-container #cls-sorceress [data-sorceress-starter-combo]');
    await full.scrollIntoViewIfNeeded();
    assert.match(await full.innerText(),/No Infusion or Unique item needed/);
    assert.equal(await chapter.locator('#class-grid-container [data-sorceress-starter-combo]').count(),1);
    assert.deepEqual(await full.locator('a').evaluateAll(as=>as.map(a=>[a.textContent,a.href,a.target,a.rel])),[
     ['Spark · 1.0.1 ↗','https://vaal.tools/skills/spark/','_blank','noopener noreferrer'],
     ['Flame Wall · 1.0.1 ↗','https://vaal.tools/skills/flame_wall/','_blank','noopener noreferrer']
    ]);
    assert.equal(await full.getByText('1.0.0 Spark',{exact:true}).count(),1);
    assert.equal(await full.getByText('1.0.0 Flame Wall',{exact:true}).count(),1);
    const sparkSource=full.getByRole('link',{name:'Spark · 1.0.1 ↗',exact:true});
    const wallSource=full.getByRole('link',{name:'Flame Wall · 1.0.1 ↗',exact:true});
    await sparkSource.scrollIntoViewIfNeeded();await sparkSource.focus();await page.keyboard.press('Tab');
    assert.ok(await wallSource.evaluate(el=>el===document.activeElement),'both current skill references are keyboard reachable');
    for(const link of [sparkSource,wallSource]){
     const bounds=await link.boundingBox();
     if(!bounds||bounds.height<44||bounds.width<44){
      const geometry=await link.evaluate(el=>{
       const style=getComputedStyle(el),parent=getComputedStyle(el.parentElement);
       return {label:el.textContent,rect:el.getBoundingClientRect().toJSON(),display:style.display,
        width:style.width,height:style.height,minWidth:style.minWidth,minHeight:style.minHeight,
        minInlineSize:style.minInlineSize,minBlockSize:style.minBlockSize,maxInlineSize:style.maxInlineSize,
        flex:style.flex,flexShrink:style.flexShrink,boxSizing:style.boxSizing,
        parentDisplay:parent.display,parentWidth:el.parentElement.getBoundingClientRect().width,
        parentFlexWrap:parent.flexWrap,devicePixelRatio,viewport:{width:innerWidth,height:innerHeight}};
      });
      assert.fail('current skill source has a real touch target: '+JSON.stringify({engine,width,bounds,geometry}));
     }
     assert.ok(bounds&&bounds.height>=44&&bounds.width>=44,'current skill source has a real touch target');
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.goBack({waitUntil:'commit'});await page.waitForURL(base+'#home-playstyle-paths');
    await page.waitForFunction(()=>document.activeElement.matches('#starter-grid a[data-starter-class="cls-sorceress"]'));
    assert.equal(await combo.count(),1);
    await verifyLanes(page);
    if(width===320){
     assert.equal(await witch.locator('p a[href="#starter-minion-routes"]').count(),1);
     assert.equal(await witch.evaluate(card=>getComputedStyle(card).display),'flex','linked Minion card keeps its original layout');
    }
    await chapter.getByRole('link',{name:'Ascendancy index',exact:true}).press('Enter');
    await page.waitForURL('**/#classes-ascendancy-roster');
    await page.waitForFunction(()=>document.activeElement.id==='classes-ascendancy-roster-title');
    assert.match(await chapter.locator('#classes-ascendancy-roster-title').innerText(),/^All .* announced Ascendancies$/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByRole('link',{name:'Browse patch history',exact:true}).press('Enter');
    const patch=page.locator('#page-p100.active');await patch.waitFor();
    assert.equal(new URL(page.url()).hash,'#page=p100');
    assert.match(await patch.locator('[data-ggg-line="963"]').textContent(),/Stampede.*70% shorter.*no longer scales with attack speed/);
    assert.match(await patch.locator('[data-ggg-line="869"]').textContent(),/Poison clouds.*Contact with an ignited enemy does not detonate them/);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine,width,'19 exact guide/reveal links, 7 keyboard disclosures, source/versions/authors, 5 link-only tiles, single evidence note and official History reference');
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
