'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const expected={
 'Twig Focus':12,
 'Woven Focus':15,
 'Antler Focus':18,
 'Engraved Focus':22,
 'Tonal Focus':26,
 'Crystal Focus':29,
 'Voodoo Focus':34,
 'Plumed Focus':36,
 'Runed Focus':42,
 'Whorl Focus':47,
 'Wreath Focus':42,
 'Staghorn Focus':45,
 'Jingling Focus':47,
 'Druidic Focus':62,
 'Leyline Focus':71,
 'Sacred Focus':81,
 'Tasalian Focus':91,
};
const equip={"Woven Focus":[6,11],"Antler Focus":[10,17],"Engraved Focus":[16,25],"Tonal Focus":[22,33],"Crystal Focus":[26,38],"Voodoo Focus":[33,48],"Plumed Focus":[36,52],"Runed Focus":[45,64],"Wreath Focus":[45,64],"Staghorn Focus":[48,69],"Whorl Focus":[51,73],"Jingling Focus":[51,73],"Druidic Focus":[65,91],"Leyline Focus":[70,99],"Sacred Focus":[75,107],"Tasalian Focus":[80,115]};
const rowStats=(name,es)=>[['Energy Shield',String(es),url(name)],...(equip[name]?
 [['Required level',String(equip[name][0]),url(name)],['Intelligence required',String(equip[name][1]),url(name)]]:[])];
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const id=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const url=name=>'https://poe2db.tw/us/'+name.replaceAll(' ','_');
const existing=['Attuned Focus','Oracular Focus','Radiant Focus'];
const gone=['Arrayed Focus','Cultist Focus','Hallowed Focus'];
const removedId=name=>id(name).replace(/^base:/,'unclassified:');
assert.equal(Object.keys(expected).length,17);
for(const name of gone){
 assert.equal(seeds[id(name)],undefined);
 const removed=seeds[removedId(name)];
 assert.equal(removed.name,name);
 assert.deepEqual(removed.filter_notices,[{type:'removed',source:'ggg-filter-1420:removed:'+removedId(name)}]);
 assert.equal(stats[removedId(name)],undefined);
}
assert.deepEqual(Object.values(seeds).filter(r=>r.slot==='Focus'&&r.kind==='base').map(r=>r.name).sort(),
 [...Object.keys(expected),...existing].sort());
for(const [name,es] of Object.entries(expected)){
 const row=seeds[id(name)];
 assert.deepEqual(row,{name,kind:'base',slot:'Focus',variant:'regular',fields:{},
  item_coverage:'unpublished',change_evidence:'no_documented_change',change_source:null});
 assert.deepEqual(stats[id(name)],rowStats(name,es));
}
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(12000);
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
   const query=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const text of ['focus Tasalian','Tasalian','Tasalian Focus']){
    await query.fill(text);
    await details('Tasalian Focus').waitFor();
    assert.equal(await details('Tasalian Focus').getAttribute('data-item-id'),id('Tasalian Focus'));
   }
   assert.equal(await details('Runeforged Tasalian Focus').count(),0);
   await details('Tasalian Focus').press('Enter');
   await panel('Tasalian Focus').locator('[data-reviewed-properties]').waitFor();
   for(const [name,es] of Object.entries(expected)){
    await p.goto(base+'#item='+encodeURIComponent(id(name)));
    const detail=panel(name),r=detail.locator('[data-reviewed-properties]');
    const art=r.locator('[data-item-icon-links]');
    const mapped=exactArt[id(name)],figure=detail.locator('figure[data-catalogue-art]');
    assert.ok(mapped,name+' exact regular art required');
    const link=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    await figure.waitFor();
    await figure.locator('img').evaluate(i=>i.decode());
    assert.equal(await figure.locator('img').getAttribute('src'),mapped.image,name);
    assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer');
    const credit=await figure.locator('figcaption').innerText();
    assert.match(credit,/Artwork: Grinding Gear Games/);
    assert.equal(credit.includes('Shared base artwork'),mapped.shared_with.length>0,name);
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),url(name));
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await detail.locator('a[href="'+url(name)+'"]').count(),2);
    assert.equal(await r.locator('a[href="'+url(name)+'"]').count(),1,'one independent reviewed stats source');
    assert.equal(await figure.locator('a[href="'+url(name)+'"]').count(),1,'one exact artwork source');
    assert.equal(await art.count(),0);
    const expect=rowStats(name,es);
    assert.deepEqual(await r.locator('dl dt').allTextContents(),expect.map(([label])=>label));
    assert.deepEqual(await r.locator('dl dd').allTextContents(),expect.map(([,value])=>value));
    assert.equal(await detail.locator('dt').getByText(/^(Drop level|Runic Ward)$/i).count(),0);
    assert.equal(await detail.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),1);
    assert.equal(await p.locator('[data-item-card-art="'+id(name)+'"]').count(),1,name+' exact thumbnail scope');
    await link.focus();
    assert.equal(await link.evaluate(a=>document.activeElement===a),true);
   }
   for(const name of gone){
    await p.goto(base+'#item='+encodeURIComponent(removedId(name)));
    const detail=panel(name);
    await detail.getByText(/^Name removed from the 1\.0 loot filter\./).waitFor();
    const ggg='https://pathofexile2.com/news/1420#:~:text='+encodeURIComponent(name);
    assert.equal(await detail.locator('a[href="'+ggg+'"]').count(),1);
    assert.equal(await detail.locator('[data-reviewed-properties]').count(),0);
    assert.equal(await detail.locator('[data-item-icon-links],figure[data-catalogue-art]').count(),0);
    assert.equal(await p.locator('[data-item-card-art='+JSON.stringify(removedId(name))+']').count(),0);
    assert.equal(await detail.getByRole('link',{name:'PoE2DB ↗',exact:true}).count(),0);
   }
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent(id('Attuned Focus')));
   const control=panel('Attuned Focus').locator('[data-item-base-observation]');
   await control.getByText('49',{exact:true}).waitFor();
   await control.getByText('77',{exact:true}).waitFor();
   assert.equal(await panel('Attuned Focus').locator('[data-item-icon-links]').count(),0);
   // 'Focus' and 'Foci' inventory inclusion do not change an exact Unique route.
   await p.goto(base+'#items');
   for(const q of ['unique focus','unique foci','Deathrattle']){
    await query.fill(q);
    await details('Deathrattle').waitFor();
   }
   await p.close();
   assert.deepEqual(offsite,[]);
   console.log('PASS',engine,width,'17 regular 1.0 Foci; exact mapped artwork and independent stats links, keyboard, 3 GGG removals, existing and forged controls');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
