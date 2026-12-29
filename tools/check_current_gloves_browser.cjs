'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const promoted=new Set(["base:bandage-wraps:regular", "base:bound-cuffs:regular", "base:braided-cuffs:regular", "base:gauze-wraps:regular", "base:ironmail-gauntlets:regular", "base:ringmail-gauntlets:regular", "base:rope-cuffs:regular", "base:steelmail-gauntlets:regular", "base:torn-gloves:regular", "base:war-wraps:regular", "base:stocky-mitts:regular", "base:suede-bracers:regular", "base:adherent-cuffs:regular", "base:aged-cuffs:regular", "base:ancient-cuffs:regular", "base:ancient-gauntlets:regular", "base:barbed-bracers:regular", "base:bolstered-mitts:regular", "base:bound-bracers:regular", "base:cambric-wraps:regular", "base:detailed-mitts:regular", "base:elegant-mitts:regular", "base:elegant-wraps:regular", "base:embellished-gloves:regular", "base:fine-bracers:regular", "base:firm-bracers:regular", "base:gleaming-cuffs:regular", "base:goldcast-cuffs:regular", "base:grand-bracers:regular", "base:grand-manchettes:regular", "base:grim-gloves:regular", "base:heirloom-cuffs:regular", "base:hunting-bracers:regular", "base:intricate-gloves:regular", "base:jewelled-gloves:regular", "base:knightly-mitts:regular", "base:linen-wraps:regular", "base:massive-mitts:regular", "base:moulded-mitts:regular", "base:ominous-gloves:regular", "base:opulent-gloves:regular", "base:ornate-mitts:regular", "base:plated-mitts:regular", "base:polished-bracers:regular", "base:riveted-mitts:regular", "base:sectioned-bracers:regular", "base:secured-wraps:regular", "base:sombre-gloves:regular", "base:spined-bracers:regular", "base:spiral-wraps:regular", "base:stalking-bracers:regular", "base:stitched-gloves:regular", "base:swift-bracers:regular", "base:tempered-mitts:regular", "base:vaal-gloves:regular", "base:vaal-mitts:regular", "base:vaal-wraps:regular"]);
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const refs=require('../docs/poe2/data/item-base-references-1.0.json');
const equip=Object.entries(refs).filter(([,r])=>r.slot==='Gloves'&&r.equip_attributes);
assert.equal(equip.length,65);
assert.equal(equip.reduce((n,[,r])=>n+Object.keys(r.equip_attributes).length,0),98);
for(const [name,level,attrs] of [
 ['Riveted Mitts',11,{Strength:16}],['War Wraps',65,{Dexterity:44,Intelligence:44}],['Tethering Bands',65,{Strength:55,Intelligence:55}]
]){
 const row=refs['base:'+name.toLowerCase().replaceAll(' ','-')+':regular'];
 assert.equal(row.level,level);assert.deepEqual(row.equip_attributes,attrs);
}
const id=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const labels=new Set(['Armour','Evasion','Energy Shield']);
const witness={
 "Stocky Mitts":[["Armour","15"]],
 "Grand Manchettes":[["Armour","60"],["Evasion","54"],["Energy Shield","17"]],
 "Blacksteel Gauntlets":[["Armour","103"],["Evasion","94"]],
 "Tethering Bands":[["Armour","98"],["Energy Shield","27"]],
 "Vaal Wraps":[["Evasion","90"],["Energy Shield","27"]],
};
const baseGloves=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.slot==='Gloves'&&r.variant==='regular');
const fixtures=baseGloves.filter(([key])=>stats[key]?.length&&stats[key].every(([label])=>labels.has(label)));
const removed=['Ancient Mitts','Refined Bracers','Adorned Wraps'];
assert.equal(baseGloves.length,81);
assert.equal(fixtures.length,68);
assert.equal(promoted.size,57);
assert.deepEqual(fixtures.filter(([key])=>!promoted.has(key)).map(([key])=>key).sort(),["base:blacksteel-gauntlets:regular", "base:captain-gauntlets:regular", "base:commander-gauntlets:regular", "base:cultist-gauntlets:regular", "base:doubled-gauntlets:regular", "base:kalguuran-cuffs:regular", "base:layered-gauntlets:regular", "base:pauascale-gloves:regular", "base:plate-gauntlets:regular", "base:sirenscale-gloves:regular", "base:tethering-bands:regular"]);
assert.equal(fixtures.reduce((n,[key])=>n+stats[key].length,0),101);
for(const [name,rows] of Object.entries(witness))assert.deepEqual(stats[id(name)].map(x=>x.slice(0,2)),rows);
for(const name of [...removed,'Golden Bracers','Fists of Stone'])assert.equal(seeds[id(name)],undefined);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   const offsite=[];
   const index=await p.request.get(new URL('data/item-catalogue/index.json',base).href);
   assert.ok(index.ok(),'compiled thumbnail index should load');
   const authored=require('../docs/poe2/entry-art.json');
   const approved=new Map();
   for(const {thumbnail:t} of (await index.json()).items){
    const art=t?.entry_id?authored[t.entry_id]:null;
    if(t?.image)approved.set(t.image,[t.width,t.height]);
    else if(art)approved.set(art[0],[art[1],art[2]]);
   }
   await p.route('**/*',r=>{
    const req=r.request(),url=req.url();
    if(url.startsWith(base))return r.continue();
    const dimensions=approved.get(url);
    if(req.resourceType()!=='image'||!dimensions||req.headers().referer!==undefined){
     offsite.push(url);return r.abort();
    }
    const [w,h]=dimensions;
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%"/></svg>'});
   });
   const details=name=>p.getByRole('button',{name:'Details for '+name,exact:true});
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   await p.goto(base+'#items');
   const search=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const q of ['Stocky Mitts','stocky mitts gloves']){
    await search.fill(q);await details('Stocky Mitts').waitFor();
    assert.equal(await details('Stocky Mitts').getAttribute('data-item-id'),id('Stocky Mitts'));
   }
   await details('Stocky Mitts').press('Enter');
   await panel('Stocky Mitts').locator('[data-reviewed-properties]').waitFor();
   const rows=width===390?fixtures:fixtures.filter(([,r])=>r.name in witness||['Riveted Mitts','War Wraps'].includes(r.name));
   for(const [key,{name}] of rows){
    await p.goto(base+'#item='+encodeURIComponent(key));
    const panelR=panel(name),section=panelR.locator('[data-reviewed-properties]');
    let link;
    if(promoted.has(key)){
     link=section.locator('h4 a').first();await link.waitFor();
     assert.equal(await link.getAttribute('href'),stats[key][0][2]);
     assert.equal(await link.getAttribute('target'),'_blank');
    }else{
    link=section.getByRole('link',{name:name+' stats and artwork on PoE2DB ↗',exact:true});
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),stats[key][0][2]);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await panelR.locator('a[href="'+stats[key][0][2]+'"]').count(),1);
    await section.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await section.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
    }
    assert.deepEqual(await section.locator('dl dt, dl dd').allTextContents(),stats[key].flatMap(a=>a.slice(0,2)));
    assert.equal(await panelR.locator('dt').getByText(/^(Required level|Drop level|Runic Ward|Intelligence required)$/i).count(),0);
    if(promoted.has(key)){
     const art=exactArt[key],figure=panelR.locator('figure[data-catalogue-art]');
     const image=figure.locator('img');await image.scrollIntoViewIfNeeded();
     await image.evaluate(i=>i.decode());
     assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer',key);
     assert.equal(await image.getAttribute('src'),art.image,key);
     const source=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     assert.equal(await source.getAttribute('href'),art.source,key);
     const caption=await figure.locator('figcaption').innerText();
     assert.match(caption,/Artwork: Grinding Gear Games/);
     assert.equal(caption.includes('Shared base artwork'),art.shared_with.length>0,key);
     assert.equal(await section.locator('a[href='+JSON.stringify(art.source)+']').count(),1,'one independent reviewed stats source');
     assert.equal(await figure.locator('a[href='+JSON.stringify(art.source)+']').count(),1,'one exact artwork source');
     assert.equal(await panelR.locator('a[href='+JSON.stringify(art.source)+']').count(),2,key);
     assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),1,key);
    }else{
    assert.equal(await panelR.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0);
    assert.equal(await p.locator('[data-item-card-art="'+key+'"]').count(),0,name+' held thumbnail');
    }
    const requirement=refs[key];
    if(requirement?.equip_attributes){
     const gate=panelR.locator('[data-base-reference]');
     const attrs=['Strength','Dexterity','Intelligence'].filter(name=>requirement.equip_attributes[name]).map(name=>requirement.equip_attributes[name]+' '+name);
     assert.equal(await gate.count(),1,name);
     assert.equal(await gate.innerText(),['Requires level '+requirement.level,...attrs,'PoE2DB ↗'].join(' · '),name);
     assert.equal(await gate.getByRole('link').getAttribute('href'),requirement.url,name);
    }else if(['Stocky Mitts','Suede Bracers','Torn Gloves'].includes(name)) {
     assert.equal(await panelR.locator('[data-base-reference]').count(),0,name);
    }
    const rarityNote=panelR.locator('[data-item-plain-base-availability]');
    const onlyUnique={"Tethering Bands": "The Master's Reach"};
    if(Object.hasOwn(onlyUnique,name)){
     await rarityNote.waitFor();
     assert.equal(await rarityNote.innerText(),'Vaal Tools lists this base only as '+onlyUnique[name]+', not as a regular drop. Vaal 1.0.1 item data ↗',name);
     assert.equal(await rarityNote.getByRole('link',{name:'Vaal 1.0.1 item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/classes/gloves/',name);
    }else assert.equal(await rarityNote.count(),0,name+' no cross-base acquisition transfer');
    await link.focus();
    assert.equal(await link.evaluate(a=>document.activeElement===a),true);
   }
   for(const name of removed){
    const hold=Object.entries(seeds).find(([,r])=>r.name===name&&r.filter_notices?.some(f=>f.type==='removed'));
    assert.ok(hold,name+' missing original official removal');
    await p.goto(base+'#item='+encodeURIComponent(hold[0]));
    const detail=panel(name);
    await detail.getByText(/^Name removed from the 1\.0 loot filter\./).waitFor();
    assert.equal(await detail.locator('a[href^="https://pathofexile2.com/news/1420"]').count(),1);
    assert.equal(await detail.locator('[data-reviewed-properties],figure[data-catalogue-art]').count(),0);
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(hold[0])+']').count(),0);
   }
   for(const [name,nums] of [['Destroyer Mitts',['153']],['Buckled Wraps',['58','19']]]){
    await p.goto(base+'#item='+encodeURIComponent(id(name)));
    const detail=panel(name),credited=detail.locator('figure[data-catalogue-art]'),art=exactArt[id(name)];
    assert.ok(art,name+' exact regular art');
    const url='https://poe2db.tw/us/'+name.replaceAll(' ','_');
    const link=credited.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),url);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await detail.locator('a[href="'+url+'"]').count(),1);
    await credited.locator('figcaption').waitFor();
    const caption=await credited.locator('figcaption').innerText();
    assert.equal(caption,(name==='Buckled Wraps'?'Shared base artwork · ':'')+'Artwork: Grinding Gear Games · Exact item on PoE2DB');
    assert.equal(await credited.locator('figcaption a').count(),1);
    const facts=detail.locator(name==='Buckled Wraps'?'[data-reviewed-properties]':'[data-item-base-observation]');
    for(const n of nums)await facts.getByText(n,{exact:true}).waitFor();
    await credited.locator('img').evaluate(i=>i.decode());
    assert.equal(await credited.locator('img').getAttribute('src'),art.image);
    assert.equal(await credited.locator('img').getAttribute('referrerpolicy'),'no-referrer');
    assert.equal(await detail.locator('[data-glove-art-source]').count(),0);
    assert.equal(await detail.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),1);
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(id(name))+']').count(),1);
   }
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent('unique:facebreaker:regular'));
   const face=panel('Facebreaker');
   await face.locator('[data-current-unique-reference]').getByText('(30–50)% increased Stun Buildup',{exact:true}).waitFor();
   assert.equal(await face.locator('[data-reviewed-properties]').count(),0);
   assert.equal(await details('Facebreaker').getAttribute('data-item-id'),'unique:facebreaker:regular');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,rows.length,'regular Gloves exact stats and credited artwork with Shared peer controls; eleven held, Destroyer/Buckled, Facebreaker and GGG removals');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
