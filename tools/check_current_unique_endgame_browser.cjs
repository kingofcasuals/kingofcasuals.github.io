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
    await panel.locator('[data-reviewed-properties]').waitFor();
    return panel;
   };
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
    if(r.id.includes('beyond-reach'))A.match(await panel.innerText(),/10–15% reduced/);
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
    A.equal(await note.innerText(),olrothText+' PoE2DB ↗',id);
    A.equal(await note.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),
      'https://poe2db.tw/us/'+slug+'#:~:text=Dropped%20by',id);
    const shown=await panel.innerText();
    if(slug==='Svalinn'){
     A.match(shown,/Raise Shield/); A.match(shown,/Cast on Block/);
     A.equal(await panel.locator('a[href="https://vaal.tools/uniques/svalinn/"]').count(),1);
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
   A.ok(!(props['unique:voices:regular']||[]).some(row=>row[0]==='How to get it'));
   for(const id of ['unique:eventide-petals:regular','unique:uhtred-s-chalice:regular']){
    const panel=await open(id);
    A.equal(await panel.locator('[data-item-acquisition]').count(),0,id);
   }
   if(e==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent('unique:heroic-tragedy:regular'));
   const heroic=p.getByRole('region',{name:'Heroic Tragedy item details',exact:true});
   await heroic.getByText(/Older 0\.5\.5/).first().waitFor();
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
   console.log('PASS',e,width,'4 roll cards, 7 Xesht drops, 4 King drops, 5 Trialmaster drops, 4 Olroth drops, 6 Kosis drops, 11 Arbiter drops, resistance range and 7 acquisition negatives');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
