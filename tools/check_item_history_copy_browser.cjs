'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const olderSource='https://github.com/repoe-fork/poe2/commit/1905f2adc28e07848cb925605c24e2c8bbf82197';
const generic='These records don’t establish 1.0 stats or availability.';
const cases=[
 {key:'base:bladed-spear:regular',name:'Bladed Spear',old:'base stats',past:/30–56/,now:/33–62/,current:'[data-item-base-observation]',note:generic},
 {key:'charm:golden-charm:regular',name:'Golden Charm',old:'base stats',past:/Maximum charges\s*80/,now:/Maximum charges\s*80/,current:'[data-item-charge-observation]',note:'See the 1.0 charges above.'},
 {key:'base:iron-ring:regular',name:'Iron Ring',old:'built-in modifiers',past:/Adds 1 to 4 Physical Damage to Attacks/,now:/Adds 1 to 4 Physical Damage to Attacks/,current:'[data-reviewed-properties]',note:generic},
 {key:'socketable:perfect-vision-rune:regular',name:'Perfect Vision Rune',old:'socket effects',past:/20% increased Life and Mana Recovery from Flasks/,archived:true,note:generic},
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width<500,reducedMotion:'reduce'});
  p.setDefaultTimeout(16000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const c of cases){
   await p.goto('about:blank');
   const hash='#item='+encodeURIComponent(c.key);
   await p.goto(base+hash,{waitUntil:'domcontentloaded'});
   const row=p.locator('[data-item-id='+JSON.stringify(c.key)+']').locator('..');
   const pane=row.getByRole('region',{name:c.name+' item details',exact:true});
   const hist=pane.locator('[data-item-historical-ranges]');
   const summary=hist.getByText('Older '+c.old+' (0.5.5.10)',{exact:true});
   await summary.waitFor();
   assert.match(await row.locator(':scope > p').first().innerText(),c.archived?/Older version/:/· 1\.0/);
   const link=hist.getByRole('link',{name:'Source for the older stats ↗',exact:true});
   assert.equal(await link.count(),0,'closed historical sources should not be accessible yet');
   if(c.current)assert.match(await pane.locator(c.current).innerText(),c.now,c.name+' current stats remain separate');
   if(c.key==='base:iron-ring:regular'){
    const current=pane.locator(c.current), exact=current.getByRole('link',{name:'Vaal item data ↗',exact:true});
    assert.equal(await exact.getAttribute('href'),'https://vaal.tools/items/ring_iron_ring/');
   }
   await summary.press('Enter');
   assert.ok(await summary.evaluate(el=>el===document.activeElement));
   assert.match(await hist.innerText(),c.past);
   assert.equal(await hist.getByText(c.note,{exact:true}).count(),1);
   assert.deepEqual((await hist.innerText()).match(/0\.5\.5\.10/g),['0.5.5.10'],c.name+' only the summary names the pinned version');
   assert.doesNotMatch(await hist.innerText(),/These (numbers are from|older base stats are from)/);
   assert.equal(await link.getAttribute('href'),olderSource);
   await p.keyboard.press('Tab');
   await p.waitForFunction(()=>document.activeElement?.textContent==='Source for the older stats ↗');
   await summary.press('Space');
   assert.equal(await hist.getAttribute('open'),null);
   assert.ok(await summary.evaluate(el=>el===document.activeElement));
   if(c.archived)assert.equal(await pane.locator('[data-item-base-observation],[data-item-charge-observation],[data-item-current-socket-effects]').count(),0);
   if(c.key==='charm:golden-charm:regular')assert.equal(await pane.locator('[data-item-charge-observation] > p').count(),0,'no caution added to verified charges');
   assert.equal(new URL(p.url()).hash,hash,'disclosure keyboard interaction preserves direct link');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  // The exact two reviewed summaries are visible before opening Details.
  // Do not fetch their shards to paint the summaries, or copy to parent/older items.
  await p.goto('about:blank');
  const requested=[]; p.on('request',r=>requested.push(r.url()));
  await p.goto(base+'#items',{waitUntil:'domcontentloaded'});
  const q=p.getByRole('textbox',{name:'Search item catalogue'}),version=p.getByRole('combobox',{name:'Version'});
  const card=id=>p.locator('[data-item-id='+JSON.stringify(id)+']').locator('..');
  const detail=id=>p.locator('[data-item-id='+JSON.stringify(id)+']');
  const effect=id=>card(id).locator(':scope > [data-item-effect-hint]');
  const status=p.locator('[data-item-status]');
  const gold='unique:goldrim:regular',rm='unique:goldrim:runemastered',iron='base:iron-ring:regular';
  const expected={ [gold]:'+25–35% to all Elemental Resistances',[iron]:'Adds 1–4 Physical Damage to Attacks · Level 1'};
  const checkClosed=async(id)=>{
   await detail(id).waitFor();
   assert.equal(await detail(id).getAttribute('aria-expanded'),'false');
   await effect(id).scrollIntoViewIfNeeded();
   assert.equal(await effect(id).innerText(),expected[id]);
   assert.ok(await effect(id).isVisible());
   assert.equal(await effect(id).count(),1);
   assert.ok(await effect(id).evaluate(n=>{const r=n.getBoundingClientRect(),a=n.closest('article').getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=a.left-1&&r.right<=a.right+1&&document.documentElement.scrollWidth<=innerWidth+1;}));
  };
  await q.fill('Goldrim');
  await checkClosed(gold);
  await detail(rm).waitFor();
  assert.equal(await status.innerText(),'Showing 1–2 of 2 matching items.');
  assert.equal(await effect(rm).count(),0);
  assert.equal(await card(gold).locator('[data-item-equip-hint]').count(),1);
  assert.equal(await card(gold).locator('[data-item-card-art]').count(),1);
  assert.equal(await card(rm).locator('[data-standard-item-image-reference]').count(),1);
  assert.equal(requested.filter(u=>u.includes('/unique--goldrim--regular.')||u.includes('/unique--goldrim--runemastered.')).length,0);
  await detail(gold).press('Enter');
  const goldPane=card(gold).getByRole('region',{name:'Goldrim item details',exact:true});
  await goldPane.locator('[data-current-unique-reference]').waitFor();
  assert.match(await goldPane.locator('[data-current-unique-reference]').innerText(),/\+\(25–35\)% to all Elemental Resistances/);
  await p.goBack();
  await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,gold);
  await checkClosed(gold);
  assert.equal(await q.inputValue(),'Goldrim');
  await version.selectOption('all');await checkClosed(gold);assert.equal(await effect(rm).count(),0);
  await version.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  await version.selectOption('current');await q.fill('Iron Ring');
  await checkClosed(iron);
  assert.equal(await status.innerText(),'Showing 1–1 of 1 matching item.');
  assert.equal(await card(iron).locator('[data-item-card-art]').count(),1);
  assert.equal(requested.filter(u=>u.includes('/base--iron-ring--regular.')).length,0);
  await detail(iron).press('Enter');
  const ironPane=card(iron).getByRole('region',{name:'Iron Ring item details',exact:true});
  await ironPane.locator('[data-reviewed-properties]').waitFor();
  assert.match(await ironPane.locator('[data-reviewed-properties]').innerText(),/Adds 1 to 4 Physical Damage to Attacks/);
  assert.equal(await ironPane.locator('[data-reviewed-properties]').getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/ring_iron_ring/');
  await p.goBack();await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id,iron);await checkClosed(iron);
  assert.equal(await q.inputValue(),'Iron Ring');
  await version.selectOption('all');await checkClosed(iron);
  await version.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  await version.selectOption('current');
  for(const [query,id] of [['Felt Cap','base:felt-cap:regular'],['Prized Pain','unique:prized-pain:regular'],['Two-Stone Ring','base:two-stone-ring-cold-and-lightning-resistance:regular']]){
   await q.fill(query);await detail(id).waitFor();assert.equal(await p.locator('[data-item-effect-hint]').count(),0);
  }
  console.log('PASS',engine,width,'current/history scope, distinct old evidence, exact citation, keyboard and direct links; two exact closed-card effects and no eager detail request');
  await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
