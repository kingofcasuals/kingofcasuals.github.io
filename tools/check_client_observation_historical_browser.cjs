const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href,remote=process.env.GUIDE_VERIFY_PUBLIC;
const cases={
 "p100-sk-sys3":["Hits break 4,918 Armour."],
 "p100-sk-sys3-boneshatter":["The shockwave deals 50% more damage with hits if it originates from a Unique enemy."],
 "p100-sk-sys3-earthquake":["The aftershock has a 3-metre radius."],
 "p100-sk-2":["The cloud lasts 6 seconds."],
 "p100-sk-5":["The icy explosion has a 3-metre radius."],
 "p100-sk-15":["Reserves 30 Spirit."],
 "p100-sk-18-explosive-grenade":["Converts 80% of physical damage to fire."],
 "p100-sk-19-dark-effigy":["The totem projectile deals 69–128 Chaos damage."],
 "p100-sk-20-hammer-of-the-gods":["Requires 20 Glory."],
 "p100-checked-flameblast":["The base hit lists 244–367 Fire damage."],
 "p100-checked-eye-of-winter":["The base hit lists 40–59 Cold damage."],
 "p100-sk-sys6-parry":["The debuff makes the target take 50% more Attack damage."],
 'p100-checked-arc':['2–39 base Lightning','81 Mana','chains 9 times','208 Mana'],
 'p100-sk-19':['19.3 Chaos Damage per second','443.5 Chaos Damage per second','1,955.8 Chaos Damage per second'],
 'p100-sup-rem-rapid-attacks-iii':['Name in the older game files','Frantic Rapid Attacks','35% increased Attack Speed','50% less Damage','100%'],
 'p040-sk-lightning-rod':['4 at gem level 1','30 at 20','62 at 30','10 active arrows','2-metre radius'],
};
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(remote?{proxy:{server:process.env.https_proxy}}:{})});try{
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:870},ignoreHTTPSErrors:!!remote});
 for(const [id,need] of Object.entries(cases)){
  await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
  const row=p.locator('.page-view.active [data-eid="'+id+'"]');await row.waitFor();
  await p.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
  const toggle=row.locator('.toggle-label');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  const d=row.locator('details.client-observation:not([data-client-build])').filter({has:p.getByText('From older game files (0.5.5.10)',{exact:true})});
  const label=d.locator('summary');
  await label.waitFor();a.equal(await d.getAttribute('open'),null);await label.press('Enter');
  a.equal(await d.locator(':scope > p').first().innerText(),'These numbers are from the 0.5.5.10 game files, not this card’s patch or 1.0.',id);
  const body=await d.innerText();
  for(const part of need)a.ok(body.includes(part),id+' missed '+part);
  a.equal(await d.locator('a[href*="1905f2adc28e07848cb925605c24e2c8bbf82197"]').count(),2);
  if(id==='p100-sk-19'){
   const current=row.locator('details[data-client-build="1.0.0.2"]');
   const summary=current.locator('summary');await summary.waitFor();
   a.equal(await current.count(),1);a.equal(await current.getAttribute('open'),null);
   a.equal(await row.getByText('Observed in client build 1.0.0.2',{exact:true}).count(),0);
   a.equal(await summary.innerText(),'From the 1.0.0.2 game files');
   a.equal(await row.getByText('From the 1.0.0.2 game files',{exact:true}).count(),1);
   await summary.press('Enter');
   const latest=current.getByRole('table',{name:'Essence Drain: Debuff base Chaos damage over time from the 1.0.0.2 game files',exact:true});
   await latest.waitFor();
   const values=await latest.locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>Number(c.textContent))));
   a.deepEqual(values[0],[1,7.8]);a.deepEqual(values[2],[3,16.5]);a.deepEqual(values.at(-1),[30,2368.1]);
   a.match(await current.innerText(),/Debuff only, not hit damage or Decay/);
   a.equal(await d.getAttribute('open'),'');
   a.match(await d.innerText(),/1,955.8 Chaos Damage per second/);
  }
  if(id==='p100-sup-rem-rapid-attacks-iii'){
   const now=row.getByText('From the 1.0.0.2 game files',{exact:true});a.ok(await now.isVisible());
   a.equal(await now.locator('..').getAttribute('open'),null);
  }
 }
 await p.goto(base+'#p020-sk-lightning-rod');await p.waitForFunction(()=>document.activeElement?.closest('[data-eid]')?.dataset.eid==='p020-sk-lightning-rod');
 const unrelated=p.locator('.page-view.active [data-eid="p020-sk-lightning-rod"]');
 a.equal(await unrelated.locator('details.client-observation').count(),0);
 a.equal(await unrelated.getByText('From older game files (0.5.5.10)',{exact:true}).count(),0);
 console.log('PASS',engine,width,Object.keys(cases).length,'historical 0.5.5.10 disclosures with strict source and patch isolation');await p.close();
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
