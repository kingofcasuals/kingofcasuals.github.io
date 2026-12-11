const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['p100-checked-fireball','Base Fire damage',['266','399']],
 ['p100-sk-4','Base Mana to fire',['44']],
 ['p100-sk-new-soul-extraction','Base Chaos damage over time (client units)',['9096','90958']],
 ['p100-sk-11','Magma Spray base Off Hand Fire Damage',['103','155']],
 ['p100-sk-new','Arcane Wave base Physical Damage',['94','141']],
 ['p100-sk-15','Explosion base Physical Damage',['107','160']],
 ['p100-sk-new-spirits-of-solerai','Spiritfire base Fire Damage',['43','65']],
 ['p100-sk-3','Base Mana to fire',['18']],
];
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
   const requests=[];
   await p.route('**/*',r=>{
    const u=r.request().url();
    if(!u.startsWith(base))return r.abort();
    if(u.includes('/data/client-numerics/'))requests.push(u);
    return r.continue();
   });
   await p.goto(base);await p.locator('#page-overview.active').waitFor();assert.equal(requests.length,0);
   for(const [id,title,last] of cases){
    const prior=requests.length;
    await p.goto(base+'#'+id);
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const d=row.locator('details[data-client-build="1.0.0.2"]');
    await d.waitFor();assert.equal(await d.getAttribute('open'),null); assert.equal(requests.length,prior);
    await d.locator('summary').press('Enter');
    const table=d.getByRole('table',{name:new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))});
    await table.waitFor();assert.equal(await table.locator('tbody tr').count(),20);
    assert.deepEqual(await table.locator('tbody tr').last().getByRole('cell').allTextContents(),last);
    assert.equal(await table.locator('tbody tr').first().getByRole('rowheader').innerText(),'1');
    assert.equal(await table.locator('tbody tr').last().getByRole('rowheader').innerText(),'20');
    if(id==='p100-sk-new-soul-extraction')assert.match(await d.innerText(),/stores both rates per minute.*divides each rate by 60/s);
    if(id==='p100-sk-3'||id==='p100-sk-15')assert.equal(await d.getByRole('table').count(),1);
    if(id==='p100-sk-3')assert.doesNotMatch(await d.innerText(),/190%|109%/);
    if(id==='p100-sk-15')assert.doesNotMatch(await d.innerText(),/Bleeding Magnitude/);
    await p.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
   }
   await p.close();
   console.log('PASS',engine,width,'8 tables, exact levels and endpoints, scopes, lazy gate, conflict holds and public width');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
