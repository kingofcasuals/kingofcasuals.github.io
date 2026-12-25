const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const exactCurrentMana={"p100-sk-6-fragmentation-rounds":[42,47,"https://vaal.tools/skills/fragmentation_rounds/"],"p100-rev1211-ice-shards":[6,9,"https://vaal.tools/skills/ice_shards/"],"p100-sk-18-rapid-shot":[5,10,"https://vaal.tools/skills/rapid_shot/"],"p100-sk-3":[7,18,"https://vaal.tools/skills/galvanic_rounds/"],"p100-rev1211-armour-piercing-rounds":[7,17,"https://vaal.tools/skills/armour_piercing_rounds/"],"p100-sk-4":[35,44,"https://vaal.tools/skills/shockburst_shards/"]};
const exactTyped={
 'p100-sk-new-detonate':['Base trap trigger radius: 5.5 m.','This is not the traps’ own explosion radius.','https://vaal.tools/skills/detonate/'],
 'p100-sk-new-concussive-trap':['Level 20: 290% Ignite-triggered projectile damage.','The earlier ember payoff had the same level-20 Attack Damage.','https://vaal.tools/skills/concussive_trap/'],
 'p100-checked-incinerate':['Ordinary Incinerate: 50% movement penalty.','Applies while performing this skill, not to ordinary walking or Candlemaker’s granted skill.','https://vaal.tools/skills/incinerate/'],

 'p100-sk-new-cobra-lash':['Level 20: +6 chains on poisoned hit.','Previously +6 while Ambushing','https://vaal.tools/skills/cobra_lash/'],
 'p100-sk-new-worldcutter':['Level 20: 333% Strike damage.','Blood-enhanced pool: 176.9 base Physical damage per second.','https://vaal.tools/skills/worldcutter/'],
 'p100-sk-new-cyclone':['Level 20: 72% Cyclone damage.','Main Cyclone damage: 38% at level 7; 72% at level 20.','https://vaal.tools/skills/cyclone/'],
 'p100-rev1208-contagion':['Level 20: spreads Poison to 5 enemies.','Each Poison spreads to 3 enemies at level 1 and 5 at level 20.','https://vaal.tools/skills/contagion/']
};
const notes=[
 ['Detonate','p100-sk-new-detonate',/triggers traps in a large area/],
 ['Concussive Trap','p100-sk-new-concussive-trap',/Damage and Ignited Ground are unchanged/],
 ['Incinerate','p100-checked-incinerate',/Movement slowdown has been fixed/],

 ['Cobra Lash','p100-sk-new-cobra-lash',/prioritizes enemies without Poison/],
 ['Worldcutter','p100-sk-new-worldcutter',/15% more damage all levels; Blood Enhanced Blood Pools deal 40%/],
 ['Cyclone','p100-sk-new-cyclone',/Base damage is about 28% higher/],
 ['Contagion','p100-rev1208-contagion',/3–5 enemies/],

 ['Fragmentation Rounds','p100-sk-6-fragmentation-rounds',/approximately 10%/],
 ['Galvanic Rounds','p100-sk-3',/approximately 62%/],
 ['Ice Shards','p100-rev1211-ice-shards',/approximately 33%/],
 ['Rapid Shot','p100-sk-18-rapid-shot',/approximately 50%/],
 ['Armour Piercing Rounds','p100-rev1211-armour-piercing-rounds',/approximately 59%/],
 ['Galvanic Shards → Shockburst Shards','p100-sk-4',/approximately 20%/],
 ['Fire Trap','p100-sk-new-fire-trap',/158–398% → 160–449%/],
 ['Multitrap','p100-sup-new-multitrap',/lose one stored cooldown use/],
 ['Living Bomb','p100-checked-living-bomb',/30% more Ignite Magnitude/],
 ['Herald of Plague','sg-5a45db264b0e9df0',/3–5 enemies/],
 ['Refraction I','sg-f1256ae143e16c45',/placed Supported Banner/],
 ['Forge Hammer','p100-sk-sys3-forge-hammer',/Aftershocks from your Molten Fissures.*40% less damage instead of 70% less.*does not affect the main hit/],
 ['Volcanic Fissure','p100-sk-volcanic-fissure',/Aftershocks from your Molten Fissures.*40% less damage instead of 70% less.*does not affect the main hit/],
 ["Weaver's Trap",'p100-sk-new-weaver-s-trap',/cooldown from each trap skill.*close together.*Other multi-trap throws now use one cooldown/],
 ['Rain of Steel','p100-sk-new-rain-of-steel',/default Buried Blade limit is now 12, up from 10.*separate \+5 to Limit/],
 ['Blade Plunge','p100-sk-new-blade-plunge',/default Buried Blade limit is now 12, up from 10/]
];
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(engine==='chromium'&&process.env.GUIDE_NATIVE_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:{})});
try{for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
  const search=p.locator('#search-global');
  async function rowFor(name,id){await p.goto(base+'#page=search-roadmap');await search.fill(name);return p.locator('#page-search-roadmap.active [data-eid="'+id+'"]');}
  // The compact main note is an inline span. An offscreen/skipped inline can
  // report no painted text or a zero client rect in WebKit even after a row scroll.
  // Reveal the actual keyboard-accessible link and sample its visible note together.
  async function paintedNote(row,name,id,position){
   const note=row.locator('.entry-'+position+' [data-published-skill-patch="1.0.1"]');
   const link=note.locator('[data-skill-101-history]');
   await note.waitFor({state:'attached'});
   await row.scrollIntoViewIfNeeded();
   await link.scrollIntoViewIfNeeded();
   await link.focus();
   const state=({name,id,position})=>{
    const query=document.querySelector('#page-search-roadmap.active #search-global')?.value;
    const rows=[...document.querySelectorAll('#page-search-roadmap.active #container-global [data-eid]')].filter(r=>r.dataset.eid===id);
    const notes=rows[0]?.querySelectorAll('.entry-'+position+' [data-published-skill-patch="1.0.1"]')||[];
    const note=notes[0],link=note?.querySelector('a'),text=note?.innerText||'';
    const rects=link?[...link.getClientRects()].map(r=>({height:r.height,width:r.width,top:r.top,bottom:r.bottom})):[],height=visualViewport?.height||innerHeight;
    return {query,rowCount:rows.length,noteCount:notes.length,text,rects,height,focused:link===document.activeElement,
      actualId:link?.id,ok:query===name&&rows.length===1&&notes.length===1&&link?.id==='skill-101-'+position+'-'+id&&link===document.activeElement&&
       rects.some(r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<height)&&!!text.trim()};
   };
   const args={name,id,position};
   // Sampling the link after focus reveals its containing auto-visibility row.
   // Poll only for the actual rendered state, not the expected answer text.
   try{
    const witness=await p.waitForFunction(({args})=>{
     const query=document.querySelector('#page-search-roadmap.active #search-global')?.value;
     const rows=[...document.querySelectorAll('#page-search-roadmap.active #container-global [data-eid]')].filter(r=>r.dataset.eid===args.id);
     const notes=rows[0]?.querySelectorAll('.entry-'+args.position+' [data-published-skill-patch="1.0.1"]')||[];
     const note=notes[0],link=note?.querySelector('a'),text=note?.innerText||'';
     const rects=link?[...link.getClientRects()]:[],height=visualViewport?.height||innerHeight;
     return query===args.name&&rows.length===1&&notes.length===1&&link?.id==='skill-101-'+args.position+'-'+args.id&&
       link===document.activeElement&&rects.some(r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<height)&&text.trim()?text:false;
    },{args});
    a.equal(await note.count(),1,name);
    return {note,text:await witness.jsonValue()};
   }catch(error){
    console.error('Exact skill note paint failure',name,id,position,JSON.stringify(await p.evaluate(state,args)));
    throw error;
   }
  }
  for(const [name,id,effect] of notes){
   const row=await rowFor(name,id),{note,text}=await paintedNote(row,name,id,'main');
   const observedMana=exactCurrentMana[id];
   if(observedMana)a.ok(text.includes('1.0.1 · Level 20: '+observedMana[0]+' Mana (was '+observedMana[1]+').'),name);
   else if(exactTyped[id])a.ok(text.includes('1.0.1 · '+exactTyped[id][0]),name);
   else a.match(text,/1[.]0[.]1 changes in Details/,name);
   a.doesNotMatch(text,effect,name+' closed card stays compact');
   const title=await row.locator('.e-ent').innerText();
   const link=note.locator('[data-skill-101-history]');
   a.equal(await link.getAttribute('href'),'#history-patch-101-24252');
   a.equal(await link.getAttribute('aria-label'),'Read 1.0.1 History for '+name+' (main card)',title);
   a.equal(await link.getAttribute('id'),'skill-101-main-'+id);
   a.equal(await row.locator('.entry-main [data-skill-101-earlier-summary]').count(),0);
   await row.locator('.toggle-label').press('Enter');
   const {note:detail,text:detailText}=await paintedNote(row,name,id,'detail');a.match(detailText,effect,name);
   a.match(detailText,/published notes/);a.match(detailText,/earlier patches/);
   const earlier=row.locator('.entry-detail [data-skill-101-earlier-summary]');
   await earlier.waitFor({state:'attached'});
   a.match(await earlier.textContent(),/^Earlier 1[.]0[.]0 summary: .+/);
   a.equal(await detail.locator('[data-skill-101-history="detail"]').getAttribute('aria-label'),'Read 1.0.1 History for '+name+' (Details)');
   a.equal(await detail.locator('[data-skill-101-history="detail"]').getAttribute('id'),'skill-101-detail-'+id);
   const observation=detail.locator('[data-current-gem-observation="1.0.1"]');
   if(observedMana){
    a.equal(await observation.count(),1);a.ok((await observation.textContent()).includes('Level 20: '+observedMana[0]+' Mana (was '+observedMana[1]+').'),name);
    a.equal(await observation.getByRole('link').getAttribute('href'),observedMana[2],name);
    a.match(await observation.getByRole('link').innerText(),/1[.]0[.]1 community game data/);
   }else a.equal(await observation.count(),0,name+' must not borrow another gem’s observation');
   const typed=detail.locator('[data-current-gem-typed-observation="1.0.1"]');
   if(exactTyped[id]){
    a.equal(await typed.count(),1);
    a.ok((await typed.textContent()).includes(exactTyped[id][1]),name);
    a.equal(await typed.getByRole('link').getAttribute('href'),exactTyped[id][2],name);
    a.match(await typed.getByRole('link').innerText(),/1[.]0[.]1 community game data/);
    a.equal(await observation.count(),0,'typed fact is not a Mana observation');
    a.equal(await row.locator('[data-item-granted-skill-101]').count(),0,'named item observation must not appear on ordinary skills');
   }else a.equal(await typed.count(),0,name+' cannot inherit a different typed observation');
   if(name==='Living Bomb')a.equal(await row.locator('[data-announced-gem-patch="1.0.0c"]').count(),1);
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
  }
  for(const [name,id,text,slug,level] of [
   ['Toxic Residue','p101-sup-new-toxic-residue',/15% more Poison magnitude/,'toxic_residue',3],
   ['Scattered Fragments','p101-sup-new-scattered-fragments',/30% more projectile speed/,'scattered_fragments',5],
  ]){
   const row=await rowFor(name,id),toggle=row.locator('.toggle-label');
   const url='https://vaal.tools/gems/'+slug+'/';
   // These are actual 1.0.1 ledger entries, not earlier-version overlay notes.
   // Reveal each content-visibility:auto card using its existing keyboard control;
   // a locator may be attached and visible before the skipped inline text paints.
   async function supportPaint(position,opener){
    await opener.waitFor();
    await row.scrollIntoViewIfNeeded();
    await opener.scrollIntoViewIfNeeded();
    await opener.focus();
    const args={name,id,position,url};
    try{
     const witness=await p.waitForFunction(({name,id,position,url})=>{
      const query=document.querySelector('#page-search-roadmap.active #search-global')?.value;
      const rows=[...document.querySelectorAll('#page-search-roadmap.active #container-global .entry-row[data-eid]')].filter(r=>r.dataset.eid===id);
      if(query!==name||rows.length!==1)return false;
      const row=rows[0],toggle=row.querySelector('.toggle-label'),section=row.querySelector('.entry-'+position);
      const main=position==='main',control=main?toggle:section?.querySelector('a[href="'+url+'"]');
      const delta=main?section?.querySelector('.e-delta')?.innerText:section?.innerText;
      const rects=control?[...control.getClientRects()]:[],height=visualViewport?.height||innerHeight;
      return toggle?.getAttribute('aria-expanded')===String(!main)&&row.classList.contains('open')===!main&&
       document.activeElement===control&&rects.some(r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<height)&&
       delta?.trim()&&section?.innerText.trim()?section.innerText:false;
     },args);
     return await witness.jsonValue();
    }catch(error){
     console.error('Exact new 1.0.1 support paint failure',name,id,position,await row.evaluate(r=>({
      query:document.querySelector('#search-global')?.value,open:r.classList.contains('open'),
      focus:document.activeElement?.outerHTML?.slice(0,400),main:r.querySelector('.entry-main')?.innerText,detail:r.querySelector('.entry-detail')?.innerText
     })).catch(()=>null));
     throw error;
    }
   }
   const mainText=await supportPaint('main',toggle);
   a.match(mainText,text,name);
   a.match(mainText,name==='Toxic Residue'?/Your and your allies’ projectiles/:/Skills that create fragments/);
   a.equal(await toggle.getAttribute('aria-expanded'),'false');
   await toggle.press('Enter');
   const detail=row.locator('.entry-detail');
   const ref=detail.getByRole('link',{name:/1\.0\.1 community gem data/});
   await ref.waitFor();
   a.equal(await ref.getAttribute('href'),url);
   const detailText=await supportPaint('detail',ref);
   a.match(detailText,text,name);
   a.match(detailText,new RegExp('Level '+level+' Uncut Support Gem'));
   a.match(detailText,/Support requirement: \+5 Dexterity/);
   a.match(detailText,/1\.0\.1 game data/);
   if(name==='Toxic Residue'){
    a.match(detailText,/create poisonous gas clouds/);
    a.match(detailText,/Projectiles fired by you or your allies/);
    a.match(detailText,/Cost multiplier: 120%/);
   }else{
    a.match(detailText,/Supports skills that create fragments/);
    a.match(detailText,/spread over a wider area/);
    a.doesNotMatch(detailText,/Cost multiplier:/,'do not transfer Toxic Residue cost');
   }
   a.equal(await detail.locator('a[href="https://poe2db.tw/us/'+name.replaceAll(' ','_')+'"]').count(),1,'exact corroborating source');
   a.equal(await detail.locator('[data-current-gem-observation]').count(),0,'new support must not inherit level-20 Mana observation');
   a.equal(await detail.locator('[data-current-gem-typed-observation]').count(),0,'new support must not inherit typed observation');
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  const unrelated=await rowFor('Tornado','sg-5c4d7b110c76e093');await unrelated.waitFor();a.equal(await unrelated.locator('[data-published-skill-patch]').count(),0);
  async function roundtrip(position,id='p100-sk-3',name='Galvanic Rounds'){
   const row=await rowFor(name,id);
   if(position==='detail')await row.locator('.toggle-label').press('Enter');
   const link=p.locator('#page-search-roadmap.active #skill-101-'+position+'-'+id);
   // The same content-visibility:auto row paint guard is needed for
   // measuring the origin, not just for reading the main card note.
   await paintedNote(row,name,id,position);
   const selector='#page-search-roadmap.active #skill-101-'+position+'-'+id;
   const visible=sel=>p.waitForFunction(s=>{
    const el=document.querySelector(s),r=el?.getBoundingClientRect();
    const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    const rail=el?.closest('.entry-detail'),header=rail&&getComputedStyle(rail).position==='fixed'?rail.querySelector('.entry-rail-header')?.getBoundingClientRect().bottom||0:0;
    return r&&r.height>0&&r.top>=Math.max(top,header)-1&&r.bottom<=(visualViewport?.height||innerHeight)+1;
   },sel);
   // An actually focused link must be exposed below the sticky chrome before
   // recording scrollY; an immediate focus() may still be settling in WebKit.
   await link.evaluate(el=>{
    const r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    if(r.top<top||r.bottom>(visualViewport?.height||innerHeight))el.scrollIntoView({block:'center',behavior:'instant'});
   });
   await visible(selector);
   const sample=sel=>{
    const el=document.querySelector(sel),r=el?.getBoundingClientRect();
    const chrome=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    return {y:scrollY,top:r?.top,bottom:r?.bottom,chrome,height:visualViewport?.height||innerHeight,scrollHeight:document.documentElement.scrollHeight,focus:document.activeElement?.id,receipt:history.state?.rolloutOrigin?.y,hash:location.hash};
   };
   await p.waitForFunction(s=>{
    const el=document.querySelector(s),r=el?.getBoundingClientRect();
    if(!r||!r.height||document.activeElement!==el)return false;
    const current=[scrollY,r.top,r.bottom,document.documentElement.scrollHeight];
    const prior=window.__skill101OriginPaint;
    window.__skill101OriginPaint={selector:s,current,count:prior?.selector===s&&prior.current.every((n,i)=>Math.abs(n-current[i])<=1)?prior.count+1:1};
    return window.__skill101OriginPaint.count>=3;
   },selector,{polling:'raf'});
   const before=await p.evaluate(sample,selector),start=before.y;
   a.equal(before.focus,'skill-101-'+position+'-'+id);
   await p.keyboard.press('Enter');
   await p.waitForFunction(()=>location.hash==='#history-patch-101-24252'&&document.activeElement.id==='history-patch-101-24252'&&document.activeElement.closest('#page-p100.active'));
   await visible('#page-p100.active #history-patch-101-24252');
   a.equal(await p.locator('#page-p100.active [data-published-skill-patch]').count(),0);
   a.equal(await p.locator('#page-p100.active [data-current-gem-observation]').count(),0);
   a.equal(await p.locator('#page-p100.active [data-current-gem-typed-observation]').count(),0);
   await p.goBack();
   await p.waitForFunction(id=>location.hash==='#page=search-roadmap'&&document.activeElement.id===id,'skill-101-'+position+'-'+id);
   a.equal(await search.inputValue(),name);
   await visible(selector);
   if(position==='main'){
    // Give the existing guarded restoration (native Back, rAF and 75/180ms
    // corrections) the same bounded readiness opportunity as focus/paint.
    try{
     await p.waitForFunction(({selector,start})=>document.activeElement===document.querySelector(selector)&&Math.abs(scrollY-start)<=96,{selector,start});
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const after=await p.evaluate(sample,selector);
     a.ok(Math.abs(after.y-start)<=96,'main card scroll restored near exact origin');
    }catch(error){
     console.error('Exact skill History Back geometry',JSON.stringify({engine,width,position,before,after:await p.evaluate(sample,selector)}));
     throw error;
    }
   }else a.equal(await row.locator('.toggle-label').getAttribute('aria-expanded'),'true');
  }
  await roundtrip('main');await roundtrip('detail');
  await roundtrip('main','p100-sk-new-cobra-lash','Cobra Lash');await roundtrip('detail','p100-sk-new-cobra-lash','Cobra Lash');
  console.log('PASS',engine,width,'exact published changes, retained earlier summaries and older patch note, unrelated and history negatives');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
