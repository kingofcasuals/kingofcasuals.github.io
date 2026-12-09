const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine: '+engine);
if(!process.argv[2])throw Error('Usage: node tools/check_skill_synergy_browser.cjs PREVIEW_URL');
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [320,390,1280]){
  const ctx=await b.newContext({viewport:{width,height:850}});await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());const p=await ctx.newPage();p.setDefaultTimeout(12000);const err=[];p.on('pageerror',e=>err.push(e.message));
  await p.goto(base+'#patch=1.0.0');const summary=p.locator('#skill-synergy-picker>summary'), tool=p.locator('#skill-synergy-picker'), weapon=p.locator('#synergy-weapon'), swap=p.locator('#synergy-swap'), skill=p.locator('#synergy-skill'), status=p.locator('#synergy-status'), r=p.locator('#synergy-result');await summary.waitFor();
  A.equal(await weapon.isVisible(),false); const expectedHash=new URL(p.url()).hash;
  await summary.focus();await p.keyboard.press('Enter');A.equal(await tool.getAttribute('open'),'');
  for(const id of ['synergy-weapon','synergy-swap','synergy-skill']){await p.keyboard.press('Tab');A.equal(await p.evaluate(()=>document.activeElement.id),id);}
  await skill.selectOption('p100-sk-new-ethereal-knives');A.match(await status.innerText(),/Weapon not selected.*Dagger/);A.doesNotMatch(await status.innerText(),/requirement met|compatible/);
  await weapon.selectOption('dagger');A.match(await status.innerText(),/Listed weapon requirement met: Dagger/);A.deepEqual(await r.locator('li strong').allTextContents(),['Viper Strike · Apply Poison','Ethereal Knives · Apply Impale','Blade Vortex · Extract Impale']);
  const links=await r.locator('li a').evaluateAll(a=>a.map(e=>e.href));A.deepEqual(links,['https://poe2db.tw/us/Viper_Strike','https://poe2db.tw/us/Ethereal_Knives','https://poe2db.tw/us/Blade_Vortex']);A.match(await r.innerText(),/spectral knives that do not hit/);
  await skill.selectOption('p100-sk-6');A.match(await status.innerText(),/Not available.*Quarterstaff.*Frost Wall.*not verified/);A.doesNotMatch(await r.innerText(),/Aim the final spike/);
  await swap.selectOption('quarterstaff');A.match(await status.innerText(),/Weapon swap required.*Quarterstaff.*not verified/);
  A.match(await r.innerText(),/No weapon requirement listed; compatibility not verified.*Place a wall/s);
  A.match(await r.innerText(),/consuming Freeze are separate payoffs/);A.match(await r.locator('li').last().innerText(),/Switch to your second weapon set/);
  A.match(await r.innerText(),/hitting a crystal does not by itself meet the Frozen-enemy condition/);
  await weapon.selectOption('quarterstaff');await swap.selectOption('');
  A.match(await status.innerText(),/Listed weapon requirement met: Quarterstaff.*Frost Wall.*not verified/);
  A.doesNotMatch(await r.innerText(),/Switch to your second weapon set/);
  await weapon.selectOption('');await swap.selectOption('quarterstaff');
  A.match(await status.innerText(),/Weapon not selected.*Quarterstaff.*Frost Wall.*not verified/);
  A.doesNotMatch(await status.innerText(),/requirement met|swap required/i);
  await skill.selectOption('p100-checked-frost-wall');A.match(await r.locator('p').first().innerText(),/No weapon requirement listed/);
  A.equal(new URL(p.url()).hash,expectedHash); A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)); A.deepEqual(err,[]);
  await p.goto(base+'#p100-sup-12-feeding-frenzy-ii');const drawer=p.locator('details[data-gem-id="p100-sup-12-feeding-frenzy-ii"]');await drawer.locator('summary').click();await drawer.locator('table tbody tr').first().waitFor();A.equal(await drawer.locator('table tbody tr').count(),2);
  console.log('PASS '+engine+' '+width+'px picker keyboard, weapon mismatch/swap/unknown, sources, unchanged exact gem drawer');
  await ctx.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
