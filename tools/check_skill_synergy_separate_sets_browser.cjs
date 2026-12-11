const a=require('node:assert/strict'), pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1280]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#skill-synergy');
  const primary=p.locator('#synergy-weapon'),second=p.locator('#synergy-swap'),pick=p.locator('#synergy-skill'),res=p.locator('#synergy-result');
  const heading=res.locator('h3'),panel=res.locator('[data-synergy-other-set]');
  await primary.selectOption('fury-of-the-king');await pick.selectOption({label:'Molten Crash'});
  a.equal(await panel.count(),0);await second.selectOption('mace');
  await panel.getByText(/Separate choices on Set 2/).waitFor();a.match(await panel.innerText(),/These don’t use Molten Crash/);
  a.match(await heading.innerText(),/Molten Crash/);a.equal(await res.locator('ol').count(),0);
  await panel.getByRole('button',{name:'See Volcanic Fissure + Earthshatter',exact:true}).press('Enter');
  a.equal(await pick.inputValue(),'picker-volcanic-fissure');a.ok(await heading.evaluate(n=>n===document.activeElement));
  a.match(await res.locator('ol').innerText(),/Earthshatter/);
  await panel.getByText(/Separate choices on Set 1/).waitFor();
  await panel.getByRole('button',{name:'See Molten Crash',exact:true}).click();
  a.match(await heading.innerText(),/Molten Crash/);
  await primary.selectOption('crossbow');await second.selectOption('the-ordained');
  await pick.selectOption({label:'Righteous Descent (Set 2 needed)'});
  const other=panel.getByRole('button',{name:/Fragmentation Rounds/}).first();
  await other.waitFor();a.match(await panel.innerText(),/Set 1.*don’t use Righteous Descent/s);
  await other.click();a.match(await res.locator('ol').first().innerText(),/Fragmentation Rounds/);
  await second.selectOption('');a.equal(await panel.count(),0);
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
  console.log('PASS',engine,width,'two different uniques, reverse discovery, exact sets, keyboard focus and no guessed combo');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
