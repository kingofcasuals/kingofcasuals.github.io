'use strict';
const A=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Runeforged Winged Spear','base:winged-spear:runeforged',/0–133/,/1.6/,/Spear Throw/],
 ['Winged Spear','base:winged-spear:regular',/Spear Throw/],
 ['Skysliver','unique:skysliver:regular',/No Physical Damage/i],
 ['Runeforged War Spear','base:war-spear:runeforged',/Spear Throw/,/25–35% increased projectile speed/i],
 ['Striking Spear','base:striking-spear:regular',/Calculated from the 50% conversion/,/13.5–53/],
 ['Temple Spear','base:temple-spear:regular',/Calculated from the 50% conversion/,/17–67.5/],
];
const line='100% of this weapon’s base damage is Lightning';
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,...values] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const region=p.getByRole('region',{name:name+' item details',exact:true}); await region.waitFor({timeout:22000});
   await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   const copy=await region.innerText();for(const value of values)A.match(copy,value,id);
   const lightningSplit=region.locator('[data-item-native-base-implicits]').getByText('50% of this weapon’s base damage is Lightning',{exact:true});
   A.equal(await lightningSplit.count(),['base:striking-spear:regular','base:temple-spear:regular'].includes(id)?1:0,id+' native split');
   const proof=region.getByText(line,{exact:false});
   A.equal(await proof.count(),id===cases[0][1]?1:0,id);
   if(id===cases[0][1]){
    A.equal(await proof.getByRole('link',{name:'PoE2DB ↗'}).getAttribute('href'),'https://poe2db.tw/us/Runeforged_Winged_Spear');
    A.equal(await region.getByText(/0–133/).count(),1,id);
    A.equal(await region.getByText(/0–125/).count(),1,id+' history retained once');
   }
   console.log('PASS',engine,width,id);
  }}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
