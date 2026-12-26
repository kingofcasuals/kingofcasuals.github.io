'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Charged Mark','sg-a4f1eee3a5b9dbf6',/radius of 1\.4 m at level 1 of the supported Mark and 2\.3 m at level 20/],
 ['Wasting Hex','p100-sup-new-wasting-hex',/Wasting Torment uses the supported Curse’s gem level.*89\.3 Chaos damage per second to each cursed target at level 1 and 370\.3 at level 20/],
 ['Fist of War III','p100-support-review-fist-of-war-iii',/Ancestral Boost has double its usual effect on supported Slams you use yourself/],
 ['Convalescence','sg-6823645557f422ef'],
 ['Blink','sg-89f20a3ea76a7dbc'],
 ['Tame Beast','sg-94e87939f0cf8123'],
 ['Corrupting Cry','p100-sk-10'],
];
const skills=[
 ['Withering Presence','sg-4101f63e15f02313','withering_presence',/nearby enemies.*Withered.*Quality adds up to 1 second/,/Chaos damage|10 stacks per/i],
 ['Freezing Salvo','sg-a28f6cd2bb7106f3','freezing_salvo',/once per broken Seal.*projectile count.*repeats instead/,/10 repeats|11 shots/i],
 ['Nightmare','p100-sk-new-nightmare','nightmare',/Shade Whip deals 111% Attack Damage at gem level 13 and 156% at level 20.*30% of base.*30% more while dual wielding/,/66%|94%/],
 ['Contingency Plan','p100-sk-new-contingency-plan','contingency_plan',/While the buff lasts.*one extra Trap.*Trap limit goes up by 4/,/\+2|0–2/],
 ["Weaver's Trap",'p100-sk-new-weaver-s-trap','weaver_s_trap',/70% of base Attack Speed.*cooldowns together.*as soon as they arm.*left to right.*Ordinary quality.*0–10% increased Cooldown Recovery Rate/,/Rearm|0 Mana/],
 ['Skeletal Cleric','sg-a4315f5b2dbb3943','skeletal_cleric',/Heal · Life Regeneration granted: 218\.32 at gem level 13 and 454\.05 at level 20/,/per second|per minute|instant|12\.93|\/s\b|%/i],
 ['Shard Scavenger','sg-bbaf3d25a13b6822','shard_scavenger',/spend no bolts during the buff.*Ordinary quality.*0–10% increased Reservation Efficiency/,/more Skill Effect Duration/],
 ['Sacrifice','sg-20981ca08dc213bc','sacrifice',/While Sacrifice is active.*Undead minions that can revive in place of corpses.*minions revive more slowly.*Ordinary quality makes them revive 0–5% more quickly/,/maximum Life/],
 ['Bind Spectre','sg-f70a65e503375bc6'],
 ['Combat Frenzy','sg-1e03347cf7f7b5d4'],
 ['Shard Scavenger','p020-sk-shard-scavenger'],
 ['Fist of War','p020-sup-fist-of-war'],
];
const selector='[data-database-gem-note]';
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 // Passive host-side diagnostics; report only on failure, never suppress page errors.
 const trace=[],errorTrace=[],lastAction=new WeakMap(),started=process.hrtime.bigint();
 let pageOrdinal=0;
 function mark(p,action,error){
  try{
   const event={ms:Number(process.hrtime.bigint()-started)/1e6,action,url:p.url(),viewport:p.viewportSize()};
   if(error){
    event.previous=lastAction.get(p)||null;
    event.message=String(error.message).slice(0,512);
    event.stack=String(error.stack||'').slice(0,2048);
    errorTrace.push(event);if(errorTrace.length>16)errorTrace.shift();
   }else lastAction.set(p,event);
   trace.push(event);if(trace.length>96)trace.shift();
  }catch{ /* Never replace the original test result with a diagnostic error. */ }
 }
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
   const cohort=++pageOrdinal;
   const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   mark(p,'goto Search page '+cohort);
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
   await results.locator('.entry-row').first().waitFor();
   for(const [name,id,pattern] of cases){
    const term='1.0.0 '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
    mark(p,'search '+term+' page '+cohort);
    await q.fill(term);
    await button.press('Enter');
    const note=card.locator(selector);
    A.equal(await note.count(),pattern?1:0,name);
    if(pattern){
     await note.scrollIntoViewIfNeeded();
     A.match(await note.innerText(),/patch not listed/);
     A.match(await note.innerText(),pattern);
     A.ok(await note.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1),name+' overflow '+width);
     const ref=card.locator('a[href="https://poe2db.tw/us/'+name.replaceAll(' ','_')+'"]:not(figcaption a)');
     await ref.waitFor();
     A.equal(await card.locator('details '+selector).count(),0);
    }
    if(name==='Tame Beast')A.match(await card.innerText(),/up to 4 of its monster modifiers/);
    if(name==='Corrupting Cry'){
     A.match(await card.innerText(),/50% more.*50% less/s);
     for(const rank of ['I','II'])await card.locator('.entity-refs a[href="https://poe2db.tw/us/Corrupting_Cry_'+rank+'"]').first().waitFor();
    }
    if(name==='Convalescence'){
     A.match(await card.innerText(),/Energy Shield recharge.*can’t be interrupted.*full Energy Shield.*20 Mana.*30-second cooldown pauses/s);
     const conditional=card.locator('[data-convalescence-additional-quality]');
     A.equal(await conditional.count(),1);
     const conditionalText=await conditional.innerText();
     A.match(conditionalText,/Gemling Legionnaire’s Advanced Thaumaturgy adds 0–30% increased Cooldown Recovery Rate from Convalescence’s quality, alongside its ordinary duration bonus/);
     A.equal(await conditional.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/convalescence/');
     A.equal(await conditional.getByRole('link',{name:'Advanced Thaumaturgy',exact:true}).getAttribute('href'),'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1a72b08b75823aae3110523a81f164a99511e7e7/data.json');
     A.equal(await card.locator('details [data-convalescence-additional-quality],.skill-patch-scope [data-convalescence-additional-quality]').count(),0);
     const cardText=await card.innerText();
     A.ok(cardText.includes(conditionalText));
     A.doesNotMatch(cardText.replace(conditionalText,''),/Cooldown Recovery Rate|0–30%/i);
     const drawer=card.locator('[data-client-build="27351993"]');
     mark(p,'open historical drawer page '+cohort);
     await drawer.locator(':scope > summary').press('Enter');
     await drawer.locator('[data-steam-field]').first().waitFor();
     A.match(await drawer.innerText(),/0\.5 seconds to buff duration/i);
     A.doesNotMatch(await drawer.innerText(),/Cooldown Recovery Rate/);
    }
    const blinkQuality=card.locator('[data-blink-additional-quality]');
    A.equal(await blinkQuality.count(),Number(name==='Blink'),name);
    if(name==='Blink'){
     const blinkText=await blinkQuality.innerText();
     A.match(blinkText,/Advanced Thaumaturgy, Blink’s quality also adds 0–2\.5 metres to the teleport.*ordinary quality still improves cooldown recovery/);
     A.equal(await blinkQuality.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/blink/');
     A.equal(await blinkQuality.getByRole('link',{name:'Advanced Thaumaturgy',exact:true}).getAttribute('href'),'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1a72b08b75823aae3110523a81f164a99511e7e7/data.json');
     for(const link of await blinkQuality.getByRole('link').all()){
      A.equal(await link.getAttribute('target'),'_blank');
      A.equal(await link.getAttribute('rel'),'noopener noreferrer');
     }
     await blinkQuality.scrollIntoViewIfNeeded();
     A.ok(await blinkQuality.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1),'Blink quality overflow '+width);
     A.doesNotMatch((await card.innerText()).replace(blinkText,''),/0–2\.5 metres|Advanced Thaumaturgy/);
    }
    mark(p,'native Back page '+cohort);
    await p.goBack({waitUntil:'commit'});
    await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
    A.equal(await q.inputValue(),term);
    mark(p,'official filter page '+cohort);
    await scope.selectOption('NUMERIC');
    A.equal(await results.locator(selector).count(),0);
    A.equal(await results.locator('[data-blink-additional-quality]').count(),0);
    mark(p,'all sources page '+cohort);
    await scope.selectOption('ALL');
   }
   for(const [name,id,slug,expected,forbidden] of skills){
    const term=(id.startsWith('p020-')?'0.2.0 ':'1.0.0 ')+name;
    mark(p,'search '+term+' page '+cohort);
    await q.fill(term);
    const card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
    await button.press('Enter');
    await card.locator('.toggle-label[aria-expanded="true"]').waitFor();
    const note=card.locator('[data-vaal-skill]');
    A.equal(await card.locator(selector).count(),0,name);
    A.equal(await note.count(),Number(Boolean(slug)),name);
    if(slug){
     await note.scrollIntoViewIfNeeded();
     const text=await note.innerText();
     A.match(text,expected);A.doesNotMatch(text,forbidden);
     A.equal(await note.locator('a').getAttribute('href'),'https://vaal.tools/skills/'+slug+'/');
     A.equal(await note.locator('a').innerText(),'Vaal Tools 1.0 ↗');
     A.equal(await card.locator('details [data-vaal-skill]').count(),0);
     if(name==='Withering Presence'){
      const mechanic=card.locator('a[href="#p100-checked-withered"]');
      await mechanic.waitFor();
      A.match(await mechanic.locator('..').innerText(),/5% increased damage over time taken per stack.*10 times/i);
     }
     A.ok(await note.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1),name+' overflow '+width);
    }
    mark(p,'native Back page '+cohort);
    await p.goBack({waitUntil:'commit'});
    await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
    A.equal(await q.inputValue(),term);
    mark(p,'official filter page '+cohort);
    await scope.selectOption('NUMERIC');
    A.equal(await results.locator('[data-vaal-skill]').count(),0);
    mark(p,'all sources page '+cohort);
    await scope.selectOption('ALL');
   }
   for(const term of ['Fist of War I','Fist of War II','0.2.0 Fist of War']){
    mark(p,'search '+term+' page '+cohort);
    await q.fill(term);
    await results.locator('.entry-row').first().waitFor();
    A.equal(await results.locator(selector).count(),0);
   }
   mark(p,'strict errors assertion page '+cohort);
   A.deepEqual(errors,[]);await p.close();
   {
    // These are independent searches, not a sustained-navigation test. A new document
    // keeps the original cohort and its history state intact without carrying its budget.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    // Exact current Lineage additions, with still-visible historical facts and sibling controls.
    for(const [id,name,slug,db,expected,version] of [
     ['p100-sup-new-innocence-s-ambition',"Innocence's Ambition",'innocence_s_ambition','Innocences_Ambition',/Supported skills cannot Ignite.*projectiles pierce Ignited enemies an additional time.*another skill to apply Ignite first/,'1.0.0'],
     ['p100-sup-new-meginord-s-pride',"Meginord's Pride",'meginord_s_pride','Meginords_Pride',/Hits from supported skills apply Sundered Armour to enemies with Fully Broken Armour/,'1.0.0'],
     ['p100-sup-new-lundara-s-gale',"Lundara's Gale",'lundara_s_gale','Lundaras_Gale',/Cooldown Recovery Rate modifiers on the supported Storm skill also change how often Gale triggers/,'1.0.0'],
     ['p100-sup-new-hyrri-s-draw',"Hyrri's Draw",null,null,null,'1.0.0'],
     ['p100-sup-new-viridi-s-lead',"Viridi's Lead",null,null,null,'1.0.0'],
     ['p050-sup-1-advancing-storm','Advancing Storm',null,null,null,'0.5.0']
    ]){
     const term=version+' '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     try{await card.locator('.toggle-label[aria-expanded="true"]').waitFor();}
     catch(error){
      const witness=await p.evaluate(id=>{
       const row=document.querySelector('#container-global [data-eid="'+id+'"]'),button=row?.querySelector('.toggle-label');
       const visit=history.state?.globalSearchVisit;
       return {id,query:document.querySelector('#search-global')?.value,hash:location.hash,historyLength:history.length,visit:visit?{key:visit.key,parent:visit.parent}:null,
        row:row?.className,expanded:button?.getAttribute('aria-expanded'),activeElement:document.activeElement?.outerHTML.slice(0,250)};
      },id);
      console.error('Lineage Search open witness',JSON.stringify({width,errors,witness}));
      throw error;
     }
     const note=card.locator('[data-current-lineage-support-101]');
     A.equal(await note.count(),Number(Boolean(slug)),id);
     if(slug){
      await note.scrollIntoViewIfNeeded();
      A.match(await note.innerText(),expected,id);
      const vaal=note.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}),poe=note.getByRole('link',{name:'PoE2DB ↗',exact:true});
      A.equal(await vaal.getAttribute('href'),'https://vaal.tools/gems/'+slug+'/',id);
      A.equal(await poe.getAttribute('href'),'https://poe2db.tw/us/'+db,id);
      for(const link of [vaal,poe]){
       A.equal(await link.getAttribute('target'),'_blank',id);
       A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
      }
      A.equal(await card.locator('details [data-current-lineage-support-101],.skill-patch-scope [data-current-lineage-support-101]').count(),0,id);
      A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
      const old=card.locator('details.client-observation:not([data-client-build])').filter({hasText:'From the 1.0.0.2 game files'});
      A.equal(await old.count(),1,id);
      mark(p,'open historical drawer page '+cohort);
      await old.locator('summary').press('Enter');
      const oldText=await old.innerText();
      A.match(oldText,id.endsWith('innocence-s-ambition')?/20–30 added Fire Damage/:id.endsWith('meginord-s-pride')?/30 Glory.*50%.*20% more Damage/s:/2.5 seconds.*2 seconds.*0.66 seconds/s,id);
      A.doesNotMatch(oldText,expected,id+' 1.0.0.2 source must stay separate');
      A.equal(await old.locator('[data-current-lineage-support-101]').count(),0,id);
      A.deepEqual(await p.evaluate(id=>{
       const row=DATA.entries.find(e=>e.id===id);
       return [{...row,ver:'0.5.0'},{...row,entity:'Different Support'},{...row,cat:'Skills'},{...row,steamOnly:true}].map(renderCurrentLineageSupport101);
      },id),['','','',''],id);
     }
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-lineage-support-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   {
    // Independent support journeys start with a fresh document, rather than
    // extending the History budget of the original and Lineage cohorts.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    for(const [id,name,slug,ref,provider,noteText,oldFact,version] of [
     ["p100-sup-new-infusion-inhibitor","Infusion Inhibitor","infusion_inhibitor","https://exilenexus.com/poe2/gems/infusion-inhibitor","Exile Nexus ↗","Supported skills cannot consume Infusions.","Supported skills deal 15% more Damage while you have an Infusion.","1.0.0"],
     ["p100-sup-new-fire-inhibitor","Fire Inhibitor","fire_inhibitor","https://poe2db.tw/us/Fire_Inhibitor","PoE2DB ↗","Supported skills cannot consume Fire Infusions.","Supported skills deal 15% more Cold and Lightning Damage while you have a Fire Infusion.","1.0.0"],
     ["p100-sup-new-cold-inhibitor","Cold Inhibitor","cold_inhibitor","https://poe2db.tw/us/Cold_Inhibitor","PoE2DB ↗","Supported skills cannot consume Cold Infusions.","Supported skills deal 15% more Fire and Lightning Damage while you have a Cold Infusion.","1.0.0"],
     ["p100-sup-new-lightning-inhibitor","Lightning Inhibitor","lightning_inhibitor","https://poe2db.tw/us/Lightning_Inhibitor","PoE2DB ↗","Supported skills cannot consume Lightning Infusions.","Supported skills deal 15% more Fire and Cold Damage while you have a Lightning Infusion.","1.0.0"],
     ["p100-sup-new-overchannel","Overchannel","overchannel","https://poe2db.tw/us/Overchannel","PoE2DB ↗","After gaining Overchannel, use a non-Channelling skill immediately after you stop Channelling to Empower it with the same 15% more damage bonus.","Channel a supported skill for 1.5 seconds to gain Overchannel.","1.0.0"],
     ['sg-1099f35c105ae184','Charge Inhibitor',null,null,null,null,null,'1.0.0'],
     ['p100-sup-new-innocence-s-ambition',"Innocence's Ambition",null,null,null,null,null,'1.0.0'],
     ['p050-sup-1-advancing-storm','Advancing Storm',null,null,null,null,null,'0.5.0']
    ]){
     const term=version+' '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     try{await card.locator('.toggle-label[aria-expanded="true"]').waitFor();}
     catch(error){
      const witness=await p.evaluate(id=>{
       const row=document.querySelector('#container-global [data-eid="'+id+'"]'),button=row?.querySelector('.toggle-label');
       const visit=history.state?.globalSearchVisit;
       return {id,query:document.querySelector('#search-global')?.value,hash:location.hash,historyLength:history.length,visit:visit?{key:visit.key,parent:visit.parent}:null,
        row:row?.className,expanded:button?.getAttribute('aria-expanded'),activeElement:document.activeElement?.outerHTML.slice(0,250)};
      },id);
      console.error('Current Support Search open witness',JSON.stringify({width,errors,witness}));throw error;
     }
     const note=card.locator('[data-current-support-mechanic-101]');
     A.equal(await note.count(),Number(Boolean(slug)),id);
     if(slug){
      await note.scrollIntoViewIfNeeded();
      A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),'Vaal Tools 1.0.1 ↗ '+noteText+' '+provider,id);
      const vaal=note.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}),other=note.getByRole('link',{name:provider,exact:true});
      A.equal(await note.getByRole('link').count(),2,id);
      A.equal(await vaal.getAttribute('href'),'https://vaal.tools/gems/'+slug+'/',id);
      A.equal(await other.getAttribute('href'),ref,id);
      for(const link of [vaal,other]){
       A.equal(await link.getAttribute('target'),'_blank',id);
       A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
      }
      A.equal(await card.locator('details [data-current-support-mechanic-101],.skill-patch-scope [data-current-support-mechanic-101]').count(),0,id);
      A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
      const old=card.locator('details[data-client-build="1.0.0.2"]');
      A.equal(await old.count(),1,id);
      A.equal(await old.locator('summary').innerText(),'From the 1.0.0.2 game files',id);
      mark(p,'open historical drawer page '+cohort);
      await old.locator('summary').press('Enter');
      await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
      const oldText=await old.innerText();
      A.ok(oldText.includes(oldFact),id+' missing prior value');
      if(id.endsWith('overchannel'))A.ok(oldText.includes('Overchannel grants skills 15% more Damage.'),id);
      A.ok(!oldText.includes(noteText),id+' current mechanic must stay separate');
      A.equal(await old.locator('[data-current-support-mechanic-101]').count(),0,id);
      A.deepEqual(await p.evaluate(id=>{
       const row=DATA.entries.find(e=>e.id===id);
       return [{...row,ver:'0.5.0'},{...row,entity:'Different Support'},{...row,cat:'Skills'},{...row,steamOnly:true}].map(renderCurrentSupportMechanic101);
      },id),['','','',''],id);
     }
     if(id==='p100-sup-new-innocence-s-ambition')A.equal(await card.locator('[data-current-lineage-support-101]').count(),1,id);
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-support-mechanic-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   for(const shadowCohort of [false,true]){
    // The three Shadow additions get a fresh search document and History budget; all prior journeys remain together.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    for(const [id,name,slug,db,noteText,keyword,oldFact,version] of [
     ["p100-sk-new","Arcane Parry","arcane_parry","Arcane_Parry","While active, Arcane Parry imbues your Parry in 4 seconds before modifiers. Cooldown Recovery Rate also changes imbuement speed. Once fully imbued, your next successful Parry triggers Arcane Wave. It applies Parried to enemies hit and gives you Arcane Enhancement for 4 seconds, letting your Physical Attack damage leech Mana.",null,"These are its base damage values, not damage for the parry or a gameplay trigger claim.","1.0.0"],
     ["p100-sk-new-whispers-of-the-damned","Whispers of the Damned","whispers_of_the_damned","Whispers_of_the_Damned","The Warcry has a 6-metre radius. It Empowers one Attack per 10 enemy Power in range, counting up to 50 Power.",null,"Chaos damage taken by one linked enemy makes the others lose Life equal to 25% of that damage. The Life loss is 10% less per linked target, up to 50% less.","1.0.0"],
     ["p100-sk-new-eclipse","Eclipse","eclipse","Eclipse","After the first 3 seconds, the Darkness drain rate increases by 100% each second. While active, attacks count as used from Stealth and as expending maximum Darkness; Shade durations pause.",null,"Requires 100 Glory to use. Darkness starts draining after the first 3 seconds.","1.0.0"],
     ["p100-sk-new-eviscerate","Eviscerate","eviscerate","Eviscerate","You cannot gain Frenzy Charges while using Eviscerate. Both weapons hit separately when dual-wielding.",null,"Requires 1 Frenzy Charge to use. The listed base action strikes 3 times per Frenzy Charge consumed, with 480% more Attack Speed for those strikes.","1.0.0"],
     ["p100-sk-new-scrap-collector","Scrap Collector","scrap_collector","Scrap_Collector","Ordnance lets you bypass Trap and Grenade skill cooldowns. Its default maximum is 3 before modifiers.","https://poe2db.tw/us/Ordnance","4 collected Scrap Parts become 1 Ordnance.","1.0.0"],
     ["p100-sk-new-duplicity","Duplicity","duplicity","Duplicity","Bait the next nearby enemy hit with Duplicity. A Shade takes the triggering hit instead as you teleport behind the enemy in Stealth, but avoiding damage builds Heavy Stun on you. If that hit Heavy Stuns you, none of Duplicity’s other effects happen. Its Grasp of Darkness makes affected enemies explode when killed, immobilised or when the debuff is consumed. Collect the Remnant for 3 Darkness.",null,"Base maximum Life of the Shade, not the player's Life.","1.0.0"],
     ["p100-sk-new-shadow-extraction","Shadow Extraction","shadow_extraction","Shadow_Extraction","Hit an enemy Engulfed in Darkness to consume the debuff and summon a Shade that backstabs them. Dual-wielding adds a main-hand hit to the spinning attack. The separate Backstab hits with both weapons at 35% less damage when dual-wielding.",null,"Base maximum Life of the Shade, not the player's Life.","1.0.0"],
     ["p100-sk-new-shroud","Shroud","shroud","Shroud","Shroud dashes you into Stealth, leaving a Shade where you started; you can use it to interrupt another skill. If it has no uses left, killing an enemy resets its cooldown only while you are out of Stealth. Shroud’s own damage cannot reset it.",null,"Base maximum Life of the Shade, not the player's Life.","1.0.0"],
     ["p100-sk-new-rain-of-steel","Rain of Steel","rain_of_steel","Rain_of_Steel","Heavy Stun enemies to build Glory. At 40 Glory, Rain of Steel fires 15 projectiles before modifiers, each planting a Buried Blade on impact. Buried Blades triggered this way have a base limit of 17.",null,"Base Mana for this skill's primary action before modifiers.","1.0.0"],
     ["p100-sk-new-blade-plunge","Blade Plunge","blade_plunge","Blade_Plunge","Release Blade Plunge to explode the Buried Blades. Hold it for one additional attack time to prime them: primed explosions deal 150% more damage and have +0.4 metres to radius. From Blood Stance or Sand Stance, it creates Blood Pools or sand disks respectively around the blades while you hold the skill.",null,"Creates 3 fissures.","1.0.0"],
     ["p100-sk-new-engage","Engage","engage","Engage","Hit a Parried enemy with Engage to consume Parried, trigger an explosion with a base radius of 2 metres, and gain Frenzy Charges (1 at gem level 1, 2 from level 8, 3 from level 16). You can use Engage to interrupt another skill.",null,"The hit grants these charges only when it consumes Parried.","1.0.0"],
     ["p100-sk-new-charged-slash","Charged Slash","charged_slash","Charged_Slash","Use regular Charged Slash if you need to apply Shock. From Ready Stance, it spins and fires 5 chaining projectiles before modifiers, but neither the spin nor its projectiles can Shock. Charged Slash also charges Buried Blades on hit.",null,"Base Mana for the primary action only. Supports, items, and other modifiers can change the amount you pay.","1.0.0"],
     ["p100-sk-new-earthrend","Earthrend","earthrend","Earthrend","Earthrend leaves a Buried Blade at the end of the fissure. From Ready Stance, it instead places blades along the fissure. Up to 12 blades can be active, each lasting 8 seconds before modifiers. Chaining Lightning beams charge them for 4 seconds so they zap nearby targets.",null,"Base Mana for the primary action only. Supports, items, and other modifiers can change the amount you pay.","1.0.0"],
     ['p100-sk-new-grim-bargain','Grim Bargain',null,null,null,null,null,'1.0.0'],
     ['p100-sk-new-cloak-of-darkness','Cloak of Darkness',null,null,null,null,null,'1.0.0'],
     ['sg-89f20a3ea76a7dbc','Blink',null,null,null,null,null,'1.0.0'],
     ['p020-sk-shard-scavenger','Shard Scavenger',null,null,null,null,null,'0.2.0']
    ].filter(([id])=>shadowCohort===['p100-sk-new-duplicity','p100-sk-new-shadow-extraction','p100-sk-new-shroud'].includes(id))){
     const term=version+' '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     try{await card.locator('.toggle-label[aria-expanded="true"]').waitFor();}
     catch(error){
      const witness=await p.evaluate(id=>{
       const row=document.querySelector('#container-global [data-eid="'+id+'"]'),button=row?.querySelector('.toggle-label');
       const visit=history.state?.globalSearchVisit;
       return {id,query:document.querySelector('#search-global')?.value,hash:location.hash,historyLength:history.length,visit:visit?{key:visit.key,parent:visit.parent}:null,
        row:row?.className,expanded:button?.getAttribute('aria-expanded'),activeElement:document.activeElement?.outerHTML.slice(0,250)};
      },id);
      console.error('Current Skill Search open witness',JSON.stringify({width,errors,witness}));throw error;
     }
     const note=card.locator('[data-current-skill-mechanic-101]');
     A.equal(await note.count(),Number(Boolean(slug)),id);
     if(slug){
      await note.scrollIntoViewIfNeeded();
      A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),'Vaal Tools 1.0.1 ↗ '+noteText+' PoE2DB ↗'+(keyword?' Ordnance ↗':''),id);
      const vaal=note.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}),other=note.getByRole('link',{name:'PoE2DB ↗',exact:true});
      A.equal(await note.getByRole('link').count(),keyword?3:2,id);
      A.equal(await vaal.getAttribute('href'),'https://vaal.tools/skills/'+slug+'/',id);
      A.equal(await other.getAttribute('href'),'https://poe2db.tw/us/'+db,id);
      if(keyword)A.equal(await note.getByRole('link',{name:'Ordnance ↗',exact:true}).getAttribute('href'),keyword,id);
      for(const link of await note.getByRole('link').all()){
       A.equal(await link.getAttribute('target'),'_blank',id);
       A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
      }
      A.equal(await card.locator('details [data-current-skill-mechanic-101],.skill-patch-scope [data-current-skill-mechanic-101]').count(),0,id);
      A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
      const old=card.locator('details[data-client-build="1.0.0.2"]');
      A.equal(await old.count(),1,id);
      A.equal(await old.locator('summary').innerText(),'From the 1.0.0.2 game files',id);
      mark(p,'open historical drawer page '+cohort);
      await old.locator('summary').press('Enter');
      await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
      const oldText=await old.innerText();
      A.ok(oldText.includes(oldFact),id+' missing prior value');
      if(id.endsWith('scrap-collector'))A.ok(oldText.includes('Remnants last 8 seconds.'),id);
      if(id.endsWith('eviscerate'))A.ok(oldText.includes('Deals 5% more damage per previous Strike during this use.'),id);
      if(['p100-sk-new-duplicity','p100-sk-new-shadow-extraction','p100-sk-new-shroud'].includes(id)){
       const fullTable=async(title,header,amounts)=>{
        const table=old.getByRole('table',{name:name+': '+title+' from the 1.0.0.2 game files',exact:true});
        A.equal(await table.count(),1,id);
        A.equal(await table.isVisible(),true,id);
        A.deepEqual(await table.locator('thead th').allTextContents(),['Gem level',header],id);
        A.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.querySelectorAll('th,td'),cell=>cell.innerText))),amounts.map((amount,i)=>[String(i+1),String(amount)]),id);
       };
       const shroud=id.endsWith('shroud'),duplicity=id.endsWith('duplicity');
       A.equal(await old.getByRole('table').count(),duplicity?1:2,id);
       await fullTable('Shade maximum Life','Maximum Life',shroud?[25,45,77,116,162,215,275,342,416,497,586,683,788,901,1022,1151,1288,1433,1586,1747]:[20,39,63,92,126,167,214,267,327,393,469,551,641,740,847,964,1091,1227,1374,1533]);
       if(!duplicity){
        A.ok(oldText.includes('Base Mana for the primary action only. Supports, items, and other modifiers can change the amount you pay.'),id);
        await fullTable('Base Mana cost','Mana',shroud?[12,13,15,18,20,22,25,28,31,34,38,41,45,49,54,58,63,69,74,81]:[12,14,16,18,20,23,25,28,31,35,38,42,46,50,55,59,65,70,76,82]);
       }
       const steam=card.locator('details[data-client-build="27351993"][data-reviewed-properties]');
       A.equal(await steam.count(),1,id);
       A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
       mark(p,'open historical drawer page '+cohort);
       await steam.locator(':scope > summary').press('Enter');
       await card.locator('details[data-client-build="27351993"][data-load-state="loaded"]').waitFor();
       const steamText=await steam.innerText();
       const expected=duplicity?['Weapon requirement — Dagger and a parrying off hand (Buckler or Targe)','Triggers Grasp of Darkness on enemies within 2.5 metre radius','Can Block Projectile Damage from enemies within 3 metres','Engulfed in Darkness duration is 6 seconds','Remnants last for 12 seconds','Explosion radius is 1.8 metres']:
        shroud?['Weapon requirement — Dagger','Base cooldown — Effect Lv 1–20 · 9 s / Effect Lv 21–40 (client definitions) · 9 s','Blinds Unique monsters within 8 metre radius','300% more Stun buildup']:['Weapon requirement — Dagger','Engraving tier — 7'];
       for(const fact of expected)A.ok(steamText.includes(fact),id+' missing old Steam '+fact);
       A.equal(await steam.locator('[data-current-skill-mechanic-101]').count(),0,id);
       A.ok(!steamText.includes(noteText),id+' current note must stay outside the Steam drawer');
       A.equal(await p.evaluate(id=>renderCurrentSkillMechanic101({...DATA.entries.find(e=>e.id===id),id:id+'-other'}),id),'',id);
       A.doesNotMatch(await note.innerText(),/Quality|equip|Requires Level|Reservation/i,id);
       if(shroud){
        const patch=card.locator('[data-announced-gem-patch="1.0.0c"]');
        A.equal(await patch.count(),1,id);
        A.match(await patch.innerText(),/Shroud’s own damage killing an enemy no longer resets its cooldown. GGG removed the temporary Hotfix 4 restrictions on killing enemies and applying damaging ailments./,id);
        A.equal(await patch.getByRole('link',{name:'1.0.0c notes ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/12865',id);
        const archive=card.locator('.launch-fix:not([data-announced-gem-patch]):has(a[href="https://pathofexile2.com/community/post/2895"])');
        A.equal(await archive.count(),1,id);
        A.match(await archive.innerText(),/Shroud temporarily cannot kill enemies with Hits or inflict damaging ailments/,id);
        const radius=card.locator('[data-vaal-skill]');
        A.equal(await radius.count(),1,id);
        A.match(await radius.innerText(),/Shroud hits and Blinds within 2.5 m of the Shade. Against Unique monsters, the Blind reaches 8 m./,id);
       }else if(!duplicity){
        const delta=card.locator('.published-skill-delta[data-published-skill-patch="1.0.1"]');
        A.equal(await delta.count(),1,id);
        A.match(await delta.innerText(),/Backstab Attack Damage at gem levels 7–20: 147–281% → 197–374%./,id);
        A.equal(await delta.getByRole('link',{name:'Read 1.0.1 History for Shadow Extraction (Details)',exact:true}).getAttribute('href'),'#history-patch-101-24252',id);
       }
      }
      if(['p100-sk-new-rain-of-steel','p100-sk-new-blade-plunge','p100-sk-new-engage'].includes(id)){
       const fullTable=async(title,header,amounts)=>{
        const table=old.getByRole('table',{name:name+': '+title+' from the 1.0.0.2 game files',exact:true});
        A.equal(await table.count(),1,id);
        A.equal(await table.isVisible(),true,id);
        A.deepEqual(await table.locator('thead th').allTextContents(),['Gem level',header],id);
        A.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.querySelectorAll('th,td'),cell=>cell.innerText))),amounts.map((amount,i)=>[String(i+1),String(amount)]),id);
       };
       if(id.endsWith('rain-of-steel')){
        await fullTable('Base Mana cost','Mana',[10,12,14,16,18,20,23,25,28,31,34,37,41,44,48,53,57,62,67,73]);
       }else if(id.endsWith('blade-plunge')){
        A.equal(await old.getByRole('table').count(),0,id);
        A.ok(oldText.includes('4 seconds.'),id);
        A.ok(oldText.includes('The Plunge hit has a base radius of 1.1 metres. This is separate from the later explosion, beams, and ground effects.'),id);
        A.ok((await card.innerText()).includes('The default Buried Blade limit is now 12, up from 10.'),id);
       }else{
        await fullTable('Base Mana cost','Mana',[10,11,13,15,17,19,21,24,26,29,32,35,38,42,46,50,54,59,63,69]);
        await fullTable('Frenzy Charges from consuming Parried','Frenzy Charges',[1,1,1,1,1,1,1,2,2,2,2,2,2,2,2,3,3,3,3,3]);
        A.ok(oldText.includes('Base Mana for the primary action only. Supports, items, and other modifiers can change the amount you pay.'),id);
       }
       const steam=card.locator('details[data-client-build="27351993"][data-reviewed-properties]');
       A.equal(await steam.count(),1,id);
       A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
       mark(p,'open historical drawer page '+cohort);
       await steam.locator(':scope > summary').press('Enter');
       await card.locator('details[data-client-build="27351993"][data-load-state="loaded"]').waitFor();
       const steamText=await steam.innerText();
       const expected=id.endsWith('rain-of-steel')?['Requires 40 Glory to use','Fires 15 Projectiles which Trigger Buried Blade on impact','+5 to Limit for Buried Blade Triggered this way','Limit 15 active Blades','Blade duration is 8 seconds']:
        id.endsWith('blade-plunge')?['Weapon requirement — Two-Handed Sword','Primed blade explosions deal 150% more damage','Explosion radius is 1.4 metres','Charged Blade explosions Convert 60% of Physical damage to Lightning damage and fire lightning bolts at nearby enemies','Limit 10 active Blades']:
        ['+0.8 metres to Melee Strike Range','100% more Stun buildup','More Knockback Distance — 200%'];
       for(const fact of expected)A.ok(steamText.includes(fact),id+' missing old Steam '+fact);
       A.equal(await steam.locator('[data-current-skill-mechanic-101]').count(),0,id);
       A.ok(!steamText.includes(noteText),id+' current note must stay outside the Steam drawer');
       A.equal(await p.evaluate(id=>renderCurrentSkillMechanic101({...DATA.entries.find(e=>e.id===id),id:id+'-other'}),id),'',id);
      }
      if(id==='p100-sk-new-charged-slash'||id==='p100-sk-new-earthrend'){
       const mana=old.getByRole('table',{name:name+': Base Mana cost from the 1.0.0.2 game files',exact:true});
       A.equal(await mana.count(),1,id);
       A.equal(await mana.isVisible(),true,id);
       A.deepEqual(await mana.locator('thead th').allTextContents(),['Gem level','Mana'],id);
       const amounts=id==='p100-sk-new-charged-slash'?[4,5,6,7,8,9,10,11,12,14,15,17,18,20,22,24,26,28,30,33]:[5,5,6,7,8,9,10,12,13,14,16,17,19,21,23,25,27,29,32,34];
       A.deepEqual(await mana.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.querySelectorAll('th,td'),cell=>cell.innerText))),amounts.map((amount,i)=>[String(i+1),String(amount)]),id);
       const steam=card.locator('details[data-client-build="27351993"][data-reviewed-properties]');
       A.equal(await steam.count(),1,id);
       A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
       mark(p,'open historical drawer page '+cohort);
       await steam.locator(':scope > summary').press('Enter');
       await card.locator('details[data-client-build="27351993"][data-load-state="loaded"]').waitFor();
       const steamText=await steam.innerText();
       if(id==='p100-sk-new-charged-slash'){
        A.match(steamText,/325% more chance to Shock/,id);
        A.match(steamText,/40% less Attack Speed/,id);
        A.match(steamText,/Chains 3 times/,id);
        A.match(steamText,/Converts 100% of Physical damage to Lightning damage/,id);
        A.ok(!steamText.includes('neither the spin nor its projectiles can Shock'),id);
        const oldVaal=card.locator('[data-vaal-skill]');
        A.equal(await oldVaal.count(),1,id);
        A.match(await oldVaal.innerText(),/Readied Spin 30% → 306%.*projectiles 60% → 187%/,id);
       }else{
        A.match(steamText,/Blades charge for 4 seconds when Hit by Lightning beams/,id);
        A.match(steamText,/Zaps targets within 3.5 metre radius/,id);
        A.match(steamText,/Converts 100% of Physical damage to Lightning damage/,id);
        A.ok(!steamText.includes('Up to 12 blades can be active'),id);
       }
       A.equal(await steam.locator('[data-current-skill-mechanic-101]').count(),0,id);
       A.equal(await p.evaluate(id=>renderCurrentSkillMechanic101({...DATA.entries.find(e=>e.id===id),id:id+'-other'}),id),'',id);
      }
      if(id==='p100-sk-new'){
       const damage=old.getByRole('table',{name:'Arcane Parry: Arcane Wave base Physical Damage from the 1.0.0.2 game files',exact:true});
       A.equal(await damage.count(),1,id);
       A.deepEqual(await damage.locator('tbody tr').first().locator('th,td').allTextContents(),['1','3','5'],id);
       A.deepEqual(await damage.locator('tbody tr').last().locator('th,td').allTextContents(),['20','94','141'],id);
       const steam=card.locator('details[data-client-build="27351993"][data-reviewed-properties]');
       A.equal(await steam.count(),1,id);
       A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
       mark(p,'open historical drawer page '+cohort);
       await steam.locator(':scope > summary').press('Enter');
       await card.locator('details[data-client-build="27351993"][data-load-state="loaded"]').waitFor();
       const steamText=await steam.innerText();
       A.match(steamText,/Fully imbues your Parry in 4 seconds/,id);
       A.match(steamText,/\+4 metres to Parry Range while fully Imbued/,id);
       A.match(steamText,/Wave radius is 4 metres/,id);
       const leech=steam.getByText('Arcane Wave · Arcane Enhancement · Physical attack damage leeched as Mana (%) by effect level',{exact:true});
       await leech.press('Enter');
       A.equal(await steam.getByText('Lv 19–20 — 9',{exact:true}).isVisible(),true,id);
       A.ok(!steamText.includes(noteText),id+' current mechanic stays outside older Steam drawer');
       A.equal(await steam.locator('[data-current-skill-mechanic-101]').count(),0,id);
       A.doesNotMatch(await note.innerText(),/Lament|Quality|equip|Requires Level|Reservation/i,id);
       A.equal(await p.evaluate(()=>renderCurrentSkillMechanic101({...DATA.entries.find(e=>e.id==='p100-sk-new'),id:'p100-sk-new-arcane-parry'})),'',id);
      }
      A.ok(!oldText.includes(noteText),id+' current mechanic must stay separate');
      A.equal(await old.locator('[data-current-skill-mechanic-101]').count(),0,id);
      A.deepEqual(await p.evaluate(id=>{
       const row=DATA.entries.find(e=>e.id===id);
       return [{...row,ver:'0.5.0'},{...row,entity:'Different Skill'},{...row,cat:'Support Gems'},{...row,steamOnly:true}].map(renderCurrentSkillMechanic101);
      },id),['','','',''],id);
     }
     if(id==='sg-89f20a3ea76a7dbc')A.equal(await card.locator('[data-blink-additional-quality]').count(),1,id);
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-skill-mechanic-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   {
    // These independent Detonator supports do not share the earlier search history.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    for(const [id,name,slug,ref,expected,version] of [
     ["p100-sup-new-calculated-traps","Calculated Traps","calculated_traps","https://poe2db.tw/us/Calculated_Traps","Enemies walking over your supported traps won't trigger them. Detonator skills can set them off.","1.0.0"],
     ["p100-sup-new-planned-fuse","Planned Fuse","planned_fuse","https://poe2db.tw/us/Planned_Fuse","Grenades from supported skills only explode when a Detonator skill sets them off.","1.0.0"],
     ['p100-sup-new-chain-reaction','Chain Reaction',null,null,null,'1.0.0'],
     ['p100-sup-11-long-fuse','Long Fuse',null,null,null,'1.0.0'],
     ['p050-sup-1-advancing-storm','Advancing Storm',null,null,null,'0.5.0']
    ]){
     const term=version+' '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     try{await card.locator('.toggle-label[aria-expanded="true"]').waitFor();}
     catch(error){
      const witness=await p.evaluate(id=>{
       const row=document.querySelector('#container-global [data-eid="'+id+'"]'),button=row?.querySelector('.toggle-label');
       const visit=history.state?.globalSearchVisit;
       return {id,query:document.querySelector('#search-global')?.value,hash:location.hash,historyLength:history.length,visit:visit?{key:visit.key,parent:visit.parent}:null,
        row:row?.className,expanded:button?.getAttribute('aria-expanded'),activeElement:document.activeElement?.outerHTML.slice(0,250)};
      },id);
      console.error('Detonator Support Search open witness',JSON.stringify({width,errors,witness}));throw error;
     }
     const note=card.locator('[data-current-support-mechanic-101]');
     A.equal(await note.count(),Number(Boolean(slug)),id);
     if(slug){
      await note.scrollIntoViewIfNeeded();
      A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),'Vaal Tools 1.0.1 ↗ '+expected+' PoE2DB ↗',id);
      const vaal=note.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}),other=note.getByRole('link',{name:'PoE2DB ↗',exact:true});
      A.equal(await note.getByRole('link').count(),2,id);
      A.equal(await vaal.getAttribute('href'),'https://vaal.tools/gems/'+slug+'/',id);
      A.equal(await other.getAttribute('href'),ref,id);
      for(const link of [vaal,other]){
       A.equal(await link.getAttribute('target'),'_blank',id);
       A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
      }
      A.equal(await card.locator('details [data-current-support-mechanic-101],.skill-patch-scope [data-current-support-mechanic-101]').count(),0,id);
      A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
      const calculated=id.endsWith('calculated-traps');
      const old=calculated?card.locator('details.client-observation:not([data-client-build])').filter({hasText:'From the 1.0.0.2 game files'}):card.locator('details[data-client-build="1.0.0.2"]');
      A.equal(await old.count(),1,id);
      A.equal(await old.locator('summary').innerText(),'From the 1.0.0.2 game files',id);
      mark(p,'open historical drawer page '+cohort);
      await old.locator('summary').press('Enter');
      if(!calculated)await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
      const oldText=await old.innerText();
      if(calculated)A.ok(oldText.includes('Supported skills deal 15% more Trap Damage.'),id);
      else{
       A.ok(oldText.includes('Supported skills have a Grenade limit of 4.'),id);
       A.ok(oldText.includes('Detonations from supported skills deal 40% more Damage.'),id);
      }
      A.ok(!oldText.includes(expected),id+' current mechanic must stay separate');
      A.equal(await old.locator('[data-current-support-mechanic-101]').count(),0,id);
      A.deepEqual(await p.evaluate(id=>{
       const row=DATA.entries.find(e=>e.id===id);
       return [{...row,ver:'0.5.0'},{...row,entity:'Different Support'},{...row,cat:'Skills'},{...row,steamOnly:true}].map(renderCurrentSupportMechanic101);
      },id),['','','',''],id);
     }else if(id==='p100-sup-11-long-fuse'){
      const old=card.locator('details[data-client-build="1.0.0.2"]');
      A.equal(await old.count(),1,id);await old.locator('summary').press('Enter');
      await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
      const text=(await old.innerText()).replace(/\s+/g,' ');
      A.ok(text.includes('Long Fuse I: Detonations from supported skills deal 30% more damage. Supported skills have 50% increased detonation time.'),id);
      A.ok(text.includes('Long Fuse II: Detonations from supported skills deal 35% more damage. Supported skills have 70% increased detonation time.'),id);
     }
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-support-mechanic-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   {
    // Three exact current Shadow supports: their 1.0.1 mechanics stay outside the older static notes.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    for(const [id,name,slug,ref,provider,expected,tier,reviewed,oldFacts] of [
     ["p100-sup-new-beguiling-shades","Beguiling Shades","beguiling_shades","https://pathofmuffins.com/gems/beguiling-shades","Path of Muffins 1.0.1 ↗","Link it to a skill that puts you into Stealth. When you’re about to be detected, it sacrifices your nearest Shade to avoid detection for 1 second. This can happen repeatedly while you have Shades to sacrifice.",3,[["Support family","Beguiling Shades"],["Support scope","Skills which can put you into Stealth"],["Cost multiplier","110%"]],["Sacrificing a Shade lets you avoid detection for 1 second."]],
     ["p100-sup-new-explosive-retreat","Explosive Retreat","explosive_retreat","https://poe2db.tw/us/Explosive_Retreat","PoE2DB ↗","When the supported skill puts you into Stealth, it drops a detonating projectile at your feet. The bomb copies the linked skill gem’s level: at gem levels 1–20 its Attack Damage is 50–181% of base. Its projectiles cannot Fork.",2,[["Support family","Explosive Retreat"],["Support scope","Skills which can put you into Stealth"],["Cost multiplier","100%"],["Escape Bomb · Projectiles · Effect","Detonation Time is 2 seconds"],["Escape Bomb · Projectiles · Effect","Converts 50% of Physical damage to Fire damage"],["Escape Bomb · Projectiles · Effect","50% less Projectile Speed"]],["The triggered explosion has a 1.5-metre base radius."]],
     ["p100-sup-new-volatile-shades","Volatile Shades","volatile_shades","https://poe2db.tw/us/Volatile_Shades","PoE2DB ↗","Shades created by the linked skill trigger a separate explosion on death. The explosion copies that skill gem’s level, dealing 60–245% of base Attack Damage at gem levels 1–20. Shade damage modifiers also apply to the explosion.",1,[["Support family","Volatile Shades"],["Support scope","Skills which create Shades"]],["120% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted.","The Shade Explosion triggered on death has a base radius of 1.6 metres. This is the explosion’s radius, not the supported skill’s own area.","Modifiers to Shade damage also apply to the explosion’s damage."]]
    ]){
     const term='1.0.0 '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     await card.locator('.toggle-label[aria-expanded="true"]').waitFor();
     const note=card.locator('[data-current-support-mechanic-101]');
     A.equal(await note.count(),1,id);await note.scrollIntoViewIfNeeded();
     A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),'Vaal Tools 1.0.1 ↗ '+expected+' '+provider,id);
     const vaal=note.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}),other=note.getByRole('link',{name:provider,exact:true});
     A.equal(await note.getByRole('link').count(),2,id);
     A.equal(await vaal.getAttribute('href'),'https://vaal.tools/gems/'+slug+'/',id);
     A.equal(await other.getAttribute('href'),ref,id);
     for(const link of [vaal,other]){
      A.equal(await link.getAttribute('target'),'_blank',id);
      A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
     }
     A.equal(await card.locator('details [data-current-support-mechanic-101],.skill-patch-scope [data-current-support-mechanic-101]').count(),0,id);
     A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
     const steam=card.locator('details[data-reviewed-properties]');
     A.equal(await steam.count(),1,id);
     A.equal(await steam.getAttribute('data-client-build'),null,id+' reviewed static Steam notes');
     A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
     mark(p,'open historical drawer page '+cohort);
     await steam.locator(':scope > summary').press('Enter');
     A.equal(await steam.getByText('Engraving tier — '+tier,{exact:true}).count(),1,id);
     for(const [label,value] of reviewed)A.equal(await steam.getByText(label+' — '+value,{exact:true}).count(),1,id);
     A.equal(await steam.locator('[data-current-support-mechanic-101]').count(),0,id);
     A.ok(!(await steam.innerText()).includes(expected),id);
     const old=card.locator('details[data-client-build="1.0.0.2"]');
     A.equal(await old.count(),1,id);
     A.equal(await old.locator(':scope > summary').innerText(),'From the 1.0.0.2 game files',id);
     mark(p,'open historical drawer page '+cohort);
     await old.locator(':scope > summary').press('Enter');
     await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
     const oldText=await old.innerText();
     for(const fact of oldFacts)A.ok(oldText.includes(fact),id+' old fact '+fact);
     A.ok(!oldText.includes(expected),id+' current mechanic must stay separate');
     A.equal(await old.locator('[data-current-support-mechanic-101]').count(),0,id);
     A.ok(await old.locator('a[href^="https://patch-poe2.poecdn.com/1.0.0.2/"]').count()>0,id+' historical source');
     A.deepEqual(await p.evaluate(({id,name,tier,reviewed})=>{
      const row=DATA.entries.find(e=>e.id===id);
      return [row.ver,row.cat,row.entity,row.steamOnly||false,row.reviewed.find(r=>r[0]==='Engraving tier'),
       ...reviewed.map(([label,value])=>row.reviewed.find(r=>r[0]===label&&r[1]===value)),
       ...[{...row,ver:'0.5.0'},{...row,entity:name+' I'},{...row,entity:'Different Support'},{...row,cat:'Skills'},{...row,steamOnly:true},{...row,id:id+'-other'}].map(renderCurrentSupportMechanic101)];
     },{id,name,tier,reviewed}),['1.0.0','Support Gems',name,false,['Engraving tier',String(tier),'steam-27351993'],...reviewed.map(([label,value])=>[label,value,'steam-27351993']),'','','','','',''],id);
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-support-mechanic-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   {
    // Four current skill mechanics, with their exact original game-file drawers on a fresh Search page.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    for(const [id,name,slug,db,expected,oldFacts,oldTable,oldSteam] of [
     ["p100-sk-new-spirits-of-solerai","Spirits of Solerai","spirits_of_solerai","Spirits_of_Solerai","While active, Fire Area Spells you or your Meta Minions use summon a Spirit on use; Fire Projectile Spells summon a Spirit on their first target hit. Spirits are invulnerable and last 12 seconds. Their base limit is 6 at gem levels 4–5, 7 from level 6, 8 from level 11 and 9 at levels 16–20. At 20% quality, the limit increases by 3 and Spiritfire deals 20% more Fire damage.",["A spell cast can summon at most one Spirit. This is not the total number of Spirits you can have.","Spiritfire inflicts 60% more Flammability Magnitude."],{"title":"Spiritfire base Fire Damage","axis":"active-level","columns":["Minimum Fire damage","Maximum Fire damage"],"rows":[[1,2,2],[2,2,3],[3,3,4],[4,4,6],[5,5,7],[6,6,9],[7,7,10],[8,8,12],[9,10,14],[10,11,17],[11,13,20],[12,15,23],[13,17,26],[14,20,30],[15,23,34],[16,26,39],[17,30,44],[18,34,50],[19,38,57],[20,43,65]],"scope":"Spiritfire child action only, not the summoning skill or player spell damage."},{"lazy":true,"plain":["Base Spirit reservation — 30 Spirit","Spiritfire · Effect — Cone length is 1.8 metres"],"levels":[["Total Spirit limit by effect level",["Lv 1–5 — 6","Lv 16–20 — 9","Lv 36–40 — 13"]]]}],
     ["p100-sk-new-soul-extraction","Soul Extraction","soul_extraction","Soul_Extraction","Apply Decay first. At gem level 11, Soul Extraction deals 33.8 base Chaos damage per second plus 338.2 against targets with Decay; at level 20 those rates are 151.6 and 1516. It removes 473.5–2668.1 Decay per second over those gem levels. Spell Damage modifiers also scale its damage over time.",["The client stores both rates per minute. The English skill description divides each rate by 60 to display damage per second. These are the original integer rates, with no rounding."],{"title":"Base Chaos damage over time (client units)","axis":"active-level","columns":["Base Chaos damage per minute","Extra Chaos damage per minute against targets with Decay"],"scope":"The second column is an additional conditional Chaos damage rate, not the total and not the amount of Decay consumed.","rows":[[1,155,1554],[2,227,2271],[3,331,3308],[4,451,4509],[5,590,5899],[6,751,7508],[7,937,9370],[8,1153,11528],[9,1403,14028],[10,1693,16928],[11,2029,20294],[12,2421,24207],[13,2876,28758],[14,3406,34060],[15,4024,40241],[16,4746,47459],[17,5590,55898],[18,6578,65777],[19,7736,77360],[20,9096,90958]]},{"lazy":false,"plain":["Base cast time — 0.5 s","Effect — Cone length is 3.8 metres"],"levels":[["Decay removed per second (rounded to 2 decimals) by effect level",["Lv 11 — 473.53","Lv 20 — 2668.12"]]]}],
     ["p100-sk-new-molten-forge","Molten Forge","molten_forge","Molten_Forge","The anvil lands after 1 second. Hit it with a Strike to gain 1 Forged in Flame and trigger a shockwave, which can trigger once every 0.3 seconds. The anvil lasts 10 seconds or 6 hits before modifiers. Ignite the anvil for shockwaves to gain 50% of Physical damage as extra Fire damage. At 20% quality the anvil survives 2 extra hits, and ignited-anvil shockwaves gain 25% of Physical damage as extra Fire damage from quality.",[],{"title":"Base Mana cost","axis":"active-level","columns":["Mana"],"rows":[[1,14],[2,16],[3,19],[4,21],[5,24],[6,27],[7,31],[8,34],[9,38],[10,42],[11,46],[12,50],[13,55],[14,60],[15,66],[16,71],[17,77],[18,84],[19,91],[20,98]],"scope":"Base Mana for the primary action only. Supports, items, and other modifiers can change the amount you pay."},{"lazy":true,"plain":["Anvil · Effect — Anvil duration is 10 seconds","Anvil · Effect — Anvil is destroyed after 6 Hits","Shockwave · Effect — 30% more Area of Effect per 0.1 metres of Knockback the triggering Hit would have caused","Shockwave · Effect — Shockwave can be triggered once every 0.3 seconds","Shockwave · Effect — Converts 30% of Physical damage to Fire damage","Attack speed relative to base — 70% of base"],"levels":[]}],
     ["p100-sk-new-blood-rage","Blood Rage","blood_rage","Blood_Rage","Blood Rage spends all your Rage for a 5% Surpassing Chance to gain a Frenzy Charge per Rage consumed. At 20% quality, it gives 20% increased Damage if you consumed a Frenzy Charge in the last 4 seconds, and a 10% chance when gaining a Frenzy Charge to gain an additional one.",["Consumes all Rage on use. Has 5% Surpassing Chance to gain a Frenzy Charge per Rage consumed. No fixed use cost is listed here."],null,{"lazy":true,"plain":["Also consumes your current Rage.","Base use time — 0.5 seconds"],"levels":[["Base Life cost by effect level",["Lv 1–2 — 5","Lv 20 — 33","Lv 40 — 131"]],["Base cooldown by effect level",["Lv 7 — 9.3 s","Lv 20 — 8 s"]]]}]
    ]){
     const term='1.0.0 '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     await card.locator('.toggle-label[aria-expanded="true"]').waitFor();
     const note=card.locator('[data-current-skill-mechanic-101]');
     A.equal(await note.count(),1,id);await note.scrollIntoViewIfNeeded();
     A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),'Vaal Tools 1.0.1 ↗ '+expected+' PoE2DB ↗',id);
     const vaal=note.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}),other=note.getByRole('link',{name:'PoE2DB ↗',exact:true});
     A.equal(await note.getByRole('link').count(),2,id);
     A.equal(await vaal.getAttribute('href'),'https://vaal.tools/skills/'+slug+'/',id);
     A.equal(await other.getAttribute('href'),'https://poe2db.tw/us/'+db,id);
     for(const link of [vaal,other]){
      A.equal(await link.getAttribute('target'),'_blank',id);
      A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
     }
     A.equal(await card.locator('details [data-current-skill-mechanic-101],.skill-patch-scope [data-current-skill-mechanic-101]').count(),0,id);
     A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
     const old=card.locator('details[data-client-build="1.0.0.2"]');
     A.equal(await old.count(),1,id);
     A.equal(await old.locator(':scope > summary').innerText(),'From the 1.0.0.2 game files',id);
     mark(p,'open historical drawer page '+cohort);
     await old.locator(':scope > summary').press('Enter');
     await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
     const oldText=await old.innerText();
     for(const fact of oldFacts)A.ok(oldText.includes(fact),id+' old fact '+fact);
     A.equal(await old.getByRole('table').count(),Number(Boolean(oldTable)),id);
     if(oldTable){
      const {title,scope:tableScope,columns,rows:oldRows}=oldTable;
      const table=old.getByRole('table',{name:name+': '+title+' from the 1.0.0.2 game files',exact:true});
      A.equal(await table.count(),1,id);
      A.deepEqual(await table.getByRole('columnheader').allTextContents(),['Gem level',...columns],id);
      A.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>Number(c.textContent)))),oldRows,id);
      A.ok(oldText.includes(tableScope),id);
     }
     A.ok(!oldText.includes(expected),id+' current mechanic separate');
     A.equal(await old.locator('[data-current-skill-mechanic-101]').count(),0,id);
     A.ok(await old.locator('a[href^="https://patch-poe2.poecdn.com/1.0.0.2/"]').count()>0,id);
     const steam=card.locator('details[data-reviewed-properties]');
     A.equal(await steam.count(),1,id);
     A.equal(await steam.getAttribute('data-client-build'),oldSteam.lazy?'27351993':null,id);
     A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
     mark(p,'open historical drawer page '+cohort);
     await steam.locator(':scope > summary').press('Enter');
     if(oldSteam.lazy)await card.locator('details[data-client-build="27351993"][data-load-state="loaded"]').waitFor();
     for(const phrase of oldSteam.plain)A.ok((await steam.innerText()).includes(phrase),id+' Steam '+phrase);
     for(const [title,levelTexts] of oldSteam.levels){
      const sub=steam.getByText(title,{exact:true});
      A.equal(await sub.count(),1,id);await sub.press('Enter');
      for(const word of levelTexts)A.equal(await steam.getByText(word,{exact:true}).isVisible(),true,id+' Steam '+word);
     }
     if(id==='p100-sk-new-molten-forge'){
      const attack=steam.locator('[data-steam-field="attack"] > details');
      A.equal(await attack.count(),1,id);await attack.locator('summary').press('Enter');
      A.deepEqual(await attack.locator('li[data-level]').allTextContents(),[90,99,110,120,131,141,153,164,174,185,197,210,224,240,256,275,295,317,341,367].map((damage,i)=>'Lv '+(i+1)+' — Attack Damage '+damage+'% of base'),id);
     }
     A.equal(await steam.locator('[data-current-skill-mechanic-101]').count(),0,id);
     A.ok(!(await steam.innerText()).includes(expected),id+' current mechanic separate');
     A.deepEqual(await p.evaluate(({id,name})=>{
      const row=DATA.entries.find(e=>e.id===id);
      return [{...row,ver:'0.5.0'},{...row,ver:'1.0.1'},{...row,entity:name+' II'},{...row,cat:'Support Gems'},{...row,steamOnly:true},{...row,id:id+'-other'}].map(renderCurrentSkillMechanic101);
     },{id,name}),['','','','','',''],id);
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-skill-mechanic-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   {
    // Exact Puppet Master ranks and two current caster support notes; keep old game-file details separate.
    const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
    const cohort=++pageOrdinal;
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);mark(p,'pageerror page '+cohort,e);});p.setDefaultTimeout(9000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    mark(p,'goto Search page '+cohort);
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
    await results.locator('.entry-row').first().waitFor();
    for(const [id,name,slug,ref,expected,puppet,tier,oldSteam,oldFacts] of [
     ["p100-sup-new-puppet-master-i","Puppet Master I","puppet_master_i","https://poe2db.tw/us/Puppet_Master_I","Link to a Persistent Buff. While it is active, each time one of your minions revives you have a 30% Surpassing Chance to gain a Puppet Master stack. Reserves an extra 15 Spirit. Each stack lasts 8 seconds independently (base limit 5), giving minions 10% increased Command Skill damage, 2% increased Movement Speed and 3% increased Skill Speed.",true,2,[["Gem tags","Support, Buff, Persistent"],["Support family","Puppet Master"],["Support scope","Persistent Buff Skills"],["Cost multiplier","100%"]],["While a supported skill is active, you have a 30% Surpassing Chance to gain a Puppet Master stack when one of your minions revives."]],
     ["p100-sup-new-puppet-master-ii","Puppet Master II","puppet_master_ii","https://poe2db.tw/us/Puppet_Master_II","Link to a Persistent Buff. While it is active, each time one of your minions revives you have a 50% Surpassing Chance to gain a Puppet Master stack. Reserves an extra 30 Spirit. Each stack lasts 8 seconds independently (base limit 5), giving minions 10% increased Command Skill damage, 2% increased Movement Speed and 3% increased Skill Speed.",true,4,[["Gem tags","Support, Buff, Persistent"],["Support family","Puppet Master"],["Support scope","Persistent Buff Skills"],["Cost multiplier","100%"]],["While a supported skill is active, you have a 50% Surpassing Chance to gain a Puppet Master stack when one of your minions revives."]],
     ["p100-sup-new-imminent-doom","Imminent Doom","imminent_doom","https://poe2db.tw/us/Imminent_Doom","Link to a Curse you cast yourself. When that Curse is removed from an enemy, Doom Blast hits around that enemy after up to 0.4 seconds. It copies the linked gem’s level: 10–18 base Chaos damage at level 1 and 325–604 at level 20, with a 2-metre base radius. Linked Curses have 60% less duration.",false,1,[["Gem tags","Support, Spell, Trigger, AoE, Chaos"],["Support family","Doom"],["Support scope","Curse Skills you cast yourself"],["Cost multiplier","100%"],["Doom Blast · Effect","Blast radius is 2 metres"],["Doom Blast · Base Chaos damage",{"1":"10–18","2":"13–24","3":"18–33","4":"23–43","5":"29–54","6":"36–67","7":"44–82","8":"53–98","9":"63–117","10":"75–138","11":"88–163","12":"102–190","13":"119–222","14":"139–257","15":"160–298","16":"185–344","17":"214–397","18":"246–457","19":"283–526","20":"325–604","21":"374–694","22":"429–798","23":"493–916","24":"566–1052","25":"651–1208","26":"748–1389","27":"859–1596","28":"989–1836","29":"1138–2113","30":"1310–2433","31":"1510–2805","32":"1742–3236","33":"2012–3736","34":"2326–4319","35":"2691–4997","36":"3117–5789","37":"3615–6714","38":"4198–7796","39":"4880–9063","40":"5681–10551"}]],["Doom Blast’s trigger delay is up to 0.4 seconds.","Supported skills have 60% less Curse Duration."]],
     ["p100-sup-new-atmospheric-mana","Atmospheric Mana","atmospheric_mana","https://poe2db.tw/us/Atmospheric_Mana","Link to a Persistent Buff (30 extra Spirit reservation). While active, reaching Low Mana lets you cast or trigger Spells despite insufficient Mana for the next 4 seconds.",false,5,[["Gem tags","Support, Buff, Persistent"],["Support family","Atmospheric Mana"],["Support scope","Persistent Buff Skills"],["Cost multiplier","100%"]],["While a supported skill is active, reaching Low Mana can let you cast or trigger Spells despite insufficient Mana. This client stores a 4-second window for the tooltip’s “Recently” condition."]]
    ]){
     const term='1.0.0 '+name,card=results.locator('[data-eid="'+id+'"]'),button=card.locator('.toggle-label');
     mark(p,'search '+term+' page '+cohort);
     await q.fill(term);await button.press('Enter');
     await card.locator('.toggle-label[aria-expanded="true"]').waitFor();
     const note=card.locator('[data-current-support-mechanic-101]');
     A.equal(await note.count(),1,id);await note.scrollIntoViewIfNeeded();
     const links=[['Vaal Tools 1.0.1 ↗','https://vaal.tools/gems/'+slug+'/'],['PoE2DB ↗',ref],...(puppet?[['Puppet Master buff (Vaal Tools 1.0.1) ↗','https://vaal.tools/mechanics/puppet_master/'],['Puppet Master buff (PoE2DB) ↗','https://poe2db.tw/us/Puppet_Master']]:[])];
     A.equal((await note.innerText()).replace(/\s+/g,' ').trim(),links[0][0]+' '+expected+' '+links.slice(1).map(x=>x[0]).join(' '),id);
     A.equal(await note.getByRole('link').count(),links.length,id);
     for(const [label,url] of links){
      const link=note.getByRole('link',{name:label,exact:true});
      A.equal(await link.getAttribute('href'),url,id);
      A.equal(await link.getAttribute('target'),'_blank',id);
      A.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
     }
     A.equal(await card.locator('details [data-current-support-mechanic-101],.skill-patch-scope [data-current-support-mechanic-101]').count(),0,id);
     A.ok(await note.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1),id+' overflow '+width);
     const old=card.locator('details[data-client-build="1.0.0.2"]');
     A.equal(await old.count(),1,id);
     A.equal(await old.locator(':scope > summary').innerText(),'From the 1.0.0.2 game files',id);
     mark(p,'open historical drawer page '+cohort);
     await old.locator(':scope > summary').press('Enter');
     await card.locator('details[data-client-build="1.0.0.2"][data-load-state="loaded"]').waitFor();
     const oldText=await old.innerText();
     for(const fact of oldFacts)A.ok(oldText.includes(fact),id+' old fact '+fact);
     A.equal(await old.getByRole('table').count(),0,id);
     A.ok(!oldText.includes(expected),id+' current mechanic separate');
     A.equal(await old.locator('[data-current-support-mechanic-101]').count(),0,id);
     A.ok(await old.locator('a[href^="https://patch-poe2.poecdn.com/1.0.0.2/"]').count()>0,id);
     const steam=card.locator('details[data-reviewed-properties]');
     A.equal(await steam.count(),1,id);
     A.equal(await steam.getAttribute('data-client-build'),null,id+' static Steam notes');
     A.equal(await steam.locator(':scope > summary').innerText(),'From the 1.0 game files',id);
     mark(p,'open historical drawer page '+cohort);
     await steam.locator(':scope > summary').press('Enter');
     A.equal(await steam.getByText('Engraving tier — '+tier,{exact:true}).count(),1,id);
     for(const [label,value] of oldSteam){
      if(typeof value==='string')A.equal(await steam.getByText(label+' — '+value,{exact:true}).count(),1,id);
      else{
       const sub=steam.locator('details.core-roll').filter({hasText:label+' by effect level'});
       A.equal(await sub.count(),1,id);A.equal(await sub.locator(':scope > summary').innerText(),label+' by effect level',id);await sub.locator(':scope > summary').press('Enter');
       A.deepEqual(await sub.locator('li').allTextContents(),Object.entries(value).map(([lv,v])=>'Lv '+lv+' — '+v),id);
      }
     }
     A.equal(await steam.locator('[data-current-support-mechanic-101]').count(),0,id);
     A.ok(!(await steam.innerText()).includes(expected),id+' current mechanic separate');
     A.deepEqual(await p.evaluate(({id,name,tier,oldSteam})=>{
      const row=DATA.entries.find(e=>e.id===id);
      return [row.ver,row.cat,row.entity,row.steamOnly||false,row.reviewed.find(r=>r[0]==='Engraving tier'),
       ...oldSteam.map(([key])=>row.reviewed.find(r=>r[0]===key)),
       ...[{...row,ver:'0.5.0'},{...row,ver:'1.0.1'},{...row,entity:name==='Puppet Master I'?'Puppet Master II':name==='Puppet Master II'?'Puppet Master I':name+' II'},{...row,cat:'Skills'},{...row,steamOnly:true},{...row,id:id+'-other'}].map(renderCurrentSupportMechanic101)];
     },{id,name,tier,oldSteam}),['1.0.0','Support Gems',name,false,['Engraving tier',String(tier),'steam-27351993'],...oldSteam.map(([label,value])=>[label,value,'steam-27351993']),'','','','','',''],id);
     if(puppet){
      A.doesNotMatch(await note.innerText(),/10% increased Skill Speed with Command Skills|10% reduced Movement Speed Penalty/);
      A.ok(!(await note.innerText()).includes(name==='Puppet Master I'?'50% Surpassing Chance':'30% Surpassing Chance'),id+' other rank');
     }
     if(id==='p100-sup-new-atmospheric-mana')A.doesNotMatch(await note.innerText(),/free|always|no cost/i,id);
     mark(p,'native Back page '+cohort);
     await p.goBack({waitUntil:'commit'});
     await card.locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
     A.equal(await q.inputValue(),term,id);
     mark(p,'official filter page '+cohort);
     await scope.selectOption('NUMERIC');
     A.equal(await results.locator('[data-current-support-mechanic-101]').count(),0,id);
     mark(p,'all sources page '+cohort);
     await scope.selectOption('ALL');
    }
    mark(p,'strict errors assertion page '+cohort);
    A.deepEqual(errors,[]);await p.close();
   }
   console.log('PASS',engine,width,'three unversioned notes, eight 1.0 notes, preserved cards, Back focus, filters and ranks');
  }
 }catch(error){
  try{console.error('DATABASE_GEM_PAGEERROR_TRACE',JSON.stringify({engine,trace,errorTrace}));}catch{}
  throw error;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
