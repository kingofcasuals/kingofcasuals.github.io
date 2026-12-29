'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const id=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const witness=new Map([
 ['Crude Bow',['6–9','5%','1.2']],
 ['Composite Bow',['19–31','5%','1.2']],
 ['Protector Bow',['35–53','5%','1.15','Projectile attacks have a 25–35% chance to Chain.']],
 ['Gemini Bow',['39–72','5%','1.15','Bow attacks have +50% Surpassing chance to fire an additional projectile.']],
 ['Fanatic Bow',['45–75','6.5%','1.2','Adds 28–64 Chaos Damage.']],
]);
const regular=Object.entries(seeds).filter(([,r])=>r.kind==='base'&&r.variant==='regular'&&r.slot==='Bow');
const arrivals=regular.filter(([k])=>stats[k]?.[0]?.[0]==='Base physical damage');
const display='https://poe2db.tw/us/Bows';
const removed=['Twin Bow','Adherent Bow','Militant Bow'];
assert.equal(regular.length,25);
assert.equal(arrivals.length,16);
assert.equal(arrivals.reduce((n,[k])=>n+stats[k].length,0),54);
assert.equal(arrivals.filter(([k])=>stats[k][3]?.[0]==='Built-in modifier').length,6);
assert.ok(!stats[id('Tribal Bow')].some(r=>r[0]==='Base critical hit chance'));
for(const [n,values] of witness) assert.deepEqual(stats[id(n)].map(x=>x[1]),values);
for(const n of [...removed,'Heartwood Shortbow']){assert.equal(seeds[id(n)],undefined);assert.equal(stats[id(n)],undefined);}
const artLink=(panel,n)=>panel.getByRole('link',{name:n+' artwork on PoE2DB ↗',exact:true});
const mapped=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const exactNewBows=new Set(["base:cavalry-bow:regular", "base:composite-bow:regular", "base:dualstring-bow:regular", "base:gemini-bow:regular", "base:guardian-bow:regular", "base:ironwood-shortbow:regular", "base:protector-bow:regular", "base:recurve-bow:regular", "base:rider-bow:regular", "base:shortbow:regular", "base:snakewood-shortbow:regular", "base:warden-bow:regular"]);
for(const name of ['Fanatic Bow','Warmonger Bow','Zealot Bow'])exactNewBows.add(id(name));
assert.equal(exactNewBows.size,15);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(15000);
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
   // A visible lazy img can still be selecting its request (Firefox/WebKit).
   // Observe the exact completed resource across a real frame, then decode it.
   const loadedArt=async(selector,art)=>{
    const loc=p.locator(selector),expected={selector,url:art.image,w:art.width,h:art.height};
    await loc.waitFor({state:'visible'});await loc.scrollIntoViewIfNeeded();
    try{
     await p.waitForFunction(async ({selector,url,w,h})=>{
      const image=document.querySelector(selector);
      const ready=im=>im?.isConnected&&im.getAttribute('src')===url&&im.currentSrc===new URL(url,document.baseURI).href&&im.complete&&im.naturalWidth===w&&im.naturalHeight===h;
      if(!ready(image))return false;
      await new Promise(requestAnimationFrame);
      return ready(image)&&document.querySelector(selector)===image;
     },expected,{timeout:15000});
     await loc.evaluate(async(im,{url,w,h})=>{
      await im.decode();
      if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||im.naturalWidth!==w||im.naturalHeight!==h)
       throw Error('Exact loaded Bow artwork changed during decode');
     },expected);
    }catch(error){
     console.error('Bow artwork readiness/decode',engine,width,expected,p.url(),
      await p.evaluate(selector=>{const im=document.querySelector(selector);return im&&{connected:im.isConnected,src:im.getAttribute('src'),currentSrc:im.currentSrc,complete:im.complete,w:im.naturalWidth,h:im.naturalHeight,rect:im.getBoundingClientRect().toJSON()};},selector).catch(e=>String(e)),offsite);
     throw error;
    }
   };
   const details=n=>p.getByRole('button',{name:'Details for '+n,exact:true});
   const panel=n=>p.getByRole('region',{name:n+' item details',exact:true});
   const open=async(k,n)=>{await p.goto(base+'#item='+encodeURIComponent(k));const t=panel(n);await t.waitFor();return t;};
   await p.goto(base+'#items');
   const search=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const value of ['Crude Bow','crude bows','Gemini Bow','gemini bows']){
    const expected=value.toLowerCase().startsWith('crude')?'Crude Bow':'Gemini Bow';
    await search.fill(value);await details(expected).waitFor();
    assert.equal(await details(expected).getAttribute('data-item-id'),id(expected));
   }
   await details('Gemini Bow').press('Enter');await panel('Gemini Bow').locator('figure[data-catalogue-art]').waitFor();
   const checked=width===320?arrivals.filter(([,r])=>witness.has(r.name)):arrivals;
   for(const [k,{name}] of checked){
    const pane=await open(k,name),info=pane.locator('[data-reviewed-properties]');
    const isMapped=exactNewBows.has(k)||k===id('Crude Bow'),art=isMapped?mapped[k]:null;
    const figure=pane.locator('figure[data-catalogue-art]');
    const link=isMapped?figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}):artLink(info,name),url=stats[k][0][2];
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),url);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await pane.locator('a[href="'+url+'"]').count(),1);
    const nums=info.getByRole('link',{name:'PoE2DB stats ↗',exact:true});
    assert.equal(await nums.getAttribute('href'),display);
    assert.notEqual(display,url);
    if(isMapped){
     await loadedArt('[id="item-panel-'+k+'"] figure[data-catalogue-art] img',art);
     assert.equal(await figure.locator('img').getAttribute('src'),art.image);
     assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer');
     assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
     assert.equal(await info.locator('[data-reviewed-base-art]').count(),0);
    }else{
     await info.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
     assert.equal(await info.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
    }
    assert.deepEqual(await info.locator('dl dt, dl dd').allTextContents(),stats[k].flatMap(a=>a.slice(0,2)));
    assert.equal(await pane.locator('img,iframe').count(),isMapped?1:0);
    const main=p.locator('[data-item-card-art="'+k+'"]');
    assert.equal(await main.count(),isMapped?1:0,name+' exact thumbnail scope');
    if(isMapped){await main.scrollIntoViewIfNeeded();await loadedArt('[data-item-card-art="'+k+'"] img',art);assert.equal(await main.locator('img').getAttribute('src'),art.image);assert.equal(await main.locator('img').getAttribute('referrerpolicy'),'no-referrer');}
    assert.doesNotMatch(await pane.innerText(),/No 1\.0 stats listed|DropLevel|Requires:|Obtainable|Runeforg(ed|ing)/i);
    await link.focus();assert.equal(await link.evaluate(e=>e===document.activeElement),true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow at '+width);
   }
   assert.deepEqual(offsite,[]);
   for(const name of removed){
    const old=Object.entries(seeds).find(([,r])=>r.name===name&&r.filter_notices?.some(a=>a.type==='removed'));
    assert.ok(old,name+' lost its official card');
    const pane=await open(old[0],name);
    await pane.getByText(/^Name removed from the 1\.0 loot filter\./).waitFor();
    assert.equal(await pane.locator('[data-reviewed-properties]').count(),0);
    assert.equal(await pane.locator('a[href^="https://pathofexile2.com/news/1420"]').count(),1);
   }
   const t=await open(id('Tribal Bow'),'Tribal Bow');
   const info=t.locator('[data-item-base-observation]');
   await info.getByText('Base critical hit chance',{exact:true}).waitFor();
   assert.equal(await info.getByText('Base critical hit chance',{exact:true}).count(),1);
   assert.match(await info.innerText(),/5%/);
   assert.match(await t.innerText(),/Poison target limit/);
   assert.match(await t.innerText(),/1\.15/);
   assert.match(await t.innerText(),/37–55/);
   assert.match(await t.innerText(),/Existing copies do not gain this new implicit/);
   const help=t.locator('[data-tribal-poison-clarity]');
   assert.equal(await help.count(),1);
   assert.match(await help.innerText(),/^Each enemy can have one more of your Poisons at the same time\./);
   assert.equal(await help.getByRole('link',{name:'Current item data ↗'}).getAttribute('href'),'https://vaal.tools/items/bow_tribal_bow/');
   assert.equal(await t.getByText('+1 to Poison target limit.',{exact:false}).count(),1);
   for(const [other,name] of [
    ['base:chieftain-bow:regular','Chieftain Bow'],['unique:the-flame-of-hope:regular','The Flame of Hope'],
    ['base:crude-bow:runeforged','Runeforged Crude Bow'],['unclassified:twin-bow:regular','Twin Bow']
   ]){
    const pane=await open(other,name);
    await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
    assert.equal(await pane.locator('[data-tribal-poison-clarity]').count(),0,other);
   }

   const c=await open(id('Cultist Bow'),'Cultist Bow');
   await c.getByText('Base critical hit chance',{exact:true}).first().waitFor();
   assert.match(await c.innerText(),/6\.5%/);
   assert.match(await c.innerText(),/22–37/);
   assert.match(await c.innerText(),/7 to 19|7–19/);
   // Exact independent 1.0.1 icon witness: no incorrect art on related ordinary bases.
   const artRoot='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/';
   const cohort=[['Crude Bow','Bow01'],['Double Limb Bow','Bow11'],['Greatbow',null],['Warbow',null]];
   const indexRows=new Map((await index.json()).items.map(r=>[r.id,r]));
   for(const [name,asset] of cohort){
    const k=id(name),mainSelector='[data-item-card-art="'+k+'"]',art=asset?{image:artRoot+asset+'.webp',width:212,height:420}:null;
    if(art){
     const peers=name==='Crude Bow'?['base:crude-bow:runeforged']:[];
     assert.deepEqual(mapped[k],{...art,source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.0',shared_with:peers});
     assert.deepEqual(indexRows.get(k).thumbnail,{...art,badge:peers.length?'Shared art':''},k);
    }else{
     assert.equal(mapped[k],undefined,k);
     assert.equal(indexRows.get(k).thumbnail,undefined,k);
    }
    await p.goto(base+'#items');await search.fill(name);
    const button=details(name);await button.waitFor();assert.equal(await button.getAttribute('data-item-id'),k);
    assert.equal(await button.getAttribute('aria-expanded'),'false',k);
    const main=p.locator(mainSelector);assert.equal(await main.count(),art?1:0,k);
    if(art){
     await loadedArt(mainSelector+' img',art);
     assert.equal(await main.locator('img').getAttribute('referrerpolicy'),'no-referrer',k);
    }
    await button.press('Enter');
    const pane=panel(name);await pane.waitFor();
    const figure=pane.locator('figure[data-catalogue-art]'),info=pane.locator('[data-reviewed-properties]');
    await info.waitFor();
    assert.equal(await figure.count(),art?1:0,k);
    if(art){
     await loadedArt('[id="item-panel-'+k+'"] figure[data-catalogue-art] img',art);
     assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer',k);
     assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),mapped[k].source,k);
     assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    }else assert.equal(await pane.locator('img,iframe').count(),0,k);
    assert.deepEqual(await info.locator('dl dt, dl dd').allTextContents(),stats[k].flatMap(x=>x.slice(0,2)),k);
   }
   const forgedCrude='base:crude-bow:runeforged';
   assert.deepEqual(indexRows.get(forgedCrude).thumbnail,{image:artRoot+'Bow01.webp',width:212,height:420,badge:'Shared art'});
   assert.deepEqual(mapped[forgedCrude],{image:artRoot+'Bow01.webp',width:212,height:420,source:'https://poe2db.tw/us/Runeforged_Crude_Bow',version:'1.0.0',shared_with:['base:crude-bow:regular']});
   for(const other of ['unclassified:twin-bow:regular','unique:widowhail:regular','unique:windripper:regular']){
    const item=indexRows.get(other),thumb=item.thumbnail,entry=thumb?.entry_id?authored[thumb.entry_id]:null;
    assert.ok(item,other);
    assert.ok(![artRoot+'Bow01.webp',artRoot+'Bow11.webp',artRoot+'Bow12.webp'].includes(thumb?.image||entry?.[0]),other);
   }
   assert.deepEqual(offsite,[]);
   console.log('PASS',engine,width,checked.length,'ordinary Bow cards and exact credited art/stat links; Tribal, Cultist, and all removal controls');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
