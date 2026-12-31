const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const patch = 'https://pathofexile2.com/community/post/683/comment/1831#:~:text=';
const activeClasses = '#page-classes.active';
const pathfinder = '#asc-history-cls-ranger-Pathfinder';
const lich = '#asc-history-cls-witch-Lich';
const grants = [
 ['Explosive Concoction','explosive',38004,'Explosive Concoction: Now deals',[
  'gem level 1: 14–21 → 17–25','gem level 20: 384–576 → 461–691','70–185% → 100–408%','50–145% → 80–327%','1.8 → 2 metres','1.2 → 1.4 metres']],
 ['Shattering Concoction','shattering',18940,'Shattering Concoction: Now has',[
  '70–185% → 90–281%','11% → 12%','Now grants 20% increased Freeze Duration','from 20% increased Freeze Duration to 30% increased Exposure Effect']],
 ['Fulminating Concoction','fulminating',56618,'Fulminating Concoction: Now has',[
  '70–185% → 90–281%','8% → 9%','from 40% more chance to Shock to 30% more Shock Magnitude']],
 ['Bleeding Concoction','bleeding',9710,'Bleeding Concoction: Now has',[
  '70–185% → 70–218%', 'The lower endpoint is unchanged']]
];
const souls = [
 ['Warrior','15% increased Attack Damage → 10% increased Block chance'],
 ['Sniper','15% increased Projectile Speed → 25% chance to Pierce'],
 ['Cleric','30% increased Energy Shield Recharge Rate → 15% increased maximum Energy Shield'],
 ['Arsonist','15% increased Area of Effect → 20% increased Ignite Magnitude'],
 ['Storm Mage','25% increased Spell Damage → 20% increased Mana Regeneration Rate'],
 ['Frost Mage','35% increased maximum Energy Shield → 10% of Damage gained as Extra Cold Damage'],
 ['Brute','60% increased Stun buildup → 25% increased Immobilisation buildup'],
 ['Reaver','6% increased Skill Speed → 20% increased Impale Magnitude']
];
const includes = (text, s) => assert.ok(text.includes(s), 'Expected: '+s);
const currentGroupHash=name=>'#passive-ascendancy-101='+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
// Pinned 1.0.1 export: stat-bearing group entries plus the named start record.
const currentGroups={"Knight":["cls-duelist","Duelist",15],"Master at Arms":["cls-duelist","Duelist",36],"Assassin":["cls-shadow","Shadow",18],"Infiltrator":["cls-shadow","Shadow",18],"Infernalist":["cls-witch","Witch",22],"Blood Mage":["cls-witch","Witch",18],"Lich":["cls-witch","Witch",18],"Invoker":["cls-monk","Monk",19],"Acolyte of Chayula":["cls-monk","Monk",20],"Martial Artist":["cls-monk","Monk",17],"Witchhunter":["cls-mercenary","Mercenary",17],"Gemling Legionnaire":["cls-mercenary","Mercenary",15],"Tactician":["cls-mercenary","Mercenary",21],"Stormweaver":["cls-sorceress","Sorceress",20],"Chronomancer":["cls-sorceress","Sorceress",17],"Disciple of Varashta":["cls-sorceress","Sorceress",23],"Titan":["cls-warrior","Warrior",17],"Warbringer":["cls-warrior","Warrior",16],"Smith of Kitava":["cls-warrior","Warrior",24],"Deadeye":["cls-ranger","Ranger",16],"Pathfinder":["cls-ranger","Ranger",17],"Amazon":["cls-huntress","Huntress",19],"Ritualist":["cls-huntress","Huntress",19],"Spirit Walker":["cls-huntress","Huntress",18],"Oracle":["cls-druid","Druid",17],"Shaman":["cls-druid","Druid",17]};
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try { for (const width of [320,390,1440,1920]) {
   const c=await b.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   await c.route('**/*', route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const p=await c.newPage();p.setDefaultTimeout(14000);
   const active=(selector)=>p.locator(activeClasses+' '+selector);
   const go=fragment=>p.goto(base+'#'+fragment,{waitUntil:'domcontentloaded'});
   await go('page=classes');
   const roster=active('#classes-ascendancy-roster');
   const classMenu=name=>roster.locator('summary').getByText(name,{exact:true});
   const classLink=name=>roster.getByRole('link',{name:name+': patch changes',exact:true});
   await classMenu('Ranger').press('Enter');await classLink('Pathfinder').press('Enter');
   await active(pathfinder+' .asc-current-note').waitFor();
   async function readRow(origin, label, id){
    const link=active(origin).getByRole('link',{name:label,exact:true});
    await link.waitFor();assert.equal(await link.getAttribute('href'),'#'+id);
    await link.press('Enter');
    const row=p.locator('#page-p100.active .entry-row[data-eid="'+id+'"].open');
    await row.waitFor();await p.waitForFunction(r=>document.activeElement?.closest('[data-eid]')?.dataset.eid===r,id);
    const data=row.locator('.entry-detail-inner');
    assert.equal(await row.locator('.e-cat').innerText(),'Classes & Ascendancies');
    assert.equal(await row.locator('[data-gem-version]').count(),0,'not a full gem profile');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    return data;
   }
   for (const [name,key,,passage,numbers] of grants) {
    const data=await readRow(pathfinder,name,'p100-pathfinder-'+key+'-concoction');
    const copy=await data.innerText();
    includes(copy,'only to this Pathfinder skill granted by Brew Concoction');
    includes(copy,'not a level table');
    for(const number of numbers) includes(copy,number);
    if(key!=='explosive') assert.doesNotMatch(copy,/gem level \d+/i);
    const source=data.locator('.source-line a');
    assert.equal(await source.getAttribute('href'),patch+encodeURIComponent(passage));
    includes(await data.locator('.source-line').innerText(),'original English GGG 1.0 patch notes (partial)');
    await p.goBack();await active(pathfinder+' .asc-current-note').waitFor();
   }
   const acidic=await readRow(pathfinder,'Acidic Concoction','p100-rev1210-acidic-concoction');
   const acidicCopy=await acidic.innerText();
   includes(acidicCopy,'Necrotic Poison');includes(acidicCopy,'20% more damage and 30% more area');
   assert.doesNotMatch(acidicCopy,/Mini Flasks|Added Attack Damage effectiveness|not a level table/);
   await go('page=classes');await classMenu('Witch').press('Enter');await classLink('Lich').press('Enter');
   const lichCard=active(lich);
   const where=lichCard.locator('.asc-current-note');
   includes(await where.innerText(),'Price of Power: Wording clarified; no functional change');
   includes(await where.innerText(),'Abyssal Lich variant · 1.0 changes');
   for(const version of ['1.0.0','1.0.1']){ const row=lichCard.locator('.asc-timeline .asc-step').filter({has:p.getByText('['+version+']',{exact:true})}); assert.equal(await row.count(),1); assert.equal(await row.locator('.badge').innerText(),'UNTOUCHED'); }
   const umbra=await readRow(lich,'Umbral Well','p100-abyssal-lich-umbral-well');
   const umbraCopy=await umbra.innerText();
   includes(umbraCopy,'Abyssal Lich variant only');includes(umbraCopy,'not base Skeleton gem stats or standard Lich passives');
   for(const [baseName,value] of souls) includes(umbraCopy,'Skeletal '+baseName+': '+value);
   assert.equal(await umbra.locator('.source-line a').getAttribute('href'),patch+encodeURIComponent('Umbral Souls granted by the Umbral Well'));
   await p.goBack();await lichCard.waitFor();
   const oldLich=await readRow(lich,'Price of Power','p100-new-lich-price-of-power');
   includes(await oldLich.innerText(),'40% more damage');assert.doesNotMatch(await oldLich.innerText(),/Umbral Well|Pierce/);
   await go('passive-node=57141');
   const preview=active('#passive-export-viewer [data-export-detail]');
   const choices=preview.locator('summary').filter({hasText:'View 5 choices · GGG 1.0 preview'});
   await choices.press('Enter');
   await preview.locator('[data-preview-option-id="58379"]').waitFor();
   assert.deepEqual(await preview.locator('[data-preview-option-id]').evaluateAll(e=>e.map(n=>Number(n.dataset.previewOptionId))),
     [grants[0][2],grants[1][2],grants[2][2],58379,grants[3][2]]);
   assert.doesNotMatch(await preview.innerText(),/Attack Damage effectiveness|100–408%|Freeze Duration/);
   await go('asc-historical-lich');
   const lichPreview=active('#asc-historical-lich .asc-preview-stats');
   await lichPreview.locator('summary').press('Enter');
   await lichPreview.getByRole('heading',{name:'Abyssal Lich variant',exact:true}).waitFor();
   includes(await lichPreview.innerText(),'not final launch data');
   includes(await lichPreview.innerText(),'These stats are for Lich.');
   assert.doesNotMatch(await lichPreview.innerText(),/Umbral Well|25% chance to Pierce/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   // Exact new Sorceress history and evidence, separate from the original reveal.
   const sorcCases=[
    ['Stormweaver',[['1.0.0','MIXED',['20% more damage','12% increased spell Critical Hit Chance','20% increased Critical Spell Damage Bonus']],['1.0.1','REWORK',['Chill strength and Shock chance','Reallocate points if you had either old Shaper']]]],
    ['Chronomancer',[['1.0.0','REWORK',['Temporal Rift now works at extreme cast speed','20% Repeat chance for repeatable spells','Separate support buffs']],['1.0.1','UNTOUCHED',['No passive-tree balance changes in 1.0.1.']]]],
    ['Disciple of Varashta',[['1.0.0','MIXED',['Cooldown Recovery Speed','Ruzhan’s Gambit','socketed augments','Detonators','Separate nerfs','Undead']],['1.0.0c','BUFF',['Spell Cascade','Ruzhan’s Brand Command','not Ruzhan’s Gambit']],['1.0.1','UNTOUCHED',['No node changes.','Undamageable minions no longer die through Last Gasp or Conqueror’s Demand.']]]]
   ];
   for(const [name,expected] of sorcCases){
    const id='asc-history-cls-sorceress-'+encodeURIComponent(name);
    await go(id);
    const panel=active('[id='+JSON.stringify(id)+']'),classBadge=active('#cls-sorceress .class-card-actions .badge');
    await panel.locator('.asc-timeline').waitFor({state:'visible'});
    assert.equal(await classBadge.innerText(),'MIXED');
    const steps=panel.locator('.asc-step');
    const current=steps.filter({has:p.locator('.p-tag').filter({hasText:/^\[1\.0\./})});
    assert.equal(await current.count(),expected.length,name);
    for(let i=0;i<expected.length;i++){
     const [version,verdict,needles]=expected[i],step=current.nth(i);
     assert.equal(await step.locator('.p-tag').innerText(),'['+version+']');
     assert.equal(await step.locator('.badge').innerText(),verdict);
     for(const needle of needles)includes(await step.innerText(),needle);
     const refs=await step.locator('[data-sorceress-history-sources] a').evaluateAll(as=>as.map(a=>[a.getAttribute('href'),a.target,a.rel]));
     const wanted=version==='1.0.0c'?['https://pathofexile2.com/community/post/12865']:version==='1.0.1'?
      [...(name==='Chronomancer'?[]:['https://pathofexile2.com/community/post/24252']),'https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json']:
      ['https://pathofexile2.com/community/post/683#:~:text='+encodeURIComponent({'Stormweaver':'The Elemental Storm skill granted by the Tempest Caller','Chronomancer':"Fixed a bug where the Chronomancer's Temporal Rift",'Disciple of Varashta':"The Kelari's Malediction Skill granted by"}[name]),...(name==='Disciple of Varashta'?[]:['https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json','https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json'])];
     assert.deepEqual(refs,wanted.map(href=>[href,'_blank','noopener noreferrer']));
    }
    if(name==='Chronomancer'){
     assert.match(await panel.locator('.asc-current-note').innerText(),/Temporal Rift bug fix/);
     assert.doesNotMatch(await panel.locator('.asc-current-note').innerText(),/No direct change/);
     assert.match(await steps.filter({hasText:'[0.5.0]'}).innerText(),/four seconds after that hit.*Temporal Rift clears the delayed damage/);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   // Check all 23 remaining current histories on the phone width without reloading the page.
   if(width===390){
    await go('page=classes');
    const exactClasses=[["cls-duelist","NEW",[["Knight","NEW",[["1.0.0","NEW","Command a Squire, equip its gear and use banners and mounted charges.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","BUFF","Your Squire chooses skills more intelligently, checks its own attributes for gems and uses basic attacks or parry less often. Liberator’s Chariot’s tooltip no longer claims a push. Hotfix 3 fixes Squire weapons becoming unequipped between areas.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG hotfix","https://pathofexile2.com/community/post/25208"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Master at Arms","NEW",[["1.0.0","NEW","Switch weapons and stances to use combat masteries. Hotfix 4 lets you refund Manifold Master again.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["GGG hotfix","https://pathofexile2.com/community/post/2895"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.0b","REWORK","Conduit of the Stormy Seas crash fixed. Hotfix 2 fixes allocation and effects for your third weapon set.",[["GGG 1.0.0b notes","https://pathofexile2.com/community/post/8442"],["GGG hotfix","https://pathofexile2.com/community/post/9380"]]],["1.0.0c","BUFF","Blades of the Blackguard gains area support eligibility, Sand of the Dunes accepts Sand Disk supports and some Lessons in War components count as melee.",[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]]],["1.0.1","BUFF","Blades of the Blackguard can keep 12 active blades instead of 10; Conduit of the Stormy Seas can keep 8 Living Conduits instead of 5. Third-set allocation works on controller again. Hotfix 3 restores Tempest of the Snowy Peaks chaining projectile copies; restart if copied projectiles are invisible.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG hotfix","https://pathofexile2.com/community/post/25208"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-shadow","NEW",[["Assassin","NEW",[["1.0.0","NEW","Use Stealth, Ambushes, Death’s Dagger and killstreak bonuses.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.0b","REWORK","Death’s Dagger now triggers when Deathtouched enemies die from damage over time. Dark Fortune’s Darkness regeneration gives Eclipse Glory.",[["GGG 1.0.0b notes","https://pathofexile2.com/community/post/8442"]]],["1.0.1","MIXED","Killstreaks persist in the same instance. Soul Collector removes hidden bonuses: 150 kills gives 30% increased damage, Haunt moves to 200 kills (was 150) and lasts 4 seconds, Intimidate moves to 350 kills (was 400), and 450 kills gives 10% increased movement speed. Bloodstalker triggers Death’s Dagger when someone else kills your Deathtouched enemy; delayed trigger and double-heal fixed. Reaper’s Touch lasts 15 seconds (was 10) and refreshes with new stacks.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Infiltrator","NEW",[["1.0.0","NEW","Choose a Heist Target and use Stealth, cooldown tools, traps and the Scapegoat Shade.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.0b","REWORK","Cadigan’s Forge now grants its intended Ward.",[["GGG 1.0.0b notes","https://pathofexile2.com/community/post/8442"]]],["1.0.1","MIXED","Cadigan’s Forge removes only a skill’s base reservation; supports can still reserve Spirit. Izaro’s Prototype keeps its own trap detonation sequence separate. Maligaro’s Extraction no longer incorrectly displays level 1 on the passive screen.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-witch","REWORK",[["Infernalist","REWORK",[["1.0.0","REWORK","Pyromantic Pact no longer replaces Mana with Infernal Flame; high Mana gives extra fire damage but non-channelled spells cost more Mana. Demon Magus is a reviving spellcasting Companion; the Hellhound is no longer a Companion and can explode on command. Loyal Pack adds two hounds. Covenants drain Mana, Life or Energy Shield for a team buff. Beidat nodes reserve 33% Life each (was 25%). Altered Flesh changes 20% Physical taken as Chaos to 15% as Fire. Bringer of Flame, Grinning Immolation and Seething Body removed.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.0c","BUFF","Your Demon Magus’s fire spells can now create Raging Spirits and Spirits of Solerai.",[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]]],["1.0.1","BUFF","The Demon Magus follows you while casting eligible spells and can use previously unavailable spells against distant enemies.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Blood Mage","REWORK",[["1.0.0","REWORK","Dominion of Blood grants Dominate to raise slain cursed enemies temporarily. Blood Barbs grants Exsanguinate, chaining Physical hits that apply Corrupted Blood, instead of its old bleed effects. Sanguine Tides keeps Life leech at full unreserved Life and stores blood for Blood Reservoir bursts. Gore Spike and the old flask-charge effect are gone.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.0c","BUFF","Exsanguinate no longer has the unintended Intelligence requirement.",[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Lich","NERF",[["1.0.0","UNTOUCHED","Price of Power still gives 40% more damage when it can spend a Power Charge, excluding spells already consuming Power Charges. Wording only. Abyssal Lich’s Umbral Soul changes are separate.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.0c","NERF","Eternal Life no longer lets you use skills whose Life cost cannot be paid. Check your Life costs if Energy Shield keeps Eternal Life active.",[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-monk","MIXED",[["Invoker","MIXED",[["1.0.0","MIXED","Extra Cold and Lightning damage each rise 10% to 15%; the Evasion penalty falls from 35% to 25% less. Unbound Avatar gives 50% more Elemental damage (was 40%) with new all-hit ailment contributions, but loses its old extra chance and buildup. Elemental Expression is now an attack, not a spell. Both small crit passives change from 12% increased Critical Hit Chance to 20% increased Critical Damage Bonus.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes. Scale Elemental Expression as an attack.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Acolyte of Chayula","REWORK",[["1.0.0","REWORK","Darkness passives Embrace the Darkness and Deepening Shadows and Inner Turmoil are gone; Order of the Keepers gives a Quarterstaff Companion. Shared Teachings swaps you to the Keeper, sacrifices it until it revives and trains both fighters. Threads of Chaos (called Unravelling in the notes) keeps the old choice and adds Chaos hit damage contributions to Freeze, Flammability and Ignite, or Shock. Lucid Dreaming gives 50% increased Remnant effect and 50% farther pickup; the old three colour-only choices are removed. Chayula’s Gift adds 20% Physical damage taken as Chaos. Herald of the Dreamer adds Decay explosions. Void Illusion is a Shade and its area damage scaling is fixed. Archon of Chayula is now Sustained. Reallocate old Darkness and colour-only Remnant choices.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","BUFF","Archon tornadoes cast before entering Stealth no longer break it. Separately, Decay on bosses now counts as missing Life for boss behaviour.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Martial Artist","NERF",[["1.0.0","NERF","Hollow Form cannot gain Power Charges while active; generate them first. Hit-dependent supports go on eligible socketed attacks. Fists of Stone max base crit +3% to +2%, attack area 32% to 22%, faster Energy Shield recharge start 55% to 33%; per-level mods now scale every two levels. The Fists of Stone Maligaro variant’s attack crit drops 25–40% to 25–30%. Hollow Focus destroys bells with one hit and triggers a shockwave at most every 0.3 seconds. Aldur’s Legacy Runes cannot be tattooed; reclaim old ones with /reclaimsocketboundtattooedrunes.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-mercenary","MIXED",[["Witchhunter","NERF",[["1.0.0","NERF","Sorcery Ward caps at 5,000 (was 32,000), still 30% of Armour plus Evasion. Obsessive Rituals still halves both defences. The Ward now correctly updates its maximum.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Gemling Legionnaire","MIXED",[["1.0.0","MIXED","Advanced Thaumaturgy changes 78 skill-specific extra-quality bonuses. Check your main skill at 20% quality before copying an older build. Remnants of Kalguur’s extra Quality and Alchemist’s Boon attack speed with Life Flasks that remain active at full Life now work correctly.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes. Implanted Gems still lets you choose +2 levels for Skills with Strength, Dexterity or Intelligence requirements.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Tactician","REWORK",[["1.0.0","REWORK","Whoever Pays Best doubles maximum stored Glory; banners still gain 5 Glory per second. All characters can now place unlimited banners. Unleash Hell artillery no longer loses life. Separately, Muster’s old damage bonus no longer applies to non-Undead minions.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-warrior","BUFF",[["Titan","BUFF",[["1.0.0","BUFF","Earthbreaker raises self-used Slam aftershock chance from 25% to 35% Surpassing chance.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes. Molten Fissure skills’ aftershocks now deal 40% less damage instead of 70% less.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Warbringer","BUFF",[["1.0.0","BUFF","Turtle Charm blocked-hit damage falls from 20% to 15%; Wooden Wall redirects 30% of hit damage to the nearest Totem (was 20%). Both small passives rise from 6% to 8% increased Block chance. Jadecaster makes enemies it pins take 20% increased Physical damage; Jade Hulk’s Warcry gives allies 25% Surpassing Slam aftershock chance; Warhorn’s buffed allies gain Strike splash; you gain an Endurance Charge every 6 seconds inside Spirit Turtle’s aura. Aura area and spirit buff duration now scale correctly. Separately, Totems spend your resources when using skills and share your skill cooldowns.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes. Spell Totem now correctly consumes Power Charges.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Smith of Kitava","BUFF",[["1.0.0","BUFF","Heat of the Forge’s Fire Spell on Hit gives socketed skills 20–400% increased damage at levels 1–20; its Quality grants up to 30% increased Energy gained (was 15%). Manifest Weapon deals 50% more damage. Temper Weapon’s level-1 cooldown drops from 5 to 1 second and displays 2.9 Mana per second. Check current costs rather than the old free-skill description.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-ranger","MIXED",[["Deadeye","MIXED",[["1.0.0","MIXED","Tailwind still falls off when hit. Mirage Deadeye repeats Rain of Arrows after the previous arrows land. Reselect Projectile Proximity if you had it allocated. Separately, Critical Weakness adds +1% total crit chance per stack, lasts 8 seconds and caps at 10 stacks; recheck old Mark and crit builds.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Pathfinder","BUFF",[["1.0.0","BUFF","Running Assault reduces movement penalty by 40% (was 30%); Sustainable Practices makes 60% of Evasion Rating also grant elemental damage reduction (was 50%). Acidic Concoction turns existing poisons into Necrotic Poison on hitting a poisoned enemy, refreshes their duration and creates a Gas Cloud. Explosive, Shattering and Fulminating gain damage effectiveness; Bleeding’s upper value rises. Shattering quality improves Exposure; Fulminating quality strengthens Shock. Reselect Brew Concoction and Path Seeker if previously allocated.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No new node balance changes. Path Seeker’s Sorceress and Warrior choices are shown in the current tree. Separately, Herald of Plague spreads Poison to 3–5 enemies on kill at gem levels 8–20 (was 1).",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-huntress","MIXED",[["Amazon","MIXED",[["1.0.0","MIXED","Predatory Instinct’s Open Weakness bonus falls from 50% to 25% more damage. Consuming a charge now grants one Fire, one Cold and one Lightning Surge instead of three Lightning Surges; its level-1 attack damage rises from 50% to 60%. Surging Avatar grants one of each Surge. Flask Recovery gives 20% increased Life and Mana recovery (was 15%). Revealed Weakness now displays correctly on some monsters.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Ritualist","REWORK",[["1.0.0","REWORK","Blood Boil damages enemies as Corrupted Blood builds and spreads it from dying enemies. Wildwood Persistence makes Elemental damage contribute to Bleeding Magnitude and grants Corrupted Blood immunity. Mind Phylacteries spends 20% max Mana (was 25%) for undercharged Charms. Devotion to the King grants Queen’s Procession, the sprinting locust swarm.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","REWORK","Queen’s Procession now uses weapon damage, applies 2 Impales on hit at 200% more magnitude and has a 3.5m radius (was 3m). Self-hits inflict 300% more Stun buildup on you.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Spirit Walker","MIXED",[["1.0.0","MIXED","Primal Bounty trades projectile speed for extra Cold damage. Mhacha’s Gift with Olroth’s Conviction tracks each spent feather’s remaining empowerments separately. Two small passives each give 12% increased projectile damage instead of 12% increased crit chance. Catha’s Guidance and Mórrigan’s Balance swapped names, not effects. Natural Order can tame the Vermin Lord and Siro; five older beasts have changed damage effects. Separately, Companions now take 15 seconds to revive instead of 7.5.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes.",[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]],["cls-druid","MIXED",[["Oracle","MIXED",[["1.0.0","MIXED","Unnamed Heartwood gives 50% increased cost efficiency for Totem skills. Inevitable Critical Hits has 50% less Critical Damage Bonus per missed crit (was 30%). First Sting raises first-Poison chance from 30% to 50% but reduces added magnitude from 80% to 30%. Align Fate’s tooltip is corrected.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683/comment/1494"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","BUFF","Entwined Realities reaches much farther around allocated Keystones (Medium to Very Large), opening more passive choices.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]],["Shaman","BUFF",[["1.0.0","BUFF","A small Flask Recovery passive rises from 12% to 20% increased Life and Mana recovery. Separately, Totems spend your resources and share your skill cooldowns.",[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]]],["1.0.1","UNTOUCHED","No node changes. Spell Totem now correctly consumes Power Charges.",[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]]]]]]];
    for(const [cid,status,ascs] of exactClasses){
     const card=active('#'+cid);await card.waitFor();
     assert.equal(await card.locator('.class-card-actions .badge').innerText(),status,cid);
     for(const [name,badge,expected] of ascs){
      const head=card.getByRole('button',{name:'History for '+name,exact:true});
      const id='asc-history-'+cid+'-'+encodeURIComponent(name),panel=card.locator('[id='+JSON.stringify(id)+']');
      assert.equal(await head.getAttribute('aria-controls'),id);
      const badgePatch=name==='Lich'?'1.0.0c':'1.0.0';
      const scopedBadge=head.locator('.badge');
      assert.equal(await scopedBadge.getAttribute('data-asc-verdict-patch'),badgePatch,name);
      assert.equal(await scopedBadge.innerText(),badgePatch+' · '+badge,name);
      if(await head.getAttribute('aria-expanded')==='false')await head.press('Enter');
      await panel.locator('.asc-timeline').waitFor({state:'visible'});
      const tree=panel.getByRole('link',{name:'Current 1.0.1 tree',exact:true});
      assert.equal(await tree.getAttribute('href'),currentGroupHash(name));
      const current=panel.locator('.asc-step').filter({has:p.locator('.p-tag').filter({hasText:/^\[1\.0\./})});
      assert.equal(await current.count(),expected.length,name);
      for(let i=0;i<expected.length;i++){
       const [v,verdict,copy,refs]=expected[i],step=current.nth(i);
       assert.equal(await step.locator('.p-tag').innerText(),'['+v+']');
       assert.equal(await step.locator('.badge').innerText(),verdict);
       const visibleCopy=step.locator(':scope > span').last();
       assert.equal(await visibleCopy.isVisible(),true);
       const actualCopy=await visibleCopy.evaluate(e=>{const clone=e.cloneNode(true);for(const icon of clone.querySelectorAll('.entity-inline > span[aria-hidden="true"]')){const prev=icon.previousSibling;if(!prev||prev.nodeType!==3||!prev.textContent.endsWith(' '))throw Error('Unexpected inline entity arrow markup');prev.textContent=prev.textContent.slice(0,-1);icon.remove();}clone.querySelectorAll('[data-current-class-history-sources]').forEach(n=>n.remove());return clone.textContent.replace(/\s+/g,' ').trim();});
       assert.equal(actualCopy,copy,name+' '+v);
       assert.deepEqual(await step.locator('[data-current-class-history-sources] a').evaluateAll(as=>as.map(a=>[a.getAttribute('href'),a.target,a.rel])),refs.map(([,href])=>[href,'_blank','noopener noreferrer']),name+' '+v);
      }
      await head.press('Enter');assert.equal(await head.getAttribute('aria-expanded'),'false');
      assert.equal(await head.evaluate(e=>e===document.activeElement),true);
     }
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.equal(await active('#classes-ascendancy-roster').getByRole('link',{name:/: patch changes$/,includeHidden:true}).count(),26);
    const treeHead=active('#cls-warrior').getByRole('button',{name:'History for Titan',exact:true});
    if(await treeHead.getAttribute('aria-expanded')==='false')await treeHead.press('Enter');
    const treeLink=active('#asc-history-cls-warrior-Titan').getByRole('link',{name:'Current 1.0.1 tree',exact:true});
    assert.equal(await treeLink.getAttribute('id'),'class-current-tree-cls-warrior-titan');
    await treeLink.press('Enter');
    await active('#passive-export-viewer-101[open] > summary').waitFor();
    const arrival=await p.evaluate(()=>history.state?.rolloutArrival);
    assert.equal(arrival?.to,currentGroupHash('Titan'));assert.ok(Number.isInteger(arrival?.key));
    assert.equal(new URL(p.url()).hash,currentGroupHash('Titan'));
    await p.waitForFunction(()=>document.querySelector('#passive-export-viewer-101 [data-export-count]')?.textContent==='1–10 of 17 passives for Titan.');
    await p.goBack({waitUntil:'commit'});
    await treeLink.waitFor();
    await p.waitForFunction(()=>document.activeElement?.matches('#asc-history-cls-warrior-Titan [data-class-current-tree-link]'));
    assert.equal(new URL(p.url()).hash,'#page=classes');
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const restored=await treeLink.evaluate(link=>{
     const v=window.visualViewport,top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     const bottom=(v?.offsetTop||0)+(v?.height||innerHeight),left=v?.offsetLeft||0,right=left+(v?.width||innerWidth);
     const rects=[...link.getClientRects()].filter(r=>r.width&&r.height).map(r=>({top:r.top,bottom:r.bottom,left:r.left,right:r.right,visible:r.top>=top-.5&&r.bottom<=bottom+.5&&r.left>=left-.5&&r.right<=right+.5,hit:link.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
     return {focused:link===document.activeElement,top,bottom,rects,scrollY};
    });
    assert.ok(restored.focused&&restored.rects.length&&restored.rects.every(r=>r.visible&&r.hit),JSON.stringify(restored));
    const origin=await p.evaluate(()=>history.state?.rolloutOrigin);
    assert.equal(origin?.openerId,'class-current-tree-cls-warrior-titan');assert.equal(origin?.key,arrival.key);
    // Only keyboard activation creates a paired rollout arrival; pointer and cold routes must not.
    await treeLink.click();
    await active('#passive-export-viewer-101[open] > summary').waitFor();
    assert.equal(await p.evaluate(()=>history.state?.rolloutArrival||null),null);
    await p.goBack({waitUntil:'commit'});await treeLink.waitFor();
    const cold=await c.newPage();
    try{
     await cold.goto(base+'#passive-export-viewer-101',{waitUntil:'domcontentloaded'});
     await cold.locator('#page-classes.active #passive-export-viewer-101[open] > summary').waitFor();
     assert.equal(await cold.evaluate(()=>history.state?.rolloutArrival||null),null);
     assert.equal(await cold.evaluate(()=>history.state?.rolloutOrigin||null),null);
     const idleViewer=cold.locator('#passive-export-viewer-101[open]'),idleCount=idleViewer.locator('[data-export-count]'),browse=idleViewer.locator('[data-export-next]'),prior=idleViewer.locator('[data-export-prev]');
     await idleCount.getByText('Search by name or effect, or browse all.',{exact:true}).waitFor();
     assert.equal(await idleViewer.locator('[data-export-choice]').count(),0);
     assert.equal(await idleViewer.locator('[data-export-detail]').isVisible(),false);
     assert.equal(await prior.isHidden(),true);assert.equal(await prior.isDisabled(),true);
     assert.equal(await browse.innerText(),'Browse all');assert.ok(await browse.isEnabled());
     const browseDepth=await cold.evaluate(()=>history.length);
     await browse.press('Enter');
     await cold.waitForFunction(()=>document.querySelector('#passive-export-viewer-101 [data-export-count]')?.textContent==='1–10 of 4909 matching passives.');
     assert.equal(await browse.innerText(),'Next results');
     assert.equal(await prior.isVisible(),true);assert.equal(await prior.isDisabled(),true);
     const initial=await idleViewer.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(el=>el.dataset.exportChoice));
     assert.equal(initial.length,10);
     const focusedResult=()=>cold.waitForFunction(()=>{
      const el=document.querySelector('#passive-export-viewer-101[open] [data-export-choice]');if(!el||document.activeElement!==el)return false;
      const r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      return r.top>=top-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
     });
     await focusedResult();
     await browse.press('Enter');
     await cold.waitForFunction(()=>document.querySelector('#passive-export-viewer-101 [data-export-count]')?.textContent==='11–20 of 4909 matching passives.');
     assert.notEqual(await idleViewer.locator('[data-export-choice]').first().getAttribute('data-export-choice'),initial[0]);await focusedResult();
     await prior.press('Enter');
     await cold.waitForFunction(()=>document.querySelector('#passive-export-viewer-101 [data-export-count]')?.textContent==='1–10 of 4909 matching passives.');
     assert.deepEqual(await idleViewer.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(el=>el.dataset.exportChoice)),initial);await focusedResult();
     assert.equal(await cold.evaluate(()=>history.length),browseDepth);
     assert.equal(new URL(cold.url()).hash,'#passive-export-viewer-101');
     assert.equal(await cold.locator('#passive-export-viewer-101 [data-export-query]').inputValue(),'');
     assert.equal(await cold.locator('#passive-export-viewer-101 [data-export-category]').inputValue(),'all');
     await cold.goto('about:blank');await cold.goto(base+currentGroupHash('Blood Mage'),{waitUntil:'domcontentloaded'});
     await cold.waitForFunction(()=>document.querySelector('#passive-export-viewer-101 [data-export-count]')?.textContent==='1–10 of 18 passives for Blood Mage.');
     assert.equal(await cold.locator('#passive-export-viewer-101 [data-export-query]').inputValue(),'Blood Mage');
     assert.equal(await cold.locator('#passive-export-viewer-101 [data-export-category]').inputValue(),'ascendancy');
     assert.deepEqual(await cold.locator('#passive-export-viewer-101 [data-export-choice] small').allTextContents(),Array(10).fill('Witch · Blood Mage'));
     assert.equal(await cold.evaluate(()=>history.state?.rolloutArrival||null),null);
     assert.equal(await cold.evaluate(()=>history.state?.rolloutOrigin||null),null);
    }finally{await cold.close();}
    console.log('PASS',engine,width,'23 other Ascendancy current histories, labels, sources, native disclosures and current tree Back focus');
   }
   if(width===390||width===1440){
    // Preserve the generic viewer's own manual filter; switching an exact
    // class link must not reuse that stale subclass or a different class.
    await go('page=classes');
    const current=active('#passive-export-viewer-101'),query=current.locator('[data-export-query]'),category=current.locator('[data-export-category]');
    const count=current.locator('[data-export-count]');
    const openerFor=async name=>{
     const [cid]=currentGroups[name];
     const head=active('#'+cid).getByRole('button',{name:'History for '+name,exact:true});
     if(await head.getAttribute('aria-expanded')==='false')await head.press('Enter');
     const id='asc-history-'+cid+'-'+encodeURIComponent(name);
     const link=active('[id='+JSON.stringify(id)+']').getByRole('link',{name:'Current 1.0.1 tree',exact:true});
     await link.waitFor();return link;
    };
    const waitCount=text=>p.waitForFunction(s=>document.querySelector('#passive-export-viewer-101[open] [data-export-count]')?.textContent===s,text);
    const exactScope=async(name,second=false)=>{
     const [,cls,total]=currentGroups[name],start=second?11:1,end=second?total:10;
     await waitCount(start+'–'+end+' of '+total+' passives for '+name+'.');
     assert.equal(new URL(p.url()).hash,currentGroupHash(name));
     assert.equal(await query.inputValue(),name);assert.equal(await category.inputValue(),'ascendancy');
     assert.deepEqual(await current.locator('[data-export-choice] small').allTextContents(),Array(end-start+1).fill(cls+' · '+name));
     assert.equal(await active('#passive-export-viewer').evaluate(el=>el.open),false);
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(!second)await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101[open] > summary'));
    };
    const backTo=async(link,focusId=null)=>{
     await p.goBack({waitUntil:'commit'});await p.waitForURL('**/#page=classes');await link.waitFor();
     if(focusId)await p.waitForFunction(id=>document.activeElement?.id===id,focusId);
     else await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    };
    // All 26 published current links, none for future/unreleased placeholders.
    const links=await active('#class-grid-container [data-class-current-tree-link]').evaluateAll(as=>as.map(a=>[a.id,a.hash]));
    assert.deepEqual(links.sort(),Object.entries(currentGroups).map(([name,[cid]])=>['class-current-tree-'+cid+'-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),currentGroupHash(name)]).sort());
    await go('passive-export-viewer-101');await query.waitFor();
    await category.selectOption('ascendancy');await query.fill('Chronomancer');
    await waitCount('1–10 of 17 matching passives.');
    const apex=current.getByRole('button',{name:/^Apex of the Moment/});
    await apex.press('Enter');await current.locator('[data-export-detail] h3').waitFor();
    assert.equal(await current.locator('[data-export-detail] h3').innerText(),'Apex of the Moment');
    await go('page=classes');
    const chrono=await openerFor('Chronomancer');await chrono.press('Enter');await exactScope('Chronomancer');
    assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
    const summary=current.locator(':scope > summary');
    assert.ok(await summary.evaluate(el=>el===document.activeElement));
    await backTo(chrono,'class-current-tree-cls-sorceress-chronomancer');
    assert.equal(new URL(p.url()).hash,'#page=classes');
    assert.ok(await chrono.evaluate(el=>{const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return r.top>=edge-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
    await p.goForward({waitUntil:'commit'});await exactScope('Chronomancer');
    await backTo(chrono,'class-current-tree-cls-sorceress-chronomancer');
    const gemling=await openerFor('Gemling Legionnaire');await gemling.click();await exactScope('Gemling Legionnaire');
    assert.equal(await p.evaluate(()=>history.state?.rolloutArrival||null),null);
    await current.locator('[data-export-next]').press('Enter');await exactScope('Gemling Legionnaire',true);
    await backTo(gemling);
    const blood=await openerFor('Blood Mage');await blood.press('Enter');await exactScope('Blood Mage');
    await current.locator('[data-export-next]').press('Enter');await exactScope('Blood Mage',true);
    await backTo(blood,'class-current-tree-cls-witch-blood-mage');
    // The unchanged, explicitly generic link restores independent manual search.
    await active('#classes-search-passives-link').press('Enter');
    await waitCount('1–10 of 17 matching passives.');
    assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
    assert.equal(await query.inputValue(),'Chronomancer');assert.equal(await category.inputValue(),'ascendancy');
    assert.equal(await current.locator('[data-export-detail] h3').innerText(),'Apex of the Moment');
    // Retain an actual nonzero ordinary result page and its selected record
    // across another named-class visit, not merely the first-page filter.
    await current.locator('[data-export-next]').press('Enter');await waitCount('11–17 of 17 matching passives.');
    const later=current.locator('[data-export-choice="10987"]');
    await later.press('Enter');await current.locator('[data-export-detail] h3').waitFor();
    const exactLaterPage=async()=>{
     await waitCount('11–17 of 17 matching passives.');
     assert.equal(new URL(p.url()).hash,'#passive-export-viewer-101');
     assert.equal(await query.inputValue(),'Chronomancer');assert.equal(await category.inputValue(),'ascendancy');
     assert.equal(await current.locator('[data-export-choice]').count(),7);
     assert.equal(await later.getAttribute('aria-current'),'true');
     assert.equal(await current.locator('[data-export-detail] h3').innerText(),'Now and Again');
     assert.match(await current.locator('[data-export-detail]').innerText(),/Repeatable Spells have 20% chance to Repeat an additional time/);
     assert.equal(await current.locator('[data-export-prev]').isEnabled(),true);
     assert.equal(await current.locator('[data-export-next]').isDisabled(),true);
    };
    await exactLaterPage();
    // The class card and the generic viewer coexist on the same document:
    // departing directly from the generic hash must restore both the manual
    // page/detail and the exact keyboard opener on native Back.
    const laterIds=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice));
    const genericDepth=await p.evaluate(()=>history.length);
    const genericBack=async()=>{
     await p.goBack({waitUntil:'commit'});await p.waitForURL('**/#passive-export-viewer-101');
     await exactLaterPage();
     assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice)),laterIds);
     await p.waitForFunction(()=>document.activeElement?.id==='class-current-tree-cls-witch-blood-mage');
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const witness=await blood.evaluate(el=>{
      const v=window.visualViewport,top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      const bottom=(v?.offsetTop||0)+(v?.height||innerHeight),left=v?.offsetLeft||0,right=left+(v?.width||innerWidth);
      const rects=[...el.getClientRects()].filter(r=>r.width&&r.height).map(r=>({top:r.top,bottom:r.bottom,left:r.left,right:r.right,visible:r.top>=top-.5&&r.bottom<=bottom+.5&&r.left>=left-.5&&r.right<=right+.5,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
      return {focused:el===document.activeElement,rects,depth:history.length};
     });
     assert.ok(witness.focused&&witness.rects.length&&witness.rects.every(r=>r.visible&&r.hit),JSON.stringify(witness));
     assert.equal(witness.depth,genericDepth+1);
    };
    await blood.press('Enter');await exactScope('Blood Mage');
    assert.equal(await p.evaluate(()=>history.state?.rolloutArrival?.to),currentGroupHash('Blood Mage'));
    assert.equal(await p.evaluate(()=>history.length),genericDepth+1);
    assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
    await genericBack();
    await p.goForward({waitUntil:'commit'});await exactScope('Blood Mage');
    await genericBack();
    await backTo(active('#classes-search-passives-link'),'classes-search-passives-link');await blood.press('Enter');await exactScope('Blood Mage');
    await backTo(blood,'class-current-tree-cls-witch-blood-mage');
    await active('#classes-search-passives-link').press('Enter');await exactLaterPage();
    await backTo(active('#classes-search-passives-link'),'classes-search-passives-link');await blood.press('Enter');await exactScope('Blood Mage');
    // Editing the existing query releases the route's exact owner filter.
    await query.fill('Chronomancer');await waitCount('1–10 of 17 matching passives.');
    await query.fill('Blood Mage');await waitCount('1–10 of 22 matching passives.');
    await backTo(blood,'class-current-tree-cls-witch-blood-mage');await blood.press('Enter');await exactScope('Blood Mage');
    // Changing the category likewise releases only the named route's scope.
    await category.selectOption('all');await category.selectOption('ascendancy');
    await waitCount('1–10 of 22 matching passives.');
    await go('passive-export-viewer-101');await waitCount('1–10 of 22 matching passives.');await p.waitForFunction(()=>location.hash==='#passive-export-viewer-101'&&document.activeElement===document.querySelector('#passive-export-viewer-101[open] > summary'));
    assert.equal(await query.inputValue(),'Blood Mage');
    // A manual edit on a named route explicitly releases ownership. Its
    // ordinary lookup must survive Back even when the source hash was generic.
    await blood.press('Enter');await exactScope('Blood Mage');
    await query.fill('Chronomancer');await waitCount('1–10 of 17 matching passives.');
    await p.goBack({waitUntil:'commit'});await p.waitForURL('**/#passive-export-viewer-101');
    await waitCount('1–10 of 17 matching passives.');
    assert.equal(await query.inputValue(),'Chronomancer');assert.equal(await category.inputValue(),'ascendancy');
    assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
    await p.waitForFunction(()=>document.activeElement?.id==='class-current-tree-cls-witch-blood-mage');
    // Direct adjacent visits preserve their actual result page/selection, not
    // a newly inferred owner from the URL. Pointer navigation is not a fake
    // keyboard receipt. Use a separate named destination and then revisit.
    const treeManual=async(hash,value,total)=>{
     await p.waitForURL('**/'+hash);await waitCount('1–10 of '+total+' matching passives.');
     assert.equal(await query.inputValue(),value);assert.equal(await category.inputValue(),'ascendancy');
    };
    await blood.click();await exactScope('Blood Mage');
    assert.equal(await p.evaluate(()=>history.state?.rolloutArrival||null),null);
    const firstBloodVisit=await p.evaluate(()=>history.state?.currentTreeVisit?.id);assert.ok(Number.isInteger(firstBloodVisit));
    await current.locator('[data-export-next]').press('Enter');await exactScope('Blood Mage',true);
    const bloodRows=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice));
    const chosen=current.locator('[data-export-choice]').first();const bloodId=await chosen.getAttribute('data-export-choice');
    await chosen.press('Enter');await current.locator('[data-export-detail] h3').waitFor();const bloodHeading=await current.locator('[data-export-detail] h3').innerText();
    await chrono.press('Enter');await exactScope('Chronomancer');
    const treeFocus=async(locator,id)=>{
     await p.waitForFunction(id=>document.activeElement?.id===id,id);
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const hit=await locator.evaluate(el=>{
      const v=window.visualViewport,top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom)),bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
      const left=v?.offsetLeft||0,right=left+(v?.width||innerWidth);
      return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=top-.5&&r.bottom<=bottom+.5&&r.left>=left-.5&&r.right<=right+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
     });
     assert.equal(hit,true,id+' restored focused visible opener');
    };
    const bloodPageBack=async()=>{
     await p.goBack({waitUntil:'commit'});await exactScope('Blood Mage',true);
     assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice)),bloodRows);
     assert.equal(await current.locator('[data-export-choice="'+bloodId+'"]').getAttribute('aria-current'),'true');
     assert.equal(await current.locator('[data-export-detail] h3').innerText(),bloodHeading);
     await treeFocus(chrono,'class-current-tree-cls-sorceress-chronomancer');
    };
    await bloodPageBack();await p.goForward({waitUntil:'commit'});await exactScope('Chronomancer');await bloodPageBack();
    // A named route can itself be manually released before a later named
    // visit. Back must respect its actual broad state, not its stale name.
    await query.fill('Chronomancer');await treeManual(currentGroupHash('Blood Mage'),'Chronomancer',17);
    await gemling.press('Enter');await exactScope('Gemling Legionnaire');
    await query.fill('Blood Mage');await treeManual(currentGroupHash('Gemling Legionnaire'),'Blood Mage',22);
    await p.goBack({waitUntil:'commit'});await treeManual(currentGroupHash('Blood Mage'),'Chronomancer',17);
    await treeFocus(gemling,'class-current-tree-cls-mercenary-gemling-legionnaire');
    await p.goForward({waitUntil:'commit'});await treeManual(currentGroupHash('Gemling Legionnaire'),'Blood Mage',22);
    await p.goBack({waitUntil:'commit'});await treeManual(currentGroupHash('Blood Mage'),'Chronomancer',17);
    // Returning to the generic predecessor retains a deliberately newer edit.
    await p.goBack({waitUntil:'commit'});await treeManual('#passive-export-viewer-101','Chronomancer',17);
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101[open] > summary'));
    await blood.press('Enter');await exactScope('Blood Mage');
    const nextBloodVisit=await p.evaluate(()=>history.state?.currentTreeVisit?.id);
    assert.ok(Number.isInteger(nextBloodVisit)&&nextBloodVisit!==firstBloodVisit,'new branch gets new visit identity');
    await query.fill('Gemling Legionnaire');await treeManual(currentGroupHash('Blood Mage'),'Gemling Legionnaire',15);
    await p.goBack({waitUntil:'commit'});await treeManual('#passive-export-viewer-101','Gemling Legionnaire',15);
    await query.fill('Blood Mage');await treeManual('#passive-export-viewer-101','Blood Mage',22);
    await p.goForward({waitUntil:'commit'});await treeManual(currentGroupHash('Blood Mage'),'Gemling Legionnaire',15);
    await p.goBack({waitUntil:'commit'});await treeManual('#passive-export-viewer-101','Blood Mage',22);
    // Current named-to-generic pair preserves both entries independently.
    await p.goForward({waitUntil:'commit'});await treeManual(currentGroupHash('Blood Mage'),'Gemling Legionnaire',15);
    await active('#classes-search-passives-link').press('Enter');await treeManual('#passive-export-viewer-101','Gemling Legionnaire',15);
    await query.fill('Chronomancer');await treeManual('#passive-export-viewer-101','Chronomancer',17);
    await p.goBack({waitUntil:'commit'});await treeManual(currentGroupHash('Blood Mage'),'Gemling Legionnaire',15);
    await treeFocus(active('#classes-search-passives-link'),'classes-search-passives-link');
    await p.goForward({waitUntil:'commit'});await treeManual('#passive-export-viewer-101','Chronomancer',17);
    // Reproduce the observed pointer case: actual ordinary page two selected
    // under a stale named hash, followed by a new named pointer destination.
    await blood.press('Enter');await exactScope('Blood Mage');
    await query.fill('Chronomancer');await treeManual(currentGroupHash('Blood Mage'),'Chronomancer',17);
    await current.locator('[data-export-next]').press('Enter');await waitCount('11–17 of 17 matching passives.');
    await later.press('Enter');await current.locator('[data-export-detail] h3').waitFor();
    const pointerRows=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice));
    const pointerDepth=await p.evaluate(()=>history.length);
    await gemling.click();await exactScope('Gemling Legionnaire');
    assert.equal(await p.evaluate(()=>history.state?.rolloutArrival||null),null);
    assert.equal(await p.evaluate(()=>history.length),pointerDepth+1);
    const pointerBack=async()=>{
     await p.goBack({waitUntil:'commit'});await p.waitForURL('**/'+currentGroupHash('Blood Mage'));
     await waitCount('11–17 of 17 matching passives.');
     assert.equal(await query.inputValue(),'Chronomancer');assert.equal(await category.inputValue(),'ascendancy');
     assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice)),pointerRows);
     assert.equal(await later.getAttribute('aria-current'),'true');assert.equal(await current.locator('[data-export-detail] h3').innerText(),'Now and Again');
     assert.match(await current.locator('[data-export-detail]').innerText(),/Repeatable Spells have 20% chance to Repeat an additional time/);
     assert.equal(await current.locator('[data-export-prev]').isEnabled(),true);assert.equal(await current.locator('[data-export-next]').isDisabled(),true);
     await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101[open] > summary'));
     assert.ok(await summary.evaluate(el=>{const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return r.top>=edge-.5&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
    };
    await pointerBack();await p.goForward({waitUntil:'commit'});await exactScope('Gemling Legionnaire');await pointerBack();
    await p.goBack({waitUntil:'commit'});await exactLaterPage();

    // Modified native activation cannot own this tab's current-tree history.
    const beforeModified=await p.evaluate(()=>({hash:location.hash,depth:history.length,marker:history.state?.currentTreeVisit||null}));
    await p.evaluate(()=>document.addEventListener('click',e=>{window.__currentTreeModified={trusted:e.isTrusted,ctrl:e.ctrlKey,opener:e.target.closest('a')?.id};},{capture:true,once:true}));
    const closePopup=popup=>{if(popup!==p)popup.close().catch(()=>{});};c.on('page',closePopup);
    try{
     await blood.click({modifiers:['Control']});
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     assert.deepEqual(await p.evaluate(()=>window.__currentTreeModified),{trusted:true,ctrl:true,opener:'class-current-tree-cls-witch-blood-mage'});
     assert.deepEqual(await p.evaluate(()=>({hash:location.hash,depth:history.length,marker:history.state?.currentTreeVisit||null})),beforeModified);
    }finally{c.off('page',closePopup);for(const extra of c.pages())if(extra!==p)await extra.close().catch(()=>{});}
    // A reload has no authority to replay a stale document's manual snapshot.
    await blood.press('Enter');await exactScope('Blood Mage');
    await query.fill('Chronomancer');await treeManual(currentGroupHash('Blood Mage'),'Chronomancer',17);
    const preReload=await p.evaluate(()=>history.state?.currentTreeVisit);assert.ok(Number.isInteger(preReload?.id));
    await p.reload({waitUntil:'domcontentloaded'});await exactScope('Blood Mage');
    assert.notEqual(await p.evaluate(()=>performance.timeOrigin),preReload.document);
    assert.ok(await p.evaluate(()=>!history.state?.currentTreeVisit||history.state.currentTreeVisit.document!==performance.timeOrigin));
    assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
    // Closing the current viewer (or switching to archived data) removes the
    // positive snapshot boundary; ordinary class links still work.
    await summary.press('Enter');await p.waitForFunction(()=>!document.querySelector('#passive-export-viewer-101').open);
    const historyGemling=await openerFor('Gemling Legionnaire');await historyGemling.click();await exactScope('Gemling Legionnaire');
    assert.ok(await p.evaluate(()=>!history.state?.currentTreeVisit||history.state.currentTreeVisit.document!==performance.timeOrigin));
    // True owned scope can also depart to the generic viewer. The original
    // generic blank/all browse is independent of the exact scoped owner.
    const genericLink=active('#classes-search-passives-link');
    // Establish the ordinary blank/all browse explicitly, rather than assume
    // that browser form restoration after the earlier reload chose it.
    await genericLink.press('Enter');await p.waitForURL('**/#passive-export-viewer-101');
    await query.fill('');await category.selectOption('all');
    await waitCount('Search by name or effect, or browse all.');
    assert.equal(await current.locator('[data-export-choice]').count(),0);
    const browseAllButton=current.locator('[data-export-next]');
    assert.equal(await browseAllButton.innerText(),'Browse all');
    const browseDepth=await p.evaluate(()=>history.length);
    await browseAllButton.press('Enter');await waitCount('1–10 of 4909 matching passives.');
    assert.equal(await p.evaluate(()=>history.length),browseDepth);
    const genericBrowseIds=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(el=>el.dataset.exportChoice));
    await historyGemling.press('Enter');await exactScope('Gemling Legionnaire');
    const scopedGemlingRows=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice));
    const scopedDepth=await p.evaluate(()=>history.length);
    const scopedToGeneric=async()=>{
     await p.waitForURL('**/#passive-export-viewer-101');await waitCount('1–10 of 4909 matching passives.');
     assert.equal(await browseAllButton.innerText(),'Next results');
     assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(el=>el.dataset.exportChoice)),genericBrowseIds);
     assert.equal(await query.inputValue(),'');assert.equal(await category.inputValue(),'all');
     assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
     await p.waitForFunction(()=>document.activeElement===document.querySelector('#passive-export-viewer-101[open] > summary'));
    };
    const scopedGemlingBack=async()=>{
     await p.goBack({waitUntil:'commit'});await p.waitForURL('**/'+currentGroupHash('Gemling Legionnaire'));
     await waitCount('1–10 of 15 passives for Gemling Legionnaire.');
     assert.equal(await query.inputValue(),'Gemling Legionnaire');assert.equal(await category.inputValue(),'ascendancy');
     assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice)),scopedGemlingRows);
     assert.deepEqual(await current.locator('[data-export-choice] small').allTextContents(),Array(10).fill('Mercenary · Gemling Legionnaire'));
     assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
     await treeFocus(genericLink,'classes-search-passives-link');
    };
    await genericLink.press('Enter');await scopedToGeneric();
    assert.equal(await p.evaluate(()=>history.length),scopedDepth+1);
    await scopedGemlingBack();assert.equal(await p.evaluate(()=>history.length),scopedDepth+1);
    await p.goForward({waitUntil:'commit'});await scopedToGeneric();await scopedGemlingBack();
    assert.equal(await p.evaluate(()=>history.length),scopedDepth+1);
    // The ordinary Classes page can contain a genuinely edited current
    // viewer without a viewer hash. Back keeps that manual lookup; Forward
    // still opens the exact named default, even on repeated traversal.
    await go('page=classes');await p.waitForURL('**/#page=classes');
    if(!(await current.evaluate(el=>el.open)))await summary.press('Enter');
    await query.waitFor();await category.selectOption('ascendancy');
    await query.fill('Blood Mage');await waitCount('1–10 of 22 matching passives.');
    const ordinaryBlood=await openerFor('Blood Mage'),ordinaryDepth=await p.evaluate(()=>history.length);
    await ordinaryBlood.press('Enter');await exactScope('Blood Mage');
    assert.equal(await p.evaluate(()=>history.length),ordinaryDepth+1);
    assert.ok(Number.isInteger(await p.evaluate(()=>history.state?.currentTreeVisit?.id)));
    await query.fill('Gemling Legionnaire');await treeManual(currentGroupHash('Blood Mage'),'Gemling Legionnaire',15);
    await current.locator('[data-export-next]').press('Enter');await waitCount('11–15 of 15 matching passives.');
    const ordinaryRows=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice));
    assert.equal(ordinaryRows.length,5);
    const ordinarySelected=current.locator('[data-export-choice]').first(),ordinarySelectedId=await ordinarySelected.getAttribute('data-export-choice');
    await ordinarySelected.press('Enter');await current.locator('[data-export-detail] h3').waitFor();
    const ordinaryHeading=await current.locator('[data-export-detail] h3').innerText();
    const ordinaryGemlingBack=async()=>{
     await p.goBack({waitUntil:'commit'});await p.waitForURL('**/#page=classes');
     await waitCount('11–15 of 15 matching passives.');
     assert.equal(await query.inputValue(),'Gemling Legionnaire');assert.equal(await category.inputValue(),'ascendancy');
     assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice)),ordinaryRows);
     assert.equal(await current.locator('[data-export-choice="'+ordinarySelectedId+'"]').getAttribute('aria-current'),'true');
     assert.equal(await current.locator('[data-export-detail] h3').innerText(),ordinaryHeading);
     assert.equal(await current.locator('[data-export-prev]').isEnabled(),true);assert.equal(await current.locator('[data-export-next]').isDisabled(),true);
     await treeFocus(ordinaryBlood,'class-current-tree-cls-witch-blood-mage');
     assert.equal(await p.evaluate(()=>history.length),ordinaryDepth+1);
    };
    await ordinaryGemlingBack();
    await p.goForward({waitUntil:'commit'});await exactScope('Blood Mage');
    assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
    await ordinaryGemlingBack();
    // A genuine newer ordinary edit must win the next return from a named
    // default. This does not resurrect the former named-route manual edit.
    await query.fill('Chronomancer');await waitCount('1–10 of 17 matching passives.');
    const newerRows=await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice));
    await p.goForward({waitUntil:'commit'});await exactScope('Blood Mage');
    await p.goBack({waitUntil:'commit'});await treeManual('#page=classes','Chronomancer',17);
    assert.deepEqual(await current.locator('[data-export-choice]').evaluateAll(nodes=>nodes.map(n=>n.dataset.exportChoice)),newerRows);
    assert.equal(await current.locator('[data-export-detail]').isVisible(),false);
    await treeFocus(ordinaryBlood,'class-current-tree-cls-witch-blood-mage');
    assert.equal(await p.evaluate(()=>history.length),ordinaryDepth+1);
    // A closed current viewer cannot mint an ordinary Classes snapshot.
    await summary.press('Enter');await p.waitForFunction(()=>!document.querySelector('#passive-export-viewer-101').open);
    await ordinaryBlood.press('Enter');await exactScope('Blood Mage');
    assert.equal(await p.evaluate(()=>history.state?.currentTreeVisit||null),null);
    console.log('PASS',engine,width,'26 exact class bookmarks; Chronomancer17, Gemling15, Blood Mage18 not 22; native Back/Forward, independent generic and deliberate edits; adjacent current visits, newer edit wins, reload/closed/modified negatives; ordinary Classes repeated manual Back');
   }
   console.log('PASS',engine,width,'4 Pathfinder grants + exact Umbral variant, official sources and current scope, unchanged Acidic/base-Lich/preview routes');
   await c.close();
 } } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
