const a=require('node:assert/strict');const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium',publicRun=process.env.GUIDE_VERIFY_PUBLIC;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(publicRun?{proxy:{server:process.env.https_proxy}}:{})});try{
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:900},ignoreHTTPSErrors:!!publicRun}),base=new URL('/',process.argv[2]).href,active=()=>p.locator('.page-view.active');
 const open=async id=>{
  await p.goto(base+'#'+id);await p.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
  const row=active().locator('[data-eid="'+id+'"]');
  if(await row.locator('.toggle-label').getAttribute('aria-expanded')==='false')await row.locator('.toggle-label').click();
  return row;
 };
 const rapid=await open('p100-sup-rem-rapid-attacks-iii'),rd=rapid.locator('details.client-observation').filter({has:p.getByText('Observed in client build 1.0.0.2',{exact:true})});
 a.match(await rapid.innerText(),/Draft|availability unclear/i);
 a.equal(await rapid.locator('details[data-gem-version]').count(),0);
 a.equal(await rd.locator('summary').innerText(),'Observed in client build 1.0.0.2');
 a.equal(await rd.getAttribute('open'),null);
 await rd.locator('summary').press('Enter');
 a.match(await rd.innerText(),/Frantic Rapid Attacks.*leave availability and legacy copies unverified/s);
 a.match(await rd.innerText(),/35% increased Attack Speed; 50% less Damage/);
 a.ok(await rd.locator('a[href*="/1.0.0.2/"]').count()===3);
 a.ok(await rapid.locator('a[href*="Can%20no%20longer%20be%20obtained"]').count());
 a.ok(await rapid.locator('a[href*="Has%20been%20renamed"]').count());
 const ess=await open('p100-sk-19'),ed=ess.locator('details.client-observation').filter({has:p.getByText('Observed in client build 1.0.0.2',{exact:true})});
 a.ok(await ess.locator('details[data-gem-version="1.0.0"]').count());
 a.match(await ess.innerText(),/Checked against original English GGG 1.0 patch notes/);
 await ed.locator('summary').press('Enter');
 a.match(await ed.innerText(),/0.80-second.*5–9.*gem level 1.*138–257.*level 20/s);
 a.match(await ed.innerText(),/16.5 per second at gem level 3, 454.8 at 20, and 2,368.1 at 30.*4 seconds.*not a separate Decay/s);
 a.equal(await ed.locator('a[href*="/1.0.0.2/"]').count(),4);
 for(const [term,id] of [['Frantic Rapid Attacks','p100-sup-rem-rapid-attacks-iii'],['Essence Drain','p100-sk-19']]){
  await p.goto(base+'#page=p100');await active().locator('#search-p100').fill(term);
  await active().locator('[data-eid="'+id+'"]').waitFor();
 }
 const historical=await open('p020-sk-lightning-rod');
 a.equal(await historical.locator('details.client-observation').count(),0);
 const archive=await open('p050-sk-2-lightning-arrow');
 a.equal(await archive.locator('details.client-observation summary').innerText(),'Observed in the May 30 client build');
 console.log('PASS',engine,width,'scoped default-closed observations, preserved official/draft and profile state, searchable alias/key, history isolated');await p.close();
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
