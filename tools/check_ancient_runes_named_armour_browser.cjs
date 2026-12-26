'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  let p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async id=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const q=p.locator('[id="item-panel-'+id+'"]');await q.waitFor();
   await q.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return q;
  };
  for(const [id,name,normal,bonded] of [
    ['socketable:ancient-rune-of-extraction:regular','Ancient Rune of Extraction',/30% Surpassing chance to extract an additional Impale/,/Break 30% increased Armour/],
    ['socketable:ancient-rune-of-blades:regular','Ancient Rune of Blades',/20% reduced Movement Speed Penalty while Readied/,/10% chance to be Echoed/],
    ['socketable:ancient-rune-of-mechanism:regular','Ancient Rune of Mechanism',/15% Surpassing chance to Rearm/,/20% increased Impale Magnitude/],
    ['socketable:warding-rune-of-bodyguards:regular','Warding Rune of Bodyguards',/Minions in your Presence have Onslaught while you are on Low Runic Ward/,/Unlucky if your Runic Ward has been damaged Recently/],
    ['currency:masterwork-rune:regular','Masterwork Rune',/Upgrades a tiered Rune that is already in an Augment Socket/,null]
   ]){
   const q=await open(id), rows=q.locator('[data-reviewed-properties]');
   assert.match(await rows.innerText(),normal,name);
   if(bonded)assert.match(await rows.innerText(),bonded,name);
   else assert.doesNotMatch(await rows.innerText(),/Bonded|persistent|Equipment/);
   assert.equal(await q.locator('[data-item-official-changes],[data-perfect-vision-removal]').count(),0,name);
   const links=await q.locator('a').evaluateAll(a=>a.map(x=>x.href));
   assert.ok(links.includes('https://poe2db.tw/us/'+name.replaceAll(' ','_')),name);
  }
  const assertCurrentBase=async(q,id,uniqueId,baseId,values,urls,labels=['Armour','Evasion Rating','Energy Shield'],title='1.0.1 base defences',provider='Path of Muffins')=>{
   const stats=q.locator('[data-current-regular-armour-base101="1.0.1"]');
   await stats.waitFor();
   assert.equal(await stats.count(),1,id);
   assert.equal(await stats.getAttribute('data-unique-id'),String(uniqueId),id);
   assert.equal(await stats.getAttribute('data-base-id'),String(baseId),id);
   assert.equal(await stats.locator('h4').innerText(),title,id);
   assert.equal(await stats.locator(':scope > p').first().innerText(),'Before quality and modifiers.',id);
   assert.deepEqual(await stats.locator('dt').allTextContents(),labels,id);
   assert.deepEqual(await stats.locator('dd').allTextContents(),values,id);
   assert.deepEqual(await stats.locator('a').evaluateAll(a=>a.map(x=>x.href)),urls,id);
   assert.deepEqual(await stats.locator('a').allTextContents(),['Vaal Tools 1.0.1 game data ↗',provider==='RaidDex'?'RaidDex 1.0.1 item data ↗':'Path of Muffins 1.0.1 ↗'],id);
   assert.doesNotMatch(await stats.innerText(),/Requires Level|Runic Ward|Attribute Requirements/,id);
  };
  const atz=await open('unique:atziri-s-splendour:regular');
  await assertCurrentBase(atz,'unique:atziri-s-splendour:regular',396,2710,['273','248','76'],['https://vaal.tools/uniques/atziri_s_splendour/','https://pathofmuffins.com/uniques/atziris-splendour']);
  const def=atz.locator('[data-named-atziri-defence-options]');
  const atzSockets=atz.locator('[data-named-armour-socket-count]');
  assert.match(await atzSockets.innerText(),/6 built-in Augment Sockets/);
  assert.equal(await def.getAttribute('open'),null);
  await def.locator('summary').press('Enter');
  assert.deepEqual(await def.locator('li').allTextContents(),[
   'One defence: 200–300% increased Armour, Evasion Rating, or Energy Shield.',
   'Two defences: 120–180% increased Armour and Evasion, Armour and Energy Shield, or Evasion and Energy Shield.',
   'All three defences: 80–120% increased Armour, Evasion and Energy Shield, as on the copy above.'
  ]);
  assert.match(await def.innerText(),/alternatives, not combined rolls/);
  assert.deepEqual(await def.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
   'https://vaal.tools/uniques/atziri_s_splendour/#:~:text=unique_mod_cultivation_slot','https://poe2db.tw/us/Atziris_Splendour']);
  const morior=await open('unique:morior-invictus:regular');
  await assertCurrentBase(morior,'unique:morior-invictus:regular',225,2709,['182','165','50'],['https://vaal.tools/uniques/morior_invictus/','https://pathofmuffins.com/uniques/morior-invictus']);
  const option=morior.locator('[data-named-morior-spirit-example]');
  assert.match(await morior.locator('[data-named-armour-socket-count]').innerText(),/4 built-in Augment Sockets/);
  assert.match(await morior.locator('[data-named-armour-equip-hold]').innerText(),/Equip level not verified.*base armour’s drop level in the 1[.]0[.]0b data/);
  assert.equal(await option.getAttribute('open'),null);
  assert.equal(await option.locator('summary').innerText(),'Possible socket modifiers (3 on each copy)');
  await option.locator('summary').press('Enter');
  assert.match(await option.locator('p').first().innerText(),/One possible roll: \+10–14 Spirit per filled socket\. This is not guaranteed/);
  assert.match(await option.locator('p').last().innerText(),/Before 0\.4\.0[\s\S]*\+6–10[\s\S]*Divine Orb/);
  assert.match(await option.locator('a').last().getAttribute('href'),/3883495/);
  const pool=option.locator('[data-morior-socket-rolls101]');
  assert.equal(await pool.count(),1);
  assert.match(await pool.innerText(),/ten possible rolls.*Only the three on your copy apply/);
  assert.deepEqual(await pool.locator('li').allTextContents(),["+5–7 to all Attributes per filled socket", "+8–10% to all Elemental Resistances per filled socket", "+45–60 to maximum Life per filled socket", "+50–60 to maximum Mana per filled socket", "+10–13% to Chaos Resistance per filled socket", "9–12% increased Global Armour, Evasion and Energy Shield per filled socket", "8–12 Life Regeneration per second per filled socket", "Hits against you have 15–20% reduced Critical Damage Bonus per filled socket", "+10–14 to Spirit per filled socket", "+70–90 to Stun Threshold per filled socket"]);
  assert.deepEqual(await pool.locator('a').evaluateAll(es=>es.map(e=>e.getAttribute('href'))),[
   'https://vaal.tools/uniques/morior_invictus/','https://poe2db.tw/us/Morior_Invictus#:~:text=Morior%20Invictus%20Modifiers']);
  assert.doesNotMatch(await pool.innerText(),/6–10 to Spirit|Rarity of Items|5% increased (?:Attributes|Maximum Life|Maximum Mana)/);
  const neighbour=await open('unique:the-knight-errant:regular');
  assert.equal(await neighbour.locator('[data-named-morior-spirit-example],[data-named-atziri-defence-options]').count(),0);
  assert.equal(await neighbour.locator('[data-morior-socket-rolls101],[data-current-regular-armour-base101]').count(),0);
  for(const id of ['base:grand-regalia:regular','unique:morior-invictus:runemastered','base:sacrificial-regalia:regular','unique:atziri-s-splendour:runemastered']){
   const other=await open(id);
   const settled=other.locator(id.startsWith('base:')?'[data-base-reference],[data-reviewed-properties]':'[data-current-named-upgrade]');
   await settled.first().waitFor();
   assert.equal(await other.locator('[data-morior-socket-rolls101],[data-current-regular-armour-base101]').count(),0,id);
   if(id.includes(':runemastered'))assert.equal(await other.locator('[data-standard-item-image-details]').count(),1,id);
  }
  // Four independent named journeys in a fresh page; old cohort assertions above are unchanged.
  await p.close();
  p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  for(const [id,uid,bid,labels,values,urls,title,provider] of [["unique:loreweave:regular", 410, 2369, ["Armour", "Energy Shield"], ["749", "220"], ["https://vaal.tools/uniques/loreweave/", "https://raiddex.com/en/path-of-exile-2/uniques/loreweave"], "1.0.1 base defences", "RaidDex"], ["unique:the-vertex:regular", 75, 2439, ["Evasion Rating", "Energy Shield"], ["87", "30"], ["https://vaal.tools/uniques/the_vertex/", "https://pathofmuffins.com/uniques/the-vertex"], "1.0.1 base defences", "Path of Muffins"], ["unique:the-auspex:regular", 407, 2323, ["Evasion Rating"], ["425"], ["https://vaal.tools/uniques/the_auspex/", "https://pathofmuffins.com/uniques/the-auspex"], "1.0.1 base defences", "Path of Muffins"], ["unique:zerphi-s-serape:regular", 282, 2381, ["Evasion Rating", "Energy Shield"], ["234", "72"], ["https://vaal.tools/uniques/zerphi_s_serape/", "https://pathofmuffins.com/uniques/zerphis-serape"], "1.0.1 base defences · Reckoner Jacket", "Path of Muffins"]]){
   const q=await open(id);await assertCurrentBase(q,id,uid,bid,values,urls,labels,title,provider);
   if(id==='unique:loreweave:regular')assert.equal(await q.locator('[data-named-loreweave-ring-example]').count(),1);
   if(id==='unique:the-vertex:regular')assert.equal(await q.locator('[data-named-vertex-equipment]').count(),1);
   if(id==='unique:the-auspex:regular')assert.equal(await q.locator('[data-named-auspex-mist-raven]').count(),1);
   if(id==='unique:zerphi-s-serape:regular'){
    const effects=q.locator('[data-zerphi101="1.0.1"]');await effects.waitFor();
    assert.match(await effects.innerText(),/Gain 1 Tailwind when you enter Stealth/);
    assert.match(await effects.innerText(),/Lose 1% of maximum Life per second while you have a Soul/);
    assert.match(await q.innerText(),/Requires level 65 on the Torment Jacket base/);
   }
   assert.equal(await q.locator('[data-item-historical-source-block] [data-current-regular-armour-base101]').count(),0,id);
  }
  for(const id of ["base:ornate-ringmail:regular", "unique:loreweave:runemastered", "base:tribal-mask:regular", "unique:the-vertex:runemastered", "base:exquisite-vest:regular", "unique:the-auspex:runemastered", "base:reckoner-jacket:regular", "unique:zerphi-s-serape:runemastered"]){
   const q=await open(id),settled=q.locator(id.startsWith('base:')?'[data-base-reference],[data-reviewed-properties]':'[data-current-named-upgrade]');
   await settled.first().waitFor();
   assert.equal(await q.locator('[data-current-regular-armour-base101]').count(),0,id);
   if(id.includes(':runemastered'))assert.equal(await q.locator('[data-standard-item-image-details]').count(),1,id);
  }
  await p.close();console.log('PASS',e,width,'three exact Ancient targets, Bodyguards, Masterwork and two scoped armour disclosures');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
