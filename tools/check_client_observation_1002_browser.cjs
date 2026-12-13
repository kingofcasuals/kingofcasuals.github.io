const a=require('node:assert/strict');const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium',publicRun=process.env.GUIDE_VERIFY_PUBLIC;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(publicRun?{proxy:{server:process.env.https_proxy}}:{})});try{
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:900},ignoreHTTPSErrors:!!publicRun}),base=new URL('/',process.argv[2]).href,active=()=>p.locator('.page-view.active');
 const clientRequests=[];
 p.on('request', req=>{const path=new URL(req.url()).pathname;if(path.includes('/data/client-numerics/'))clientRequests.push(path);});
 const table=async(drawer,name,levels)=>{
  const target=drawer.getByRole('table',{name,exact:true});
  await target.waitFor();
  a.equal(await target.locator('tbody tr').count(),levels,name);
  return target;
 };
 const valuesAt=async(target,level)=>target.locator('tbody tr')
  .filter({has:p.getByRole('rowheader',{name:String(level),exact:true})}).getByRole('cell').allTextContents();
 const open=async id=>{
  await p.goto(base+'#'+id);await p.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
  const row=active().locator('[data-eid="'+id+'"]');
  if(await row.locator('.toggle-label').getAttribute('aria-expanded')==='false')await row.locator('.toggle-label').click();
  return row;
 };
 const rapid=await open('p100-sup-rem-rapid-attacks-iii'),rd=rapid.locator('details.client-observation').filter({has:p.getByText('From the 1.0.0.2 game files',{exact:true})});
 a.match(await rapid.innerText(),/Draft|availability unclear/i);
 a.equal(await rapid.locator('details[data-gem-version]').count(),0);
 a.equal(await rd.locator('summary').innerText(),'From the 1.0.0.2 game files');
 a.equal(await rd.getAttribute('open'),null);
 await rd.locator('summary').press('Enter');
 a.match(await rd.innerText(),/Frantic Rapid Attacks.*leave availability and legacy copies unverified/s);
 a.match(await rd.innerText(),/35% increased Attack Speed; 50% less Damage/);
 a.ok(await rd.locator('a[href*="/1.0.0.2/"]').count()===3);
 a.ok(await rapid.locator('a[href*="Can%20no%20longer%20be%20obtained"]').count());
 a.ok(await rapid.locator('a[href*="Has%20been%20renamed"]').count());
 const ess=await open('p100-sk-19');
 const ed=ess.locator('details.client-numeric[data-client-id="p100-sk-19"][data-client-build="1.0.0.2"][data-client-version="1.0.0"]');
 a.equal(await ess.locator('details[data-gem-version="1.0.0"]').count(),1,'official patch card remains separate');
 a.match(await ess.innerText(),/Checked against original English GGG 1.0 patch notes/);
 a.equal(await ed.locator('summary').innerText(),'From the 1.0.0.2 game files');
 a.equal(await ed.getAttribute('open'),null);
 a.equal(clientRequests.length,0,'opening ledger Details alone must not fetch client numbers');
 await ed.locator('summary').press('Enter');
 await ed.and(ess.locator('[data-load-state="loaded"]')).waitFor();
 a.match(await ed.innerText(),/Projectile base cast time: 0\.80 seconds/);
 a.match(await ed.innerText(),/Base debuff duration: 4 seconds\. This is not a separate Decay duration or damage figure/);
 const mana=await table(ed,'Essence Drain: Base Mana cost from the 1.0.0.2 game files',30);
 const hit=await table(ed,'Essence Drain: Projectile base Chaos damage from the 1.0.0.2 game files',30);
 const debuff=await table(ed,'Essence Drain: Debuff base Chaos damage over time from the 1.0.0.2 game files',30);
 a.deepEqual(await valuesAt(mana,1),['5']);
 a.deepEqual(await valuesAt(mana,20),['57']);
 a.deepEqual(await valuesAt(hit,1),['5','9']);
 a.deepEqual(await valuesAt(hit,20),['138','257']);
 a.deepEqual(await valuesAt(debuff,3),['16.5']);
 a.deepEqual(await valuesAt(debuff,20),['454.8']);
 a.deepEqual(await valuesAt(debuff,30),['2368.1']);
 a.match(await ed.innerText(),/Projectile hit only\. This does not include the debuff or Decay/);
 a.match(await ed.innerText(),/Debuff only, not hit damage or Decay/);
 a.equal(await ed.locator('a[href^="https://patch-poe2.poecdn.com/1.0.0.2/"]').count(),9);
 a.equal(clientRequests.length,1);
 a.match(clientRequests[0],/\/data\/client-numerics\/1\.0\.0\.2-[a-f0-9]\.[a-f0-9]{64}\.json$/);
 for(const [term,id] of [['Frantic Rapid Attacks','p100-sup-rem-rapid-attacks-iii'],['Essence Drain','p100-sk-19']]){
  await p.goto(base+'#page=p100');await active().locator('#search-p100').fill(term);
  await active().locator('[data-eid="'+id+'"]').waitFor();
 }
 const historical=await open('p020-sk-lightning-rod');
 a.equal(await historical.locator('details.client-observation').count(),0);
 const archive=await open('p050-sk-2-lightning-arrow');
 const may=archive.locator('details.client-observation:not([data-client-build])');
 const archived=archive.locator('details.client-numeric[data-client-id="p050-sk-2-lightning-arrow"][data-client-build="0.5.5.10"][data-client-version="0.5.0"]');
 a.equal(await may.locator('summary').innerText(),'From the May 30 game files');
 a.equal(await archived.locator('summary').innerText(),'From older game files (0.5.5.10)');
 a.equal(await archived.getAttribute('open'),null);
 await may.locator('summary').press('Enter');
 a.match(await may.innerText(),/May 30, 2026 game files/);
 a.match(await may.innerText(),/Projectile.*80%.*Beam.*100%/s);
 a.equal(clientRequests.length,1,'opening the inline May 30 snapshot does not load the other historical build');
 await archived.locator('summary').press('Enter');
 await archived.and(archive.locator('[data-load-state="loaded"]')).waitFor();
 a.match(await archived.innerText(),/These numbers are from the 0\.5\.5\.10 game files, not from 1\.0/s);
 const oldMana=await table(archived,'Lightning Arrow: Base Mana cost from the 0.5.5.10 game files',20);
 const targets=await table(archived,'Lightning Arrow: Additional targets near the arrow hit from the 0.5.5.10 game files',20);
 a.deepEqual(await valuesAt(oldMana,1),['6']);
 a.deepEqual(await valuesAt(oldMana,20),['40']);
 a.deepEqual(await valuesAt(targets,20),['4']);
 a.equal(clientRequests.length,2);
 a.match(clientRequests[1],/\/data\/client-numerics\/0\.5\.5\.10-[a-f0-9]\.[a-f0-9]{64}\.json$/);
 console.log('PASS',engine,width,'scoped default-closed observations, preserved official/draft and profile state, searchable alias/key, history isolated');await p.close();
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
