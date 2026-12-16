'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium', pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Runeforged Crude Bow','base:crude-bow:runeforged',/42–62/],
 ['Crude Bow','base:crude-bow:regular',/6–9/],
 ['Widowhail','unique:widowhail:regular',/150–250%/],
 ['Runeforged Zealot Bow','base:zealot-bow:runeforged',/7–19 Chaos Damage component/],
 ['Runeforged Warden Bow','base:warden-bow:runeforged',/25–35.*chance to Chain/],
 ['Shortbow','base:shortbow:regular',/7–14/],
];
const conversion='100% of this weapon’s base Physical damage is converted to Chaos';
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,preserved] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const region=p.getByRole('region',{name:name+' item details',exact:true});
   await region.waitFor({timeout:22000}); await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   A.match(await region.innerText(),preserved,id);
   A.equal(await region.getByText(conversion,{exact:true}).count(),id===cases[0][1]?1:0,id);
   if(id===cases[0][1]){
    const forge=region.locator('[data-item-forged-equipment]');
    A.equal(await forge.getByRole('link',{name:'Equipment source ↗'}).getAttribute('href'),'https://poe2db.tw/us/Runeforged_Crude_Bow');
    A.equal(await forge.getByText('Physical Damage',{exact:true}).count(),0,id+' no duplicate Physical damage');
    A.equal(await forge.getByText('42–62',{exact:true}).count(),1,id+' no duplicate Chaos range');
   }
   console.log('PASS',engine,width,id);
  }}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
