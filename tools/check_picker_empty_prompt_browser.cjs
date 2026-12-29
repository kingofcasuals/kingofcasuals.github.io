'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const engine=require(process.env.PLAYWRIGHT_MODULE||'playwright')[name];
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for(const width of [320,1920]){
   const p=await b.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
   try {
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'#skill-synergy',{waitUntil:'domcontentloaded'});
    const picker=p.locator('#page-p100.active #skill-synergy-picker[open]');
    const weapon=picker.locator('#synergy-weapon'), skill=picker.locator('#synergy-skill'), status=picker.getByRole('status'), result=picker.locator('#synergy-result');
    await weapon.waitFor(); await p.waitForFunction(()=>document.querySelector('#synergy-skill')?.disabled);
    if(width===320)await p.evaluate(()=>{document.documentElement.style.fontSize='200%'});
    const start='Choose your first weapon to see skill examples.';
    const empty='This picker can’t check an unlisted weapon. If your other weapon is listed, choose it in Set 2.';
    const prompt=async(str)=>{
     assert.equal(await status.count(),1);
     assert.equal((await status.innerText()).includes(str),true);
     assert.equal((await picker.innerText()).split(str).length-1,1,'one readable copy of the empty prompt');
     assert.equal(await result.innerText(),'');
     assert.equal(await skill.isDisabled(),true);
    };
    await prompt(start);
    const ordinary=['','bow','crossbow','dagger','mace','quarterstaff','spear','talisman','sword-1h','sword-2h','sword-dual','sword-armoured','sword-buckler','armoured-shield','other'];
    const values=await weapon.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));
    assert.deepEqual(values.slice(0,ordinary.length),ordinary);
    assert.equal(values[ordinary.length],'adonias-ego');
    const namedTail=['screamcatcher','shattered-moon','shiversting','the-flame-of-hope','the-last-lament','the-ordained','the-unborn-lich','the-watcher-in-the-dark','whispering-ice','twisted-empyrean','viper-s-pledge','windripper'];
    assert.deepEqual(values.slice(-namedTail.length),namedTail);
    await weapon.focus();
    // End reaches the alphabetically final named Unique, not the moved ordinary fallback.
    await p.keyboard.press('End'); await p.keyboard.press('Enter');
    assert.equal(await weapon.inputValue(),'windripper');
    assert.equal(await weapon.evaluate(e=>e===document.activeElement),true);
    assert.deepEqual(await skill.locator('option:not([value=""])').evaluateAll(nodes=>nodes.map(n=>n.value)),['picker-perfect-squall']);
    assert.equal(await skill.isDisabled(),false);
    // Preserve the original named staff check using native traversal of the verified tail.
    for(const value of namedTail.slice(1))await p.keyboard.press('ArrowUp');
    await p.keyboard.press('Enter');
    assert.equal(await weapon.inputValue(),'screamcatcher');
    assert.equal(await weapon.evaluate(e=>e===document.activeElement),true);
    assert.deepEqual(await skill.locator('option:not([value=""])').evaluateAll(nodes=>nodes.map(n=>n.value)),['picker-staff-unleash']);
    assert.equal(await skill.isDisabled(),false);
    await p.keyboard.press('Home'); await p.keyboard.press('Enter');
    assert.equal(await weapon.inputValue(),'');
    await prompt(start);
    // Traverse only the exact ordinary options after Home; optgroup labels
    // are not choices. Commit with the same native Enter as the old test.
    for(const value of ordinary.slice(1))await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    assert.equal(await weapon.inputValue(),'other');
    assert.equal(await weapon.evaluate(e=>e===document.activeElement),true);
    await prompt(empty);
    await p.keyboard.press('Home'); await p.keyboard.press('Enter');
    assert.equal(await weapon.inputValue(),'');
    await prompt(start);
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
    assert.equal(await weapon.inputValue(),'bow');
    assert.match(await status.innerText(),/reviewed skill choices?\./);
    assert.match(await result.innerText(),/Pick a skill/);
    await skill.focus();
    assert.equal(await skill.evaluate(e=>e===document.activeElement),true);
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
    assert.notEqual(await skill.inputValue(),'');
    assert.equal(await result.locator('h3').isVisible(),true);
    assert.match(await status.innerText(),/Set 1|weapon requirement/i);
    assert.equal(await skill.evaluate(e=>e===document.activeElement),true);
    console.log('PASS',name,width,width===320?'200% CSS text':'default text','initial, unlisted, reset, Bow and skill');
   } finally {await p.close();}
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
