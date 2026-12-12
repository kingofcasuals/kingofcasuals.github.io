'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const fixtures=[
 ['Iron Rune','iron-rune',[
  ['Armour','16% increased Armour, Evasion and Energy Shield','Bonded: +20 to maximum Life','Bonded: +20 to maximum Mana'],
  ['Martial Weapon','16% increased Physical Damage','Bonded: 20% increased effect of Fully Broken Armour'],
  ['Wand or Staff','25% increased Spell Damage','Bonded: Break Armour on Critical Hit with Spells equal to 12% of Physical Damage dealt'],
 ]],
 ['Carved Cunning','carved-cunning',[
  ['Body Armours',"Prevent +5% of Damage from Deflected Hits if you've Deflected no Hits Recently",'Bonded: 8% increased Deflection Rating'],
  ['Boots','Gain Onslaught for 4 seconds when your Marks Activate','Bonded: Buffs on you expire 10% slower'],
  ['Helmets','Enemies which are on Full Life cannot Evade your Hits','Bonded: 30% increased Accuracy Rating'],
 ]],
 ['Soul Core of Azcapa','soul-core-of-azcapa',[
  ['Gloves','10% increased Quantity of Gold Dropped by Slain Enemies'],
  ['Martial Weapon','+15 to Spirit'],
 ]],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(10000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [name,slug,expected] of fixtures){
   await p.goto(base+'#items');
   const scope=p.getByRole('combobox',{name:'Version'});
   const q=p.getByRole('textbox',{name:'Search item catalogue'});
   await scope.selectOption('current');
   await q.fill(name);
   // Enter All first for a positive sync; current selection below must remove the settled item.
   await scope.selectOption('all');
   const details=p.getByRole('button',{name:'Details for '+name,exact:true});
   await details.waitFor();
   await scope.selectOption('current');
   await details.waitFor({state:'hidden'});
   await scope.selectOption('historic');
   await details.waitFor();
   assert.match(await details.locator('..').locator(':scope > p').first().innerText(),/ · Historical/);
   await p.goto(base+'#item='+encodeURIComponent('socketable:'+slug+':regular'));
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   const hist=pane.locator('[data-item-historical-ranges]');
   const summary=hist.getByText('Socket effects observed in 0.5.5.10',{exact:true});
   await summary.waitFor();
   assert.equal(await hist.getAttribute('open'),null);
   await summary.click();
   const groups=await hist.locator(':scope > ul > li').evaluateAll(ls=>ls.map(g=>[
    g.firstChild.textContent.trim().replace(/:$/,''),
    ...[...g.querySelectorAll(':scope > ul > li')].map(l=>l.textContent),
   ]));
   assert.deepEqual(groups,expected);
   assert.match(await hist.innerText(),/Historical client data, not current stats or availability/);
   assert.match(await hist.getByRole('link',{name:'Pinned historical source ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
   assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation]').count(),0);
   assert.equal(await pane.getByText(/Required level|Limit per item/).count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await p.close();
 }
 }finally{await browser.close();}
 console.log('PASS',engine,'390/1920: historical-only Rune, Idol and Soul Core targets and ordinary/Bonded effects');
})().catch(e=>{console.error(e);process.exitCode=1;});
