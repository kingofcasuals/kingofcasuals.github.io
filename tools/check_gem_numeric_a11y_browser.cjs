const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_gem_numeric_a11y_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{for(const [width,height] of [[390,720],[640,450]]){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',req=>req.request().url().startsWith(base)?req.continue():req.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(10000);
   const nav=id=>p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
   const noHorizontalOverflow=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const focusEls=async loc=>assert.equal(await loc.evaluate(n=>document.activeElement===n),true);
   async function open(id,version,entity){
    await nav(id);
    const row=p.locator('.page-view.active [data-eid="'+id+'"]');
    const d=row.locator('details[data-gem-version="'+version+'"]');
    await d.locator('summary').press('Enter');
    const label=entity+' in patch '+version;
    const table=d.getByRole('table',{name:'Gem stat comparison for '+label,exact:true});
    const region=d.getByRole('region',{name:'Scrollable gem stat comparison for '+label,exact:true});
    await table.waitFor();
    assert.equal(await region.getByRole('table',{name:'Gem stat comparison for '+label,exact:true}).count(),1);
    await table.getByRole('columnheader',{name:'Property',exact:true}).waitFor();
    assert.ok(await table.getByRole('rowheader').count());
    return {d,region,table};
   }
   const historical=await open('p040-sk-ice-shot','0.4.0','Ice Shot');
   const links=historical.d.getByRole('link',{name:/^Read source ↗: Official · Ice Shot · patch 0\.4\.0 · Skill Changes/});
   assert.equal(await links.count(),4);
   assert.deepEqual(await links.allTextContents(),['Read source ↗','Read source ↗','Read source ↗','Read source ↗']);
   assert.match(await links.nth(0).getAttribute('aria-label'),/Physical-to-Cold conversion/);
   assert.match(await links.nth(1).getAttribute('aria-label'),/Ice Shot shard projectile count/);
   assert.match(await links.nth(2).getAttribute('aria-label'),/25% more Freeze buildup.*prior value.*not stated/);
   assert.match(await links.nth(0).getAttribute('href'),/3883495.*Ice%20Shot/);
   assert.match(await links.nth(1).getAttribute('href'),/3883495.*Shards%20now/);
   assert.match(await links.nth(2).getAttribute('href'),/3883495.*25%25%20more%20Freeze%20buildup/);
   assert.match(await links.nth(3).getAttribute('aria-label'),/old 0–20% more Attack Damage.*replaced by 0–30% more Magnitude of Chill inflicted/);
   assert.match(await links.nth(3).getAttribute('href'),/3883495.*Quality%20now%20grants%200%2D30%25/);
   const level=historical.d.getByRole('combobox',{name:'Published gem level'});
   await level.selectOption('20');
   await historical.table.getByRole('rowheader',{name:/Shard Projectiles/}).waitFor();
   const freezeHeader=historical.table.getByRole('rowheader',{name:'Freeze Buildup Level not specified by source',exact:true});
   await freezeHeader.waitFor();
   const freezeRow=freezeHeader.locator('..');
   const freezeCells=await freezeRow.getByRole('cell').allTextContents();
   assert.deepEqual(freezeCells.slice(0,2),['Not established','25% more']);
   assert.match(freezeCells[2],/notes-040-freeze-buildup/);
   await level.focus();
   for(const target of [historical.d.getByRole('combobox',{name:'Condition',exact:true}),historical.region,links.nth(0),links.nth(1),links.nth(2),links.nth(3)]){
    await p.keyboard.press('Tab');await focusEls(target);
   }
   const session=await ctx.newCDPSession(p);
   const {nodes}=await session.send('Accessibility.getFullAXTree');
   const exposed=(role,name)=>nodes.some(n=>!n.ignored&&n.role?.value===role&&n.name?.value===name);
   assert.ok(exposed('region','Scrollable gem stat comparison for Ice Shot in patch 0.4.0'));
   assert.ok(exposed('table','Gem stat comparison for Ice Shot in patch 0.4.0'));
   assert.ok(exposed('rowheader','Freeze Buildup Level not specified by source'));
   for(const link of await links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))))assert.ok(exposed('link',link));
   await session.detach();
   const current=await open('p100-sup-12-feeding-frenzy-ii','1.0.0','Feeding Frenzy II');
   await current.table.getByRole('columnheader',{name:'This patch',exact:true}).waitFor();
   const single=current.d.getByRole('link',{name:/^Read source ↗: Official · Feeding Frenzy II · patch 1\.0\.0 · Support Gem Changes/});
   assert.equal(await single.count(),1);
   assert.equal(await single.innerText(),'Read source ↗');
   await current.region.focus();await p.keyboard.press('Tab');await focusEls(single);
   const iceShot=await open('p100-new-ice-shot','1.0.0','Ice Shot');
   assert.equal(await iceShot.d.locator('summary').innerText(),'From the 1.0 patch notes (partial)');
   await iceShot.d.getByRole('combobox',{name:'Published gem level'}).selectOption('20');
   const shardRow=iceShot.table.getByRole('rowheader',{name:/^Shard projectile count Secondary shards · Gem level 20$/}).locator('..');
   await shardRow.waitFor();
   assert.deepEqual((await shardRow.getByRole('cell').allTextContents()).slice(0,2),['11','7']);
   const iceSource=iceShot.d.getByRole('link',{name:/^Read source ↗: Official · Ice Shot · patch 1\.0\.0 · Bow Skill Changes/});
   assert.equal(await iceSource.getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Ice%20Shot%3A%20Now%20offered');
   // Rain of Steel has client numbers but no verified official numerical profile.
   await nav('p100-sk-new-rain-of-steel');
   const noSource=p.locator('.page-view.active [data-eid="p100-sk-new-rain-of-steel"]');
   const client=noSource.locator('details[data-client-build="1.0.0.2"]');
   await client.locator('summary').press('Enter');
   await client.getByRole('table',{name:'Rain of Steel: Base Mana cost from the 1.0.0.2 game files',exact:true}).waitFor();
   assert.equal(await noSource.locator('.gem-number-drawer').count(),0,'Rain of Steel client values must not create an official numeric drawer');
   assert.equal(await noSource.getByRole('link',{name:/^Read source ↗:/}).count(),0,'Rain of Steel client values must not create an official source link');
   await noHorizontalOverflow();
   console.log('PASS '+width+'×'+height+': historical/1.0 AX comparison names and source labels, exact native tab order, no fake source on pending 1.0 row');
  }finally{await ctx.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
