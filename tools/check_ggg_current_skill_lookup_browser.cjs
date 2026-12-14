const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const exe=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const records=require('../docs/poe2/data/gem-details-1.0.0.json').records;
const ids=Object.freeze([
 "p100-sk-electrocuting-arrow","p100-sk-escape-shot","p100-sk-lightning-arrow","p100-sk-poisonburst-arrow",
 "p100-sk-sniper-s-mark","p100-sk-spiral-volley","p100-sk-stormcaller-arrow","p100-sk-toxic-domain",
 "p100-sk-toxic-growth","p100-sk-vine-arrow","p100-sk-ancestral-warrior-totem","p100-sk-leap-slam",
 "p100-sk-shield-wall","p100-sk-sunder","p100-sk-volcanic-fissure","p100-sk-flame-breath",
 "p100-sk-furious-slam","p100-sk-lunar-assault","p100-sk-pounce","p100-sk-rampage",
 "p100-sk-rolling-magma","p100-sk-spell-totem","p100-sk-thunderstorm","p100-sk-volcano",
 "p100-sk-wing-blast","p100-sk-lightning-spear","p100-sk-twister","p100-sk-glacial-lance",
 "p100-sk-explosive-spear","p100-sk-whirlwind-lance","p100-sk-storm-lance","p100-sk-blood-hunt",
 "p100-sk-disengage","p100-sk-rake","p100-sk-thunderous-leap","p100-sk-wind-serpent-s-fury",
 "p100-sk-falling-thunder","p100-sk-flicker-strike","p100-sk-frozen-locus","p100-sk-hand-of-chayula",
 "p100-sk-gathering-storm","p100-sk-siphoning-strike","p100-sk-vaulting-impact",
 "p100-sk-whirling-assault","p100-sk-alchemist-s-boon","p100-sk-arctic-armour","p100-sk-barkskin"
]);
const probes={
 'p100-sk-ancestral-warrior-totem':[
  /Totem placement.*Placement only, not the socketed skill’s cost/,/0 Mana/,/mace-skill-changes/,
 ],
 'p100-sk-escape-shot':[/Added time, not total attack time/,/0\.4 s/,/0\.5 s/,/Ice Fragments.*60–245%/],
 'p100-sk-spell-totem':[/Per Power Charge consumed.*does not extend the damage bonus to Endurance Charges/,/20% more damage/],
 'p100-sk-flicker-strike':[/Reduced targeting distance after the first flicker/,/35% reduced/],
 'p100-sk-lightning-arrow':[/Higher value/],
 'p100-sk-explosive-spear':[/previously it used an increased modifier/],
 'p100-sk-toxic-domain':[/Toxic Pustule explosion.*Gem level 13.*89%/,/Gem level 20.*138%/,/52\.87–81\.67 Life\/s/],
 'p100-sk-volcano':[/Eruption.*Gem level 1.*2–6 Fire Damage/,/Projectile.*Gem level 20.*99–149 Fire Damage/,/Gem level 10.*1 additional/],
 'p100-sk-storm-lance':[/Frenzy-charged variant.*Gem level 5.*36% of attack damage/,/Detonation.*189–531% of attack damage/,/50%/],
 'p100-sk-barkskin':[/20% quality/,/15%/,/Energy Shield lost/],
 'p100-sk-sniper-s-mark':[/Normal or Magic enemy/,/Rare enemy/,/Unique enemy/],
 'p100-sk-alchemist-s-boon':[/Gem level 4.*0\.4 Flask charges\/s/,/Gem level 20.*0\.67 Flask charges\/s/,/20% quality.*0\.1 additional Flask charges\/s/],
};
const held=[
 ['p100-sk-tempest-flurry','Tempest Flurry'],
 ['p100-sk-stampede','Stampede'],['p100-sk-tornado','Tornado'],['p100-sk-wave-of-frost','Wave of Frost'],['p100-sk-wind-blast','Wind Blast'],
 ['p100-sk-bind-spectre','Bind Spectre'],['p100-sk-projected-mirage','Projected Mirage'],
 ['p100-sk-skeletal-arsonist','Skeletal Arsonist'],['p100-sk-convalescence','Convalescence'],['p100-sk-blink','Blink'],['p100-sk-lingering-illusion','Lingering Illusion'],
];
const profiles=ids.map(id=>[id,records[id]]);
A.equal(profiles.length,47);
A.equal(profiles.reduce((sum,[,r])=>sum+new Set(r.stats.map(s=>s.key)).size,0),81);
const format=(s,value)=>(Array.isArray(value)?value.join('–'):String(value))+
 (s.unit==='%'?'%':s.unit==='number'?'':' '+s.unit)+(s.modifier==='flat'||s.modifier==='base'?'':' '+s.modifier);
const ws=s=>s.replace(/\s+/g,' ').trim();
(async()=>{
 const b=await browser.launch({executablePath:exe});
 try{
  for(const width of (process.env.KOC_SKILL_WIDTHS||'390,1440').split(',').map(Number)){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'}); p.setDefaultTimeout(9000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const scope=p.getByRole('combobox',{name:'Record scope'}), category=p.getByRole('combobox',{name:'Patch category'});
   const query=p.locator('#search-global'), result=p.locator('#container-global');
   const record=id=>result.locator('[data-eid="'+id+'"]');
   await category.selectOption('Skills');
   let observations=0, former=0;
   const seen=new Set(), levelsControl=width===390;
   for(const [id,d] of profiles){
    await scope.selectOption('NUMERIC');
    await query.fill('1.0.0 '+d.entity);
    const row=record(id);
    await row.waitFor({state:'visible'});
    A.equal(await row.count(),1);
    A.equal(await row.evaluate(e=>e.classList.contains('open')),false,'new search should have a closed result');
    const toggle=row.locator('.toggle-label');
    if(levelsControl)await toggle.press('Enter');else await toggle.click();
    if(id==='p100-sk-shield-wall'||id==='p100-sk-sniper-s-mark'){
     const target=id==='p100-sk-shield-wall'?'Shield_Wall':'Snipers_Mark';
     A.equal(await row.locator('[data-skill-lookup] a').getAttribute('href'),'https://poe2db.tw/us/'+target);
    }
    const drawer=row.locator('details[data-gem-id="'+id+'"][data-gem-version="1.0.0"]');
    A.equal(await drawer.locator('summary').innerText(),'From the 1.0 patch notes (partial)');
    await drawer.locator('summary').press('Enter');
    await drawer.locator('table').waitFor();
    const content=drawer.locator('.gem-number-content');
    A.match(await content.innerText(),/Earlier patch numbers belong in Archive.*not full current gem properties/);
    A.equal(await row.locator('details[data-client-id],details[data-reviewed-properties]').count(),0,'not relabelled as a raw client observation');
    A.deepEqual(await drawer.getByRole('link',{name:/Read source/}).evaluateAll(ls=>ls.map(l=>l.href)),d.sources.map(a=>a.url));
    A.deepEqual(await drawer.locator('tbody tr').evaluateAll(trs=>trs.map(t=>[t.children[1].textContent.trim(),t.children[2].textContent.trim()])),
     d.stats.map(s=>[s.previous===null?(s.state==='newly_disclosed'?'Not established':'Not supplied'):format(s,s.previous),format(s,s.current)]),
     id+' exact former/current text and units');
    const states=await drawer.locator('tbody tr').evaluateAll(trs=>trs.map(t=>t.children[3].firstChild.textContent.trim()));
    for(const [n,s] of d.stats.entries()){
     const beginnings={changed:'Changed',unchanged:'Unchanged',newly_disclosed:'Newly disclosed',reworked:'Reworked'};
     A.ok(s.state==='changed'?/^(Changed|Higher value|Lower value|Higher range|Lower range)$/.test(states[n]):states[n].startsWith(beginnings[s.state]),id+' exact presentation of '+s.state);
    }
    for(const s of d.stats){
     A.equal(Object.hasOwn(s,'previous_source'),false,id+' former value must use the exact same GGG patch note, not invented archive attribution');
     if(s.level===null&&s.quality===null&&!s.condition)continue;
     const text=ws(await drawer.locator('tbody tr').nth(d.stats.indexOf(s)).locator('th').innerText());
     if(s.level!==null)A.ok(text.includes('Gem level '+s.level),id+' published level');
     if(s.quality!==null)A.ok(text.includes(s.quality+'% quality'),id+' explicit quality basis');
     if(s.condition)A.ok(text.includes(s.condition),id+' condition retained');
    }
    for(const re of probes[id]||[]){
     if(re.source.includes('skill-changes'))A.match((await drawer.getByRole('link',{name:/Read source/}).first().getAttribute('href')),re);
     else A.match(ws(await content.innerText()),re,id+' independent official-text scope');
    }
    if(id==='p100-sk-ancestral-warrior-totem')A.doesNotMatch(await content.innerText(),/6%|Thaumaturgy/);
    if(id==='p100-sk-flicker-strike'){
     A.doesNotMatch(await content.innerText(),/185%|285%|Additional strikes/);
     A.equal(d.stats.length,1);
    }
    if(id==='p100-sk-lightning-arrow'){
     A.deepEqual(d.stats.map(s=>[s.previous,s.current,s.state]),[[90,100,'changed']]);
     A.match(ws(await drawer.locator('tbody').innerText()),/90% 100% Higher value/);
    }
    if(id==='p100-sk-explosive-spear'){
     A.deepEqual(d.stats.filter(s=>s.level!==null).map(s=>[s.level,s.previous,s.current,s.state]),[[1,200,200,'unchanged'],[20,724,817,'changed']]);
     const ignite=d.stats.find(s=>s.key==='frenzy-charged-variant-ignite-magnitude');
     A.deepEqual([ignite.previous,ignite.current,ignite.modifier,ignite.state],[null,100,'more','reworked']);
    }
    if(levelsControl&&id==='p100-sk-volcano'){
     await drawer.getByRole('combobox',{name:'Published gem level'}).selectOption('10');
     A.match(ws(await drawer.locator('tbody').innerText()),/Additional Volcano limit.*Gem level 10.*1 additional/);
     A.equal(await drawer.locator('tbody tr').count(),1,'no interpolated eruption or projectile level 10');
    }
    observations+=d.stats.length; former+=d.stats.filter(s=>s.previous!==null).length;
    await scope.selectOption('ALL_NUMBERS');
    A.equal(await row.count(),1,'broad scope includes exactly the same current identity');
    seen.add(id);
   }
   for(const [id,name] of held){
    await scope.selectOption('NUMERIC'); await query.fill('1.0.0 '+name);
    A.equal(await record(id).count(),0,'no fabricated current numeric lookup for '+id);
   }
   await query.fill('0.5.0 Shield Wall');
   const archived=record('p050-sk-shield-wall');
   await archived.waitFor({state:'visible'});
   A.equal(await record('p100-sk-shield-wall').count(),0);
   await archived.locator('.toggle-label').press('Enter');
   A.equal(await archived.locator('[data-skill-lookup]').count(),0);
   const old=archived.locator('details[data-gem-version="0.5.0"]');
   await old.locator('summary').press('Enter');
   await old.locator('table').waitFor();
   A.match(await old.locator('table thead').innerText(),/In 0.5.0/);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page not horizontally overflowing');
   A.equal(seen.size,47); A.equal(observations,96); A.equal(former,57);
   console.log('PASS '+engine+' '+width+'px: 47 searchable official Skill/Spirit cards, 96 typed numeric observations, 57 sourced former values, both filters, 11 held negatives, exact archive control');
   await scope.selectOption('ALL_NUMBERS');await query.fill('Tornado Shot');
   const shot=record('sg-daa0f95c4f696aea');
   await shot.locator('.toggle-label').press('Enter');
   A.equal(await shot.locator('[data-skill-lookup] a').getAttribute('href'),'https://poe2db.tw/us/Tornado_Shot');
   A.equal(await shot.locator('[data-hotfix-9]').count(),1);
   const mirageHash='#p100-gemling-quality-projected-mirage';
   const checkQuality=async page=>{
    const quality=page.locator('.page-view.active .entry-row.open[data-eid="p100-gemling-quality-projected-mirage"]');
    const link=quality.locator('[data-skill-lookup] a');await link.waitFor();
    A.equal(await link.getAttribute('href'),'https://poe2db.tw/us/Projected_Mirage');
    A.match(await link.innerText(),/^Base skill: Projected Mirage/);
    A.match(ws(await quality.innerText()),/Find: Now Projected Mirage, Now has/);
    A.equal(await quality.locator('a[href*="Mirage%20Archer%2C%20now"]').count(),0);
   };
   await p.goto(base+mirageHash);
   await checkQuality(p);
   const cold=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   const pageErrors=[];cold.on('pageerror',e=>pageErrors.push(e.message));
   await cold.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   try{
    await cold.goto(base+mirageHash,{waitUntil:'domcontentloaded'});
    await checkQuality(cold);
    A.deepEqual(pageErrors,[]);
   }finally{await cold.close();}
   console.log('PASS '+engine+' '+width+'px: Projected Mirage exact base-skill link with patch evidence on warm and cold direct navigation');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
