const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
for(const width of [320,390])for(const touch of [true,false]){
 const context=await browser.newContext({viewport:{width,height:760},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'}),p=await context.newPage();
 p.setDefaultTimeout(7500);await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 try{
  await p.goto(base+'#skill-synergy');
  const root=p.locator('#skill-synergy-picker[open]'),main=root.locator('#synergy-weapon'),swap=root.locator('#synergy-swap'),skill=root.locator('#synergy-skill'),live=root.getByRole('status');
  await main.waitFor();
  await p.evaluate(()=>{window.taps=[];addEventListener('pointerdown',e=>window.taps.push([e.target.id,e.pointerType]),true);});
  const activate=async(l,id)=>{
   await l.scrollIntoViewIfNeeded();
   if(touch){await l.tap();assert.deepEqual(await p.evaluate(()=>window.taps.at(-1)),[id,'touch']);}
   else await l.focus();
  };
  await activate(main,'synergy-weapon');await main.selectOption('sword-1h');
  await activate(swap,'synergy-swap');await swap.selectOption('armoured-shield');
  await activate(skill,'synergy-skill');await skill.selectOption('picker-shield-wall');
  assert.match(await live.innerText(),/Set 2 only: switch to Armoured Shield/);
  await live.evaluate(e=>{window.stale=0;new MutationObserver(()=>{if(e.textContent.startsWith('Shield Wall was cleared: it needs Armoured Shield.'))window.stale++;}).observe(e,{childList:true,subtree:true,characterData:true});});
  await activate(swap,'synergy-swap');const before=await p.evaluate(()=>scrollY);
  if(touch)await swap.selectOption('crossbow'); // Headless Chrome doesn't expose the OS option menu for touch automation.
  else await swap.press('ArrowUp'); // Armoured Shield → One-handed Sword + Buckler.
  await p.waitForFunction(value=>document.getElementById('synergy-swap').value===value,touch?'crossbow':'sword-buckler');
  assert.equal(await skill.inputValue(),'');assert.equal(await skill.locator('option[value="picker-shield-wall"]').count(),0);
  assert.equal(await root.locator('#synergy-result section').count(),0);
  assert.match(await live.ariaSnapshot(),/^- status: "?Shield Wall was cleared: it needs Armoured Shield\./);
  assert.ok(await live.evaluate(e=>e.previousElementSibling.querySelector('select').id==='synergy-swap'&&e.nextElementSibling.querySelector('select').id==='synergy-skill'));
  const pos=await live.evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,screen:innerHeight,y:scrollY,width:innerWidth,wholeWidth:document.documentElement.scrollWidth};});
  assert.ok(pos.top>=0&&pos.bottom<=pos.screen,JSON.stringify(pos));
  assert.equal(pos.wholeWidth,pos.width);assert.equal(pos.y,before);
  assert.ok(await swap.evaluate(e=>document.activeElement===e));
  assert.equal(await p.evaluate(()=>window.stale),1);
  console.log('PASS',width,touch?'touch + driver option':'keyboard',pos);
 }finally{await context.close();}
}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
