'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Voltfang Talisman','base:voltfang-talisman:regular',/20–30% increased magnitude of Shock/i,/7.5–42.6 Lightning/,/17.5–99.4 Physical/],
 ['Thunder Talisman','base:thunder-talisman:regular',/20–30% increased Shock magnitude/i,/30% of this weapon’s base damage is Lightning/],
 ['Cinderbark Talisman','base:cinderbark-talisman:regular',/30% of this weapon’s base damage is Fire/],
 ['Fury of the King','unique:fury-of-the-king:regular',/Molten Crash/,/Bear Skills Convert 80% of Physical Damage to Fire Damage/i],
 ['Familial Talisman','base:familial-talisman:regular',/Minions deal 30–50% increased damage/i],
 ['Howling Talisman','unclassified:howling-talisman:regular',/removed/i]
];
const current='30% of this weapon’s base damage is Lightning';
const stale='30% of this weapon’s base Physical damage is converted to Lightning';
const icon='https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/VoltfangTalisman.webp';
const art=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const ledger=require('../docs/poe2/entry-art.json')['p100-gear-weapon-voltfang-talisman'];
A.deepEqual(ledger,[icon,212,212,{source:'poe2db',card:'https://poe2db.tw/us/Voltfang_Talisman',patch:'1.0.0'}]);
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const index=await p.request.get(new URL('data/item-catalogue/index.json',base).href);A.ok(index.ok());
  const rows=new Map((await index.json()).items.map(r=>[r.id,r]));
  let requests=0;
  await p.route('**/*',r=>{
   const req=r.request();
   if(req.url().startsWith(base))return r.continue();
   if(req.url()!==icon)return r.abort();
   A.equal(req.resourceType(),'image');A.equal(req.headers().referer,undefined);requests++;
   return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="212" height="212"><rect width="100%" height="100%"/></svg>'});
  });
  const decoded=async selector=>{
   const loc=p.locator(selector);
   await loc.waitFor();await loc.scrollIntoViewIfNeeded();
   await p.waitForFunction(async ({selector,icon})=>{
    const image=document.querySelector(selector);
    const ready=im=>im?.isConnected&&im.getAttribute("src")===icon&&im.currentSrc===new URL(icon,document.baseURI).href&&im.complete&&im.naturalWidth===212&&im.naturalHeight===212;
    if(!ready(image))return false;
    await new Promise(requestAnimationFrame);
    return ready(image)&&document.querySelector(selector)===image;
   },{selector,icon},{timeout:15000});
   await loc.evaluate(async im=>{
    await im.decode();if(!im.isConnected||!im.complete||im.naturalWidth!==212||im.naturalHeight!==212)
      throw Error('Exact shared Talisman art failed to decode');
   });
   A.equal(await loc.getAttribute('src'),icon);A.equal(await loc.getAttribute('referrerpolicy'),'no-referrer');
  };
  try{for(const [name,id,...preserved] of cases){
   const shared=id===cases[0][1]||id===cases[1][1];
   if(shared){
    const peer=id===cases[0][1]?cases[1][1]:cases[0][1];
    A.deepEqual(art[id],{image:icon,source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),width:212,height:212,version:'1.0.0',shared_with:[peer]});
    A.deepEqual(rows.get(id).thumbnail,{image:icon,width:212,height:212,badge:'Shared art'});
    await p.goto(base+'#items');const search=p.getByRole('combobox',{name:'Search item catalogue',exact:true});await search.fill(name);
    const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});await toggle.waitFor();
    A.equal(await toggle.getAttribute('data-item-id'),id);A.equal(await toggle.getAttribute('aria-expanded'),'false');
    await decoded('[data-item-card-art="'+id+'"] img');
    await toggle.press('Enter');
   }else{
    A.notEqual(rows.get(id)?.thumbnail?.image,icon,id);
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   }
   const region=p.getByRole('region',{name:name+' item details',exact:true}); await region.waitFor({timeout:22000});
   await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   if(shared){
    const figure=region.locator('figure[data-catalogue-art]');await decoded('[id="item-panel-'+id+'"] figure[data-catalogue-art] img');
    A.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art[id].source);
    A.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    A.match(await figure.locator('figcaption').innerText(),/Shared base artwork/i);
   }
   const copy=await region.innerText(); for(const pattern of preserved) A.match(copy,pattern,id);
   const proof=region.getByText(current,{exact:false});
   A.equal(await region.getByText(stale,{exact:false}).count(),0,id);
   A.equal(await proof.count(),[cases[0][1],cases[1][1]].includes(id)?1:0,id);
   if(id===cases[0][1]){
    A.equal(await proof.getByRole('link',{name:'Vaal Tools ↗'}).getAttribute('href'),'https://vaal.tools/items/talisman_voltfang_talisman/');
    A.match(copy,/Required level\s+45 Read official source/i);
    A.doesNotMatch(copy,/25–142 Physical/);
   }
   console.log('PASS',engine,width,id);
  }A.ok(requests>0,'exact shared art requested');}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
