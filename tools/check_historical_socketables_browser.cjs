'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const fixtures=[
 ["Rune of the Prism","rune-of-the-prism",[["Body Armour","-10% to all Maximum Elemental Resistances"],["Body Armour","+20% to all Elemental Resistances"],["Required level","15"],["Limit","1"],["Body Armour · Bonded","20% of Damage is taken from Mana before Life"],["Inventory size","1 cell"],["Socket-bound","No"],["Inventory stack limit","10"]],[["Body Armours","+20% to all Elemental Resistances","-10% to all Maximum Elemental Resistances","Bonded: 20% of Damage is taken from Mana before Life"]]],
 ["Rune of the Blossom","rune-of-the-blossom",[["Body Armour","+50 to Spirit"],["Body Armour","-1 to Spirit per 2 Levels"],["Required level","15"],["Limit","1"],["Body Armour · Bonded","5% increased Spirit Reservation Efficiency of Skills"],["Inventory size","1 cell"],["Socket-bound","No"],["Inventory stack limit","10"]],[["Body Armours","+50 to Spirit","-1 to Spirit per 2 Levels","Bonded: 5% increased Spirit Reservation Efficiency of Skills"]]],
 ['Iron Rune','iron-rune',[
  ['Required level','15'],['Socket-bound','No'],['Inventory size','1 cell'],['Inventory stack limit','10'],
  ['Armour','16% increased Armour, Evasion and Energy Shield'],['Armour · Bonded','+20 to maximum Life'],['Armour · Bonded','+20 to maximum Mana'],
  ['Martial Weapon','16% increased Physical Damage (when physical damage is allowed)'],['Martial Weapon · Bonded','20% increased effect of Fully Broken Armour'],
 ],[
  ['Armour','16% increased Armour, Evasion and Energy Shield','Bonded: +20 to maximum Life','Bonded: +20 to maximum Mana'],
  ['Martial Weapon','16% increased Physical Damage','Bonded: 20% increased effect of Fully Broken Armour'],
  ['Wand or Staff','25% increased Spell Damage','Bonded: Break Armour on Critical Hit with Spells equal to 12% of Physical Damage dealt'],
 ]],
 ['Carved Cunning','carved-cunning',[
  ['Required level','60'],['Socket-bound','No'],['Inventory size','1 cell'],['Ancient Augment limit','1'],
  ['Body Armour',"Prevent +5% of Damage from Deflected Hits if you've Deflected no Hits Recently"],['Body Armour · Bonded','8% increased Deflection Rating'],
  ['Boots','Gain Onslaught for 4 seconds when your Marks Activate'],['Boots · Bonded','Buffs on you expire 10% slower'],
  ['Helmet','Enemies which are on Full Life cannot Evade your Hits'],['Helmet · Bonded','30% increased Accuracy Rating'],
 ],[
  ['Body Armours',"Prevent +5% of Damage from Deflected Hits if you've Deflected no Hits Recently",'Bonded: 8% increased Deflection Rating'],
  ['Boots','Gain Onslaught for 4 seconds when your Marks Activate','Bonded: Buffs on you expire 10% slower'],
  ['Helmets','Enemies which are on Full Life cannot Evade your Hits','Bonded: 30% increased Accuracy Rating'],
 ]],
 ['Soul Core of Azcapa','soul-core-of-azcapa',[
  ['Socket-bound','No'],['Inventory size','1 cell'],['Inventory stack limit','10'],
  ['Gloves','10% increased Quantity of Gold Dropped by Slain Enemies'],['Martial Weapon','+15 to Spirit'],
 ],[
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
  for(const [name,slug,current,expected] of fixtures){
   await p.goto(base+'#items');
   const scope=p.getByRole('combobox',{name:'Version'});
   const q=p.getByRole('combobox',{name:'Search item catalogue'});
   await scope.selectOption('current');
   await q.fill(name);
   // A settled current observation moves the item out of historical-only search.
   await scope.selectOption('all');
   const details=p.getByRole('button',{name:'Details for '+name,exact:true});
   await details.waitFor();
   await scope.selectOption('historic');
   await details.waitFor({state:'detached'});
   await scope.selectOption('current');
   await details.waitFor();
   assert.match(await details.locator('..').locator(':scope > p').first().innerText(),/ · 1\.0\b/);
   await p.goto(base+'#item='+encodeURIComponent('socketable:'+slug+':regular'));
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   const hist=pane.locator('[data-item-historical-ranges]');
   const summary=hist.getByText('Older socket effects (0.5.5.10)',{exact:true});
   await summary.waitFor();
   assert.equal(await hist.getAttribute('open'),null);
   await summary.click();
   const groups=await hist.locator(':scope > ul > li').evaluateAll(ls=>ls.map(g=>[
    g.firstChild.textContent.trim().replace(/:$/,''),
    ...[...g.querySelectorAll(':scope > ul > li')].map(l=>l.textContent),
   ]));
   assert.deepEqual(groups,expected);
   assert.match(await hist.innerText(),/These records don’t establish 1\.0 stats or availability/);
   assert.match(await hist.getByRole('link',{name:'Source for the older stats ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
   assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation]').count(),0);
   assert.equal(await hist.getByText(/Required level|Limit per item/).count(),0);
   const observed=pane.locator('[data-reviewed-properties]');
   assert.ok(await observed.isVisible());
   const pairs=await observed.locator(':scope > dl > dt').evaluateAll(terms=>terms.map(t=>[t.textContent.trim(),t.nextElementSibling.textContent.trim()]));
   assert.deepEqual(pairs.sort(),current.slice().sort(),name);
   const takeaway={
     "Rune of the Prism":"This gives more elemental resistance but lowers how high those resistances can go. Check your resistance caps before socketing it.",
     "Rune of the Blossom":"This gives extra Spirit early, but the bonus shrinks as you level. Check your Spirit as you level up.",
   }[name];
   const practical=observed.locator('[data-practical-item-use]');
   assert.equal(await practical.count(),takeaway?1:0);
   if(takeaway)assert.equal(await practical.innerText(),takeaway);
   assert.equal(await hist.locator('[data-practical-item-use]').count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  for(const [prefix,n] of [['Lesser ',25],['',40],['Greater ',50],['Perfect ',60]]){
   const slug=(prefix+'Iron Rune').toLowerCase().replaceAll(' ','-');
   await p.goto(base+'#item='+encodeURIComponent('socketable:'+slug+':regular'));
   const item=p.getByRole('region',{name:prefix+'Iron Rune item details',exact:true});
   const more=item.locator('[data-reviewed-properties] [data-item-current-socket-effects]');
   await more.waitFor();
   assert.deepEqual(await more.locator('dt').evaluateAll(terms=>terms.map(t=>[
    t.textContent,t.nextElementSibling.textContent])),[
     ['Wand or Staff',n+'% increased Spell Damage'],
     ['Wand or Staff · Bonded','15% increased Immobilisation Buildup'],
   ]);
   assert.equal(await more.getByRole('link').getAttribute('href'),
    'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/augments.json');
   assert.equal(await more.getByRole('link').getAttribute('rel'),'noopener noreferrer');
   assert.equal(await item.locator('[data-item-historical-ranges]').getAttribute('open'),null);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  // A client definition alone does not promote the excluded Perfect Vision Rune.
  await p.goto(base+'#item='+encodeURIComponent('socketable:perfect-vision-rune:regular'));
  const excluded=p.getByRole('region',{name:'Perfect Vision Rune item details',exact:true});
  await excluded.locator('[data-item-historical-ranges]').waitFor();
  assert.equal(await excluded.locator('[data-reviewed-properties],[data-item-current-socket-effects],[data-practical-item-use]').count(),0);
  assert.equal(await p.getByRole('button',{name:'Details for Perfect Vision Rune',exact:true}).locator('..').locator(':scope > p').first().innerText(),'Socketable · Rune · Older version');
  await p.close();
 }
 }finally{await browser.close();}
 console.log('PASS',engine,'390/1920: separate Rune, Idol and Soul Core targets and ordinary/Bonded effects across builds');
})().catch(e=>{console.error(e);process.exitCode=1;});
