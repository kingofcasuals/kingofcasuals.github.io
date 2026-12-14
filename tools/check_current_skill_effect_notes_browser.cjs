'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const expected={
 'Herald of Ice':/Shatter.*evaded/, Blasphemy:/\+1 m.*base radius/,
 'Skeletal Reaver':/2 Rage per hit.*Life.*4 seconds/,
 'Skeletal Sniper':/1\.4 m.*8 seconds.*20%.*80%.*Detonator/,
 'Skeletal Frost Mage':/Ice Armour.*4 m.*40% reduced damage from hits/,
 'Skeletal Storm Mage':/Death Storm.*fallen Skeleton.*2 m.*6 seconds/,
 'Skeletal Arsonist':/Explosive Demise.*Detonators.*300%.*8%.*maximum Life.*83.*1,379.*77.*1,096/,
 'Skeletal Cleric':/Revive Skeleton.*1\.2 seconds.*5.seconds?.*Heal.*1 second/,
 'Lingering Illusion':/illusion.*10 Mana/, 'Bind Spectre':/Summoning.*35% less Spirit.*no change/,
 Blink:/4\.1.*level 8.*3\.5.*20/,
 'Galvanic Rounds':/projectile.*109%.*level 20.*beam.*100%.*30%.*280%/i,
 'Projected Mirage':/10.second.*cannot consume Charges/,
 'Tame Beast':/up to 4.*monster modifiers/, Trinity:/3%.*level 14.*6%.*20.*30 Affinity.*50/,
 'Trail of Caltrops':/20 Caltrops.*8 seconds.*0\.5 m.*64%.*46–70.*143%.*159–238/,
 Convalescence:/Energy Shield recharge.*can’t be interrupted for up to 3\.15 seconds at gem level 4 or 3\.95 seconds at level 20.*full Energy Shield.*can’t use the skill while full.*20 Mana.*30-second cooldown pauses during the buff/,
};
for(const name of ['War Banner','Defiance Banner','Dread Banner'])expected[name]=/100%.*Power.*10% increased reservation efficiency/;
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [320,390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const scope=p.locator('#source-global'),query=p.locator('#search-global');
   await p.locator('#container-global .entry-row').first().waitFor();
   A.equal(await scope.inputValue(),'ALL');
   A.equal(await p.locator('#container-global [data-eid^="sg-"]').count(),0,'default patch browsing excludes game-file-only cards');
   await p.locator('#cat-global').selectOption('Skills');
   await scope.selectOption('ALL_NUMBERS');
   for(const name of [...Object.keys(expected),'Combat Frenzy','Iron Ward','Rolling Slam']){
    await query.fill('1.0.0 '+name);
    const button=p.getByRole('button',{name:'Details for '+name,exact:true});
    await button.press('Enter');
    const card=p.locator('#container-global .entry-row.open').filter({has:button});
    const note=card.locator('[data-skill-effect]');
    await card.waitFor();
    A.equal(await note.count(),Number(Object.hasOwn(expected,name)),name);
    if(!Object.hasOwn(expected,name))continue;
    A.match((await note.innerText()).replace(/\s+/g," "),expected[name],name);
    A.equal(await card.locator('details [data-skill-effect]').count(),0);
    A.equal(await note.locator('a[href$="/683/comment/1831"]').count(),Number(['Bind Spectre','Skeletal Arsonist'].includes(name)));
    A.equal(await note.locator('a[href$="/data/skills.json"]').count(),Number(!['Bind Spectre','Blasphemy'].includes(name)));
    if(name==='Skeletal Cleric')A.doesNotMatch(await note.innerText(),/per second|12\.93|%/);
    A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name);
    if(name==='Galvanic Rounds'){
     A.match(await card.locator('.skill-patch-scope').innerText(),/30–190% projectile Attack Damage/);
     const drawer=card.locator('[data-client-build="27351993"]');
     await drawer.locator('summary').first().press('Enter');
     await drawer.locator('[data-steam-field="effect.270.1093"]').waitFor();
     for(const [key,re] of [['269',/Projectile.*70%/s],['270',/Beam.*30%/s]])
      A.match(await drawer.locator('[data-steam-field="effect.'+key+'.1093"]').innerText(),re);
    }
   }
   await scope.selectOption('NUMERIC');
   await query.fill('1.0.0 Trail of Caltrops');
   await p.locator('#container-global [data-eid="p100-sk-trail-of-caltrops"]').waitFor();
   A.equal(await p.locator('#container-global [data-skill-effect]').count(),0);
   await scope.selectOption('ALL');await query.fill('0.5.0 Tame Beast');
   await p.locator('#container-global [data-eid="p050-sk-1-tame-beast"]').waitFor();
   A.equal(await p.locator('#container-global [data-skill-effect]').count(),0);
   A.deepEqual(errors,[]);await p.close();console.log('PASS',engine,width,'23 identities, separate sources, official and archive negatives');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
