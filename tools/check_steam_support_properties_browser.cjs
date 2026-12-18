'use strict';
// Test only the signed support properties. A Steam search hit is not a patch event.
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;

(async()=>{
 const browser=await browserType.launch({executablePath});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  const category=p.locator('#cat-global'),scope=p.locator('#source-global'),q=p.locator('#search-global');
  const steam='details[data-client-build="27351993"]';
  const row=id=>p.locator('#container-global .entry-row[data-eid="'+id+'"]');
  await category.selectOption('Support Gems');
  await q.fill('1.0.0');
  const matches=async option=>{
   await scope.selectOption(option);
   return Number((await p.locator('#count-global').innerText()).match(/of (\d+) matches$/)[1]);
  };
  const official=await matches('NUMERIC');
  const broad=await matches('ALL_NUMBERS');
  const expected=await p.evaluate(()=>{
   const supports=e=>e.ver==='1.0.0'&&e.cat==='Support Gems';
   const patch=DATA.entries.filter(supports);
   const outside=[...steamSearchRows.values()].filter(supports);
   return [patch.filter(checkedGemNumbers).length,patch.filter(anyVersionGemNumbers).length+outside.length];
  });
  assert.deepEqual([official,broad],expected);
  const open=async(name,id)=>{
   await q.fill('1.0.0 '+name);
   await scope.selectOption('NUMERIC');
   const card=row(id);
   assert.equal(await card.locator(steam).count(),0,'Steam values in the official-only filter');
   if(id.startsWith('sg-'))assert.equal(await card.count(),0);
   await scope.selectOption('ALL_NUMBERS');
   assert.equal(await card.count(),1,name+' missing or duplicated');
   const toggle=card.locator('.toggle-label');
   if(name==='Impale'){
    // A long filtered list can retain the query near the fold on mobile.
    // Exercise the published touch path rather than relying on automation auto-scroll.
    const jump=p.getByRole('button',{name:'Go to results',exact:true});
    const query=await q.inputValue();
    await jump.tap();
    assert.equal(await q.inputValue(),query,'the results shortcut changed the query');
    assert.equal(await scope.inputValue(),'ALL_NUMBERS','the results shortcut changed the filter');
    assert.equal(await toggle.getAttribute('aria-expanded'),'false','the shortcut must not open the result');
    await p.waitForFunction(id=>{
     const button=document.querySelector('#container-global [data-eid="'+id+'"] .toggle-label');
     if(!button)return false;
     const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
     return button.contains(document.elementFromPoint(x,y));
    },id);
   }
   await toggle.tap();
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   const slug={'sg-563ef3781ec800f4':'Heightened_Curse','sg-f497b311a08da2fb':'Hex_Bloom','sg-94ffa22d27c99c94':'Atziris_Communion','sg-7c25b85398eeef5d':'Varashtas_Blessing'}[id];
   const lookup=card.locator('[data-support-lookup] a');
   assert.equal(await lookup.count(),slug?1:0);
   if(slug){
    assert.equal(await lookup.getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.equal(await lookup.getAttribute('rel'),'noopener noreferrer');
   }
   const drawer=card.locator(steam);
   await drawer.locator(':scope > summary').tap();
   await drawer.locator('[data-steam-field]').first().waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   return drawer;
  };
  const curse=await open('Heightened Curse','sg-563ef3781ec800f4');
  assert.match(await curse.innerText(),/Supported Curses have 25% increased Magnitude/);
  assert.equal(await curse.locator('[data-steam-layer="column"]').count(),2);
  const bloom=await open('Hex Bloom','sg-f497b311a08da2fb');
  assert.match(await bloom.innerText(),/within 3 metres when a Cursed enemy dies/);
  const life=await open("Atziri's Communion",'sg-94ffa22d27c99c94');
  assert.match(await life.innerText(),/maximum Life equal to 66% of base Spirit Reservation/);
  const cost=await open('Kulemak','sg-0351888e54642b92');
  const note=row('sg-0351888e54642b92').locator('[data-kulemak-reference]');
  assert.equal(await note.count(),1);
  assert.equal(await note.evaluate(el=>el.closest('details')===null),true);
  assert.match(await note.innerText(),/Cascadable spell.*around you or a target location.*around supported Offerings.*50% less damage in those extra areas/);
  assert.equal(await note.getByRole('link',{name:/PoE2DB/}).getAttribute('href'),'https://poe2db.tw/us/Kulemaks_Dominion');
  const pin='https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/';
  assert.equal(await note.getByRole('link',{name:/RePoE/}).getAttribute('href'),pin+'data/skills.json');
  assert.equal(await note.getByRole('link',{name:'1.0.0.2.8 ↗'}).getAttribute('href'),pin+'exported-version.txt');
  assert.deepEqual(await cost.locator('[data-steam-field]').allTextContents(),['Cost multiplier 130%']);
  assert.doesNotMatch(await cost.innerText(),/50%|RePoE|PoE2DB/);
  const khatal=await open('Khatal','sg-b762593ca5bd52d0');
  const buff=row('sg-b762593ca5bd52d0').locator('[data-support-reference]');
  assert.match(await buff.innerText(),/Remnant.*10 seconds.*5% increased Cooldown Recovery Rate.*8 stacks/);
  assert.equal(await buff.getByRole('link',{name:/Mechanic/}).getAttribute('href'),pin+'data/keywords.json');
  assert.deepEqual(await khatal.locator('[data-steam-field]').allTextContents(),['Cost multiplier 120%','Reservation multiplier 120%']);
  assert.doesNotMatch(await khatal.innerText(),/5% increased|RePoE|PoE2DB/);
  assert.equal(await buff.getByRole('link',{name:'GGG 1.0 ↗'}).count(),0);
  const flow=await open('Rakiata','sg-08fef6367be54411');
  const empowered=row('sg-08fef6367be54411').locator('[data-support-reference]');
  assert.match(await empowered.innerText(),/Empowered.*hits.*enemy monsters.*Elemental Resistances.*inverted/);
  assert.doesNotMatch(await empowered.innerText(),/100%|Mechanic/);
  assert.match(await empowered.locator('p').first().innerText(),/^Only Empowered Attacks and Spells qualify\. Their hits/);
  const limit=empowered.getByRole('link',{name:'GGG 1.0 ↗'});
  assert.equal(await limit.getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1494');
  assert.equal(await limit.getAttribute('rel'),'noopener noreferrer');
  assert.match(await empowered.locator('.source-line').innerText(),/game files and PoE2DB summary say “Skills that Hit”/);
  assert.match(await flow.innerText(),/Supports Skills that Hit\./);
  assert.deepEqual(await flow.locator('[data-steam-field]').allTextContents(),['Cost multiplier 120%']);
  for(const [id,name,slug,rule] of [
   ['sg-66d040053e989436','Tectonic Ground','Tectonic_Ground',/Aftershocks.*Slams.*Jagged Ground.*base duration of 4 seconds.*40%/],
   ['sg-b4a826a9fa5f098d','Impale','Impale',/one Impale per hit.*cannot extract.*30%/]
  ]){
   const drawer=await open(name,id),reference=row(id).locator('[data-support-reference]');
   assert.match(await reference.innerText(),rule);
   assert.equal(await reference.getByRole('link',{name:/PoE2DB/}).getAttribute('href'),'https://poe2db.tw/us/'+slug);
   assert.equal(await reference.getByRole('link',{name:/RePoE/}).getAttribute('href'),pin+'data/skills.json');
   assert.doesNotMatch(await drawer.innerText(),rule);
   assert.equal(await reference.getByRole('link',{name:'GGG 1.0 ↗'}).count(),0);
  }
  const held=await open('Varashta','sg-7c25b85398eeef5d');
  const tooltip=row('sg-7c25b85398eeef5d').locator('[data-pinned-support-effect]');
  assert.match(await tooltip.innerText(),/tooltip says supported skills deal 10% more damage.*different Command.*last 15 seconds.*internal stat name says 8 seconds.*minions don’t qualify/);
  assert.equal(await tooltip.locator('a').getAttribute('href'),pin+'data/skills.json#L1235421');
  assert.equal(await held.locator('[data-steam-field]').count(),1);
  assert.match(await held.innerText(),/Cost multiplier 120%/);
  assert.doesNotMatch(await held.innerText(),/\b(8|15) seconds/);
  assert.equal(await row('sg-7c25b85398eeef5d').locator('[data-kulemak-reference],[data-support-reference]').count(),0);
  const action=await open('Electromagnetism','p100-sup-sys1-electromagnetism');
  const text=await action.innerText();
  for(const kind of ['Attack','Spell'])assert.ok(text.includes('Shocking Rift ('+kind+')'));
  assert.equal(await action.locator('[data-steam-layer="secondary"]').count(),4);
  const guard=await open('Vanguard II','p100-support-review-vanguard-ii');
  await guard.locator('[data-steam-field] summary').tap();
  assert.equal(await guard.locator('[data-level]').count(),40);
  assert.match(await guard.locator('[data-level="20"]').innerText(),/66 Guard.*additional 300 Guard/);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,'390px Support search and Steam scopes',{official,broad});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
