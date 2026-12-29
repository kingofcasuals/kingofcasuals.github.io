'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const makeshift='base:makeshift-crossbow:regular';
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const item='https://poe2db.tw/us/Makeshift_Crossbow';
const roster='https://poe2db.tw/us/Crossbows';
const expected=[['Base physical damage','6–11'],['Base critical hit chance','5%'],['Attacks per second','1.6'],['Reload time','0.8 s']];
assert.deepEqual(stats[makeshift],expected.map(([a,b])=>[a,b,item]));
assert.equal(Object.values(seeds).filter(r=>r.kind==='base'&&r.slot==='Crossbow'&&r.variant==='regular').length,28);
assert.equal(seeds['base:taut-crossbow:regular'],undefined);
assert.equal(stats['base:taut-crossbow:regular'],undefined);
const removed=['Twin Crossbow','Cannonade Crossbow','Bleak Crossbow'];
const infernal=["PoE2DB calculated damage split", "18.85–106.6 Physical; 10.15–57.4 Fire. Some 1.0 sources round the split or leave it unsplit.", "https://poe2db.tw/us/Crossbows#:~:text=Physical%20Damage%3A%2018.85%2D106.6"];
const id=s=>'base:'+s.toLowerCase().replaceAll(' ','-')+':regular';
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const w of [320,390,1920]){
   const p=await b.newPage({viewport:{width:w,height:850},reducedMotion:'reduce'}); p.setDefaultTimeout(15000);
   const external=[];
   const catalogue=await p.request.get(new URL('data/item-catalogue/index.json',base).href);
   assert.ok(catalogue.ok(),'compiled thumbnail index should load');
   const authored=require('../docs/poe2/entry-art.json');
   const approved=new Map();
   for(const {thumbnail:t} of (await catalogue.json()).items){
    const a=t?.entry_id?authored[t.entry_id]:null;
    if(t?.image)approved.set(t.image,t);
    else if(a)approved.set(a[0],{width:a[1],height:a[2]});
   }
   
   await p.route('**/*',r=>{
    const req=r.request(),u=req.url();
    if(u.startsWith(base))return r.continue();
    const art=approved.get(u);
    if(req.resourceType()!=='image'||!art||req.headers().referer!==undefined){
     external.push(u);return r.abort();
    }
    return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
   });
   const details=n=>p.getByRole('button',{name:'Details for '+n,exact:true});
   const panel=n=>p.getByRole('region',{name:n+' item details',exact:true});
   const open=async(k,n)=>{await p.goto(base+'#item='+encodeURIComponent(k));const t=panel(n);await t.waitFor();return t;};
   await p.goto(base+'#items');
   const q=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const query of ['Makeshift Crossbow','makeshift crossbows']){
    await q.fill(query);await details('Makeshift Crossbow').waitFor();
    assert.equal(await details('Makeshift Crossbow').getAttribute('data-item-id'),makeshift);
   }
   await details('Makeshift Crossbow').press('Enter');
   await panel('Makeshift Crossbow').locator('[data-reviewed-properties]').waitFor();
   for(const box of [panel('Makeshift Crossbow'),await open(makeshift,'Makeshift Crossbow')]){
    const section=box.locator('[data-reviewed-properties]');
    const figure=box.locator('figure[data-catalogue-art]'),img=figure.locator('img');
    const art=figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    await art.waitFor();
    assert.equal(await art.getAttribute('href'),item);
    assert.equal(await art.getAttribute('target'),'_blank');
    assert.equal(await section.getByRole('link',{name:'PoE2DB stats ↗',exact:true}).getAttribute('href'),roster);
    assert.equal(await box.locator('a[href="'+item+'"]').count(),1);
    assert.equal(await section.locator('[data-reviewed-base-art],[data-item-icon-links]').count(),0);
    assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
    assert.equal(await img.getAttribute('src'),exactArt[makeshift].image);
    assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer');
    assert.deepEqual(await section.locator('dl dt, dl dd').allTextContents(),expected.flat());
    assert.doesNotMatch(await box.innerText(),/DropLevel|Requires:|Obtainable|Runeforged|new in 1\.0/i);
    assert.equal(await box.locator('img,iframe').count(),1);
    assert.equal(await p.locator('[data-item-card-art="'+makeshift+'"] img').getAttribute('src'),exactArt[makeshift].image);
    await art.focus();assert.ok(await art.evaluate(a=>a===document.activeElement));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   assert.deepEqual(external,[]);
   const tense=await open(id('Tense Crossbow'),'Tense Crossbow');
   await tense.locator("[data-item-base-observation]").getByText('Base physical damage',{exact:true}).waitFor();
   assert.match(await tense.innerText(),/9–16/);
   const alloy=await open(id('Alloy Crossbow'),'Alloy Crossbow');
   const moving=alloy.locator('dd').filter({hasText:'10–15% reduced movement speed penalty from using skills while moving.'});
   await moving.waitFor();
   assert.equal(await moving.count(),1);
   assert.match(await alloy.innerText(),/Existing copies do not gain this new implicit\./);
   assert.doesNotMatch(await alloy.innerText(),/reduced movement penalty while using skills/i);
   const gemini=await open(id('Gemini Crossbow'),'Gemini Crossbow');
   await gemini.getByText('GGG notes',{exact:true}).waitFor();
   assert.match(await gemini.innerText(),/0\.8 s/);
   assert.match(await gemini.innerText(),/1\.1 s/);
   assert.doesNotMatch(await gemini.locator('[data-base-reference]').innerText(),/Calculated damage split/);
   const elemental=await open(id('Infernal Crossbow'),'Infernal Crossbow');
   const split=elemental.locator('[data-base-reference]');
   await split.getByRole('link',{name:'Vaal Tools ↗',exact:true}).waitFor();
   assert.deepEqual(await split.evaluateAll(ps=>ps.map(p=>[p.textContent,p.querySelector('a').href])),[
    ['Requires level 77 · Calculated damage split: 10.15–57.4 Fire + 18.85–106.6 Physical · PoE2DB ↗','https://poe2db.tw/us/Crossbows#:~:text=Infernal%20Crossbow'],
    ['35% of this weapon’s base damage is Fire · Vaal Tools ↗','https://vaal.tools/items/crossbow_infernal_crossbow/'],
   ]);

   const refs=elemental.locator('[data-reviewed-properties]');
   const line=refs.getByText(infernal[0],{exact:true});
   await line.waitFor();
   assert.equal(await line.count(),1);
   assert.equal(await refs.locator('dt').getByText('Base physical damage',{exact:true}).count(),0);
   const citation=refs.locator('a[href="'+infernal[2]+'"]');
   await citation.waitFor();
   assert.equal(await citation.count(),1);
   assert.match(await refs.innerText(),/18\.85–106\.6 Physical; 10\.15–57\.4 Fire/);
   assert.match(await refs.innerText(),/Some 1\.0 sources round the split or leave it unsplit/);
   assert.doesNotMatch(await elemental.innerText(),/29–164 Physical|GGG calculated damage/);
   await elemental.getByText('20% more Ignite duration.',{exact:true}).waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const stout=await open(id('Stout Crossbow'),'Stout Crossbow');
   await stout.getByText(/No longer obtainable/).waitFor();
   assert.equal(await stout.locator('[data-item-base-observation],[data-reviewed-properties]').count(),0);
   for(const n of removed){
    const old=Object.entries(seeds).find(([,r])=>r.name===n&&r.filter_notices?.some(x=>x.type==='removed'));
    assert.ok(old,n+' no longer has its official 1.0 removal');
    const box=await open(old[0],n);
    await box.getByText(/^Name removed from the 1\.0 loot filter\./).waitFor();
    assert.equal(await box.locator('[data-reviewed-properties]').count(),0);
   }
   assert.deepEqual(external,[]);
   console.log('PASS',engine,w,'Makeshift whole numeric/credit set, Tense distinct, Gemini split, and Stout/three removals unchanged');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
