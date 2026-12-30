const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
if (!['chromium','firefox','webkit'].includes(engine)) throw Error('Unknown browser engine: ' + engine);
if (!process.argv[2]) throw Error('Usage: node tools/check_skill_synergy_item_browser.cjs PREVIEW_URL');
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base = new URL('/',process.argv[2]).href;
const item = 'The Whispering Ice (Permafrost Staff)', wand = 'Adonia’s Ego (Siphoning Wand)';
const ids = ['picker-heart-of-ice','picker-icestorm'];
const wandIds = ['picker-pinnacle-of-power','picker-power-siphon'];
const solos = [
 {gear:'liminal-coil',id:'picker-coiling-bolts',skill:'Coiling Bolts',item:'Liminal Coil',weapon:'Liminal Coil (Twisted Wand)',
  urls:['https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20Item%3A%20Liminal%20Coil','https://poe2db.tw/us/Liminal_Coil','https://poe2db.tw/us/Coiling_Bolts'],
  claim:/chain through already Cursed enemies.*9% base critical hit chance in 1\.0/},
 {gear:'runeseeker-s-call',id:'picker-the-stars-answer',skill:'The Stars Answer',item:'Runeseeker’s Call',weapon:'Runeseeker’s Call (Runic Fork)',
  urls:['https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Runeseeker%27s%20Call','https://poe2db.tw/us/Runeseekers_Call','https://poe2db.tw/us/The_Stars_Answer'],
  claim:/at least 10,000 Mana.*repeatedly triggers Starfall near you.*can’t recast while it’s active.*don’t cast Starfall separately/},
 {gear:"agnar",id:"picker-fangs-of-agnar",skill:"Fangs of Agnar",item:"Agnar",weapon:"Agnar (Two-handed Sword)",generic:"sword-2h",preview:true,
  urls:["https://pathofexile2.com/fullrelease#other","https://poe2db.tw/us/Agnar","https://poe2db.tw/us/Fangs_of_Agnar"],
  claim:/two walls of ice crystals, then slam to break them.*in one use/},
 {gear:"belmund-s-bane",id:"picker-batwing-brume",skill:"Batwing Brume",item:"Belmund’s Bane",weapon:"Belmund’s Bane (Dagger)",generic:"dagger",preview:true,
  urls:["https://www.youtube.com/watch?v=EbDVFY13mvw&t=123s","https://poe2db.tw/us/Belmunds_Bane","https://poe2db.tw/us/Batwing_Brume"],
  claim:/damaging bat swarm.*more Evasion.*Batwing Brume cannot Impale/},
 {gear:"benevolence",id:"picker-tear-through-reality",skill:"Tear Through Reality",item:"Benevolence",weapon:"Benevolence (One-handed Sword)",generic:"sword-1h",preview:true,
  urls:["https://pathofexile2.com/fullrelease#other","https://poe2db.tw/us/Benevolence","https://poe2db.tw/us/Tear_Through_Reality"],
  claim:/Dash through an enemy.*Ready Stance to leave a burning tear/},
 {gear:"elysium",id:"picker-siege-of-sands",skill:"Siege of Sands",item:"Elysium",weapon:"Elysium (One-handed Sword)",generic:"sword-1h",preview:true,
  urls:["https://pathofexile2.com/fullrelease#other","https://poe2db.tw/us/Elysium","https://poe2db.tw/us/Siege_of_Sands"],
  claim:/Channel, then dash.*Sand Mirages follow.*already carrying Wind Blades/},
 {gear:"oro-s-sacrifice",id:"picker-infernal-step",skill:"Infernal Step",item:"Oro’s Sacrifice",weapon:"Oro’s Sacrifice (Two-handed Sword)",generic:"sword-2h",preview:true,
  urls:["https://pathofexile2.com/fullrelease#other","https://poe2db.tw/us/Oros_Sacrifice","https://poe2db.tw/us/Infernal_Step"],
  claim:/Repeated uses build Sacrificial Flames.*take more Fire damage yourself/},
 {gear:"riptide",id:"picker-tasalios-charge",skill:"Tasalio’s Charge",item:"Riptide",weapon:"Riptide (Spear)",generic:"spear",preview:true,
  urls:["https://pathofexile2.com/fullrelease#other","https://poe2db.tw/us/Riptide","https://poe2db.tw/us/Tasalios_Charge"],
  claim:/This attack can’t Freeze.*already Frozen enemy.*consume its Freeze/},
 {gear:"windripper",id:"picker-perfect-squall",skill:"Perfect Squall",item:"Windripper",weapon:"Windripper (Bow)",generic:"bow",preview:true,
  urls:["https://pathofexile2.com/fullrelease#other","https://poe2db.tw/us/Windripper","https://poe2db.tw/us/Perfect_Squall"],
  claim:/Perfect Timing.*smaller squalls.*consume a Whirlwind it touches/},
 {gear:"lifesprig",id:"picker-mana-drain",skill:"Mana Drain",item:"Lifesprig",weapon:"Lifesprig (Attuned Wand)",
  generic:"other",
  urls:["https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20Item%3A%20Lifesprig","https://poe2db.tw/us/Attuned_Wand#Unique","https://poe2db.tw/us/Mana_Drain"],
  claim:/Mana Drain leeches Mana from an enemy.*Attuned Wand base.*Plant bonus is separate/},
 {gear:"ashcaller",id:"picker-burning-effigy",skill:"Burning Effigy",item:"Ashcaller",weapon:"Ashcaller (Searing Wand)",generic:"other",wrong:"lifesprig",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ashcaller","https://poe2db.tw/us/Searing_Wand#Unique","https://poe2db.tw/us/Burning_Effigy"],
  claim:/Raise a totem.*Ignited enemies.*Searing Wand base.*totem fires Molten Effusion/},
 {gear:"the-unborn-lich",id:"picker-feast-of-flesh",skill:"Feast of Flesh",item:"The Unborn Lich",weapon:"The Unborn Lich (Ravenous Staff)",generic:"other",wrong:"whispering-ice",
  urls:["https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20Prefix%20Desecrated%20Modifier%20no%20longer%20grants","https://poe2db.tw/us/Ravenous_Staff#Unique","https://poe2db.tw/us/Feast_of_Flesh"],
  claim:/Consume nearby corpses.*Life and Mana over time.*Ravenous Staff base.*not a random Desecrated modifier/},
 {gear:"the-watcher-in-the-dark",id:"picker-abyssal-pact",skill:"Abyssal Pact",item:"The Watcher in the Dark",weapon:"The Watcher in the Dark (Rotwood Oar)",generic:"other",wrong:"the-unborn-lich",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Watcher%20in%20the%20Dark","https://poe2db.tw/us/Rotwood_Oar#Unique","https://poe2db.tw/us/Abyssal_Pact"],
  claim:/Cast Abyssal Pact.*minion that can take damage.*Physical damage around that minion.*Rotwood Oar skill, not Lightless Stalker/},
 {gear:"fairgraves-curse",id:"picker-phantasmal-arrow",skill:"Phantasmal Arrow",item:"Fairgraves’ Curse",weapon:"Fairgraves’ Curse (Artillery Bow)",generic:"bow",wrong:"windripper",
  urls:["https://pathofexile2.com/community/post/683#updated-patch-notes:~:text=Fairgraves%27%20Curse","https://poe2db.tw/us/Artillery_Bow#Unique","https://poe2db.tw/us/Phantasmal_Arrow"],
  claim:/Fire an arrow.*explodes after a short delay.*Spectral Fire is a separate debuff/},
 {gear:"makoto",id:"picker-perfect-draw",skill:"Perfect Draw",item:"Makoto",weapon:"Makoto (Cursed Blade)",generic:"sword-2h",wrong:"shiversting",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Makoto","https://poe2db.tw/us/Makoto","https://poe2db.tw/us/Perfect_Draw"],
  claim:/sheathe your sword.*Perfect Timing to slash/},
 {gear:"penance",id:"picker-graven-stakes",skill:"Load Graven Stakes",item:"Penance",weapon:"Penance (Conscripted Instrument)",generic:"crossbow",wrong:"the-last-lament",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Penance","https://poe2db.tw/us/Penance","https://poe2db.tw/us/Graven_Stakes"],
  claim:/Load your crossbow.*Impale.*explode.*reload these stakes manually/},
 {gear:"shattered-moon",id:"picker-arohonguis-bloodmoon",skill:"Arohongui’s Bloodmoon",item:"Shattered Moon",weapon:"Shattered Moon (Frigid Wand)",generic:"other",wrong:"ashcaller",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Shattered%20Moon","https://poe2db.tw/us/Shattered_Moon","https://poe2db.tw/us/Arohonguis_Bloodmoon"],
  claim:/Cast to create a frozen moon.*Cast again.*Cold damage on impact/},
 {gear:"shiversting",id:"picker-arctic-cyclone",skill:"Arctic Cyclone",item:"Shiversting",weapon:"Shiversting (Bastard Sword)",generic:"sword-2h",wrong:"makoto",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Shiversting","https://vaal.tools/uniques/shiversting/","https://poe2db.tw/us/Arctic_Cyclone"],
  claim:/Channel to spin forward.*two-handed sword.*enemies around you/},
 {gear:"the-flame-of-hope",id:"picker-blazing-vortex",skill:"Blazing Vortex",item:"The Flame of Hope",weapon:"The Flame of Hope (Tribal Bow)",generic:"bow",wrong:"windripper",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Flame%20of%20Hope","https://poe2db.tw/us/The_Flame_of_Hope","https://poe2db.tw/us/Blazing_Vortex"],
  claim:/Shoot an arrow.*fiery vortex.*Fire damage over time/},
 {gear:"bow-the-thaumic-draw",id:"picker-mana-tempest",skill:"Mana Tempest",item:"The Thaumic Draw",option:"Bow + The Thaumic Draw",weapon:"Bow + The Thaumic Draw (Volant Quiver)",generic:"bow",wrong:"the-flame-of-hope",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Thaumic%20Draw","https://poe2db.tw/us/The_Thaumic_Draw","https://poe2db.tw/us/Mana_Tempest"],
  claim:/Cast a storm.*spells that cost Mana.*drains your Mana.*benefits also apply to attacks/},
 {gear:"viper-s-pledge",id:"picker-blood-sacrifice",skill:"Blood Sacrifice",item:"Viper’s Pledge",weapon:"Viper’s Pledge (Bloodletting Dagger)",generic:"dagger",wrong:"belmund-s-bane",baseControl:"Bloodletting Dagger",vaal:true,noPatch:true,
  urls:["https://vaal.tools/uniques/viper_s_pledge/","https://vaal.tools/skills/blood_sacrifice/"],claim:/Sacrifice some of your Life to gain Blood Sacrament.*Attack Hits always inflict Bleeding.*enemies in your Presence gain Corrupted Blood/},
 {gear:"sable-edge",id:"picker-feasting-blade",skill:"Feasting Blade",item:"Sable Edge",weapon:"Sable Edge (Covetous Blade)",generic:"sword-2h",wrong:"shiversting",baseControl:"Covetous Blade",vaal:true,
  urls:["https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Sable%20Edge.%20%28previously%20Rod%20of%20Enervation%29","https://vaal.tools/uniques/sable_edge/","https://vaal.tools/skills/feasting_blade/"],claim:/Life Leech builds Blood Tithe instead of healing you/},
 {gear:"ervig-s-ruin",id:"picker-fungal-terrain",skill:"Fungal Terrain",item:"Ervig’s Ruin",weapon:"Ervig’s Ruin (Druidic Staff)",generic:"other",wrong:"screamcatcher",baseControl:"Druidic Staff",vaal:true,
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ervig%27s%20Ruin","https://vaal.tools/uniques/ervig_s_cane/","https://vaal.tools/skills/fungal_terrain/"],claim:/mushrooms that explode when touched by enemies/},
 {gear:"screamcatcher",id:"picker-staff-unleash",skill:"Unleash",item:"Screamcatcher",weapon:"Screamcatcher (Roaring Staff)",generic:"other",wrong:"the-unborn-lich",
  urls:["https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Screamcatcher","https://poe2db.tw/us/Roaring_Staff#Unique","https://vaal.tools/skills/unleash_2/"],
  claim:/Cast Unleash from the Roaring Staff base.*next repeatable spell repeats twice if it has no cooldown/},
];

(async () => {
 const b=await browser.launch({executablePath});
 try {
  for (const width of [320,390,1280,1920]) {
   const ctx=await b.newContext({viewport:{width,height:850}});
   try {
    await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const page=await ctx.newPage();page.setDefaultTimeout(12000);
    await page.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});
    await page.locator('#skill-synergy-picker[open]').waitFor();
    // The desktop patch backdrop loads on navigation, not on Picker changes.
    if(width>=741)await page.waitForFunction(()=>{
     const stage=document.getElementById('guide-backdrop');
     const images=[...stage.querySelectorAll('img[src]')];
     return stage.dataset.view==='p100'&&!stage.hidden&&images.length>0&&images.every(img=>img.complete&&img.naturalWidth>0);
    });
    const main=page.locator('#synergy-weapon'), second=page.locator('#synergy-swap'), skills=page.locator('#synergy-skill'), result=page.locator('#synergy-result'), status=page.locator('#synergy-status');
    const choices=()=>skills.locator('option').evaluateAll(list=>list.map(o=>o.value).filter(Boolean).sort());
    assert.equal(await main.locator('option[value="whispering-ice"]').innerText(),'The Whispering Ice');
    assert.equal(await second.locator('option[value="whispering-ice"]').innerText(),'The Whispering Ice');
    const namedLabels=["Adonia’s Ego","Agnar","Ashcaller","Atziri’s Contempt","Atziri’s Rule","Belmund’s Bane","Benevolence","Bow + The Thaumic Draw","Elysium","Ervig’s Ruin","Fairgraves’ Curse","Fury of the King","Lifesprig","Liminal Coil","Makoto","Nightfall","Oro’s Sacrifice","Penance","Riptide","Runeseeker’s Call","Sable Edge","Screamcatcher","Shattered Moon","Shiversting","The Flame of Hope","The Last Lament","The Ordained","The Unborn Lich","The Watcher in the Dark","The Whispering Ice","Twisted Empyrean","Viper’s Pledge","Windripper"];
    // The alphabetical order changes, not the exact original named coverage.
    assert.deepEqual([...namedLabels].sort(),['Adonia’s Ego','Atziri’s Rule','The Last Lament','The Whispering Ice','Twisted Empyrean','Atziri’s Contempt','The Ordained','Fury of the King','Nightfall',...solos.map(s=>s.option||s.item)].sort());
    for (const control of [main,second]) {
      assert.deepEqual(await control.locator('optgroup[label="Named unique weapons and offhands"] option').allTextContents(),namedLabels);
    }
    assert.equal(await page.locator('#synergy-scope > p').nth(1).innerText(),'If a skill needs an Armoured Shield, a Buckler or an unspecified offhand won’t count. For a Unique’s skill, pick that exact item, not the regular weapon type.');
    const requests=[];
    // The footer independently lazy-loads its two exact promo assets when scrolled into view.
    // Every other request must still be absent while changing equipment.
    const promoAssets=await page.evaluate(()=>{
     const t=document.getElementById('release-streamer-promo-template');
     return t?[t.dataset.poster,t.dataset.video].filter(Boolean).map(url=>new URL(url,location.href).href):[];
    });
    page.on('request',r=>{if(!promoAssets.includes(r.url()))requests.push(r.url());});
    await second.selectOption('whispering-ice');
    assert.deepEqual(await choices(),[]);
    assert.ok(await skills.isDisabled());
    await second.selectOption('');
    await main.selectOption('other');
    assert.deepEqual(await choices(),[]);
    await main.selectOption('quarterstaff');
    assert.deepEqual(await choices(),['p100-checked-frost-wall','p100-sk-6','picker-falling-thunder','picker-frozen-locus','picker-killing-palm','picker-tempest-bell','picker-tempest-flurry'],'Quarterstaff is not The Whispering Ice');
    await main.selectOption('whispering-ice');
    assert.deepEqual(await choices(),ids);
    await skills.selectOption('picker-heart-of-ice');
    assert.ok((await status.innerText()).includes('Listed weapon requirement met: '+item));
    assert.match(await result.innerText(),/With Heart of Ice active, get enemies into your Presence.*Chilled/);
    assert.match(await result.innerText(),/affected enemies are in front of you.*consume their Chill or Freeze.*improve its bolts/);
    assert.match(await result.innerText(),/not just a staff.*Keep the staff equipped for both steps/s);
    assert.deepEqual(await result.locator('li a').evaluateAll(list=>list.map(a=>a.href)),['https://poe2db.tw/us/Heart_of_Ice','https://poe2db.tw/us/Icestorm']);
    assert.equal(await result.getByRole('link',{name:/The Whispering Ice item/}).getAttribute('href'),'https://poe2db.tw/us/The_Whispering_Ice');

    await main.selectOption('crossbow');
    assert.doesNotMatch(await result.innerText(),/Icestorm|Heart of Ice/);
    await second.selectOption('whispering-ice');
    assert.deepEqual(await choices(),['p100-sk-18','p100-sk-18-explosive-grenade','p100-sk-2','p100-sk-3','p100-sk-6-fragmentation-rounds','picker-glacial-bolt','picker-permafrost-bolts',...ids].sort());
    assert.match(await skills.locator('option[value="picker-icestorm"]').innerText(),/Set 2 needed/);
    await skills.selectOption('picker-icestorm');
    assert.ok((await status.innerText()).includes('Set 2 only: switch to '+item));
    assert.equal(await result.getByText('Requires: '+item+' · Switch to your second weapon set.',{exact:true}).count(),1);
    assert.equal(await result.getByText('Requires: '+item+' · Stay on your second weapon set.',{exact:true}).count(),1);
    await second.selectOption('');
    assert.doesNotMatch(await result.innerText(),/Icestorm|Heart of Ice/);
    assert.equal(await main.locator('option[value="adonias-ego"]').innerText(),'Adonia’s Ego');
    assert.equal(await second.locator('option[value="adonias-ego"]').innerText(),'Adonia’s Ego');
    await main.selectOption('whispering-ice');
    assert.deepEqual(await choices(),ids,'the named staff does not satisfy the named wand');
    await main.selectOption('adonias-ego');
    assert.deepEqual(await choices(),wandIds);
    await skills.selectOption('picker-power-siphon');
    assert.ok((await status.innerText()).includes('Listed weapon requirement met: '+wand));
    assert.match(await result.innerText(),/highlighted as being in Culling range.*grants a Power Charge/);
    assert.match(await result.innerText(),/maximum Power Charges.*consume all of them for its elemental buff/);
    assert.match(await result.innerText(),/generic wand does not prove that it grants Pinnacle of Power/);
    assert.deepEqual(await result.locator('li a').evaluateAll(list=>list.map(a=>a.href)),['https://poe2db.tw/us/Power_Siphon','https://poe2db.tw/us/Pinnacle_of_Power']);
    assert.equal(await result.getByRole('link',{name:/Adonia’s Ego item/}).getAttribute('href'),'https://poe2db.tw/us/Adonias_Ego');
    await main.selectOption('other');
    assert.deepEqual(await choices(),[]);
    assert.doesNotMatch(await result.innerText(),/Power Siphon|Pinnacle of Power/);
    await second.selectOption('adonias-ego');
    assert.deepEqual(await choices(),wandIds);
    assert.match(await skills.locator('option[value="picker-pinnacle-of-power"]').innerText(),/Set 2 needed/);
    await skills.selectOption('picker-pinnacle-of-power');
    assert.ok((await status.innerText()).includes('Set 2 only: switch to '+wand));
    assert.equal(await result.getByText('Requires: '+wand+' · Switch to your second weapon set.',{exact:true}).count(),1);
    assert.equal(await result.getByText('Requires: '+wand+' · Stay on your second weapon set.',{exact:true}).count(),1);
    const alternate=page.locator('#synergy-alternate-choices');
    const soloResult=async(s,set)=>{
     assert.equal(await result.locator('h3').innerText(),s.skill+' · Granted by '+s.item);
     assert.equal(await result.locator('[data-weapon-result]').innerText(),set===1
      ?'Set 1: use this skill with '+s.weapon+' equipped.'
      :'Set 2: switch to '+s.weapon+' before using this skill.');
     assert.match(await result.innerText(),s.claim);
     assert.equal(await result.getByRole('link',{name:s.preview?'GGG 1.0 showcase ↗':'GGG 1.0 patch notes ↗',exact:true}).count(),s.noPatch?0:1);
     if(s.preview)assert.doesNotMatch(await result.locator('p').nth(2).innerText(),/\d|gameplay.tested|guaranteed|obtainable/i);
     assert.equal(await result.getByText('Item-granted skill only.',{exact:true}).count(),1);
     const separate=result.locator('[data-synergy-different-skill]');
     const example=s.gear==='twisted-empyrean'?['molten-blast','Different skill example: Molten Blast uses this mace’s Fire-to-Cold conversion. See Try a setup with a Unique item below.']:s.gear==='lifesprig'?['entangle','Different skill example: Entangle uses the reworked wand’s Plant bonus. See Try a setup with a Unique item below.']:null;
     assert.equal(await separate.count(),example?1:0,s.item+' exact separate skill example');
     if(example){
      assert.equal(await separate.getAttribute('data-synergy-different-skill'),example[0]);
      assert.equal(await separate.innerText(),example[1]);assert.ok(await separate.isVisible());
      assert.equal(await separate.locator('a,button').count(),0);
     }
     assert.equal(await result.locator('ol,section').count(),0);
     const cNote=result.locator('[data-announced-picker-patch]');
     const isVortex=s.id==='picker-blazing-vortex';
     assert.equal(await cNote.count(),isVortex?1:0,s.item+' scoped patch note');
     if(isVortex){
      assert.equal(await cNote.getAttribute('data-announced-picker-patch'),s.id);
      assert.equal(await cNote.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
     }
     const hotfix=result.locator('[data-tornado-hotfix101]');
     assert.equal(await hotfix.count(),isVortex?1:0,s.item+' scoped 1.0.1 Hotfix 3 note');
     if(isVortex){
      assert.equal(await hotfix.getAttribute('data-tornado-hotfix101'),s.id);
      assert.equal(await hotfix.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
      assert.match(await hotfix.innerText(),/Chaining projectiles can be copied again.*Returning projectiles still cannot be copied/);
     }
     assert.deepEqual(await result.locator('a[target="_blank"]').evaluateAll(a=>a.map(x=>x.href)),isVortex?['https://pathofexile2.com/community/post/12865','https://pathofexile2.com/community/post/25208',...s.urls]:s.urls);
     if(s.gear==='shiversting'){
      const itemLink=result.getByRole('link',{name:'Exact Unique item (Vaal Tools) ↗',exact:true});
      assert.equal(await itemLink.getAttribute('href'),'https://vaal.tools/uniques/shiversting/');
      assert.equal(await result.locator('a[href*="Bastard_Sword"]').count(),0);
     }
     if(s.vaal)assert.equal(await result.getByRole('link',{name:'Exact Unique item (Vaal Tools) ↗',exact:true}).getAttribute('href'),s.urls[s.noPatch?0:1]);
     const currentItem=result.locator('a:not([target])');
     assert.equal(await currentItem.count(),s.gear==='liminal-coil'?1:0,s.item+' exact internal guide link');
     if(s.gear==='liminal-coil')assert.equal(await currentItem.getAttribute('href'),'#item=unique%3Aliminal-coil%3Aregular');
     if(s.urls.length===3||s.noPatch)assert.equal(await result.locator('a').last().innerText(),s.vaal?'Skill card (Vaal Tools) ↗':s.gear==='screamcatcher'?'Spell card (Vaal Tools) ↗':'Skill card (PoE2DB) ↗');
     assert.match(await status.innerText(),new RegExp('Set '+set+':'));
    };
    const screenshot=async(s,set)=>{
     if(!process.env.KOC_RECEIPT_DIR||width===1280)return;
     await result.screenshot({path:require('node:path').join(process.env.KOC_RECEIPT_DIR,engine+'-'+width+'-'+s.gear+'-set'+set+'.png')});
    };
    await second.selectOption('');
    await main.selectOption('nightfall');
    assert.deepEqual(await choices(),['picker-soaring-midnight'],'existing standalone fallback survives');
    await skills.selectOption('picker-soaring-midnight');
    assert.match(await result.innerText(),/Item-granted skill only\./);
    for(const s of solos){
     await second.selectOption('');
     if(s.generic){
      await main.selectOption(s.generic);
      assert.ok(!(await choices()).includes(s.id),'ordinary base type does not grant the named skill');
     }
     if(s.gear==='shiversting'){
      assert.equal(await main.locator('option').filter({hasText:/Runeforged Bastard Sword/i}).count(),0);
      assert.equal(await second.locator('option').filter({hasText:/Runeforged Bastard Sword/i}).count(),0);
     }
     if(s.baseControl)for(const set of [main,second]){
      const labels=await set.locator('option').allTextContents();
      assert.ok(!labels.some(label=>[s.baseControl,'Runeforged '+s.baseControl,'Runemastered '+s.baseControl].includes(label)),s.item+' ordinary and forged bases have no named selector');
     }
     if(s.wrong){
      await main.selectOption(s.wrong);
      assert.ok(!(await choices()).includes(s.id),'a different named weapon cannot unlock '+s.skill);
     }
     await main.selectOption(s.gear);
     assert.deepEqual(await choices(),[s.id],'named Set 1 equips only the exact solo');
     assert.equal(await skills.locator('option[value="'+s.id+'"]').innerText(),s.skill);
     await skills.selectOption(s.id);
     await soloResult(s,1);
     await screenshot(s,1);
     await second.selectOption(s.gear);
     assert.deepEqual(await choices(),[s.id],'same exact item on both sets is offered once');
     await soloResult(s,1);
     await main.selectOption('');
     assert.deepEqual(await choices(),[],'setting only Set 2 is not enough');
     await main.selectOption('other');
     assert.deepEqual(await choices(),[s.id]);
     assert.equal(await skills.locator('option[value="'+s.id+'"]').innerText(),s.skill+' (Set 2 needed)');
     await skills.selectOption(s.id);
     await soloResult(s,2);
     await screenshot(s,2);
     await second.selectOption('');
     assert.deepEqual(await choices(),[],'generic gear cannot grant the named solo');
     assert.equal(await skills.inputValue(),'');
     assert.equal(await result.locator('[data-synergy-different-skill]').count(),0,'cleared exact selection removes separate example');
    }
    // Twisted Empyrean is already a named Picker option. Test its separate
    // worked skill without adding any option, changing receipt counts, or treating Molten Blast as granted.
    const twisted={gear:"twisted-empyrean",id:"picker-starborn-onslaught",skill:"Starborn Onslaught",item:"Twisted Empyrean",weapon:"Twisted Empyrean (Two-handed Mace)",
     urls:["https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Twisted%20Empyrean","https://poe2db.tw/us/Twisted_Empyrean","https://poe2db.tw/us/Starborn_Onslaught"],
     claim:/Chill or Freeze enemies to build 20 Glory.*adds 1[.]5 seconds to the attack time.*not its total attack time/};
    await main.selectOption('mace');assert.ok(!(await choices()).includes(twisted.id));
    assert.equal(await result.locator('[data-synergy-different-skill]').count(),0);
    await main.selectOption(twisted.gear);assert.deepEqual(await choices(),[twisted.id]);
    await skills.selectOption(twisted.id);await soloResult(twisted,1);
    await second.selectOption(twisted.gear);await main.selectOption('other');
    assert.deepEqual(await choices(),[twisted.id]);await skills.selectOption(twisted.id);await soloResult(twisted,2);
    await second.selectOption('');assert.deepEqual(await choices(),[]);
    assert.equal(await result.locator('[data-synergy-different-skill]').count(),0);
    // A named quiver is a complete bow loadout, never an offhand borrowed from the other set.
    await main.selectOption('bow');
    await second.selectOption('crossbow');
    assert.ok(!(await choices()).includes('picker-mana-tempest'));
    await second.selectOption('bow-the-thaumic-draw');
    await skills.selectOption('picker-mana-tempest');
    await soloResult(solos.find(s=>s.id==='picker-mana-tempest'),2);
    assert.doesNotMatch(await result.innerText(),/Archmage/);
    await second.selectOption('the-flame-of-hope');
    assert.ok(!(await choices()).includes('picker-mana-tempest'));
    assert.equal(await skills.inputValue(),'');
    await second.selectOption('');
    const staff=solos.find(s=>s.gear==='screamcatcher');
    for(const other of ['quarterstaff','atziris-rule','whispering-ice','the-unborn-lich','the-watcher-in-the-dark']){
     await main.selectOption(other);
     assert.ok(!(await choices()).includes(staff.id));
    }
    await second.selectOption(staff.gear);
    await skills.selectOption('picker-abyssal-pact');
    await alternate.getByRole('button',{name:'See Unleash',exact:true}).press('Enter');
    await soloResult(staff,2);
    assert.ok(await result.locator('h3').evaluate(e=>document.activeElement===e));
    assert.doesNotMatch(await result.innerText(),/Eternal Screams|Support|Ascendancy/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await second.selectOption('');
    assert.ok(!(await choices()).includes(staff.id));
    const [coil,stars]=solos;
    await main.selectOption(coil.gear);
    await second.selectOption(stars.gear);
    assert.deepEqual(await choices(),[coil.id,stars.id].sort());
    await skills.selectOption(coil.id);
    await soloResult(coil,1);
    assert.match(await alternate.innerText(),/Separate choices on Set 2.*These don’t use Coiling Bolts/s);
    await alternate.getByRole('button',{name:'See '+stars.skill,exact:true}).press('Enter');
    await soloResult(stars,2);
    assert.ok(await result.locator('h3').evaluate(e=>document.activeElement===e));
    assert.match(await alternate.innerText(),/Separate choices on Set 1.*These don’t use The Stars Answer/s);
    await second.selectOption('');
    assert.deepEqual(await choices(),[coil.id]);
    assert.equal(await skills.inputValue(),'');
    assert.equal(await result.locator('ol,section').count(),0);
    assert.deepEqual(await requests,[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'px: existing pairings/solo preserved, '+solos.length+' exact named solos in both sets, independent choices, exact three links, no extra fetch');
   } finally { await ctx.close(); }
  }
 } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
