'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:launcher }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rally='Allies in your Presence gain added Attack damage equal to 10–12% of this weapon’s damage (Rally).';
// Forward must prove the actual active standalone document, even if a browser
// does not expose the current history entry's URL. No other identity is optional.
function assertStandalonePointerForward(actual,arrived,destination,expectedHeading,expectedCanonical){
 assert.deepEqual([actual.key,actual.index],[arrived.key,arrived.index]);
 assert.deepEqual([actual.href,actual.documentURL],[destination,destination]);
 assert.ok(actual.ready==='interactive'||actual.ready==='complete',actual.ready);
 assert.deepEqual(actual.headings,[{text:expectedHeading,visible:true}]);
 assert.deepEqual(actual.canonicals,[expectedCanonical]);
 assert.equal(actual.scripts,0);
 assert.ok(actual.url===destination||actual.url===null,JSON.stringify(actual));
}
(async()=>{
 const b=await launcher.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try {
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:width<400?760:960},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  // Passive, bounded fixture-only cross-document trace. It is dormant until
  // the existing trusted standalone CTA activation; print only on failure.
  const installStandaloneTrace=page=>page.addInitScript(()=>{
   const key='koc-test-standalone-return-trace-v1';
   const label=node=>node&&({tag:node.tagName||null,id:node.id||null});
   const safeURL=url=>{if(typeof url!=='string'||!url)return null;try{const u=new URL(url,location.href);return u.origin===location.origin?u.pathname+u.hash:'other-origin';}catch{return null;}};
   const entryInfo=e=>e&&({key:e.key??null,index:e.index??null,url:safeURL(e.url)});
   const marker=e=>{try{const m=e?.getState()?.tipsStandaloneOrigin;return m&&({id:m.id,key:m.key,from:safeURL(m.from),to:safeURL(m.to),y:m.y,docTop:m.docTop,destinationKey:m.destinationKey??null,pointer:m.pointer===true,hasToken:typeof m.token==='string'});}catch{return null;}};
   const record=(type,event,extra={})=>{
    try{
     const stored=sessionStorage.getItem(key);if(stored===null)return;
     const ring=JSON.parse(stored),nav=window.navigation,e=nav?.currentEntry;
     ring.push({type,t:Math.round(performance.now()),documentTime:performance.timeOrigin,url:location.pathname+location.hash,
      trusted:event?.isTrusted??null,active:label(document.activeElement),target:label(event?.target),ready:document.readyState,
      entry:entryInfo(e),origin:marker(e),...extra});
     sessionStorage.setItem(key,JSON.stringify(ring.slice(-24)));return true;
    }catch{/* Diagnostic must never affect native actions. */}
   };
   for(const type of ['pageshow','pagehide','popstate','hashchange','focusin','focusout','pointerdown','click','keydown','input','wheel'])
    window.addEventListener(type,event=>record(type,event,{
     persisted:event.persisted??null,key:type==='keydown'?(['Enter','Tab','Shift'].includes(event.key)?event.key:'other'):null,
     detail:type==='click'?event.detail:null,defaultPrevented:event.defaultPrevented,
     pointer:type==='click'||type==='pointerdown'?{x:event.clientX,y:event.clientY,button:event.button}:null,
     activation:window.navigation?.activation?.navigationType??null
    }),{capture:true,passive:true});
   try{
    window.navigation?.addEventListener('navigate',event=>{
     try{
      if(record('navigate',event,{navigationType:event.navigationType,userInitiated:event.userInitiated??null,
       sameDocument:event.destination?.sameDocument??null,destination:entryInfo(event.destination),
       source:label(event.sourceElement),defaultPrevented:event.defaultPrevented}))
       event.signal?.addEventListener('abort',()=>record('navigate-abort',null),{once:true});
     }catch{/* Diagnostic only. */}
    },{passive:true});
    window.navigation?.addEventListener('currententrychange',event=>{
     try{record('currententrychange',event,{navigationType:event.navigationType??null,from:entryInfo(event.from)});}catch{/* Diagnostic only. */}
    },{passive:true});
   }catch{/* Browser has no Navigation events. */}
  });
  await installStandaloneTrace(p);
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
  const box=p.locator('#page-tips.active #quick-1-0-tips').getByText('Returning player? Check your old character',{exact:true});
  await settled(box);
  const publishedWork=p.locator('#page-tips.active .published-work');
  assert.equal(await publishedWork.count(),1);
  assert.deepEqual(await publishedWork.locator('a').evaluateAll(as=>as.map(a=>[a.getAttribute('href'),a.target,a.rel])),[
   ["https://www.poe-vault.com/poe2/mercenary/gemling-legionnaire/grenadier-leveling-build","_blank","noopener noreferrer"],
   ["https://www.poe-vault.com/poe2/witch/blood-mage/witch-detonate-dead-leveling","_blank","noopener noreferrer"],
   ["https://www.poe-vault.com/poe2/news/path-of-exile-2-1-0-release-date-platforms-and-everything-ggg-has-confirmed-for-december-11","_blank","noopener noreferrer"],
   ["https://www.poe-vault.com/poe2/news/path-of-exile-2-1-0-finishes-the-campaign-and-lets-players-siege-100-castles","_blank","noopener noreferrer"],
   ["https://www.poe-vault.com/poe2/news/path-of-exile-2-registration-rewards-sign-up-before-december-11-for-the-soulflame-cosmetics","_blank","noopener noreferrer"],
   ["https://www.poe-vault.com/poe2/news/all-path-of-exile-2-guides-on-poe-vault","_blank","noopener noreferrer"],
   ["https://www.poe-vault.com/poe2/news/","_blank","noopener noreferrer"]
  ]);
  assert.equal(await p.locator('#page-tips.active a[href="https://www.icy-veins.com/last-epoch/emp1241-last-epoch-guide-hub"],#page-tips.active a[href="https://www.icy-veins.com/"]').count(),0);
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
  const actLayout=async()=>p.locator('#page-tips.active .campaign-reward-acts').evaluate(group=>{
   const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
   return {group:rect(group),cards:[...group.querySelectorAll(':scope > details')].map(card=>({id:card.id,open:card.open,...rect(card)}))};
  });
  const withinActLayout=layout=>assert.ok(layout.cards.every(c=>c.left>=layout.group.left-.5&&c.right<=layout.group.right+.5&&c.width>0),JSON.stringify(layout));
  const fullActWidth=(layout,index)=>{withinActLayout(layout);assert.ok(Math.abs(layout.cards[index].width-layout.group.width)<=1,JSON.stringify(layout));};
  const closedActs=await actLayout();
  assert.deepEqual(closedActs.cards.map(c=>c.id),Array.from({length:6},(_,i)=>'act'+(i+1)+'-permanent-rewards'));
  assert.ok(closedActs.cards.every(c=>!c.open));
  withinActLayout(closedActs);
  if(width===1920){
   for(let i=0;i<6;i+=2){
    const left=closedActs.cards[i],right=closedActs.cards[i+1];
    assert.ok(Math.abs(left.top-right.top)<=1&&Math.abs(left.right+14-right.left)<=1&&
     Math.abs(left.left-closedActs.group.left)<=1&&Math.abs(right.right-closedActs.group.right)<=1&&
     Math.abs(left.width-right.width)<=1,JSON.stringify(closedActs));
    if(i)assert.ok(left.top>=Math.max(closedActs.cards[i-2].bottom,closedActs.cards[i-1].bottom)+13,JSON.stringify(closedActs));
   }
  }else{
   for(let i=0;i<6;i++){
    fullActWidth(closedActs,i);
    if(i)assert.ok(closedActs.cards[i].top>=closedActs.cards[i-1].bottom,JSON.stringify(closedActs));
   }
  }
  await p.keyboard.press('Tab');assert.ok(await rewardSummary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await rewards.evaluate(el=>el.open),true);
  const openFirstAct=await actLayout();fullActWidth(openFirstAct,0);
  assert.ok(openFirstAct.cards.slice(1).every(c=>!c.open&&c.top>=openFirstAct.cards[0].bottom),JSON.stringify(openFirstAct));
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

  // Act 2 stays separate and closed; open only this act with the next native Tab.
  const act2=p.locator('#page-tips.active #act2-permanent-rewards'),act2Summary=act2.locator(':scope > summary');
  const act2Rows=act2.locator('ol > li');
  assert.equal(await act2Summary.locator('span').first().innerText(),'Act 2 permanent rewards');
  assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act2Rows.first().isVisible(),false);
  assert.ok(await rewardSummary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Tab');assert.ok(await act2Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await act2.evaluate(el=>el.open),true);
  assert.equal(await rewards.evaluate(el=>el.open),false);
  const openSecondAct=await actLayout();fullActWidth(openSecondAct,0);fullActWidth(openSecondAct,1);
  assert.ok(openSecondAct.cards.slice(2).every(c=>!c.open&&c.top>=openSecondAct.cards[1].bottom)&&
   openSecondAct.cards[1].top>=openSecondAct.cards[0].bottom,JSON.stringify(openSecondAct));
  assert.equal(await act2Rows.count(),4);
  const act2Expected=[["Keth","https://poe2db.tw/us/Keth","Defeat Kabala, Constrictor Queen. Use the Book of Specialisation.","2 Weapon Set Passive Skill Points"],["Valley of the Titans","https://poe2db.tw/us/Valley_of_the_Titans","Find the Kabala Clan Relic in Keth and the Sun Clan Relic in the Bone Pits. Put both in the altar and choose one bonus.","+1 Charm Slot and either 30% increased Charm Charges gained (Kabala) or 30% increased Charm Effect Duration (Sun)"],["Deshar","https://poe2db.tw/us/Traditions_Toll","Find the Final Letter and take it to Shambrin at the Ardura Caravan. Speak to her for the Book of Specialisation, then use it.","2 Weapon Set Passive Skill Points"],["The Spires of Deshar","https://poe2db.tw/us/The_Spires_of_Deshar","Interact with the Sisters of Garukhan shrine.","+10% Lightning Resistance"]];
  assert.deepEqual(await act2Rows.evaluateAll(rows=>rows.map(row=>{
   const link=row.querySelector('a'),strong=row.querySelectorAll('strong');
   return [link.textContent,link.getAttribute('href'),row.querySelector('p').childNodes[1].textContent.trim().replace(/^— /,''),strong[1].textContent];
  })),act2Expected);
  assert.deepEqual(await act2Rows.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),Array(4).fill(['_blank','noopener noreferrer']));
  const act2Data=act2.getByRole('link',{name:'1.0.1 campaign reward data ↗',exact:true});
  assert.equal(await act2Data.getAttribute('href'),'https://poexile.com/campaign/rewards/');
  assert.deepEqual(await act2Data.evaluate(a=>[a.target,a.rel]),['_blank','noopener noreferrer']);
  assert.equal(await act2Rows.evaluateAll(rows=>rows.every(row=>row.getClientRects().length>0)),true);
  assert.ok(await overflow());
  await p.keyboard.press('Tab');const firstAct2Source=act2Rows.first().locator('a');
  assert.ok(await firstAct2Source.evaluate(el=>{
   const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }));
  await p.keyboard.press('Shift+Tab');assert.ok(await act2Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Space');assert.equal(await act2.evaluate(el=>el.open),false);
  assert.equal(await act2Rows.first().isVisible(),false);
  assert.equal(await rewards.evaluate(el=>el.open),false);
  assert.ok(await act2Summary.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),rewardOrigin);
  assert.ok(await overflow());

  // Act 3 stays separate and closed; open only this act with the next native Tab.
  const act3=p.locator('#page-tips.active #act3-permanent-rewards'),act3Summary=act3.locator(':scope > summary');
  const act3Rows=act3.locator('ol > li');
  assert.equal(await act3Summary.locator('span').first().innerText(),'Act 3 permanent rewards');
  assert.equal(await act3.evaluate(el=>el.open),false);assert.equal(await act3Rows.first().isVisible(),false);
  assert.ok(await act2Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Tab');assert.ok(await act3Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await act3.evaluate(el=>el.open),true);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);
  assert.equal(await act3Rows.count(),5);
  const act3Expected=[["Jungle Ruins","https://poe2db.tw/us/Jungle_Ruins","Defeat Mighty Silverfist. Use the Book of Specialisation.","2 Weapon Set Passive Skill Points"],["The Venom Crypts","https://poe2db.tw/us/The_Slithering_Dead","Find the Corpse-snake Venom and take it to Servi. Choose and drink one Venom Draught.","25% increased Stun Threshold (Stone), 30% increased Elemental Ailment Threshold (Veil), or 25% increased Mana Regeneration Rate (Clarity)"],["Jiquani’s Machinarium","https://poe2db.tw/us/Jiquanis_Machinarium","Defeat Blackjaw, the Remnant. Use The Flame Core.","+10% Fire Resistance"],["The Azak Bog","https://poe2db.tw/us/The_Azak_Bog","Defeat Ignagduk, the Bog Witch. Use the Gemrot Skull.","+30 to maximum Spirit"],["Aggorat","https://poe2db.tw/us/Aggorat","Defeat enemies until you find the Sacrificial Heart. Pick up the Sacrificial Dagger and use both at the Blood Sacrifice altar.","2 Weapon Set Passive Skill Points"]];
  assert.deepEqual(await act3Rows.evaluateAll(rows=>rows.map(row=>{
   const link=row.querySelector('a'),strong=row.querySelectorAll('strong');
   return [link.textContent,link.getAttribute('href'),row.querySelector('p').childNodes[1].textContent.trim().replace(/^— /,''),strong[1].textContent];
  })),act3Expected);
  assert.deepEqual(await act3Rows.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),Array(5).fill(['_blank','noopener noreferrer']));
  const act3Data=act3.getByRole('link',{name:'1.0.1 campaign reward data ↗',exact:true});
  assert.equal(await act3Data.getAttribute('href'),'https://poexile.com/campaign/rewards/');
  assert.deepEqual(await act3Data.evaluate(a=>[a.target,a.rel]),['_blank','noopener noreferrer']);
  assert.equal(await act3Rows.evaluateAll(rows=>rows.every(row=>row.getClientRects().length>0)),true);
  assert.ok(await overflow());
  await p.keyboard.press('Tab');const firstAct3Source=act3Rows.first().locator('a');
  assert.ok(await firstAct3Source.evaluate(el=>{
   const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }));
  await p.keyboard.press('Shift+Tab');assert.ok(await act3Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Space');assert.equal(await act3.evaluate(el=>el.open),false);
  assert.equal(await act3Rows.first().isVisible(),false);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);
  assert.ok(await act3Summary.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),rewardOrigin);
  assert.ok(await overflow());

  // Act 4 stays separate and closed; open only this act with the next native Tab.
  const act4=p.locator('#page-tips.active #act4-permanent-rewards'),act4Summary=act4.locator(':scope > summary');
  const act4Rows=act4.locator('ol > li');
  assert.equal(await act4Summary.locator('span').first().innerText(),'Act 4 permanent rewards');
  assert.equal(await act4.evaluate(el=>el.open),false);assert.equal(await act4Rows.first().isVisible(),false);
  assert.ok(await act3Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Tab');assert.ok(await act4Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await act4.evaluate(el=>el.open),true);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act3.evaluate(el=>el.open),false);
  assert.equal(await act4Rows.count(),6);
  const act4Expected=[["Whakapanu Island","https://poe2db.tw/us/Tribal_Medicine","Defeat the Great White One. Pick up the Shark Fin and take it to Kaimana in Ngakanu or later in Kingsmarch. Choose and use one Lesson.","Kaom: 30% increased global Armour, Evasion and Energy Shield. Or Rakiata: 15% of Armour also applies to Elemental Damage, gain Deflection Rating equal to 12% of Evasion Rating, and 12% faster start of Energy Shield Recharge"],["Abandoned Prison","https://poe2db.tw/us/Abandoned_Prison","Find the Chapel Key and enter the Chapel. Clear the enemies and choose one blessing from the Goddess of Justice.","30% increased Life Recovery from Flasks or 30% increased Mana Recovery from Flasks"],["Eye of Hinekora","https://poe2db.tw/us/Eye_of_Hinekora","Find Navali’s Rest in the Silent Hall and pay your respects.","5% increased maximum Mana"],["Halls of the Dead","https://poe2db.tw/us/Halls_of_the_Dead","Complete Tawhoa’s, Tasalio’s and Ngamahu’s tests. Turn each Blank Tattoo in to a Hinekora Totem or Navali at the Trial. Choose and use one tattoo per test.","Tawhoa: +5 Dexterity or +5% Lightning Resistance. Tasalio: +5 Intelligence or +5% Cold Resistance. Ngamahu: +5 Strength or +5% Fire Resistance"],["Trial of the Ancestors","https://poe2db.tw/us/Trial_of_the_Ancestors","Defeat Yama the White and pick up the Silver Coin. Finish the Trial, speak to Navali and use the Tattoo of Hinekora if you have not already earned this reward.","2 Weapon Set Passive Skill Points"],["Journey’s End","https://poe2db.tw/us/Dark_Mists","Complete Dark Mists: defeat Captain Hartlin, take the Verisium Ingots to Dannig for Spikes, use them to free Freya and defeat Omniphobia. Return to Tujen in Kingsmarch and use the Mist-shrouded Tome.","2 Weapon Set Passive Skill Points"]];
  assert.deepEqual(await act4Rows.evaluateAll(rows=>rows.map(row=>{
   const link=row.querySelector('a'),strong=row.querySelectorAll('strong');
   return [link.textContent,link.getAttribute('href'),row.querySelector('p').childNodes[1].textContent.trim().replace(/^— /,''),strong[1].textContent];
  })),act4Expected);
  assert.deepEqual(await act4Rows.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),Array(6).fill(['_blank','noopener noreferrer']));
  const act4Data=act4.getByRole('link',{name:'1.0.1 campaign reward data ↗',exact:true});
  assert.equal(await act4Data.getAttribute('href'),'https://poexile.com/campaign/rewards/');
  assert.deepEqual(await act4Data.evaluate(a=>[a.target,a.rel]),['_blank','noopener noreferrer']);
  assert.equal(await act4Rows.evaluateAll(rows=>rows.every(row=>row.getClientRects().length>0)),true);
  assert.ok(await overflow());
  await p.keyboard.press('Tab');const firstAct4Source=act4Rows.first().locator('a');
  assert.ok(await firstAct4Source.evaluate(el=>{
   const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }));
  await p.keyboard.press('Shift+Tab');assert.ok(await act4Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Space');assert.equal(await act4.evaluate(el=>el.open),false);
  assert.equal(await act4Rows.first().isVisible(),false);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act3.evaluate(el=>el.open),false);
  assert.ok(await act4Summary.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),rewardOrigin);
  assert.ok(await overflow());

  // Act 5 stays separate and closed; open only this act with the next native Tab.
  const act5=p.locator('#page-tips.active #act5-permanent-rewards'),act5Summary=act5.locator(':scope > summary');
  const act5Rows=act5.locator('ol > li');
  assert.equal(await act5Summary.locator('span').first().innerText(),'Act 5 permanent rewards');
  assert.equal(await act5.evaluate(el=>el.open),false);assert.equal(await act5Rows.first().isVisible(),false);
  assert.ok(await act4Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Tab');assert.ok(await act5Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await act5.evaluate(el=>el.open),true);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act3.evaluate(el=>el.open),false);assert.equal(await act4.evaluate(el=>el.open),false);
  assert.equal(await act5Rows.count(),4);
  const act5Expected=[["The Cisterns","https://poe2db.tw/us/Restoring_the_Supply","Speak to Elwynian about the well in the Hideaway. Destroy the Roach Nests on the Waterwheel, return to Elwynian and drink the Mysterious Vial.","5% increased maximum Life"],["The Grand Arena","https://poe2db.tw/us/Dear_Veronica","Summon and speak to Cedrus at the Plaza of Patrons. Enter the arena, defeat Thrax, Cyclops of Trarthus, and pick up Veronica. Return to the Hideaway, take the Book of Specialisation from Cedrus or Elwynian and use it.","2 Weapon Set Passive Skill Points"],["Blighted Crypt","https://poe2db.tw/us/The_Blighted","Enter from the Hallowed Tombs. Summon and speak to Elwynian. Defeat the swarming monsters to destroy the Heart of the Blight, then defeat the Blighted Revulsion. Pick up and use the Gemcrust Skull.","+40 maximum Spirit"],["Den of Pleasure","https://poe2db.tw/us/Pleasure_and_Pain","Enter from the Fallen Estates or the Undercroft. Defeat Armando, the Showman, at the Theater of Flesh, then pick up and use the Book of Specialisation.","2 Weapon Set Passive Skill Points"]];
  assert.deepEqual(await act5Rows.evaluateAll(rows=>rows.map(row=>{
   const link=row.querySelector('a'),strong=row.querySelectorAll('strong');
   return [link.textContent,link.getAttribute('href'),row.querySelector('p').childNodes[1].textContent.trim().replace(/^— /,''),strong[1].textContent];
  })),act5Expected);
  assert.deepEqual(await act5Rows.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),Array(4).fill(['_blank','noopener noreferrer']));
  const act5Data=act5.getByRole('link',{name:'1.0.1 campaign reward data ↗',exact:true});
  assert.equal(await act5Data.getAttribute('href'),'https://poexile.com/campaign/rewards/');
  assert.deepEqual(await act5Data.evaluate(a=>[a.target,a.rel]),['_blank','noopener noreferrer']);
  assert.equal(await act5Rows.evaluateAll(rows=>rows.every(row=>row.getClientRects().length>0)),true);
  assert.ok(await overflow());
  await p.keyboard.press('Tab');const firstAct5Source=act5Rows.first().locator('a');
  assert.ok(await firstAct5Source.evaluate(el=>{
   const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }));
  await p.keyboard.press('Shift+Tab');assert.ok(await act5Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Space');assert.equal(await act5.evaluate(el=>el.open),false);
  assert.equal(await act5Rows.first().isVisible(),false);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act3.evaluate(el=>el.open),false);assert.equal(await act4.evaluate(el=>el.open),false);
  assert.ok(await act5Summary.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),rewardOrigin);
  assert.ok(await overflow());

  // Act 6 stays separate and closed; open only this act with the next native Tab.
  const act6=p.locator('#page-tips.active #act6-permanent-rewards'),act6Summary=act6.locator(':scope > summary');
  const act6Rows=act6.locator('ol > li');
  assert.equal(await act6Summary.locator('span').first().innerText(),'Act 6 permanent rewards');
  assert.equal(await act6.evaluate(el=>el.open),false);assert.equal(await act6Rows.first().isVisible(),false);
  assert.ok(await act5Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Tab');assert.ok(await act6Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');assert.equal(await act6.evaluate(el=>el.open),true);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act3.evaluate(el=>el.open),false);assert.equal(await act4.evaluate(el=>el.open),false);assert.equal(await act5.evaluate(el=>el.open),false);
  assert.equal(await act6Rows.count(),2);
  const act6Expected=[["Oriana’s Dream","https://poe2db.tw/us/Orianas_Dream","Finish Asala’s, Doryani’s and Tavakai’s dreams, then speak to the Hooded One in the Corrupted Expanse. Defeat Oriana, the Fractured, at the Church of the Fractured. Pick up and use the Book of Specialisation.","2 Weapon Set Passive Skill Points"],["The Ziggurat Refuge","https://poe2db.tw/us/Legacy_of_the_Precursors","Defeat the Beast in the Nexus of Nightmare and speak to Doryani. Travel to the Ziggurat Refuge using the Act 6 World Map. Speak to Doryani again, take the Book of Specialisation and use it.","2 Weapon Set Passive Skill Points"]];
  assert.deepEqual(await act6Rows.evaluateAll(rows=>rows.map(row=>{
   const link=row.querySelector('a'),strong=row.querySelectorAll('strong');
   return [link.textContent,link.getAttribute('href'),row.querySelector('p').childNodes[1].textContent.trim().replace(/^— /,''),strong[1].textContent];
  })),act6Expected);
  assert.deepEqual(await act6Rows.locator('a').evaluateAll(as=>as.map(a=>[a.target,a.rel])),Array(2).fill(['_blank','noopener noreferrer']));
  const act6Data=act6.getByRole('link',{name:'1.0.1 campaign route ↗',exact:true});
  assert.equal(await act6Data.getAttribute('href'),'https://poexile.com/campaign/');
  assert.deepEqual(await act6Data.evaluate(a=>[a.target,a.rel]),['_blank','noopener noreferrer']);
  assert.equal(await act6Rows.evaluateAll(rows=>rows.every(row=>row.getClientRects().length>0)),true);
  assert.ok(await overflow());
  await p.keyboard.press('Tab');const firstAct6Source=act6Rows.first().locator('a');
  assert.ok(await firstAct6Source.evaluate(el=>{
   const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return el===document.activeElement&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
  }));
  await p.keyboard.press('Shift+Tab');assert.ok(await act6Summary.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Space');assert.equal(await act6.evaluate(el=>el.open),false);
  assert.equal(await act6Rows.first().isVisible(),false);
  assert.equal(await rewards.evaluate(el=>el.open),false);assert.equal(await act2.evaluate(el=>el.open),false);assert.equal(await act3.evaluate(el=>el.open),false);assert.equal(await act4.evaluate(el=>el.open),false);assert.equal(await act5.evaluate(el=>el.open),false);
  assert.ok(await act6Summary.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),rewardOrigin);
  assert.ok(await overflow());
  // Practical first-night answers stay inside their existing, independently opened disclosures.
  const beginnerCases=[["New player? First session","tip-fresh-campaign-instance","Need a fresh campaign area?",["On mouse and keyboard, Ctrl-click the area on the waypoint map or Ctrl-click its entrance. In Instance Manager, choose NEW for a fresh area with new layout and monsters. ENTER returns to an existing copy if it’s still available. Pick up loot you want to keep before leaving."],[["Instance Manager walkthrough ↗","https://allthings.how/path-of-exile-2-how-to-reset-instance/"]]],["Combat, controls and travel shortcuts","tip-bind-new-skill","Got a new skill?",["Mouse and keyboard: click a skill slot on your skill bar and select the new skill. Controller: open Skills, highlight the skill and follow the Bind prompt. Choose the slot and confirm. Check that the skill is on your bar before fighting."],[["PC controls ↗","https://allthings.how/path-of-exile-2-pc-controls/"],["Controller binding walkthrough ↗","https://poexile.com/controller/bind-a-skill/"]]],["Gear and passive tree checks","tip-unwanted-gear","What do I do with unwanted gear?",["Keep upgrades and useful crafting bases first. Need gold? Sell spare gear to a town vendor. If an item has sockets or quality, the Salvage Bench can turn it into Artificer’s Shards or quality currency. Bring Renly his Smithing Tools from Ogham Village to unlock the bench.","Want crafting shards instead? Choose Disenchant Items at Una in Act 1. Blue (Magic) gear gives Transmutation Shards; yellow (Rare) gear gives Regal Shards. Salvaging and disenchanting destroy the selected item, so choose one. Check Uniques before getting rid of them.","Already have a Merchant’s Tab in a trade league? Talk to Ange in your hideout, choose Manage Shop, put gear in the tab and price each item. Check the amount and currency before listing. Collect sales from Earnings. Use the Currency Exchange for eligible currency instead."],[["Salvage and disenchant ↗","https://poe2explained.com/mechanics/salvage-and-gold/"],["Finding the Forge ↗","https://poe2db.tw/us/Finding_the_Forge"],["GGG trading FAQ ↗","https://www.pathofexile.com/forum/view-thread/3828185"]]],["Combat, controls and travel shortcuts","tip-vaal-remnant-highlight","Can’t click a Vaal Remnant keyword?",["Hold your bound Highlight action while clicking the keyword. The 1.0.1 fix restored this requirement."],[["GGG: Vaal Remnant fix ↗","https://pathofexile2.com/community/post/24252#:~:text=Fixed%20a%20bug%20where%20Vaal%20Remnant%20keywords"]]]];
  beginnerCases.push(["Gear and passive tree checks","tip-sockets-quality-currency","Adding sockets or quality?",["Use an Artificer’s Orb to add an Augment Socket to a martial weapon, wand, staff or armour. Gemcutter’s Prism improves a Skill Gem’s quality; Blacksmith’s Whetstone improves a martial weapon’s quality. For quality on wands, staves or sceptres, use an Arcanist’s Etcher; for armour, use Armourer’s Scrap; for flasks, use Glassblower’s Bauble. These are different from Jeweller’s Orbs, which set a Skill Gem’s support socket total. On PC, right-click the currency, then left-click the eligible target."],[["1.0.1 currency data ↗","https://vaal.tools/crafting/?tab=soulcores"]]]);
  for(const [label,id,title,paragraphs,sources] of beginnerCases){
   const summary=p.locator('#page-tips.active #quick-1-0-tips > details > summary').filter({hasText:label});
   const disclosure=summary.locator('xpath=..'),card=disclosure.locator('#'+id);
   assert.equal(await summary.count(),1,id);
   assert.equal(await card.count(),1,id);
   assert.equal(await disclosure.evaluate(el=>el.open),false,id);
   assert.equal(await card.getByRole('heading',{name:title,exact:true}).count(),0,id);
   const origin=await p.evaluate(()=>[location.hash,history.length]);
   await summary.press('Enter');
   await settled(card);
   assert.equal(await disclosure.evaluate(el=>el.open),true,id);
   assert.ok(await summary.evaluate(el=>el===document.activeElement),id);
   const heading=card.getByRole('heading',{name:title,exact:true});
   assert.equal(await heading.count(),1,id);
   await settled(heading);
   assert.equal(await heading.innerText(),title,id);
   assert.deepEqual(await card.locator(':scope > p:not(.release-notes)').allTextContents(),paragraphs,id);
   const internal=id==='tip-sockets-quality-currency'?[["Artificer’s Orb","#item=currency%3Aartificer-s-orb%3Aregular","",""],["Gemcutter’s Prism","#item=currency%3Agemcutter-s-prism%3Aregular","",""],["Blacksmith’s Whetstone","#item=currency%3Ablacksmith-s-whetstone%3Aregular","",""]]:[];
   assert.deepEqual(await card.getByRole('link').evaluateAll(as=>as.map(a=>[a.textContent,a.getAttribute('href'),a.target,a.rel])),[...internal,...sources.map(([name,url])=>[name,url,'_blank','noopener noreferrer'])],id);
   if(id==='tip-bind-new-skill'){
    // The three relocated cards remain exact single authored nodes inside Combat.
    const moved=await p.locator('#page-tips.active').evaluate(view=>{
     const titles=['Got Ready Stance instead of Sand Stance?','Place Mortar Cannon somewhere it can survive','Skip the walk back to the ship'];
     return titles.map(title=>[...view.querySelectorAll('article.starter-card')].filter(el=>el.querySelector('h3')?.textContent===title).map(el=>({id:el.id,parent:el.closest('details')?.id,links:[...el.querySelectorAll('a')].map(link=>link.getAttribute('href'))})));
    });
    assert.deepEqual(moved,[
     [{id:'tip-ready-stance',parent:'tips-combat-controller-controls',links:['https://pathofexile2.com/community/post/8442#bug-fixes','https://poe2db.tw/us/Sand_Scour','https://poe2db.tw/us/Perforate']}],
     [{id:'tip-mortar-cannon',parent:'tips-combat-controller-controls',links:['https://pathofexile2.com/community/post/683#crossbow-skill-changes']}],
     [{id:'',parent:'tips-combat-controller-controls',links:['https://pathofexile2.com/community/post/683#:~:text=The%20Aberration']}]
    ]);
   }
   assert.ok(await overflow(),id);
   await summary.press('Space');
   assert.equal(await disclosure.evaluate(el=>el.open),false,id);
   assert.equal(await card.getByRole('heading',{name:title,exact:true}).count(),0,id);
   assert.ok(await summary.evaluate(el=>el===document.activeElement),id);
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),origin,id);
  }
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
  const standaloneOrigin=async (link,nextText)=>{
   const id=await link.getAttribute('id');
   await p.waitForFunction(id=>{const el=document.getElementById(id),r=el?.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky').map(node=>node.getBoundingClientRect().bottom));return r&&document.activeElement===el&&r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},id);
   const origin=await link.evaluate(el=>{const r=el.getBoundingClientRect();return {y:scrollY,top:r.top,id:el.id};});
   assert.ok(Number.isFinite(origin.y));
   if(id==='crafting-basics-page')assert.ok(origin.y>100,'exercise a scrolled Tips reading position');
   const witnessKey='koc-test-tips-standalone-enter-v1';
   await link.evaluate((el,key)=>{
    sessionStorage.removeItem(key);
    try{sessionStorage.setItem('koc-test-standalone-return-trace-v1','[]');}catch{/* Diagnostic only. */}
    el.addEventListener('keydown',e=>{
     if(e.key!=='Enter')return;
     const r=el.getBoundingClientRect();
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky').map(node=>node.getBoundingClientRect().bottom));
     const count=(JSON.parse(sessionStorage.getItem(key)||'null')?.count||0)+1;
     sessionStorage.setItem(key,JSON.stringify({count,trusted:e.isTrusted,exact:e.target===el&&document.activeElement===el,id:el.id,
      y:scrollY,top:r.top,visible:r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
    },{capture:true});
   },witnessKey);
   await p.keyboard.press('Enter');
   return async ()=>{
    const entered=await p.evaluate(key=>{const value=JSON.parse(sessionStorage.getItem(key)||'null');sessionStorage.removeItem(key);return value;},witnessKey);
    assert.deepEqual([entered?.count,entered?.trusted,entered?.exact,entered?.id,entered?.visible],[1,true,true,origin.id,true],'actual trusted keyboard origin');
    assert.ok(Math.abs(entered.y-origin.y)<=8&&Math.abs(entered.top-origin.top)<=8,JSON.stringify({origin,entered}));
    for(let visit=0;visit<2;visit++){
    await p.goBack({waitUntil:'domcontentloaded'});await p.waitForURL(base+'#page=tips');
    await link.waitFor({state:'visible'});
    try{
    await p.waitForFunction(({id,y,top})=>{
     const el=document.getElementById(id),r=el?.getBoundingClientRect();
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky').map(node=>node.getBoundingClientRect().bottom));
     return r&&document.activeElement===el&&Math.abs(scrollY-y)<=8&&Math.abs(r.top-top)<=8&&
      r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },origin);
    }catch(error){
     try{
      const final=await Promise.race([p.evaluate(id=>{
       const el=document.getElementById(id),r=el?.getBoundingClientRect(),nav=window.navigation,e=nav?.currentEntry;
       const label=node=>node&&({tag:node.tagName||null,id:node.id||null});
       const safeURL=url=>{if(typeof url!=='string'||!url)return null;try{const u=new URL(url,location.href);return u.origin===location.origin?u.pathname+u.hash:'other-origin';}catch{return null;}};
       const entryInfo=entry=>entry&&({key:entry.key??null,index:entry.index??null,url:safeURL(entry.url)});
       const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
       const edge=Math.max(0,...sticky.map(n=>n.getBoundingClientRect().bottom)),vv=window.visualViewport;
       let marker=null,adjacent=null,entriesError=null;
       try{
        const m=e?.getState()?.tipsStandaloneOrigin;
        if(m)marker={id:m.id,key:m.key,from:safeURL(m.from),to:safeURL(m.to),y:m.y,docTop:m.docTop,destinationKey:m.destinationKey??null,hasToken:typeof m.token==='string'};
        const es=nav?.entries?.();if(e&&es)adjacent={previous:entryInfo(es[e.index-1]),next:entryInfo(es[e.index+1]),count:es.length};
       }catch(err){entriesError=String(err.message).slice(0,160);}
       let trace=[];try{trace=JSON.parse(sessionStorage.getItem('koc-test-standalone-return-trace-v1')||'[]');}catch{}
       return {capability:{navigation:!!nav,updateCurrentEntry:typeof nav?.updateCurrentEntry,entries:typeof nav?.entries,activation:'activation' in (nav||{})},
        navigation:{entry:entryInfo(e),adjacent,activationType:nav?.activation?.navigationType??null,from:entryInfo(nav?.activation?.from),marker,entriesError,
         performanceType:performance.getEntriesByType('navigation')[0]?.type??null},
        url:location.pathname+location.hash,ready:document.readyState,visibility:document.visibilityState,
        active:label(document.activeElement),page:document.querySelector('.page-view.active')?.id||null,
        tipsMounted:!!document.getElementById('page-tips'),loading:document.getElementById('guide-view-status')?.hidden===false,
        scroll:{y:scrollY,x:scrollX,documentHeight:document.documentElement.scrollHeight},
        viewport:{width:innerWidth,height:innerHeight,visual:vv&&{width:vv.width,height:vv.height,offsetTop:vv.offsetTop,offsetLeft:vv.offsetLeft,scale:vv.scale}},
        sticky:sticky.map(n=>({node:label(n),rect:n.getBoundingClientRect().toJSON()})),edge,
        link:el&&{rect:r.toJSON(),docTop:r.top+scrollY,focused:el===document.activeElement,focusVisible:el.matches(':focus-visible'),
         hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),hitNode:label(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))},
        trace:trace.slice(-24)};
      },origin.id),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
      console.error('Standalone CTA native Back timeout',JSON.stringify({engine,width,visit,origin,entered,final}));
     }catch(diagnosticError){console.error('Standalone CTA native Back diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
     throw error;
    }
    assert.ok(await p.evaluate(id=>{const e=navigation.currentEntry,m=e.getState()?.tipsStandaloneOrigin;return m?.id===id&&m.key===e.key&&m.destinationKey===navigation.entries()[e.index+1]?.key;},origin.id),'actual adjacent native navigation receipt');
    if(visit===1){
     await p.keyboard.press('Tab');
     assert.equal(await p.evaluate(()=>document.activeElement?.textContent.trim()),nextText);
     assert.equal(await p.evaluate(()=>navigation.currentEntry.getState()?.tipsStandaloneOrigin),undefined,'trusted next Tab relinquishes the pair');
    }
    await p.goForward({waitUntil:'domcontentloaded'});
    }
   };
  };
  // Exercise the existing print stylesheet in the same native page. No print
  // dialog, PDF generation, additional navigation, or browser launch.
  const checkPrintReference=async (sectionCount,hideNav)=>{
   const cue=p.locator('main > .print-cue');
   assert.equal(await cue.count(),1);
   assert.equal(await cue.innerText(),'Use your browser’s Print menu to print or save as PDF.');
   assert.ok(await cue.isVisible());
   try{
    await p.emulateMedia({media:'print'});
    const print=await p.evaluate(hideNav=>{const hidden=s=>getComputedStyle(document.querySelector(s)).display==='none',visible=e=>e.getClientRects().length>0;
     const root=getComputedStyle(document.documentElement);
     return {media:matchMedia('print').matches,light:root.colorScheme==='light'&&root.backgroundColor==='rgb(255, 255, 255)'&&root.color==='rgb(17, 17, 17)',
      hidden:['header','footer','.print-cue',...(hideNav?['nav']:[])].every(hidden),
      heading:visible(document.querySelector('main > h1')),
      sections:[...document.querySelectorAll('main > section')].map(s=>visible(s)&&visible(s.querySelector('h2'))&&[...s.querySelectorAll('li,a')].every(visible))};
    },hideNav);
    assert.equal(print.media,true);assert.equal(print.light,true);assert.equal(print.hidden,true);assert.equal(print.heading,true);
    assert.deepEqual(print.sections,Array(sectionCount).fill(true),'all existing reference sections, links and list items render in print media');
   }finally{await p.emulateMedia({media:null});}
   assert.ok(await p.evaluate(()=>matchMedia('screen').matches&&!matchMedia('print').matches),'screen media restored');
   assert.ok(await cue.isVisible());
  };
  // The shareable answer has complete initial HTML and the same authored list bodies as Tips.
  await p.goto(base+'#page=tips');
  // Tips printing uses existing disclosure state without opening or changing it.
  const printTip=p.locator('#page-tips.active #tips-print-cue');
  await printTip.waitFor();
  assert.equal(await printTip.innerText(),'Open the sections you need, then use your browser’s Print menu to print or save as PDF.');
  const firstTip=p.locator('#page-tips.active #tips-first-session');
  const closedTip=p.locator('#page-tips.active #tips-returning-player');
  assert.equal(await firstTip.getAttribute('open'),null);assert.equal(await closedTip.getAttribute('open'),null);
  await firstTip.locator(':scope > summary').click();
  const firstPrintSource=firstTip.locator('.release-notes a[href^="https://"]').first();
  const firstPrintHref='https://pathofexile2.com/community/post/683#quest-changes';
  await firstPrintSource.waitFor();
  assert.equal(await firstPrintSource.getAttribute('href'),firstPrintHref);
  const printState=()=>p.evaluate(()=>({hash:location.hash,length:history.length,opened:[...document.querySelectorAll('#page-tips details')].map(e=>e.open)}));
  const beforeTipsPrint=await printState();
  const printInventory=()=>p.locator('#page-tips.active .release-notes a[href^="https://"]').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
  const beforeSourceInventory=await printInventory();
  assert.ok(beforeSourceInventory.length>0);
  const priorSourceContent=await firstPrintSource.evaluate(a=>getComputedStyle(a,'::after').content);
  try{
   await p.emulateMedia({media:'print'});
   const print=await p.evaluate(()=>{
    const visible=el=>!!el&&el.getClientRects().length>0;
    const first=document.querySelector('#tips-first-session'),source=first?.querySelector('.release-notes a[href^="https://"]');
    const root=getComputedStyle(document.documentElement);
    const literal=a=>{
     const href=a.getAttribute('href'),content=getComputedStyle(a,'::after').content,expected=' ('+href+')';
     // Accept either CSSOM quote delimiter, but only the actual entire literal URL.
     return content==='"'+expected+'"'||content==="'"+expected+"'";
    };
    const visibleSources=[...document.querySelectorAll('#page-tips.active .release-notes a[href^="https://"]')].filter(visible);
    const sourceVisible=visible(source);
    const sourceHref=source?.getAttribute('href')==='https://pathofexile2.com/community/post/683#quest-changes';
    const sourceLiteral=!!source&&literal(source);
    const sourceAttrSyntax=!!source&&getComputedStyle(source,'::after').content.includes('attr(');
    return {media:matchMedia('print').matches,light:root.colorScheme==='light'&&root.backgroundColor==='rgb(255, 255, 255)'&&root.color==='rgb(17, 17, 17)',
     chrome:['.sidebar','.mobile-bar','.top-chrome','.guide-end','#guide-backdrop','#tips-print-cue'].every(s=>!visible(document.querySelector(s))),
     first:visible(first)&&visible(first.querySelector(':scope > summary'))&&visible(first.querySelector('.starter-card h3')),
     source:sourceVisible&&sourceHref&&sourceLiteral,sourceVisible,sourceHref,sourceLiteral,sourceAttrSyntax,
     allVisibleSources:visibleSources.length>0&&visibleSources.every(literal),
     closed:!visible(document.querySelector('#tips-returning-player')),width:document.documentElement.scrollWidth<=innerWidth+1};
   });
   assert.deepEqual(print,{media:true,light:true,chrome:true,first:true,source:true,sourceVisible:true,sourceHref:true,sourceLiteral:true,sourceAttrSyntax:false,allVisibleSources:true,closed:true,width:true});
   assert.deepEqual(await printState(),beforeTipsPrint);
  }finally{await p.emulateMedia({media:null});}
  assert.ok(await p.evaluate(()=>matchMedia('screen').matches&&!matchMedia('print').matches));
  assert.deepEqual(await printState(),beforeTipsPrint);assert.ok(await printTip.isVisible());
  assert.equal(await firstPrintSource.evaluate(a=>getComputedStyle(a,'::after').content),priorSourceContent);
  assert.deepEqual(await printInventory(),beforeSourceInventory);
  assert.equal(await firstPrintSource.getAttribute('href'),firstPrintHref);
  await firstTip.locator(':scope > summary').click();
  assert.equal(await firstTip.getAttribute('open'),null);
  const checklist=p.locator('#page-tips.active #campaign-rewards-page');
  await checklist.waitFor({state:'visible'});
  const actIds=Array.from({length:6},(_,i)=>'act'+(i+1)+'-permanent-rewards');
  const authoredBodies=await p.locator('#page-tips.active .campaign-reward-acts > details > .roll-body').evaluateAll(xs=>xs.map(x=>x.innerHTML));
  assert.equal(authoredBodies.length,6);
  assert.equal(await checklist.getAttribute('href'),'./campaign-rewards/');
  assert.equal(await checklist.getAttribute('aria-describedby'),'campaign-rewards-print-cue');
  assert.equal(await p.locator('#campaign-rewards-print-cue').innerText(),'Print or save as PDF.');
  assert.ok(await p.locator('#campaign-rewards-print-cue').isVisible());
  await checklist.scrollIntoViewIfNeeded();
  await checklist.focus();
  assert.ok(await checklist.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44;}));
  assert.ok(await checklist.evaluate(el=>el===document.activeElement));
  const landing=base+'campaign-rewards/';
  const checkCampaignReturn=await standaloneOrigin(checklist,'Combat, controls and travel shortcuts');
  await p.waitForURL(landing);
  await settled(p.getByRole('heading',{level:1,name:'PoE 2 permanent campaign rewards',exact:true}));
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://kingofcasuals.github.io/campaign-rewards/');
  assert.equal(await p.locator('script').count(),0);
  const actSections=p.locator('main > section');
  assert.deepEqual(await actSections.evaluateAll(xs=>xs.map(x=>x.id)),actIds);
  assert.deepEqual(await actSections.locator(':scope > .reward-body').evaluateAll(xs=>xs.map(x=>x.innerHTML)),authoredBodies);
  assert.deepEqual(await actSections.evaluateAll(xs=>xs.map(x=>x.querySelectorAll('ol > li').length)),[5,4,5,6,4,2]);
  assert.ok(await actSections.locator('ol > li').evaluateAll(xs=>xs.length===26&&xs.every(x=>x.getClientRects().length>0)));
  assert.ok(await overflow());
  await checkCampaignReturn();await p.waitForURL(landing);
  await settled(p.getByRole('heading',{level:1,name:'PoE 2 permanent campaign rewards',exact:true}));
  const act4Jump=p.getByRole('navigation',{name:'Jump to act'}).getByRole('link',{name:'Act 4',exact:true});
  await act4Jump.focus();
  await p.keyboard.press('Enter');
  await p.waitForURL(landing+'#'+actIds[3]);
  await p.waitForFunction(id=>{const el=document.querySelector('#'+id+' > h2');if(!el)return false;const r=el.getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1;},actIds[3]);
  const allTips=p.getByRole('link',{name:'Back to all Tips',exact:true});
  assert.equal(await allTips.getAttribute('href'),'../#page=tips');
  await allTips.focus();
  await p.keyboard.press('Enter');
  await p.waitForURL(base+'#page=tips');
  await checklist.waitFor({state:'visible'});
  assert.ok(await p.locator('#page-tips.active .campaign-reward-acts > details').evaluateAll(xs=>xs.length===6&&xs.every(x=>!x.open)));
  await p.goBack({waitUntil:'domcontentloaded'});
  await p.waitForURL(landing+'#'+actIds[3]);
  await settled(p.getByRole('heading',{level:1,name:'PoE 2 permanent campaign rewards',exact:true}));
  assert.ok(await overflow());
  await checkPrintReference(6,true);
  // One useful standalone crafting answer rendered from the actual Tips source.
  await p.goto(base+'#page=tips');
  const craftingPage=p.locator('#page-tips.active #crafting-basics-page');
  await craftingPage.waitFor({state:'visible'});
  const craftingIds=['tip-first-weapon-crafting','tip-sockets-quality-currency','tip-gem-sockets','tip-unwanted-gear'];
  const authoredCrafting=await p.evaluate(ids=>{
   const clean=s=>s.replace(/\s+/g,' ').trim();
   return ids.map(id=>{
    const n=document.getElementById(id),isGem=n.tagName==='P',title=n.querySelector(isGem?':scope > strong':':scope > h3');
    const paragraphs=isGem?[clean(n.textContent.slice(title.textContent.length))]:[...n.querySelectorAll(':scope > p')].map(x=>clean(x.textContent));
    const choices=[...n.querySelectorAll(':scope > ol,:scope > ul')].map(list=>[list.tagName,[...list.children].map(x=>clean(x.textContent))]);
    return {id,heading:title.textContent,paragraphs,choices,links:[...n.querySelectorAll('a')].map(a=>[a.id,a.textContent,a.getAttribute('href').replace(/^#item=/,'../#item='),a.target,a.rel])};
   });
  },craftingIds);
  assert.equal(authoredCrafting[0].id,'tip-first-weapon-crafting');
  assert.deepEqual(authoredCrafting[0].paragraphs,["Before spending an orb, compare the weapons you own. Trade league? Open the in-game Market and search for a ready-made upgrade. Check the league, exact item, requirements and total price before confirming. Solo Self-Found (no player trade)? Check a town vendor for a weapon you can equip and afford with gold. Save your orbs for a base worth improving.",'Think before you reroll: You could lose a good roll.']);
  assert.deepEqual(authoredCrafting.map(x=>x.links.length),[7,4,4,3]);
  assert.deepEqual(authoredCrafting.map(x=>x.choices.map(([type,items])=>[type,items.length])),[[['OL',4],['UL',3]],[],[],[]]);
  assert.equal(await craftingPage.getAttribute('href'),'./crafting-basics/');
  assert.equal(await craftingPage.getAttribute('aria-describedby'),'crafting-basics-print-cue');
  assert.equal(await p.locator('#crafting-basics-print-cue').innerText(),'Print or save as PDF.');
  assert.ok(await p.locator('#crafting-basics-print-cue').isVisible());
  await craftingPage.scrollIntoViewIfNeeded();await craftingPage.focus();
  assert.ok(await craftingPage.evaluate(el=>{const r=el.getBoundingClientRect();return el===document.activeElement&&r.width>=44&&r.height>=44&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  const craftingLanding=base+'crafting-basics/';
  const checkCraftingReturn=await standaloneOrigin(craftingPage,'New to PoE? A few terms that will help');
  await p.waitForURL(craftingLanding);
  await settled(p.getByRole('heading',{level:1,name:'PoE 2 crafting basics',exact:true}));
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://kingofcasuals.github.io/crafting-basics/');
  assert.equal(await p.locator('script').count(),0);
  const craftSections=p.locator('main > section');
  assert.deepEqual(await craftSections.evaluateAll(xs=>xs.map(n=>{
   const clean=s=>s.replace(/\s+/g,' ').trim();
   return {id:n.id,heading:n.querySelector(':scope > h2').textContent,paragraphs:[...n.querySelectorAll(':scope > .crafting-body > p')].map(x=>clean(x.textContent)),choices:[...n.querySelectorAll(':scope > .crafting-body > ol,:scope > .crafting-body > ul')].map(list=>[list.tagName,[...list.children].map(x=>clean(x.textContent))]),links:[...n.querySelectorAll('a')].map(a=>[a.id,a.textContent,a.getAttribute('href'),a.target,a.rel])};
  })),authoredCrafting);
  assert.equal(await craftSections.locator('a[href^="../#item="]').count(),13);
  assert.equal(await craftSections.locator('a[target="_blank"]').count(),5);
  const trading=p.locator('main > section#tip-unwanted-gear');
  assert.equal(await trading.count(),1);
  assert.equal(await trading.locator(':scope > .crafting-body > p:not(.release-notes)').last().innerText(),"Already have a Merchant’s Tab in a trade league? Talk to Ange in your hideout, choose Manage Shop, put gear in the tab and price each item. Check the amount and currency before listing. Collect sales from Earnings. Use the Currency Exchange for eligible currency instead.");
  assert.deepEqual(await trading.getByRole('link',{name:"GGG trading FAQ ↗",exact:true}).evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),["https://www.pathofexile.com/forum/view-thread/3828185",'_blank','noopener noreferrer']);
  assert.ok(await overflow());
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  assert.ok(await overflow(),'standalone crafting page at 200%');
  await p.evaluate(()=>document.documentElement.style.fontSize='');
  await checkCraftingReturn();await p.waitForURL(craftingLanding);
  await settled(p.getByRole('heading',{level:1,name:'PoE 2 crafting basics',exact:true}));
  const artificer=p.locator('#tip-crafting-artificer-s-orb');
  assert.equal(await artificer.getAttribute('href'),'../#item=currency%3Aartificer-s-orb%3Aregular');
  await artificer.scrollIntoViewIfNeeded();await artificer.focus();
  const start=await artificer.evaluate(el=>({y:scrollY,visible:[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))),focus:el===document.activeElement}));
  assert.ok(start.visible&&start.focus);
  await p.keyboard.press('Enter');await p.waitForURL(base+'#item=currency%3Aartificer-s-orb%3Aregular');
  await settled(p.getByRole('region',{name:"Artificer's Orb item details",exact:true}));
  await p.goBack({waitUntil:'domcontentloaded'});await p.waitForURL(craftingLanding);
  await settled(artificer);
  await p.waitForFunction(({y,id})=>{const el=document.getElementById(id);return Math.abs(scrollY-y)<=8&&[...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));},{y:start.y,id:'tip-crafting-artificer-s-orb'});
  assert.ok(await overflow());
  assert.equal(await p.getByRole('link',{name:'Back to all Tips',exact:true}).getAttribute('href'),'../#page=tips');
  await checkPrintReference(4,false);
  // Each exact pointer arm starts in a fresh history in the same native
  // browser, with a fresh context. WebKit may duplicate an entry key on repeated same-URL
  // goto, then take native Back to the earlier duplicate, not the click origin.
  for(const [id,destination,nextText] of [['campaign-rewards-page',landing,'Combat, controls and travel shortcuts'],['crafting-basics-page',craftingLanding,'New to PoE? A few terms that will help']]){
   const pointerContext=await b.newContext({viewport:{width,height:width<400?760:960},reducedMotion:'reduce'});
   try{
   const pointerPage=await pointerContext.newPage();
   await pointerPage.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await installStandaloneTrace(pointerPage);
   await pointerPage.goto(base+'#page=tips');
   const link=pointerPage.locator('#page-tips.active #'+id);
   await link.waitFor({state:'visible'});
   await link.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
   const origin=await link.evaluate(el=>{
    try{sessionStorage.setItem('koc-test-standalone-return-trace-v1','[]');}catch{/* Diagnostic only. */}
    const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))?
     {x:r.x+r.width/2,cy:r.y+r.height/2,y:scrollY,top:r.top,key:navigation.currentEntry.key,index:navigation.currentEntry.index,url:navigation.currentEntry.url,duplicates:navigation.entries().filter(e=>e.key===navigation.currentEntry.key).length}:null;
   });
   assert.ok(origin,id);assert.equal(origin.url,base+'#page=tips');assert.equal(origin.duplicates,1);await pointerPage.mouse.click(origin.x,origin.cy);await pointerPage.waitForURL(destination);
   const arrived=await pointerPage.evaluate(()=>({key:navigation.currentEntry.key,index:navigation.currentEntry.index,previous:navigation.entries()[navigation.currentEntry.index-1]?.key,url:navigation.currentEntry.url,previousURL:navigation.entries()[navigation.currentEntry.index-1]?.url}));
   assert.equal(arrived.index,origin.index+1);assert.equal(arrived.previous,origin.key);assert.equal(arrived.url,destination);
   // Inactive entries may redact the URL under the guide's no-referrer policy.
   assert.ok(arrived.previousURL===null||arrived.previousURL===origin.url,JSON.stringify({origin,arrived}));
   for(let visit=0;visit<2;visit++){
    await pointerPage.goBack({waitUntil:'domcontentloaded'});await pointerPage.waitForURL(base+'#page=tips');
    await link.waitFor({state:'visible'});
    try{
    await pointerPage.waitForFunction(({id,origin,arrived})=>{
     const el=document.getElementById(id),r=el?.getBoundingClientRect(),entry=navigation.currentEntry,m=entry.getState()?.tipsStandaloneOrigin;
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return m?.pointer===true&&m.id===id&&m.key===origin.key&&m.destinationKey===arrived.key&&entry.key===origin.key&&entry.index===origin.index&&entry.url===origin.url&&
      navigation.entries()[entry.index+1]?.key===arrived.key&&navigation.entries()[entry.index+1]?.index===arrived.index&&navigation.entries()[entry.index+1]?.url===arrived.url&&
      r&&document.activeElement===el&&Math.abs(scrollY-origin.y)<=8&&Math.abs(r.top-origin.top)<=8&&r.top>=edge-.5&&r.bottom<=innerHeight&&
      el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },{id,origin,arrived});
    }catch(error){
     try{
      const final=await Promise.race([pointerPage.evaluate(id=>{
       const nav=window.navigation,e=nav?.currentEntry,el=document.getElementById(id),r=el?.getBoundingClientRect();
       const label=n=>n&&({tag:n.tagName??null,id:n.id??null});
       const safeURL=url=>{if(typeof url!=='string'||!url)return null;try{const u=new URL(url,location.href);return u.origin===location.origin?u.pathname+u.hash:'other-origin';}catch{return null;}};
       const entryInfo=n=>n&&({key:n.key??null,index:n.index??null,url:safeURL(n.url)});
       const sticky=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
       const edge=Math.max(0,...sticky.map(n=>n.getBoundingClientRect().bottom)),vv=window.visualViewport;
       let marker=null,adjacent=null,entriesError=null,trace=[];
       try{
        const m=e?.getState()?.tipsStandaloneOrigin;
        if(m)marker={id:m.id,key:m.key,from:safeURL(m.from),to:safeURL(m.to),y:m.y,docTop:m.docTop,destinationKey:m.destinationKey??null,pointer:m.pointer===true,hasToken:typeof m.token==='string'};
        const es=nav?.entries?.();if(e&&es)adjacent={previous:entryInfo(es[e.index-1]),next:entryInfo(es[e.index+1]),count:es.length};
       }catch(err){entriesError=String(err.message).slice(0,160);}
       try{trace=JSON.parse(sessionStorage.getItem('koc-test-standalone-return-trace-v1')||'[]');}catch{}
       return {url:location.pathname+location.hash,ready:document.readyState,active:label(document.activeElement),
        page:document.querySelector('.page-view.active')?.id??null,loading:document.getElementById('guide-view-status')?.hidden===false,
        navigation:{entry:entryInfo(e),adjacent,activationType:nav?.activation?.navigationType??null,from:entryInfo(nav?.activation?.from),marker,entriesError,performanceType:performance.getEntriesByType('navigation')[0]?.type??null},
        scroll:{y:scrollY,x:scrollX,documentHeight:document.documentElement.scrollHeight},
        viewport:{width:innerWidth,height:innerHeight,visual:vv&&{height:vv.height,width:vv.width,offsetTop:vv.offsetTop,offsetLeft:vv.offsetLeft,scale:vv.scale}},
        sticky:sticky.map(n=>({node:label(n),rect:n.getBoundingClientRect().toJSON()})),edge,
        link:el&&{rect:r.toJSON(),docTop:r.top+scrollY,focused:el===document.activeElement,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),hitNode:label(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))},
        trace:trace.slice(-24)};
      },id),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
      console.error('Standalone CTA native pointer Back timeout',JSON.stringify({engine,width,id,visit,origin,arrived,final}));
     }catch(diagnosticError){console.error('Standalone CTA native pointer Back diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
     throw error;
    }
    if(!visit){
     await pointerPage.goForward({waitUntil:'domcontentloaded'});await pointerPage.waitForURL(destination);
     const forward=await pointerPage.evaluate(()=>{
      const nav=window.navigation,e=nav?.currentEntry;
      return {key:e?.key,index:e?.index,url:e?.url,href:location.href,documentURL:document.URL,ready:document.readyState,
       headings:[...document.querySelectorAll('h1')].map(h=>{const r=h.getBoundingClientRect(),style=getComputedStyle(h);return {text:h.innerText,visible:!!(r.width&&r.height&&style.visibility==='visible'&&style.display!=='none')};}),
       canonicals:[...document.querySelectorAll('link[rel=canonical]')].map(link=>link.href),scripts:document.scripts.length,
       sameDocument:e?.sameDocument??null,activation:nav?.activation?.navigationType??null,
       activationFrom:nav?.activation?.from&&{key:nav.activation.from.key,index:nav.activation.from.index,url:nav.activation.from.url},
       visibility:document.visibilityState};
     });
     const expectedHeading=id==='campaign-rewards-page'?'PoE 2 permanent campaign rewards':'PoE 2 crafting basics';
     const expectedCanonical=id==='campaign-rewards-page'?'https://kingofcasuals.github.io/campaign-rewards/':'https://kingofcasuals.github.io/crafting-basics/';
     try{assertStandalonePointerForward(forward,arrived,destination,expectedHeading,expectedCanonical);}
     catch(error){
      try{
       const trace=await Promise.race([pointerPage.evaluate(()=>{try{return JSON.parse(sessionStorage.getItem('koc-test-standalone-return-trace-v1')||'[]').slice(-24);}catch{return [];}}),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'Trace unavailable after 1000ms'}),1000))]);
       console.error('Standalone CTA native pointer Forward identity failure',JSON.stringify({engine,width,id,origin,arrived,destination,forward,trace}));
      }catch(diagnosticError){console.error('Standalone pointer Forward diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
      throw error;
     }
    }
   }
   await pointerPage.keyboard.press('Tab');assert.equal(await pointerPage.evaluate(()=>document.activeElement?.textContent.trim()),nextText);
   assert.equal(await pointerPage.evaluate(()=>navigation.currentEntry.getState()?.tipsStandaloneOrigin),undefined);
   }finally{await pointerContext.close();}
  }
  // A canceled trusted click must not mint a marker even when another
  // handler starts a source-less script navigation to the same destination.
  for(const compete of [false,true]){
   await p.goto(base+'#page=tips');await craftingPage.waitFor({state:'visible'});
   await craftingPage.evaluate(el=>{
    el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   });
   const point=await craftingPage.evaluate(el=>{
    const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))?{x:r.x+r.width/2,y:r.y+r.height/2}:null;
   });
   assert.ok(point);
   await craftingPage.evaluate((el,compete)=>{
    const cancel=e=>{
     if(!el.contains(e.target))return;
     document.removeEventListener('click',cancel);
     e.preventDefault();
     if(compete)location.assign(el.href);
    };
    document.addEventListener('click',cancel);
   },compete);
   await p.mouse.click(point.x,point.y);
   if(compete){
    await p.waitForURL(craftingLanding);await p.goBack({waitUntil:'domcontentloaded'});await p.waitForURL(base+'#page=tips');
    await craftingPage.waitFor({state:'visible'});
   }else assert.equal(await p.evaluate(()=>location.hash),'#page=tips');
   assert.equal(await p.evaluate(()=>navigation.currentEntry.getState()?.tipsStandaloneOrigin),undefined);
  }
  // A normal-motion desktop journey differs from the direct, reduced-motion
  // keyboard arms above: both CTAs share the same real Home→Tips history entry.
  if(width===1920){
   const sequentialContext=await b.newContext({viewport:{width:1363,height:936},reducedMotion:'no-preference'});
   try{
    const journey=await sequentialContext.newPage();
    await journey.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await installStandaloneTrace(journey);
    const ring='koc-test-standalone-return-trace-v1',witness='koc-test-standalone-sequential-origin-v1';
    const read=async id=>journey.evaluate(id=>{
     const e=document.getElementById(id),r=e?.getBoundingClientRect(),n=window.navigation,entry=n?.currentEntry;
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
     return {id,hash:location.hash,y:scrollY,top:r?.top??null,bottom:r?.bottom??null,docTop:r?r.top+scrollY:null,edge,
      focus:document.activeElement===e,active:document.activeElement?.tagName||null,activeId:document.activeElement?.id||null,
      hit:!!r&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),key:entry?.key,index:entry?.index,
      url:location.href,entryURL:entry?.url??null,activation:n?.activation?.navigationType??null,
      next:n?.entries()[entry?.index+1]?.key??null,from:n?.activation?.from?.key??null,
      marker:entry?.getState()?.tipsStandaloneOrigin?.id??null,
      markerDestination:entry?.getState()?.tipsStandaloneOrigin?.destinationKey??null};
    },id);
    const settle=async(id,deadline=null,fullWindow=false)=>{
     // Read-only geometry; the fixture's own sample is never an application receipt.
     await journey.evaluate(()=>{delete window.kocSequentialGeometry;});
     const timeout=deadline===null?{}:{timeout:deadline-Date.now()};
     assert.ok(deadline===null||timeout.timeout>0,'Existing origin readiness budget expired');
     await journey.waitForFunction(({id,fullWindow})=>{
      const el=document.getElementById(id),r=el?.getBoundingClientRect();
      const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
      if(!r||document.activeElement!==el||r.top<edge-.5||r.bottom>innerHeight||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))){delete window.kocSequentialGeometry;return false;}
      if(fullWindow){
       if(location.hash!=='#page=tips'||!el.closest('#page-tips.active')||r.width<=0||r.height<=0){delete window.kocSequentialGeometry;return false;}
       const samples=[...(window.kocSequentialGeometry?.samples||[]),{y:scrollY,top:r.top,edge}].slice(-4);
       window.kocSequentialGeometry={samples};
       const span=field=>Math.max(...samples.map(s=>s[field]))-Math.min(...samples.map(s=>s[field]));
       return samples.length===4&&['y','top','edge'].every(field=>span(field)<=.25);
      }
      const old=window.kocSequentialGeometry,stable=old&&Math.abs(scrollY-old.y)<=.25&&Math.abs(r.top-old.top)<=.25;
      const sample={y:scrollY,top:r.top,frames:stable?old.frames+1:1};
      window.kocSequentialGeometry=sample;
      return sample.frames>=4;
     },{id,fullWindow},{polling:'raf',...timeout});
     const sample=await read(id);
     if(fullWindow){
      const last=await journey.evaluate(()=>window.kocSequentialGeometry?.samples||[]);
      assert.ok(last.length===4&&last.every(s=>Math.abs(s.y-sample.y)<=.25&&Math.abs(s.top-sample.top)<=.25&&Math.abs(s.edge-sample.edge)<=.25),JSON.stringify({last,sample}));
     }
     await journey.evaluate(()=>{delete window.kocSequentialGeometry;});
     assert.ok(sample.focus&&sample.hit&&sample.top>=sample.edge-.5,JSON.stringify(sample));
     return sample;
    };
    function exactWheelOrigin({id,pre,delta,originalPoint=null,preliminary=false,expectedKey=null}){
     if(preliminary){
      const readSample=()=>{
       const e=document.getElementById(id),r=e?.getBoundingClientRect(),n=window.navigation,entry=n?.currentEntry;
       const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
       return {id,hash:location.hash,y:scrollY,top:r?.top??null,bottom:r?.bottom??null,docTop:r?r.top+scrollY:null,edge,
        focus:document.activeElement===e,active:document.activeElement?.tagName||null,activeId:document.activeElement?.id||null,
        hit:!!r&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),key:entry?.key,index:entry?.index,
        url:location.href,entryURL:entry?.url??null,activation:n?.activation?.navigationType??null,
        next:n?.entries()[entry?.index+1]?.key??null,from:n?.activation?.from?.key??null,
        marker:entry?.getState()?.tipsStandaloneOrigin?.id??null,
        markerDestination:entry?.getState()?.tipsStandaloneOrigin?.destinationKey??null};
      };
      const capture=()=>{
       const sample=readSample(),el=document.getElementById(id),r=el?.getBoundingClientRect(),root=document.scrollingElement;
       const target=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),vv=window.visualViewport;
       const owner=el?.closest('#page-tips.active'),viewport=[innerWidth,innerHeight,document.documentElement.clientWidth,document.documentElement.clientHeight,devicePixelRatio,vv?.width??null,vv?.height??null,vv?.scale??null,vv?.offsetLeft??null,vv?.offsetTop??null];
       const history=[sample.id,sample.hash,sample.focus,sample.active,sample.activeId,sample.key,sample.index,sample.url,sample.entryURL,sample.activation,sample.next,sample.from,sample.marker,sample.markerDestination];
       return {sample,el,root,target,owner,viewport,history,rootTop:root?.scrollTop??null,rootSpan:root?root.scrollHeight-root.clientHeight:null,
        rect:r?[r.left,r.width,r.height]:null,
        valid:!!(r&&root&&owner&&sample.hash==='#page=tips'&&innerWidth===1363&&innerHeight===936&&(!vv||vv.scale===1)&&sample.focus&&sample.activeId===id&&sample.key===expectedKey&&Number.isInteger(sample.index)&&sample.hit&&target&&el.contains(target)&&r.width>0&&r.height>0&&r.top>=sample.edge-.5&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&Math.abs(root.scrollTop-sample.y)<=1&&root.scrollHeight-root.clientHeight>=40)};
      };
      const describe=c=>({sample:c.sample,viewport:c.viewport,rootTop:c.rootTop,rootSpan:c.rootSpan,rect:c.rect,valid:c.valid,target:{tag:c.target?.tagName??null,id:c.target?.id||null},root:{tag:c.root?.tagName??null,id:c.root?.id||null}});
      // Preserve all raw viewport observations. Firefox can report a fractional
      // visualViewport.offsetTop drift within one rendered device-pixel row.
      // Compare only this vertical offset in nearest-device-pixel coordinates;
      // leave the other nine fields (including offsetLeft, scale and DPR) exact.
      // Never grant equivalence at an ambiguous half-pixel rounding boundary.
      const sameViewport=(a,b)=>{
       if(JSON.stringify(a.slice(0,9))!==JSON.stringify(b.slice(0,9)))return false;
       const x=a[9],y=b[9],dpr=a[4];
       if(!Number.isFinite(dpr)||dpr<=0)return false;
       if(x===null||y===null)return x===null&&y===null&&a.slice(5,9).every(v=>v===null);
       if(a[7]!==1||!Number.isFinite(x)||!Number.isFinite(y))return false;
       const px=x*dpr,py=y*dpr,rx=Math.round(px),ry=Math.round(py);
       if(!Number.isSafeInteger(rx)||!Number.isSafeInteger(ry))return false;
       if(x===y)return true;
       const tie=v=>Math.abs(v-Math.trunc(v))===.5;
       return !tie(px)&&!tie(py)&&rx===ry;
      };
      const same=(a,b)=>a.valid&&b.valid&&a.el===b.el&&a.root===b.root&&a.target===b.target&&a.owner===b.owner&&
       sameViewport(a.viewport,b.viewport)&&JSON.stringify(a.history)===JSON.stringify(b.history)&&a.rootSpan===b.rootSpan&&
       a.rect.every((x,i)=>Math.abs(x-b.rect[i])<=.25)&&Math.abs(a.sample.docTop-b.sample.docTop)<=.25;
      const current=capture(),previous=window.kocSequentialGeometry;
      const baseline=previous?.baseline||current;
      if(!same(baseline,current))throw new Error('Preliminary wheel protected state lost: '+JSON.stringify({baseline:describe(baseline),current:describe(current)}));
      const samples=[...(previous?.samples||[]),{y:current.sample.y,top:current.sample.top,edge:current.sample.edge}].slice(-4);
      window.kocSequentialGeometry={baseline,samples};
      const span=field=>Math.max(...samples.map(s=>s[field]))-Math.min(...samples.map(s=>s[field]));
      if(samples.length!==4||!['y','top','edge'].every(field=>span(field)<=.25))return false;
      // Independently read the exact focused origin, then plan it in this same
      // browser invocation. No asynchronous turn or baseline reset after readiness.
      const final=capture(),sample=final.sample;
      if(!same(baseline,final)||!same(current,final)||!samples.every(s=>Math.abs(s.y-sample.y)<=.25&&Math.abs(s.top-sample.top)<=.25&&Math.abs(s.edge-sample.edge)<=.25))
       throw new Error('Preliminary wheel geometry changed after readiness: '+JSON.stringify({last:samples,final:describe(final)}));
      const plannedDelta=sample.top>=sample.edge+160?120:-120;
      const planned=exactWheelOrigin({id,pre:sample,delta:plannedDelta});
      const after=capture();
      if(!same(final,after)||!samples.every(s=>Math.abs(s.y-after.sample.y)<=.25&&Math.abs(s.top-after.sample.top)<=.25&&Math.abs(s.edge-after.sample.edge)<=.25))
       throw new Error('Preliminary wheel geometry changed during exact plan: '+JSON.stringify({last:samples,final:describe(final),planned,after:describe(after)}));
      return {preliminary:sample,planned,last:samples,protected:describe(after)};
     }
     const el=document.getElementById(id),r=el?.getBoundingClientRect(),root=document.scrollingElement;
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
     const point=originalPoint||(r?{x:r.x+r.width/2,y:r.y+r.height/2}:null);
     const target=point&&document.elementFromPoint(point.x,point.y);
     const label=n=>n?{tag:n.tagName??null,id:n.id||null}:null;
     const chain=[];let reachedRoot=false,nestedConsumer=false;
     for(let node=target;node&&chain.length<24;node=node.parentElement){
      const overflowY=getComputedStyle(node).overflowY;
      const span=Math.max(0,node.scrollHeight-node.clientHeight);
      const room=delta>0?span-node.scrollTop:node.scrollTop;
      chain.push({...label(node),overflowY,top:node.scrollTop,span,room});
      if(node===root){reachedRoot=true;break;}
      if(/^(auto|scroll|overlay)$/.test(overflowY)&&span>1)nestedConsumer=true;
     }
     const rootSpan=root?Math.max(0,root.scrollHeight-root.clientHeight):null;
     const room=root?(delta>0?rootSpan-root.scrollTop:root.scrollTop):null;
     const hit=!!(el&&target&&el.contains(target));
     const ok=!!(r&&root&&hit&&point.x>=r.left&&point.x<=r.right&&point.y>=r.top&&point.y<=r.bottom&&reachedRoot&&!nestedConsumer&&rootSpan>=40&&room>=40&&
      document.activeElement===el&&location.hash==='#page=tips'&&el.closest('#page-tips.active')&&
      Math.abs(scrollY-pre.y)<=.25&&Math.abs(r.top-pre.top)<=.25&&Math.abs(root.scrollTop-scrollY)<=1&&
      r.width>0&&r.height>0&&r.top>=edge-.5&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
     return {ok,id,delta,point,target:label(target),hit,reachedRoot,nestedConsumer,chain,root:label(root),
      rootSpan,room,y:scrollY,rect:r&&[r.x,r.y,r.width,r.height],edge,viewport:[innerWidth,innerHeight]};
    }
    let stage='Home',origin=null,entered=null,arrived=null,back=null,originKey=null,wheelPre=null;
    try{
     await journey.goto(base);await journey.locator('#page-overview.active').waitFor({state:'visible'});
     await journey.evaluate(key=>sessionStorage.setItem(key,'[]'),ring);
     await journey.mouse.move(950,750);await journey.mouse.wheel(0,1400);
     await journey.waitForFunction(()=>scrollY>100);
     await journey.getByRole('link',{name:'P5 Tips',exact:true}).press('Enter');
     await journey.waitForURL(base+'#page=tips');
     await journey.locator('#page-tips.active').waitFor({state:'visible'});
     const atlas=journey.locator('#page-tips.active #tips-atlas-maps-league-bosses');
     assert.equal(await atlas.evaluate(el=>el.open),false);
     for(const [id,destination,heading,canonical] of [
      ['campaign-rewards-page',landing,'PoE 2 permanent campaign rewards','https://kingofcasuals.github.io/campaign-rewards/'],
      ['crafting-basics-page',craftingLanding,'PoE 2 crafting basics','https://kingofcasuals.github.io/crafting-basics/']
     ]){
      stage=id;origin=entered=arrived=back=wheelPre=null;
      const link=journey.locator('#page-tips.active #'+id);
      await link.waitFor({state:'visible'});
      if(id==='campaign-rewards-page'){
       await link.press('Tab');await journey.keyboard.press('Shift+Tab');
      }else{
       // Start at the campaign link's actual returned focus. Open Atlas only
       // now, then follow genuine consecutive forward Tabs to the crafting CTA.
       for(const expected of ['tips-combat-controller-controls','tips-gear-passive-checks','tips-atlas-maps-league-bosses']){
        await journey.keyboard.press('Tab');
        assert.ok(await journey.locator('#'+expected+' > summary').evaluate(el=>el===document.activeElement),expected);
       }
       await journey.keyboard.press('Enter');
       await journey.locator('#tip-conquerors-retry').waitFor({state:'visible'});
       assert.equal(await atlas.evaluate(el=>el.open),true);
       const sources=atlas.locator('a[href]');
       const count=await sources.count();assert.ok(count>0&&count<30);
       for(let i=0;i<count;i++){
        await journey.keyboard.press('Tab');assert.ok(await sources.nth(i).evaluate(el=>el===document.activeElement),'Atlas source '+i);
       }
       // Remaining authored controls, including seven crafting currency links,
       // are still native Tab stops; never jump focus programmatically.
       const visited=[];
       for(let i=0;i<30;i++){
        await journey.keyboard.press('Tab');
        const next=await journey.evaluate(()=>({id:document.activeElement?.id||null,inside:!!document.activeElement?.closest('#page-tips.active')}));
        assert.ok(next.inside,JSON.stringify(next));visited.push(next.id);
        if(next.id===id)break;
       }
       assert.ok(await link.evaluate(el=>el===document.activeElement),JSON.stringify(visited));
       assert.ok(visited.includes('tip-crafting-chaos-orb')&&visited.includes('tips-old-build-patch-history'),JSON.stringify(visited));
       await journey.keyboard.press('Tab');await journey.keyboard.press('Shift+Tab');
      }
      if(id==='crafting-basics-page'){
       // Both the preliminary hit-point and final post-move settlement share the
       // one original 30s origin readiness budget. No second pointer movement.
       const originDeadline=Date.now()+30000;
       // Clear the existing trace before readiness; no wheel or pointer input yet.
       await journey.evaluate(key=>{sessionStorage.setItem(key,'[]');delete window.kocSequentialGeometry;},ring);
       const timeout=originDeadline-Date.now();
       assert.ok(timeout>0,'Existing origin readiness budget expired');
       const handle=await journey.waitForFunction(exactWheelOrigin,{id,preliminary:true,expectedKey:originKey},{polling:'raf',timeout});
       wheelPre=await handle.jsonValue();
       await handle.dispose();
       await journey.evaluate(()=>{delete window.kocSequentialGeometry;});
       const {preliminary,last}=wheelPre;
       assert.ok(last.length===4&&last.every(s=>Math.abs(s.y-preliminary.y)<=.25&&Math.abs(s.top-preliminary.top)<=.25&&Math.abs(s.edge-preliminary.edge)<=.25),JSON.stringify({last,preliminary}));
       assert.ok(preliminary.focus&&preliminary.hit&&preliminary.top>=preliminary.edge-.5,JSON.stringify(preliminary));
       // One ordinary wheel movement toward the centre, never a forced scroll.
       // Position the pointer before measuring the final stable focused origin.
       const plannedDelta=preliminary.top>=preliminary.edge+160?120:-120;
       assert.ok(Date.now()<originDeadline&&wheelPre.planned.delta===plannedDelta);
       assert.ok(wheelPre.planned.ok,'Exact wheel origin and document scroll capacity: '+JSON.stringify(wheelPre));
       // Test-only, passive and bounded. Read actual wheel delivery and later
       // scroll events; never dispatch, cancel, or program a scroll here.
       await journey.evaluate(()=>{
        const guard=new AbortController(),rows=[];
        const label=n=>n===document?{tag:'#document',id:null}:n?{tag:n.tagName||null,id:n.id||null}:null;
        const add=row=>{rows.push(row);if(rows.length>24)rows.shift();};
        const sample=target=>{const root=document.scrollingElement;return {target:label(target),y:scrollY,
         rootTop:root?.scrollTop??null,rootSpan:root?root.scrollHeight-root.clientHeight:null,
         targetTop:target?.scrollTop??null,targetSpan:target?.scrollHeight!=null?target.scrollHeight-target.clientHeight:null};};
        window.kocSequentialWheelTrace={rows,stop:()=>guard.abort()};
        window.addEventListener('wheel',e=>{
         const mark={type:'wheel',trusted:e.isTrusted,deltaX:e.deltaX,deltaY:e.deltaY,deltaMode:e.deltaMode,
          x:e.clientX,yCoord:e.clientY,cancelable:e.cancelable,preventedAtCapture:e.defaultPrevented,...sample(e.target)};
         add(mark);
         // A task after dispatch witnesses the final cancel state, not just
         // capture-time state. This timer changes no test action or deadline.
         setTimeout(()=>{if(!guard.signal.aborted)add({type:'wheel-after-dispatch',prevented:e.defaultPrevented,...sample(e.target)});},0);
        },{capture:true,passive:true,signal:guard.signal});
        window.addEventListener('scroll',e=>add({type:'scroll',trusted:e.isTrusted,...sample(e.target)}),
         {capture:true,passive:true,signal:guard.signal});
       });
       const point=wheelPre.planned.point;
       await journey.mouse.move(point.x,point.y);
       const pre=await settle(id,originDeadline,true);
       const delta=pre.top>=pre.edge+160?120:-120;
       wheelPre={...wheelPre,pre,plan:await journey.evaluate(exactWheelOrigin,{id,pre,delta,originalPoint:point})};
       assert.ok(Date.now()<originDeadline&&delta===plannedDelta&&wheelPre.plan.ok,'Exact post-move settled wheel origin: '+JSON.stringify(wheelPre));
       await journey.mouse.wheel(0,delta);
       await journey.waitForFunction(y=>Math.abs(scrollY-y)>=40,pre.y);
       const moved=await settle(id);assert.ok(Math.abs(moved.y-pre.y)>=40,JSON.stringify({pre,moved}));
       assert.ok(await journey.evaluate(key=>JSON.parse(sessionStorage.getItem(key)||'[]').some(e=>e.type==='wheel'&&e.trusted===true),ring),'trusted wheel');
       await journey.evaluate(()=>window.kocSequentialWheelTrace?.stop());
      }
      origin=await settle(id);
      const originDisclosureState=await journey.evaluate(id=>{
       const page=document.querySelector('#page-tips.active'),link=document.getElementById(id);
       return [...page.querySelectorAll('details')].filter(n=>n.compareDocumentPosition(link)&Node.DOCUMENT_POSITION_FOLLOWING).map(n=>[n.id,n.open]);
      },id);
      assert.equal(originDisclosureState.length,id==='campaign-rewards-page'?9:16);
      assert.equal(await atlas.evaluate(el=>el.open),id==='crafting-basics-page');
      assert.ok(originDisclosureState.every(([name,open])=>open===(name==='tips-atlas-maps-league-bosses')));
      assert.equal(origin.hash,'#page=tips');assert.equal(origin.url,base+'#page=tips');
      assert.ok(origin.key&&Number.isInteger(origin.index));
      if(originKey===null)originKey=origin.key;else assert.equal(origin.key,originKey,'both native links start at the same Tips entry');
      await link.evaluate((el,key)=>{
       sessionStorage.setItem(key,'[]');
       const measure=e=>{
        const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
        const rows=JSON.parse(sessionStorage.getItem(key)||'[]');
        rows.push({type:e.type,trusted:e.isTrusted,exact:e.target===el&&document.activeElement===el,detail:e.detail??null,
         prevented:e.defaultPrevented,y:scrollY,top:r.top,hit:r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
        sessionStorage.setItem(key,JSON.stringify(rows.slice(-2)));
       };
       el.addEventListener('keydown',e=>{if(e.key==='Enter')measure(e);},{capture:true});
       el.addEventListener('click',measure,{capture:true,once:true});
      },witness);
      await journey.keyboard.press('Enter');
      await journey.waitForURL(destination);
      await journey.getByRole('heading',{level:1,name:heading,exact:true}).waitFor({state:'visible'});
      assert.equal(await journey.locator('link[rel=canonical]').getAttribute('href'),canonical);
      assert.equal(await journey.locator('script').count(),0);
      entered=await journey.evaluate(key=>JSON.parse(sessionStorage.getItem(key)||'[]'),witness);
      assert.deepEqual(entered.map(e=>[e.type,e.trusted,e.exact,e.prevented,e.hit]),[['keydown',true,true,false,true],['click',true,true,false,true]]);
      // Firefox may report detail 1 for an exact trusted keyboard Enter click.
      assert.ok(entered[1].detail===0||(engine==='firefox'&&entered[1].detail===1),JSON.stringify({engine,entered}));
      assert.ok(entered.every(e=>Math.abs(e.y-origin.y)<=8&&Math.abs(e.top-origin.top)<=8),JSON.stringify({origin,entered}));
      arrived=await journey.evaluate(()=>{const e=navigation.currentEntry;return {key:e.key,index:e.index,previous:navigation.entries()[e.index-1]?.key,href:location.href};});
      assert.ok(arrived.key);assert.equal(arrived.index,origin.index+1);assert.equal(arrived.previous,origin.key);assert.equal(arrived.href,destination);
      await journey.goBack({waitUntil:'domcontentloaded'});await journey.waitForURL(base+'#page=tips');
      await link.waitFor({state:'visible'});
      const exactReturn=()=>journey.waitForFunction(({id,origin,arrived,originDisclosureState})=>{
       const el=document.getElementById(id),r=el?.getBoundingClientRect(),entry=navigation.currentEntry,m=entry.getState()?.tipsStandaloneOrigin;
       const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
       if(!r)return false;
       const state=[...document.querySelectorAll('#page-tips.active details')].filter(n=>n.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING).map(n=>[n.id,n.open]);
       return r&&entry.key===origin.key&&entry.index===origin.index&&m?.id===id&&m.key===origin.key&&m.destinationKey===arrived.key&&
        JSON.stringify(state)===JSON.stringify(originDisclosureState)&&JSON.stringify(m.disclosures)===JSON.stringify(originDisclosureState)&&
        Math.abs(r.top+scrollY-origin.docTop)<=8&&
        navigation.entries()[entry.index+1]?.key===arrived.key&&document.activeElement===el&&Math.abs(scrollY-origin.y)<=8&&Math.abs(r.top-origin.top)<=8&&
        r.top>=edge-.5&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      },{id,origin,arrived,originDisclosureState});
      await exactReturn();back=await read(id);
      assert.equal(await atlas.evaluate(el=>el.open),id==='crafting-basics-page');
      if(id==='crafting-basics-page'){
       await journey.goForward({waitUntil:'domcontentloaded'});await journey.waitForURL(destination);
       await journey.getByRole('heading',{level:1,name:heading,exact:true}).waitFor({state:'visible'});
       assert.equal(await journey.locator('link[rel=canonical]').getAttribute('href'),canonical);
       assert.equal(await journey.locator('script').count(),0);
       const forwarded=await journey.evaluate(()=>({key:navigation.currentEntry.key,index:navigation.currentEntry.index,href:location.href,documentURL:document.URL}));
       assert.deepEqual(forwarded,{key:arrived.key,index:arrived.index,href:destination,documentURL:destination});
       await journey.goBack({waitUntil:'domcontentloaded'});await journey.waitForURL(base+'#page=tips');
       await link.waitFor({state:'visible'});await exactReturn();back=await read(id);
       assert.equal(await atlas.evaluate(el=>el.open),true);
      }
     }
     await journey.keyboard.press('Tab');
     assert.equal(await journey.evaluate(()=>document.activeElement?.textContent.trim()),'New to PoE? A few terms that will help');
     assert.equal(await journey.evaluate(()=>navigation.currentEntry.getState()?.tipsStandaloneOrigin),undefined);
    }catch(error){
     try{
      const final=await Promise.race([Promise.all([read(stage),journey.evaluate(key=>{try{return JSON.parse(sessionStorage.getItem(key)||'[]').slice(-24);}catch{return []; }},ring),journey.evaluate(()=>window.kocSequentialWheelTrace?.rows?.slice(-24)||[]),journey.evaluate(()=>window.kocSequentialGeometry?.samples?.slice(-4)||[])]),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'Sequential trace unavailable after 1000ms'}),1000))]);
      console.error('Standalone normal-motion same-entry journey failure',JSON.stringify({engine,stage,origin,entered,arrived,back,wheelPre,final}));
     }catch(diagnosticError){console.error('Standalone sequential diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
     throw error;
    }
   }finally{await sequentialContext.close();}
   // Separate reader journey: Gear stays open and the CTA is reached by real
   // native Tab order, never by forcing its focus or scrolling it into view.
   const gearContext=await b.newContext({viewport:{width:1363,height:936},reducedMotion:'no-preference'});
   let reader=null;
   try{
    reader=await gearContext.newPage();const id='crafting-basics-page';
    await reader.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await installStandaloneTrace(reader);
    await reader.goto(base);await reader.locator('#page-overview.active').waitFor({state:'visible'});
    await reader.getByRole('link',{name:'P5 Tips',exact:true}).press('Enter');
    await reader.waitForURL(base+'#page=tips');
    const gear=reader.locator('#page-tips.active #tips-gear-passive-checks');
    const group=gear.locator(':scope > summary');
    assert.equal(await gear.evaluate(e=>e.open),false);
    await group.press('Enter');await reader.locator('#tip-unwanted-gear').waitFor({state:'visible'});
    assert.equal(await gear.evaluate(e=>e.open),true);
    assert.ok(await group.evaluate(e=>e===document.activeElement));
    const visited=[];
    for(let i=0;i<46;i++){
     await reader.keyboard.press('Tab');
     const step=await reader.evaluate(()=>({id:document.activeElement?.id||'',text:document.activeElement?.textContent?.trim()||'',inside:!!document.activeElement?.closest('#page-tips.active')}));
     assert.ok(step.inside,JSON.stringify({step,visited}));visited.push(step);
     if(step.id===id)break;
    }
    assert.equal(visited.at(-1)?.id,id,JSON.stringify(visited));
    const ordered=visited.map(e=>e.id||e.text);
    const required=['Salvage and disenchant ↗','Finding the Forge ↗','GGG trading FAQ ↗','tip-crafting-artificer-s-orb','tip-crafting-gemcutter-s-prism','tip-crafting-blacksmith-s-whetstone','tip-crafting-orb-of-transmutation','tip-crafting-orb-of-augmentation','tip-crafting-regal-orb','tip-crafting-exalted-orb','tip-crafting-orb-of-alchemy','tip-crafting-chaos-orb','tip-crafting-divine-orb','tips-old-build-patch-history',id];
    let prior=-1;for(const key of required){const i=ordered.indexOf(key);assert.ok(i>prior,JSON.stringify({key,ordered}));prior=i;}
    function gearOpenWitness({id,origin=null,arrived=null,settle=false}){
     const link=document.getElementById(id),r=link?.getBoundingClientRect(),nav=window.navigation,e=nav?.currentEntry;
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
     const node=link?.closest('#page-tips.active'),m=e?.getState()?.tipsStandaloneOrigin,
      state=node&&[...node.querySelectorAll('details')].filter(x=>x.compareDocumentPosition(link)&Node.DOCUMENT_POSITION_FOLLOWING).map(x=>[x.id,x.open]);
     const ids=['tips-first-session','tips-returning-player','campaign-bonus-clip','act1-permanent-rewards','act2-permanent-rewards','act3-permanent-rewards','act4-permanent-rewards','act5-permanent-rewards','act6-permanent-rewards','tips-combat-controller-controls','tips-gear-passive-checks','tips-atlas-maps-league-bosses','gem-reshaping-details','original-launch-reference','launch-plan','tips-short-session'];
     const sample={id,y:scrollY,top:r?.top??null,bottom:r?.bottom??null,docTop:r?r.top+scrollY:null,left:r?.left??null,right:r?.right??null,edge,
      focus:document.activeElement===link,hit:!!r&&link.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
      hash:location.hash,url:location.href,key:e?.key??null,index:e?.index??null,state,entryURL:e?.url??null};
     const good=!!(r&&node&&e&&sample.key&&Number.isInteger(sample.index)&&sample.hash==='#page=tips'&&sample.entryURL===sample.url&&
      innerWidth===1363&&innerHeight===936&&sample.focus&&sample.hit&&r.width>0&&r.height>0&&r.top>=edge-.5&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
      document.documentElement.scrollWidth<=innerWidth+1&&Array.isArray(state)&&state.length===16&&
      state.every(([name,open],i)=>name===ids[i]&&open===(name==='tips-gear-passive-checks')));
     if(origin){
      const next=e&&nav.entries()[e.index+1];
      return good&&sample.key===origin.key&&sample.index===origin.index&&sample.url===origin.url&&
       JSON.stringify(state)===JSON.stringify(origin.state)&&JSON.stringify(m?.disclosures)===JSON.stringify(origin.state)&&
       m?.id===id&&m.key===origin.key&&m.destinationKey===arrived.key&&next?.key===arrived.key&&next.index===arrived.index&&next.url===arrived.url&&
       Math.abs(sample.y-origin.y)<=8&&Math.abs(sample.top-origin.top)<=8&&Math.abs(sample.docTop-origin.docTop)<=8?sample:false;
     }
     if(!settle)return good?sample:false;
     if(!good){delete window.kocGearOpenGeometry;return false;}
     const samples=[...(window.kocGearOpenGeometry||[]),sample].slice(-4);window.kocGearOpenGeometry=samples;
     const fields=['y','top','bottom','left','right','edge','docTop'];
     const stable=samples.length===4&&fields.every(k=>Math.max(...samples.map(x=>x[k]))-Math.min(...samples.map(x=>x[k]))<=.25)&&
      samples.every(x=>x.key===sample.key&&x.index===sample.index&&x.url===sample.url&&JSON.stringify(x.state)===JSON.stringify(state));
     return stable?{sample,samples}:false;
    }
    const originWait=await reader.waitForFunction(gearOpenWitness,{id,settle:true},{polling:'raf',timeout:30000});
    const {sample:origin,samples}=await originWait.jsonValue();await originWait.dispose();
    await reader.evaluate(()=>{delete window.kocGearOpenGeometry;});
    assert.equal(samples.length,4);
    assert.ok(samples.every(x=>['y','top','bottom','left','right','edge','docTop'].every(k=>Math.abs(x[k]-origin[k])<=.25)),JSON.stringify({origin,samples}));
    const independent=await reader.evaluate(gearOpenWitness,{id});
    assert.ok(independent&&independent.key===origin.key&&independent.index===origin.index&&independent.url===origin.url&&['y','top','bottom','left','right','edge','docTop'].every(k=>Math.abs(independent[k]-origin[k])<=.25),JSON.stringify({origin,independent}));
    assert.ok(origin.y>100&&origin.url===base+'#page=tips');
    const witness='koc-test-gear-open-crafting-enter-v1';
    const link=reader.locator('#page-tips.active #'+id);
    await link.evaluate((el,key)=>{
     sessionStorage.setItem(key,'[]');
     sessionStorage.setItem('koc-test-standalone-return-trace-v1','[]');
     const measure=e=>{
      const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom));
      const rows=JSON.parse(sessionStorage.getItem(key)||'[]');
      rows.push({type:e.type,trusted:e.isTrusted,exact:e.target===el&&document.activeElement===el,detail:e.detail??null,prevented:e.defaultPrevented,y:scrollY,top:r.top,hit:r.top>=edge-.5&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
      sessionStorage.setItem(key,JSON.stringify(rows.slice(-2)));
     };
     el.addEventListener('keydown',e=>{if(e.key==='Enter')measure(e);},{capture:true});
     el.addEventListener('click',measure,{capture:true,once:true});
    },witness);
    await reader.keyboard.press('Enter');
    await reader.waitForURL(craftingLanding);
    await reader.getByRole('heading',{level:1,name:'PoE 2 crafting basics',exact:true}).waitFor({state:'visible'});
    assert.equal(await reader.locator('link[rel=canonical]').getAttribute('href'),'https://kingofcasuals.github.io/crafting-basics/');
    assert.equal(await reader.locator('script').count(),0);
    const entered=await reader.evaluate(key=>JSON.parse(sessionStorage.getItem(key)||'[]'),witness);
    assert.deepEqual(entered.map(e=>[e.type,e.trusted,e.exact,e.prevented,e.hit]),[['keydown',true,true,false,true],['click',true,true,false,true]]);
    assert.ok(entered[1].detail===0||(engine==='firefox'&&entered[1].detail===1),JSON.stringify({engine,entered}));
    assert.ok(entered.every(e=>Math.abs(e.y-origin.y)<=8&&Math.abs(e.top-origin.top)<=8),JSON.stringify({origin,entered}));
    const arrived=await reader.evaluate(()=>{const e=navigation.currentEntry;return {key:e.key,index:e.index,previous:navigation.entries()[e.index-1]?.key,url:location.href};});
    assert.ok(arrived.key);assert.equal(arrived.index,origin.index+1);assert.equal(arrived.previous,origin.key);assert.equal(arrived.url,craftingLanding);
    await reader.goBack({waitUntil:'domcontentloaded'});await reader.waitForURL(base+'#page=tips');
    const restored=await reader.waitForFunction(gearOpenWitness,{id,origin,arrived},{polling:'raf',timeout:30000});
    const result=await restored.jsonValue();await restored.dispose();
    assert.ok(result.focus&&result.hit&&result.state[10][1],JSON.stringify({origin,result}));
    assert.equal(await gear.evaluate(e=>e.open),true);
    await reader.keyboard.press('Tab');assert.equal(await reader.evaluate(()=>document.activeElement?.textContent.trim()),'New to PoE? A few terms that will help');
    assert.equal(await reader.evaluate(()=>navigation.currentEntry.getState()?.tipsStandaloneOrigin),undefined);
   }catch(error){
    try{
     const final=reader&&await Promise.race([reader.evaluate(()=>{
      const link=document.getElementById('crafting-basics-page'),r=link?.getBoundingClientRect(),entry=window.navigation?.currentEntry;
      const marker=entry?.getState()?.tipsStandaloneOrigin;
      const trace=JSON.parse(sessionStorage.getItem('koc-test-standalone-return-trace-v1')||'[]');
      return {hash:location.hash,active:document.activeElement?.id||document.activeElement?.tagName,y:scrollY,
       rect:r&&[r.x,r.y,r.width,r.height],gear:document.getElementById('tips-gear-passive-checks')?.open??null,
       key:entry?.key??null,index:entry?.index??null,marker:marker&&{id:marker.id,key:marker.key,destinationKey:marker.destinationKey??null},trace:trace.slice(-24)};
     }),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
     console.error('Gear-open native crafting reader journey failure',JSON.stringify({engine,final}));
    }catch(diagnosticError){console.error('Gear-open journey diagnostic unavailable',String(diagnosticError.message).slice(0,180));}
    throw error;
   }finally{await gearContext.close();}
  }
  await p.close(); console.log('PASS',engine,width,'standalone crafting basics, exact ranged version, Scrying Pool, five Act 1 rewards, four Act 2 rewards, five Act 3 rewards, six Act 4 route rows, four Act 5 rewards, two Act 6 rewards, four item lines plus two-handed control');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
