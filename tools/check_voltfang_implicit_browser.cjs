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
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,...preserved] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const region=p.getByRole('region',{name:name+' item details',exact:true}); await region.waitFor({timeout:22000});
   await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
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
  }}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
