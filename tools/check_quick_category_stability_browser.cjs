const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const base = new URL('/', process.argv[2]).href;

async function run(b, width) {
 const phone = width < 760;
 const c = await b.newContext({
  viewport:{width, height:({320:720,390:844,430:932,1920:1080})[width]},
  isMobile:phone && engine === 'chromium', hasTouch:phone, reducedMotion:'reduce'
 });
 try {
  await c.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const p = await c.newPage();
  await p.goto(base);
  await p.locator('#hero-patch-action').press('Enter');
  const group=p.getByRole('combobox',{name:'Patch category',exact:true});
  await group.waitFor();
  assert.equal(await group.count(),1);
  assert.equal(await p.getByRole('group',{name:'Quick patch category',exact:true}).count(),0);
  const options=await group.locator('option').evaluateAll(els=>els.map(e=>e.value));
  assert.deepEqual(options,['ALL','Classes & Ascendancies','Skills','Support Gems','Weapons','Unique Items','Uniques & Items','Core Mechanics & Tree','Endgame & League','Monsters & QoL']);
  const ledger=require('../docs/poe2/ledger.json').entries;
  const layout=()=>group.evaluate(async el=>{
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   return {x,y,docY:y+scrollY,w:r.width,h:r.height,hit:el.contains(document.elementFromPoint(x,y)),focused:el===document.activeElement};
  });
  const expectedRows=(ver,source,cat)=>ledger.filter(e=>e.ver===ver&&(source==='ALL'||/^(Checked|Confirmed)/.test(e.source_status))&&(cat==='ALL'||(cat==='Weapons'?(e.cat==='Weapons'||(e.cat==='Unique Items'&&Array.isArray(e.weapon_family)&&e.weapon_family.length>0)):(e.cat===cat||(e.related_cats||[]).includes(cat)))));
  for(const ver of ['1.0.0','1.0.1']){
   await p.locator('#ver-p100').selectOption(ver);
   await group.selectOption('ALL');
   await group.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await group.press('Tab');await p.keyboard.press('Shift+Tab');
   const start=await layout();
   assert.ok(start.hit&&start.focused&&start.w>=44&&start.h>=44);
   const source=await p.locator('#source-p100').inputValue();
   assert.ok(['ALL','CHECKED'].includes(source));
   for(const cat of options){
    // The platform select popup is browser-owned. Use exact select values,
    // not simulated pointer selection of popup options, and retain native focus/hit proof.
    await group.selectOption(cat);
    const now=await layout(),rows=expectedRows(ver,source,cat);
    assert.equal(await group.inputValue(),cat);
    assert.ok(now.hit&&now.focused&&now.w>=44&&now.h>=44);
    assert.ok(Math.abs(now.y-start.y)<=1&&Math.abs(now.docY-start.docY)<=1,JSON.stringify({ver,cat,start,now}));
    assert.equal(await p.locator('#count-p100').innerText(),rows.length?'Showing 1–'+Math.min(25,rows.length)+' of '+rows.length+' matches':'0 matches');
    const ids=await p.locator('#container-p100 .entry-row').evaluateAll(els=>els.map(el=>el.dataset.eid));
    assert.equal(ids.length,Math.min(25,rows.length));
    assert.ok(ids.every(id=>rows.some(e=>e.id===id)));
    const family=p.locator('#weapon-family-p100');
    assert.equal(await family.isVisible(),cat==='Weapons');
    if(cat==='Weapons')assert.equal(await family.evaluate(el=>el.previousElementSibling.matches('.toolbar-row')),true);
   }
   assert.equal(await p.locator('#ver-p100').inputValue(),ver);
   assert.equal(await p.locator('#source-p100').inputValue(),source);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 } finally { await c.close(); }
}

(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE || (engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try {
  for(const w of [390,320,430,1920]){
   try {await run(b,w); console.log('PASS',engine,w);}
   catch(e){console.error('FAIL',engine,w,e.message);process.exitCode=1;}
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
