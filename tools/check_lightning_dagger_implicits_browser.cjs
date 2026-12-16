'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['Charged Dirk','base:charged-dirk:regular','Charged_Dirk','9.1–49.7','3.9–21.3'],
 ['Storm Dagger','base:storm-dagger:regular','Storm_Dagger','10.5–60.2','4.5–25.8'],
 ['Crone Knife','base:crone-knife:regular'],['Parrying Dagger','base:parrying-dagger:regular'],
 ["Belmund's Bane",'unique:belmund-s-bane:regular'],["Viper's Pledge",'unique:viper-s-pledge:regular']
];
const text='30% of this weapon’s base damage is Lightning';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(22000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,slug,physical,lightning] of rows){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   const proof=pane.getByText(text,{exact:false});
   A.equal(await proof.count(),slug?1:0,id);
   if(slug){
    const t=await pane.innerText();
    A.ok(t.includes(physical)&&t.includes(lightning),JSON.stringify({id,t}));
    A.match(t,/Impales.*Electrified/i);
    A.equal(await proof.getByRole('link',{name:'PoE2DB ↗'}).getAttribute('href'),'https://poe2db.tw/us/'+slug);
   }
   if(name==='Parrying Dagger')A.match(await pane.innerText(),/Parry/);
  }}finally{await p.close();}
  console.log('PASS',engine,width,'two exact Lightning Daggers with split, Electrified and four unaffected controls');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
