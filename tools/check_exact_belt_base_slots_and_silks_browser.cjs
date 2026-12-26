'use strict';
const assert=require('node:assert/strict'),exe=process.env.GUIDE_BROWSER_EXECUTABLE;
const home=new URL('/',process.argv[2]).href,e=process.env.GUIDE_BROWSER||'chromium';
(async()=>{
 const b=await require(process.env.PLAYWRIGHT_MODULE||'playwright')[e].launch(exe?{executablePath:exe}:{});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async id=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.locator('[id="item-panel-'+id+'"]');await pane.waitFor();
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return pane;
  };
  for(const base of ['double','utility','fine','long','wide','heavy','linen','rawhide','mail','ornate','plate','loaded']){
   const q=await open('base:'+base+'-belt:regular'), note=q.locator('[data-item-exact-base-charm-slots]');
   assert.equal(await note.count(),1,base);
   assert.match(await note.innerText(),base==='loaded'?/^Built-in Charm Slots: 1–2 on this base reference\./:/^Built-in Charm Slots: 1–2\./);
   assert.equal(await note.locator('a').getAttribute('href'),'https://vaal.tools/items/belt_'+base+'_belt/');
   assert.equal(await q.locator('[data-current-named-belt-slots]').count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,base);
  }
  for(const base of ['stalking','invoking','forking','sinew']){
   const q=await open('base:'+base+'-belt:regular');
   assert.equal(await q.locator('[data-item-exact-base-charm-slots]').count(),0,base);
   assert.match(await q.innerText(),/Has 1 Charm Slot/,base);
  }
  for(const id of ['unique:belmund-s-bandolier:regular','unique:waistgate:regular','base:heavy-belt-runic-ward-overflow:runemastered']){
   const q=await open(id);assert.equal(await q.locator('[data-item-exact-base-charm-slots]').count(),0,id);
  }
  const q=await open('unique:silks-of-veneration:regular');
  const old=q.locator('[data-item-historical-source-block]').filter({hasText:'GGG 0.4.0 notes'});
  assert.equal(await old.count(),1);
  assert.match(await old.innerText(),/newly obtained copies gained 150–200% increased Energy Shield and lost \+10–20% to all Elemental Resistances[\s\S]*already owned kept the old Resistance bonus and did not gain the Energy Shield modifier/);
  assert.equal(await old.getByRole('link').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Silks%20of%20Veneration%20now');
  assert.equal(await q.locator('[data-item-exact-base-charm-slots],[data-current-projected-tooltip],[data-item-weapon-native]').count(),0);
  const fresh=q.locator('[data-current-silks-base101="1.0.1"]');await fresh.waitFor();
  assert.equal(await fresh.count(),1);
  assert.equal(await fresh.getAttribute('data-unique-id'),'294');assert.equal(await fresh.getAttribute('data-base-id'),'2339');
  assert.equal(await fresh.locator('h4').innerText(),'1.0.1 base stats');
  assert.deepEqual(await fresh.locator(':scope > p').evaluateAll(ps=>ps.slice(0,2).map(p=>p.innerText)),[
   'Base Energy Shield: 138 (before quality and modifiers).','116 Intelligence in current game data; Vaal tooltip shows 121.']);
  assert.deepEqual(await fresh.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
   'https://vaal.tools/uniques/silks_of_veneration/','https://pathofmuffins.com/uniques/silks-of-veneration','https://poe2db.tw/us/Arcane_Raiment']);
  assert.equal(await fresh.getByRole('link',{name:'PoE2DB: Arcane Raiment base ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Arcane_Raiment');
  assert.doesNotMatch(await fresh.innerText(),/Requires Level|Runic Ward|Energy Shield: 124/);
  const current=q.locator('[data-current-silks-regular="1.0.0c"]');await current.waitFor();
  assert.ok(await q.evaluate(el=>Boolean(el.querySelector('[data-current-silks-base101]').compareDocumentPosition(el.querySelector('[data-current-silks-regular]'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  assert.equal(await current.count(),1);
  assert.deepEqual(await current.locator('[data-silks-equipment] > *').allTextContents(),['Tooltip level','67','Intelligence required','121']);
  assert.match(await current.innerText(),/Equip level is not independently confirmed/);
  assert.deepEqual(await current.locator('[data-silks-implicits] li').allTextContents(),['+1 to maximum Elemental Infusions']);
  assert.deepEqual(await current.locator('[data-silks-modifiers] li').allTextContents(),[
   '150–200% increased Energy Shield','+30–50 to Spirit','+20–30 to Intelligence',
   '30–50% increased Energy Shield Recharge Rate','Current Energy Shield also grants Elemental Damage reduction']);
  assert.deepEqual(await current.locator('a').evaluateAll(as=>as.map(a=>a.href)),['https://vaal.tools/uniques/silks_of_veneration/','https://mobalytics.gg/poe-2/database/armours/silks-of-veneration']);
  assert.doesNotMatch(await current.innerText(),/Arcane Surge|Level 75|Requires Level (67|73)|\+10–20% to all Elemental Resistances/);
  const index=(await (await p.request.get(home+'data/item-catalogue/index.json')).json()).items;
  const indexed=index.find(row=>row.id==='unique:silks-of-veneration:regular');
  assert.equal(indexed.historical_identity,undefined);assert.equal(indexed.equip_hint,undefined);
  assert.equal(indexed.detail.sha256,'a3a19ba89e8a3aee7db39d8c7055efd6b283727eb3cbe76e2c6fdac1cae97fde');
  const plain=await open('base:arcane-raiment:regular');
  await plain.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
  assert.equal(await plain.locator('[data-current-silks-regular],[data-current-silks-base101]').count(),0);
  assert.doesNotMatch(await plain.innerText(),/Current Energy Shield also grants Elemental Damage reduction/);
  assert.equal(index.filter(x=>x.id!=='unique:silks-of-veneration:regular'&&x.name.includes('Arcane Raiment')&&x.variant!=='regular').length,0,
   'No forged Arcane Raiment card is published; do not infer its profile from the regular named tooltip');
  const rmId='unique:silks-of-veneration:runemastered',rm=await open(rmId);
  const recipe=rm.locator('[data-current-named-upgrade]');await recipe.waitFor();
  assert.equal(index.find(row=>row.id===rmId).detail.sha256,'a9fb5a8705fa8e8d64162dcabb49d1238a15baf9d2abe0cae42040d7ea7527a5');
  assert.equal(await rm.locator('[data-current-silks-base101],[data-current-silks-regular]').count(),0);
  const outcome=recipe.locator('[data-outcome-id="FourBodyInt14VerisiumUnique1"]');
  assert.equal(await outcome.getByText('Runemastered Arcane Raiment',{exact:true}).count(),1);
  assert.equal(await outcome.getByText('Energy Shield: 124',{exact:true}).count(),1);
  assert.equal(await outcome.getByText('Runic Ward: 86',{exact:true}).count(),1);
  assert.equal(await outcome.getByText('Base attribute requirements: 121 Intelligence',{exact:true}).count(),1);
  assert.equal(await outcome.getByText('55 × Exceptional Verisium',{exact:true}).count(),1);
  assert.equal(await outcome.getByText("1 × Uhtred's Crest of the Chalice",{exact:true}).count(),1);
  assert.equal(await recipe.getByRole('link',{name:'Game-file recipe ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/silks_of_veneration/');
  assert.equal(await recipe.getByRole('link',{name:'Standard Silks of Veneration →',exact:true}).getAttribute('href'),'#item='+encodeURIComponent('unique:silks-of-veneration:regular'));
  assert.equal(await recipe.locator('[data-standard-item-image-details]').count(),1,'unchanged standard-art parent reference survives exact detail repin');
  for(const id of ['forbidden-gaze','the-deepest-tower','the-wailing-wall']){
   const card=await open('unique:'+id+':regular'),note=card.locator('[data-historical-withdrawal]');
   const url='https://www.pathofexile.com/forum/view-thread/3826682#:~:text=The%20following%20Uniques%20can%20no%20longer%20drop';
   assert.equal(await note.count(),1,id);
   assert.match(await note.innerText(),/^GGG stopped this item from dropping in 0\.3\.0\. This older record does not establish 1\.0 availability\./);
   assert.equal(await note.locator('a').getAttribute('href'),url);
   assert.equal(await card.locator('[data-current-projected-tooltip],[data-item-weapon-native]').count(),0,id);
  }
  for(const id of ['blessed-bonds','merit-of-service','thunderstep','the-fallen-formation']){
   const card=await open('unique:'+id+':regular');
   assert.equal(await card.locator('[data-historical-withdrawal]').count(),0,id);
  }
  const road=await open('unique:the-road-warrior:regular');
  assert.match(await road.locator('[data-historical-withdrawal]').innerText(),/stopped new acquisition in 0\.5\.0/);
  await p.close();console.log('PASS',e,width,'12 exact Belt bases, seven scope controls, historical Silks');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
