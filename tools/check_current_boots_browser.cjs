'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const promoted=new Set(["base:featherweight-boots:regular", "base:rawhide-boots:regular", "base:rough-greaves:regular", "base:straw-sandals:regular", "base:adherent-leggings:regular", "base:ancient-leggings:regular", "base:apostle-leggings:regular", "base:bangled-sandals:regular", "base:blacksteel-sabatons:regular"]);
const id=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const labels=new Set(['Armour','Evasion','Energy Shield']);
const witness={
 "Rough Greaves":[["Armour","22"]],
 "Grand Cuisses":[["Armour","89"],["Evasion","81"],["Energy Shield","25"]],
 "Sekhema Sandals":[["Energy Shield","83"]],
 "Blacksteel Sabatons":[["Armour","154"],["Evasion","140"]],
 "Faithful Leggings":[["Armour","134"],["Energy Shield","37"]],
 "Daggerfoot Shoes":[["Evasion","140"],["Energy Shield","43"]],
};
const ordinary=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.slot==='Boots'&&r.variant==='regular');
const fixtures=ordinary.filter(([key])=>stats[key]?.length&&stats[key].every(([label])=>labels.has(label)));
const removed=['Elegant Greaves','Bastion Sabatons','Treerunner Shoes'];
const withdrawn='unclassified:studded-boots:regular';
assert.equal(ordinary.length,80);
assert.equal(fixtures.length,66);
assert.equal(fixtures.reduce((n,[key])=>n+stats[key].length,0),98);
assert.equal(seeds[withdrawn].withdrawn_filter_notice,true);
assert.equal(stats[withdrawn],undefined);
for(const [name,r] of Object.entries(witness))assert.deepEqual(stats[id(name)].map(x=>x.slice(0,2)),r);
for(const name of [...removed,'Studded Boots','Golden Caligae','Golden Greaves'])assert.equal(seeds[id(name)],undefined);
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
   const search=p.getByRole('textbox',{name:'Search item catalogue',exact:true});
   for(const q of ['Rough Greaves','rough greaves boots']){
    await search.fill(q);await details('Rough Greaves').waitFor();
    assert.equal(await details('Rough Greaves').getAttribute('data-item-id'),id('Rough Greaves'));
   }
   await details('Rough Greaves').press('Enter');
   await panel('Rough Greaves').locator('[data-reviewed-properties]').waitFor();
   const checks=width===390?fixtures:fixtures.filter(([,r])=>r.name in witness);
   for(const [key,{name}] of checks){
    await p.goto(base+'#item='+encodeURIComponent(key));
    const detail=panel(name),section=detail.locator('[data-reviewed-properties]');
    let link;
    if(promoted.has(key)){
     link=section.locator('h4 a').first();await link.waitFor();
     assert.equal(await link.getAttribute('href'),stats[key][0][2]);
     assert.equal(await link.getAttribute('target'),'_blank');
     const art=exactArt[key],figure=detail.locator('figure[data-catalogue-art]');
     const image=figure.locator('img');await image.scrollIntoViewIfNeeded();
     assert.equal(await image.getAttribute('src'),art.image,key);
     const source=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
     assert.equal(await source.getAttribute('href'),art.source,key);
     assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
     assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),1,key);
    }else{
    link=section.getByRole('link',{name:name+' stats and artwork on PoE2DB ↗',exact:true});
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),stats[key][0][2]);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await detail.locator('a[href="'+stats[key][0][2]+'"]').count(),1);
    await section.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await section.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
    }
    assert.deepEqual(await section.locator('dl dt, dl dd').allTextContents(),stats[key].flatMap(x=>x.slice(0,2)));
    assert.equal(await detail.locator('dt').getByText(/^(Required level|Drop level|Runic Ward|Movement Speed|Intelligence required)$/i).count(),0);
    if(!promoted.has(key)){
    assert.equal(await detail.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0);
    assert.equal(await p.locator('[data-item-card-art="'+key+'"]').count(),0,name+' held thumbnail');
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
   }
   await p.goto(base+'#item='+encodeURIComponent(withdrawn));
   const studded=panel('Studded Boots');
   await studded.getByText(/Its 1.0 availability is not verified/).waitFor();
   assert.equal(await studded.locator('a[href="https://pathofexile2.com/news/1420#removed-items"]').count(),1);
   assert.equal(await studded.locator('[data-reviewed-properties],dl,img').count(),0);
   assert.doesNotMatch(await studded.innerText(),/listed as removed|base stats|can be obtained/i);
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent(id('Threaded Shoes')));
   const thread=panel('Threaded Shoes').locator('[data-reviewed-properties]');
   await thread.getByText('35',{exact:true}).waitFor();
   await thread.getByText('15',{exact:true}).waitFor();
   await p.goto(base+'#item='+encodeURIComponent(id('Featherweight Boots')));
   const light=panel('Featherweight Boots');
   const lightArt=light.locator('figure[data-catalogue-art]');await lightArt.waitFor();
   assert.equal(await lightArt.locator('img').getAttribute('src'),exactArt[id('Featherweight Boots')].image);
   assert.equal(await lightArt.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Featherweight_Boots');
   const defence=light.locator('[data-item-featherweight-defence]');
   await defence.waitFor();
   assert.equal(await defence.count(),1);
   assert.equal(await defence.innerText(),'No built-in defence value is listed for this base before modifiers. 1.0.1 base data ↗');
   assert.equal(await defence.getByRole('link').getAttribute('href'),'https://vaal.tools/items/boots_featherweight_boots/');
   assert.equal(await light.locator('[data-base-reference]').innerText(),'Requires level 1 · PoE2Way ↗');
   assert.equal(await light.locator('dt').getByText(/^(Base )?(Armour|Evasion( Rating)?|Energy Shield)$/i).count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,checks.length,'regular Boots with exact sole cited item link; removals, Studded hold and old stats retained');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
