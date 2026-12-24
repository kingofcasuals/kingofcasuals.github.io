'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['Charged Dirk','base:charged-dirk:regular','Charged_Dirk','9.1–49.7','3.9–21.3'],
 ['Storm Dagger','base:storm-dagger:regular','Storm_Dagger','10.5–60.2','4.5–25.8'],
 ['Crone Knife','base:crone-knife:regular'],['Hexed Blade','base:hexed-blade:regular'],
 ['Smithing Hammer','base:smithing-hammer:regular'],['Calescent Hammer','base:calescent-hammer:regular'],['Molten Hammer','base:molten-hammer:regular'],
 ['Parrying Dagger','base:parrying-dagger:regular'],
 ["Seske's Spoon",'unique:seske-s-spoon:regular'],["Runeforged Seske's Spoon",'unique:seske-s-spoon:runeforged'],
 ['Runeforged Slim Mace','base:slim-mace:runeforged'],
 ["Belmund's Bane",'unique:belmund-s-bane:regular'],["Viper's Pledge",'unique:viper-s-pledge:regular']
];
const text='30% of this weapon’s base damage is Lightning';
const compositionPins={"base:smithing-hammer:regular":{"raw":2066,"mod":1865,"metadata":"FourOneHandMace2","text":"Half of this weapon’s base damage is Fire","source":"https://vaal.tools/items/one_hand_mace_smithing_hammer/","db":"https://poe2db.tw/us/Smithing_Hammer","split":["5.5–9 Fire","5.5–9 Physical"]},"base:calescent-hammer:regular":{"raw":2784,"mod":1865,"metadata":"FourOneHandMace2Cruel","text":"Half of this weapon’s base damage is Fire","source":"https://vaal.tools/items/one_hand_mace_calescent_hammer/","db":"https://poe2db.tw/us/Calescent_Hammer","split":["23–38.5 Fire","23–38.5 Physical"]},"base:molten-hammer:regular":{"raw":3637,"mod":1865,"metadata":"FourOneHandMace2Endgame","text":"Half of this weapon’s base damage is Fire","source":"https://vaal.tools/items/one_hand_mace_molten_hammer/","db":"https://poe2db.tw/us/Molten_Hammer","split":["37–61.5 Fire","37–61.5 Physical"]},"base:crone-knife:regular":{"raw":2125,"mod":1911,"metadata":"FourDagger2","text":"25% of this weapon’s base damage is Cold","source":"https://vaal.tools/items/dagger_crone_knife/","db":"https://poe2db.tw/us/Crone_Knife","split":["1.5–3.25 Cold","4.5–9.75 Physical"]},"base:hexed-blade:regular":{"raw":2137,"mod":1911,"metadata":"FourDagger2Endgame","text":"25% of this weapon’s base damage is Cold","source":"https://vaal.tools/items/dagger_hexed_blade/","db":"https://poe2db.tw/us/Hexed_Blade","split":["6.75–14 Cold","20.25–42 Physical"]}};
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(22000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,slug,physical,lightning] of rows){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   const proof=pane.getByText(text,{exact:false});
   A.equal(await proof.count(),slug?1:0,id);
   if(slug){
    const t=await pane.innerText();
    A.ok(t.includes(physical)&&t.includes(lightning),JSON.stringify({id,t}));
    A.match(t,/Impales.*Electrified/i);
    A.equal(await proof.getByRole('link',{name:'PoE2DB ↗'}).getAttribute('href'),'https://poe2db.tw/us/'+slug);
   }
   const comp=pane.locator('[data-base-reference-composition]'),c=compositionPins[id];
   A.equal(await comp.count(),c?1:0,id);
   if(c){
    A.equal(await comp.getAttribute('data-base-reference-composition'),id);
    A.equal(await comp.getAttribute('data-base-raw-id'),String(c.raw),id);
    A.equal(await comp.getAttribute('data-base-raw-mod-id'),String(c.mod),id);
    A.equal(await comp.getAttribute('data-base-raw-metadata'),c.metadata,id);
    A.equal(await comp.innerText(),c.text+' · Vaal Tools ↗ · PoE2DB ↗',id);
    A.equal(await comp.getByRole('link',{name:'Vaal Tools ↗',exact:true}).getAttribute('href'),c.source,id);
    A.equal(await comp.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),c.db,id);
    const copy=await pane.innerText();for(const split of c.split)A.ok(copy.includes(split),JSON.stringify({id,split,copy}));
    A.doesNotMatch(copy,/(?:50|25)% of this weapon’s base Physical damage is converted to (?:Fire|Cold)/,id);
    A.equal(await pane.locator('[data-item-historical-ranges] [data-base-reference-composition],[data-item-base-observation] [data-base-reference-composition]').count(),0,id);
   }
   if(name==='Parrying Dagger')A.match(await pane.innerText(),/Parry/);
  }}finally{await p.close();}
  console.log('PASS',engine,width,'two exact Lightning Daggers, five exact regular damage compositions, and unaffected ordinary/named/Runeforged controls');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
