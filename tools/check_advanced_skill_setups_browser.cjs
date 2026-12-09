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
  a.match(await parts.filter({hasText:'Place Ice Crystals → shatter one'}).innerText(),/at one of your crystals, not the enemy/);
  a.match(await parts.filter({hasText:'Freeze the enemy → shatter it'}).innerText(),/Shoot that Frozen enemy/);
  await pick.selectOption('picker-permafrost-bolts');await sw.selectOption('quarterstaff');
  const two=res.locator('section').filter({hasText:'Freeze with a Crossbow'});a.equal(await two.count(),1);
  a.match(await two.innerText(),/uses both sets/);a.match(await two.innerText(),/Switch to your second weapon set/);a.match(await two.innerText(),/still Frozen/);
  await sw.selectOption('');a.equal(await two.count(),0);
  await w.selectOption('dagger');await pick.selectOption('p100-sk-new-viper-strike');
  a.equal(await res.locator('section').count(),2);a.match(await res.innerText(),/strongest Poison/);
  await w.selectOption('quarterstaff');await pick.selectOption('picker-frozen-locus');
  a.match(await res.innerText(),/aiming at your crystal/);
  await pick.selectOption('picker-killing-palm');a.match(await res.innerText(),/Power Charge/);
  await w.selectOption('spear');a.ok(!(await vals()).includes('picker-killing-palm'));
  const gear=p.locator('#advanced-gear-setups'), headline=gear.locator('summary');
  a.equal(await gear.locator('article').count(),6);a.equal(await gear.locator('article').first().isVisible(),false);
  await headline.press('Enter');a.equal(await gear.locator('article').last().isVisible(),true);
  const blue=gear.locator('#gear-recipe-blue-flame-bracers'), twisted=gear.locator('#gear-recipe-twisted-empyrean');
  a.match(await blue.innerText(),/lists no weapon requirement/);a.match(await blue.innerText(),/doesn’t guarantee/);
  a.match(await twisted.innerText(),/same|that set/);a.match(await twisted.innerText(),/stays Physical/);
  a.equal(await gear.getByRole('link',{name:/GGG 1.0 notes/}).count(),6);
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  a.deepEqual(errors,[]);
  console.log('PASS '+width+'px: five new routes, two target-specific actions, no unsupported defaults, six separately labeled gear recipes');
  await p.close();
 }));
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
