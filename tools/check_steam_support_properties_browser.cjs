'use strict';
// Test only the signed support properties. A Steam search hit is not a patch event.
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;

(async()=>{
 const browser=await browserType.launch({executablePath});
 // Failure-only diagnostic: no page evaluation, extra browser waits or altered error policy.
 const trace=[],started=process.hrtime.bigint();
 function mark(p,action,error){
  const event={ms:Number(process.hrtime.bigint()-started)/1e6,action};
  try{
   if(p){event.url=p.url();event.viewport=p.viewportSize();}
   if(error){event.message=String(error.message).slice(0,512);event.stack=String(error.stack||'').slice(0,2048);}
  }catch{ /* Diagnostics must not obscure a real test failure. */ }
  trace.push(event);if(trace.length>96)trace.shift();
 }
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);mark(p,'legacy pageerror',e);});
  mark(p,'legacy 390 setup');
  await p.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  mark(p,'goto Search');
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
   mark(p,'legacy search '+id);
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
   mark(p,'legacy open '+id);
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
   mark(p,'legacy Steam '+id);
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
  mark(p,'legacy Vanguard level drawer');
  await guard.locator('[data-steam-field] summary').tap();
  assert.equal(await guard.locator('[data-level]').count(),40);
  assert.match(await guard.locator('[data-level="20"]').innerText(),/66 Guard.*additional 300 Guard/);
  mark(p,'legacy final pageerror assertion');
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,'390px Support search and Steam scopes',{official,broad});
  await p.close();
    // Separate current projectile-support Search cohort; all original Steam support checks above stay unchanged.
    for(const width of [320,390,1920]){
      const p=await browser.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
      const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'projectile pageerror',e);});p.setDefaultTimeout(9000);
      mark(p,'projectile setup '+width);
      await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      mark(p,'goto Search');
      await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
      const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
      await results.locator('.entry-row').first().waitFor();
      for(const [id,name,slug,ref,expected,tier,oldSteam,oldFacts,oldTables,steamLazy] of [
        ["p100-sup-new-splintering-ice","Splintering Ice","splintering_ice","https://poe2db.tw/us/Splintering_Ice","Ice Crystals created by linked skills trigger matching Ice Fragments as they lose Life. The threshold and fragment damage scale with the linked gem’s level: 10 Life lost per trigger at level 1, 3302 at level 20. Both types explode after 2.5 seconds in a 1.8-metre base radius. Attack fragments deal 45–140% of base Attack Damage at gem levels 1–20 and convert all Physical damage to Cold. Spell fragments deal 4–7 base Cold damage at level 1 and 130–195 at level 20.",1,[["Gem tags","Support, Spell, Attack, Trigger, Projectile, AoE, Cold, Fragment"],["Support family","Splintering Ice"],["Support scope","Skills which create Ice Crystals"],["Cost multiplier","120%"],["Ice Fragments (Spell) · Base cooldown","Effect Lv 1–20 · 0.2 s / Effect Lv 21–40 (client definitions) · 0.2 s"],["Ice Fragments (Spell) · Stored uses","Effect Lv 1–20 · 5 / Effect Lv 21–40 (client definitions) · 5"],["Ice Fragments (Attack) · Base cooldown","Effect Lv 1–20 · 0.2 s / Effect Lv 21–40 (client definitions) · 0.2 s"],["Ice Fragments (Attack) · Stored uses","Effect Lv 1–20 · 5 / Effect Lv 21–40 (client definitions) · 5"],["Ice Fragments (Spell) · Effect","Detonation Time is 2.5 seconds"],["Ice Fragments (Spell) · Effect","30% more Projectile Speed"],["Ice Fragments (Spell) · Base Cold damage",{"1":"4–7","2":"6–9","3":"8–12","4":"10–16","5":"13–20","6":"16–24","7":"20–29","8":"23–35","9":"28–41","10":"32–49","11":"38–57","12":"44–66","13":"51–76","14":"58–88","15":"67–101","16":"77–115","17":"88–132","18":"100–150","19":"114–171","20":"130–195","21":"148–222","22":"168–252","23":"191–287","24":"217–325","25":"246–370","26":"280–420","27":"318–477","28":"361–541","29":"410–615","30":"466–699","31":"530–795","32":"603–905","33":"687–1030","34":"783–1174","35":"893–1339","36":"1019–1528","37":"1163–1745","38":"1330–1995","39":"1522–2283","40":"1743–2615"}],["Ice Fragments (Attack) · Effect","Detonation Time is 2.5 seconds"],["Ice Fragments (Attack) · Effect","30% more Projectile Speed"]],[],[{"title":"Ice Fragment threshold","axis":"table-index","columns":["Ice Fragment threshold"],"rows":[[1,10],[2,18],[3,31],[4,47],[5,68],[6,93],[7,127],[8,172],[9,230],[10,302],[11,392],[12,506],[13,650],[14,830],[15,1051],[16,1331],[17,1682],[18,2114],[19,2639],[20,3302],[21,3452],[22,3609],[23,3755],[24,3925],[25,4103],[26,4289],[27,4462],[28,4664],[29,4874],[30,5095],[31,5300],[32,5539],[33,5788],[34,6077],[35,6268],[36,6581],[37,6827],[38,7168],[39,7435],[40,7807]],"scope":"Life the supported Ice Crystal must lose per Ice Fragment trigger. These are client data indices, not proof that the support gem levels up or that gameplay uses a particular row."}],true],
        ["p100-sup-new-cloud-of-vipers","Cloud Of Vipers","cloud_of_vipers","https://poe2db.tw/us/Cloud_Of_Vipers","Creating a Poisonous gas cloud with the linked skill triggers Cloud of Vipers. Both versions copy the linked gem’s level. Attack vipers deal 15–61% of base Attack Damage at gem levels 1–20; spell vipers deal 1–2 base Physical damage at level 1 and 51–77 at level 20. Vipers attach every 0.33 seconds, up to 2 per enemy; each Slows its target by 15% and stays attached for up to 1 second.",3,[["Gem tags","Support, Spell, Attack, Trigger, AoE, Sustained, Physical, Duration, Repeatable"],["Support family","Cloud of Vipers"],["Support scope","Skills that create Poisonous gas clouds"],["Cloud of Vipers (Spell) · Base Physical damage",{"1":"1–2","2":"2–3","3":"3–4","4":"4–5","5":"5–7","6":"6–8","7":"7–10","8":"8–12","9":"10–15","10":"12–18","11":"14–21","12":"16–24","13":"19–28","14":"22–33","15":"25–38","16":"29–44","17":"33–50","18":"39–58","19":"44–67","20":"51–77","21":"59–88","22":"67–101","23":"77–116","24":"89–133","25":"102–153","26":"117–176","27":"135–202","28":"155–232","29":"178–267","30":"205–308","31":"237–355","32":"273–410","33":"315–473","34":"364–547","35":"422–633","36":"489–733","37":"567–850","38":"658–987","39":"765–1147","40":"890–1336"}]],["120% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted.","In both triggered variants (Attack and Spell), Vipers attach every 0.33 seconds.","Up to 2 Vipers can attach to each enemy. This is not a limit on all enemies or clouds.","Each attached Viper Slows its target by 15%.","A Viper can remain attached for up to 1 second. This is not the gas cloud’s duration."],[],false],
        ["p100-sup-new-spectral-staggershot","Spectral Staggershot","spectral_staggershot","https://poe2db.tw/us/Spectral_Staggershot","Bow or Spear Projectile Attacks you use yourself with this support create Spectral Projectiles. After 2 seconds without creating new ones, they fire one every 0.75 seconds, up to 10 stored. The 30% less damage applies to Spectral Projectiles, not your original shots. Cannot support Channelling, leaping or projectile-rain skills.",5,[["Gem tags","Support, Attack, Projectile"],["Support family","Spectral Projectiles"],["Support scope","Bow or Spear Projectile Attacks you use yourself. Cannot Support Channelling Skills, Leaping Skills, or Skills which rain Projectiles from above."],["Cost multiplier","120%"],["Effect","Spectral Projectiles will fire if no Spectral Projectiles have been created in the last 2 seconds"]],["One Spectral Projectile fires every 0.75 seconds.","Supported skills deal 30% less Damage when fired from Spectral Projectiles.","Maximum 10 Spectral Projectiles."],[],false],
        ["p100-sup-new-spectral-twinshot","Spectral Twinshot","spectral_twinshot","https://poe2db.tw/us/Spectral_Twinshot","Bow or Spear Projectile Attacks you use yourself with this support create a Spectral Projectile. It fires after 0.35 seconds without creating a new one, with a maximum of 1 stored. Both your original shots and Spectral Projectiles deal 30% less damage. Cannot support Channelling, leaping or projectile-rain skills.",5,[["Gem tags","Support, Attack, Projectile"],["Support family","Spectral Projectiles"],["Support scope","Bow or Spear Projectile Attacks you use yourself. Cannot Support Channelling Skills, Leaping Skills, or Skills which rain Projectiles from above."],["Cost multiplier","120%"],["Effect","Spectral Projectiles will fire if no Spectral Projectiles have been created in the last 0.35 seconds"]],["Supported skills deal 30% less Damage when not fired from Spectral Projectiles.","Supported skills deal 30% less Damage when fired from Spectral Projectiles.","Maximum 1 Spectral Projectile."],[],false]
      ]){
        const term='1.0.0 '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
        mark(p,'projectile search '+id);
        await q.fill(term);mark(p,'projectile open '+id);await button.press('Enter');
        await card.locator('.toggle-label[aria-expanded="true"]').waitFor();
        const note=card.locator('[data-current-support-mechanic-101]');
        assert.equal(await note.count(),1,id);await note.scrollIntoViewIfNeeded();
        assert.equal((await note.innerText()).replace(/\s+/g,' ').trim(),'Vaal Tools 1.0.1 ↗ '+expected+' PoE2DB ↗',id);
        const links=[['Vaal Tools 1.0.1 ↗','https://vaal.tools/gems/'+slug+'/'],['PoE2DB ↗',ref]];
        assert.equal(await note.getByRole('link').count(),links.length,id);
        for(const [label,url] of links){
          const link=note.getByRole('link',{name:label,exact:true});
          assert.equal(await link.getAttribute('href'),url,id);
          assert.equal(await link.getAttribute('target'),'_blank',id);
          assert.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
        }
        assert.equal(await card.locator('details [data-current-support-mechanic-101],.skill-patch-scope [data-current-support-mechanic-101]').count(),0,id);
        assert.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
        const old=card.locator('details[data-client-build="1.0.0.2"]');
        assert.equal(await old.count(),1,id);
        assert.equal(await old.locator(':scope > summary').innerText(),'From the 1.0.0.2 game files',id);
        mark(p,'projectile old game files '+id);
        await old.locator(':scope > summary').press('Enter');
        await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
        const oldText=await old.innerText();
        for(const fact of oldFacts)assert.ok(oldText.includes(fact),id+' old fact '+fact);
        assert.equal(await old.getByRole('table').count(),oldTables.length,id);
        for(const t of oldTables){
          const table=old.getByRole('table',{name:name+': '+t.title+' from the 1.0.0.2 game files',exact:true});
          assert.equal(await table.count(),1,id);
          assert.deepEqual(await table.getByRole('columnheader').allTextContents(),['Level in the game files',...t.columns],id);
          assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>Number(c.textContent)))),t.rows,id);
          assert.ok(oldText.includes(t.scope),id+' old index uncertainty');
        }
        assert.ok(!oldText.includes(expected),id+' current mechanic separate');
        assert.equal(await old.locator('[data-current-support-mechanic-101]').count(),0,id);
        assert.ok(await old.locator('a[href^="https://patch-poe2.poecdn.com/1.0.0.2/"]').count()>0,id);
        const steam=card.locator('details[data-reviewed-properties]');
        assert.equal(await steam.count(),1,id);
        assert.equal(await steam.getAttribute('data-client-build'),steamLazy?'27351993':null,id);
        assert.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
        mark(p,'projectile Steam '+id);
        await steam.locator(':scope > summary').press('Enter');
        if(steamLazy)await card.locator('details[data-client-build="27351993"][data-load-state="loaded"]').waitFor();
        assert.equal(await steam.getByText('Engraving tier — '+tier,{exact:true}).count(),1,id);
        for(const [label,value] of oldSteam){
          if(typeof value==='string')assert.equal(await steam.getByText(label+' — '+value,{exact:true}).count(),1,id);
          else{
            const sub=steam.locator('details.core-roll').filter({hasText:label+' by effect level'});
            assert.equal(await sub.count(),1,id);assert.equal(await sub.locator(':scope > summary').innerText(),label+' by effect level',id);
            mark(p,'projectile Steam level drawer '+id+' '+label);
            assert.equal(await sub.locator(':scope > summary').evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'▾',id);
            await sub.locator(':scope > summary').press('Enter');
            assert.equal(await sub.locator(':scope > summary').evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'▴',id);
            assert.deepEqual(await sub.locator('li').allTextContents(),Object.entries(value).map(([lv,v])=>'Lv '+lv+' — '+v),id);
          }
        }
        if(steamLazy){
          for(const [suffix,label] of [['739','Ice Fragments (Attack)'],['740','Ice Fragments (Spell)']]){
            const exact=steam.locator('[data-steam-field="SG1388.GE'+suffix+'.effect.17076"]');
            assert.equal(await exact.count(),1,id);
            assert.equal(await exact.innerText(),'Explosion radius is 1.8 metres',id);
            assert.equal(await exact.getAttribute('data-steam-layer'),'secondary',id);
            assert.ok((await steam.innerText()).includes(label),id);
          }
          assert.ok((await steam.innerText()).includes('Trigger the Matching Ice Fragments skill when they lose life.'),id);
        }
        assert.equal(await steam.locator('[data-current-support-mechanic-101]').count(),0,id);
        assert.ok(!(await steam.innerText()).includes(expected),id+' current mechanic separate');
        assert.deepEqual(await p.evaluate(({id,name})=>{
          const row=DATA.entries.find(e=>e.id===id);
          return [{...row,ver:'0.5.0'},{...row,ver:'1.0.1'},{...row,entity:name==='Spectral Twinshot'?'Spectral Staggershot':name==='Spectral Staggershot'?'Spectral Twinshot':name+' II'},{...row,cat:'Skills'},{...row,steamOnly:true},{...row,id:id+'-other'}].map(renderCurrentSupportMechanic101);
        },{id,name}),['','','','','',''],id);
        if(name==='Spectral Twinshot'||name==='Spectral Staggershot')assert.doesNotMatch(await note.innerText(),/Spectral Volley|total DPS/i,id);
        if(name==='Splintering Ice')assert.doesNotMatch(await note.innerText(),/\+1 Projectile|additional Projectile|DPS/i,id);
        if(name==='Cloud Of Vipers')assert.doesNotMatch(await note.innerText(),/DPS|bite count|gas cloud lasts/i,id);
        mark(p,'projectile native Back '+id);
        await p.goBack({waitUntil:'commit'});
        await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
        assert.equal(await q.inputValue(),term,id);
        mark(p,'projectile official filter '+id);
        await scope.selectOption('NUMERIC');
        assert.equal(await results.locator('[data-current-support-mechanic-101]').count(),0,id);
        mark(p,'projectile all sources '+id);
        await scope.selectOption('ALL');
      }
      mark(p,'projectile final pageerror assertion '+width);
      assert.deepEqual(errors,[]);await p.close();
      console.log('PASS',engine,width,'four current projectile supports and their separate old game-file records');
    }
 }catch(error){
  try{console.error('SUPPORT_PAGEERROR_TRACE',JSON.stringify({engine,trace}));}catch{}
  throw error;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
