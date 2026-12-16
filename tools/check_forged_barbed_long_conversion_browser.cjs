'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const fire='66% of this weapon’s base Physical damage is converted to Fire';
const cold='100% of this weapon’s base damage is Cold';
const cases=[
 ['Runeforged Barbed Spear','base:barbed-spear:runeforged',fire,['26.52–49.3','51.48–95.7','Spear Throw','Bleeding you inflict deals damage (10–20)% faster']],
 ['Runemastered Long Quarterstaff','base:long-quarterstaff:runemastered',cold,['37–76','16% increased Melee Strike Range with this weapon']],
 ['Barbed Spear','base:barbed-spear:regular',null,['20–38','Spear Throw']],
 ['Long Quarterstaff','base:long-quarterstaff:regular',null,['16% increased melee Strike range with this weapon.']],
 ['Runeforged Long Quarterstaff','base:long-quarterstaff:runeforged',null,['16% increased Melee Strike Range with this weapon']],
 ["Saitha's Spear",'unique:saitha-s-spear:regular',null,[]],
 ['Pillar of the Caged God','unique:pillar-of-the-caged-god:regular',null,[]],
];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,line,preserved] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor({timeout:22000});
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   const copy=await pane.innerText();
   for(const value of preserved)A.ok(copy.includes(value),id+' '+value);
   for(const l of [fire,cold])A.equal(await pane.getByText(l,{exact:true}).count(),line===l?1:0,id);
   if(line){
    const forge=pane.locator('[data-item-forged-equipment]');
    A.equal(await forge.getByRole('link',{name:'Equipment source ↗'}).getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'),id);
    for(const value of preserved.slice(0,line===fire?2:1))A.equal(await forge.getByText(value,{exact:true}).count(),1,id);
    A.equal(await forge.getByText('Physical Damage',{exact:true}).count(),line===fire?1:0,id);
    A.equal(await forge.getByText(line===fire?'Fire Damage':'Cold Damage',{exact:true}).count(),1,id);
    A.deepEqual(await forge.locator('li').allTextContents(),[preserved.at(-1),line],id);
   }
   console.log('PASS',engine,width,id);
  }}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
