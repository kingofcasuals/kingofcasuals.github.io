'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const expected={
 'Bloodied Blade':['bloodied_blade',/1\.5 m.*Attack Damage.*65%.*gem level 1.*265%.*level 20/],
 'Charged Slash':['charged_slash',/gem level 1 to 20.*Readied Spin 30% → 306%.*projectiles 60% → 187%/],
 'Concussive Trap':['concussive_trap',/gem level 3 to 20.*shockwave 85% → 254%.*Icy Blast.*Freeze 303% → 1217%.*embers.*Ignite 97% → 290%/],
 'Cyclone':['cyclone',/gem level 7 to 20.*Sand disks.*16% to 31% Attack Damage.*Blood waves.*115% to 218%.*15\.5 → 49\.28 Mana per second.*[Aa]ttack speed/],
 'Freezing Trap':['freezing_trap',/gem level 1 to 20.*main explosion 50% → 181%.*small explosions 10% → 31%.*Ice Fragments 45% → 140%/],
 'Null Trap':['null_trap',/gem level 11 to 20.*trap explosion 261% → 453%.*Grasp of Darkness explosion 55% → 102%/],
 'Shroud':['shroud',/hits and Blinds within 2\.5 m.*Unique monsters.*Blind reaches 8 m/],
};
// Documented database/patch-note disagreements use exact IDs and links.
const curse=/8\.2 seconds at gem level 7.*8\.4 seconds.*All three.*9 seconds at level 20/;
const conflicts=[
 ['Temporal Chains','p100-sk-temporal-chains','temporal_chains','Temporal_Chains',curse],
 ['Vulnerability','p100-sk-vulnerability','vulnerability','Vulnerability',curse],
 ['Elemental Weakness','p100-checked-elemental-weakness','elemental_weakness','Elemental_Weakness',curse],
 ['Volcano','p100-sk-volcano','volcano','Volcano',/Eruption.*4–6 base Fire damage at gem level 1.*2–6.*129–194 at level 20/],
 ['Stormblast Bolts','p100-sk-18','stormblast_bolts','Stormblast_Bolts',/Explosion.*186% of base Attack Damage at gem level 11 and 347% at level 20.*632% at level 20.*267%.*level 9/],
 ['Snipe','p100-sk-5','snipe','Snipe',/gem levels 3 and 20.*ordinary Explosion.*484% and 1449%.*Icy Blast.*582% and 2337%.*GGG.*484% and 2337%.*Icy Blast/],
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [320,390,1920]){
   const page=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const results=page.locator('#container-global'),query=page.locator('#search-global');
   await results.locator('.entry-row').first().waitFor();
   await page.locator('#cat-global').selectOption('Skills');
   for(const [name,[slug,pattern]] of Object.entries(expected)){
    await query.fill('1.0.0 '+name);
    const card=results.locator('[data-eid="p100-sk-new-'+slug.replaceAll('_','-')+'"]');
    await card.getByRole('button',{name:'Details for '+name,exact:true}).press('Enter');
    const note=card.locator('[data-vaal-skill]'),link=note.locator('a');
    await link.waitFor();await link.scrollIntoViewIfNeeded();
    A.equal(await note.count(),1);
    A.match(await note.innerText(),pattern);
    A.equal(await link.innerText(),'Vaal Tools 1.0 ↗');
    A.equal(await link.getAttribute('href'),'https://vaal.tools/skills/'+slug+'/');
    A.equal(await link.getAttribute('rel'),'noopener noreferrer');
    A.equal(await card.locator('details [data-vaal-skill]').count(),0);
    A.ok(await note.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1),name+' note overflow '+width);
    if(name==='Shroud'){
     A.doesNotMatch(await note.innerText(),/cooldown|9\s*s/i);
     const archival=card.locator('.launch-fix:not([data-announced-gem-patch]):has(a[href="https://pathofexile2.com/community/post/2895"])');
     const newer=card.locator('[data-announced-gem-patch="1.0.0c"]');
     A.equal(await archival.count(),1);
     A.match(await archival.innerText(),/1\.0\.0 Hotfix 4.*cannot kill.*damaging ailments/);
     A.equal(await newer.count(),1);
     A.match(await newer.innerText(),/own damage killing an enemy no longer resets its cooldown.*removed the temporary Hotfix 4 restrictions/);
     A.equal(await newer.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
    }
   }
   for(const [name,id,slug,db,pattern] of conflicts){
    await query.fill('1.0.0 '+name);
    const card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
    await button.press('Enter');
    const note=card.locator('[data-vaal-skill]'),link=note.locator('a');
    await link.waitFor();
    A.equal(await note.count(),1);
    A.match(await note.innerText(),pattern,name);
    A.equal(await link.getAttribute('href'),'https://vaal.tools/skills/'+slug+'/');
    A.equal(await link.innerText(),'Vaal Tools 1.0 ↗');
    await card.locator('.entry-detail a[href="https://poe2db.tw/us/'+db+'"]:visible').first().waitFor();
    A.equal(await card.locator('details [data-vaal-skill]').count(),0);
    A.ok(await note.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1),name+' note overflow '+width);
    // No external numbers are shown under the official-only filter.
    const scope=page.locator('#source-global');
    await scope.selectOption('NUMERIC');
    A.equal(await results.locator('[data-vaal-skill]').count(),0,name+' official-only');
    await scope.selectOption('ALL');
   }
   for(const name of ['Ice Shot','Shrapnel Trap','0.5.0 Snipe']){
    await query.fill(name.startsWith('0.5.0 ')?name:'1.0.0 '+name);
    if(name==='0.5.0 Snipe')await results.locator('[data-eid="p050-sk-2-snipe"]').waitFor();
    await results.locator('[data-vaal-skill]').first().waitFor({state:'detached'});
    A.equal(await results.locator('[data-vaal-skill]').count(),0);
   }
   A.deepEqual(errors,[]);await page.close();
   console.log('PASS',engine,width,'seven component notes, six attributed source conflicts, official-only and older negatives');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
