'use strict';
const A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of (process.argv[3]?[Number(process.argv[3])]:[320,390,1920])){
   const p=await b.newPage({viewport:{width,height:850},hasTouch:width<400,reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   p.setDefaultTimeout(16000);
   const open=async(id,name,ready)=>{
    await p.goto("about:blank"); // Exercise each exact route as a fresh entry, independent of prior card state.
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded',timeout:45000});
    const d=p.getByRole('region',{name:name+' item details',exact:true});
    await d.locator(ready).first().waitFor();
    A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
    return d;
   };
   const crown=await open('unique:crown-of-the-victor:regular','Crown of the Victor','[data-current-unique-profile]');
   A.doesNotMatch(await crown.locator('..').innerText(),/Full stats pending|Some stats/);
   A.match(await crown.locator('[data-current-unique-profile]').innerText(),/10–15% increased rarity/);
   A.equal(await crown.locator('[data-item-profile-implicits]').count(),0);
   A.equal(await crown.locator('[data-current-unique-patch] > summary').innerText(),'Patch changes · 0.2.0');
   const hh=await open('unique:headhunter:regular','Headhunter','[data-item-profile-implicits]');
   const hhImp=hh.locator('[data-item-profile-implicits]');
   A.deepEqual(await hhImp.locator('dt').allTextContents(),['Charm slots','Stun Threshold']);
   A.match(await hhImp.innerText(),/1–2/);
   A.match(await hhImp.innerText(),/20–30% increased/);
   A.equal(await hh.getByText('Stun Threshold',{exact:true}).count(),1);
   const conflict=hh.locator('[data-item-implicit-conflict] > summary');
   await conflict.press('Enter');
   A.match(await hh.locator('[data-item-implicit-conflict]').innerText(),/1–3 Charm Slots/);
   A.equal(await hh.locator('[data-current-unique-patch] > summary').innerText(),'Patch changes · 1.0');
   const viper=await open('unique:viper-s-pledge:regular',"Viper's Pledge",'[data-item-weapon-implicit],[data-item-reviewed-implicits]');
   const tooltip=viper.locator('[data-current-weapon-tooltip]');
   const viperImp=await tooltip.count()?tooltip.locator('[data-item-weapon-implicit] li'):viper.locator('[data-item-reviewed-implicits] li');
   if(await tooltip.count()){
    A.equal(await viperImp.first().textContent(),'Ambushing Hits with this Weapon inflict Corrupted Blood on Hit equal to 21–37% of Damage dealt');
    A.equal(await viper.locator('[data-reviewed-properties][data-weapon-roll-source] a').getAttribute('href'),'https://poe2db.tw/us/Vipers_Pledge');
   }
   A.equal(await viperImp.count(),1);
   A.match(await viperImp.innerText(),/Corrupted Blood.*21–37/);
   A.equal(await viper.getByText(/Corrupted Blood.*21–37/).count(),1);
   const face=await open('unique:facebreaker:regular','Facebreaker','[data-current-unique-reference]');
   A.doesNotMatch(await face.locator('..').innerText(),/Full stats pending|Some stats/);
   A.equal(await face.locator('[data-current-unique-patch],[data-item-official-changes]').count(),0);
   A.equal(await face.getByText(/30–50.*Stun Buildup/).count(),1);
   const aegis=await open('base:aegis-buckler:regular','Aegis Buckler','[data-current-base-trait]');
   A.equal(await aegis.locator('[data-current-base-trait]').count(),1);
   const aeonic=await open('base:aeonic-quarterstaff:regular','Aeonic Quarterstaff','[data-item-current-implicits]');
   A.equal(await aeonic.getByText('You can apply one additional Curse.',{exact:true}).count(),1);
   const renamed=await open('base:wyrm-quarterstaff:regular','Wyrm Quarterstaff','[data-item-rename-link]');
   A.equal(await renamed.locator('[data-item-current-implicits]').count(),0);
   A.equal(await renamed.locator('a[data-item-rename-link]').getAttribute('href'),'#item='+encodeURIComponent('base:aeonic-quarterstaff:regular'));
   const prose=p.locator('.item-catalogue-help');
   A.equal(await prose.getAttribute('open'),null);
   await prose.locator('summary').press('Space');
   A.notEqual(await prose.getAttribute('open'),null);
   console.log('PASS',engine,width,'Crown, Headhunter, Viper, Facebreaker, regular base, rename, optional source help');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
