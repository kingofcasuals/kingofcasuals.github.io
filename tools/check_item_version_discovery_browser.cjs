'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width===390,isMobile:width===390&&engine==='chromium'});
  p.setDefaultTimeout(20000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   await p.goto(base+'#items',{waitUntil:'commit',timeout:30000});
   const q=p.getByRole('textbox',{name:'Search item catalogue'});
   const version=p.getByRole('combobox',{name:'Version'});
   const status=p.locator('[data-item-status]');
   const active=p.locator('#page-search-roadmap.active');
   const current=active.getByRole('button',{name:'Show 1.0 matches',exact:true});
   const old=active.getByRole('button',{name:'Show Historical matches',exact:true});
   const detail=n=>active.getByRole('button',{name:'Details for '+n,exact:true});
   const pane=n=>active.getByRole('region',{name:n+' item details',exact:true});
   const empty=()=>status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
   const focused=()=>p.waitForFunction(()=>document.activeElement?.tagName==='SELECT'&&document.activeElement.parentElement?.textContent.startsWith('Version'));
   await q.fill('Bladed Spear');await version.selectOption('historic');
   await empty();await current.waitFor();assert.equal(await old.isVisible(),false);
   assert.equal(await detail('Bladed Spear').count(),0);
   await active.getByText('Matching items are in 1.0. Some 1.0 cards also include older stats.',{exact:true}).waitFor();
   await current.press('Enter');await detail('Bladed Spear').waitFor();await focused();
   assert.equal(await version.inputValue(),'current');assert.equal(await q.inputValue(),'Bladed Spear');
   assert.equal(await current.isVisible(),false);
   assert.equal(await detail('Bladed Spear').getAttribute('data-item-id'),'base:bladed-spear:regular');
   await detail('Bladed Spear').click();
   const spear=pane('Bladed Spear');
   await spear.locator('[data-item-base-observation] dd').first().waitFor();
   assert.match(await spear.locator('[data-item-base-observation]').innerText(),/33–62/);
   await spear.locator('[data-item-historical-ranges] summary').click();
   assert.match(await spear.locator('[data-item-historical-ranges]').innerText(),/30–56/);
   await q.fill('Iron Ring');
   await detail('Iron Ring').click();
   const iron=pane('Iron Ring');
   await iron.locator('[data-reviewed-properties]').getByText('Adds 1 to 4 Physical Damage to Attacks',{exact:true}).waitFor();
   await iron.locator('[data-item-historical-ranges] summary').click();
   assert.match(await iron.locator('[data-item-historical-ranges]').innerText(),/Adds 1 to 4 Physical Damage to Attacks/);
   await q.fill('Perfect Vision Rune');await version.selectOption('current');await empty();await old.waitFor();
   await old.press('Enter');await detail('Perfect Vision Rune').waitFor();await focused();
   assert.equal(await version.inputValue(),'historic');assert.equal(await q.inputValue(),'Perfect Vision Rune');
   assert.equal(await detail('Perfect Vision Rune').getAttribute('data-item-id'),'socketable:perfect-vision-rune:regular');
   assert.equal(await old.isVisible(),false);await detail('Perfect Vision Rune').click();
   const ring=pane('Perfect Vision Rune');await ring.locator('[data-item-historical-ranges] summary').click();
   assert.match(await ring.locator('[data-item-historical-ranges]').innerText(),/20% increased Life and Mana Recovery from Flasks/);
   await q.fill('zzzz-no-poe-item-match-42');await version.selectOption('historic');await empty();
   assert.equal(await current.isVisible(),false);assert.equal(await old.isVisible(),false);
   await version.selectOption('all');await empty();
   assert.equal(await current.isVisible(),false);assert.equal(await old.isVisible(),false);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'two scopes recover exact item in one action, search retained, focus restored, true misses unchanged.');
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
