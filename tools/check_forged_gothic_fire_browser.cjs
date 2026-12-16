'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const line='100% of this weapon’s base damage is Fire';
const cases=[
 ['Runeforged Gothic Quarterstaff','base:gothic-quarterstaff:runeforged','72–120',null],
 ['Runemastered Gothic Quarterstaff','base:gothic-quarterstaff:runemastered','98–163','Ignites you inflict deal damage (30–40)% faster'],
 ['Gothic Quarterstaff','base:gothic-quarterstaff:regular',null,/16–26/],
 ['The Sentry','unique:the-sentry:regular',null,/No Physical Damage/],
 ['Runemastered Long Quarterstaff','base:long-quarterstaff:runemastered',null,/37–76/],
];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,bounds,built] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const region=p.getByRole('region',{name:name+' item details',exact:true}); await region.waitFor({timeout:22000});
   await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   const proof=region.getByText(line,{exact:true}); A.equal(await proof.count(),bounds?1:0,id);
   if(bounds){
    const forge=region.locator('[data-item-forged-equipment]'); await forge.waitFor();
    A.equal(await forge.getByRole('link',{name:'Equipment source ↗'}).getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'),id);
    A.equal(await forge.getByText(bounds,{exact:true}).count(),1,id);
    A.equal(await forge.getByText('Fire Damage',{exact:true}).count(),1,id);
    A.equal(await forge.getByText('Physical Damage',{exact:true}).count(),0,id);
    A.equal(await forge.getByRole('heading',{name:'Built-in modifiers',exact:true}).count(),built?1:0,id);
    A.deepEqual(await forge.locator('li').allTextContents(),built?[built,line]:[line],id);
   }else A.match(await region.innerText(),built,id);
   console.log('PASS',engine,width,id);
  }}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
