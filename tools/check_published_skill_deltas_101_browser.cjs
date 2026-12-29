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
  // Current published changes are real searchable patch rows, not full gem profiles.
  const currentDeltas=[["p101-index-sk-fragmentation-rounds","Fragmentation Rounds","Mana cost reduced by approximately 10%.","Mana cost reduced by approximately 10%.","p100-sk-6-fragmentation-rounds"],["p101-index-sk-ice-shards","Ice Shards","Mana cost reduced by approximately 33%.","Mana cost reduced by approximately 33%.","p100-rev1211-ice-shards"],["p101-index-sk-rapid-shot","Rapid Shot","Mana cost reduced by approximately 50%.","Mana cost reduced by approximately 50%.","p100-sk-18-rapid-shot"],["p101-index-sk-galvanic-rounds","Galvanic Rounds","Mana cost reduced by approximately 62%.","Mana cost reduced by approximately 62%.","p100-sk-3"],["p101-index-sk-armour-piercing-rounds","Armour Piercing Rounds","Mana cost reduced by approximately 59%.","Mana cost reduced by approximately 59%.","p100-rev1211-armour-piercing-rounds"],["p101-index-sk-shockburst-shards","Shockburst Shards","Mana cost reduced by approximately 20%.","Mana cost reduced by approximately 20%.","p100-sk-4"],["p101-index-sk-fire-trap","Fire Trap","At gem levels 5–20, Attack Damage 158–398% → 160–449%.","Higher attack damage at the published gem levels 5 and 20.","p100-sk-new-fire-trap"],["p101-index-active-trap-limit","Active Trap limit","Default active trap limit 5 → 7.","You can have two more traps active by default. This is not extra stored cooldown uses.",null]];
  const latestManaExamples={
   'p101-index-sk-fragmentation-rounds':[42,47,'fragmentation_rounds'],
   'p101-index-sk-ice-shards':[6,9,'ice_shards'],
   'p101-index-sk-rapid-shot':[5,10,'rapid_shot'],
   'p101-index-sk-galvanic-rounds':[7,18,'galvanic_rounds'],
   'p101-index-sk-armour-piercing-rounds':[7,17,'armour_piercing_rounds'],
  };
  for(const [id,name,delta,detail,oldId] of currentDeltas){
   await p.goto(base+'#page=search-roadmap');await search.fill(name+' 1.0.1');
   const matches=p.locator('#page-search-roadmap.active #container-global .entry-row[data-eid]');
   const exact=p.locator('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
   await exact.locator('.toggle-label').waitFor();
   // The current exact row may be outside the painted viewport after a prior detail.
   // Use the real row/opener and require its rendered text before the existing assertions.
   await exact.scrollIntoViewIfNeeded();await exact.locator('.toggle-label').focus();
   await p.waitForFunction(({id,name,delta})=>{
    const row=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
    const entity=row?.querySelector('.e-ent'),tag=entity?.querySelector('.source-tag'),opener=row?.querySelector('.toggle-label');
    return opener&&document.activeElement===opener&&entity?.innerText.includes(name)&&tag?.innerText==='Patch record'&&row.querySelector('.e-delta')?.innerText.includes(delta);
   },{id,name,delta});
   a.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.dataset.eid)),[id]);
   a.equal(await p.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
   a.match(await exact.locator('.e-ent').innerText(),/Patch record/);
   a.deepEqual(await p.locator('#page-search-roadmap.active #container-global .patch-header .ver-pill').allTextContents(),['1.0.1']);
   a.ok((await exact.locator('.e-delta').innerText()).includes(delta));
   const mana=latestManaExamples[id];
   const mainMana=exact.locator('[data-current-patch-mana-101="main"]');
   const exactManaText=mana?'Level 20 projectile Mana cost: '+mana[0]+' (was '+mana[1]+').':'';
   if(mana){a.equal(await mainMana.count(),1);a.equal(await mainMana.innerText(),'Community data · '+exactManaText);a.equal(await mainMana.isVisible(),true);}
   else a.equal(await mainMana.count(),0);
   await exact.locator('.toggle-label').press('Enter');
   await p.waitForFunction(id=>document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"] .toggle-label')?.getAttribute('aria-expanded')==='true',id);
   const detailPane=exact.locator('.entry-detail');
   a.ok((await detailPane.innerText()).includes(detail));
   const cite=detailPane.locator('.source-line a').filter({hasText:'Source for this change ↗'});
   await cite.waitFor();a.equal(await cite.count(),1);a.equal(await cite.getAttribute('href'),'https://pathofexile2.com/community/post/24252');
   a.equal(await cite.getAttribute('target'),'_blank');a.equal(await cite.getAttribute('rel'),'noopener');
   const detailMana=detailPane.locator('[data-current-patch-mana-101="detail"]');
   if(mana){
    a.equal(await detailMana.count(),1);a.equal(await detailMana.isVisible(),true);a.equal(await detailMana.locator('strong').innerText(),exactManaText);
    const source=detailMana.getByRole('link',{name:'1.0.1 community game data ↗',exact:true});
    a.equal(await source.getAttribute('href'),'https://vaal.tools/skills/'+mana[2]+'/');
    a.equal(await source.getAttribute('target'),'_blank');a.equal(await source.getAttribute('rel'),'noopener noreferrer');
   }else a.equal(await detailMana.count(),0);
   a.equal(await exact.locator('[data-gem-id],[data-client-build],[data-reviewed-properties],[data-published-skill-patch],[data-current-gem-observation],[data-current-gem-typed-observation]').count(),0);
   await search.fill(name+' 1.0.0');
   if(oldId)await p.locator('#page-search-roadmap.active #container-global [data-eid="'+oldId+'"]').waitFor();
   else await p.waitForFunction(()=>document.querySelector('#count-global')?.textContent==='0 matches');
   a.equal(await exact.count(),0);
   a.equal(await matches.evaluateAll(nodes=>nodes.every(n=>!n.dataset.eid.startsWith('p101-'))),true);
   a.equal(await matches.locator('[data-current-patch-mana-101]').count(),0,'older rows must not inherit current patch companion');
   if(!oldId)a.equal(await matches.count(),0);
  }
  // Every remaining canonical current row is searchable by the exact named entity.
  // Group members may legitimately match multiple changes; retain the explicit ID.
  const remainingCurrentDeltas=[["p101-index-sk-cyclone","Cyclone","Skills","BUFF","Minimum channel and post-channel action delay significantly shorter; approximately 28% more base damage at all levels.","You can stop spinning and act sooner.","p100-sk-new-cyclone",[]],["p101-index-sk-herald-of-plague","Herald of Plague","Skills","BUFF","Poison on enemies you kill spreads to 3–5 enemies at gem levels 8–20 (was 1).","More nearby enemies can be poisoned when you kill a poisoned enemy.",null,[]],["p101-index-sk-contagion","Contagion","Skills","BUFF","Poison spreads to 3–5 enemies at gem levels 1–20 (was 1).","Poison spreads to more enemies.","p100-rev1208-contagion",[]],["p101-index-sk-concussive-trap","Concussive Trap","Skills","REWORK","Ignited-target cone replaced by explosive projectiles; same damage and Ignited Ground, with explosion at the target location.","Ignite the target first to get the explosive projectile payoff.","p100-sk-new-concussive-trap",[]],["p101-index-sk-contingency-plan","Contingency Plan","Skills","BUFF","Additional traps thrown +1 → +2.","Additional traps thrown +1 → +2.","p100-sk-new-contingency-plan",[]],["p101-index-sk-cluster-trap","Cluster Trap","Skills","BUFF","Bomb projectiles can be detonated immediately.","No need to wait for the former detonation window.","p100-sk-new-cluster-trap",[]],["p101-index-sk-freezing-trap","Freezing Trap","Skills","BUFF","Creates an additional Ice Fragment per additional Impale extracted by the hit.","Creates an additional Ice Fragment per additional Impale extracted by the hit.","p100-sk-new-freezing-trap",[]],["p101-index-sk-poison-trap","Poison Trap","Skills","BUFF","Gas Explosion inflicts 100% more Flammability Magnitude.","The gas explosion adds more Flammability, which helps Ignite chance rather than Ignite damage.","p100-sk-new-poison-trap",[]],["p101-index-sk-detonate","Detonate","Skills","REWORK","Now Spell; triggers traps within a large radius of target location instead of every trap.","Aim near the traps you want to trigger; it no longer activates every trap everywhere.","p100-sk-new-detonate",[]],["p101-index-sk-cobra-lash","Cobra Lash","Skills","REWORK","Spreads regular Poison from first poisoned target, instead of removing it or inflicting necrotic Poison. Chains on hitting a poisoned target, not from Stealth. Prioritizes non-poisoned targets after the first poisoned hit.","Poison an enemy first, then use Cobra Lash to spread the poison to others.","p100-sk-new-cobra-lash",[]],["p101-index-sk-blade-vortex","Blade Vortex","Skills","BUFF","Channel movement penalty 70% → 35%; blades last one extra hit at all levels and disintegrate 85% slower vs Normal/Magic enemies (was 65% slower).","You can move more freely while channelling and blades last longer against weaker enemies.","p100-sk-new-blade-vortex",[]],["p101-index-sk-shadow-extraction","Shadow Extraction","Skills","BUFF","Backstab Attack Damage at gem levels 7–20: 147–281% → 197–374%.","Backstabs hit harder at the published gem levels 7 and 20.","p100-sk-new-shadow-extraction",[]],["p101-index-sk-intimidate","Intimidate","Skills","BUFF","Shockwaves 70% more → 100% more Stun Buildup; 7 shockwaves at level 20, previously 5 all levels.","More stun buildup and more shockwaves at gem level 20.","p100-sk-new-intimidate",[]],["p101-index-sk-worldcutter","Worldcutter","Skills","BUFF","15% more damage all levels; Blood Enhanced Blood Pools deal 40% more damage all levels.","Worldcutter and its Blood Enhanced pool payoff hit harder.","p100-sk-new-worldcutter",[]],["p101-index-sk-sword-slash","Sword Slash","Skills","BUFF","Sand Disk damage effectiveness unchanged at level 1; level 20 78% → 91%.","At level 20 the Sand Disk component is stronger, not every sword attack.",null,[]],["p101-index-sk-living-bomb","Living Bomb","Skills","MIXED","Quality grants 30% more Ignite Magnitude instead of 20% more Flammability Magnitude.","Quality now helps Ignite damage rather than Ignite application chance.","p100-checked-living-bomb",[]],["p101-index-sup-streamlined-rounds","Streamlined Rounds","Support Gems","BUFF","Mana cost multiplier removed (was 120%).","This support no longer increases Mana cost through its former multiplier.","p100-support-review-streamlined-rounds",[]],["p101-index-sup-multitrap","Multitrap","Support Gems","MIXED","Additional traps +1 → +2; damage penalty 30% less → 20% less; new −1 cooldown count.","More traps and less damage penalty, but one fewer stored cooldown; a supported skill can become unusable with no cooldowns left.","p100-sup-new-multitrap",[]],["p101-index-crossbow-passive-reload","Crossbow passive reload","Core Mechanics & Tree","REWORK","Ammo skill icons show passive reload progress.","Check the ammo icon to see when the inactive ammo has reloaded.",null,[]],["p101-index-molten-fissure-aftershocks","Molten Fissure Aftershocks","Core Mechanics & Tree","BUFF","Aftershocks for skills that create Molten Fissures deal 40% less damage, down from 70% less.","Fissure Aftershocks hit harder. This is not a blanket buff to all Aftershocks.",null,[]],["p101-index-ancestral-boost-placement","Ancestral Boost","Core Mechanics & Tree","REWORK","Spirits use Echoing Strikes placement behaviour.","Spirits should be less likely to appear where they cannot hit enemies.","p100-sk-sys4",[]],["p101-index-trap-throw-cooldown","Multiple Trap throws","Core Mechanics & Tree","REWORK","Throwing multiple traps at once consumes one cooldown rather than one per trap; arc spread with minimum landing separation. Weaver’s Trap excluded.","Extra traps in a single throw now cost one cooldown, but spread out. Weaver’s Trap still uses each trap skill’s cooldown and throws them clustered.",null,[]],["p101-index-trap-rearm-sequence","Rearmed Traps","Core Mechanics & Tree","REWORK","Rearmed traps explode immediately when triggered instead of entering a concurrent sequence. Izaro’s Prototype rearm is excluded.","Your rearmed traps can detonate immediately; the Izaro exception stays separate.",null,[]],["p101-index-buried-blades-limit","Buried Blades","Core Mechanics & Tree","BUFF","Default limit 10 → 12.","You can have two more buried blades by default.",null,[]],["p101-index-fix-swarm-support","Azmerian Swarm and Ravenous Swarm","Skills","REWORK","Support gems now count both as undamageable minions.","Support gems now count both as undamageable minions.",null,["Azmerian Swarm","Ravenous Swarm"]],["p101-index-fix-archon-stealth","Archon of Chayula","Skills","REWORK","Tornadoes from an Archon cast before entering Stealth no longer break it.","Tornadoes cast before Stealth no longer break Stealth.",null,[]],["p101-index-fix-echo-boost","Echoing Strikes and Ancestral Boost","Skills","REWORK","No longer waste the empowerment on a skill that cannot be echoed.","The empowerment is no longer wasted on a skill that cannot be echoed.",null,["Echoing Strikes","Ancestral Boost"]],["p101-index-fix-incinerate","Incinerate","Skills","REWORK","Movement penalty corrected; exact value not published.","The movement penalty was corrected.","p100-checked-incinerate",[]],["p101-index-fix-maligaro-extraction","Maligaro’s Extraction","Skills","REWORK","Display fix only: level 1 shown on passive screen was a display bug only.","The passive screen was showing the wrong information, not a change to skill levels.",null,[]],["p101-index-fix-viper-bite","Viper’s Bite","Skills","REWORK","Description fix only: quality bonus no longer appears in Strike tab where it had no effect.","Only the description changed; the quality bonus had no effect in the Strike tab.","p100-sk-new-viper-s-bite",[]],["p101-index-fix-molten-fissure-cadence","Cataclysm","Skills","REWORK","Molten Fissures no longer aftershock more often than once per 4 seconds due to this bug.","The bug allowing more frequent aftershocks has been fixed.",null,[]],["p101-index-fix-feral-shapeshift","Feral weapon damage","Skills","REWORK","Feral weapon damage now counts with a non-martial offhand.","Feral weapon damage now counts with a non-martial offhand.",null,[]],["p101-index-fix-spell-totem","Spell Totem","Skills","REWORK","Can use Flameblast and correctly consumes Power Charges.","Spell Totem can use Flameblast and consumes Power Charges correctly.","p100-sk-spell-totem",[]],["p101-index-fix-accelerated-growth","Accelerated Growth","Skills","REWORK","Skill granted by modifiers uses its own stats instead of Malignant Growth’s.","The skill granted by modifiers uses its own stats, not Malignant Growth’s.",null,[]],["p101-index-fix-ice-fragments","Ice Fragments","Skills","REWORK","Range bug fixed; some compensatory spread adjustments were made to preserve previous behaviour.","Ice Fragment range was fixed, with adjusted spread to preserve earlier behaviour.",null,[]],["p101-index-fix-triggered-movement","Triggered skills","Skills","REWORK","Triggering specific skills no longer removes the movement penalty of an ongoing skill.","Triggering those skills no longer cancels the ongoing skill’s movement penalty.",null,[]],["p101-index-fix-wolf-pack","Wolf Pack","Skills","REWORK","Toggle-off bug fixed when another Pack Companion skill is active.","Wolf Pack can now be toggled off when another Pack Companion skill is active.",null,[]],["p101-index-fix-banner-descriptions","Refraction I/II and Subjugation","Support Gems","REWORK","Description fix only: effects require a placed Supported Banner.","The description now makes clear that these effects require a placed Supported Banner.",null,["Refraction I","Refraction II","Subjugation"]]];
  await p.goto(base+'#page=search-roadmap');
  for(const [id,name,cat,verdict,delta,detail,oldId,otherNames] of remainingCurrentDeltas){
   const matches=p.locator('#page-search-roadmap.active #container-global .entry-row[data-eid]');
   const exact=p.locator('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
   await search.fill(name+' 1.0.1');await exact.locator('.toggle-label').waitFor();
   await exact.scrollIntoViewIfNeeded();await exact.locator('.toggle-label').focus();
   if(id==='p101-index-sk-detonate'){
    // Current Long Fuse supports really match Detonate; they are not patch rows.
    a.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.dataset.eid)),['cs101-long-fuse-i','cs101-long-fuse-ii','p101-index-sk-detonate','p101-index-sk-cluster-trap','p101-index-trap-rearm-sequence']);
    a.equal(await p.locator('#count-global').innerText(),'Showing 1–5 of 5 matches');
    const roster=p.locator('#page-search-roadmap.active #container-global [data-current-support-roster-heading]');
    a.equal(await roster.count(),1);
    a.equal(await roster.innerText(),'Support examples · 1.0.1');
    const supportBlock=roster.locator('xpath=ancestor::section[1]');
    a.deepEqual(await supportBlock.locator('.entry-row').evaluateAll(nodes=>nodes.map(n=>n.dataset.eid)),['cs101-long-fuse-i','cs101-long-fuse-ii']);
   }else if(id==='p101-index-fix-archon-stealth'){
    // A patch change and the exact current Ascendancy point are distinct records.
    a.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.dataset.eid)),[id,'point-34567']);
    a.equal(await p.locator('#count-global').innerText(),'Showing 1–2 of 2 matches');
    const point=p.locator('#page-search-roadmap.active #container-global [data-eid="point-34567"]');
    a.equal(await point.locator('.source-tag').innerText(),'Monk · Acolyte of Chayula · #34567');
    a.equal(await point.getByRole('link',{name:'View Archon of Chayula · Acolyte of Chayula · #34567',exact:true}).getAttribute('href'),'#passive-node-101=34567');
    a.equal(await point.locator('xpath=ancestor::section[1]').locator('.patch-header h3').innerText(),'Ascendancy points · GGG 1.0.1 tree export');
   }else a.ok(await matches.evaluateAll(nodes=>nodes.every(n=>n.dataset.eid.startsWith('p101-'))),id);
   a.match(await exact.locator('.e-ent').innerText(),/Patch record/);
   a.deepEqual(await p.locator('#page-search-roadmap.active #container-global .patch-header .ver-pill').allTextContents(),['1.0.1']);
   a.ok((await exact.locator('.e-delta').innerText()).includes(delta),id);
   a.equal(await exact.locator('.toggle-label').getAttribute('aria-expanded'),'false');
   await exact.locator('.toggle-label').press('Enter');
   a.equal(await exact.locator('.toggle-label').getAttribute('aria-expanded'),'true');
   const detailPane=exact.locator('.entry-detail');
   const copy=await detailPane.evaluate(el=>{const node=el.cloneNode(true);for(const arrow of node.querySelectorAll('.entity-inline > span[aria-hidden="true"]')){const prev=arrow.previousSibling;if(prev?.nodeType===3&&prev.textContent.endsWith(' '))prev.textContent=prev.textContent.slice(0,-1);arrow.remove();}return node.textContent.replace(/\s+/g,' ').trim();});
   a.ok(copy.includes(detail),id);
   if(id==='p101-index-sk-contingency-plan'||id==='p101-index-sk-freezing-trap'){
    a.equal(detail,delta,id+' exact patch wording is preserved');
    a.equal(await detailPane.locator('.plain-take').count(),1,id);
    a.equal(copy.split(delta).length,2,id+' one exact change in open details');
    a.doesNotMatch(copy,/Throw one more extra trap than before\.|Extract additional Impales to create more Ice Fragments\./);
   }
   const cite=detailPane.locator('.source-line a').filter({hasText:'Source for this change ↗'});
   await cite.waitFor();a.equal(await cite.count(),1);a.equal(await cite.getAttribute('href'),'https://pathofexile2.com/community/post/24252');
   a.equal(await cite.getAttribute('target'),'_blank');a.equal(await cite.getAttribute('rel'),'noopener');
   a.equal(await exact.locator('[data-gem-id],[data-client-build],[data-reviewed-properties],[data-published-skill-patch],[data-current-gem-observation],[data-current-gem-typed-observation]').count(),0,id);
   a.equal(await exact.locator('[data-current-patch-mana-101]').count(),0,id);
   // A selected Search rail with an actual parent visit closes via native
   // history.back(), not the synchronous inline disclosure path. Observe
   // its committed parent, exact original list and visible focused opener.
   const closeSnapshot=id=>{
    const view=document.querySelector('#page-search-roadmap.active'),row=view?.querySelector('[data-eid="'+id+'"]'),opener=row?.querySelector('.toggle-label');
    const marker=history.state?.globalSearchVisit,rect=opener?.getBoundingClientRect();
    return {id,hash:location.hash,key:marker?.key??null,parent:marker?.parent??null,rail:!!row?.hasAttribute('data-entry-rail'),selected:!!row?.classList.contains('entry-rail-selected'),open:!!row?.classList.contains('open'),aria:opener?.getAttribute('aria-expanded')??null,
     values:['search-global','cat-global','source-global'].map(k=>document.getElementById(k)?.value??null),
     verdict:view?.querySelector('[data-vgroup="global"] button.chip.active')?.dataset.v??null,
     rows:[...view?.querySelectorAll('#container-global .entry-row[data-eid]')||[]].map(el=>el.dataset.eid),
     count:view?.querySelector('#count-global')?.textContent??null,
     focus:document.activeElement===opener,active:document.activeElement?.closest('[data-eid]')?.dataset.eid??null,
     visible:!!rect&&rect.width>0&&rect.height>0&&rect.top>=0&&rect.bottom<=(visualViewport?.height||innerHeight)+1&&opener.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)),
     rect:rect?.toJSON()??null};
   };
   const beforeClose=await p.evaluate(closeSnapshot,id);
   const pairedRail=beforeClose.hash==='#page=search-roadmap'&&beforeClose.rail&&beforeClose.selected&&beforeClose.open&&beforeClose.aria==='true'&&typeof beforeClose.parent==='string'&&beforeClose.parent.length>0;
   try{
    if(await exact.locator('.entry-rail-close').count())await exact.locator('.entry-rail-close').press('Enter');
    else await exact.locator('.toggle-label').press('Enter');
    if(pairedRail){
     await p.waitForFunction(before=>{
      const view=document.querySelector('#page-search-roadmap.active'),row=view?.querySelector('[data-eid="'+before.id+'"]'),opener=row?.querySelector('.toggle-label');
      if(!opener||location.hash!==before.hash||history.state?.globalSearchVisit?.key!==before.parent||history.state?.globalSearchVisit?.parent||
         opener.getAttribute('aria-expanded')!=='false'||row.classList.contains('open')||row.classList.contains('entry-rail-selected')||document.activeElement!==opener)return false;
      const values=['search-global','cat-global','source-global'].map(k=>document.getElementById(k)?.value??null),verdict=view.querySelector('[data-vgroup="global"] button.chip.active')?.dataset.v??null;
      const rows=[...view.querySelectorAll('#container-global .entry-row[data-eid]')].map(el=>el.dataset.eid);
      const rect=opener.getBoundingClientRect();
      return JSON.stringify(values)===JSON.stringify(before.values)&&verdict===before.verdict&&JSON.stringify(rows)===JSON.stringify(before.rows)&&
       view.querySelector('#count-global')?.textContent===before.count&&rect.width>0&&rect.height>0&&rect.top>=0&&rect.bottom<=(visualViewport?.height||innerHeight)+1&&
       opener.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
     },beforeClose);
    }
    a.equal(await exact.locator('.toggle-label').getAttribute('aria-expanded'),'false');
   }catch(error){
    try{console.error('Native current patch Close failure evidence',JSON.stringify({id,pairedRail,before:beforeClose,after:await p.evaluate(closeSnapshot,id)}));}
    catch(diagError){console.error('Native current patch Close diagnostic unavailable',String(diagError));}
    throw error;
   }
   for(const q of otherNames){
    await search.fill(q+' 1.0.1');await exact.locator('.toggle-label').waitFor();
    a.ok(await matches.evaluateAll(nodes=>nodes.every(n=>n.dataset.eid.startsWith('p101-'))),q);
   }
   if(id==='p101-index-fix-archon-stealth'){
    await search.fill(name+' 1.0.0');
    const point=p.locator('#page-search-roadmap.active #container-global [data-eid="point-34567"]');
    const oldLink=point.getByRole('link',{name:'View Archon of Chayula · Acolyte of Chayula · #34567',exact:true});
    await p.waitForFunction(()=>document.querySelector('#container-global [data-eid="point-34567"] a[href="#passive-node=34567"]'));
    a.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.dataset.eid)),['point-34567']);
    a.equal(await p.locator('#count-global').innerText(),'Showing 1–1 of 1 matches');
    a.equal(await oldLink.getAttribute('href'),'#passive-node=34567');
    a.equal(await point.locator('xpath=ancestor::section[1]').locator('.patch-header h3').innerText(),'Ascendancy points · GGG archived 1.0 preview');
    a.equal(await exact.count(),0);
    a.equal(await p.locator('#container-global .patch-header .ver-pill').count(),0);
   }
   if(oldId){
    await search.fill(name+' 1.0.0');
    await p.locator('#page-search-roadmap.active #container-global [data-eid="'+oldId+'"]').waitFor();
    a.equal(await exact.count(),0);a.ok(await matches.evaluateAll(nodes=>nodes.every(n=>!n.dataset.eid.startsWith('p101-'))),id);
    a.deepEqual(await p.locator('#page-search-roadmap.active #container-global .patch-header .ver-pill').allTextContents(),['1.0.0']);
   }
  }
  // The single grouped patch-description row may accompany real old ranks,
  // but must never fabricate a numbered Subjugation or rank III+ Refraction.
  const bannerRankCases=[["Refraction I",["p101-index-fix-banner-descriptions","sg-f1256ae143e16c45","p050-sup-1-refraction-i"]],["Refraction II",["p101-index-fix-banner-descriptions","sg-1ecd5433d672e822","p050-sup-1-refraction-ii"]],["Refraction 1",["p101-index-fix-banner-descriptions","sg-f1256ae143e16c45","p050-sup-1-refraction-i"]],["Refraction 2",["p101-index-fix-banner-descriptions","sg-1ecd5433d672e822","p050-sup-1-refraction-ii"]],["1 Refraction",["p101-index-fix-banner-descriptions","sg-f1256ae143e16c45","p050-sup-1-refraction-i"]],["II Refraction",["p101-index-fix-banner-descriptions","sg-1ecd5433d672e822","p050-sup-1-refraction-ii"]],["Refraction 1 1.0.1",["p101-index-fix-banner-descriptions"]],["Refraction 2 1.0.1",["p101-index-fix-banner-descriptions"]],["Refraction I 1.0.0",["sg-f1256ae143e16c45"]],["Refraction II 1.0.0",["sg-1ecd5433d672e822"]],["Refraction I 0.5.0",["p050-sup-1-refraction-i"]],["Refraction II 0.5.0",["p050-sup-1-refraction-ii"]],["Refraction III",["p100-support-review-subjugation"]],["Refraction 3",["p100-support-review-subjugation"]],["Refraction III 1.0.0",["p100-support-review-subjugation"]],["Refraction III 1.0.1",[]],["Refraction 3 1.0.1",[]],["Subjugation",["p101-index-fix-banner-descriptions","p100-support-review-subjugation"]],["Subjugation 1.0.0",["p100-support-review-subjugation"]],["Subjugation I 1.0.1",[]],["Subjugation II 1.0.1",[]],["Subjugation 1 1.0.1",[]],["2 Subjugation 1.0.1",[]],["II Subjugation 1.0.1",[]],["Subjugation II",["p100-support-review-subjugation"]],["Refraction I/II and Subjugation 1.0.1",["p101-index-fix-banner-descriptions"]]];
  const bannerMatches=p.locator('#page-search-roadmap.active #container-global .entry-row[data-eid]');
  for(const [query,expected] of bannerRankCases){
   await search.fill(query);
   await p.waitForFunction(({query,expected})=>document.querySelector('#page-search-roadmap.active #search-global')?.value===query&&JSON.stringify([...document.querySelectorAll('#page-search-roadmap.active #container-global .entry-row[data-eid]')].map(r=>r.dataset.eid))===JSON.stringify(expected),{query,expected});
   a.deepEqual(await bannerMatches.evaluateAll(nodes=>nodes.map(n=>n.dataset.eid)),expected,query);
   a.equal(await p.locator('#count-global').innerText(),expected.length?'Showing 1–'+expected.length+' of '+expected.length+' matches':'0 matches',query);
  }
  console.log('PASS',engine,width,'exact published changes, retained earlier summaries and older patch note, unrelated and history negatives');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
