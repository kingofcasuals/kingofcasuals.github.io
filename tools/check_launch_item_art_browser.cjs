'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Sanguine Iron','Sanguine_Iron'],['Sovereign Iron','Sovereign_Iron'],['Crimson Copper','Crimson_Copper'],
 ['Incurable Hide','Incurable_Hide'],['Undying Hide','Undying_Hide'],['Crimson Leather','Crimson_Leather'],
 ['Auric Gold','Auric_Gold'],['Eternal Gold','Eternal_Gold'],['Crimson Silver','Crimson_Silver'],
 ['Raw Bloodstone','Raw_Bloodstone'],['Bloodvial of Sevira','Bloodvial_of_Sevira'],['Mark of Silas','Mark_of_Silas'],
 ["Sevira's First Signet",'Seviras_First_Signet'],["Sevira's Second Signet",'Seviras_Second_Signet'],["Sevira's Third Signet",'Seviras_Third_Signet']
].map(([name,page],i)=>[name,page,(i<12?'currency:':'fragment:')+name.toLowerCase().replace(/[ ']/g,'-')+':regular']);
cases.push(...[["Lesser Life Flask","Lesser_Life_Flask","flask:lesser-life-flask:regular"],["Medium Life Flask","Medium_Life_Flask","flask:medium-life-flask:regular"],["Greater Life Flask","Greater_Life_Flask","flask:greater-life-flask:regular"],["Grand Life Flask","Grand_Life_Flask","flask:grand-life-flask:regular"],["Giant Life Flask","Giant_Life_Flask","flask:giant-life-flask:regular"],["Colossal Life Flask","Colossal_Life_Flask","flask:colossal-life-flask:regular"],["Gargantuan Life Flask","Gargantuan_Life_Flask","flask:gargantuan-life-flask:regular"],["Transcendent Life Flask","Transcendent_Life_Flask","flask:transcendent-life-flask:regular"],["Ultimate Life Flask","Ultimate_Life_Flask","flask:ultimate-life-flask:regular"],["Lesser Mana Flask","Lesser_Mana_Flask","flask:lesser-mana-flask:regular"],["Medium Mana Flask","Medium_Mana_Flask","flask:medium-mana-flask:regular"],["Greater Mana Flask","Greater_Mana_Flask","flask:greater-mana-flask:regular"],["Grand Mana Flask","Grand_Mana_Flask","flask:grand-mana-flask:regular"],["Giant Mana Flask","Giant_Mana_Flask","flask:giant-mana-flask:regular"],["Colossal Mana Flask","Colossal_Mana_Flask","flask:colossal-mana-flask:regular"],["Gargantuan Mana Flask","Gargantuan_Mana_Flask","flask:gargantuan-mana-flask:regular"],["Transcendent Mana Flask","Transcendent_Mana_Flask","flask:transcendent-mana-flask:regular"],["Ultimate Mana Flask","Ultimate_Mana_Flask","flask:ultimate-mana-flask:regular"],["Anemic Flask","Anemic_Flask","flask:anemic-flask:regular"]]);
const inlineFlasks=new Set(["flask:lesser-life-flask:regular","flask:medium-life-flask:regular","flask:greater-life-flask:regular","flask:grand-life-flask:regular","flask:giant-life-flask:regular","flask:colossal-life-flask:regular","flask:gargantuan-life-flask:regular","flask:transcendent-life-flask:regular","flask:ultimate-life-flask:regular","flask:lesser-mana-flask:regular","flask:medium-mana-flask:regular","flask:greater-mana-flask:regular","flask:grand-mana-flask:regular","flask:giant-mana-flask:regular","flask:colossal-mana-flask:regular","flask:gargantuan-mana-flask:regular","flask:transcendent-mana-flask:regular"]);
// Exact newly mapped current currencies, fragments and flasks; Crimson historical cards stay link-only.
for(const id of ["currency:auric-gold:regular","currency:bloodvial-of-sevira:regular","currency:eternal-gold:regular","currency:incurable-hide:regular","currency:mark-of-silas:regular","currency:raw-bloodstone:regular","currency:sanguine-iron:regular","currency:sovereign-iron:regular","currency:undying-hide:regular","flask:anemic-flask:regular","flask:ultimate-mana-flask:regular","fragment:sevira-s-first-signet:regular","fragment:sevira-s-second-signet:regular","fragment:sevira-s-third-signet:regular"])inlineFlasks.add(id);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const open=async(name,id)=>{
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    await panel.waitFor();
    return panel;
   };
   for(const [name,page,id] of cases){
    const panel=await open(name,id);
    if(inlineFlasks.has(id)){
     const fallback=panel.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/);
     await fallback.waitFor();
     const exact=panel.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     await exact.waitFor();
     const href='https://poe2db.tw/us/'+page;
     assert.equal(await exact.getAttribute('href'),href,id);
     assert.equal(await panel.locator('a[href="'+href+'"]').count(),1,id);
     assert.equal(await panel.locator('[data-item-icon-links], .item-catalogue-art img').count(),0,id);
     await exact.focus();
     assert.equal(await exact.evaluate(el=>el===document.activeElement),true,id+' keyboard focus');
     continue;
    }
    const art=panel.locator('[data-item-icon-links]');
    const label=id.startsWith('unique:')?'View '+name+' on PoE2DB ↗':name+' artwork on PoE2DB';
    const link=art.getByRole('link',{name:label,exact:true});
    await link.waitFor();
    const href='https://poe2db.tw/us/'+page;
    assert.equal(await link.getAttribute('href'),href,name);
    assert.equal(await panel.locator('a[href="'+href+'"]').count(),1,name+' duplicated');
    assert.match(await art.innerText(),/Artwork: Grinding Gear Games/,name);
    assert.equal(await art.locator('img').count(),0,name);
    await link.focus();
    assert.equal(await link.evaluate(el=>el===document.activeElement),true,name+' keyboard focus');
   }
   // Exact 1.0.1 utility values and exact approved artwork fallback must render in native engines.
   for(const [name,id,slug,page,official,expected] of [
    ['Bat Idol','socketable:bat-idol:regular','bat_idol','Bat_Idol','New Hunting Grounds reward',[
     /Requires level 50 · Limit 1/, /Boots: While moving, leave Blood Ground.*25% of your maximum Life per second as Physical Damage/,
     /Bonded · Boots: Regenerate 2% of maximum Life per second while Sprinting/, /Sceptre: Minions leech 8% of Physical Attack Damage as Life/,
     /Bonded · Sceptre: When your minions leech Life from Hits, you also leech 25% of that amount/]],
    ['Essence of the Sanguar','crafting:essence-of-the-sanguar:regular','essence_of_the_sanguar','Essence_of_the_Sanguar','New Sanguar-exclusive Essence',[
     /Removes a random modifier from a Rare Staff or Wand and guarantees a new modifier/, /Empowered Spells inflict Corrupted Blood on Hit equal to 20–30% of damage dealt/, /Maximum stack size: 10/]],
    ['Bloodbound Essence','crafting:bloodbound-essence:regular','bloodbound_essence','Bloodbound_Essence','New Sanguar-exclusive Essence',[
     /Removes a random modifier from a Rare martial weapon and guarantees a new modifier/, /Critical Hits with this weapon inflict Corrupted Blood on Hit equal to 21–27% of damage dealt/, /Maximum stack size: 10/]]
   ]){
    const panel=await open(name,id),utility=panel.locator('[data-item-current-utility101]');
    await utility.waitFor();
    assert.equal(await utility.count(),1,id);
    assert.equal(await utility.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).count(),1,id);
    const text=await utility.innerText();
    for(const pattern of expected)assert.match(text,pattern,id);
    assert.doesNotMatch(text,id==='socketable:bat-idol:regular'?/Belt|Level 65|drop level/i:/Requires level|drop level|Elemental Damage|Guaranteed roll/i,id);
    for(const [label,href] of [['Vaal Tools · 1.0.1 item data ↗','https://vaal.tools/currency/'+slug+'/'],['PoE2DB · exact item ↗','https://poe2db.tw/us/'+page]]){
     const link=utility.getByRole('link',{name:label,exact:true});
     assert.equal(await link.count(),1,id);
     assert.equal(await link.getAttribute('href'),href,id);
     assert.equal(await link.getAttribute('target'),'_blank',id);
     assert.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
     await link.focus();assert.equal(await link.evaluate(el=>el===document.activeElement),true,id+' keyboard focus');
    }
    assert.equal(await utility.locator('a').count(),2,id);
    await panel.getByText(official,{exact:false}).first().waitFor();
    assert.ok(await panel.locator('a[href^="https://pathofexile2.com/community/post/24252"]').count(),id+' official new-item note');
    assert.equal(await panel.locator('[data-item-current-native101], [data-item-patch101]').count(),0,id);
    const fallback=panel.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/);
    await fallback.waitFor();
    assert.equal(await fallback.count(),1,id);
    assert.match(await fallback.innerText(),/Artwork matched to 1[.]0[.]1 item/);
    const artLink=panel.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    assert.equal(await artLink.getAttribute('href'),'https://poe2db.tw/us/'+page,id+' exact art source');
    assert.equal(await panel.locator('.item-catalogue-art img, .item-catalogue-art iframe').count(),0,id);
   }
   for(const [name,id] of [['Essence of the Breach','crafting:essence-of-the-breach:regular'],['Celestial Alloy','crafting:celestial-alloy:regular'],['Primate Idol','socketable:primate-idol:regular']]){
    const panel=await open(name,id);
    await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
    assert.equal(await panel.locator('[data-item-current-utility101]').count(),0,id+' no new item effects on older sibling');
    assert.equal(await panel.locator('a[href^="https://vaal.tools/currency/bat_idol"],a[href^="https://vaal.tools/currency/essence_of_the_sanguar"],a[href^="https://vaal.tools/currency/bloodbound_essence"]').count(),0,id);
   }
   for(const [name,slug,id] of [
    ['Gatecrasher','Gatecrasher','unique:gatecrasher:regular'],
    ["Zalatl's Ire",'Zalatls_Ire','unique:zalatl-s-ire:regular'],
   ]){
    const panel=await open(name,id);
    const named=panel.locator('a[data-item-card-reference][href="https://poe2db.tw/us/'+slug+'"]');
    await named.waitFor();
    assert.equal(await named.count(),1,id+' exact named page');
    const phase=panel.locator('[data-official-launch-availability="11223"]');
    assert.equal(await phase.locator('a[href="https://pathofexile2.com/news/11223"]').count(),1,id+' published statement, not artwork');
    const art=panel.locator('.item-catalogue-art');
    const fallback=art.getByText(/Artwork matched to 1[.]0[.]1 item · .*Grinding Gear Games/);
    await fallback.waitFor();
    assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+slug,id+' exact artwork source');
    assert.equal(await panel.locator('[data-item-icon-links], .item-catalogue-art img, .item-catalogue-art iframe, a[href*="2hcrossbow03"]').count(),0,id+' no generic or failed image');
   }
   {
    const panel=await open('Goldshaper','unique:goldshaper:regular');
    const source=panel.locator('a[href="https://pathofexile2.com/community/post/24252"]');
    await source.waitFor();
    assert.equal(await source.count(),1);
    const update=source.locator('xpath=..');
    assert.equal(await update.evaluate(el=>el.tagName),'DD');
    assert.equal(await update.evaluate(el=>el.previousElementSibling?.textContent),'Documented change');
    assert.equal(await update.evaluate(el=>el.firstChild?.textContent.trim()),'Enabled to drop in 1.0.1.');
    assert.equal(await source.innerText(),'Read official source ↗');
    assert.equal(await source.getAttribute('target'),'_blank');
    assert.match(await source.getAttribute('rel'),/\bnoopener\b/);
    await panel.locator('[data-item-current-named101]').waitFor();
    assert.equal(await panel.locator('[data-current-item-reference]').count(),0);
    const fallback=panel.locator('.item-catalogue-art').getByText(/Artwork matched to 1[.]0[.]1 item · .*Grinding Gear Games/);
    await fallback.waitFor();
    assert.equal(await fallback.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Goldshaper');
    assert.equal(await panel.locator('[data-item-icon-links], .item-catalogue-art img, .item-catalogue-art iframe').count(),0);
   }
   for(const [name,id] of [["Prospero's Coin",'coin:prospero-s-coin:regular']]){
    const panel=await open(name,id);
    await panel.locator('dl').first().waitFor({state:'attached'});
    assert.equal(await panel.locator('[data-item-icon-links]').count(),0,name+' held art');
   }
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS:',engine,cases.length,'exact artwork links at phone and desktop widths; held coin and generic art excluded.');
})().catch(e=>{console.error(e);process.exitCode=1;});
