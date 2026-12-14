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
