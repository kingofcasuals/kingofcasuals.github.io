const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
const cases=[{"id":"p100-sup-sys1-accelerated-growth-ii","entity":"Malignant Growth","before":{"name":"Accelerated Growth II","url":"https://poe2db.tw/us/Accelerated_Growth_II","kind":"catalog"},"after":{"name":"Malignant Growth","url":"https://poe2db.tw/us/Malignant_Growth","kind":"verified"},"retainedPatch":{"name":"Malignant Growth","url":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Accelerated%20Growth%20II%3A%20Has%20been%20renamed%20to%20Malignant%20Growth","kind":"patch"},"aliases":["Accelerated Growth II"]},{"id":"p100-sup-3-brutality-iii-brute-force","entity":"Brutality III → Pure Brutality","before":{"name":"Brutality III","url":"https://poe2db.tw/us/Brutality_III","kind":"history"},"after":{"name":"Pure Brutality","url":"https://poe2db.tw/us/Pure_Brutality","kind":"verified"},"retainedPatch":{"name":"Pure Brutality","url":"https://poe2db.tw/us/Version_1.0.0#:~:text=renamed%20to%20Pure%20Brutality","kind":"patch"},"aliases":["Brutality III","Pure Brutality"]},{"id":"p100-sup-11-projectile-acceleration-ii-phasing","entity":"Phasing","before":{"name":"Projectile Acceleration II","url":"https://poe2db.tw/us/Projectile_Acceleration_II","kind":"history"},"after":{"name":"Phasing","url":"https://poe2db.tw/us/Phasing","kind":"verified"},"retainedPatch":{"name":"Phasing","url":"https://poe2db.tw/us/Version_1.0.0#:~:text=Projectile%20Acceleration%20II%3A","kind":"patch"},"aliases":["Projectile Acceleration II → Phasing"]},{"id":"p100-sup-11-heavy-projectiles-i","entity":"Heavy Projectiles I","before":{"name":"Projectile Deceleration I","url":"https://poe2db.tw/us/Projectile_Deceleration_I","kind":"history"},"after":{"name":"Heavy Projectiles I","url":"https://poe2db.tw/us/Heavy_Projectiles_I","kind":"verified"},"retainedPatch":{"name":"Heavy Projectiles I","url":"https://poe2db.tw/us/Version_1.0.0#:~:text=Projectile%20Deceleration%20I%3A","kind":"patch"},"aliases":["Projectile Deceleration I → Heavy Projectiles I"]},{"id":"p100-sup-11-heavy-projectiles-ii","entity":"Heavy Projectiles II","before":{"name":"Projectile Deceleration II","url":"https://poe2db.tw/us/Projectile_Deceleration_II","kind":"history"},"after":{"name":"Heavy Projectiles II","url":"https://poe2db.tw/us/Heavy_Projectiles_II","kind":"verified"},"retainedPatch":{"name":"Heavy Projectiles II","url":"https://poe2db.tw/us/Version_1.0.0#:~:text=Projectile%20Deceleration%20II%3A","kind":"patch"},"aliases":["Projectile Deceleration II → Heavy Projectiles II"]},{"id":"p100-checked-nova-projectiles-ii-burst-nova","entity":"Nova Projectiles II → Burst Nova","before":{"name":"Nova Projectiles II","url":"https://poe2db.tw/us/Nova_Projectiles_II","kind":"history"},"after":{"name":"Burst Nova","url":"https://poe2db.tw/us/Burst_Nova","kind":"verified"},"retainedPatch":{"name":"Burst Nova","url":"https://poe2db.tw/us/Version_1.0.0#:~:text=renamed%20to%20Burst%20Nova","kind":"patch"},"aliases":["Nova Projectiles II","Burst Nova"]}];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(17000);
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   for(const [i,r] of cases.entries()){
    if(i===0)await p.goto(url+'#'+r.id,{waitUntil:'domcontentloaded'});
    else await p.evaluate(id=>{location.hash=id},r.id);
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+r.id+'"]');
    await row.waitFor();
    const refs=row.locator('.entity-refs').filter({hasText:'PoE2DB stats may not match this patch.'});
    const current=refs.getByRole('link',{name:r.after.name+' on PoE2DB',exact:true});
    await current.waitFor();assert.equal(await current.count(),1);
    assert.equal(await current.getAttribute('href'),r.after.url);
    assert.equal(await current.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await refs.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'),r.retainedPatch.url);
    assert.doesNotMatch(await row.innerText(),/Exact database link pending verification/);
    assert.equal(await row.locator('a[href="'+r.before.url+'"]').count(),0);
   }
   await p.evaluate(()=>{location.hash='p100-sup-rem-rapid-attacks-iii'});
   const held=p.locator('.page-view.active .entry-row.open[data-eid="p100-sup-rem-rapid-attacks-iii"]');
   await held.waitFor({state:'visible'});
   assert.doesNotMatch(await held.innerText(),/Exact database link pending verification|Patch links try to jump/);
   assert.match(await held.innerText(),/original English GGG 1\.0 notes contain both removal and rename lines/);
   assert.equal(await held.locator('.entity-refs a[href*="/community/post/683"]').count(),2);
   assert.equal(await held.locator('.entity-refs a[href*="poe2db.tw"]').count(),1);
   assert.equal(await held.locator('[data-support-art-reference] a').getAttribute('href'),'https://poe2db.tw/us/Frantic_Rapid_Attacks');
   assert.match(await held.locator('[data-support-art-reference]').innerText(),/Artwork: Grinding Gear Games.*Availability unclear/);
   for(const [suffix,slug] of [['i','Armour_Break'],['ii','Armour_Break_II'],['iii','Armour_Break_III']]){
    const id='p100-sup-rem-armour-break-'+suffix;
    await p.evaluate(id=>{location.hash=id},id);
    const retired=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const art=retired.locator('[data-support-art-reference]');
    const link=art.getByRole('link',{name:'Armour Break '+suffix.toUpperCase()+' artwork on PoE2DB'});
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
    assert.match(await art.innerText(),/Artwork: Grinding Gear Games.*Retired gem/);
    assert.equal(await retired.locator('[data-support-icon], figure.entry-art img').count(),0);
    await link.focus();assert.ok(await link.evaluate(el=>document.activeElement===el));
   }
   const socketCases=[
    ["p100-sup-12","Electrocute","Electrocute",2,"Lightning","Dexterity","electrocute"],
    ["p100-sup-new-shattering-parry","Shattering Parry","Shattering_Parry",1,"Physical","Dexterity","shattering_parry"],
    ["p100-sup-new-ancestral-advantage","Ancestral Advantage","Ancestral_Advantage",3,"Attack, Melee","Strength","ancestral_advantage"],
    ["p100-sup-new-calculated-traps","Calculated Traps","Calculated_Traps",4,"Trap","Intelligence"],
    ["p100-sup-new-chain-reaction","Chain Reaction","Chain_Reaction",3,"Trap","Dexterity"],
    ["p100-sup-new-cloud-of-vipers","Cloud Of Vipers","Cloud_Of_Vipers",3,"Spell, Attack, Trigger, AoE, Sustained, Physical, Duration, Repeatable","Dexterity"],
    ["p100-sup-new-dark-torture","Dark Torture","Dark_Torture",5,"Attack, Melee","Dexterity"],
    ["p100-sup-new-deatheater","Deatheater","Deatheater",4,"","Dexterity"],
    ["p100-sup-new-inner-rage","Inner Rage","Inner_Rage",5,"","Strength"],
    ["p100-sup-new-stunforged","Stunforged","Stunforged",1,"Attack, Melee, Strike","Strength"],
    ["p100-sup-new-wasting-hex","Wasting Hex","Wasting_Hex",3,"Spell, Trigger, Chaos, Duration, Curse","Intelligence"],
    ["p100-sup-renamed-mark-of-siphoning-i","Mark of Siphoning I","Mark_of_Siphoning_I",1,"Mark","Intelligence"]
   ];
   for(const [id,name,slug,tier,tags,attribute,currentSource] of socketCases){
    await p.evaluate(id=>{location.hash=id},id);
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const facts=row.locator('[data-support-socket-reference]');
    await facts.waitFor();
    assert.equal(await facts.count(),1);
    const fields=['Support tier '+tier];
    if(tags)fields.push('Tags: '+tags);
    if(attribute)fields.push('Socketing adds 5 '+attribute+' to your total Support Gem requirement');
    const ruleOnly=id==='p100-sup-new-wasting-hex';
    const label=ruleOnly?'PoE2DB socketing rule':'PoE2DB';
    assert.equal(await facts.innerText(),fields.join(' · ')+' · '+label+' ↗'+(currentSource?' · 1.0.0c data ↗':''),name);
    assert.equal(await facts.getByRole('link',{name:label,exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+(ruleOnly?'Support_Gem_Requirements':slug),name);
    if(currentSource)assert.equal(await facts.getByRole('link',{name:'1.0.0c data',exact:true}).getAttribute('href'),'https://vaal.tools/gems/'+currentSource+'/',name);
    assert.equal(await facts.getByRole('link').count(),currentSource?2:1,name);
    if(ruleOnly){
     const named='a[href="https://poe2db.tw/us/'+slug+'"]:not(figcaption a)';
     assert.equal(await row.locator(named).count(),1);
     assert.equal(await row.locator('[data-database-gem-note]').locator(named).count(),1);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
   }
   for(const id of ['p050-sup-mark-of-siphoning','p050-sup-mark-of-siphoning-ii','p100-sup-rem-rapid-attacks-iii','p100-sk-new-electrocution-trap','p100-sk-sys6-parry','p100-sk-sys4']){
    await p.evaluate(id=>{location.hash=id},id);
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    await row.waitFor();
    assert.equal(await row.locator('[data-support-socket-reference]').count(),0,id);
   }
   await p.goto(url+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const search=p.locator('#page-search-roadmap.active #search-global');
   await search.fill('Mark of Siphoning II');
   const markII=p.locator('.page-view.active .entry-row[data-eid="sg-b5d2cde138edf6d7"]');
   await markII.getByRole('button',{name:/\bDetails\b/}).press('Enter');
   assert.equal(await markII.locator('[data-support-socket-reference]').count(),0);
   await search.fill('Mark of Siphoning');
   const markI=p.locator('.page-view.active .entry-row[data-eid="p100-sup-renamed-mark-of-siphoning-i"]');
   await markI.getByRole('button',{name:/\bDetails\b/}).press('Enter');
   await markI.locator('[data-support-socket-reference]').waitFor();
   console.log('PASS',engine,width,'six exact renamed cards, exact named patch sources, version warning, Rapid Attacks hold'); await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
