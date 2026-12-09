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
  A.match(await tool.innerText(),/does not select or filter by class/);
  A.match(await tool.locator('#synergy-scope').innerText(),/Four reviewed 1\.0 examples, not a complete skill list or automatic combo builder/);
  A.equal(await tool.getByRole('link',{name:'Browse classes',exact:true}).getAttribute('href'),'#page=classes');
  for(const id of ['synergy-weapon','synergy-swap','synergy-skill']){await p.keyboard.press('Tab');A.equal(await p.evaluate(()=>document.activeElement.id),id);}
  await skill.selectOption('p100-sk-new-ethereal-knives');A.match(await status.innerText(),/Weapon not selected.*Dagger/);A.doesNotMatch(await status.innerText(),/requirement met|compatible/);
  await weapon.selectOption('dagger');A.match(await status.innerText(),/Listed weapon requirement met: Dagger/);A.deepEqual(await r.locator('li strong').allTextContents(),['Viper Strike · Apply Poison','Ethereal Knives · Apply Impale','Blade Vortex · Extract Impale']);
  const links=await r.locator('li a').evaluateAll(a=>a.map(e=>e.href));A.deepEqual(links,['https://poe2db.tw/us/Viper_Strike','https://poe2db.tw/us/Ethereal_Knives','https://poe2db.tw/us/Blade_Vortex']);A.match(await r.innerText(),/spectral knives that do not hit/);
  A.match(await r.innerText(),/Dagger setup and payoff/); A.doesNotMatch(await r.innerText(),/Shadow-style/);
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
  const comboRequests=[];
  const recordComboRequest=req=>comboRequests.push(req.url());
  p.on('request',recordComboRequest);
  const extraCombos=[
   {type:'crossbow',name:'Crossbow',ids:['p100-sk-2','p100-sk-18-explosive-grenade'],
    roles:['Gas Grenade · Make a Poison cloud','Explosive Grenade · Detonate the cloud'],
    pages:['Gas_Grenade','Explosive_Grenade'],trigger:/Use Explosive Grenade as your Detonator/,
    note:/already Ignited enemy touching the cloud no longer detonates it/,
    onePatchSource:'https://pathofexile2.com/community/post/683#skill-changes:~:text=Poison%20clouds%20no%20longer%20detonate%20when%20they%20are%20touching%20an%20ignited%20enemy.'},
   {type:'spear',name:'Spear',ids:['picker-whirling-slash','picker-twister'],
    roles:['Whirling Slash · Create a Whirlwind','Twister · Consume the Whirlwind'],
    pages:['Whirling_Slash','Twister'],trigger:/Send Twister through the Whirlwind.*creates extra twisters/,
    note:/Twister needs to touch the Whirlwind.*Leaving the Whirlwind’s area first collapses it/s}
  ];
  for(const combo of extraCombos){
   await weapon.selectOption('dagger'); await swap.selectOption(''); await skill.selectOption(combo.ids[0]);
   A.match(await status.innerText(),new RegExp('Not available.*Requires '+combo.name));
   A.doesNotMatch(await r.innerText(),combo.trigger);
   await weapon.selectOption(''); await swap.selectOption(combo.type);
   A.match(await status.innerText(),new RegExp('Weapon not selected.*'+combo.name));
   A.doesNotMatch(await status.innerText(),/requirement met|swap required/i);
   await weapon.selectOption('dagger');
   A.match(await status.innerText(),new RegExp('Weapon swap required.*'+combo.name));
   A.equal(await r.getByText('Requires: '+combo.name+' · Switch to your second weapon set.',{exact:true}).count(),2);
   await weapon.selectOption(combo.type); await swap.selectOption(''); await skill.selectOption(combo.ids[1]);
   A.match(await status.innerText(),new RegExp('Listed weapon requirement met: '+combo.name));
   A.doesNotMatch(await r.innerText(),/Switch to your second weapon set/);
   A.deepEqual(await r.locator('li strong').allTextContents(),combo.roles);
   A.deepEqual(await r.locator('li a').evaluateAll(list=>list.map(a=>a.href)),combo.pages.map(db=>'https://poe2db.tw/us/'+db));
   A.match(await r.innerText(),combo.trigger); A.match(await r.innerText(),combo.note);
   const sources=await r.locator('.release-notes a').evaluateAll(list=>list.map(a=>a.href));
   A.deepEqual(sources,combo.onePatchSource?[combo.onePatchSource]:[]);
  }
  p.off('request',recordComboRequest);
  A.deepEqual(comboRequests,[],'changing picker selections must not fetch');
  A.equal(new URL(p.url()).hash,expectedHash); A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)); A.deepEqual(err,[]);
  await tool.getByRole('link',{name:'Browse classes',exact:true}).click();
  await p.locator('#page-classes.active').waitFor();
  await p.goto(base+'#p100-sup-12-feeding-frenzy-ii');const drawer=p.locator('details[data-gem-id="p100-sup-12-feeding-frenzy-ii"]');await drawer.locator('summary').click();await drawer.locator('table tbody tr').first().waitFor();A.equal(await drawer.locator('table tbody tr').count(),2);
  console.log('PASS '+engine+' '+width+'px picker keyboard, weapon mismatch/swap/unknown, sources, unchanged exact gem drawer');
  await ctx.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
