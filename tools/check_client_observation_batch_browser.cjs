const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,go=process.env.GUIDE_VERIFY_PUBLIC;
const entries={
 "p100-sup-new-meginord-s-pride":["Supported skills require 30 Glory.","Hits with supported Attacks generate Glory equal to 50% of the enemy’s Monster Power.","Supported skills deal 20% more Damage."],
 "p100-sup-new-viridi-s-lead":["For each recent critical strike you made with an Attack, supported companions have 10% increased Critical Hit Chance, up to 100%.","For each recent critical strike you made with an Attack, supported companions have 5% increased Critical Bonus, up to 50%."],
 "p100-sup-new-chain-reaction":["Supported skills deal 25% less Trap Damage.","Supported skills deal 10% more Damage for each trap triggered earlier in the sequence when you leave Stealth."],
 "p100-sup-new-escalating-totems":["Totems from supported skills gain 5% increased Skill Speed per second they’ve existed, up to 20%.","30% increased Totem Duration."],
 "p100-sup-new-growing-storm":["Supported Storm skills gain 10% increased area of effect per second, up to 100%."],
 "p100-sup-new-from-the-icy-brink":["Recently revived supported minions gain 40% of Damage as extra Cold Damage.","Recently revived supported minions cause 200% more Freeze Buildup.","Recently revived supported minions convert 100% of Physical Damage to Cold Damage."],
 "p100-sup-new-durability-ii":["Objects created by supported skills can be hit 3 additional times."],
 "p100-sup-new-calculated-traps":["Supported skills deal 15% more Trap Damage."],
 'p100-sup-new-abundant-remnants-i':['25%'], 'p100-sup-new-abundant-remnants-ii':['35%'],
 'p100-sup-new-hyrri-s-draw':['2 additional Projectiles','20% less Skill Speed','20% less Projectile Speed'],
 'p100-sup-new-decay':['100% more Decay','25% less Damage'],
 'p100-sup-new-elemental-penetration':['30%'],
 'p100-sup-new-ancestral-advantage':['2 seconds'],
 'p100-sup-new-innocence-s-ambition':['20–30','Ignited'],
 'p100-sup-new-lundara-s-gale':['2.5 seconds'],
};
const migrated={
 'p100-sk-new-blade-conduit':['Blade Conduit','Base Mana cost',18,124,'Converts 100% of Physical Damage to Lightning Damage.'],
 'p100-sk-new-worldcutter':['Worldcutter','Base Mana cost',20,140,'150% more Damage per additional stage.'],
 'p100-sk-new-ethereal-knives':['Ethereal Knives','Base Mana cost',5,35,'Impales on Hit and has 100% more Impale Magnitude. These figures do not describe the Stealth variant.'],
 'p100-sk-new-fire-trap':['Fire Trap','Base Mana to throw',7,51,'Mana cost to throw the trap only. This is not a cost for its triggered skill.'],
 'p100-sk-new-electrocution-trap':['Electrocution Trap','Base Mana to throw',9,64,'Mana cost to throw the trap only. This is not a cost for its triggered skill.'],
};
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(go?{proxy:{server:process.env.https_proxy}}:{})});try{
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:870},ignoreHTTPSErrors:!!go});
 for(const [id,need] of Object.entries({...entries,...migrated})){
  await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
  const row=p.locator('.page-view.active [data-eid="'+id+'"]');
  await row.waitFor();await p.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
  const details=row.locator('.toggle-label');
  if(await details.getAttribute('aria-expanded')==='false') await details.click();
  if(migrated[id]){
   const [entity,title,first,last,needText]=need;
   const d=row.locator('details[data-client-build="1.0.0.2"]');
   const summary=d.locator('summary');await summary.waitFor();
   a.equal(await row.getByText('Observed in client build 1.0.0.2',{exact:true}).count(),0,id);
   a.equal(await summary.innerText(),'From the 1.0.0.2 game files',id);
   a.equal(await row.getByText('From the 1.0.0.2 game files',{exact:true}).count(),1,id);
   a.equal(await d.count(),1,id);a.equal(await d.getAttribute('open'),null,id);
   await summary.press('Enter');
   const table=d.getByRole('table',{name:entity+': '+title+' from the 1.0.0.2 game files',exact:true});
   await table.waitFor();
   a.deepEqual(await table.getByRole('columnheader').allTextContents(),['Gem level','Mana']);
   const values=await table.locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>Number(c.textContent))));
   a.equal(values.length,20,id);a.deepEqual(values[0],[1,first],id);a.deepEqual(values.at(-1),[20,last],id);
   a.ok((await d.innerText()).includes(needText),id+' missing exact component scope or note');
   a.ok(await d.locator('a[href*="patch-poe2.poecdn.com/1.0.0.2/"]').count()>=3);
   continue;
  }
  const d=row.locator('details.client-observation:not([data-client-build])').filter({has:p.getByText('From the 1.0.0.2 game files',{exact:true})});
  const note=d.locator('summary');
  await note.waitFor();a.equal(await d.getAttribute('open'),null,id);await note.press('Enter');
  for(const part of need)a.ok((await d.innerText()).toLowerCase().includes(part.toLowerCase()),id+' missed '+part+' '+await d.innerText());
  a.equal(await d.locator(':scope > summary').innerText(),'From the 1.0.0.2 game files',id);
  a.match(await d.locator(':scope > p').first().innerText(),/^Source files \(downloads\):/,id);
  a.equal(await d.getByRole('table').count(),0,id+' inline observation must not present a before-and-after table');
  a.ok(await d.locator('a[href*="patch-poe2.poecdn.com/1.0.0.2/"]').count()>=3);
  if(id==='p100-sup-new-escalating-totems')a.equal(await d.locator('a[href$="/F5/statdescriptions.bundle.bin"]').count(),1);
 }
 console.log('PASS',engine,width,Object.keys(entries).length+Object.keys(migrated).length,'strict inline notes and exact migrated client tables');await p.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
