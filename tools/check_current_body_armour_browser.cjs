'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const promoted=new Set(["base:chain-mail:regular", "base:grand-regalia:regular", "base:hermit-garb:regular", "base:leather-vest:regular", "base:ring-mail:regular", "base:rusted-cuirass:regular", "base:tattered-robe:regular", "base:altar-robe:regular", "base:anchorite-garb:regular", "base:austere-garb:regular", "base:avian-robe:regular", "base:barbarian-plate:regular", "base:bearskin-mantle:regular", "base:bone-raiment:regular", "base:chain-vestments:regular", "base:chieftain-cuirass:regular", "base:cleric-vestments:regular", "base:cloaked-mail:regular", "base:conjurer-mantle:regular", "base:corsair-coat:regular", "base:corsair-vest:regular", "base:cursespeaker-s-robe:regular", "base:dastard-armour:regular", "base:death-mail:regular", "base:death-mantle:regular", "base:evangelist-garb:regular", "base:elementalist-robe:regular", "base:juggernaut-plate:regular", "base:raider-plate:regular", "base:sacrificial-regalia:regular", "base:scoundrel-jacket:regular", "base:shrouded-vest:regular", "base:ancestral-mail:regular", "base:explorer-armour:regular", "base:falconer-s-jacket:regular", "base:feathered-raiment:regular", "base:feathered-robe:regular", "base:flowing-raiment:regular", "base:full-plate:regular", "base:fur-plate:regular", "base:grasping-mail:regular", "base:hexer-s-robe:regular", "base:hunting-coat:regular", "base:iron-cuirass:regular", "base:ironclad-vestments:regular", "base:keth-raiment:regular", "base:luxurious-robe:regular", "base:mail-vestments:regular", "base:marabout-garb:regular", "base:maraketh-cuirass:regular", "base:mystic-raiment:regular", "base:oiled-jacket:regular", "base:ornate-plate:regular", "base:patchwork-vest:regular", "base:pathfinder-coat:regular", "base:pelt-mantle:regular", "base:pilgrim-vestments:regular", "base:primal-markings:regular", "base:quilted-vest:regular", "base:rambler-jacket:regular", "base:rhoahide-coat:regular", "base:riding-coat:regular", "base:rogue-armour:regular", "base:rugged-cuirass:regular", "base:sacramental-robe:regular", "base:sacrificial-mantle:regular", "base:sandsworn-cuirass:regular", "base:scale-mail:regular", "base:scalper-s-jacket:regular", "base:scoundrel-armour:regular", "base:scout-s-vest:regular", "base:seastorm-mantle:regular", "base:serpentscale-coat:regular", "base:shaman-mantle:regular", "base:silk-robe:regular", "base:sleek-jacket:regular", "base:slipstrike-vest:regular", "base:smuggler-coat:regular", "base:soldier-cuirass:regular", "base:steel-plate:regular", "base:studded-vest:regular", "base:swiftstalker-coat:regular", "base:templar-vestments:regular", "base:thane-mail:regular", "base:tideseer-mantle:regular", "base:utzaal-cuirass:regular", "base:vaal-cuirass:regular", "base:vagabond-armour:regular", "base:vile-robe:regular", "base:votive-raiment:regular", "base:wanderer-armour:regular", "base:warlord-cuirass:regular", "base:waxed-jacket:regular", "base:wayfarer-jacket:regular", "base:wolfskin-mantle:regular", "base:wyrmscale-coat:regular"]);
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const labels=new Set(['Armour','Evasion','Energy Shield','Base variant']);
const equipLine=([label, value, url])=>url.startsWith('https://poe2db.tw/us/Body_Armours#:~:text=') && (label==='Required level'||label.endsWith(' required')||label.startsWith('Requires ('));
const id=name=>'base:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+':regular';
const witness={
 "Rusted Cuirass":[["Armour","45"]],
 "Ascetic Garb":[["Base variant","176 Evasion · 57 Energy Shield"],["Base variant","197 Evasion · 63 Energy Shield"]],
 "Primal Markings":[["Evasion","268"],["Energy Shield","82"]],
 "Grasping Mail":[["Armour","182"],["Evasion","165"],["Energy Shield","50"]],
 "Falconer's Jacket":[["Evasion","248"],["Energy Shield","76"]],
};
const fixtures=Object.entries(seeds).filter(([key,r])=>r.kind==='base'&&r.slot==='Body armour'&&
 r.variant==='regular'&&stats[key]?.length&&stats[key].filter(line=>!equipLine(line)).every(([label])=>labels.has(label)));
const equip=Object.entries(seeds).filter(([key,r])=>r.kind==='base'&&r.slot==='Body armour'&&r.variant==='regular'&&stats[key]?.some(equipLine));
assert.equal(equip.length,93);
assert.equal(equip.flatMap(([key])=>stats[key].filter(equipLine)).length,233);
const removed=['Elegant Plate','Layered Vest','Shrouded Mail'];
assert.equal(fixtures.length,99);
assert.equal(promoted.size,96);
assert.deepEqual(fixtures.filter(([key])=>!promoted.has(key)).map(([key])=>key).sort(),["base:ancient-mail:regular","base:ascetic-garb:regular","base:ornate-ringmail:regular"]);
assert.equal(Object.values(seeds).filter(r=>r.kind==='base'&&r.slot==='Body armour'&&r.variant==='regular').length,131);
for(const [name,rows] of Object.entries(witness))assert.deepEqual(stats[id(name)].filter(line=>!equipLine(line)).map(x=>x.slice(0,2)),rows);
for(const name of removed)assert.equal(seeds[id(name)],undefined);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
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
   for(const q of ['Rusted Cuirass','rusted cuirass armour']){
    await search.fill(q);
    await details('Rusted Cuirass').waitFor();
    assert.equal(await details('Rusted Cuirass').getAttribute('data-item-id'),id('Rusted Cuirass'));
   }
   await details('Rusted Cuirass').press('Enter');
   await panel('Rusted Cuirass').locator('[data-reviewed-properties]').waitFor();
   const rows=width===390?[...new Map([...fixtures,...equip])]:fixtures.filter(([,r])=>r.name in witness);
   for(const [key,{name}] of rows){
    await p.goto(base+'#item='+encodeURIComponent(key));
    const detail=panel(name), section=detail.locator('[data-reviewed-properties]');
    const link=section.locator('h4 a').first();
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),stats[key][0][2]);
    assert.equal(await link.getAttribute('target'),'_blank');
    const requirements=stats[key].filter(equipLine);
    if(requirements.length){
     const link=section.getByRole('link',{name:'PoE2DB requirements ↗',exact:true});
     assert.equal(await link.getAttribute('href'),requirements[0][2]);
     assert.deepEqual(await section.locator('[data-body-equip-requirements] dt, [data-body-equip-requirements] dd').allTextContents(),requirements.flatMap(a=>a.slice(0,2)));
    }
    assert.deepEqual(await section.locator('dl dt, dl dd').allTextContents(),stats[key].flatMap(a=>a.slice(0,2)));
    assert.equal(await detail.locator('dt').getByText(/^(Drop level|Runic Ward)$/i).count(),0);
    if(promoted.has(key)){
     const art=exactArt[key],figure=detail.locator('figure[data-catalogue-art]');
     const image=figure.locator('img');await image.scrollIntoViewIfNeeded();
     await image.evaluate(i=>i.decode());
     assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer',key);
     assert.equal(await image.getAttribute('src'),art.image,key);
     const source=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     assert.equal(await source.getAttribute('href'),art.source,key);
     const caption=await figure.locator('figcaption').innerText();
     assert.match(caption,/Artwork: Grinding Gear Games/);
     assert.equal(caption.includes('Shared base artwork'),art.shared_with.length>0,key);
     assert.equal(await figure.locator('a[href='+JSON.stringify(art.source)+']').count(),1);
     assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),1,key);
    }else{
    assert.equal(await detail.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0);
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),0,key+' exact held thumbnail');
    }
    const rarityNote=detail.locator('[data-item-plain-base-availability]');
    const onlyUnique={"Ancient Mail": "Decree of Loyalty", "Ornate Ringmail": "Loreweave"};
    if(Object.hasOwn(onlyUnique,name)){
     await rarityNote.waitFor();
     assert.equal(await rarityNote.innerText(),'Vaal Tools lists this base only as '+onlyUnique[name]+', not as a regular drop. Vaal 1.0.1 item data ↗',name);
     assert.equal(await rarityNote.getByRole('link',{name:'Vaal 1.0.1 item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/classes/body_armour/',name);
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
    assert.equal(await detail.locator('[data-reviewed-properties]').count(),0);
   }
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent(id('Tournament Mail')));
   const tournament=panel('Tournament Mail');
   await tournament.getByText('Fire variant',{exact:true}).waitFor();
   await tournament.getByText('Cold variant',{exact:true}).waitFor();
   await tournament.getByText('Lightning variant',{exact:true}).waitFor();
   await p.goto(base+'#item='+encodeURIComponent(id('Enlightened Robe')));
   const enlightened=panel('Enlightened Robe');
   const officialLevel=enlightened.locator('dt:text-is("GGG notes") + dd').filter({hasText:/^67\s/});
   await officialLevel.waitFor();
   assert.equal(await officialLevel.getByRole('link',{name:'Read official source ↗'}).count(),1);
   await enlightened.locator('dt:text-is("Required level") + dd').filter({hasText:/^73\s/}).waitFor();
   assert.equal(await enlightened.locator('[data-reviewed-properties]').getByText('Intelligence required',{exact:true}).count(),0);
   await p.goto(base+'#item='+encodeURIComponent(id('Attuned Focus')));
   await panel('Attuned Focus').locator('[data-item-base-observation]').getByText('49',{exact:true}).waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(offsite,[]);
   console.log('PASS',engine,width,rows.length,'exact body armour cards; Ascetic pairs, GGG removals, existing Tournament/Focus');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
