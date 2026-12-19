'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await browser.newPage({viewport:{width,height:850}});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const open=async(id,title)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const card=p.getByRole('region',{name:title+' item details',exact:true});
     await card.locator('h4').first().waitFor({timeout:20000}); return card;
    };
    const dagger=await open('base:parrying-dagger:regular','Parrying Dagger');
    const condition=dagger.locator('[data-dagger-parry-condition]');
    await condition.waitFor();
    a.equal(await condition.count(),1);
    a.match(await condition.locator('dd').innerText(),/^Parry \(when equipped in your off hand\)/);
    a.equal(await condition.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Daggers#:~:text=Parrying%20Dagger');
    for(const [id,name] of [['base:simple-dagger:regular','Simple Dagger'],['unique:belmund-s-bane:regular',"Belmund's Bane"],['base:shortsword:regular','Shortsword']]){
     const card=await open(id,name);a.equal(await card.locator('[data-dagger-parry-condition]').count(),0,id);
     if(id.includes('shortsword'))a.match(await card.innerText(),/Parry \(off-hand sword when dual-wielding swords\)/);
    }
    await p.goto(base+'#page=archive');await p.locator('#page-archive').waitFor();a.equal(await p.locator('#page-archive [data-dagger-parry-condition]').count(),0);
    console.log('PASS',engine,width,'exact dagger off-hand grant, negative Unique, standard sword and archive');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
