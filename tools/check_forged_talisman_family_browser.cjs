'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Runeforged Changeling Talisman','base:changeling-talisman:runeforged','83–138','Level 38 · 45 Str · 32 Int',null],
 ['Runeforged Nettle Talisman','base:nettle-talisman:runeforged','47–78','Level 38 · 45 Str · 32 Int',null],
 ['Runemastered Nettle Talisman','base:nettle-talisman:runemastered','62–104','Level 55 · 63 Str · 45 Int',null],
 ['Runeforged Familial Talisman','base:familial-talisman:runeforged','53–88','Level 38 · 45 Str · 32 Int','Minions deal (30–50)% increased Damage'],
 ['Runemastered Familial Talisman','base:familial-talisman:runemastered','71–118','Level 55 · 63 Str · 45 Int','Minions deal (51–100)% increased Damage'],
 ['Runeforged Vicious Talisman','base:vicious-talisman:runeforged','112–187','Level 65 · 74 Str · 52 Int',null]
];
const controls=[
 ['Familial Talisman','base:familial-talisman:regular',/30–50% increased damage/i],
 ["Hysseg's Claw",'unique:hysseg-s-claw:regular',/Familial Talisman · Vaal item data/],
 ['The Flesh Poppet','unique:the-flesh-poppet:regular',/Animal form/i],
 ['Fury Talisman','unclassified:fury-talisman:regular',/Removed/i],
];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{
   for(const [name,id,damage,equip,built] of cases){
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const region=p.getByRole('region',{name:name+' item details',exact:true}); const section=region.locator('[data-item-forged-equipment]');
    await section.waitFor({timeout:22000});
    A.equal(await section.getByRole('link',{name:'Equipment source ↗'}).getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'),id);
    for(const value of [damage,equip]) A.equal(await section.getByText(value,{exact:true}).count(),1,id+' '+value);
    A.equal(await section.getByRole('heading',{name:'Built-in modifiers',exact:true}).count(),built?1:0,id);
    A.deepEqual(await section.locator('li').allTextContents(),built?[built]:[],id);
    A.doesNotMatch(await region.innerText(),/drops from|natural drop|guaranteed/i,id);
    console.log('PASS',engine,width,id);
   }
   for(const [name,id,expect] of controls){
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const region=p.getByRole('region',{name:name+' item details',exact:true});await region.waitFor({timeout:22000});
    await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
    A.equal(await region.locator('[data-item-forged-equipment]').count(),0,id);
    const copy=await region.innerText(); A.match(copy,expect,id); A.doesNotMatch(copy,/Minions deal \(51–100\)% increased Damage/,id);
    console.log('PASS',engine,width,id);
   }
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
