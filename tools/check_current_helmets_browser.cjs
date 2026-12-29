'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const authoredArt=require('../docs/poe2/entry-art.json');
async function approvedThumbnails(){
 const r=await fetch(new URL('data/item-catalogue/index.json',base));assert.ok(r.ok);
 const index=await r.json();
 return new Set(index.items.flatMap(({thumbnail:t})=>t?.image?[t.image]:t?.entry_id&&authoredArt[t.entry_id]?[authoredArt[t.entry_id][0]]:[]));
}
const thumbnailRequest=(r,allowed)=>r.resourceType()==='image'&&r.headers().referer===undefined&&allowed.has(r.url());
const promoted=new Set(["base:ancestral-tiara:regular","base:ancient-visor:regular","base:avian-tiara:regular","base:bandit-mask:regular","base:beaded-circlet:regular","base:brigand-mask:regular","base:brimmed-helm:regular","base:chain-tiara:regular","base:champion-helm:regular","base:closed-helm:regular","base:commander-greathelm:regular","base:corroded-greathelm:regular","base:corsair-cap:regular","base:cowled-helm:regular","base:cryptic-crown:regular","base:cryptic-helm:regular","base:cultist-crown:regular","base:desert-cap:regular","base:desert-circlet:regular","base:divine-crown:regular","base:domed-helm:regular","base:druidic-circlet:regular","base:druidic-crown:regular","base:elite-greathelm:regular","base:engraved-helm:regular","base:face-mask:regular","base:faridun-mask:regular","base:feathered-tiara:regular","base:felt-cap:regular","base:fierce-greathelm:regular","base:forest-crown:regular","base:freebooter-cap:regular","base:gladiatorial-helm:regular","base:gold-circlet:regular","base:grand-visage:regular","base:grinning-mask:regular","base:guarded-helm:regular","base:heavy-crown:regular","base:hewn-mask:regular","base:homeguard-greathelm:regular","base:hooded-mask:regular","base:horned-crown:regular","base:hunter-hood:regular","base:imperial-greathelm:regular","base:iron-crown:regular","base:jade-tiara:regular","base:kamasan-tiara:regular","base:lace-hood:regular","base:leatherbound-hood:regular","base:mailed-crown:regular","base:martyr-crown:regular","base:masked-greathelm:regular","base:mercenary-greathelm:regular","base:narrow-hood:regular","base:oak-mask:regular","base:paragon-greathelm:regular","base:rotted-hood:regular","base:rusted-greathelm:regular","base:saintly-crown:regular","base:shielded-helm:regular","base:skulking-mask:regular","base:skycrown-tiara:regular","base:soaring-mask:regular","base:soldier-greathelm:regular","base:soldier-helm:regular","base:solid-mask:regular","base:sorcerous-tiara:regular","base:spired-greathelm:regular","base:spiritbone-crown:regular","base:swathed-cap:regular","base:tenebrous-crown:regular","base:trapper-hood:regular","base:tribal-mask:regular","base:twig-circlet:regular","base:veiled-mask:regular","base:vermeil-circlet:regular","base:viper-cap:regular","base:visored-helm:regular","base:warded-helm:regular","base:warmonger-greathelm:regular","base:warrior-greathelm:regular","base:wicker-tiara:regular","base:wool-cap:regular","base:woven-cap:regular","base:wrapped-greathelm:regular","base:zealot-crown:regular"]);
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const refs=require('../docs/poe2/data/item-base-references-1.0.json');
const equip=Object.entries(refs).filter(([,r])=>r.slot==='Helmet'&&r.equip_attributes);
assert.equal(equip.length,84);
assert.equal(equip.reduce((n,[,r])=>n+Object.keys(r.equip_attributes).length,0),127);
assert.deepEqual(refs['base:ancient-visor:regular'].equip_attributes,{Strength:59,Dexterity:59});
assert.equal(refs['base:ancient-visor:regular'].level,65);
assert.equal(refs['base:ancestral-tiara:regular'].level,80);
assert.equal(refs['base:ancestral-tiara:regular'].equip_attributes.Intelligence,115);
assert.deepEqual(refs['base:skulking-mask:regular'],{name:'Skulking Mask',slot:'Helmet',level:51,equip_attributes:{Dexterity:40,Intelligence:40},url:'https://poe2db.tw/us/Helmets#:~:text=Skulking%20Mask'});
const id=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const labels=new Set(['Armour','Evasion','Energy Shield']);
const witness={
 "Rusted Greathelm":[["Armour","29"]],
 "Grand Visage":[["Armour","119"],["Evasion","109"],["Energy Shield","33"]],
 "Grinning Mask":[["Evasion","187"],["Energy Shield","57"]],
 "Ancestral Tiara":[["Energy Shield","109"]],
 "Freebooter Cap":[["Evasion","340"]],
};
const baseHelms=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.slot==='Helmet'&&r.variant==='regular');
const fixtures=baseHelms.filter(([key])=>stats[key]?.length&&stats[key].every(([label])=>labels.has(label)));
const removed=['Elegant Greathelm','Wrapped Cap','Hallowed Crown','Avian Mask'];
assert.equal(baseHelms.length,102);
assert.equal(fixtures.length,86);
assert.equal(promoted.size,86);
assert.deepEqual([...promoted].sort(),fixtures.map(([id])=>id).sort());
assert.ok([...promoted].every(id=>exactArt[id]));
assert.equal(fixtures.reduce((n,[key])=>n+stats[key].length,0),129);
for(const [name,rows] of Object.entries(witness))assert.deepEqual(stats[id(name)].map(x=>x.slice(0,2)),rows);
for(const name of [...removed,'Golden Visage','Golden Wreath'])assert.equal(seeds[id(name)],undefined);
(async()=>{
 const allowed=await approvedThumbnails();
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   const offsite=[];
   await p.route('**/*',r=>{
    if(r.request().url().startsWith(base))return r.continue();
    const req=r.request();
    if(!thumbnailRequest(req,allowed)){offsite.push(req.url());return r.abort();}
    const art=[...promoted].map(id=>exactArt[id]).find(x=>x.image===req.url());
    if(!art)return r.abort();
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
   });
   const details=name=>p.getByRole('button',{name:'Details for '+name,exact:true});
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   await p.goto(base+'#items');
   const search=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const q of ['Rusted Greathelm','rusted greathelm helmet']){
    await search.fill(q);await details('Rusted Greathelm').waitFor();
    assert.equal(await details('Rusted Greathelm').getAttribute('data-item-id'),id('Rusted Greathelm'));
   }
   await details('Rusted Greathelm').press('Enter');
   await panel('Rusted Greathelm').locator('[data-reviewed-properties]').waitFor();
   assert.equal(await panel('Rusted Greathelm').locator('[data-horns-armour101]').count(),0,'ordinary base stays Armour29 only');
   const rows=width===390?fixtures:fixtures.filter(([,r])=>r.name in witness||['Ancient Visor','Skulking Mask'].includes(r.name));
   for(const [key,{name}] of rows){
    await p.goto(base+'#item='+encodeURIComponent(key));
    const panelR=panel(name),section=panelR.locator('[data-reviewed-properties]');
    let link;
    if(promoted.has(key)){
     link=section.locator('h4 a').first();await link.waitFor();
     assert.equal(await link.getAttribute('href'),stats[key][0][2]);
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
    assert.equal(await panelR.locator('dt').getByText(/^(Required level|Drop level|Runic Ward|required Intelligence)$/i).count(),0);
    if(promoted.has(key)){
     const art=exactArt[key],figure=panelR.locator('figure[data-catalogue-art]');
     const image=figure.locator('img');await image.scrollIntoViewIfNeeded();
     assert.equal(await image.getAttribute('src'),art.image,key);
     const source=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     assert.equal(await source.getAttribute('href'),art.source,key);
     assert.match(await figure.locator('figcaption').innerText(),art.shared_with.length?/^Shared base artwork · Artwork: Grinding Gear Games/:/^Artwork: Grinding Gear Games/);
     assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer');
     assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),1,key);
    }else{
    assert.equal(await panelR.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0);
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),0,name);
    }
    const requirement=refs[key];
    if(requirement?.equip_attributes){
     const gate=panelR.locator('[data-base-reference]');
     const attrs=['Strength','Dexterity','Intelligence'].filter(name=>requirement.equip_attributes[name]).map(name=>requirement.equip_attributes[name]+' '+name);
     assert.equal(await gate.count(),1,name);
     assert.equal(await gate.innerText(),['Requires level '+requirement.level,...attrs,'PoE2DB ↗'].join(' · '),name);
     assert.equal(await gate.getByRole('link').getAttribute('href'),requirement.url,name);
    }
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
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(hold[0])+']').count(),0,name);
   }
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent(id('Sentinel Greathelm')));
   const old=panel('Sentinel Greathelm');
   await old.locator('[data-item-base-observation]').getByText('274',{exact:true}).waitFor();
   assert.equal(await old.getByRole('link',{name:/stats and artwork on PoE2DB/}).count(),0);
   await p.goto(base+'#item='+encodeURIComponent('unique:horns-of-bynden:regular'));
   await panel('Horns of Brynden').locator('[data-reviewed-properties]').waitFor();
   assert.equal(await details('Horns of Brynden').getAttribute('data-item-id'),'unique:horns-of-bynden:regular');
   const horns=panel('Horns of Brynden').locator('[data-horns-armour101]');
   await horns.waitFor();assert.equal(await horns.count(),1);
   assert.equal(await horns.getAttribute('data-unique-id'),'42');
   assert.equal(await horns.getAttribute('data-base-id'),'2384');
   assert.equal(await horns.getAttribute('data-item-quality'),'0');
   assert.equal(await horns.innerText(),'Rusted Greathelm · Armour at 0% quality: 49 (29 base +20 from the item modifier). Vaal Tools · 1.0.1 base data ↗ · PoE2k · named item ↗ · Exile Nexus · 0% quality ↗');
   assert.deepEqual(await horns.getByRole('link').evaluateAll(xs=>xs.map(a=>a.href)),[
    'https://vaal.tools/uniques/horns_of_brynden/','https://poe2k.com/db/uniques/horns-of-brynden','https://exilenexus.com/poe2/uniques/horns-of-brynden']);
   assert.doesNotMatch(await horns.innerText(),/Requires|Level 50|58[.]8|Maximum Armour|Runemastered/);
   await p.goto(base+'#item='+encodeURIComponent('unique:horns-of-bynden:runemastered'));
   const upgraded=p.locator('[id="item-panel-unique:horns-of-bynden:runemastered"]');
   await upgraded.locator('[data-current-named-upgrade]').waitFor();
   assert.equal(await upgraded.locator('[data-horns-armour101]').count(),0,'Runemastered exact separate output');

   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,rows.length,'regular helmets with exact linked stats/art; ordinary Rusted vs Unique Horns; removals');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
