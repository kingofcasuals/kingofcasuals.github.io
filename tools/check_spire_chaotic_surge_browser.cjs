'use strict';
const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const open=async id=>{
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    return p.locator('[id="item-panel-'+id+'"]');
   };
   const pane=await open('unique:spire-of-ire:regular');
   const ref=pane.locator('[data-current-item-reference]');
   const context=ref.locator('[data-item-spire-chaotic-surge]');
   await context.waitFor();
   a.equal(await context.count(),1);
   a.match(await context.innerText(),/Non-melee projectile attacks with this spear.*end of their flight.*1\.8 m radius.*all of its Physical damage to Chaos.*cannot consume Charges/);
   a.equal(await context.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Chaotic_Surge');
   const surge=ref.getByRole('link',{name:'Chaotic Surge ↗',exact:true});
   a.equal(await surge.getAttribute('href'),'https://vaal.tools/skills/chaotic_surge/');
   const effect=surge.locator('xpath=../following-sibling::dd[1]');
   const report=effect.locator('[data-item-reported-grant-level="chaotic_surge"]');
   a.equal(await report.count(),1);
   a.match(await report.innerText(),/^Reported skill level: 14\. The item data lists skill levels 1–20\./);
   a.deepEqual(await report.locator('a').evaluateAll(a=>a.map(x=>[x.textContent,x.href])),[
    ['PoE2DB tooltip ↗','https://poe2db.tw/us/Spire_of_Ire'],
    ['Mobalytics tooltip ↗','https://mobalytics.gg/poe-2/database/weapons/spire-of-ire']]);
   a.equal(await effect.evaluate(el=>el.firstChild.textContent),'Triggered effect · Triggers when you consume a Charge.');
   a.equal(await ref.locator('[data-item-reported-grant-level]').count(),1);
   a.match(await pane.locator('[data-item-weapon-native]').innerText(),/gain 2 Chaos Surges/);
   a.equal(await ref.getByRole('link',{name:'Spear Throw ↗',exact:true}).count(),1);
   a.doesNotMatch(await context.innerText(),/Level|60–217|15 seconds|6 Surges/);
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const neighbor=await open('unique:tyranny-s-grip:regular');
   const skill=neighbor.locator('[data-current-item-reference]');
   await skill.waitFor();
   a.match(await skill.innerText(),/prevents use of Projectile Attacks/);
   a.equal(await neighbor.locator('[data-item-spire-chaotic-surge]').count(),0);
   await p.close();
   console.log('PASS',engine,width,'Spire of Ire triggered skill and neighboring Spear control');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
