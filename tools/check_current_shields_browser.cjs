'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const id=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const profiles=new Map([
 ['Buckler',['Evasion','Base block chance']],
 ['Crest Shield',['Armour','Energy Shield','Base block chance']],
 ['Targe',['Armour','Evasion','Base block chance']],
 ['Tower Shield',['Armour','Base block chance']],
]);
const bucklerEquip=new Map([
 ['Wooden Buckler',['5','10']],
 ['Plated Buckler',['11','18']],
 ['Iron Buckler',['16','25']],
 ['Ridged Buckler',['22','33']],
 ['Spiked Buckler',['26','38']],
 ['Ringed Buckler',['33','48']],
 ['Edged Buckler',['39','56']],
 ['Laminate Buckler',['45','64']],
 ['Pearl Buckler',['50','71']],
 ['Oak Buckler',['45','64']],
 ['Painted Buckler',['48','69']],
 ['Coiled Buckler',['51','73']],
 ['Gutspike Buckler',['70','99']],
 ['Ancient Buckler',['75','107']],
 ['Desert Buckler',['80','115']],
]);
const otherShieldEquip=new Map([["Painted Crest Shield",[["Required level","45"],["Strength required","36"],["Intelligence required","36"]]],["Engraved Crest Shield",[["Required level","48"],["Strength required","38"],["Intelligence required","38"]]],["Descry Crest Shield",[["Required level","51"],["Strength required","40"],["Intelligence required","40"]]],["Ironwood Targe",[["Required level","45"],["Strength required","36"],["Dexterity required","36"]]],["Fur-lined Targe",[["Required level","48"],["Strength required","38"],["Dexterity required","38"]]],["Mercenary Targe",[["Required level","51"],["Strength required","40"],["Dexterity required","40"]]],["Aged Tower Shield",[["Required level","45"],["Strength required","64"]]],["Metalworked Tower Shield",[["Required level","48"],["Strength required","69"]]],["Cultist Tower Shield",[["Required level","51"],["Strength required","73"]]]]);
const equipRows=name=>bucklerEquip.has(name)?[
 ['Required level',bucklerEquip.get(name)[0]],['Dexterity required',bucklerEquip.get(name)[1]],
]:otherShieldEquip.get(name)||[];
const expectedLabels=r=>[...profiles.get(r.slot),...equipRows(r.name).map(([label])=>label)];
const witness=new Map([
 ['Leather Buckler',[['Evasion','10'],['Base block chance','20%']]],
 ['Desert Buckler',[['Evasion','192'],['Base block chance','20%']]],
 ['Descry Crest Shield',[['Armour','89'],['Energy Shield','26'],['Base block chance','25%']]],
 ['Fur-lined Targe',[['Armour','85'],['Evasion','76'],['Base block chance','25%']]],
 ['Cultist Tower Shield',[['Armour','163'],['Base block chance','26%']]],
]);
const regular=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.variant==='regular'&&profiles.has(r.slot));
const arrivals=regular.filter(([k,r])=>JSON.stringify(stats[k]?.map(x=>x[0]))===JSON.stringify(expectedLabels(r)));
const counts=rows=>Object.fromEntries([...profiles.keys()].map(s=>[s,rows.filter(([,r])=>r.slot===s).length]));
assert.deepEqual(counts(regular),{'Buckler':19,'Crest Shield':18,'Targe':18,'Tower Shield':20});
assert.deepEqual(counts(arrivals),{'Buckler':16,'Crest Shield':3,'Targe':3,'Tower Shield':3});
assert.equal(arrivals.reduce((n,[,r])=>n+profiles.get(r.slot).length,0),56);
assert.equal(bucklerEquip.size,15);
for(const [name] of bucklerEquip)assert.deepEqual(stats[id(name)].slice(2).map(x=>x.slice(0,2)),equipRows(name));
assert.equal([...otherShieldEquip.values()].flat().length,24);
for(const [name,rows] of otherShieldEquip)assert.deepEqual(stats[id(name)].slice(profiles.get(seeds[id(name)].slot).length).map(x=>x.slice(0,2)),rows);
for(const [name,lines] of witness)assert.deepEqual(stats[id(name)].slice(0,lines.length).map(x=>x.slice(0,2)),lines);
const removed=['Spikeward Buckler','Jingling Buckler','Bladeguard Buckler','Dekharan Crest Shield','Quartered Crest Shield','Glowering Crest Shield','Polished Targe','Stone Targe','Avian Targe','Bulwark Tower Shield','Noble Tower Shield','Goldworked Tower Shield'];
const special=['Golden Shield','Venerable Defender','Glacial Fortress','DNT-UNUSED Venerable Defender'];
for(const name of [...removed,...special]){
 assert.equal(seeds[id(name)],undefined);
 assert.equal(stats[id(name)],undefined);
}
const statsClass={'Buckler':'Bucklers','Crest Shield':'Crest_Shields','Targe':'Targes','Tower Shield':'Tower_Shields'};
const releaseLink=(p,name)=>p.getByRole('link',{name:name+' artwork on PoE2DB ↗',exact:true});
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   const outside=[];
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
     outside.push(url);return r.abort();
    }
    const [w,h]=dimensions;
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%"/></svg>'});
   });
   const details=name=>p.getByRole('button',{name:'Details for '+name,exact:true});
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   async function open(key,name){await p.goto(base+'#item='+encodeURIComponent(key));const box=panel(name);await box.waitFor();return box;}
   await p.goto(base+'#items');
   const search=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const [name,query] of [
    ['Leather Buckler','leather bucklers'],
    ['Descry Crest Shield','descry crest shields'],
    ['Fur-lined Targe','fur-lined targes'],
    ['Cultist Tower Shield','cultist tower shields'],
   ]){
    for(const q of [name,query]){
     await search.fill(q); await details(name).waitFor();
     assert.equal(await details(name).getAttribute('data-item-id'),id(name));
    }
   }
   await details('Cultist Tower Shield').press('Enter');
   await panel('Cultist Tower Shield').locator('[data-reviewed-properties]').waitFor();
   const check=width===390?arrivals:arrivals.filter(([,r])=>witness.has(r.name));
   for(const [key,{name}] of check){
    const box=await open(key,name),section=box.locator('[data-reviewed-properties]');
    const promoted=otherShieldEquip.has(name)||seeds[key].slot==='Buckler';
    const url=stats[key][0][2], link=promoted?box.getByRole('link',{name:'Exact item on PoE2DB',exact:true}):releaseLink(section,name);
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),url);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.match(await link.getAttribute('rel'),/\bnoopener\b/);
    const mappedBuckler=promoted&&seeds[key].slot==='Buckler';
    assert.equal(await box.locator('a[href="'+url+'"]').count(),promoted&&!mappedBuckler?2:1);
    if(promoted){
     assert.equal(await section.locator('a[href="'+url+'"]').count(),mappedBuckler?0:1,'separate stats source retained without duplicate exact art link');
     assert.equal(await box.locator('.item-catalogue-art a[href="'+url+'"]').count(),1,'one exact artwork source');
     if(mappedBuckler)assert.equal(await section.locator('[data-reviewed-base-art]').count(),0);
    }
    const numbers=section.getByRole('link',{name:'PoE2DB stats ↗',exact:true});
    assert.equal(await numbers.getAttribute('href'),'https://poe2db.tw/us/'+statsClass[seeds[key].slot]);
    assert.notEqual(await numbers.getAttribute('href'),await link.getAttribute('href'));
    const credit=promoted?box.locator('figure[data-catalogue-art] figcaption'):section.getByText('Artwork: Grinding Gear Games',{exact:true});
    await credit.waitFor();
    assert.equal(await credit.count(),1);
    if(promoted){
     const mapped=exactArt[key],figure=box.locator('figure[data-catalogue-art]');assert.ok(mapped,key);
     await figure.locator('img').evaluate(i=>i.decode());
     assert.equal(await figure.locator('img').getAttribute('src'),mapped.image);
     assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer');
     const caption=await credit.innerText();assert.match(caption,/Artwork: Grinding Gear Games/);
     assert.equal(caption.includes('Shared base artwork'),mapped.shared_with.length>0,key);
     assert.equal(await section.locator('[data-item-icon-links]').count(),0);
    }
    assert.deepEqual(await section.locator('dl dt, dl dd').allTextContents(),stats[key].flatMap(x=>x.slice(0,2)));
    const rows=await section.locator('dl dt, dl dd').allTextContents();
    assert.deepEqual(rows.slice(profiles.get(seeds[key].slot).length*2),equipRows(name).flat());
    assert.equal(await box.getByText('Required level',{exact:true}).count(),equipRows(name).length?1:0);
    for(const attribute of ['Strength','Dexterity','Intelligence']){
     const label=attribute+' required';
     assert.equal(await box.getByText(label,{exact:true}).count(),equipRows(name).some(([k])=>k===label)?1:0);
    }
    assert.equal(await box.getByText(/^(Drop level|Runic Ward|Movement speed|Strength requirement|Dexterity requirement|Intelligence requirement)$/i).count(),0);
    assert.equal(await box.locator('img,iframe').count(),promoted?1:0);
    if(promoted)assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),1);

    assert.doesNotMatch(await box.innerText(),/Can be obtained|drops? from|No 1\.0 stats listed/);
    await link.focus();
    assert.equal(await link.evaluate(a=>a===document.activeElement),true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflows at '+width);
   }
   assert.deepEqual(outside,[]);
   for(const name of width===390?removed:[removed[0],removed[3],removed[6],removed[9]]){
    const seed=Object.entries(seeds).find(([,r])=>r.name===name&&r.filter_notices?.some(f=>f.type==='removed'));
    assert.ok(seed,name+' lost its official removal card');
    const box=await open(seed[0],name);
    await box.getByText(/^Name removed from the 1\.0 loot filter\./).waitFor();
    assert.equal(await box.locator('a[href^="https://pathofexile2.com/news/1420"]').count(),1);
    assert.equal(await box.locator('[data-reviewed-properties]').count(),0);
   }
   for(const [name,number] of [['Aegis Buckler','139'],['Blazon Crest Shield','10'],['Hardwood Targe','10'],['Splintered Tower Shield','18']]){
    const box=await open(id(name),name), old=box.locator('[data-item-base-observation]');
    await old.getByText(number,{exact:true}).first().waitFor();
    assert.equal(await releaseLink(box,name).count(),0);
   }
   const ornate=await open(id('Ornate Buckler'),'Ornate Buckler');
   await ornate.getByText(/124 Evasion/).first().waitFor();
   await ornate.getByText(/148 Evasion/).first().waitFor();
   assert.equal(await releaseLink(ornate,'Ornate Buckler').count(),0);
   assert.equal(await ornate.locator('figure[data-catalogue-art]').count(),0);
   assert.equal(await p.locator('[data-item-card-art="base:ornate-buckler:regular"]').count(),0,'ambiguous exact held thumbnail');
   assert.deepEqual(outside,[]);
   console.log('PASS',engine,width,check.length,'current regular shields; credited exact links, search, old variants and official removal controls');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
