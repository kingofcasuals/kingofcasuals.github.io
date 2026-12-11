const A=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const width of [320,390,1280]){
 const p=await b.newPage({viewport:{width,height:800},reducedMotion:'reduce'});p.setDefaultTimeout(7000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 try{
  await p.goto(base+'#skill-synergy');const root=p.locator('#skill-synergy-picker[open]'),live=root.getByRole('status');
  const main=root.locator('#synergy-weapon'),swap=root.locator('#synergy-swap'),skill=root.locator('#synergy-skill');
  const say=async text=>{A.equal(await live.innerText(),text);A.match(await live.ariaSnapshot(),/^- status:/);};
  const options=()=>skill.locator('option:not([value=""])').allTextContents();
  await main.focus();await main.press('Home');await main.press('ArrowDown');
  const bow=await options();A.equal(bow.length,4);await say('4 reviewed skill choices. Set 1: Bow.');
  await main.press('ArrowDown');A.equal((await options()).length,7);await say('7 reviewed skill choices. Set 1: Crossbow.');
  await main.press('ArrowDown');const dagger=await options();A.equal(dagger.length,4);A.ok(dagger.every(s=>!bow.includes(s)));
  await say('4 reviewed skill choices. Set 1: Dagger.');A.ok(await main.evaluate(e=>e===document.activeElement));
  await live.evaluate(e=>{window.statusChanges=0;new MutationObserver(()=>window.statusChanges++).observe(e,{childList:true,subtree:true,characterData:true});});
  await main.evaluate(e=>e.dispatchEvent(new Event('change',{bubbles:true})));
  A.equal(await p.evaluate(()=>window.statusChanges),0);
  await swap.selectOption('bow');await say('8 reviewed skill choices. Set 1: Dagger. Set 2: Bow.');
  await skill.selectOption('picker-ice-shot');A.match(await live.innerText(),/Set 2 only: switch to Bow/);
  A.doesNotMatch(await live.innerText(),/reviewed skill choices/);
  await swap.focus();await swap.press('Home');A.equal(await skill.inputValue(),'');
  await say('Ice Shot was cleared: it needs Bow. 4 reviewed skill choices. Set 1: Dagger.');
  A.ok(await swap.evaluate(e=>e===document.activeElement));
  await main.focus();await main.press('End');A.ok(await skill.isDisabled());A.doesNotMatch(await live.innerText(),/reviewed skill choices|Set 1:/);A.equal(await skill.locator('option').first().textContent(),'No skills from reviewed combos');await say('We haven’t reviewed a combo for these weapon sets. That doesn’t mean they can’t work. Try changing Set 1 or Set 2.');
  console.log('PASS',width,'equal and unequal counts, exact slots, no repeated live write, and cleared/no-match status');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
