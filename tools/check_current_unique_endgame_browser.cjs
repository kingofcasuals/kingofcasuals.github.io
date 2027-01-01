const A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),e=process.env.GUIDE_BROWSER||'chromium';
const src=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const props=require('../docs/poe2/data/item-properties-1.0.json');
const rollIds=['unique:hysseg-s-claw:regular','unique:spiteful-floret:regular','unique:flesh-crucible:regular','unique:prism-of-belief:regular'];
const rolls=rollIds.map(id=>({id,name:src[id].name,slot:src[id].slot,
 triples:props[id].filter(([label])=>label!=='Jewel limit'&&label!=='How to get it')}));
const routes=Object.entries(props).filter(([id])=>id.startsWith('unique:')).flatMap(([id,lines])=>
 lines.filter(([label,text])=>label==='How to get it'&&text.includes('Xesht')).map(([,text,url])=>({id,text,url,name:src[id].name})));
A.equal(rolls.reduce((n,r)=>n+r.triples.length,0),10);
A.equal(routes.length,7);
const mists=[
 [
  "unique:pragmatism:regular",
  "https://poe2db.tw/us/Pragmatism#:~:text=Dropped%20by"
 ],
 [
  "unique:the-burden-of-shadows:regular",
  "https://poe2db.tw/us/The_Burden_of_Shadows#:~:text=Dropped%20by"
 ],
 [
  "unique:from-nothing:regular",
  "https://poe2db.tw/us/From_Nothing#:~:text=Dropped%20by"
 ],
 [
  "unique:ingenuity:regular",
  "https://poe2db.tw/us/Ingenuity#:~:text=Dropped%20by"
 ]
];
A.equal(Object.values(props).flat().filter(([label,text])=>label==='How to get it'&&text.includes('Crux of Nothingness')).length,mists.length);
A.equal(routes.filter(r=>src[r.id].slot==='Amulet').length,3);
A.equal(rolls[0].triples[0][0],'Minion damage (base implicit)');
A.match(rolls[2].triples[0][1],/10–20% less in one category/);
A.match(rolls[3].triples[0][1],/\+1–3 levels to the skill named on the jewel/);
const trialmasterText='Trial of Chaos: Can drop from The Trialmaster.';
const trialmaster=[
 ['unique:glimpse-of-chaos:regular','https://poe2db.tw/us/Glimpse_of_Chaos#:~:text=Dropped%20by'],
 ['unique:hateforge:regular','https://poe2db.tw/us/Hateforge#:~:text=Dropped%20by'],
 ['unique:mahuxotl-s-machination:regular','https://poe2db.tw/us/Mahuxotls_Machination#:~:text=Dropped%20by'],
 ['unique:the-adorned:regular','https://poe2db.tw/us/The_Adorned#:~:text=Dropped%20by'],
 ['unique:zerphi-s-genesis:regular','https://poe2db.tw/us/Zerphis_Genesis#:~:text=Dropped%20by'],
];
A.equal(Object.values(props).flat().filter(([label,text])=>label==='How to get it'&&text===trialmasterText).length,5);
const olrothText='Expedition: Can drop from Olroth, Origin of the Fall.';
const olroth=[
 ['unique:svalinn:regular','Svalinn'],
 ['unique:keeper-of-the-arc:regular','Keeper_of_the_Arc'],
 ['unique:olroth-s-resolve:regular','Olroths_Resolve'],
 ['unique:olrovasara:regular','Olrovasara'],
];
A.equal(Object.values(props).flat().filter(([label,text])=>label==='How to get it'&&text===olrothText).length,4);
const kosisText="Delirium: Can drop from Kosis, The Revelation.";
const kosis=[
 [
  "unique:assailum:regular",
  "Assailum"
 ],
 [
  "unique:collapsing-horizon:regular",
  "Collapsing_Horizon"
 ],
 [
  "unique:megalomaniac:regular",
  "Megalomaniac"
 ],
 [
  "unique:melting-maelstrom:regular",
  "Melting_Maelstrom"
 ],
 [
  "unique:perfidy:regular",
  "Perfidy"
 ],
 [
  "unique:strugglescream:regular",
  "Strugglescream"
 ]
];
A.equal(Object.values(props).flat().filter(([label,text])=>label==='How to get it'&&text===kosisText).length,6);
const arbiters={
 "Ash": [
  [
   "unique:ab-aeterno:regular",
   "Ab_Aeterno"
  ],
  [
   "unique:morior-invictus:regular",
   "Morior_Invictus"
  ],
  [
   "unique:prism-of-belief:regular",
   "Prism_of_Belief"
  ],
  [
   "unique:sacred-flame:regular",
   "Sacred_Flame"
  ],
  [
   "unique:sine-aequo:regular",
   "Sine_Aequo"
  ],
  [
   "unique:solus-ipse:regular",
   "Solus_Ipse"
  ]
 ],
 "Divinity": [
  [
   "unique:decree-of-acuity:regular",
   "Decree_of_Acuity"
  ],
  [
   "unique:decree-of-flight:regular",
   "Decree_of_Flight"
  ],
  [
   "unique:decree-of-loyalty:regular",
   "Decree_of_Loyalty"
  ],
  [
   "unique:opportunity:regular",
   "Opportunity"
  ],
  [
   "unique:the-ordained:regular",
   "The_Ordained"
  ]
 ]
};
const arbiterText=boss=>'Can drop from The Arbiter of '+boss+'.';
for(const [boss,items] of Object.entries(arbiters))A.equal(Object.values(props).flat().filter(([label,value])=>label==='How to get it'&&value===arbiterText(boss)).length,items.length);
const zarokh=[
 ["unique:against-the-darkness:regular", "Against_the_Darkness", "The Desperate Alliance"],
 ["unique:sandstorm-visage:regular", "Sandstorm_Visage", "The Changing Seasons"],
 ["unique:temporalis:regular", "Temporalis", "The Last Flame"],
 ["unique:safrin-s-resolve:regular", "Safrins_Resolve", "The Burden of Leadership"],
 ["unique:zaida-s-longevity:regular", "Zaidas_Longevity", "The Burden of Leadership"],
 ["unique:eshtera-s-path:regular", "Eshteras_Path", "The Burden of Leadership"],
];
const zarokhText=relic=>'Trial of the Sekhemas: Can drop from Zarokh, the Temporal with '+relic+' applied.';
const legacySekhema=['unique:sekhema-s-resolve-cold:regular','unique:sekhema-s-resolve-fire:regular','unique:sekhema-s-resolve-lightning:regular','unique:blessed-bonds:regular'];
const zarokhRelics=[
 ["unique:the-burden-of-leadership:regular","The_Burden_of_Leadership"],
 ["unique:the-changing-seasons:regular","The_Changing_Seasons"],
 ["unique:the-desperate-alliance:regular","The_Desperate_Alliance"],
 ["unique:the-last-flame:regular","The_Last_Flame"],
 ["unique:the-peacemaker-s-draught:regular","The_Peacemakers_Draught"],
];
const directRelicDrop="Dropped by Zarokh, the Temporal.";
const allZarokh=Object.entries(props).flatMap(([id,lines])=>lines.filter(([label,value])=>label==='How to get it'&&value.includes('Zarokh')).map(([,value,url])=>[id,value,url]));
A.deepEqual(allZarokh.sort((a,b)=>a[0].localeCompare(b[0])),[
 ...zarokh.map(([id,slug,relic])=>[id,zarokhText(relic),'https://poe2db.tw/us/'+slug+'#:~:text=Dropped%20by']),
 ...zarokhRelics.map(([id,slug])=>[id,directRelicDrop,'https://poe2db.tw/us/'+slug])
].sort((a,b)=>a[0].localeCompare(b[0])));
A.equal(zarokh.length,6);
A.equal(zarokhRelics.length,5);
for(const id of legacySekhema) A.ok(!(props[id]||[]).some(([label,value])=>label==='How to get it'&&value.includes('Zarokh')),id);
const newBossRoutes=[
 ["unique:forgotten-warden:regular", "Body armour", "Ritual: Can drop from The Bodach.", "https://poe2db.tw/us/Forgotten_Warden#:~:text=Dropped%20by"],
 ["unique:liminal-coil:regular", "Wand", "Ritual: Can drop from The Bodach.", "https://poe2db.tw/us/Liminal_Coil#:~:text=Dropped%20by"],
 ["unique:periphery:regular", "Bow", "Ritual: Can drop from The Bodach.", "https://poe2db.tw/us/Periphery#:~:text=Dropped%20by"],
 ["unique:sylvan-s-effigy:regular", "Sceptre", "Ritual: Can drop from The Bodach.", "https://poe2db.tw/us/Sylvans_Effigy#:~:text=Dropped%20by"],
 ["unique:vestige-of-darkness:regular", "Helmet", "Ritual: Can drop from The Bodach.", "https://poe2db.tw/us/Vestige_of_Darkness#:~:text=Dropped%20by"],
 ["unique:grip-of-kulemak:regular", "Ring", "Abyss: Can drop from Vessel of Kulemak.", "https://poe2db.tw/us/Grip_of_Kulemak#:~:text=Drops%20from%20Vessel%20of%20Kulemak"],
 ["unique:the-unborn-lich:regular", "Staff", "Abyss: Can drop from Vessel of Kulemak.", "https://poe2db.tw/us/The_Unborn_Lich#:~:text=Drops%20from%20Vessel%20of%20Kulemak"],
 ["unique:darkness-enthroned:regular", "Belt", "Abyss: Can drop from Vessel of Kulemak.", "https://poe2db.tw/us/Vessel_of_Kulemak#:~:text=Darkness%20Enthroned"],
 ["unique:undying-hate:regular", "Jewel", "Abyss: Can drop from Vessel of Kulemak.", "https://poe2db.tw/us/Vessel_of_Kulemak#:~:text=Undying%20Hate"],
 ["unique:twisted-empyrean:regular", "Two Hand Mace", "Expedition: Can drop from The Aberration.", "https://poe2db.tw/us/Twisted_Empyrean#:~:text=Dropped%20by"],
 ["unique:eyes-of-the-runefather:regular", "Shield", "Expedition: Runeforge Venerable Starlit Ore from The Aberration.", "https://poe2db.tw/us/Eyes_of_the_Runefather#:~:text=Runeforging%3A%20Venerable%20Starlit%20Ore"],
 ["unique:the-unleashed:regular", "Body armour", "Expedition: Runeforge Revered Starlit Ore from The Aberration.", "https://poe2db.tw/us/The_Unleashed#:~:text=Runeforging%3A%20Revered%20Starlit%20Ore"],
];
const newBossRoutePattern=/The Bodach|Vessel of Kulemak|The Aberration/;
const excludedBossContext=['unique:heroic-tragedy:regular','socketable:carved-cunning:regular','unique:atziri-s-rule:regular','unique:atziri-s-contempt:regular','unique:atziri-s-splendour:regular','unique:atziri-s-step:regular','unique:flesh-crucible:regular','unique:drillneck:regular'];
const masterReachRoute=['unique:the-master-s-reach:regular','Chance to drop from the fully empowered Vessel of Kulemak.','https://www.pathofexile.com/forum/view-thread/3975218'];
A.equal(newBossRoutes.length,12);
A.deepEqual(Object.entries(props).flatMap(([id,lines])=>lines.filter(([label,text])=>label==='How to get it'&&newBossRoutePattern.test(text)).map(([,text,url])=>[id,text,url])).sort((a,b)=>a[0].localeCompare(b[0])),
 [...newBossRoutes.map(([id,,text,url])=>[id,text,url]),masterReachRoute].sort((a,b)=>a[0].localeCompare(b[0])));
for(const id of excludedBossContext) A.ok(!(props[id]||[]).some(([label])=>label==='How to get it'),id);
const starlitRecipes=[
 ["unique:eventide-petals:regular", "Amulet", "Expedition: Runeforge Veridical Starlit Ore.", "https://poe2db.tw/us/Eventide_Petals#:~:text=Runeforging%3A%20Veridical%20Starlit%20Ore"],
 ["unique:duality:regular", "Warstaff", "Expedition: Runeforge Warding Starlit Ore.", "https://poe2db.tw/us/Duality#:~:text=Runeforging%3A%20Warding%20Starlit%20Ore"],
 ["unique:serle-s-grit:regular", "Mace", "Expedition: Runeforge Starlit Ore.", "https://poe2db.tw/us/Serles_Grit#:~:text=Runeforging%3A%20Starlit%20Ore"],
];
A.equal(Object.values(props).flat().filter(([label,text])=>label==='How to get it'&&text.includes('Runeforge')&&text.includes('Starlit Ore')).length,5);
const host=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await b.newPage({viewport:{width,height:820}});
   p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
   const open=async id=>{
    if(e==='webkit'&&width===1920)await p.goto('about:blank');
    await p.goto(host+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:src[id].name+' item details',exact:true});
    await panel.locator(id==='unique:uhtred-s-chalice:regular'?'[data-current-unique-reference]':'[data-reviewed-properties]').waitFor();
    return panel;
   };
   // Exact closed-card drop report, without extending acquisition to related variants.
   await p.goto(host+'#items');
   const query=p.getByRole('combobox',{name:'Search item catalogue'}),version=p.getByRole('combobox',{name:'Version'});
   await version.selectOption('current');await query.fill('Svalinn');
   const regular='unique:svalinn:regular',upgraded='unique:svalinn:runemastered',rune='socketable:legacy-of-svalinn:regular';
   const btn=id=>p.locator('button[data-item-id='+JSON.stringify(id)+']');
   const card=id=>btn(id).locator('..');
   const cue=card(regular).locator(':scope > [data-item-reported-drop]');
   await cue.waitFor();
   A.equal(await cue.innerText(),'Reported drop: Olroth, Origin of the Fall (Expedition).');
   A.equal(await p.locator('[data-item-reported-drop]').count(),1);
   for(const id of [upgraded,rune]){
    await btn(id).waitFor();A.equal(await card(id).locator('[data-item-reported-drop]').count(),0,id);
   }
   A.equal(await card(regular).getByRole('region',{name:'Svalinn item details',exact:true}).count(),0);
   const before=await p.evaluate(()=>({hash:location.hash,length:history.length}));
   await btn(regular).press('Enter');
   const report=card(regular).getByRole('region',{name:'Svalinn item details',exact:true}).locator('[data-item-acquisition]');
   await report.waitFor();
   A.equal(await report.innerText(),'Reported: '+olrothText+' PoE2DB ↗ · Path of Muffins · 1.0.1 (Dec 24, 2026) ↗');
   A.deepEqual(await report.locator('a').evaluateAll(xs=>xs.map(x=>[x.getAttribute('href'),x.target,x.rel])),[
    ['https://poe2db.tw/us/Svalinn#:~:text=Dropped%20by','_blank','noopener noreferrer'],
    ['https://pathofmuffins.com/uniques/svalinn','_blank','noopener noreferrer']
   ]);
   A.equal(await p.evaluate(()=>history.length),before.length+1);
   await p.goBack();await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,regular);
   A.equal(new URL(p.url()).hash,before.hash);A.equal(await query.inputValue(),'Svalinn');
   A.equal(await version.inputValue(),'current');A.equal(await cue.innerText(),'Reported drop: Olroth, Origin of the Fall (Expedition).');
   A.equal(await card(regular).getByRole('region',{name:'Svalinn item details',exact:true}).count(),0);
   await query.fill('Crucible Tower Shield');await btn('base:crucible-tower-shield:regular').waitFor();
   A.equal(await card('base:crucible-tower-shield:regular').locator('[data-item-reported-drop]').count(),0);
   for(const r of rolls){
    const panel=await open(r.id);
    const facts=panel.locator('[data-reviewed-properties]');
    const val=await facts.innerText();
    for(const [label,amount,url] of r.triples){
     A.ok(val.includes(label)&&val.includes(amount),r.name+' '+label);
     A.ok(await facts.locator('a[href="'+url+'"]').count()>0,r.name+' exact citation');
    }
    if(r.slot==='Jewel')A.match(val,/From the 1\.0 game files\s+Jewel limit\s+1\b/,r.name);
    else{
     A.equal(await facts.getByRole('link',{name:'PoE2DB ↗',exact:true}).count(),1,r.name);
     A.match(await panel.innerText(),r.id.includes('hysseg')?/Cackling Companions/:/Sanguine Revelry/);
    }
    A.equal(await facts.locator('[data-item-acquisition]').count(),r.id==='unique:prism-of-belief:regular'?1:0,r.name);
   }
   for(const r of routes){
    const panel=await open(r.id),a=panel.locator('[data-item-acquisition]');
    A.equal(await a.innerText(),r.text+' PoE2DB ↗',r.name);
    A.equal(await a.getByRole('link').getAttribute('href'),r.url,r.name);
    A.equal(await a.count(),1,r.name);
    if(r.id.includes('beyond-reach'))A.equal(await panel.locator('[data-current-unique-reference]').getByText('(10–15)% reduced Attack Speed',{exact:true}).count(),1);
    if(r.id.includes('controlled')){
     A.match(await panel.innerText(),/Jewel limit\s+1\b/);
     const resist=panel.getByText('All Elemental Resistances',{exact:true}).locator('+ dd');
     A.equal(await resist.innerText(),'−20% to −5% PoE2DB ↗');
     A.equal(await resist.getByRole('link').getAttribute('href'),"https://poe2db.tw/us/Controlled_Metamorphosis#:~:text=to%20all%20Elemental%20Resistances");
    }
   }
   for(const [id,url] of mists){
    const panel=await open(id), note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),'Crux of Nothingness: Can drop from The King in the Mists. PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),url,id);
   }
   for(const [id,url] of trialmaster){
    const panel=await open(id), note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),trialmasterText+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),url,id);
    A.equal(await panel.locator('li [data-item-acquisition], dl [data-item-acquisition]').count(),0,id);
    if(id==='unique:the-adorned:regular')A.match(await panel.innerText(),/Jewel limit/);
    if(id==='unique:mahuxotl-s-machination:regular')A.match(await panel.innerText(),/Raise Shield/);
   }
   for(const [id,slug] of olroth){
    const panel=await open(id), note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),slug==='Svalinn'?'Reported: '+olrothText+' PoE2DB ↗ · Path of Muffins · 1.0.1 (Dec 24, 2026) ↗':olrothText+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),
      'https://poe2db.tw/us/'+slug+'#:~:text=Dropped%20by',id);
    const shown=await panel.innerText();
    if(slug==='Svalinn'){
     A.match(shown,/Raise Shield/); A.match(shown,/Cast on Block/);
     const svalinn='https://vaal.tools/uniques/svalinn/';
     const ref=panel.locator('[data-current-item-reference]');
     const typed=panel.locator('[data-current-weapon-tooltip="1.0.0b"]');
     A.equal(await ref.locator('a[href="'+svalinn+'"]').count(),1,'skill-reference item page');
     A.equal(await typed.locator('a[href="'+svalinn+'"]').count(),1,'typed defence-and-effect source');
     const forge=panel.locator('[data-svalinn-forge-outcomes]');
     A.equal(await forge.count(),1,'separate named forge reference');
     A.equal(await forge.getAttribute('open'),null,'forge reference starts collapsed');
     A.equal(await forge.getByRole('link',{name:'Svalinn outcome data ↗',exact:true,includeHidden:true}).getAttribute('href'),svalinn);
     A.deepEqual(await forge.locator('[data-forge-outcome]').evaluateAll(xs=>xs.map(x=>x.dataset.forgeOutcome)),['5591','5592','5593','5594']);
     A.equal(await panel.locator('a[href="'+svalinn+'"]').count(),3,'skill, typed defence and forge evidence each cite the item page once');
     A.equal(await ref.locator('a[href="https://vaal.tools/skills/raise_shield/"]').count(),1);
     A.equal(await ref.locator('a[href="https://vaal.tools/skills/cast_on_block/"]').count(),1);
    }
    if(slug==='Keeper_of_the_Arc')A.match(shown,/Runic Influx/);
    if(slug==='Olroths_Resolve')A.equal(await panel.locator('[data-item-charge-observation]').count(),0);
    if(slug==='Olrovasara')for(const v of ['1 to 60–80','+300–400','5–30% increased'])A.ok(shown.includes(v),v);
   }
   for(const [id,slug] of kosis){
    const panel=await open(id), note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),kosisText+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),
      'https://poe2db.tw/us/'+slug+'#:~:text=Dropped%20by',id);
    if(slug==='Megalomaniac')A.match(await panel.innerText(),/Jewel limit\s+1\b/);
   }
   for(const [boss,items] of Object.entries(arbiters))for(const [id,slug] of items){
    const panel=await open(id),note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),arbiterText(boss)+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),
      'https://poe2db.tw/us/'+slug+'#:~:text=Dropped%20by',id);
    if(slug==='Prism_of_Belief')A.match(await panel.innerText(),/Jewel limit\s+1[\s\S]*\+1–3 levels/);
    if(slug==='Opportunity')A.equal(await panel.locator('[data-item-charge-observation]').count(),0);
   }
   for(const [id,slug,relic] of zarokh){
    const panel=await open(id),note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),zarokhText(relic)+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),
      'https://poe2db.tw/us/'+slug+'#:~:text=Dropped%20by',id);
   }
   for(const [id,slug] of zarokhRelics){
    A.deepEqual([src[id].kind,src[id].slot,src[id].variant],['unique','Sanctum Relic','regular'],id);
    const panel=await open(id),note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),directRelicDrop+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+slug,id);
    A.doesNotMatch(await note.innerText(),/with .* applied/i,id);
   }
   for(const [id,slot,text,url] of newBossRoutes){
    A.equal(src[id].slot,slot,id);
    const panel=await open(id),note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),text+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),url,id);
    if(id==='unique:eyes-of-the-runefather:regular'||id==='unique:the-unleashed:regular'){
     A.match(await note.innerText(),/Runeforge .* Starlit Ore from The Aberration/);
     A.doesNotMatch(await note.innerText(),/Can drop from/);
    }
   }
   {
    const [id,text,url]=masterReachRoute,panel=await open(id),note=panel.locator('[data-item-acquisition]');
    A.deepEqual([src[id].kind,src[id].slot,src[id].variant],['unique','Gloves','regular'],id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),text+' GGG 0.5.4 ↗',id);
    A.equal(await note.getByRole('link',{name:'GGG 0.5.4 ↗',exact:true}).getAttribute('href'),url,id);
   }
   const evidenceLabel=async id=>(await open(id)).locator('xpath=..').locator(':scope > p').first().innerText();
   const gripId='unique:grip-of-kulemak:regular',grip=await open(gripId);
   A.equal(await evidenceLabel(gripId),'Ring · 1.0');
   const copies=grip.locator('[data-current-named-ring-copies]');
   A.match(await copies.innerText(),/Abyssal Wasting[\s\S]*50% for 6 seconds[\s\S]*0–4, depending on the copy/);
   A.equal(await grip.getByText('Required level',{exact:true}).count(),0,'no fallback Level 1');
   const undyingId='unique:undying-hate:regular',undying=await open(undyingId);
   A.equal(await evidenceLabel(undyingId),'Jewel · 1.0');
   A.match(await undying.locator('[data-current-accessory-base]').innerText(),/Keystone by tribute lineage[\s\S]*Tecrod: Sacrifice of Blood/);
   const tribute=undying.locator('[data-current-accessory-base]').getByText('Souls in tribute (displayed range)',{exact:true}).locator('+ dd');
   A.equal(await tribute.evaluate(el=>el.firstChild.textContent),'79–30,977 souls for the lineage shown on the jewel.');
   A.doesNotMatch(await undying.innerText(),/79\s*[–-]\s*30977|100\s*[–-]\s*8,?000|Required level/);
   A.match(await evidenceLabel('unique:olrovasara:regular'),/1\.0$/);
   A.match(await evidenceLabel('unique:forgotten-warden:regular'),/1\.0 · Patch notes$/);
   A.ok(!(props['unique:voices:regular']||[]).some(row=>row[0]==='How to get it'));
   for(const [id,slot,text,url] of starlitRecipes){
    A.equal(src[id].slot,slot,id);
    const panel=await open(id),note=panel.locator('[data-item-acquisition]');
    A.equal(await panel.getByRole('heading',{name:'How to get it',exact:true}).count(),1,id);
    A.equal(await note.count(),1,id);
    A.equal(await note.innerText(),text+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),url,id);
    A.doesNotMatch(await note.innerText(),/Aberration|Olroth|drop from/);
   }
   for(const id of ['unique:uhtred-s-chalice:regular']){
    const panel=await open(id);
    A.equal(await panel.locator('[data-item-acquisition]').count(),0,id);
   }
   if(e==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent('unique:heroic-tragedy:regular'));
   const heroic=p.getByRole('region',{name:'Heroic Tragedy item details',exact:true});
   await heroic.locator('[data-current-heroic101]').waitFor();
   await heroic.getByText(/^0\.5\.5 (?:reference\.|item name only\.)$/).first().waitFor();
   A.equal(await heroic.locator('[data-item-acquisition]').count(),0);
   if(e==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent('unique:zerphi-s-serape:regular'));
   const serape=p.getByRole('region',{name:"Zerphi's Serape item details",exact:true});
   await serape.getByText(/^1\.0 patch notes: /).first().waitFor();
   A.equal(await serape.locator('[data-item-acquisition]').count(),0);
   if(e==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent('unique:beetlebite:regular'));
   const beetle=p.getByRole('region',{name:'Beetlebite item details',exact:true});
   A.equal(src['unique:beetlebite:regular'].fields.availability.value,'Drops in Act 2, no longer from the King in the Mists.');
   await beetle.getByText(/^Drops in Act 2, no longer from the King in the Mists\./).waitFor();
   A.equal(await beetle.locator('[data-item-acquisition]').count(),0);
   A.equal(await beetle.getByRole('heading',{name:'How to get it',exact:true}).count(),0);
   const c=await open('unique:evergrasping-ring:regular');A.equal(await c.locator('[data-item-acquisition]').count(),0);
   await p.close();
   console.log('PASS',e,width,'4 roll cards, 7 Xesht drops, 4 King drops, 5 Trialmaster drops, 4 Olroth drops, 6 Kosis drops, 11 Arbiter drops, 6 relic-gated Zarokh drops, 5 Bodach drops, 4 Kulemak drops, 3 Aberration routes, complete 5 Starlit Ore recipes, resistance range and 7 acquisition negatives');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
