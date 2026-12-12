const a=require('node:assert/strict'), pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1280]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#skill-synergy');
  const primary=p.locator('#synergy-weapon'),second=p.locator('#synergy-swap'),pick=p.locator('#synergy-skill'),res=p.locator('#synergy-result');
  const picker=p.locator('#skill-synergy-picker[open]'),heading=res.locator('h3');
  const region=picker.locator('#synergy-alternate-choices'),panel=region.locator('[data-synergy-other-set]'),status=picker.getByRole('status');
  const checkNearby=async()=>{
   a.ok(await region.evaluate(e=>e.previousElementSibling?.matches('fieldset.synergy-controls')&&e.nextElementSibling?.id==='synergy-scope'));
   const geometry=await region.evaluate(e=>{
    const c=e.previousElementSibling.getBoundingClientRect(),p=e.getBoundingClientRect(),r=document.getElementById('synergy-result').getBoundingClientRect();
    return {near:p.top-c.bottom, before:r.top-p.bottom, width:innerWidth, viewport:document.documentElement.clientWidth, docWidth:document.documentElement.scrollWidth};
   });
   a.ok(geometry.near>=-1&&geometry.near<=24&&geometry.before>=0,JSON.stringify(geometry));
   a.ok(geometry.docWidth<=geometry.viewport+1&&geometry.viewport<=geometry.width,JSON.stringify(geometry));
   a.equal(await res.locator('[data-synergy-other-set]').count(),0);
  };
  const firstAlternate=()=>panel.getByRole('button').first();
  const assertNextFocus=async()=>{
   await pick.focus(); await pick.press('Tab');
   a.ok(await firstAlternate().evaluate(e=>document.activeElement===e));
  };
  await primary.selectOption('fury-of-the-king');await pick.selectOption({label:'Molten Crash'});
  a.equal(await panel.count(),0);a.equal(await region.isVisible(),false);await second.selectOption('mace');
  await panel.getByText(/Separate choices on Set 2/).waitFor();a.match(await panel.innerText(),/These don’t use Molten Crash/);
  a.match(await heading.innerText(),/Molten Crash/);a.equal(await res.locator('ol').count(),0);
  a.match(await status.innerText(),/Molten Crash\. Set 1: use this skill with Fury of the King \(Talisman\) equipped\./);
  await checkNearby();await assertNextFocus();
  await panel.getByRole('button',{name:'See Volcanic Fissure + Earthshatter',exact:true}).press('Enter');
  a.equal(await pick.inputValue(),'picker-volcanic-fissure');a.ok(await heading.evaluate(n=>n===document.activeElement));
  a.match(await res.locator('ol').innerText(),/Earthshatter/);
  await panel.getByText(/Separate choices on Set 1/).waitFor();
  a.match(await panel.innerText(),/These don’t use Volcanic Fissure/);
  a.match(await status.innerText(),/Volcanic Fissure\. Set 2 only: switch to Mace.*Both setup and payoff stay on Set 2\./);
  await checkNearby();await assertNextFocus();
  await panel.getByRole('button',{name:'See Molten Crash',exact:true}).click();
  a.match(await heading.innerText(),/Molten Crash/);a.ok(await heading.evaluate(n=>n===document.activeElement));
  await second.selectOption('bow');
  a.match(await heading.innerText(),/Molten Crash/);
  a.match(await panel.innerText(),/Separate choices on Set 2/);
  a.equal(await panel.getByRole('button',{name:/Volcanic Fissure/}).count(),0);
  await primary.selectOption('crossbow');await second.selectOption('the-ordained');
  await pick.selectOption({label:'Righteous Descent (Set 2 needed)'});
  const other=panel.getByRole('button',{name:/Fragmentation Rounds/}).first();
  await other.waitFor();a.match(await panel.innerText(),/Set 1.*don’t use Righteous Descent/s);
  await other.click();a.match(await res.locator('ol').first().innerText(),/Fragmentation Rounds/);
  await second.selectOption('');a.equal(await panel.count(),0);a.equal(await region.isVisible(),false);
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
  console.log('PASS',engine,width,'near-selector alternate choices: two uniques, exact sets, focus and no guessed combo');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
