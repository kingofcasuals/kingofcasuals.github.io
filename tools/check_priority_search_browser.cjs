const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER ?? 'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error(`Unknown GUIDE_BROWSER: ${engine}`);
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{
const b=await browserType.launch({executablePath});
try {
 const c=await b.newContext({viewport:{width:390,height:850}});
 await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const p=await c.newPage();p.setDefaultTimeout(9000);
 // At 390px desktop tabs are hidden; use the same Pages menu a player uses.
 const pages=p.locator('#mobile-pages-toggle');
 async function openPage(id){
  assert.equal(await pages.getAttribute('aria-expanded'),'false');
  await pages.click();
  assert.equal(await pages.getAttribute('aria-expanded'),'true');
  await p.locator('#sidebar .nav-link[data-page="'+id+'"]').click();
  await p.locator('#page-'+id+'.active').waitFor();
  assert.equal(new URL(p.url()).hash,'#page='+id);
  assert.equal(await pages.getAttribute('aria-expanded'),'false');
 }
 const gem='p100-sup-12-feeding-frenzy-ii';
 await p.goto(base+'#'+gem,{waitUntil:'domcontentloaded'});
 await p.locator('[data-eid="'+gem+'"].highlight').waitFor();
 await openPage('classes');
 await openPage('search-roadmap');
 const global=p.locator('#search-global');
 // Direct exact Arc opens the existing row and keeps the Search result list and native History.
 await global.fill('Arc');
 const arcShortcut=p.getByRole('button',{name:'View Arc · 1.0 patch notes →',exact:true});
 await arcShortcut.waitFor();
 assert.equal(await arcShortcut.getAttribute('data-patch-current-arc-shortcut'),'p100-checked-arc');
 const arcBounds=await arcShortcut.boundingBox();
 assert.ok(arcBounds&&arcBounds.height>=44,'exact Arc shortcut touch target');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'exact Arc shortcut does not overflow');
 const arcRow=p.locator('#container-global [data-eid="p100-checked-arc"]');
 const arcRows=await p.locator('#container-global .entry-row').evaluateAll(es=>es.map(el=>el.dataset.eid));
 const arcCount=await p.locator('#count-global').innerText();
 assert.deepEqual(arcRows.slice(0,2),['p100-checked-arc','p030-sk-arc'],'whole skill names lead the ordinary Arc lookup across patch groups');
 assert.equal(arcRows.length,25);assert.equal(new Set(arcRows).size,arcRows.length);
 assert.match(arcCount,/^Showing 1–25 of \d+ matches$/);
 const headerVersions=await p.locator('#container-global .entry-row').evaluateAll(rows=>rows.slice(0,2).map(row=>row.closest('.patch-block').querySelector('.patch-header .ver-pill')?.textContent));
 assert.deepEqual(headerVersions,['1.0.0','0.3.0'],'exact historical and release records keep their own patch context');
 assert.equal(await arcRow.locator('.toggle-label').getAttribute('aria-label'),'Details for Arc, Patch 1.0.0');
 assert.equal(await p.locator('#container-global [data-eid="p030-sk-arc"] .toggle-label').getAttribute('aria-label'),'Details for Arc, Patch 0.3.0');
 const patchHeaderControls=await p.locator('#container-global .patch-block').evaluateAll(sections=>sections.filter(s=>s.querySelector('.patch-header .ver-pill')?.textContent==='1.0.0').map(s=>[s.querySelectorAll('.patch-header a').length,s.querySelectorAll(':scope > .patch-summary-roll').length]));
 assert.deepEqual(patchHeaderControls,[[2,1],[0,0]],'same-page continuation keeps the version but not duplicate patch links or summary');
 await arcShortcut.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await arcShortcut.focus();await p.keyboard.press('Enter');
 const arcToggle=arcRow.locator('.toggle-label');
 await p.waitForFunction(()=>document.querySelector('#container-global [data-eid="p100-checked-arc"].entry-rail-selected.open .toggle-label')===document.activeElement);
 await arcRow.locator('details[data-client-build="1.0.0.2"] > summary').waitFor();
 assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
 assert.equal(await global.inputValue(),'Arc');
 await p.goBack();await p.waitForFunction(()=>document.querySelector('#container-global [data-eid="p100-checked-arc"]:not(.open) .toggle-label')===document.activeElement);
 assert.equal(await arcToggle.getAttribute('aria-expanded'),'false');
 assert.deepEqual(await p.locator('#container-global .entry-row').evaluateAll(es=>es.map(el=>el.dataset.eid)),arcRows);
 assert.equal(await p.locator('#count-global').innerText(),arcCount);
 assert.equal(await global.inputValue(),'Arc');
 await arcShortcut.waitFor();
 await p.goForward();await arcRow.locator('.toggle-label[aria-expanded="true"]').waitFor();
 assert.equal(await global.inputValue(),'Arc');
 await p.goBack();await arcRow.locator('.toggle-label[aria-expanded="false"]').waitFor();
 await p.locator('#container-global .result-pager').first().getByRole('button',{name:'Next results →',exact:true}).click();
 assert.equal(await p.locator('[data-patch-current-arc-shortcut]').count(),0);
 const secondArcPage=await p.locator('#container-global .entry-row').evaluateAll(es=>es.map(el=>el.dataset.eid));
 assert.equal(secondArcPage.length,25);assert.equal(new Set(secondArcPage).size,25);
 assert.ok(secondArcPage.every(id=>!arcRows.includes(id)),'promoted exact names must not duplicate across pages');
 assert.equal(await p.locator('#count-global').innerText(),arcCount.replace('1–25','26–50'));
 await p.locator('#container-global .result-pager').first().getByRole('button',{name:'← Previous results',exact:true}).click();
 await arcShortcut.waitFor();
 await p.locator('[data-vgroup="global"] [data-v="BUFF"]').click();
 assert.equal(await p.locator('[data-patch-current-arc-shortcut]').count(),0);
 await p.locator('[data-vgroup="global"] [data-v="ALL"]').click();
 await p.locator('#source-global').selectOption('NUMERIC');
 assert.equal(await p.locator('[data-patch-current-arc-shortcut]').count(),0);
 await p.locator('#source-global').selectOption('ALL');
 await p.locator('#cat-global').selectOption('Skills');
 assert.equal(await p.locator('[data-patch-current-arc-shortcut]').count(),0);
 await p.locator('#cat-global').selectOption('ALL');
 for(const q of ['Arcc','Arcane','Arc 0.3.0','1.0.0 Arc']){
  await global.fill(q);
  assert.equal(await p.locator('[data-patch-current-arc-shortcut]').count(),0);
 }
 for(const [query,id,version] of [['Rend','p050-sk-rend','0.5.0'],['Snap','p100-checked-snap','1.0.0'],['Rake','p100-sk-rake','1.0.0']]){
  await global.fill(query);
  await p.waitForFunction(({query,id})=>document.querySelector('#search-global')?.value===query&&document.querySelector('#container-global .entry-row')?.dataset.eid===id,{query,id});
  const first=await p.locator('#container-global .entry-row').first().evaluate(row=>[row.dataset.eid,row.closest('.patch-block').querySelector('.patch-header .ver-pill')?.textContent]);
  assert.deepEqual(first,[id,version],query+' exact skill name keeps its patch version');
 }
 await global.fill('1.0.0 Arc');
 const a=p.locator('#page-search-roadmap [data-eid]').first();
 assert.equal(await a.getAttribute('data-eid'),'p100-checked-arc');
 await global.fill('Blueflame Bracers');
 assert.equal(await a.getAttribute('data-eid'),'p100-gear-unique-blue-flame-bracers');
 await global.fill('Armor Break 4');
 assert.equal(await p.locator('#page-search-roadmap [data-eid]').count(),0);
 await global.fill('Armor Break 1');
 assert.match(await p.locator('#page-search-roadmap .e-ent').first().textContent(),/Armour Break I/);
 // Search-only exact support spellings/ranks, and no fabricated removed tiers.
 const exactRows=async(query,ids)=>{
  await global.fill(query);
  await p.waitForFunction(({query,ids})=>document.querySelector('#search-global')?.value===query&&
   JSON.stringify([...document.querySelectorAll('#page-search-roadmap [data-eid]')].map(e=>e.dataset.eid))===JSON.stringify(ids),{query,ids});
  assert.deepEqual(await p.locator('#page-search-roadmap [data-eid]').evaluateAll(es=>es.map(x=>x.dataset.eid)),ids,query);
 };
 for(const [query,id] of [
  ["Armour Demolisher I","p100-support-review-armour-demolish-i"],
  ["Armour Demolisher II","p100-support-review-armour-demolish-ii"],
  ["Armor Demolisher 1","p100-support-review-armour-demolish-i"],
  ["Armor Demolisher 2","p100-support-review-armour-demolish-ii"],
  ["Corrupting Cry I","p100-sk-10"],
  ["Corrupting Cry II","p100-sk-10"],
  ["Mark for Death I","p100-support-review-mark-for-death"],
  ["Mark for Death II","p100-support-review-mark-for-death-ii"],
  ["Practical Magic II","p100-sup-rem-practical-magic-ii"],
  ["Projectile Acceleration III","p100-sup-rem-projectile-acceleration-iii"],
  ["Remnant Potency III","p100-sup-rem-remnant-potency-iii"]
 ])await exactRows(query,[id]);
 // Exact current rank takes precedence, while the original grouped patch record remains searchable.
 for(const [query,ids] of [
  ["Long Fuse I",["cs101-long-fuse-i","p100-sup-11-long-fuse"]],
  ["Long Fuse II",["cs101-long-fuse-ii","p100-sup-11-long-fuse"]],
  ["Long Fuse 2",["cs101-long-fuse-ii","p100-sup-11-long-fuse"]],
  ["1.0.1 Long Fuse I",["cs101-long-fuse-i"]],
  ["1.0.1 Long Fuse II",["cs101-long-fuse-ii"]],
  ["1.0.1 Long Fuse 2",["cs101-long-fuse-ii"]],
  ["1.0.0 Long Fuse I",["p100-sup-11-long-fuse"]],
  ["1.0.0 Long Fuse II",["p100-sup-11-long-fuse"]],
  ["1.0.0 Long Fuse 2",["p100-sup-11-long-fuse"]]
 ])await exactRows(query,ids);
 for(const query of ["Armour Demolisher III","Corrupting Cry III","Mark for Death III","Long Fuse III","1.0.1 Long Fuse III","0.5.0 Armour Demolisher II"])await exactRows(query,[]);
 // Jagged Ground is independently an exact mechanic name: never displace it.
 await global.fill('Jagged Ground');
 await p.waitForFunction(()=>document.querySelector('#search-global')?.value==='Jagged Ground'&&
  document.querySelector('#page-search-roadmap [data-eid]')?.dataset.eid==='p100-checked-jagged-ground'&&
  document.querySelectorAll('#page-search-roadmap [data-eid="p100-support-review-jagged-ground-i"]').length===1);
 assert.equal(await a.getAttribute('data-eid'),'p100-checked-jagged-ground');
 assert.equal(await p.locator('#page-search-roadmap [data-eid="p100-support-review-jagged-ground-i"]').count(),1);
 await p.locator('#cat-global').selectOption('Support Gems');
 for(const [query,id] of [
  ["Jagged Ground","p100-support-review-jagged-ground-i"],
  ["Muster","p100-sup-1"],
  ["Practical Magic","p100-support-review-practical-magic-i"],
  ["Projectile Acceleration","p100-sup-11"],
  ["Remnant Potency","p100-sup-remnant-potency-i"]
 ]){
  await global.fill(query);
  await p.waitForFunction(({query,id})=>document.querySelector('#search-global')?.value===query&&
   document.querySelector('#page-search-roadmap [data-eid]')?.dataset.eid===id,{query,id});
  assert.equal(await a.getAttribute('data-eid'),id,query);
 }
 await p.locator('#cat-global').selectOption('ALL');
 // Restore the original query before exercising the original Back/Forward path.
 await global.fill('Armor Break 1');
 assert.match(await p.locator('#page-search-roadmap .e-ent').first().textContent(),/Armour Break I/);
 await p.goBack();await p.locator('#page-classes.active').waitFor();assert.equal(new URL(p.url()).hash,'#page=classes');
 await p.goBack();await p.locator('[data-eid="'+gem+'"].highlight').waitFor();assert.equal(new URL(p.url()).hash,'#'+gem);
 await p.goForward();await p.locator('#page-classes.active').waitFor();
 await p.goForward();await p.locator('#page-search-roadmap.active').waitFor();
 await openPage('p100');
 assert.equal(await p.locator('#ver-p100').inputValue(),'1.0.0','explicit 1.0 entry scope survives the same-document journey');
 const group=p.locator('#release-facets-p100'),cat=p.locator('#cat-p100'),matches=p.locator('#page-p100 [data-eid]');
 assert.equal(await group.isVisible(),false);
 await cat.selectOption('Skills');
 await p.getByLabel('Skill tag',{exact:true}).selectOption('Fire');
 assert.deepEqual(await matches.evaluateAll(els=>els.map(x=>x.dataset.eid)),['p100-sk-19-mountain-s-fury']);
 await p.getByLabel('Skill tag',{exact:true}).selectOption('');
 await p.getByLabel('Weapon requirement (preview)',{exact:true}).selectOption('Dual swords');
 assert.deepEqual(await matches.evaluateAll(els=>els.map(x=>x.dataset.eid)),['p100-sk-new-cyclone']);
 await matches.first().getByRole('button',{name:'Details for Cyclone',exact:true}).click();
 await matches.first().getByRole('link',{name:/Prelaunch gem card/}).waitFor();
 await cat.selectOption('Weapons');
 assert.equal(await p.getByLabel('Weapon requirement (preview)',{exact:true}).isVisible(),false);
 await p.getByLabel('Equip level at or below',{exact:true}).selectOption('5');
 assert.deepEqual(await matches.evaluateAll(els=>els.map(x=>x.dataset.eid)),['p100-gear-weapon-tense-crossbow']);
 await p.locator('#page-p100').getByRole('button',{name:'Reset',exact:true}).click();
 await group.waitFor({state:'hidden'});
 assert.equal(await cat.inputValue(),'ALL');
 assert.ok(await matches.count()>1,'Reset must leave the single-weapon match');
 console.log('PASS live-shaped mobile artifact: version scope, unknown tiers, exact tier, Back/Forward, Fire tag, labeled Cyclone preview, gear level, and reset.');
 // Independent direct current-rank route checks without disturbing the original player journey.
 const current=await c.newPage();
 current.setDefaultTimeout(9000);const errors=[];current.on('pageerror',e=>errors.push(e.message));
 for(const [id,slug,name,craft,rank,effect,wrong] of [
  ['cs101-long-fuse-i','long_fuse_i','Long Fuse I',4,1,"Supported skills have 50% increased Detonation Time; their detonations deal 30% more damage. Grenades can still be detonated early for the bonus.",'70% increased Detonation Time'],
  ['cs101-long-fuse-ii','long_fuse_ii','Long Fuse II',5,2,"Supported skills have 70% increased Detonation Time; their detonations deal 35% more damage. Grenades can still be detonated early for the bonus.",'50% increased Detonation Time']
 ]){
  await current.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
  const card=current.locator('#page-search-roadmap.active [data-eid="'+id+'"]');
  const detail=card.locator('[data-current-support-roster-detail="1.0.1"]');
  await detail.waitFor();await detail.scrollIntoViewIfNeeded();
  const ready=await current.waitForFunction(({id,effect})=>{
   const row=document.querySelector('#page-search-roadmap.active [data-eid="'+id+'"]');
   const detail=row?.querySelector('[data-current-support-roster-detail="1.0.1"]');
   const rect=detail?.getBoundingClientRect();
   return location.hash==='#'+id&&row?.querySelector('.toggle-label')?.getAttribute('aria-expanded')==='true'&&
    detail?.isConnected&&rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<innerHeight&&
    detail.innerText.includes(effect)?detail.innerText:false;
  },{id,effect});
  let text;try{text=await ready.jsonValue();}finally{await ready.dispose();}
  assert.ok(text.includes('Uncut Support Gem (Level '+craft+') · Support family rank '+rank),id);
  assert.ok(!text.includes(wrong),id);
  assert.ok(text.includes('Socketing adds 5 Strength to your total Support Gem requirement'),id);
  assert.deepEqual(await detail.locator('a[target="_blank"]').evaluateAll(as=>as.map(a=>[a.href,a.rel])),[
   ['https://vaal.tools/gems/'+slug+'/','noopener noreferrer'],['https://poe2db.tw/us/'+name.replaceAll(' ','_'),'noopener noreferrer']
  ],id);
  assert.equal(await detail.getByRole('link',{name:'Direct gem link ↗',exact:true}).getAttribute('href'),'#'+id,id);
  assert.equal(await card.locator('details[data-client-build],details[data-gem-version]').count(),0,id);
  assert.equal(await current.locator('#page-search-roadmap.active [data-eid="p100-sup-11-long-fuse"] [data-current-support-roster-detail]').count(),0,id);
  assert.ok(await current.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
 }
 assert.deepEqual(errors,[]);await current.close();
 console.log('PASS',engine,'current Long Fuse I/II exact direct names, ranks, craft, separate effects and source links');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
