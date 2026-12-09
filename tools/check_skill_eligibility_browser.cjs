const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_skill_eligibility_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
const dagger=['p100-sk-new-blade-vortex','p100-sk-new-ethereal-knives','p100-sk-new-pestilent-volley','p100-sk-new-viper-strike'];
const cross=['p100-sk-18','p100-sk-18-explosive-grenade','p100-sk-2','p100-sk-3','p100-sk-6-fragmentation-rounds','picker-glacial-bolt','picker-permafrost-bolts'];
const spear=['picker-twister','picker-whirling-slash'];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [320,390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:850}});
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p=await ctx.newPage();p.setDefaultTimeout(11000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const picker=p.locator('#skill-synergy-picker'),primary=p.locator('#synergy-weapon'),secondary=p.locator('#synergy-swap');
  const skill=p.locator('#synergy-skill'),result=p.locator('#synergy-result'),status=p.locator('#synergy-status');
  const options=()=>skill.locator('option').evaluateAll(list=>list.map(o=>o.value).filter(Boolean));
  const focused=id=>p.evaluate(id=>document.activeElement?.id===id,id);
  const only=async(expected)=>assert.deepEqual((await options()).sort(),[...expected].sort());

  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('#page-overview.active').waitFor();
  await p.getByRole('link',{name:'Build around a skill',exact:true}).click();
  await picker.locator('summary').waitFor();
  assert.equal(await picker.getAttribute('open'),'');
  assert.equal(new URL(p.url()).hash,'#skill-synergy');
  await only([]);
  assert.ok(await skill.isDisabled());
  await secondary.selectOption('crossbow');
  await only([]);
  assert.ok(await skill.isDisabled());
  assert.match(await result.innerText(),/Select your equipped weapon first/);
  assert.equal(await result.locator('ol').count(),0);
  await secondary.selectOption('');
  await primary.selectOption('dagger');
  await only(dagger);
  assert.ok(!(await options()).includes('p100-sk-6'),'Glacial Cascade must not be offered on Dagger alone');
  await skill.focus();await skill.press('ArrowDown');
  assert.ok(dagger.includes(await skill.inputValue()),'native arrow selection cannot reach another weapon');
  assert.ok(await focused('synergy-skill'));
  await skill.selectOption('p100-sk-new-viper-strike');
  assert.match(await status.innerText(),/Listed weapon requirement met: Dagger/);
  assert.deepEqual(await result.locator('section').filter({hasText:'Poison → Impale → extract'}).locator('li a').evaluateAll(list=>list.map(a=>a.href)),[
   'https://poe2db.tw/us/Viper_Strike','https://poe2db.tw/us/Ethereal_Knives','https://poe2db.tw/us/Blade_Vortex']);
  await secondary.selectOption('crossbow');
  await only([...dagger,...cross]);
  assert.doesNotMatch(await skill.locator('option[value="p100-sk-new-viper-strike"]').innerText(),/Set 2 needed/);
  assert.match(await skill.locator('option[value="p100-sk-2"]').innerText(),/^Gas Grenade \(Set 2 needed\)$/);
  assert.equal(await skill.inputValue(),'p100-sk-new-viper-strike','valid selection should survive declared gear change');
  await skill.selectOption('p100-sk-2');
  assert.match(await status.innerText(),/Set 2 only: switch to Crossbow/);
  assert.equal(await result.getByText(/Switch to your second weapon set/).count(),1);
  assert.equal(await result.getByText(/Stay on your second weapon set/).count(),1);
  // A browser-local fixture confirms shared options show both real compatible routes, main-only first,
  // and a route blocked by another step never appears merely because the anchor fits.
  await p.evaluate(()=>{
   SYNERGY_ROUTES.unshift({steps:['p100-sk-new-viper-strike','p100-sk-2'],title:'Fixture shared swap route',style:'fixture',notes:'fixture',evidence:'fixture',sources:[]});
   SYNERGY_ROUTES.unshift({steps:['p100-sk-new-viper-strike','p100-checked-frost-wall'],title:'Fixture forbidden unknown step',style:'fixture',notes:'fixture',evidence:'fixture',sources:[]});
   document.getElementById('synergy-swap').dispatchEvent(new Event('change'));
  });
  await skill.selectOption('p100-sk-new-viper-strike');
  assert.deepEqual(await result.locator('h4').allTextContents(),['Poison → Impale → extract','Poison one enemy → spread that Poison','Fixture shared swap route']);
  assert.match(await result.locator('[data-weapon-result]').nth(0).innerText(),/Listed weapon requirement met: Dagger/);
  assert.match(await result.locator('section').filter({hasText:'Fixture shared swap route'}).locator('[data-weapon-result]').innerText(),/This routine uses both sets\. Switch to Crossbow/);
  assert.doesNotMatch(await result.innerText(),/forbidden unknown step|Frost Wall/);
  await secondary.selectOption('');
  assert.equal(await skill.inputValue(),'p100-sk-new-viper-strike');
  assert.deepEqual(await result.locator('h4').allTextContents(),['Poison → Impale → extract','Poison one enemy → spread that Poison'],'dropping a second weapon hides only its route');
  await primary.focus();
  await primary.selectOption('spear');
  assert.ok(await focused('synergy-weapon'),'clearing selection should not steal focus');
  assert.equal(await skill.inputValue(),'');
  assert.match(await status.innerText(),/Previous skill is no longer available/);
  assert.equal(await result.locator('ol').count(),0);
  await only(spear);
  await skill.selectOption('picker-twister');
  assert.match(await status.innerText(),/Listed weapon requirement met: Spear/);
  assert.match(await result.innerText(),/Whirlwind/);
  const noCombo='No combo here for that setup. Try a different weapon or add a second set.';
  await primary.focus();
  await primary.selectOption('other');
  await only([]);
  assert.ok(await skill.isDisabled());
  assert.ok(await focused('synergy-weapon'),'empty state should not steal weapon focus');
  assert.equal(await result.innerText(),noCombo);
  assert.equal(await status.getAttribute('role'),'status');
  assert.equal(await status.innerText(),'Previous skill is no longer available. '+noCombo);
  assert.equal(await result.locator('ol').count(),0);
  await secondary.focus();
  await secondary.selectOption('bow');
  assert.ok(await focused('synergy-swap'),'recovering should not steal second-set focus');
  assert.ok(!(await skill.isDisabled()));
  assert.equal(await result.innerText(),'Pick a skill for these weapon choices.');
  assert.deepEqual(await skill.locator('option[value="picker-lightning-rod"]').allTextContents(),['Lightning Rod (Set 2 needed)']);
  await skill.selectOption('picker-lightning-rod');
  assert.match(await status.innerText(),/Set 2 only: switch to Bow before the first step/);
  assert.match(await result.innerText(),/Plant a Lightning Rod/);
  await secondary.selectOption('');
  await only([]);
  assert.ok(await skill.isDisabled());
  assert.equal(await result.innerText(),noCombo);
  // Declaring a Quarterstaff never makes the unknown Frost Wall route eligible.
  await primary.selectOption('quarterstaff');
  assert.ok(!(await options()).includes('p100-checked-frost-wall'));
  assert.doesNotMatch(await result.innerText(),/Ice Crystals/);
  await p.goBack();await p.locator('#page-overview.active').waitFor();
  assert.ok(await focused('home-skill-synergy'),'Back must focus the deliberate Home origin');
  await p.goForward();await picker.locator('summary').waitFor();
  assert.equal(new URL(p.url()).hash,'#skill-synergy');assert.equal(await picker.getAttribute('open'),'');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('PASS '+width+'px: native filtered options, explicit swap and alternate eligibility, stale selection reset, unknown/no-gear, Home and history.');
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
