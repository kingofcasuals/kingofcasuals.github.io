'use strict';require('./check_named_upgrade_output.cjs');const assert=require('node:assert/strict');
const e=process.env.GUIDE_BROWSER||'chromium', { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const positives=require('../docs/poe2/data/item-launch-availability-11223.json');
const negatives={'unique:echo-of-kalandra:regular':{name:'Echo of Kalandra'},'unique:requiem:regular':{name:'Requiem'},'unique:sable-edge:regular':{name:'Sable Edge'}};
const named={"unique:goldshaper:regular":{"name":"Goldshaper","requirements":{"level":36,"str":65},"base":"Construct Hammer","lines":["25% chance for Slam Skills to create Jagged Ground.","125–150% increased Physical Damage.","Attacks gain 10–20% of Damage as Extra Physical Damage.","Attacks gain 10–20% of Damage as Extra Fire Damage.","+300 Armour.","+30–40% Fire Resistance.","40–50% increased Stun Buildup.","Inflicts Molten Gold on Hit if you Heavy Stunned a target in the past 10 seconds.","Unaffected by Ignite."],"links":["https://poe2db.tw/us/Goldshaper","https://exilenexus.com/poe2/uniques/goldshaper"]},"unique:gatecrasher:regular":{"name":"Gatecrasher","requirements":{"level":10,"str":13,"dex":13},"base":"Sturdy Crossbow","lines":["Grants Kinetic Overload.","Adds 1 to 41–52 Physical Damage.","7–14% increased Reload speed.","Loads 1–3 additional bolts.","+25% Block chance.","Physical Damage from Hits also contributes to Shock Chance."],"links":["https://poe2db.tw/us/Gatecrasher","https://exilenexus.com/poe2/uniques/gatecrasher"]},"unique:zalatl-s-ire:regular":{"name":"Zalatl's Ire","requirements":{"level":61,"str":69,"int":49},"base":"Condemned Talisman","lines":["Grants Stormhunt.","10–20% increased effect of Mark Skills.","Adds 1–7 to 931–1117 Lightning Damage.","11–18% increased Attack Speed.","Lightning damage from Hits contributes to Electrocution Buildup.","Skills treat Electrocuted targets as though Frozen.","Can consume Electrocution from targets as though it was Freeze.","100% of Damage with Werewolf and Ice Fragment Skills converted to Lightning."],"links":["https://poe2db.tw/us/Zalatls_Ire","https://exilenexus.com/poe2/uniques/zalatls-ire"]},"unique:caged-mammoth:regular":{"name":"Caged Mammoth","requirements":{"level":54,"str":67},"base":"Titan Mitts","lines":["80–110% increased Armour.","Adds 10 to 15 Physical Damage to Attacks.","Slam Aftershocks have a 10–20% chance to create Jagged Ground.","20–30% increased Glory generation.","Melee Skills have 25–75% reduced Detonation Time.","10% Surpassing chance for Slam Skills you use yourself to cause an Aftershock."],"links":["https://poe2db.tw/us/Caged_Mammoth","https://exilenexus.com/poe2/uniques/caged-mammoth"],"transformed":["15–20% more Global Evasion Rating and Energy Shield.","Attacks gain 10–20% of Damage as Extra Physical Damage.","Gain 3–5 Rage on Melee Hit.","50% less Rage effect.","Gain 15–25 Glory on reaching maximum Rage.","Lose all Rage on reaching maximum Rage."]}};
const ordinary={"base:construct-hammer:regular":{"name":"Construct Hammer"},"base:sturdy-crossbow:regular":{"name":"Sturdy Crossbow"},"base:condemned-talisman:regular":{"name":"Condemned Talisman"},"base:titan-mitts:regular":{"name":"Titan Mitts"},"base:sturdy-crossbow:runeforged":{"name":"Runeforged Sturdy Crossbow"},"unique:gatecrasher:runeforged":{"name":"Runeforged Gatecrasher"}};
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920])for(const [id,c] of Object.entries({...positives,...negatives,...named,...ordinary})){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errs=[];p.on('pageerror',x=>errs.push(x.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const panel=p.getByRole('region',{name:c.name+' item details',exact:true});
   if(positives[id]){
    const note=panel.locator('[data-official-launch-availability="11223"]');await note.waitFor();
    assert.equal(await note.count(),1);
    const msg=await note.innerText();
    const returned=['unique:gatecrasher:regular','unique:zalatl-s-ire:regular'].includes(id);
    const expected=id==='unique:thunderstep:regular'
     ? 'The 1.0.0c patch fixed the bug that prevented Thunderstep from dropping. GGG’s Dec. 15 update ↗'
     : returned
     ? 'GGG disabled this for the 1.0 launch; the 1.0.1 notes enabled it to drop. GGG’s Dec. 15 update ↗'
     : c.state==='held_out_no_date'
      ? 'Disabled. GGG hasn’t given a return date. GGG’s Dec. 15 update ↗'
      : 'GGG plans to bring this back. Its return hasn’t been confirmed yet. GGG’s Dec. 15 update ↗';
    assert.equal(msg,expected);
    if(id==='unique:gatecrasher:regular')assert.match(await panel.innerText(),/First availability unconfirmed/);
    if(returned)assert.match(msg,/1[.]0[.]1 notes enabled it to drop/);
    else assert.doesNotMatch(msg,/return is confirmed|can now drop|available now/i);
    assert.equal(await note.getByRole('link').getAttribute('href'),'https://pathofexile2.com/news/11223');
   }else{
    await panel.getByRole('heading',{name:c.name+' item details',exact:true}).waitFor();
    await p.waitForFunction(name=>[...document.querySelectorAll('[role="region"]')].some(r=>r.innerText.includes(name+' item details')&&!r.innerText.includes('Loading item details…')),c.name);
    assert.equal(await panel.locator('[data-official-launch-availability]').count(),0);
   }
   const echo=panel.locator('[data-echo-availability101]');
   if(id==='unique:echo-of-kalandra:regular'){
    await echo.waitFor();assert.equal(await echo.count(),1);
    assert.equal(await echo.innerText(),'Not obtainable yet. GGG hasn’t enabled this sword because of crashes. Wait for their availability announcement. GGG’s Dec. 24 update ↗');
    assert.equal(await echo.getByRole('link').getAttribute('href'),'https://www.reddit.com/r/PathOfExile2/comments/1yo2f7m/comment/19ul86r0e5p1h/');
   }else assert.equal(await echo.count(),0,id);
   if(named[id]){
   const section=panel.locator('[data-item-current-named101]');
   await section.waitFor();assert.equal(await section.count(),1,id);
   if(id==='unique:zalatl-s-ire:regular'){
    const announcement=panel.getByText('Announcement',{exact:true}).locator('+ dd');
    assert.equal(await announcement.innerText(),'GGG announced this Unique in 1.0. Read official source ↗');
    assert.equal(await announcement.getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Zalatl%27s%20Ire');
   }
   assert.equal(await section.getByRole('heading',{name:'1.0.1 item stats · community data',exact:true}).count(),1,id);
   assert.deepEqual(await section.locator('[data-item-named101-regular] li').allTextContents(),c.lines,id);
   const req=['Level '+c.requirements.level,...['str','dex','int'].filter(k=>k in c.requirements).map(k=>c.requirements[k]+' '+({str:'Str',dex:'Dex',int:'Int'})[k])].join(' · ');
   assert.ok((await section.innerText()).includes(c.base+' · Reported requirements: '+req),id);
   const links=await section.getByRole('link').evaluateAll(xs=>xs.map(a=>a.href));
   for(const url of c.links)assert.equal(links.filter(u=>u===url).length,1,id);

   const w=section.locator('[data-item-named101-base-weapon]');
   const baseExpected={
    'unique:goldshaper:regular':['10042','2072','Physical damage: 37–45 · Attack time: 0.769 s · Critical hit chance: 5% · Weapon range: 1.3 m','https://vaal.tools/uniques/goldshaper/'],
    'unique:gatecrasher:regular':['504','2234','Physical damage: 11–25 · Attack time: 0.69 s · Critical hit chance: 5% · Reload time: 0.75 s','https://vaal.tools/uniques/gatecrasher/'],
    'unique:zalatl-s-ire:regular':['493','2295','Physical damage: 63–106 · Attack time: 0.87 s · Critical hit chance: 9% · Weapon range: 1.2 m','https://vaal.tools/uniques/zalatl_s_ire/']
   }[id];
   if(baseExpected){
    assert.equal(await w.count(),1,id);
    assert.equal(await w.getAttribute('data-unique-id'),baseExpected[0],id);
    assert.equal(await w.getAttribute('data-base-id'),baseExpected[1],id);
    assert.equal(await w.getByRole('heading',{name:'Base weapon stats before quality and modifiers',exact:true}).count(),1,id);
    assert.equal(await w.locator('p').innerText(),baseExpected[2],id);
    assert.equal(await w.getByRole('link',{name:'Vaal Tools · regular base data ↗',exact:true}).getAttribute('href'),baseExpected[3],id);
    if(id==='unique:goldshaper:regular')assert.equal(await w.getByRole('link',{name:'PoE2DB · Construct Hammer base ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Construct_Hammer');
    else assert.equal(await w.getByRole('link',{name:'PoE2DB · Construct Hammer base ↗',exact:true}).count(),0,id);
   }else assert.equal(await w.count(),0,id);
   const transform=section.locator('[data-item-named101-transformed]');
   if(c.transformed){
    assert.deepEqual(await transform.locator('li').allTextContents(),c.transformed,id);
    assert.equal(await transform.getByRole('heading',{name:'Martial Artist · Way of the Stonefist',exact:true}).count(),1,id);
    assert.equal(await transform.getByRole('link',{name:'GGG passive tree ↗',exact:true}).getAttribute('href'),'https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json',id);
    assert.equal(await section.getByRole('link',{name:'Vaal Tools · regular data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/caged_mammoth_10041/',id);
    assert.match(await transform.innerText(),/while equipped[\s\S]*replace the regular ones/);
    assert.match(await section.innerText(),/137 base Armour before quality and modifiers/);
    assert.doesNotMatch(await section.innerText(),/295|296|345/);
   }else assert.equal(await transform.count(),0,id);
   if(id==='unique:gatecrasher:regular'){
    assert.equal(await section.getByText('Loads 1–3 additional bolts.',{exact:true}).count(),1,id);
    assert.doesNotMatch(await section.innerText(),/Level (4|1–20) Kinetic Overload|Loads an additional bolt|Loads 1 additional bolt(?:s)?\.|exact roll unconfirmed/);
   }
   const storm=section.locator('[data-item-named101-stormhunt]');
   const stormLink=section.locator('[data-item-named101-regular]').getByRole('link',{name:'Stormhunt',exact:true});
   if(id==='unique:zalatl-s-ire:regular'){
    assert.doesNotMatch(await section.innerText(),/Level (14|1–20) Stormhunt/);
    assert.equal(await storm.count(),1,id);
    assert.equal(await stormLink.count(),1,id);
    assert.equal(await stormLink.getAttribute('href'),'https://poe2db.tw/us/Stormhunt');
    assert.equal(await stormLink.getAttribute('target'),'_blank');
    assert.equal(await stormLink.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await storm.innerText(),"Channel and release with Perfect Timing to create a Stormshroud where you land. Miss the timing and Stormhunt goes on cooldown. Vaal Tools \u00b7 skill data \u2197");
    assert.equal(await storm.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/stormhunt/');
   }else{assert.equal(await storm.count(),0,id);assert.equal(await stormLink.count(),0,id);}
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }else{
    await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
    assert.equal(await panel.locator('[data-item-current-named101]').count(),0,id);
    assert.equal(await panel.locator('[data-item-named101-stormhunt], a[href="https://poe2db.tw/us/Stormhunt"]').count(),0,id);
    assert.equal(await panel.locator('[data-item-named101-base-weapon]').count(),0,id);
   }
   assert.deepEqual(errs,[]);
   console.log('PASS',e,width,id);
  }finally{await p.close();}
 } for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const reg='unique:snakebite:regular',up='unique:snakebite:runemastered',ordinary='base:spined-bracers:regular';
   await p.goto(base+'#items');const search=p.locator('#search-global');await search.fill('Snakebite');
   const buttons=p.locator('#item-catalogue-list button[data-item-id]');
   await buttons.first().waitFor();await p.waitForFunction(id=>document.querySelector('#item-catalogue-list button[data-item-id]')?.dataset.itemId===id,reg);
   const dream='unique:dreamer-s-benediction:regular',dreamUp='unique:dreamer-s-benediction:runemastered';
   for(const [query,expected] of [
    ['Snakebite gloves',[reg,up]],['unique Snakebite glove',[reg,up]],
    ['Runemastered Snakebite gloves',[up]],['Runemastered Snakebite',[up]],
    ['Dreamer’s Benediction gloves',[dream,dreamUp]],['Runemastered Dreamer’s Benediction gloves',[dreamUp]],
    ['Snakebite',[reg,up]]
   ]){
    await search.fill(query);
    await p.waitForFunction(ids=>JSON.stringify([...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].map(x=>x.dataset.itemId))===JSON.stringify(ids),expected);
    assert.deepEqual(await buttons.evaluateAll(es=>es.map(x=>x.dataset.itemId)),expected,query);
   }
   // The exact standard item's defining effect is visible before Details; not inherited by its upgrade.
   const snakeCard=id=>p.locator('button[data-item-id='+JSON.stringify(id)+']').locator('..');
   const snakeHint=snakeCard(reg).locator(':scope > [data-item-effect-hint]');
   await snakeHint.waitFor();
   assert.equal(await snakeCard(reg).locator('button[data-item-id]').getAttribute('aria-expanded'),'false');
   assert.equal(await snakeHint.innerText(),'Targets can have +1 of your Poisons at once');
   assert.equal(await snakeHint.count(),1);
   assert.ok(await snakeHint.evaluate(el=>{const a=el.closest('article').getBoundingClientRect(),r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=a.left-1&&r.right<=a.right+1;}));
   assert.equal(await snakeCard(up).locator('[data-item-effect-hint]').count(),0);
   const link=p.locator('[data-named-upgrade-options] a[href="#item='+encodeURIComponent(up)+'"]');
   assert.equal(await link.count(),1);await link.click();
   const panel=p.getByRole('region',{name:'Runemastered Snakebite item details',exact:true}),section=panel.locator('[data-current-named-upgrade]');
   await section.waitFor();assert.equal(await section.count(),1);assert.equal(await section.locator('[data-outcome-id="FourGlovesDex5VerisiumUnique1"]').count(),1);
   assert.equal(await section.locator('[data-named-upgrade-hotfix]').count(),0);
   assert.doesNotMatch(await section.innerText(),/Runeforging should no longer duplicate|Hotfix 3/);
   for(const line of ['490 × Verisium',"1 × Vorana's Crest of the Scythe",'Evasion: 72','Runic Ward: 18','Base attribute requirements: 48 Dexterity','Reported equip level: 38'])assert.ok((await section.innerText()).includes(line),line);
   assert.equal(await section.getByRole('link',{name:'Game-file recipe ↗'}).getAttribute('href'),'https://vaal.tools/uniques/snakebite/');
   assert.equal(await panel.locator('figure[data-catalogue-art], [data-unique-verified-facts]').count(),0);
   assert.doesNotMatch(await section.innerText(),/Fists of Stone|chance to Poison|No 1[.]0 stats listed/);
   await p.goBack();await p.waitForFunction(()=>document.getElementById('search-global').value==='Snakebite');
   // Pointer Back stays exactly as before; only trusted keyboard activation owns the nested link.
   await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,up);
   assert.equal(await link.evaluate(a=>a===document.activeElement),false);
   // Both queries contain the same two cards. Require the committed query and a
   // fresh exact link, not just the unchanged list of IDs.
   const priorLink=await link.elementHandle();
   assert.ok(priorLink);
   await search.fill('Snakebite gloves');
   try{
    await p.waitForFunction(old=>!old.isConnected&&document.getElementById('search-global')?.value==='Snakebite gloves'&&
     lookupSearchState().itemCatalogueQuery==='Snakebite gloves',priorLink);
   }catch(error){
    console.error('Named upgrade query commit',e,width,await p.evaluate(()=>({hash:location.hash,input:document.getElementById('search-global')?.value,history:history.state,lookup:lookupSearchState()})));
    throw error;
   }finally{await priorLink.dispose();}
   await p.waitForFunction(ids=>JSON.stringify([...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].map(x=>x.dataset.itemId))===JSON.stringify(ids),[reg,up]);
   await link.focus();
   assert.equal(await link.evaluate(a=>a===document.activeElement),true);
   const before=await p.evaluate(()=>{
    const trace=[];
    window.__namedUpgradeKeyboardTrace=trace;
    for(const phase of ['capture','bubble'])for(const type of ['keydown','click'])
     document.addEventListener(type,event=>{
      const anchor=event.target.closest?.('[data-named-upgrade-options] a');
      if(!anchor||trace.length>=12)return;
      trace.push({phase,type,trusted:event.isTrusted,key:event.key,detail:event.detail,button:event.button,
       focused:document.activeElement===anchor,prevented:event.defaultPrevented,hash:location.hash,
       query:document.getElementById('search-global')?.value,href:anchor.hash});
     },{capture:phase==='capture'});
    return {y:scrollY,depth:history.length,lookup:lookupSearchState()};
   });
   assert.equal(before.lookup.itemCatalogueQuery,'Snakebite gloves');
   await p.keyboard.press('Enter');
   try{
    await section.waitFor();
    assert.equal(new URL(p.url()).hash,'#item='+encodeURIComponent(up));
    assert.equal(await search.inputValue(),'Snakebite gloves');
   }catch(error){
    console.error('Named upgrade keyboard arrival',e,width,await p.evaluate(()=>({hash:location.hash,input:document.getElementById('search-global')?.value,
     history:history.state,lookup:lookupSearchState(),trace:window.__namedUpgradeKeyboardTrace,focus:document.activeElement?.outerHTML?.slice(0,280)})));
    throw error;
   }
   // A pre-existing Forward entry may be replaced; one Back must still return directly to the origin.
   await p.goBack();
   await p.waitForFunction(href=>document.activeElement?.matches('[data-named-upgrade-options] a')&&document.activeElement.hash===href,'#item='+encodeURIComponent(up));
   assert.equal(await search.inputValue(),'Snakebite gloves');
   assert.deepEqual(await buttons.evaluateAll(es=>es.map(x=>x.dataset.itemId)),[reg,up]);
   // A wrapped inline link's enclosing rectangle can include whitespace between
   // lines. Test every actual nonempty rendered text fragment, not that void.
   const geometry=await link.evaluate(a=>{
    const check=r=>{
     const x=r.left+r.width/2,y=r.top+r.height/2,target=document.elementFromPoint(x,y);
     return {rect:r.toJSON(),inViewport:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1,
      hit:a.contains(target),target:target?.outerHTML?.slice(0,260)};
    };
    return {focused:a===document.activeElement,viewport:[innerWidth,innerHeight],scrollY,
     union:check(a.getBoundingClientRect()),fragments:[...a.getClientRects()].filter(r=>r.width>0&&r.height>0).map(check),
     stickyTop:Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
      .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom))};
   });
   assert.ok(geometry.focused&&geometry.fragments.length>0&&geometry.fragments.every(r=>r.inViewport&&r.hit),
    'exact keyboard Back link fragments must all be visible and hittable: '+JSON.stringify({width,before,geometry}));
   assert.ok(Math.abs(await p.evaluate(()=>scrollY)-before.y)<=96,'keyboard Back retains opener position');
   await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>document.activeElement?.dataset.itemId),reg,'next native Tab stays on standard card');
   await p.goForward();await section.waitFor();
   await p.goBack();await p.waitForFunction(href=>document.activeElement?.matches('[data-named-upgrade-options] a')&&document.activeElement.hash===href,'#item='+encodeURIComponent(up));
   // A pointer traversal of this same route must not reuse the earlier keyboard receipt.
   await link.click();await section.waitFor();await p.goBack();
   await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,up);
   assert.equal(await search.inputValue(),'Snakebite gloves');
   await search.fill('Runemastered Snakebite');await p.waitForFunction(id=>document.querySelector('#item-catalogue-list button[data-item-id]')?.dataset.itemId===id,up);
   await p.goto(base+'?named-upgrade-cold=1#item='+encodeURIComponent(up));await section.waitFor();
   assert.equal(await search.inputValue(),'');
   assert.equal(await panel.locator('[data-current-named-upgrade]').count(),1);
   await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,up);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.goto(base+'#item='+encodeURIComponent(ordinary));const normal=p.getByRole('region',{name:'Spined Bracers item details',exact:true});await normal.waitFor();
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},ordinary);
   assert.equal(await normal.locator('[data-current-named-upgrade]').count(),0);assert.equal(await normal.locator('[data-named-upgrade-options]').count(),0);
   assert.equal(await normal.locator('[data-named-upgrade-hotfix]').count(),0);
   assert.equal(await snakeCard(ordinary).locator('[data-item-effect-hint]').count(),0);
   await p.goto(base+'#item='+encodeURIComponent(reg));
   const standard=p.getByRole('region',{name:'Snakebite item details',exact:true});
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},reg);
   assert.equal(await standard.locator('[data-named-upgrade-hotfix]').count(),0);
   assert.equal(await snakeHint.innerText(),'Targets can have +1 of your Poisons at once');
   assert.match(await standard.innerText(),/Targets can be affected by \+1 of your Poisons at the same time/);
   // Former name resolves only to the canonical standard owner; upgrade remains distinct.
   await p.goto(base+'#items');await search.fill("Aerisvane's Wings");
   const pledge='unique:pledge-of-absolution:regular',pledgeUp='unique:pledge-of-absolution:runemastered';
   await p.waitForFunction(id=>[...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].some(x=>x.dataset.itemId===id),pledge);
   assert.equal(await p.locator('button[data-item-id="unique:aerisvane-s-wings:regular"],button[data-item-id="unique:aerisvane-s-wings:runemastered"]').count(),0);
   const pledgeLink=p.locator('[data-named-upgrade-options] a[href="#item='+encodeURIComponent(pledgeUp)+'"]');
   assert.equal(await pledgeLink.count(),1);await pledgeLink.click();
   const pledgePanel=p.getByRole('region',{name:'Runemastered Pledge of Absolution item details',exact:true});
   await pledgePanel.locator('[data-current-named-upgrade]').waitFor();
   assert.equal(await pledgePanel.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Pledge_of_Absolution');
   assert.equal(await pledgePanel.getByRole('link',{name:'Game-file recipe ↗'}).getAttribute('href'),'https://vaal.tools/uniques/pledge_of_absolution/');
   await p.goto(base+'#item='+encodeURIComponent('base:burnished-gauntlets:regular'));
   const plainPledge=p.getByRole('region',{name:'Burnished Gauntlets item details',exact:true});
   await plainPledge.waitFor();
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},'base:burnished-gauntlets:regular');
   assert.equal(await plainPledge.locator('[data-current-named-upgrade],[data-named-upgrade-options]').count(),0);
   // Exact representative multi-outcome, chained weapon, accessory and armour routes.
   for(const [id,name,outcomes,expected] of [
    ['unique:pledge-of-absolution:runemastered','Runemastered Pledge of Absolution',['FourGlovesStrDex5VerisiumUnique1'],['230 × Verisium',"1 × Medved's Crest of the Circle",'Armour: 36','Evasion: 33','Runic Ward: 58','Base attribute requirements: 36 Strength, 36 Dexterity','Reported equip level: 52']],
    ['unique:dreamer-s-benediction:runemastered',"Runemastered Dreamer's Benediction",['FourGlovesDexInt3VerisiumUnique2'],['1000 × Verisium',"1 × Uhtred's Crest of the Chalice",'Evasion: 6','Energy Shield: 2','Runic Ward: 98','Base attribute requirements: 34 Dexterity, 34 Intelligence']],
    ['unique:quill-rain:runeforged','Runeforged Quill Rain',['FourBowVerisium2a','FourBowVerisium2b'],['Base weapon damage: 30–56','Upgrade from Runeforged Quill Rain','Base weapon damage: 44–81']],
    ['unique:agnar:runemastered','Runemastered Agnar',['FourTwoHandSwordVerisium3a','FourTwoHandSwordVerisium3b','FourTwoHandSwordVerisium3c','FourTwoHandSwordVerisium3d'],['All of this weapon’s base damage is Cold.','Fangs of Agnar inflicts Bleeding.']],
    ['unique:the-unleashed:runemastered','Runemastered The Unleashed',['FourBodyStrInt11VerisiumUnique1','FourBodyStrInt11VerisiumUnique2','FourBodyStrInt11VerisiumUnique3'],['30–50% increased effect of Arcane Surge on you','10–15% increased Energy Shield Recharge Rate']],
    ['unique:eventide-petals:runemastered','Runemastered Eventide Petals',['FourAmuletUnique1VerisiumUnique1','FourAmuletUnique1VerisiumUnique2','FourAmuletUnique1VerisiumUnique3'],['+2–3% to Maximum Cold Resistance','+1–2 to Level of all Cold Skills','15–20% increased maximum Runic Ward']],
    ['unique:waistgate:runemastered','Runemastered Waistgate',['FourBelt9VerisiumUnique1','FourBelt9VerisiumUnique2','FourBelt9VerisiumUnique3','FourBelt9VerisiumUnique4'],['25 × Exceptional Verisium','Runic Ward recovery can Overflow maximum Runic Ward','Flasks gain 0.5–1 charges per Second']]
   ]){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true}),section=panel.locator('[data-current-named-upgrade]');
    await section.waitFor();assert.deepEqual(await section.locator('[data-outcome-id]').evaluateAll(es=>es.map(x=>x.dataset.outcomeId)),outcomes,id);
    for(const line of expected)assert.ok((await section.innerText()).includes(line),id+': '+line);
    assert.equal(await section.locator('[data-named-upgrade-hotfix]').count(),0,id);
    assert.doesNotMatch(await section.innerText(),/Runeforging should no longer duplicate|Hotfix 3/);
    assert.doesNotMatch(await section.innerText(),/Weapon Implicit Hidden|granted_skill_level|No 1[.]0 stats listed/);
    assert.equal(await panel.locator('figure[data-catalogue-art]').count(),0);
    if(id==='unique:dreamer-s-benediction:runemastered'){
     assert.equal(await panel.locator('[data-current-item-reference]').count(),0,id+' regular grant is not upgrade evidence');
     assert.equal(await panel.locator('a[href="https://vaal.tools/skills/chayula_s_grasp/"]').count(),0,id);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }
   // Exact current output values, not the ordinary base or final Unique block.
   for(const [id,name,expected] of [
    ['unique:eyes-of-the-runefather:runemastered','Runemastered Eyes of the Runefather',[26,25,20]],
    ['unique:svalinn:runemastered','Runemastered Svalinn',[26,26,26,26]],
    ['unique:bloodbarrier:runemastered','Runemastered Bloodbarrier',[20]],
    ['unique:aegis-aurora:runemastered','Runemastered Aegis Aurora',[null]],
    ['unique:stalwart-ode:runemastered','Runemastered Stalwart Ode',[null]]
   ]){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true}),section=panel.locator('[data-current-named-upgrade]');
    await section.waitFor();const options=section.locator('[data-outcome-id]');
    assert.equal(await options.count(),expected.length,id);
    for(let i=0;i<expected.length;i++){
     const value=options.nth(i).locator('[data-named-upgrade-base-block]');
     assert.equal(await value.count(),expected[i]===null?0:1,id);
     if(expected[i]!==null)assert.equal(await value.textContent(),'Base chance to block: '+expected[i]+'%',id);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }
   for(const [id,name] of [['unique:svalinn:regular','Svalinn'],['base:crucible-tower-shield:regular','Crucible Tower Shield']]){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true});await panel.waitFor();
    await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
    assert.equal(await panel.locator('[data-named-upgrade-base-block]').count(),0,id);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',e,width,'exact Snakebite upgrade group and ordinary control');
 }finally{await p.close();}
 } await require('./check_standard_upgrade_art_reference.cjs')(b,base); }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
