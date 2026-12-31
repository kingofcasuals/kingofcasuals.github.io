const A = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
if (!['chromium','firefox','webkit'].includes(engine)) throw Error('Unknown browser engine: ' + engine);
if (!process.argv[2]) throw Error('Usage: node tools/check_skill_synergy_sword_browser.cjs PREVIEW_URL');
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base = new URL('/',process.argv[2]).href;
const sword = ['p100-sk-new-bloodied-blade','p100-sk-new-haemorrhage','picker-perforate','picker-sand-scour'].sort();
const onlyTwoHand = ['p100-sk-new-blade-plunge','p100-sk-new-rain-of-steel'];
const shield = ['picker-shield-charge','picker-shield-wall'];

(async () => {
 const b=await browser.launch({executablePath});
 try {
  for(const width of [320,390,1280]){
   const ctx=await b.newContext({viewport:{width,height:850}});
   try {
    await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});
    await page.locator('#skill-synergy-picker[open]').waitFor();
    // The desktop patch backdrop loads on navigation, not on Picker changes.
    if(width>=741)await page.waitForFunction(()=>{
     const stage=document.getElementById('guide-backdrop');
     const images=[...stage.querySelectorAll('img[src]')];
     return stage.dataset.view==='p100'&&!stage.hidden&&images.length>0&&images.every(img=>img.complete&&img.naturalWidth>0);
    });
    const main=page.locator('#synergy-weapon'),second=page.locator('#synergy-swap'),skill=page.locator('#synergy-skill'),out=page.locator('#synergy-result'),status=page.locator('#synergy-status');
    const options=()=>skill.locator('option').evaluateAll(list=>list.map(a=>a.value).filter(Boolean).sort());
    const hrefs=()=>out.locator('li a').evaluateAll(list=>list.map(a=>a.href));
    const loaded=[];
    // The footer independently lazy-loads its two exact promo assets when scrolled into view.
    // Every other request must still be absent while changing equipment.
    const promoAssets=await page.evaluate(()=>{
     const t=document.getElementById('release-streamer-promo-template');
     return t?[t.dataset.poster,t.dataset.video].filter(Boolean).map(url=>new URL(url,location.href).href):[];
    });
    page.on('request',r=>{if(!promoAssets.includes(r.url()))loaded.push(r.url());});
    A.equal(await status.innerText(),'Choose your first weapon to see skill examples.');
    A.equal(await out.innerText(),'');
    await second.selectOption('sword-2h');
    A.deepEqual(await options(),[],'no primary gear chosen');
    await second.selectOption('');
    for (const set of ['sword-1h','sword-2h','sword-dual','sword-buckler']) {
     await main.selectOption(set);
     A.deepEqual(await options(),set==='sword-2h'?[...sword,...onlyTwoHand].sort():sword,'sword, but no Armoured Shield: '+set);
     await skill.selectOption('picker-sand-scour');
     A.match(await status.innerText(),/Listed weapon requirement met: Sword \(one- or two-handed\)/);
     if(set==='sword-buckler'){
      A.equal(await out.getByText('Requires: Sword (one- or two-handed)',{exact:true}).count(),0);
      A.equal(await out.locator('[data-weapon-result]').count(),0);
      A.ok(await status.isVisible());
      A.equal(await status.innerText(),'Sand Scour. Listed weapon requirement met: Sword (one- or two-handed). Both setup and payoff use Set 1.');
      A.equal((await page.locator('#skill-synergy-picker').innerText()).match(/Listed weapon requirement met: Sword \(one- or two-handed\)\./g)?.length,1);
      A.equal(await page.locator('[data-synergy-equipment-advice]').isVisible(),false);
     }
    }
    const sand=await out.innerText();
    A.match(sand,/Heavy Stun.*consume an available Frenzy Charge.*Hold the skill/s);
    A.match(sand,/hold without either condition gives Ready Stance instead/);
    A.match(sand,/Sand Disks.*Sand Stance payoff/);
    A.deepEqual(await hrefs(),['https://poe2db.tw/us/Sand_Scour','https://poe2db.tw/us/Perforate']);

    await main.selectOption('sword-armoured');
    A.deepEqual(await options(),[...sword,...shield].sort());
    await skill.selectOption('picker-shield-charge');
    A.match(await status.innerText(),/Listed weapon requirement met: Armoured Shield/);
    A.equal(await page.locator('[data-synergy-equipment-advice]').isVisible(),true);
    A.match(await out.innerText(),/Use Shield Charge to shatter the wall/);
    A.match(await out.innerText(),/A Buckler does not qualify; neither does an unspecified offhand/);
    A.deepEqual(await hrefs(),['https://poe2db.tw/us/Shield_Wall','https://poe2db.tw/us/Shield_Charge']);

    await main.selectOption('armoured-shield');
    A.deepEqual(await options(),shield,'unspecified main hand must not imply sword');
    await main.selectOption('sword-buckler');
    A.deepEqual(await options(),sword,'Buckler cannot activate Armoured Shield');
    A.match(await status.innerText(),/Shield Charge was cleared: it needs Armoured Shield/);
    A.equal(await out.innerText(),'Pick a skill to see its weapon requirements and an example.');
    await skill.selectOption('picker-sand-scour');
    await skill.selectOption('');
    A.equal(await out.innerText(),'Pick a skill to see its weapon requirements and an example.');
    A.equal(await page.locator('[data-synergy-equipment-advice]').isVisible(),true);

    await second.selectOption('armoured-shield');
    A.deepEqual(await options(),[...sword,...shield].sort());
    A.match(await skill.locator('option[value="picker-shield-wall"]').innerText(),/Set 2 needed/);
    A.doesNotMatch(await skill.locator('option[value="picker-sand-scour"]').innerText(),/Set 2 needed/);
    await skill.selectOption('picker-shield-wall');
    A.match(await status.innerText(),/Set 2 only: switch to Armoured Shield/);
    A.equal(await out.getByText('Requires: Armoured Shield · Switch to your second weapon set.',{exact:true}).count(),1);
    A.equal(await out.getByText('Requires: Armoured Shield · Stay on your second weapon set.',{exact:true}).count(),1);
    await second.selectOption('sword-2h');
    A.deepEqual(await options(),[...sword,...onlyTwoHand].sort());
    A.doesNotMatch(await out.innerText(),/Shield Charge/);
    await skill.selectOption('p100-sk-new-blade-plunge');
    A.match(await status.innerText(),/Set 2 only: switch to Two-handed sword/);
    A.match(await out.innerText(),/Switch to your second weapon set.*Stay on your second weapon set/s);
    A.deepEqual(await hrefs(),['https://poe2db.tw/us/Rain_of_Steel','https://poe2db.tw/us/Blade_Plunge']);
    const bladeCopy=async()=>{
     A.match(await out.locator('h3').innerText(),/Blade Plunge/);
     const note=out.locator('[data-picker-skill-101]');
     A.equal(await note.count(),1);
     A.equal(await note.getAttribute('data-picker-skill-101'),'p100-sk-new-blade-plunge');
     A.match(await note.innerText(),/default Buried Blade limit is now 12, up from 10/);
     A.equal(await note.getByRole('link',{name:'GGG 1.0.1 notes ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/24252');
     const requirement=out.locator(':scope > p > strong').first();
     await requirement.scrollIntoViewIfNeeded();
     A.ok(await requirement.isVisible());
     A.equal(await requirement.innerText(),'Requires: Two-handed sword');
     A.match(await out.innerText(),/This example uses one two-handed sword for both steps\./);
     A.doesNotMatch(await out.innerText(),/Requires: Single|This routine needs/);
     A.match(await out.locator('section .release-notes').innerText(),/^Named 1\.0 prelaunch skill cards and 1\.0 patch list\./);
     A.doesNotMatch(await out.innerText(),/not tested|not in-game/i,'source detail is not a repeated test disclaimer');
     A.deepEqual(await out.locator('section .release-notes a').evaluateAll(list=>list.map(a=>a.href)),[
      'https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Skill%3A%20Rain%20of%20Steel','https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Skill%3A%20Blade%20Plunge']);
     A.match(await page.locator('#synergy-scope').innerText(),/The picker matches weapons, not attributes\./);
    };
    await bladeCopy();
    await second.selectOption('sword-dual');
    A.deepEqual(await options(),sword);
    A.equal(await skill.inputValue(),'');
    await main.selectOption('sword-2h');
    await skill.selectOption('p100-sk-new-blade-plunge');
    A.match(await status.innerText(),/Listed weapon requirement met: Two-handed sword/);
    await bladeCopy();
    A.doesNotMatch(await out.innerText(),/Switch to your second weapon set/);
    await skill.selectOption('p100-sk-new-rain-of-steel');
    const rainNote=out.locator('[data-picker-skill-101]');
    A.equal(await rainNote.count(),1);
    A.equal(await rainNote.getAttribute('data-picker-skill-101'),'p100-sk-new-rain-of-steel');
    A.match(await rainNote.innerText(),/default Buried Blade limit is now 12, up from 10.*separate \+5/s);
    A.equal(await rainNote.getByRole('link',{name:'GGG 1.0.1 notes ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/24252');
    A.deepEqual(await hrefs(),['https://poe2db.tw/us/Rain_of_Steel','https://poe2db.tw/us/Blade_Plunge']);
    await main.selectOption('sword-1h');
    await skill.selectOption('p100-sk-new-bloodied-blade');
    A.match(await out.innerText(),/Start with a Frenzy Charge.*still Bleeding/s);
    A.equal(await out.locator('[data-picker-skill-101]').count(),0,'unrelated sword skill has no inherited patch note');
    A.deepEqual(await hrefs(),['https://poe2db.tw/us/Bloodied_Blade','https://poe2db.tw/us/Haemorrhage']);

    await main.selectOption('crossbow'); await second.selectOption('');
    A.deepEqual(await options(),['p100-sk-18','p100-sk-18-explosive-grenade','p100-sk-2','p100-sk-3','p100-sk-6-fragmentation-rounds','picker-glacial-bolt','picker-permafrost-bolts']);
    // These fixtures are browser-only: verified equipment tests, not player recommendations.
    await page.evaluate(()=>{
     SYNERGY_SKILLS['fixture-sword-and-shield']={name:'Fixture combined step',requiresAll:['sword','armoured-shield'],role:'fixture',action:'fixture',db:'Shield_Charge'};
     SYNERGY_ROUTES.push(
      {steps:['fixture-sword-and-shield','picker-shield-charge'],title:'Fixture combined requirements',style:'fixture',evidence:'fixture',notes:'fixture',sources:[]},
      {steps:['picker-sand-scour','picker-shield-wall','picker-perforate'],title:'Fixture across declared sets',style:'fixture',evidence:'fixture',notes:'fixture',sources:[]});
    });
    await main.selectOption('sword-1h'); await second.selectOption('armoured-shield');
    A.ok(!(await options()).includes('fixture-sword-and-shield'),'a single step cannot borrow capabilities across sets');
    await skill.selectOption('picker-sand-scour');
    A.deepEqual(await out.locator('h4').allTextContents(),['Enter Sand Stance → release Sand Disks','Fixture across declared sets']);
    const bridge=out.locator('section').filter({hasText:'Fixture across declared sets'});
    A.match(await bridge.locator('li').nth(1).innerText(),/Switch to your second weapon set/);
    A.match(await bridge.locator('li').nth(2).innerText(),/Return to your equipped weapon set/);
    await second.selectOption('sword-armoured');
    A.ok((await options()).includes('fixture-sword-and-shield'),'a real combined Set 2 can satisfy both capabilities');
    await skill.selectOption('fixture-sword-and-shield');
    A.match(await out.locator('li').first().innerText(),/Requires: Sword \(one- or two-handed\), Armoured Shield.*Switch to your second weapon set/);
    await main.selectOption('sword-armoured'); await second.selectOption('');
    A.match(await status.innerText(),/Listed weapon requirement met/);
    A.doesNotMatch(await out.innerText(),/Switch to your second weapon set|Return to your equipped weapon set/);

    A.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    A.deepEqual(loaded,[],'no extra requests from changing gear');
    if(width===390){
    // Keep the original request window and all existing journeys above unchanged.
    // Use a fresh native history entry: no synthetic fixture skill can be restored.
    const resume=await ctx.newPage();
    resume.setDefaultTimeout(12000);
    await resume.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});
    await resume.locator('#skill-synergy-picker[open]').waitFor();
    const rm=resume.locator('#synergy-weapon'),rs=resume.locator('#synergy-swap'),rk=resume.locator('#synergy-skill');
    const choices=()=>Promise.all([rm.inputValue(),rs.inputValue(),rk.inputValue()]);
    const receipt=()=>resume.evaluate(()=>history.state?.synergyReloadSelection??null);
    const sentinel='fixture-other-history-owner';
    await resume.evaluate(v=>history.replaceState({...history.state,fixtureOtherOwner:v},'',location.href),sentinel);
    const startingDepth=await resume.evaluate(()=>history.length);
    A.deepEqual(await choices(),['','',''],'independent ordinary entry starts with defaults');
    // Synthetic changes cannot write a new reload receipt.
    await rm.selectOption('sword-buckler');
    A.equal(await receipt(),null);
    await rm.selectOption('');
    async function nativeChoice(control,value){
     const index=await control.locator('option').evaluateAll((opts,v)=>opts.findIndex(o=>o.value===v),value);
     A.ok(index>=0,'exact native selection option');
     await control.focus();await resume.keyboard.press('Home');
     for(let i=0;i<index;i++)await resume.keyboard.press('ArrowDown');
     await resume.keyboard.press('Tab');
     A.equal(await control.inputValue(),value,'trusted native select committed');
    }
    await nativeChoice(rm,'sword-buckler');await nativeChoice(rs,'sword-2h');await nativeChoice(rk,'picker-sand-scour');
    const saved=['sword-buckler','sword-2h','picker-sand-scour'];
    A.deepEqual(await choices(),saved);
    A.deepEqual(await receipt(),{version:1,hash:'#skill-synergy',values:saved});
    A.equal(await resume.evaluate(()=>history.state.fixtureOtherOwner),sentinel);
    A.equal(await resume.evaluate(()=>history.length),startingDepth);
    A.equal(new URL(resume.url()).hash,'#skill-synergy');
    const browse=resume.locator('#synergy-browse-classes');
    await browse.focus();await resume.keyboard.press('Enter');await resume.waitForURL('**/#page=classes');await resume.locator('#page-classes.active').waitFor();
    A.equal(await resume.evaluate(()=>history.length),startingDepth+1);
    await resume.goBack({waitUntil:'domcontentloaded'});await resume.waitForURL('**/#skill-synergy');await resume.locator('#page-p100.active #skill-synergy-picker[open]').waitFor();
    A.deepEqual(await choices(),saved,'mounted Back retains the selections without reload restore');
    await resume.goForward({waitUntil:'domcontentloaded'});await resume.waitForURL('**/#page=classes');await resume.locator('#page-classes.active').waitFor();
    await resume.goBack({waitUntil:'domcontentloaded'});await resume.waitForURL('**/#skill-synergy');
    A.deepEqual(await choices(),saved,'mounted Forward/Back keeps exact owner');
    const beforeReload=await resume.evaluate(()=>history.length);
    await resume.reload({waitUntil:'domcontentloaded'});
    await resume.locator('#skill-synergy-picker[open]').waitFor();
    A.equal(await resume.evaluate(()=>performance.getEntriesByType('navigation')[0]?.type),'reload');
    A.deepEqual(await choices(),saved,'true same-entry reload restores both declared sets and skill');
    A.equal(await resume.locator('#synergy-status').innerText(),'Sand Scour. Listed weapon requirement met: Sword (one- or two-handed). Both setup and payoff use Set 1.');
    A.deepEqual(await resume.locator('#synergy-result li a').evaluateAll(list=>list.map(a=>a.href)),['https://poe2db.tw/us/Sand_Scour','https://poe2db.tw/us/Perforate']);
    A.equal(await resume.evaluate(()=>history.length),beforeReload);
    A.equal(await resume.evaluate(()=>history.state.fixtureOtherOwner),sentinel);
    A.deepEqual(await receipt(),{version:1,hash:'#skill-synergy',values:saved});
    // Gear changes genuinely clear the incompatible choice; do not resurrect it.
    await nativeChoice(rs,'');await nativeChoice(rm,'crossbow');
    const cleared=['crossbow','',''];
    A.deepEqual(await choices(),cleared);A.deepEqual(await receipt(),{version:1,hash:'#skill-synergy',values:cleared});
    await resume.reload({waitUntil:'domcontentloaded'});await resume.locator('#skill-synergy-picker[open]').waitFor();
    A.deepEqual(await choices(),cleared);
    A.doesNotMatch(await resume.locator('#synergy-result').innerText(),/Sand Scour/);
    // A syntactically valid but incompatible saved skill is invalid as one exact receipt.
    await resume.evaluate(()=>history.replaceState({...history.state,synergyReloadSelection:{version:1,hash:'#skill-synergy',values:['crossbow','','picker-sand-scour']}},'',location.href));
    await resume.reload({waitUntil:'domcontentloaded'});await resume.locator('#skill-synergy-picker[open]').waitFor();
    A.deepEqual(await choices(),['','','']);A.equal(await receipt(),null);
    A.equal(await resume.evaluate(()=>history.state.fixtureOtherOwner),sentinel);
    A.equal(await resume.evaluate(()=>history.length),beforeReload);
    await resume.close();
    const fresh=await ctx.newPage();
    fresh.setDefaultTimeout(12000);
    await fresh.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});await fresh.locator('#skill-synergy-picker[open]').waitFor();
    A.deepEqual(await fresh.evaluate(()=>['synergy-weapon','synergy-swap','synergy-skill'].map(id=>document.getElementById(id).value)),['','','']);
    A.equal(await fresh.evaluate(()=>history.state?.synergyReloadSelection??null),null);
    await fresh.close();
    }
    console.log('PASS '+engine+' '+width+'px: sword/shield capabilities, Buckler and unknown offhand, exact source cards, Set 2, no extra fetch.');
   } finally { await ctx.close(); }
  }
 } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
