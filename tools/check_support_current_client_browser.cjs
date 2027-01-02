const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(10000);
  const responses=[];
  const isShard=u=>u.includes('/data/client-numerics/');
  // Ignore unrelated remote art/video; the tested site and its real shards are never mocked.
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  p.on('response',r=>{if(isShard(r.url()))responses.push([r.url(),r.status()]);});
  async function row(id){
   await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
   const r=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await r.waitFor();
   return r;
  }
  async function open(r,build){
   const d=r.locator('details[data-client-build="'+build+'"]');
   await d.locator('summary').press('Enter');
   await d.locator('[data-client-content] ul li').first().waitFor();
   return d;
  }
  let r=await row('p100-rev1210-sin-s-lament');
  assert.equal(responses.length,0,'no client shard before disclosure');
  const sin=await open(r,'1.0.0.2');
  assert.match(await sin.innerText(),/40–60 added Cold Damage after forking.*Frozen enemy/s);
  assert.match(await sin.getByRole('link',{name:'English gem descriptions'}).getAttribute('href'),/1\.0\.0\.2\/Bundles2\/Folders\/data\/25\/statdescriptions\.bundle\.bin$/);
  r=await row('p100-sup-3');
  const current=await open(r,'1.0.0.2');
  const historical=await open(r,'0.5.5.10');
  assert.match(await current.innerText(),/extra Physical Damage.*50% less Elemental Damage/s);
  assert.match(await historical.innerText(),/not from 1\.0.*25% more Physical damage; they deal no Chaos or Elemental damage/s);
  assert.match(await historical.getByRole('link',{name:'Numerical data'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skills\.json$/);
  r=await row('p100-sup-new-blood-reave');
  const stored=await open(r,'1.0.0.2');
  assert.match(await stored.innerText(),/120% is the multiplier stored.*not a flat resource cost or the amount your build pays/s);
  assert.match(await stored.getByRole('link',{name:'Per-level costs'}).getAttribute('href'),/32\/balance\.datc64\.bundle\.bin$/);
  assert.equal(await r.locator('.gem-number-drawer').count(),0,'stored multiplier must not enter official patch profile');
  const before=responses.length;
  r=await row('p100-sup-2-dreamer-s-toll');
  assert.equal(await r.locator('details[data-client-build="1.0.0.2"]').count(),1,'the exact linked Bell scope is separate and lazy');
  assert.equal(responses.length,before);
  assert.ok(responses.some(([url])=>url.includes('/0.5.5.10-'))&&responses.some(([url])=>url.includes('/1.0.0.2-')));
  assert.ok(responses.every(([url,status])=>/\.[a-f0-9]{64}\.json$/.test(url)&&status===200),JSON.stringify(responses));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS',engine,width,'current Sin’s Lament; split Brutality I; Blood Reave multiplier only; linked Dreamer’s Knell scope lazy; all immutable shards HTTP 200');
  await p.close();
  const roster=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  let operation='initial Search';
  try{
   roster.setDefaultTimeout(10000);
   await roster.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const errors=[];roster.on('pageerror',e=>errors.push(e.message));
   await roster.goto(base+'#page=search-roadmap');
   const q=roster.locator('#search-global'),scope=roster.locator('#source-global'),cat=roster.locator('#cat-global');
   await q.waitFor();
   const activeRows='#page-search-roadmap.active #container-global';
   async function paintedHeader(id,query){
    const row=roster.locator(activeRows+' [data-eid="'+id+'"]');
    await row.waitFor();
    await row.scrollIntoViewIfNeeded();
    const header=row.locator('.entry-main');
    await header.scrollIntoViewIfNeeded();
    // content-visibility:auto can give a row a box before its descendants paint.
    // Poll the actual connected rendered header, not textContent or an async Promise.
    const ready=await roster.waitForFunction(({id,query})=>{
     const page=document.querySelector('#page-search-roadmap.active');
     if(location.hash!=='#page=search-roadmap'||page?.querySelector('#search-global')?.value!==query)return false;
     const rows=[...page.querySelectorAll('#container-global [data-eid]')].filter(el=>el.dataset.eid===id);
     if(rows.length!==1)return false;
     const row=rows[0],main=row.querySelector('.entry-main'),badge=main?.querySelector('.badge');
     const r=main?.getBoundingClientRect();
     const text=main?.innerText;
     return main?.isConnected&&main.getClientRects().length>0&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&
      badge?.innerText==='CURRENT DATA'&&/From 1.0.1 game data.*CURRENT DATA/s.test(text)?{text,count:rows.length}:false;
    },{id,query});
    try{
     const witness=await ready.jsonValue();
     assert.equal(witness.count,1);
     assert.match(witness.text,/From 1.0.1 game data.*CURRENT DATA/s);
    }finally{await ready.dispose();}
    return row;
   }
   async function paintedDetail(id,query,hash,pattern){
    const row=roster.locator(activeRows+' [data-eid="'+id+'"]');
    const detail=row.locator('[data-current-support-roster-detail="1.0.1"]');
    await detail.waitFor();
    await detail.scrollIntoViewIfNeeded();
    const ready=await roster.waitForFunction(({id,query,hash,source,flags})=>{
     const page=document.querySelector('#page-search-roadmap.active');
     if(location.hash!==hash||page?.querySelector('#search-global')?.value!==query)return false;
     const rows=[...page.querySelectorAll('#container-global [data-eid]')].filter(el=>el.dataset.eid===id);
     if(rows.length!==1||rows[0].querySelector('.toggle-label')?.getAttribute('aria-expanded')!=='true')return false;
     const detail=rows[0].querySelector('[data-current-support-roster-detail="1.0.1"]');
     const r=detail?.getBoundingClientRect(),text=detail?.innerText;
     return detail?.isConnected&&detail.getClientRects().length>0&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&
      new RegExp(source,flags).test(text)?{text}:false;
    },{id,query,hash,source:pattern.source,flags:pattern.flags});
    try{return (await ready.jsonValue()).text;}finally{await ready.dispose();}
   }
   const coverage=roster.locator('#global-coverage-details'),coverageTitle=coverage.locator(':scope > summary'),scopeStats=coverage.locator('#global-scope-copy');
   const readCoverage=async()=>{
    assert.equal(await coverage.evaluate(e=>e.open),false);assert.equal(await scopeStats.isVisible(),false);
    await coverageTitle.press('Enter');assert.ok(await scopeStats.isVisible());
    const text=await scopeStats.innerText();
    await coverageTitle.press('Space');assert.equal(await coverage.evaluate(e=>e.open),false);
    return text;
   };
   const patchCounts=(await readCoverage()).match(/(\d+) patch records total · (\d+) documented/);
   assert.ok(patchCounts);
   const samples=[
    ['chaotic-freeze','Chaotic Freeze',3,null,'Chaotic_Freeze',/Chaos hits from any source build Freeze.*Cannot support Minion skills/s],
    ['concussive-spells','Concussive Spells',4,null,'Concussive_Spells',/Physical damage Daze enemies on a critical hit/],
    ['culling-strike-i','Culling Strike I',4,1,'Culling_Strike_I',/Cull Rare or Unique enemies on hit/],
    ['defy-i','Defy I',2,1,'Defy_I',/Lucky while you are Surrounded/],
    ['defy-ii','Defy II',5,2,'Defy_II',/Insufficient Mana does not stop you using them while Surrounded/],
    ['elemental-confluence','Elemental Confluence',5,null,'Elemental_Confluence',/20% more Elemental Attack damage.*5% more Attack damage.*cannot inflict them/s],
    ['lifetap','Lifetap',2,null,'Lifetap',/Spend Life instead of Mana.*Spirit-reserving/s,false],
    ['maim','Maim',2,null,'Maim',/always Maim on a hit/,false],
    ['opening-move','Opening Move',1,null,'Opening_Move',/hitting Travel skill.*Dazes targets you hit while they are still at full Life/s,false],
    ['advancing-storm','Advancing Storm',4,null,'Advancing_Storm',/Storms start at your location and move toward the targeted location/,false],
    ['neural-overload','Neural Overload',3,null,'Neural_Overload',/Nearby targets Primed for Electrocution are marked.*Hitting a marked target with a supported skill Electrocutes/s,false],
    ['ahn-s-citadel',"Ahn's Citadel",null,null,'Ahns_Citadel',/walls in a line create them along a fissure instead/,false,'Reported source: global drops.'],
    ['arbiter-s-ignition',"Arbiter's Ignition",null,null,'Arbiters_Ignition',/Ignite an enemy with a supported Fire spell to gain Elemental Archon/,false,'Reported drop source: Arbiter of Ash.'],
    ['ois-n-s-oath',"Oisín's Oath",null,null,'Ois%C3%ADns_Oath',/Mana Leech on Elemental rather than Physical damage/,false,'Reported source: global drops.'],
    ['pin','Pin',1,null,'Pin',/Pin with Physical damage instead of stunning.*Stun Buildup modifiers apply to Pin Buildup instead/s,false],
    ['nova-projectiles','Nova Projectiles',2,null,'Nova_Projectiles',/Projectile skills fire in a circle.*Does not support skills that rain projectiles down from above/s,false],
    ['long-fuse-i','Long Fuse I',4,1,'Long_Fuse_I',/50% increased Detonation Time; their detonations deal 30% more damage.*Grenades can still be detonated early for the bonus/s,false],
    ['long-fuse-ii','Long Fuse II',5,2,'Long_Fuse_II',/70% increased Detonation Time; their detonations deal 35% more damage.*Grenades can still be detonated early for the bonus/s,false],
   ];
   for(const [index,[slug,name,craft,rank,db,content,muffins=true,drop]] of samples.entries()){
    if(index===8||index===16){await roster.reload();await q.waitFor();}

    operation='sample '+index+' '+name+' header';
    await q.fill(name);
    const row=await paintedHeader('cs101-'+slug,name),button=row.locator('.toggle-label');
    assert.equal(await row.count(),1);
    assert.ok((await button.getAttribute('aria-label')).startsWith('Details for '+name));
    assert.equal(await row.locator('details[data-gem-version],details[data-client-build],[data-entry-card-art]').count(),0);
    operation='sample '+index+' '+name+' Details';
    await button.press('Enter');
    const detail=row.locator('[data-current-support-roster-detail="1.0.1"]');
    const text=await paintedDetail('cs101-'+slug,name,'#page=search-roadmap',content);
    assert.match(text,content);
    const current=row.locator('details[data-current-gem-owner]');
    assert.equal(await current.count(),craft===null?0:1);
    if(craft!==null){
     assert.equal(await current.evaluate((d,id)=>!d.open&&d.dataset.currentGemOwner===id&&d.dataset.loadState===undefined,'cs101-'+slug),true);
     assert.equal(await current.locator(':scope > summary').innerText(),'Current gem stats · 1.0.1');
    }
    const keywordNotes={
     "concussive-spells":"Daze: The affected enemy takes 50% more Stun Buildup for 8 seconds by default.",
     "culling-strike-i":"Cull finishes low-Life enemies. Default thresholds: 10% of maximum Life for Rare enemies, 5% for Unique enemies. These are checked before the hit’s damage; modifiers can change them.",
     "defy-i":"Lucky hit damage is rolled twice and uses the higher result, not double damage. Normally, you are Surrounded with at least 5 enemies within 3 metres; modifiers can reduce the required count.",
     "defy-ii":"Lucky hit damage is rolled twice and uses the higher result, not double damage. Normally, you are Surrounded with at least 5 enemies within 3 metres; modifiers can reduce the required count.",
     "maim":"Maim applies 30% slower Movement Speed and 15% reduced Evasion Rating, lasting 4 seconds by default.",
     "opening-move":"Daze: The affected enemy takes 50% more Stun Buildup for 8 seconds by default.",
    };
    const keyword=detail.locator(':scope > p[data-current-support-keyword]');
    assert.equal(await keyword.count(),Object.hasOwn(keywordNotes,slug)?1:0);
    if(Object.hasOwn(keywordNotes,slug)){
     assert.equal(await keyword.innerText(),keywordNotes[slug]);
     assert.ok(await keyword.isVisible());
     assert.equal(await keyword.evaluate(e=>e===e.parentElement.children[2]&&e.previousElementSibling?.tagName==='P'&&!e.querySelector('a,button,input,select,[tabindex]')),true);
    }
    if(craft!==null)assert.ok(text.includes('Uncut Support Gem (Level '+craft+')'));
    else {assert.match(text,/Lineage support; requires Level 65/);assert.ok(text.includes(drop));assert.doesNotMatch(text,/Uncut Support Gem/);}
    assert.equal(text.includes('Support family rank'),rank!==null);
    if(rank!==null)assert.ok(text.includes('Support family rank '+rank));
    if(name==='Defy I')assert.doesNotMatch(text,/Insufficient Mana/);
    if(name==='Long Fuse I')assert.doesNotMatch(text,/70% increased Detonation Time|35% more damage/);
    if(name==='Long Fuse II')assert.doesNotMatch(text,/50% increased Detonation Time|30% more damage/);
    assert.deepEqual(await detail.locator('a[target="_blank"]').evaluateAll(as=>as.map(a=>[a.href,a.rel])),[
     ['https://vaal.tools/gems/'+slug.replaceAll('-','_')+'/','noopener noreferrer'],
     ['https://poe2db.tw/us/'+db,'noopener noreferrer'],
     ...(muffins?[['https://pathofmuffins.com/gems/'+slug,'noopener noreferrer']]:[])]);
    assert.equal(await detail.getByRole('link',{name:'Direct gem link ↗'}).getAttribute('href'),'#cs101-'+slug);
    assert.ok(await roster.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    operation='sample '+index+' '+name+' Back';
    await roster.goBack();
    await button.waitFor();
    await roster.waitForFunction(id=>document.activeElement===document.querySelector('[data-eid="'+id+'"] .toggle-label')&&document.activeElement?.getAttribute('aria-expanded')==='false','cs101-'+slug);
    assert.equal(await q.inputValue(),name);
    assert.equal(await button.getAttribute('aria-expanded'),'false');
    assert.equal(await button.evaluate(el=>el===document.activeElement),true);
   }
   operation='current/historical sibling and filters';
   await q.fill('Culling Strike II');await roster.locator('[data-eid="sg-5ede6f02f935c23b"]').waitFor();
   assert.equal(await roster.locator('[data-eid="cs101-culling-strike-i"]').count(),0);
   await q.fill('Culling Strike I 1.0.0');assert.equal(await roster.locator('[data-eid="cs101-culling-strike-i"]').count(),0);
   for(const [query,oldId,currentId] of [
    ['Advancing Storm 0.5.0','p050-sup-1-advancing-storm','cs101-advancing-storm'],
    ['Neural Overload 0.2.0','p020-sup-neural-overload','cs101-neural-overload'],
    ['Pin II','p100-sup-rem-pin-ii','cs101-pin'],
    ['Pin III','p100-sup-rem-pin-iii','cs101-pin'],
    ['Nova Projectiles II','p100-checked-nova-projectiles-ii-burst-nova','cs101-nova-projectiles'],
    ['1.0.0 Long Fuse I','p100-sup-11-long-fuse','cs101-long-fuse-i'],
    ['1.0.0 Long Fuse II','p100-sup-11-long-fuse','cs101-long-fuse-ii']
   ]){
    await q.fill(query);const old=roster.locator('[data-eid="'+oldId+'"]');await old.waitFor();
    assert.equal(await old.locator('[data-current-support-roster-detail]').count(),0);assert.equal(await old.locator('[data-current-gem-owner]').count(),0);
    assert.equal(await roster.locator('[data-eid="'+currentId+'"]').count(),0);
   }
   await q.fill('1.0.1 Long Fuse III');assert.equal(await roster.locator('[data-eid^="cs101-long-fuse-"]').count(),0);
   await q.fill('Defy II 1.0.1');await roster.locator('[data-eid="cs101-defy-ii"]').waitFor();
   await scope.selectOption('NUMERIC');assert.equal(await roster.locator('[data-current-support-roster-heading]').count(),0);
   await scope.selectOption('ALL_NUMBERS');await roster.locator('[data-eid="cs101-defy-ii"]').waitFor();
   await scope.selectOption('CHECKED');await roster.locator('[data-eid="cs101-defy-ii"]').waitFor();
   await cat.selectOption('Skills');assert.equal(await roster.locator('[data-current-support-roster-heading]').count(),0);
   assert.match(await readCoverage(),new RegExp(patchCounts[0]));
   operation='direct Elemental Confluence, reload, edit, native Back and Forward';
   await roster.goto(base+'#cs101-elemental-confluence');const exact=roster.locator('[data-eid="cs101-elemental-confluence"]');
   await exact.locator('[data-current-support-roster-detail="1.0.1"]').waitFor();
   assert.equal(await exact.locator('.toggle-label').getAttribute('aria-expanded'),'true');
   assert.equal(new URL(roster.url()).hash,'#cs101-elemental-confluence');
   await roster.reload();await exact.locator('[data-current-support-roster-detail="1.0.1"]').waitFor();
   await q.fill('Defy II');
   assert.equal(new URL(roster.url()).hash,'#page=search-roadmap');
   const defy=roster.locator('[data-eid="cs101-defy-ii"]'),defyButton=defy.locator('.toggle-label');
   await defyButton.press('Enter');await defy.locator('[data-current-support-roster-detail]').waitFor();
   await roster.goBack();await roster.waitForFunction(()=>document.activeElement?.closest('[data-eid]')?.dataset.eid==='cs101-defy-ii'&&document.activeElement?.getAttribute('aria-expanded')==='false');
   assert.equal(await q.inputValue(),'Defy II');
   await roster.goBack();await exact.locator('[data-current-support-roster-detail]').waitFor();
   assert.equal(new URL(roster.url()).hash,'#cs101-elemental-confluence');
   await roster.waitForFunction(()=>document.activeElement?.closest('[data-eid]')?.dataset.eid==='cs101-elemental-confluence');
   await roster.goForward();await defyButton.waitFor();
   await roster.waitForFunction(()=>location.hash==='#page=search-roadmap'&&document.querySelector('#page-search-roadmap.active #search-global')?.value==='Defy II'&&
    document.querySelector('#page-search-roadmap.active #container-global [data-eid="cs101-defy-ii"] .toggle-label')?.getAttribute('aria-expanded')==='false');
   assert.equal(await q.inputValue(),'Defy II');
   await roster.goForward();await defy.locator('[data-current-support-roster-detail]').waitFor();
   operation='direct Pin filter edit and Back';
   await roster.goto(base+'#cs101-pin');await roster.locator('[data-eid="cs101-pin"] [data-current-support-roster-detail]').waitFor();
   // Playwright selectOption dispatches untrusted synthetic change events.
   // Direct-bookmark ownership intentionally requires a real user edit.
   await roster.evaluate(()=>{
    window.currentSupportNativeFilterChanges=[];
    document.addEventListener('change',event=>{
     if(event.target.matches('#source-global,#cat-global'))
      window.currentSupportNativeFilterChanges.push({control:event.target.id,value:event.target.value,trusted:event.isTrusted,from:location.hash});
    },{capture:true,passive:true});
   });
   assert.equal(await scope.inputValue(),'ALL');
   assert.deepEqual(await scope.locator('option').evaluateAll(options=>options.map(o=>o.value)),['ALL','CHECKED','ALL_NUMBERS','NUMERIC','DRAFT','PENDING']);
   const sourceHistoryLength=await roster.evaluate(()=>history.length);
   await scope.focus();
   await scope.press('Home');
   for(const expected of ['CHECKED','ALL_NUMBERS','NUMERIC']){
    await scope.press('ArrowDown');
    assert.equal(await scope.inputValue(),expected);
   }
   assert.deepEqual(await roster.evaluate(()=>window.currentSupportNativeFilterChanges),[
    {control:'source-global',value:'CHECKED',trusted:true,from:'#cs101-pin'},
    {control:'source-global',value:'ALL_NUMBERS',trusted:true,from:'#page=search-roadmap'},
    {control:'source-global',value:'NUMERIC',trusted:true,from:'#page=search-roadmap'}
   ]);
   assert.equal(await roster.evaluate(()=>history.length),sourceHistoryLength+1);
   assert.equal(new URL(roster.url()).hash,'#page=search-roadmap');
   assert.equal(await roster.locator('[data-current-support-roster-heading]').count(),0);
   await roster.goBack();await roster.locator('[data-eid="cs101-pin"] [data-current-support-roster-detail]').waitFor();
   assert.equal(new URL(roster.url()).hash,'#cs101-pin');
   assert.equal(await q.inputValue(),'Pin 1.0.1');
   assert.equal(await scope.inputValue(),'ALL');
   assert.equal(await cat.inputValue(),'Support Gems');
   await roster.waitForFunction(()=>document.activeElement?.closest('[data-eid]')?.dataset.eid==='cs101-pin');
   operation='direct Pin category edit and Back';
   assert.deepEqual(await cat.locator('option').evaluateAll(options=>options.slice(0,4).map(o=>o.value)),['ALL','Classes & Ascendancies','Skills','Support Gems']);
   await cat.focus();await cat.press('ArrowUp');
   assert.equal(await cat.inputValue(),'Skills');
   assert.deepEqual(await roster.evaluate(()=>window.currentSupportNativeFilterChanges.slice(3)),[
    {control:'cat-global',value:'Skills',trusted:true,from:'#cs101-pin'}
   ]);
   assert.equal(new URL(roster.url()).hash,'#page=search-roadmap');
   assert.equal(await roster.locator('[data-current-support-roster-heading]').count(),0);
   await roster.goBack();await roster.locator('[data-eid="cs101-pin"] [data-current-support-roster-detail]').waitFor();
   assert.equal(new URL(roster.url()).hash,'#cs101-pin');
   assert.equal(await cat.inputValue(),'Support Gems');
   assert.equal(await scope.inputValue(),'ALL');
   assert.equal(await q.inputValue(),'Pin 1.0.1');
   await roster.waitForFunction(()=>document.activeElement?.closest('[data-eid]')?.dataset.eid==='cs101-pin');
   operation='Skill Picker browse Back and Forward';
   await roster.goto(base+'#skill-synergy');
   const browse=roster.getByRole('link',{name:'Browse 1.0.1 support examples',exact:true});
   await browse.waitFor();await browse.press('Enter');
   await roster.locator('[data-current-support-roster-heading]').waitFor();
   assert.equal(await roster.locator('[data-current-support-roster-heading]').innerText(),'Support examples · 1.0.1');
   await roster.waitForFunction(()=>location.hash==='#page=search-roadmap'&&document.querySelector('#page-search-roadmap.active #search-global')?.value==='1.0.1'&&document.getElementById('cat-global')?.value==='Support Gems');
   assert.equal(await cat.inputValue(),'Support Gems');
   assert.equal(new URL(roster.url()).hash,'#page=search-roadmap');
   assert.equal(await q.inputValue(),'1.0.1');
   await roster.goBack();await browse.waitFor();
   assert.equal(new URL(roster.url()).hash,'#skill-synergy');
   await roster.waitForFunction(()=>{
    const link=document.getElementById('synergy-browse-current-supports'),r=link.getBoundingClientRect();
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return document.activeElement===link&&r.top>=0&&r.bottom<=innerHeight&&link.contains(hit);
   });
   await roster.goForward();await roster.locator('[data-current-support-roster-heading]').waitFor();
   await roster.waitForFunction(()=>location.hash==='#page=search-roadmap'&&document.querySelector('#page-search-roadmap.active #search-global')?.value==='1.0.1'&&document.getElementById('cat-global')?.value==='Support Gems');
   assert.equal(await q.inputValue(),'1.0.1');assert.equal(await cat.inputValue(),'Support Gems');
   await roster.goBack();await browse.waitFor();
   await roster.waitForFunction(()=>document.activeElement===document.getElementById('synergy-browse-current-supports'));
   operation='History Skill Picker browse Back';
   await roster.goto(base+'#page=p100');
   const picker=roster.locator('#skill-synergy-picker');await picker.waitFor();
   if(!await picker.evaluate(el=>el.open))await picker.locator(':scope > summary').press('Enter');
   await browse.press('Enter');await roster.locator('[data-current-support-roster-heading]').waitFor();
   assert.equal(await q.inputValue(),'1.0.1');assert.equal(await cat.inputValue(),'Support Gems');
   await roster.goBack();await browse.waitFor();
   assert.equal(new URL(roster.url()).hash,'#page=p100');
   await roster.waitForFunction(()=>{
    const link=document.getElementById('synergy-browse-current-supports'),r=link.getBoundingClientRect();
    return document.activeElement===link&&r.top>=0&&r.bottom<=innerHeight&&link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
   assert.equal(await roster.locator('#page-p100.active [data-current-support-roster-heading]').count(),0);
   operation='Grenade Long Fuse comparison, Back and Forward';
   const compare=picker.locator('#synergy-compare-long-fuse');
   const weapon=picker.locator('#synergy-weapon'),swap=picker.locator('#synergy-swap'),skill=picker.locator('#synergy-skill');
   const pickerValues=async()=>[await weapon.inputValue(),await swap.inputValue(),await skill.inputValue()];
   const expectedIds=['cs101-long-fuse-i','cs101-long-fuse-ii'];
   async function comparisonReady(){
    await roster.waitForFunction(expected=>location.hash==='#page=search-roadmap'&&
     document.querySelector('#page-search-roadmap.active #search-global')?.value==='Long Fuse 1.0.1'&&
     document.getElementById('cat-global')?.value==='Support Gems'&&document.getElementById('source-global')?.value==='ALL'&&
     JSON.stringify([...document.querySelectorAll('#container-global .entry-row[data-eid]')].map(row=>row.dataset.eid))===JSON.stringify(expected),expectedIds);
    assert.equal(await q.inputValue(),'Long Fuse 1.0.1');assert.equal(await cat.inputValue(),'Support Gems');assert.equal(await scope.inputValue(),'ALL');
    assert.equal(await roster.locator('#count-global').innerText(),'Showing 1–2 of 2 matches');
    assert.deepEqual(await roster.locator(activeRows+' .entry-row').evaluateAll(rows=>rows.map(row=>row.dataset.eid)),expectedIds);
    assert.equal(await roster.locator('[data-current-support-roster-heading]').innerText(),'Support examples · 1.0.1');
   }
   await weapon.selectOption('crossbow');await swap.selectOption('');await skill.selectOption('p100-sk-2');
   assert.equal(await compare.getAttribute('href'),'#current-support-catalogue-long-fuse');
   const chosen=await pickerValues();assert.deepEqual(chosen,['crossbow','','p100-sk-2']);
   await compare.press('Enter');await comparisonReady();
   const arrival=await roster.evaluate(()=>history.state?.currentSupportBrowseArrival);
   assert.ok(arrival?.document&&Number.isInteger(arrival.key));
   assert.deepEqual([arrival.route,arrival.opener,arrival.from,arrival.selection],['#current-support-catalogue-long-fuse','synergy-compare-long-fuse','#page=p100',chosen]);
   await roster.waitForFunction(()=>document.activeElement?.id==='search-global');
   for(const [id,rank,craft,text,slug] of [
    ['cs101-long-fuse-i',1,4,/50% increased Detonation Time; their detonations deal 30% more damage/,'long_fuse_i'],
    ['cs101-long-fuse-ii',2,5,/70% increased Detonation Time; their detonations deal 35% more damage/,'long_fuse_ii']
   ]){
    const row=roster.locator(activeRows+' [data-eid="'+id+'"]');
    await row.locator('.toggle-label').press('Enter');
    const detail=row.locator('[data-current-support-roster-detail="1.0.1"]');await detail.waitFor();
    assert.match(await detail.innerText(),text);
    assert.match(await detail.innerText(),/Grenades can still be detonated early for the bonus/);
    assert.ok((await detail.innerText()).includes('Support family rank '+rank));
    assert.ok((await detail.innerText()).includes('Uncut Support Gem (Level '+craft+')'));
    assert.equal(await detail.getByRole('link',{name:'Vaal Tools 1.0.1 ↗',exact:true}).getAttribute('href'),'https://vaal.tools/gems/'+slug+'/');
    assert.equal(await detail.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Long_Fuse_'+(rank===1?'I':'II'));
    const desktopRail=await roster.evaluate(()=>matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)').matches);
    const closeClass=desktopRail?'.entry-rail-close':'.toggle-label';
    const close=row.locator(closeClass);await close.waitFor({state:'visible'});
    await close.scrollIntoViewIfNeeded();await close.focus();
    await roster.waitForFunction(({id,closeClass})=>{
     const el=document.querySelector('#container-global [data-eid="'+id+'"] '+closeClass),r=el?.getBoundingClientRect();
     return document.activeElement===el&&r?.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },{id,closeClass});
    await close.press('Enter');await comparisonReady();
    await roster.waitForFunction(id=>{
     const row=document.querySelector('#container-global [data-eid="'+id+'"]'),el=row?.querySelector('.toggle-label'),r=el?.getBoundingClientRect();
     return !row?.classList.contains('open')&&el?.getAttribute('aria-expanded')==='false'&&document.activeElement===el&&r?.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },id);
   }
   await roster.goBack();await compare.waitFor();
   assert.equal(new URL(roster.url()).hash,'#page=p100');assert.deepEqual(await pickerValues(),chosen);
   await roster.waitForFunction(()=>{
    const link=document.getElementById('synergy-compare-long-fuse'),r=link?.getBoundingClientRect();
    return document.activeElement===link&&r?.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
   await roster.goForward();await comparisonReady();
   await roster.goBack();await compare.waitFor();assert.deepEqual(await pickerValues(),chosen);
   await roster.waitForFunction(()=>document.activeElement?.id==='synergy-compare-long-fuse');
   operation='Stale Long Fuse receipt cannot reclaim a changed or closed Picker';
   // Explicit Picker route still does its ordinary open/selection-preserving navigation.
   await roster.goto(base+'#skill-synergy');await picker.waitFor();
   await weapon.selectOption('crossbow');await swap.selectOption('');await skill.selectOption('p100-sk-2');
   await compare.press('Enter');await comparisonReady();await roster.goBack();await compare.waitFor();
   await roster.waitForFunction(()=>document.activeElement?.id==='synergy-compare-long-fuse');
   await skill.selectOption('picker-glacial-bolt');assert.equal(await compare.count(),0);
   const changed=await pickerValues();assert.deepEqual(changed,['crossbow','','picker-glacial-bolt']);
   await roster.goForward();await comparisonReady();await roster.goBack();
   await roster.waitForFunction(()=>location.hash==='#skill-synergy'&&document.querySelector('#page-p100.active #skill-synergy-picker')?.open);
   assert.deepEqual(await pickerValues(),changed);assert.equal(await compare.count(),0);
   assert.notEqual(await roster.evaluate(()=>document.activeElement?.id),'synergy-compare-long-fuse');
   // On ordinary History, closing the optional Picker must stay closed on Back.
   await roster.goto(base+'#page=p100');await picker.waitFor();
   if(!await picker.evaluate(el=>el.open))await picker.locator(':scope > summary').press('Enter');
   await skill.selectOption('p100-sk-2');await compare.press('Enter');await comparisonReady();await roster.goBack();await compare.waitFor();
   await roster.waitForFunction(()=>document.activeElement?.id==='synergy-compare-long-fuse');
   const summary=picker.locator(':scope > summary');await summary.press('Enter');
   assert.equal(await picker.evaluate(el=>el.open),false);
   await roster.goForward();await comparisonReady();await roster.goBack();await roster.locator('#page-p100.active').waitFor();
   assert.equal(new URL(roster.url()).hash,'#page=p100');assert.equal(await picker.evaluate(el=>el.open),false);
   assert.notEqual(await roster.evaluate(()=>document.activeElement?.id),'synergy-compare-long-fuse');
   await summary.press('Enter');await compare.waitFor();assert.deepEqual(await pickerValues(),chosen);
   operation='Grenade comparison pointer and modified click do not mint keyboard ownership';
   await weapon.selectOption('dagger');await swap.selectOption('crossbow');await skill.selectOption('p100-sk-18-explosive-grenade');
   const secondaryChosen=await pickerValues();assert.deepEqual(secondaryChosen,['dagger','crossbow','p100-sk-18-explosive-grenade']);
   await compare.click();await comparisonReady();
   assert.equal(await roster.evaluate(()=>Boolean(history.state?.currentSupportBrowseArrival)),false);
   await roster.goBack();await compare.waitFor();assert.deepEqual(await pickerValues(),secondaryChosen);
   assert.equal(await roster.evaluate(()=>Boolean(history.state?.currentSupportBrowseOrigin)),false);
   await roster.evaluate(()=>{
    window.grenadeCompareModified=[];
    document.addEventListener('click',event=>{
     if(event.target.closest('#synergy-compare-long-fuse'))window.grenadeCompareModified.push({trusted:event.isTrusted,ctrl:event.ctrlKey,hash:location.hash});
    },{capture:true,once:true});
   });
   const context=roster.context(),closePopup=child=>{if(child!==roster)child.close().catch(()=>{});};
   const blockOutside=route=>route.request().url().startsWith(base)?route.continue():route.abort();
   await context.route('**/*',blockOutside);context.on('page',closePopup);
   try{
    await compare.click({modifiers:['Control']});
    assert.deepEqual(await roster.evaluate(()=>window.grenadeCompareModified),[{trusted:true,ctrl:true,hash:'#page=p100'}]);
    assert.equal(new URL(roster.url()).hash,'#page=p100');
    assert.equal(await roster.evaluate(()=>Boolean(history.state?.currentSupportBrowseOrigin)),false);
    assert.deepEqual(await pickerValues(),secondaryChosen);
    operation='Cold direct grenade comparison has no fabricated Picker origin';
    await roster.goto('about:blank');await roster.goto(base+'#current-support-catalogue-long-fuse');await comparisonReady();
    assert.equal(await roster.evaluate(()=>Boolean(history.state?.currentSupportBrowseArrival||history.state?.currentSupportBrowseOrigin)),false);
   }finally{
    context.off('page',closePopup);
    await Promise.all(context.pages().filter(child=>child!==roster).map(child=>child.close().catch(()=>{})));
    await context.unroute('**/*',blockOutside);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',engine,width,'18 exact current support-only records; Search/Back, direct reload and category; older and official scope separate');
  }catch(error){
   try{
    const state=await roster.evaluate(()=>{
     const page=document.querySelector('#page-search-roadmap');
     const ids=[...document.querySelectorAll('#container-global [data-eid]')];
     return {hash:location.hash,query:page?.querySelector('#search-global')?.value,category:page?.querySelector('#cat-global')?.value,
      source:page?.querySelector('#source-global')?.value,active:[...document.querySelectorAll('.page-view.active')].map(el=>el.id),
      count:ids.length,focus:document.activeElement?.outerHTML.slice(0,250),rows:ids.slice(0,24).map(row=>{
       const main=row.querySelector('.entry-main'),r=main?.getBoundingClientRect();
       return {id:row.dataset.eid,text:main?.innerText,connected:row.isConnected,rect:r&&[r.top,r.bottom,r.width,r.height],badge:main?.querySelector('.badge')?.innerText};
      })};
    });
    console.error('Current support roster failure',engine,width,operation,JSON.stringify(state));
   }catch(diagnosticError){console.error('Current support roster diagnostic unavailable',String(diagnosticError));}
   throw error;
  }finally{await roster.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
