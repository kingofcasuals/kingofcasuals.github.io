'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Runeforged Slim Mace','base:slim-mace:runeforged',50,'Cold',38,['51.5–77.5 Physical','51.5–77.5 Cold']],
 ['Runeforged Studded Greatclub','base:studded-greatclub:runeforged',75,'Lightning',38,['20.25–53.5 Physical','60.75–160.5 Lightning']],
 ['Runemastered Studded Greatclub','base:studded-greatclub:runemastered',75,'Lightning',55,['13.5–120.75 Physical','40.5–362.25 Lightning']],
 ['Slim Mace','base:slim-mace:regular',0,null,10,['12–18']],
 ['Studded Greatclub','base:studded-greatclub:regular',0,null,16,['28–42']],
 ['Frostbreath','unique:frostbreath:regular',0,null,0,[]],
 ['Brain Rattler','unique:brain-rattler:regular',0,null,0,[]],
 ['Runeforged Crescent Quarterstaff','base:crescent-quarterstaff:runeforged',0,null,40,['Calculated from the 50% Cold and 50% Lightning conversions.','38–79.5']],
];
const any=/\b(?:50|75)% of this weapon’s base Physical damage is converted to (?:Cold|Lightning)/;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id,pct,el,level,preserved] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true}); await pane.waitFor({timeout:22000});
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   const copy=await pane.innerText(); for(const l of preserved)A.ok(copy.includes(l),id+' '+l);
   if(level)A.match(copy,new RegExp('Requires level '+level+'\\b'),id);
   if(pct){
    const proof=pane.getByText(pct+'% of this weapon’s base Physical damage is converted to '+el,{exact:false});
    A.equal(await proof.count(),1,id);
    A.equal(await pane.getByText(any).count(),1,id);
    A.equal(await proof.getByRole('link',{name:'PoE2DB ↗'}).getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'),id);
   }else A.doesNotMatch(copy,any,id);
   console.log('PASS',engine,width,id);
  }}finally{await p.close();}
 }}finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1;});
