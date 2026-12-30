'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium', pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Blackfire Crossbow','base:blackfire-crossbow:regular',35,'Fire','https://vaal.tools/items/crossbow_blackfire_crossbow/',/6[–-]36/,/20% more Ignite Duration/i,/Existing copies are unaffected/i],
 ['Infernal Crossbow','base:infernal-crossbow:regular',35,'Fire','https://vaal.tools/items/crossbow_infernal_crossbow/',/10.15–57.4.*18.85–106.6|18.85–106.6.*10.15–57.4/s,/20% more Ignite duration/i],
 ['Runeforged Makeshift Crossbow','base:makeshift-crossbow:runeforged',45,'Cold','https://poe2db.tw/us/Runeforged_Makeshift_Crossbow',/37.95–70.4.*31.05–57.6/s],
 ['Makeshift Crossbow','base:makeshift-crossbow:regular'],
 ['Runeforged Sturdy Crossbow','base:sturdy-crossbow:runeforged',0,null,null,/85% of base damage is Lightning/,/0–67 Lightning Damage/],
 ['Varnished Crossbow','base:varnished-crossbow:regular',0,null,null,/Loads an additional bolt/i],
 ['Bleak Crossbow','base:bleak-crossbow:regular',0,null,null,/removed/i],
];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   try{for(const [name,id,pct,type,source,...preserved] of cases){
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const region=p.getByRole('region',{name:name+' item details',exact:true});
    await region.waitFor({timeout:22000}); await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'}); const copy=await region.innerText();
    if(pct){
     const text=pct===35?'35% of this weapon’s base damage is Fire':pct+'% of this weapon’s base Physical damage is converted to '+type;
     if(pct===35)A.doesNotMatch(copy,/35% of this weapon’s base Physical damage is converted to Fire/,id);
     A.equal(await region.getByText(text,{exact:false}).count(),1,id);
     const parent=region.getByText(text,{exact:false});
     const link=pct===35?parent.getByRole('link',{name:'Vaal Tools ↗'}):region.getByRole('link',{name:'Equipment source ↗'});
     A.equal(await link.getAttribute('href'),source,id);
    }else A.doesNotMatch(copy,/(?:35% of this weapon’s base damage is Fire|(?:35|45)% of this weapon’s base Physical damage is converted)/,id);
    for(const pattern of preserved) A.match(copy,pattern,id);
    const technical=region.locator('[data-item-technical-inventory]');
    if(id==='base:blackfire-crossbow:regular'){
     A.equal(await technical.count(),1,id);
     A.equal(await technical.getAttribute('data-item-technical-inventory'),id);
     A.equal(await technical.innerText(),'Technical info · Inventory size: 2 × 4 cells (1.0 game files).');
     A.equal(await technical.isVisible(),true);
     A.equal(await technical.evaluate(e=>e.classList.contains('item-detail-source')&&
      !!e.closest('[data-reviewed-properties]')&&!e.closest('[data-reviewed-properties]').querySelector('h4,dl')),true);
    }else A.equal(await technical.count(),0,id);
    console.log('PASS',engine,width,id);
   }}finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
