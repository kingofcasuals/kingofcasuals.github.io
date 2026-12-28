const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{for(const width of [320,390,1280]){
 const p=await b.newPage({viewport:{width,height:800},reducedMotion:'reduce'});p.setDefaultTimeout(7000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 try{
  await p.goto(base+'#skill-synergy');const root=p.locator('#skill-synergy-picker[open]'),live=root.getByRole('status');
  const main=root.locator('#synergy-weapon'),swap=root.locator('#synergy-swap'),skill=root.locator('#synergy-skill');
  const say=async text=>{A.equal(await live.count(),1);A.ok(await live.isVisible());A.equal(await live.innerText(),text);A.match(await live.ariaSnapshot(),/^- status:/);};
  const options=()=>skill.locator('option:not([value=""])').allTextContents();
  await main.focus();if(e==='chromium'){await main.press('Home');await main.press('ArrowDown');}else await main.selectOption('bow');
  const bow=await options();A.equal(bow.length,4);await say('4 reviewed skill choices. Set 1: Bow.');
  if(e==='chromium')await main.press('ArrowDown');else await main.selectOption('crossbow');A.equal((await options()).length,7);await say('7 reviewed skill choices. Set 1: Crossbow.');
  if(e==='chromium')await main.press('ArrowDown');else await main.selectOption('dagger');const dagger=await options();A.equal(dagger.length,4);A.ok(dagger.every(s=>!bow.includes(s)));
  await say('4 reviewed skill choices. Set 1: Dagger.');A.ok(await main.evaluate(e=>e===document.activeElement));
  await live.evaluate(e=>{window.statusChanges=0;new MutationObserver(()=>window.statusChanges++).observe(e,{childList:true,subtree:true,characterData:true});});
  await main.evaluate(e=>e.dispatchEvent(new Event('change',{bubbles:true})));
  A.equal(await p.evaluate(()=>window.statusChanges),0);
  await swap.selectOption('bow');await say('8 reviewed skill choices. Set 1: Dagger. Set 2: Bow.');
  await skill.selectOption('picker-ice-shot');A.match(await live.innerText(),/Set 2 only: switch to Bow/);
  A.doesNotMatch(await live.innerText(),/reviewed skill choices/);
  await swap.focus();if(e==='chromium')await swap.press('Home');else await swap.selectOption('');A.equal(await skill.inputValue(),'');
  await say('Ice Shot was cleared: it needs Bow. 4 reviewed skill choices. Set 1: Dagger.');
  A.ok(await swap.evaluate(e=>e===document.activeElement));
  await main.focus();if(e==='chromium'){
   const ordinary=['','bow','crossbow','dagger','mace','quarterstaff','spear','talisman','sword-1h','sword-2h','sword-dual','sword-armoured','sword-buckler','armoured-shield','other'];
   const values=await main.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));
   A.deepEqual(values.slice(0,ordinary.length),ordinary);A.equal(values[ordinary.length],'adonias-ego');A.equal(values.at(-1),'screamcatcher');
   await main.press('Home');
   A.equal(await main.inputValue(),'');
   for(const value of ordinary.slice(1))await main.press('ArrowDown');
   A.equal(await main.inputValue(),'other');
  }else await main.selectOption('other');A.ok(await skill.isDisabled());A.doesNotMatch(await live.innerText(),/reviewed skill choices|Set 1:/);A.equal(await skill.locator('option').first().textContent(),'No matching examples');
  A.ok(await main.evaluate(n=>n===document.activeElement));
  await say('This picker can’t check an unlisted weapon. If your other weapon is listed, choose it in Set 2.');
  await swap.selectOption('bow');A.equal((await options()).length,4);A.ok((await options()).every(n=>n.includes('Set 2 needed')));
  await say('4 reviewed skill choices. Set 1: My weapon isn’t listed. Set 2: Bow.');
  await skill.selectOption('picker-ice-shot');A.match(await live.innerText(),/Set 2 only: switch to Bow/);
  await swap.focus();await swap.selectOption('');A.equal(await skill.inputValue(),'');A.ok(await skill.isDisabled());
  A.ok(await swap.evaluate(n=>n===document.activeElement));
  await say('Ice Shot was cleared: it needs Bow. This picker can’t check an unlisted weapon. If your other weapon is listed, choose it in Set 2.');
  await main.selectOption('bow');await skill.selectOption('picker-ice-shot');
  A.match(await live.innerText(),/Both setup and payoff use Set 1/);A.equal(await skill.inputValue(),'picker-ice-shot');
  console.log('PASS',e,width,'equal and unequal counts, exact slots, no repeated live write, and cleared/no-match status');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
