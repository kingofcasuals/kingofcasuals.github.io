'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const energy={
 'Cast on Critical':['sg-5ff739a6bf8728aa','Cast_on_Critical'],
 'Cast on Dodge':['sg-bfc9c58b882d2d3e','Cast_on_Dodge'],
 'Cast on Elemental Ailment':['sg-b314f5ca19485ad3','Cast_on_Elemental_Ailment'],
 'Cast on Minion Death':['sg-0bac18b3334e57e7','Cast_on_Minion_Death'],
 'Barrier Invocation':['sg-a46e5aeffc130e81','Barrier_Invocation'],
 'Elemental Invocation':['sg-7271cb6382bb24f1','Elemental_Invocation'],
 "Reaper's Invocation":['sg-df8102353568d50e','Reapers_Invocation'],
 'Feral Invocation':['sg-caff00ab9ba3f393','Feral_Invocation']
};
const heralds={
 'Herald of Ash':'p100-sk-15-herald-of-ash','Herald of Blood':'p100-sk-15',
 'Herald of Ice':'sg-e35fcf4961ef6e13','Herald of Plague':'sg-5a45db264b0e9df0','Herald of Thunder':'sg-b8a653810b5b2fac'
};
const expected={
 'Herald of Ash':/non-Herald Attack.*20%.*maximum Life.*20% ordinary quality.*5 percentage points.*Ignite/,
 'Herald of Blood':/Blood Loss.*1\.5 m.*not your weapon.*15%.*Blood Loss.*unscalable Physical Attack damage.*20% ordinary quality.*4 percentage points/,
 'Herald of Ice':/Shatter.*non-Herald Attack hit.*evaded.*Freeze.*20% ordinary quality.*1\.6 m to 2 m/,
 'Herald of Plague':/each regular Poison.*one nearby enemy.*different targets.*20% ordinary quality.*20 percentage points.*Hinder/,
 'Herald of Thunder':/Shocked enemy.*non-Herald Attack hit.*next 2 Attack hits.*3 from gem level 11.*20% ordinary quality.*2 more.*40%.*122%.*1 m.*can’t Shock/,
 Blasphemy:/\+1 m.*base radius/,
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
for(const name of Object.keys(energy)){
 expected[name]=name.startsWith('Cast on ')
  ?/cap is 10 per 0\.1 seconds of total base cast time.*socketed spells.*all those spells trigger.*Energy drops to zero/
  :name==='Feral Invocation'
   ?/500 Energy before modifiers.*Use the Invocation.*visage.*socketed Shapeshifting Attack once.*10 Energy per 0\.1 seconds.*base attack time.*several at once/
   :/500 Energy before modifiers.*Use the Invocation.*socketed spells.*Each spell costs 10 Energy per 0\.1 seconds.*base cast time.*trigger more than once/;
}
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
    const additional=card.locator('[data-convalescence-additional-quality]');
    A.equal(await additional.count(),Number(name==='Convalescence'),name);
    if(name==='Convalescence'){
     A.equal(await card.getAttribute('data-eid'),'sg-6823645557f422ef');
     A.match(await additional.innerText(),/Advanced Thaumaturgy adds 0–30% increased Cooldown Recovery Rate.*alongside its ordinary duration bonus/);
     A.equal(await additional.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/convalescence/');
     A.equal(await additional.getByRole('link',{name:'Advanced Thaumaturgy',exact:true}).getAttribute('href'),'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1a72b08b75823aae3110523a81f164a99511e7e7/data.json');
     for(const link of await additional.getByRole('link').all()){
      A.equal(await link.getAttribute('target'),'_blank');
      A.equal(await link.getAttribute('rel'),'noopener noreferrer');
     }
     A.doesNotMatch(await note.innerText(),/Advanced Thaumaturgy|0–30% increased Cooldown Recovery Rate/);
     A.equal(await card.locator('details [data-convalescence-additional-quality],.skill-patch-scope [data-convalescence-additional-quality]').count(),0);
     const drawer=card.locator('[data-client-build="27351993"]');
     await drawer.locator('summary').first().press('Enter');
     const ordinaryQuality=drawer.locator('[data-steam-field="quality20.622.346"]');
     await ordinaryQuality.waitFor();
     A.match(await ordinaryQuality.innerText(),/0\.5 seconds to buff duration/i);
    }
    const blinkQuality=card.locator('[data-blink-additional-quality]');
    A.equal(await blinkQuality.count(),Number(name==='Blink'),name);
    if(name==='Blink'){
     A.equal(await card.getAttribute('data-eid'),'sg-89f20a3ea76a7dbc');
     A.match(await blinkQuality.innerText(),/Advanced Thaumaturgy, Blink’s quality also adds 0–2\.5 metres to the teleport.*ordinary quality still improves cooldown recovery/);
     A.equal(await blinkQuality.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/blink/');
     A.equal(await blinkQuality.getByRole('link',{name:'Advanced Thaumaturgy',exact:true}).getAttribute('href'),'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1a72b08b75823aae3110523a81f164a99511e7e7/data.json');
     A.doesNotMatch(await note.innerText(),/Advanced Thaumaturgy|0–2\.5 metres/);
     A.equal(await card.locator('details [data-blink-additional-quality],.skill-patch-scope [data-blink-additional-quality]').count(),0);
     const drawer=card.locator('[data-client-build="27351993"]');
     await drawer.locator('summary').first().press('Enter');
     const ordinaryQuality=drawer.locator('[data-steam-field="quality20.536.3194"]');
     await ordinaryQuality.waitFor();
     A.match(await ordinaryQuality.innerText(),/10% increased cooldown recovery rate/i);
     A.doesNotMatch(await drawer.innerText(),/Advanced Thaumaturgy|0–2\.5 metres/);
    }
    if(!Object.hasOwn(expected,name))continue;
    A.match((await note.innerText()).replace(/\s+/g," "),expected[name],name);
    A.equal(await card.locator('details [data-skill-effect]').count(),0);
    A.equal(await note.locator('a[href$="/683/comment/1831"]').count(),Number(['Bind Spectre','Skeletal Arsonist'].includes(name)));
    A.equal(await note.locator('a[href$="/data/skills.json"]').count(),Number(!['Bind Spectre','Blasphemy'].includes(name)));
    if(Object.hasOwn(heralds,name)){
     const id=heralds[name];
     A.equal(await card.getAttribute('data-eid'),id);
     A.equal(await note.getByRole('link',{name:/RePoE 1\.0\.0\.4/}).getAttribute('href'),'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/skills.json');
     A.ok(await card.locator('a[href="https://poe2db.tw/us/'+name.replaceAll(' ','_')+'"]').count());
     A.equal(await card.locator('.skill-patch-scope [data-skill-effect]').count(),0);
     A.doesNotMatch(await note.innerText(),/Advanced Thaumaturgy|20% increased|30% more Area/);
     if(name==='Herald of Ash')A.match(await card.locator('.skill-patch-scope').innerText(),/33% of overkill damage.*30%/);
     if(name==='Herald of Blood')A.match(await card.locator('.skill-patch-scope').innerText(),/26% at gem level 20.*29%/);
    }
    if(Object.hasOwn(energy,name)){
     const [id,slug]=energy[name],text=await note.innerText();
     A.equal(await card.getAttribute('data-eid'),id);
     A.equal(await card.locator('[data-skill-lookup] a').getAttribute('href'),'https://poe2db.tw/us/'+slug);
     A.equal(await note.getByRole('link',{name:/RePoE 1\.0\.0\.4/}).getAttribute('href'),'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/skills.json');
     A.equal(text.includes('Socketed skills deal 20% less damage'),name==='Cast on Critical');
     A.equal(text.includes('50 base Energy'),name==='Cast on Minion Death');
     if(name==='Cast on Minion Death')A.match(text,/Persistent Minions is killed.*50 base Energy.*Power.*underlevelled minions give less.*can’t socket spells that create minions/);
     A.doesNotMatch(text,name.startsWith('Cast on ')?/500|Invocation/:/drops to zero/);
     A.doesNotMatch(text,name==='Feral Invocation'?/spell|base cast time/i:/visage|base attack time/i);
    }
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
   A.equal(await p.evaluate(()=>{
    const exact={id:'sg-6823645557f422ef',entity:'Convalescence',ver:'1.0.0',cat:'Skills',steamOnly:true};
    return renderConvalescenceAdditionalQuality(exact).includes('data-convalescence-additional-quality')
     &&[{ver:'0.5.0'},{ver:'1.0.1'},{entity:'Convalescence Support'},{cat:'Support Gems'},
      {steamOnly:false},{id:'sg-89f20a3ea76a7dbc'}].every(changes=>!renderConvalescenceAdditionalQuality({...exact,...changes}))
     &&!renderClientNumbers(exact,false).includes('data-convalescence-additional-quality');
   }),true);
   A.equal(await p.evaluate(()=>{
    const exact={id:'sg-89f20a3ea76a7dbc',entity:'Blink',ver:'1.0.0',cat:'Skills',steamOnly:true};
    return renderBlinkAdditionalQuality(exact).includes('data-blink-additional-quality')
     &&[{ver:'0.5.0'},{ver:'1.0.1'},{entity:'Sand Blink'},{cat:'Support Gems'},{cat:'Uniques & Items'},
      {steamOnly:false},{id:'p100-sk-blink'},{id:'unique:the-sands-of-time:regular'},{id:'sg-6823645557f422ef'}]
       .every(changes=>!renderBlinkAdditionalQuality({...exact,...changes}))
     &&!renderClientNumbers(exact,false).includes('data-blink-additional-quality');
   }),true);
   A.equal(await p.evaluate(()=>[
    {id:'sg-3402913fa41c5473',entity:'Blasphemy',steamOnly:true},
    {id:'sg-6823645557f422ef',entity:'Convalescence',steamOnly:true},
    {id:'p100-sk-19-ice-shot',entity:'Ice Shot'},
    {id:'p100-sk-2',entity:'Gas Grenade',ver:'0.5.0'},
    {id:'p100-sk-2',entity:'Gas Grenade',cat:'Support Gems'},
    {id:'p100-sk-2',entity:'Gas Grenade',steamOnly:true},
   ].every(e=>!renderOrdinaryQuality({ver:'1.0.0',cat:'Skills',...e}))&&
    !renderClientNumbers({id:'p100-sk-2',entity:'Gas Grenade',ver:'1.0.0',cat:'Skills'},false).includes('data-ordinary-quality')),true);
   for(const [name,id,pct,effect,path] of [
    ["Cast on Elemental Ailment","sg-b314f5ca19485ad3",15,"Energy gained","Cast_on_Elemental_Ailment"],
    ["Cast on Critical","sg-5ff739a6bf8728aa",10,"Reservation Efficiency","Cast_on_Critical"],
    ["Barrier Invocation","sg-a46e5aeffc130e81",15,"Energy gained","Barrier_Invocation"],
    ["Cast on Dodge","sg-bfc9c58b882d2d3e",10,"Reservation Efficiency","Cast_on_Dodge"],
    ["Ghost Dance","sg-71fba5b21d76ac2e",20,"Reservation Efficiency","Ghost_Dance"],
    ["Explosive Grenade","p100-sk-18-explosive-grenade",20,"Cooldown Recovery Rate","Explosive_Grenade"],
    ["Flash Grenade","sg-96e78a165c3c7cb7",20,"Cooldown Recovery Rate","Flash_Grenade"],
    ["Oil Grenade","sg-430699b1e71b3aec",20,"Cooldown Recovery Rate","Oil_Grenade"],
    ["Gas Grenade","p100-sk-2",20,"Cooldown Recovery Rate","Gas_Grenade"],
    ["Voltaic Grenade","sg-f1e6e16e2ed2f0a7",20,"Cooldown Recovery Rate","Voltaic_Grenade"],
    ["Cast on Minion Death","sg-0bac18b3334e57e7",20,"Energy gained","Cast_on_Minion_Death"],
    ["Emergency Reload","sg-92e170385e2da5af",10,"Cooldown Recovery Rate","Emergency_Reload"],
    ["Cluster Grenade","p100-sk-18-cluster-grenade",20,"Cooldown Recovery Rate","Cluster_Grenade"],
    ["Reaper's Invocation","sg-df8102353568d50e",20,"Energy gained","Reapers_Invocation"],
    ["Archmage","sg-917b46be8f9b3936",10,"Reservation Efficiency","Archmage"],
    ["Forge Hammer","p100-sk-sys3-forge-hammer",10,"Cooldown Recovery Rate","Forge_Hammer"],
    ["Ice Tipped Arrows","p100-sk-19-ice-shot",10,"Cooldown Recovery Rate","Ice-Tipped_Arrows"],
    ["Feral Invocation","sg-caff00ab9ba3f393",20,"Energy gained","Feral_Invocation"],
    ["Echoing Strikes","p100-sk-new-echoing-strikes",20,"Cooldown Recovery Rate","Echoing_Strikes"],
    ["Blade Conduit","p100-sk-new-blade-conduit",20,"Cooldown Recovery Rate","Blade_Conduit"],
    ["Contingency Plan","p100-sk-new-contingency-plan",20,"Cooldown Recovery Rate","Contingency_Plan"],
   ]){
    await query.fill('1.0.0 '+name);
    const row=p.locator('#container-global .entry-row[data-eid="'+id+'"]');
    await row.getByRole('button',{name:'Details for '+name,exact:true}).press('Enter');
    const note=row.locator('[data-ordinary-quality]');
    await note.waitFor();
    A.equal(await note.count(),1,name);
    A.ok((await note.textContent()).includes('At 20% quality: '+pct+'% increased '+effect+' ·'),name);
    A.equal(await note.locator('a').getAttribute('href'),'https://poe2db.tw/us/'+path);
    A.equal(await row.locator('details [data-ordinary-quality],.skill-patch-scope [data-ordinary-quality]').count(),0);
    A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name);
   }
   await scope.selectOption('NUMERIC');
   await query.fill('1.0.0 Trail of Caltrops');
   await p.locator('#container-global [data-eid="p100-sk-trail-of-caltrops"]').waitFor();
   A.equal(await p.locator('#container-global [data-skill-effect]').count(),0);
   await query.fill('1.0.0 Herald of');
   for(const id of Object.values(heralds))A.equal(await p.locator('#container-global [data-eid="'+id+'"]').count(),0,id+' excluded from GGG-only gem profiles');
   await scope.selectOption('ALL');await p.locator('#cat-global').selectOption('ALL');
   await p.locator('#container-global [data-eid="p100-gemling-quality-herald-of-blood"]').waitFor();
   for(const id of ['p100-gemling-quality-herald-of-blood','p100-rev1208-herald-of-the-dreamer']){
    const other=p.locator('#container-global [data-eid="'+id+'"]');
    await other.locator('.toggle-label').press('Enter');
    A.equal(await other.locator('[data-skill-effect]').count(),0,id);
   }
   await query.fill('0.5.0 Tame Beast');
   await p.locator('#container-global [data-eid="p050-sk-1-tame-beast"]').waitFor();
   A.equal(await p.locator('#container-global [data-skill-effect]').count(),0);
   A.deepEqual(errors,[]);await p.close();console.log('PASS',engine,width,Object.keys(expected).length+3,'identities, separate sources, official and archive negatives');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
