const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const reviewed={"p100-sk-5":{"entity":"Snipe","notes":[["Ordinary explosion radius","The ordinary explosion has a base radius of 2.5 metres. This is not the radius of the Frozen Explosion."],["Frozen Explosion radius","The separate Frozen Explosion (Icy Blast) has a base radius of 3 metres. These are explosion radii, not attack range or damage."]],"english":"https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/DB/statdescriptions.bundle.bin"},"p100-sk-15-herald-of-ash":{"entity":"Herald of Ash","notes":[["Overkill threshold","Ignites nearby enemies if Overkill damage is at least 20% of the slain enemy’s maximum Life. This is the threshold, not how much damage goes into the Ignite."],["On-kill explosion radius","The on-kill explosion has a base radius of 1.2 metres. This is not the radius of the original killing attack."]],"english":"https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/2C/statdescriptions.bundle.bin"}};
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(30000);
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   for(const [id,e] of Object.entries(reviewed)){
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const details=row.locator('details[data-client-build="1.0.0.2"]'),summary=details.locator('summary');
    await summary.waitFor(); assert.equal(await details.count(),1);assert.equal(await details.getAttribute('open'),null);
    await summary.press('Enter');
    await details.getByText(/Observed in GGG’s 1\.0\.0\.2 client files/).waitFor();
    const txt=(await details.innerText()).replace(/\s+/g,' ');
    for(const [title,note] of e.notes) assert.ok(txt.includes(title+': '+note),id+' missing scoped note');
    assert.equal(await details.getByRole('table').count(),0);
    assert.ok(!(await details.locator('p').allTextContents()).some(t=>/\b(?:30|33|49)%|\b(?:Mana|Spirit|cooldown|availability)\b/.test(t)),id+' unexpected unverified claim');
    assert.ok((await details.locator('a').evaluateAll(a=>a.map(x=>x.href))).includes(e.english),id+' missing pinned English source');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await p.close();
   console.log('PASS',engine,width,'exact Snipe ordinary/Frozen and Herald threshold/radius; no held tables');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
