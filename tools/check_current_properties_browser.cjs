'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:width===320?640:width===390?844:1080},hasTouch:width<500,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const visit=async hash=>{await p.goto(base+'#'+hash,{waitUntil:'domcontentloaded'});};
  const open=async locator=>{const summary=locator.locator(':scope > summary');if(width<500)await summary.tap();else await summary.press('Enter');await p.waitForFunction(el=>el.open,await locator.elementHandle());};
  const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url());
  const photo=async(name,locator)=>{
   if(process.env.KOC_RECEIPT_DIR){
    await locator.scrollIntoViewIfNeeded();
    await p.screenshot({path:require('node:path').join(process.env.KOC_RECEIPT_DIR,engine+'-'+width+'-'+name+'.png')});
   }
  };
  try{
   const item=async(id,name)=>{
    await visit('item='+encodeURIComponent(id));
    const pane=p.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[aria-live=polite] dl').first().waitFor();
    return pane;
   };
   const viz=await item('socketable:soul-core-of-vizoma:regular','Soul Core of Vizoma');
   const stats=viz.locator('[data-reviewed-properties]');
   assert.match(await stats.innerText(),/From the 1.0 game files/);
   for(const [label,value] of [['Martial Weapon','+150 to Accuracy Rating'],['Wand or Staff','20% increased Critical Hit Chance for Spells']]){
    assert.equal(await stats.getByText(label,{exact:true}).locator('+ dd').innerText(),value);
   }
   assert.doesNotMatch(await stats.innerText(),/Bonded|1\.0\.0\.2/);await fit();await photo('slots',stats);
   const weak=await item('base:ornate-buckler:regular','Ornate Buckler');
   const ordinary=weak.getByRole('heading',{name:'From the 1.0 game files',exact:true}).locator('xpath=following-sibling::dl[1]');
   assert.match(await ordinary.innerText(),/20%/);
   assert.doesNotMatch(await ordinary.innerText(),/124|148|Evasion/);
   const variants=weak.getByRole('heading',{name:'1.0 item references',exact:true}).locator('xpath=following-sibling::dl[1]');
   assert.match(await variants.getByText(/124 Evasion/).innerText(),/77 Dexterity required/);
   assert.match(await variants.getByText(/148 Evasion/).innerText(),/91 Dexterity required/);
   const bow=await item('base:gemini-crossbow:regular','Gemini Crossbow');
   await bow.getByText(/^1\.1 s/).waitFor();
   assert.doesNotMatch(await bow.locator('[data-reviewed-properties]').innerText(),/reload|800|0\.8 s/i);
   const ring=await item('unique:grand-spectrum:regular','Grand Spectrum');
   const grand=ring.locator('[data-reviewed-properties]');
   assert.equal(await grand.getByText('Jewel limit',{exact:true}).locator('+ dd').innerText(),'3');
   const variantsInOrder=[
    ['Ruby variant','2% increased Maximum Life per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_ruby/'],
    ['Emerald variant','2% increased Spirit per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_emerald/'],
    ['Sapphire variant','+6% to all Elemental Resistances per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_sapphire/'],
   ];
   assert.deepEqual(await grand.locator('dt').evaluateAll(nodes=>nodes.filter(n=>n.textContent.endsWith(' variant')).map(n=>[
    n.textContent,n.nextElementSibling.firstChild.textContent.trim(),n.nextElementSibling.querySelector('a').href,
   ])),variantsInOrder);
   assert.doesNotMatch(await grand.innerText(),/\+4%|Required level/);
   const charm=await item('unique:arakaali-s-gift:regular',"Arakaali's Gift");
   assert.match(await charm.locator('[data-reviewed-properties]').innerText(),/Pragmatism[\s\S]*35% less damage over time while Poisoned/);
   await visit('page=p100');
   const notes=p.locator('#properties-1-0');await open(notes);
   assert.equal(await notes.locator(':scope > summary > span').first().innerText(),"Selected 1.0 changes by topic");
   const topicIntro=notes.locator(':scope > .roll-body > p').first();
   assert.equal(await topicIntro.innerText(),"For other GGG 1.0 entries, use Search patch changes above. Values at named levels apply to those levels only. Where GGG gives a span without levels, the endpoints are shown as published.");assert.ok(await topicIntro.isVisible());
   const bowLine=notes.locator('[data-ggg-line="886"]');
   await open(bowLine.locator('..').locator('..'));
   assert.match(await bowLine.innerText(),/Stormcaller Arrow.*110% at gem level 3 and 367% at 20/);
   assert.doesNotMatch(await p.locator('#pragmatism-charm-warning').innerText(),/Older copies keep/);
   await fit();await photo('official',bowLine);
   const trigger=notes.locator('[data-ggg-line="857"]');assert.equal(await trigger.count(),1);
   const triggerTopic=trigger.locator('..').locator('..'),triggerSummary=triggerTopic.locator(':scope > summary');
   assert.equal(await triggerSummary.innerText(),'Skills');assert.equal(await triggerTopic.getAttribute('open'),null);
   await open(triggerTopic);await trigger.waitFor({state:'visible'});
   assert.equal(await trigger.locator(':scope > p').first().innerText(),'Triggered components with a former 0 Mana cost — These now have no cost. Added costs do not apply to the triggered component.');
   assert.equal(await trigger.locator(':scope > p').nth(1).innerText(),'Affected components (55), alphabetical');
   const triggerList=trigger.locator(':scope > ul[aria-label="Affected triggered components (55), alphabetical"]');
   assert.equal(await triggerList.count(),1);assert.equal(await triggerList.isVisible(),true);
   assert.deepEqual(await triggerList.locator(':scope > li').evaluateAll(rows=>rows.map(n=>[
    n.querySelector(':scope > strong').textContent,n.querySelector(':scope > span').textContent.split(', ')
   ])),[["A–C:",["Armour Explosion","Blood Explosion","Bone Shrapnel Explosion","Brambleslam","Burning Inscription","Bursting Fen Toads","Caltrops","Charged Mark Support","Corrupted Cry","Coursing Current","Crash Lightning","Crater","Creeping Chill"]],["D–F:",["Dark Consequences","Deadly Resolve","Decompose","Electromagnetism","Elemental Discharge","Elemental Surge","Embrace The Fall","Empowered Sparks","Fan the Flames","Fiery Death","Fiery Reclamation","Flame Pillar","Fortifying Cry","Fragment Self"]],["G–L:",["Gale Force","Grim Resurrection","Grisly Pyre","Haemocrystals","Hailstorm","Ice Fragments","Iron Ward","Living Lightning"]],["M–R:",["Mana Flare","Meteor","Molten Shower","Plague Bearer","Plague Burst","Profane Decay","Quill Burst","Righteous Descent"]],["S–V:",["Shattering Spite","Skittering Stone","Soaring Midnight","Starborn Onslaught","Starfall","Static Shocks","Summon Wolf","Tawhoa's Vengeance","Twisted Pact","Valako's Charge","Volcanic Eruption","Volcanic Steps"]]]);
   assert.equal(await triggerList.locator('a,button,input,select,[tabindex]').count(),0);
   const triggerSource=triggerTopic.locator(':scope > a[href="https://pathofexile2.com/community/post/683#skill-changes"]');
   assert.equal(await triggerSource.count(),1);assert.equal(await triggerSource.isVisible(),true);
   assert.equal(await triggerSource.getAttribute('target'),'_blank');assert.equal(await triggerSource.getAttribute('rel'),'noopener noreferrer');
   await fit();
   if(width<500)await triggerSummary.tap();else await triggerSummary.press('Enter');
   await p.waitForFunction(el=>!el.open,await triggerTopic.elementHandle());
   assert.equal(await trigger.isVisible(),false);assert.equal(await notes.evaluate(el=>el.open),true);
   assert.equal(await bowLine.locator('..').locator('..').evaluate(el=>el.open),true);
   // This is the Spectre's Spark, not the Skill gem or an unnamed monster.
   assert.equal(await notes.locator('[data-ggg-line="1667"]').count(),0);
   for(const [view,scope] of [['p100','p100'],['search-roadmap','global']]){
    await visit('page='+view);
    const search=p.locator('#search-'+scope),results=p.locator('#container-'+scope);
    for(const query of ['Powered Zealot','flying enemies']){
     await search.fill('Spark');await results.locator('[data-eid="p100-sk-spark"]').waitFor();
     await search.fill(query);
     const result=results.locator('[data-eid="p100-mon-1-powered-zealot-spectre-spark"]');
     await results.locator('[data-eid="p100-sk-spark"]').waitFor({state:'detached'});await result.waitFor();
     assert.equal(await result.count(),1);
     await result.getByRole('button',{name:'Details for Powered Zealot Spectre',exact:true}).focus();await result.scrollIntoViewIfNeeded();await p.waitForFunction(el=>el.innerText.includes('flying enemies'),await result.elementHandle());await result.locator(".e-delta").waitFor();
     assert.equal((await result.locator('.e-cat').textContent()).trim(),'Monsters & QoL');
     assert.match(await result.locator('.e-delta').innerText(),/Powered Zealot Spectre.*hit flying enemies with Spark/);
     assert.equal(await result.locator('[data-reviewed-properties],[data-gem-id]').count(),0);await fit();
    }
    await search.fill('');
   }
   const leagueSearch=p.locator('#search-global');await leagueSearch.fill('League Pinnacle Boss Atlas Points');
   const leagueRow=p.locator('#page-search-roadmap.active #container-global [data-eid="p100-end-2"]');await leagueRow.waitFor();
   assert.equal(await leagueRow.count(),1);
   const leagueToggle=leagueRow.getByRole('button',{name:'Details for League Pinnacle Boss Atlas Points',exact:true});
   const leagueDelta=leagueRow.locator('.e-delta');
   assert.equal(await leagueToggle.count(),1);assert.equal(await leagueDelta.count(),1);
   // Like the preceding Spectre check, bring the exact virtualized row
   // into rendering before reading innerText, without activating Details.
   await leagueToggle.focus();await leagueRow.scrollIntoViewIfNeeded();
   const leagueMainRendered=({el,text})=>{
    if(!el?.isConnected||!el.matches('.e-delta'))return false;
    const row=el.closest('.entry-row[data-eid="p100-end-2"]');
    if(!row?.closest('#page-search-roadmap.active #container-global')||
       document.activeElement!==row.querySelector('.toggle-label'))return false;
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&el.getClientRects().length>0&&el.innerText===text;
   };
   await p.waitForFunction(leagueMainRendered,{el:await leagueDelta.elementHandle(),text:"Planning your Atlas points around league bosses? Budget three per clear, not six. Expedition is exempt. This change doesn’t list Expedition’s reward amount."});
   assert.equal(await leagueRow.locator('.e-delta').innerText(),"Planning your Atlas points around league bosses? Budget three per clear, not six. Expedition is exempt. This change doesn’t list Expedition’s reward amount.");
   const leagueRoute=await p.evaluate(()=>[location.hash,history.length]);
   await leagueToggle.press('Enter');
   const leagueDetail=leagueRow.locator('.entry-detail');await leagueDetail.waitFor({state:'visible'});
   assert.match(await leagueDetail.locator('.plain-take').innerText(),/6 → 3 points per boss defeat/);
   assert.ok((await leagueDetail.innerText()).includes("Expedition is exempt."));
   assert.equal((await leagueRow.innerText()).split("This change doesn’t list Expedition’s reward amount.").length,2,'the new unknown-amount cue appears once, not again in Details');
   const leagueSource=leagueDetail.getByRole('link',{name:'Source for this change ↗',exact:true});
   assert.equal(await leagueSource.getAttribute('href'),'https://poe2db.tw/us/Version_1.0.0');
   assert.equal(await leagueSource.getAttribute('target'),'_blank');assert.equal(await leagueSource.getAttribute('rel'),'noopener');
   await fit();await leagueToggle.press('Enter');await leagueDetail.waitFor({state:'hidden'});
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),leagueRoute);await leagueSearch.fill('');
   const ascSearch=p.locator('#search-global');
   const ascResult=(id)=>p.locator('#container-global a[href="#passive-node-101='+id+'"]');
   for(const [query,id,example] of [
    ['Master at Arms Passive Points',34463,/Grants 1 Passive Skill Point/],
    ['Knight Glorious Entrance',7040,/Duelist · Knight/],
    ["Assassin Prospero's Blade",1053,/Shadow · Assassin/],
    ['Infiltrator The Grand Heist',42151,/View 3 choices/]
   ]){
    await ascSearch.fill(query);
    const link=ascResult(id);
    await link.scrollIntoViewIfNeeded();
    assert.match(await link.locator('..').innerText(),example);
    assert.equal(await p.locator('#container-global .search-miss').count(),0);
   }
   await ascSearch.fill('Pathfinder Passive Skill Points');
   await ascResult(12183).scrollIntoViewIfNeeded();await ascResult(36676).scrollIntoViewIfNeeded();
   assert.equal(await p.locator('#container-global .asc-point').count(),2);
   await ascSearch.fill('Pathfinder Path Seeker');await ascResult(16433).scrollIntoViewIfNeeded();
   assert.equal(await ascResult(16433).count(),1);
   await ascSearch.fill('Pathfinder Path of the Sorceress');await ascResult(12795).scrollIntoViewIfNeeded();
   assert.match(await ascResult(12795).locator('..').innerText(),/Grants 4 Passive Skill Points/);
   await ascSearch.fill('Pathfinder Path of the Sorceress 1.0.1');await ascResult(12795).scrollIntoViewIfNeeded();
   assert.equal(await p.locator('#container-global a[href="#passive-node=12795"]').count(),0);
   await ascSearch.fill('Pathfinder Path Seeker 1.0.0');
   await p.locator('#container-global a[href="#passive-node=16433"]').scrollIntoViewIfNeeded();
   assert.equal(await ascResult(16433).count(),0);
   assert.equal(await p.locator('#container-global a[href="#passive-node=12795"]').count(),0);

   await fit();
   const entry=async id=>{
    await visit(id);const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    await row.waitFor();return row.locator('[data-reviewed-properties]');
   };
   const spark=await entry('p100-sk-spark');await open(spark);
   assert.match(await spark.innerText(),/From the 1.0 game files/);
   const cast=spark.locator('details').filter({hasText:'Base Mana cost by effect level'}).first();
   await open(cast);await cast.getByText('Lv 20 — 56',{exact:true}).waitFor();
   assert.doesNotMatch(await spark.innerText(),/in order|Metadata\/|1\.0\.0\.2/);await fit();await photo('spark',cast.getByText('Lv 20 — 56',{exact:true}));
   const support=await entry('p100-sup-11');await open(support);
   assert.match(await support.innerText(),/Projectile Acceleration .*Cost multiplier.*120%/);await fit();
   for(const id of ['p100-sup-10-eonyr-s-thunder','p100-checked-fireball'])assert.equal(await (await entry(id)).count(),0);
   await visit('cls-shadow');
   const shadow=p.locator('#cls-shadow [data-reviewed-properties]');await open(shadow);
   assert.match(await shadow.innerText(),/Base Dexterity.*11/);assert.doesNotMatch(await shadow.innerText(),/BaseMax|Life|Mana/);await fit();
   assert.deepEqual(errors,[]);console.log('PASS',engine,b.version(),width,'slots, held values, unique conditions, official endpoints, levels, support, reserved IDs, class, viewport');
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
