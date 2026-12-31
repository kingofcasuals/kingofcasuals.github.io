const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine)||!process.argv[2])throw Error('Supply an approved browser engine and preview URL');
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
(async()=>{
const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
try{
 await Promise.all([390,1280].map(async width=>{
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(11000);
  const errors=[];p.on('pageerror',x=>errors.push(x.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});
  const w=p.locator('#synergy-weapon'),sw=p.locator('#synergy-swap'),pick=p.locator('#synergy-skill'), res=p.locator('#synergy-result');
  await w.waitFor();
  const vals=()=>pick.locator('option').evaluateAll(x=>x.map(i=>i.value));
  await w.selectOption('crossbow');
  a.ok(!(await vals()).includes('p100-sk-6'));
  await pick.selectOption('p100-sk-6-fragmentation-rounds');
  const parts=res.locator('section');a.equal(await parts.count(),2);
  a.equal(await res.getByText('Requires: Crossbow',{exact:true}).count(),0);
  a.equal(await res.locator('[data-weapon-result]').count(),0);
  const compactLive=p.locator('#synergy-status');
  a.ok(await compactLive.isVisible());
  a.equal(await compactLive.innerText(),'Fragmentation Rounds. 2 interaction examples. Listed weapon requirement met: Crossbow. Both setup and payoff use Set 1.');
  a.equal((await p.locator('#skill-synergy-picker').innerText()).match(/Listed weapon requirement met: Crossbow\./g)?.length,1);
  a.equal(await p.locator('[data-synergy-equipment-advice]').isVisible(),false);
  a.match(await parts.filter({hasText:'Place Ice Crystals → shatter one'}).innerText(),/at one of your crystals, not the enemy/);
  a.match(await parts.filter({hasText:'Freeze the enemy → shatter it'}).innerText(),/Shoot that Frozen enemy/);
  await pick.selectOption('picker-permafrost-bolts');await sw.selectOption('quarterstaff');
  const two=res.locator('section').filter({hasText:'Freeze with a Crossbow'});a.equal(await two.count(),1);
  a.equal(await two.locator('h4').innerText(),'Freeze with a Crossbow → Glacial Cascade if still Frozen');
  a.match(await two.innerText(),/uses both sets/);
  a.equal(await p.locator('[data-synergy-equipment-advice]').isVisible(),true);
  a.match(await two.innerText(),/If the same enemy is still Frozen, hit it with Glacial Cascade’s final spike/);
  a.equal(await two.locator('.release-notes').innerText(),'Skill descriptions.');
  a.doesNotMatch(await res.innerText(),/not tested|not in-game|haven’t been tested/i);
  a.equal((await p.locator('#skill-synergy-picker').innerText()).match(/not tested in-game/g)?.length,1);
  a.match(await two.innerText(),/No crystal is needed for the Freeze payoff/);
  a.doesNotMatch(await two.innerText(),/wears off during the swap/);
  a.deepEqual(await two.locator('li a').evaluateAll(links=>links.map(link=>link.href)),[
   'https://poe2db.tw/us/Permafrost_Bolts','https://poe2db.tw/us/Glacial_Cascade']);
  a.equal(await two.getByText('Requires: Quarterstaff · Switch to your second weapon set.',{exact:true}).count(),1);
  await sw.selectOption('');a.equal(await two.count(),0);
  await w.selectOption('quarterstaff');await sw.selectOption('crossbow');
  await pick.selectOption('picker-permafrost-bolts');
  a.equal(await two.count(),1);
  a.equal(await two.getByText('Requires: Crossbow · Switch to your second weapon set.',{exact:true}).count(),1);
  a.equal(await two.getByText('Requires: Quarterstaff · Return to your equipped weapon set.',{exact:true}).count(),1);
  await sw.selectOption('');a.equal(await two.count(),0);
  await w.selectOption('dagger');await pick.selectOption('p100-sk-new-viper-strike');
  a.equal(await res.locator('section').count(),2);a.match(await res.innerText(),/strongest Poison/);
  await w.selectOption('quarterstaff');await pick.selectOption('picker-frozen-locus');
  a.match(await res.innerText(),/aiming at your crystal/);
  await pick.selectOption('picker-killing-palm');a.match(await res.innerText(),/Power Charge/);
  await w.selectOption('spear');a.ok(!(await vals()).includes('picker-killing-palm'));
  const gear=p.locator('#advanced-gear-setups'), headline=gear.locator(':scope > summary');
  a.equal(await gear.locator('article').count(),15);a.equal(await gear.locator('article').first().isVisible(),false);
  await headline.press('Enter');a.equal(await gear.locator('article').last().isVisible(),true);
  const blue=gear.locator('#gear-recipe-blue-flame-bracers'), twisted=gear.locator('#gear-recipe-twisted-empyrean');
  a.match(await blue.innerText(),/lists no weapon requirement/);a.match(await blue.innerText(),/doesn’t guarantee/);
  a.match(await twisted.innerText(),/same|that set/);a.match(await twisted.innerText(),/stays Physical/);
  const sources=twisted.locator(':scope > details[data-gear-recipe-sources]'),sourceSummary=sources.locator(':scope > summary');
  const sourceLinks=sources.locator('a[href]');
  a.equal(await sources.count(),1);a.equal(await sources.evaluate(e=>e.open),false);
  a.equal(await sourceSummary.innerText(),'Sources');
  const sourceBox=await sourceSummary.boundingBox();a.ok(sourceBox&&sourceBox.height>=44&&sourceBox.width>=44);
  a.equal(await sourceSummary.locator('.roll-cue').evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
  a.equal(await sourceLinks.count(),4);a.equal(await sourceLinks.and(p.locator(':visible')).count(),0);
  const sourceOrigin=await p.evaluate(()=>[location.hash,history.length]);
  await sourceSummary.press('Enter');a.equal(await sources.evaluate(e=>e.open),true);
  a.equal(await sourceSummary.locator('.roll-cue').evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Hide ▴');
  a.ok(await sourceSummary.evaluate(e=>document.activeElement===e));
  a.deepEqual(await sourceLinks.evaluateAll(es=>es.map(e=>[e.textContent,e.getAttribute('href'),e.target,e.rel])),[
   ['GGG 1.0 notes ↗','https://pathofexile2.com/community/post/683#:~:text=Fixed%20a%20bug%20where%20the%20Twisted%20Empyrean%20unique%20Mace','_blank','noopener noreferrer'],
   ['Twisted Empyrean (PoE2DB) ↗','https://poe2db.tw/us/Twisted_Empyrean','_blank','noopener noreferrer'],
   ['Molten Blast (PoE2DB) ↗','https://poe2db.tw/us/Molten_Blast','_blank','noopener noreferrer'],
   ['Damage Conversion (PoE2DB) ↗','https://poe2db.tw/us/Damage_Conversion','_blank','noopener noreferrer']
  ]);
  a.equal(await sourceLinks.and(p.locator(':visible')).count(),4);
  await p.keyboard.press('Tab');a.ok(await sourceLinks.first().evaluate(e=>document.activeElement===e));
  await p.keyboard.press('Shift+Tab');a.ok(await sourceSummary.evaluate(e=>document.activeElement===e));
  a.equal(await gear.getByRole('link',{name:/GGG 1.0 notes/}).count(),15);
  await sourceSummary.press('Enter');a.equal(await sources.evaluate(e=>e.open),false);
  a.equal(await sourceSummary.locator('.roll-cue').evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
  a.ok(await sourceSummary.evaluate(e=>document.activeElement===e));
  a.equal(await sourceLinks.and(p.locator(':visible')).count(),0);
  a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),sourceOrigin);
  a.match(await gear.locator('#gear-recipe-corona-red-sun').innerText(),/still Ignited.*doesn’t leech/s);
  a.match(await gear.locator('#gear-recipe-candlemaker-living-bomb').innerText(),/Fire Infusion.*reach and applies Exposure/s);
  a.match(await gear.locator('#gear-recipe-idle-hands').innerText(),/first valid weapon set.*no cooldown/s);
  a.match(await gear.locator('#gear-recipe-pandemonius').innerText(),/before the Freeze wears off.*isn’t Freeze/s);
  a.match(await gear.locator('#gear-recipe-keelhaul-snap').innerText(),/actually Freezes.*only Chilled/s);
  a.match(await gear.locator('#gear-recipe-byrnabas-thunderstorm').innerText(),/extra Storm slot.*not a promise that overlapping storms stack Drench/s);
  a.match(await gear.locator("#gear-recipe-byrnabas-thunderstorm").innerText(),/Cold or Lightning Byrnabas.*1[.]0 reworked modifier/);
  a.doesNotMatch(await gear.locator("#gear-recipe-byrnabas-thunderstorm").innerText(),/New Cold or Lightning Byrnabas/);
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  a.deepEqual(errors,[]);
  console.log('PASS '+width+'px: five new routes, two target-specific actions, no unsupported defaults, fifteen separately labeled gear recipes');
  await p.close();
 }));
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
