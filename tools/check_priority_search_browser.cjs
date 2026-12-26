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
  ["Long Fuse I","p100-sup-11-long-fuse"],
  ["Long Fuse II","p100-sup-11-long-fuse"],
  ["Long Fuse 2","p100-sup-11-long-fuse"],
  ["Practical Magic II","p100-sup-rem-practical-magic-ii"],
  ["Projectile Acceleration III","p100-sup-rem-projectile-acceleration-iii"],
  ["Remnant Potency III","p100-sup-rem-remnant-potency-iii"]
 ])await exactRows(query,[id]);
 for(const query of ["Armour Demolisher III","Corrupting Cry III","Mark for Death III","Long Fuse III","1.0.1 Long Fuse II","0.5.0 Armour Demolisher II"])await exactRows(query,[]);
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
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
