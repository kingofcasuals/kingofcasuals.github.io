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

  // Exact Act 1 power pickups, not an extrapolation of the old Interludes.
  const rewards=p.locator('#page-tips.active #act1-permanent-rewards'),rewardSummary=rewards.locator(':scope > summary');
  const rewardRows=rewards.locator('ol > li'),migrationSummary=box.locator('xpath=..');
  assert.equal(await rewardSummary.locator('span').first().innerText(),'Act 1 permanent rewards');
  assert.equal(await rewards.evaluate(el=>el.open),false);
  assert.equal(await rewardRows.first().isVisible(),false);
  await migrationSummary.press('Enter');assert.equal(await tips.isVisible(),false);
  const rewardOrigin=await p.evaluate(()=>[location.hash,history.length]);
  await p.keyboard.press('Tab');assert.ok(await rewardSummary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await rewards.evaluate(el=>el.open),true);
  assert.equal(await rewardRows.count(),5);
  const expected=[["Clearfell","https://poe2db.tw/us/Clearfell","Defeat Beira of the Rotten Pack. Use the Head of the Winter Wolf.","+10% Cold Resistance"],["Hunting Grounds","https://poe2db.tw/us/Hunting_Grounds","Defeat the Crowbell. Use the Book of Specialisation.","2 Weapon Set Passive Skill Points"],["Freythorn","https://poe2db.tw/us/Freythorn","Defeat the King in the Mists. Use the Gembloom Skull.","+30 to maximum Spirit"],["Ogham Farmlands","https://poe2db.tw/us/The_Lost_Lute","Find Una’s Lute and return it to Una in Clearfell Encampment. Use the Book of Specialisation.","2 Weapon Set Passive Skill Points"],["Ogham Manor","https://poe2db.tw/us/Ogham_Manor","Defeat Candlemass, the Living Rite. Use Candlemass’ Essence.","+20 to maximum Life"]];
  assert.deepEqual(await rewardRows.evaluateAll(rows=>rows.map(row=>{
   const link=row.querySelector('a'),strong=row.querySelectorAll('strong');
   return [link.textContent,link.getAttribute('href'),row.querySelector('p').childNodes[1].textContent.trim().replace(/^— /,''),strong[1].textContent];
  })),expected);
  assert.deepEqual(await rewardRows.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),Array(5).fill(['_blank','noopener noreferrer']));
  const data=rewards.getByRole('link',{name:'1.0.1 campaign reward data ↗',exact:true});
  assert.equal(await data.getAttribute('href'),'https://poexile.com/campaign/rewards/');
  assert.deepEqual(await data.evaluate(a=>[a.target,a.rel]),['_blank','noopener noreferrer']);
  assert.equal(await rewardRows.evaluateAll(rows=>rows.every(row=>row.getClientRects().length>0)),true);
  assert.ok(await overflow());
  await p.keyboard.press('Tab');
  const firstSource=rewardRows.first().locator('a');
  assert.ok(await firstSource.evaluate(el=>{
   const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }));
  await p.keyboard.press('Shift+Tab');assert.ok(await rewardSummary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Space');assert.equal(await rewards.evaluate(el=>el.open),false);
  assert.equal(await rewardRows.first().isVisible(),false);
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),rewardOrigin);
  assert.equal(await p.locator('#tip-campaign-bonus-respec').count(),1);
  assert.equal(await p.locator('#campaign-bonus-clip').count(),1);
  assert.equal(await p.locator('#tip-first-ascendancy').count(),1);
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
  await p.close(); console.log('PASS',engine,width,'exact ranged version, Scrying Pool, five Act 1 rewards, four item lines plus two-handed control');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
