const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
if (!['chromium','firefox','webkit'].includes(engine)) throw Error('Unknown browser engine: ' + engine);
if (!process.argv[2]) throw Error('Usage: node tools/check_skill_synergy_item_browser.cjs PREVIEW_URL');
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base = new URL('/',process.argv[2]).href;
const item = 'The Whispering Ice (Permafrost Staff)', wand = 'Adonia’s Ego (Siphoning Wand)';
const ids = ['picker-heart-of-ice','picker-icestorm'];
const wandIds = ['picker-pinnacle-of-power','picker-power-siphon'];

(async () => {
 const b=await browser.launch({executablePath});
 try {
  for (const width of [320,390,1280]) {
   const ctx=await b.newContext({viewport:{width,height:850}});
   try {
    await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const page=await ctx.newPage();page.setDefaultTimeout(12000);
    await page.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});
    await page.locator('#skill-synergy-picker[open]').waitFor();
    const main=page.locator('#synergy-weapon'), second=page.locator('#synergy-swap'), skills=page.locator('#synergy-skill'), result=page.locator('#synergy-result'), status=page.locator('#synergy-status');
    const choices=()=>skills.locator('option').evaluateAll(list=>list.map(o=>o.value).filter(Boolean).sort());
    assert.equal(await main.locator('option[value="whispering-ice"]').innerText(),'The Whispering Ice');
    assert.equal(await second.locator('option[value="whispering-ice"]').innerText(),'The Whispering Ice');
    for (const control of [main,second]) {
      assert.deepEqual(await control.locator('optgroup[label="Named unique weapons and offhands"] option').allTextContents(),['Adonia’s Ego','Atziri’s Rule','The Last Lament','The Whispering Ice','Twisted Empyrean','Atziri’s Contempt','The Ordained','Fury of the King','Nightfall']);
    }
    assert.match(await page.locator('#synergy-scope').innerText(),/Ordinary base weapons do not grant both skills in these pairings/);
    const requests=[];
    // The footer independently lazy-loads its two exact promo assets when scrolled into view.
    // Every other request must still be absent while changing equipment.
    const promoAssets=await page.evaluate(()=>{
     const t=document.getElementById('release-streamer-promo-template');
     return t?[t.dataset.poster,t.dataset.video].filter(Boolean).map(url=>new URL(url,location.href).href):[];
    });
    page.on('request',r=>{if(!promoAssets.includes(r.url()))requests.push(r.url());});
    await second.selectOption('whispering-ice');
    assert.deepEqual(await choices(),[]);
    assert.ok(await skills.isDisabled());
    await second.selectOption('');
    await main.selectOption('other');
    assert.deepEqual(await choices(),[]);
    await main.selectOption('quarterstaff');
    assert.deepEqual(await choices(),['p100-checked-frost-wall','p100-sk-6','picker-falling-thunder','picker-frozen-locus','picker-killing-palm','picker-tempest-bell','picker-tempest-flurry'],'Quarterstaff is not The Whispering Ice');
    await main.selectOption('whispering-ice');
    assert.deepEqual(await choices(),ids);
    await skills.selectOption('picker-heart-of-ice');
    assert.ok((await status.innerText()).includes('Listed weapon requirement met: '+item));
    assert.match(await result.innerText(),/With Heart of Ice active, get enemies into your Presence.*Chilled/);
    assert.match(await result.innerText(),/affected enemies are in front of you.*consume their Chill or Freeze.*improve its bolts/);
    assert.match(await result.innerText(),/not just a staff.*Keep the staff equipped for both steps/s);
    assert.deepEqual(await result.locator('li a').evaluateAll(list=>list.map(a=>a.href)),['https://poe2db.tw/us/Heart_of_Ice','https://poe2db.tw/us/Icestorm']);
    assert.equal(await result.getByRole('link',{name:/The Whispering Ice item/}).getAttribute('href'),'https://poe2db.tw/us/The_Whispering_Ice');

    await main.selectOption('crossbow');
    assert.doesNotMatch(await result.innerText(),/Icestorm|Heart of Ice/);
    await second.selectOption('whispering-ice');
    assert.deepEqual(await choices(),['p100-sk-18','p100-sk-18-explosive-grenade','p100-sk-2','p100-sk-3','p100-sk-6-fragmentation-rounds','picker-glacial-bolt','picker-permafrost-bolts',...ids].sort());
    assert.match(await skills.locator('option[value="picker-icestorm"]').innerText(),/Set 2 needed/);
    await skills.selectOption('picker-icestorm');
    assert.ok((await status.innerText()).includes('Set 2 only: switch to '+item));
    assert.equal(await result.getByText('Requires: '+item+' · Switch to your second weapon set.',{exact:true}).count(),1);
    assert.equal(await result.getByText('Requires: '+item+' · Stay on your second weapon set.',{exact:true}).count(),1);
    await second.selectOption('');
    assert.doesNotMatch(await result.innerText(),/Icestorm|Heart of Ice/);
    assert.equal(await main.locator('option[value="adonias-ego"]').innerText(),'Adonia’s Ego');
    assert.equal(await second.locator('option[value="adonias-ego"]').innerText(),'Adonia’s Ego');
    await main.selectOption('whispering-ice');
    assert.deepEqual(await choices(),ids,'the named staff does not satisfy the named wand');
    await main.selectOption('adonias-ego');
    assert.deepEqual(await choices(),wandIds);
    await skills.selectOption('picker-power-siphon');
    assert.ok((await status.innerText()).includes('Listed weapon requirement met: '+wand));
    assert.match(await result.innerText(),/highlighted as being in Culling range.*grants a Power Charge/);
    assert.match(await result.innerText(),/maximum Power Charges.*consume all of them for its elemental buff/);
    assert.match(await result.innerText(),/generic wand does not prove that it grants Pinnacle of Power/);
    assert.deepEqual(await result.locator('li a').evaluateAll(list=>list.map(a=>a.href)),['https://poe2db.tw/us/Power_Siphon','https://poe2db.tw/us/Pinnacle_of_Power']);
    assert.equal(await result.getByRole('link',{name:/Adonia’s Ego item/}).getAttribute('href'),'https://poe2db.tw/us/Adonias_Ego');
    await main.selectOption('other');
    assert.deepEqual(await choices(),[]);
    assert.doesNotMatch(await result.innerText(),/Power Siphon|Pinnacle of Power/);
    await second.selectOption('adonias-ego');
    assert.deepEqual(await choices(),wandIds);
    assert.match(await skills.locator('option[value="picker-pinnacle-of-power"]').innerText(),/Set 2 needed/);
    await skills.selectOption('picker-pinnacle-of-power');
    assert.ok((await status.innerText()).includes('Set 2 only: switch to '+wand));
    assert.equal(await result.getByText('Requires: '+wand+' · Switch to your second weapon set.',{exact:true}).count(),1);
    assert.equal(await result.getByText('Requires: '+wand+' · Stay on your second weapon set.',{exact:true}).count(),1);
    assert.deepEqual(await requests,[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'px: exact item required, generic gear excluded, item+skill sources, explicit Set 2, no extra fetch');
   } finally { await ctx.close(); }
  }
 } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
