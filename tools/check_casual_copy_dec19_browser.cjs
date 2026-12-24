'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:launcher }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rally='Allies in your Presence gain added Attack damage equal to 10–12% of this weapon’s damage (Rally).';
(async()=>{
 const b=await launcher.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try {
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:width<400?760:960},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const settled=async loc=>{await loc.waitFor({state:'visible'}); return loc;};
  const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  await p.goto(base+'#page=classes');
  const range=p.locator('#page-classes.active #starter-playstyles [data-starter-lane="ranged"]');
  const summary=await settled(range.locator(':scope > summary'));
  assert.equal(await range.getAttribute('open'),null);
  assert.equal(await summary.locator('span').innerText(),'1.0 campaign guide · Poison preview · Older grenade guide');
  await summary.press('Enter');
  assert.notEqual(await range.getAttribute('open'),null);
  const links=range.locator(':scope > ul').getByRole('link');
  assert.deepEqual(await links.evaluateAll(els=>els.map(el=>el.getAttribute('href'))),[
   'https://www.poe-vault.com/poe2/mercenary/witchhunter/galvanic-rounds-leveling-build',
   'https://www.poe-vault.com/poe2/ranger/pathfinder/poison-leveling-build',
   'https://www.poe-vault.com/poe2/mercenary/gemling-legionnaire/grenadier-leveling-build']);
  const versions=await range.locator('small').allTextContents();
  assert.match(versions[0],/^1\.0 · Campaign/);
  assert.match(versions[1],/^1\.0 preview · Campaign/);
  assert.match(versions[2],/^0\.5 · Campaign/);
  const mana=range.locator('#galvanic-101-sustain-note');
  assert.match(await mana.innerText(),/Galvanic Rounds costs about 62% less Mana.*before dropping Mana Remnants or buying gear.*Keep your Mana Flask/);
  assert.equal(await mana.getByRole('link').getAttribute('href'),'#history-patch-101-24252');
  await p.keyboard.press('Tab');
  assert.equal(await links.first().evaluate(el=>el===document.activeElement),true);
  assert.ok(await overflow());
  await p.goto(base+'#page=tips');
  const box=p.locator('#page-tips.active #quick-1-0-tips').getByText('New or returning? Start here',{exact:true});
  await settled(box);
  const tips=p.locator('#page-tips.active #tip-old-campaign-checklist');
  if(!await tips.isVisible())await box.locator('xpath=..').press('Enter');
  await settled(tips);
  assert.match(await tips.locator('p').nth(1).innerText(),/^Before backtracking to Mystic Refuge, check the Act 3 World Map\. If the Scrying Pool icon shows it’s complete, you don’t need to go back for the pool\. The 1\.0 fix was to the map icon\.$/);
  assert.match(await tips.locator('p').first().innerText(),/Recruit the Ezomytes.*Recruit the Maraketh.*Recruit the Vaal.*Clearing the Way.*Howling Winds.*Siege of Oriath.*Qimah/);
  const pool=tips.getByRole('link',{name:'GGG: Act 3 map fix ↗',exact:true});
  assert.equal(await pool.getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Scrying%20Pool');
  assert.ok(await overflow());
  for(const [id,selector,expect,parry] of [
   ['holy-longsword','[data-reviewed-properties]','Purifies corpses on a killing hit. Purified corpses can’t be consumed. Only purified Undead or Demons explode for 10% of their maximum Life as Lightning Damage.',false],
   ['commander-sword','[data-item-current-implicits]',rally,true],
   ['imperial-sword','[data-item-current-implicits]',rally,true],
   ['corvus-mantle','[data-item-current-implicits]','Temporary Minion Skills can have 1–2 more minions summoned at once',false]
  ]){
   const key='base:'+id+':regular';
   await p.goto(base+'#item='+encodeURIComponent(key));
   const detail=p.locator('[id="item-panel-'+key+'"]');
   const row=await settled(detail.locator(selector).getByText(expect,{exact:true}));
   assert.equal(await row.count(),1,id);
   if(parry)assert.match(await detail.locator('[data-current-base-trait="granted_skill"]').innerText(),/Parry/,id);
   assert.ok(await overflow(),id);
  }
  const negative='base:vampiric-longsword:regular';
  await p.goto(base+'#item='+encodeURIComponent(negative));
  const ordinary=p.locator('[id="item-panel-'+negative+'"]');
  await settled(ordinary.locator('[data-item-current-implicits]'));
  const text=await ordinary.locator('[data-item-current-implicits]').innerText();
  assert.match(text,/8–12%/);
  assert.doesNotMatch(text,/Vampirically Boosted|30%/);
  await p.close(); console.log('PASS',engine,width,'exact ranged version, Scrying Pool, four item lines plus two-handed control');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
