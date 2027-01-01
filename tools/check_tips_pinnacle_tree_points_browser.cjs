'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const leagueCopy='Plan on three points for that league’s Atlas tree from a League Pinnacle Boss. The 1.0 change reduced the reward from six; it does not apply to Expedition.';
const coreCopy='It takes 75 points to fill the Core Atlas tree in 1.0. Get them from marked Fortress maps or Atlas quest objectives. There are more points available than you need, so you can leave most Fortress maps for later. The old automatic Fortress completion mechanic is gone.';
const ggg='https://pathofexile2.com/community/post/683#:~:text=Defeating%20League%20Pinnacle%20Bosses%20now%20award';
const firstMap="After Act 6, use the World Map to reach the Ziggurat Refuge and speak to Doryani. Follow Legacy of the Precursors: test the Map Device, then take his Waystone reward when prompted. Select a reachable ordinary Atlas map, insert the Waystone, activate the device and enter a portal. Defeat its boss to complete the map, then speak to Doryani again. Run this map yourself, not through the Commander queue. Don’t count on unlimited revivals; the six maps above can fail on death.";
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,780],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=tips');
   if(width<400)await p.addStyleTag({content:'html{font-size:200%!important}'});
   const tips=p.locator('#page-tips.active');
   const card=tips.locator('.starter-card').filter({has:p.getByRole('heading',{name:'League Pinnacle Boss: three Atlas points',exact:true,includeHidden:true})});
   const section=card.locator('xpath=ancestor::details[1]'),summary=section.locator('summary');
   await summary.waitFor({state:'visible'});
   const commander=tips.locator('#tip-commander-queue');
   A.equal(await commander.count(),1);
   A.ok(!(await commander.isVisible()));
   const initial=await p.evaluate(()=>[location.hash,history.length]);
   await summary.press('Enter');
   await card.locator('p').first().waitFor();
   A.equal((await card.locator('p').first().innerText()).trim(),leagueCopy+' '+ "This change doesn’t list Expedition’s reward amount.");
   const previous=card.locator('xpath=preceding-sibling::article[1]');
   A.equal((await previous.locator('p').first().innerText()).trim(),coreCopy);
   A.equal(await card.getByRole('link').getAttribute('href'),ggg);
   A.ok(await commander.getByRole('heading',{name:'Commander stopped running maps?',exact:true}).isVisible());
   A.equal(await commander.locator('p').first().innerText(),'If the queue stopped because your Commander lacked troops, it resumes automatically once the Commander can afford the next map. If your Commander can’t run a map, you can remove the assigned Waystone.');
   A.equal(await commander.locator(':scope > p').count(),3);
   A.equal(await commander.locator(':scope > p').nth(1).innerText(),"Open Commanders on the Atlas and check the next map’s status. “Paused: Insufficient troops to run map”? Add troops to that Commander from the reserve. “Paused: Invalid map” or “Paused: Map unavailable”? Check the destination and its Waystone.");
   A.deepEqual(await commander.locator('a').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href'),e.target,e.rel])),[
    ['GGG: 1.0.1 Commander changes ↗','https://pathofexile2.com/community/post/24252','_blank','noopener noreferrer'],
    ['GGG: 1.0.1 Hotfix 4 ↗','https://pathofexile2.com/community/post/25389','_blank','noopener noreferrer'],
    ['Commander guide (1.0.1) ↗','https://poexile.com/factions/guide/commanders/','_blank','noopener noreferrer']
   ]);
   const waystone=commander.locator('xpath=preceding-sibling::article[1]');
   A.equal(await waystone.getAttribute('id'),'tip-atlas-waystone-level');
   A.equal(await waystone.locator('p').first().innerText(),'Look at the Waystone tooltip. It now shows the monster level of the area the Waystone will open.');
   const oldWaystoneSource=waystone.getByRole('link',{name:'GGG: Waystone tooltip changes ↗',exact:true});
   A.equal(await oldWaystoneSource.getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Waystone%20item%20popups');
   const walkthrough=waystone.locator('#tip-first-atlas-map');
   A.equal(await walkthrough.count(),1);
   await walkthrough.waitFor({state:'visible'});
   A.equal(await walkthrough.innerText(),firstMap);
   A.equal(await waystone.locator(':scope > p').count(),3);
   A.deepEqual(await waystone.locator('a').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href'),e.target,e.rel])),[
    ['GGG: Waystone tooltip changes ↗','https://pathofexile2.com/community/post/683#:~:text=Waystone%20item%20popups','_blank','noopener noreferrer'],
    ['Quest steps ↗','https://poe2db.tw/us/Legacy_of_the_Precursors','_blank','noopener noreferrer'],
    ['Waystones and map rules ↗','https://poe2db.tw/us/Waystones','_blank','noopener noreferrer']
   ]);
   const failure=waystone.locator('xpath=preceding-sibling::article[1]');
   A.equal(await failure.getAttribute('id'),'tip-atlas-map-failures');
   A.equal(await failure.locator('p').first().innerText(),'The Jade Isles, Sacred Reservoir, Derelict Mansion, Sealed Vault, The Patriarch Halls, and The Matriarch Halls can no longer be repeated after you die in that attempt.');
   const hideout=p.locator('#tip-101-hideout-restart');
   await hideout.waitFor();
   A.match(await hideout.innerText(),/Can’t load into your hideout after 1[.]0[.]1[?] Restart the game[.] GGG confirmed the fix on Dec[.] 23[.]/);
   const support=hideout.getByRole('link',{name:'GGG support update ↗',exact:true});
   A.equal(await support.getAttribute('href'),'https://www.reddit.com/r/PathOfExile2/comments/1ys4y16/comment/19uktttaeqc5g/?context=3');
   A.equal(await support.getAttribute('target'),'_blank');
   A.equal(await support.getAttribute('rel'),'noopener noreferrer');
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   // Native Tab from the original Waystone source reaches both new exact sources,
   // then both original Commander sources and the current status reference in order.
   const additions=[
    waystone.getByRole('link',{name:'Quest steps ↗',exact:true}),
    waystone.getByRole('link',{name:'Waystones and map rules ↗',exact:true})
   ];
   const sources=await commander.getByRole('link').all();
   A.equal(sources.length,3);
   await oldWaystoneSource.press('Tab');
   for(const [i,source] of [...additions,...sources].entries()){
    if(i)await p.keyboard.press('Tab');
    A.ok(await source.evaluate(e=>document.activeElement===e),i<2?'native first-map source focus':'native Commander source focus');
    // Independent geometry check after normal scrolling; focus must not move.
    A.ok(await source.evaluate(async e=>{
     e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return document.activeElement===e&&[...e.getClientRects()].some(r=>r.width&&r.height&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
    }),i<2?'focused first-map source has a reachable line':'focused Commander source has a reachable line');
   }
   A.deepEqual(await p.evaluate(()=>[location.hash,history.length]),initial);
   await summary.press('Space');
   A.ok(!(await commander.isVisible()));
   A.ok(await summary.evaluate(e=>document.activeElement===e));
   A.deepEqual(await p.evaluate(()=>[location.hash,history.length]),initial);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'Tips keyboard disclosure, distinct league points, unchanged Core Atlas and exact source');
  }finally{await p.close();}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
