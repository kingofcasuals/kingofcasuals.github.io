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
   const classLink=name=>roster.getByRole('link',{name:name+': checked 1.0 changes',exact:true});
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
   includes(await lichCard.locator('.asc-timeline .asc-step').last().innerText(),'UNTOUCHED');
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
   console.log('PASS',engine,width,'4 Pathfinder grants + exact Umbral variant, official sources and current scope, unchanged Acidic/base-Lich/preview routes');
   await c.close();
 } } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
