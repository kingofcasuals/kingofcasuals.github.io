'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['revered-resin','Revered Resin','Amulet',8,'Revered_Resin','Strength',/0[.]17[–-]0[.]25/],
 ['rondel-of-fragility','Rondel of Fragility','Amulet',14,'Rondel_of_Fragility','IncreasedEnergyShield',/Old sign is negative|Elemental Resistances/i],
 ['original-sin','Original Sin','Ring',20,'Original_Sin','ChaosResistance',null]
];
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{const p=await b.newPage({viewport:{width:320,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(90000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const width of [320,390,1920]){
  await p.setViewportSize({width,height:850});
  for(const [slug,name,slot,level,db,family,old] of rows){
   await p.goto(base+'#item='+encodeURIComponent('unique:'+slug+':regular'),{waitUntil:'commit',timeout:90000});
   const x=p.getByRole('region',{name:name+' item details',exact:true});
   const s=x.locator('[data-named-'+slot.toLowerCase()+'-native]'), req=s.locator('.item-detail-requirements');
   await req.waitFor();
   A.equal(await req.innerText(),'Equip requirements: level '+level);
   A.equal(await s.getByRole('link',{name:'Equip requirement source ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+db+'#:~:text='+family);
   A.doesNotMatch(await x.innerText(),/Required level|No equip requirement/i);
   if(old){
    const comparison=x.locator('details[data-item-before-comparison]');
    A.equal(await comparison.getAttribute('open'),null);
    await comparison.locator('summary').press('Enter');
    A.match(await comparison.innerText(),old);
    A.equal(await comparison.locator('a[href^="https://pathofexile2.com/community/post/683"]').count(),1);
    if(slug==='rondel-of-fragility'){
     A.deepEqual(await s.getByRole('heading',{name:'Granted skill',exact:true}).locator('+ ul li').allTextContents(),['Empower Medallion']);
     A.doesNotMatch(await s.innerText(),/Empower Medallion level/i);
    }
   }else{
    A.equal(await s.getByRole('heading',{name:'Built-in modifier',exact:true}).locator('+ ul li').innerText(),'+7–13% to Chaos Resistance');
    A.equal(await s.getByText('+17–23% to Chaos Resistance',{exact:true}).count(),1);
    A.match(await x.innerText(),/Existing copies are unaffected/);
   }
   console.log('PASS',e,width,slug,'exact effective requirement and preserved older scope');
  }
  for(const [slug,name] of [['the-everlasting-gaze','The Everlasting Gaze'],['seed-of-cataclysm','Seed of Cataclysm']]){
   await p.goto(base+'#item='+encodeURIComponent('unique:'+slug+':regular'),{waitUntil:'commit',timeout:90000});
   const x=p.getByRole('region',{name:name+' item details',exact:true});
   await x.locator('[data-named-amulet-native],[data-named-ring-native]').waitFor();
   A.equal(await x.getByRole('link',{name:'Equip requirement source ↗',exact:true}).count(),0);
   A.doesNotMatch(await x.innerText(),/Equip requirements: level|Required level/i);
  }
  console.log('PASS',e,width,'untouched raw0 holds');
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
