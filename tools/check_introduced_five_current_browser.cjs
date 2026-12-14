const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href,data={"p100-sk-new-blood-rage":{"anchor_version":"1.0.0","entity":"Blood Rage","notes":[["Rage and Frenzy Charges","Consumes all Rage on use. Has 5% Surpassing Chance to gain a Frenzy Charge per Rage consumed. No fixed use cost is listed here."]],"sources":["bases","gems","gem-effects","effects","statsets","stats","blood-rage-text"],"tables":[]},"p100-sk-new-cloak-of-darkness":{"anchor_version":"1.0.0","entity":"Cloak of Darkness","notes":[["Guard duration","Guard gained from this skill lasts 4 seconds."]],"sources":["bases","gems","gem-effects","effects","statsets","stats","stat-levels","cloak-of-darkness-text"],"tables":[{"axis":"active-level","columns":["Guard gained per Darkness consumed"],"rows":[[1,4],[2,4],[3,5],[4,5],[5,6],[6,6],[7,7],[8,7],[9,8],[10,8],[11,9],[12,9],[13,10],[14,10],[15,12],[16,14],[17,16],[18,18],[19,20],[20,22]],"scope":"Guard gained for each Darkness consumed, not a fixed amount that applies to every use.","title":"Guard per Darkness consumed"}]},"p100-sk-new-grim-bargain":{"anchor_version":"1.0.0","entity":"Grim Bargain","notes":[["Darkness regeneration","Regenerate 3 Darkness per second if you have dealt a Critical Hit Recently."]],"sources":["bases","gems","gem-effects","effects","statsets","stats","stat-levels","grim-bargain-text"],"tables":[{"axis":"active-level","columns":["Increased counted Darkness consumed (%)"],"rows":[[1,3],[2,4],[3,5],[4,6],[5,7],[6,8],[7,9],[8,10],[9,11],[10,12],[11,13],[12,14],[13,15],[14,16],[15,17],[16,18],[17,19],[18,20],[19,21],[20,22]],"scope":"Skills that consume Darkness count as consuming this much more Darkness. This is not a claim about paying or losing that much more Darkness.","title":"Darkness consumption counting modifier"}]},"p100-sk-new-jagged-edge":{"anchor_version":"1.0.0","entity":"Jagged Edge","notes":[["Shard duration","Each Shard lasts 8 seconds."]],"sources":["bases","gems","gem-effects","effects","statsets","stats","stat-levels","jagged-edge-text"],"tables":[{"axis":"active-level","columns":["Maximum Shards","Minimum added Physical damage per Shard","Maximum added Physical damage per Shard"],"rows":[[1,2,1,2],[2,3,1,2],[3,4,1,2],[4,5,1,2],[5,6,1,2],[6,7,1,2],[7,8,1,2],[8,9,1,3],[9,10,1,3],[10,11,1,3],[11,12,1,3],[12,13,2,3],[13,14,2,3],[14,15,2,3],[15,16,2,3],[16,17,2,4],[17,18,2,4],[18,19,2,4],[19,20,2,4],[20,21,3,4]],"scope":"Added damage applies to Melee Attacks per Shard, not to spells or as a total at the Shard cap.","title":"Shard cap and added Melee Physical damage"}]},"p100-sk-new-seething-metal":{"anchor_version":"1.0.0","entity":"Seething Metal","notes":[["Liquefaction","Liquefies 1 Buried Blade every 2 seconds, before modifiers to Cooldown Recovery Rate."],["Additional Floating Sword","Modifiers to projectile count instead grant 50% Surpassing Chance to gain an additional Floating Sword."],["Seething Sword impact","The projectile skill has a 1-metre base impact radius."]],"sources":["bases","gems","gem-effects","effects","statsets","stats","stat-levels","seething-metal-text","seething-metal-projectile-text"],"tables":[{"axis":"active-level","columns":["Maximum Floating Swords"],"rows":[[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,7],[9,7],[10,7],[11,7],[12,8],[13,8],[14,8],[15,8],[16,9],[17,9],[18,9],[19,9],[20,9]],"scope":"The number of Floating Swords you can have at once, not the number made per Buried Blade.","title":"Maximum Floating Swords"},{"axis":"active-level","columns":["Duration (seconds)"],"rows":[[1,12.0],[2,12.0],[3,12.0],[4,12.0],[5,12.0],[6,12.0],[7,12.0],[8,14.0],[9,14.0],[10,14.0],[11,14.0],[12,16.0],[13,16.0],[14,16.0],[15,16.0],[16,18.0],[17,18.0],[18,18.0],[19,18.0],[20,18.0]],"scope":"Duration for the separate Seething Sword projectile skill, not the liquefaction interval.","title":"Seething Sword duration"}]}};
const fileMap={'Blood Rage':['44'],'Cloak of Darkness':['19'],'Grim Bargain':['7F'],'Jagged Edge':['03'],'Seething Metal':['16','34']};
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1440]){
  for(const [id,r] of Object.entries(data)){
   const c=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    const p=await c.newPage(),requests=[];p.setDefaultTimeout(15000);
    await p.route('**/*',q=>{const u=q.request().url();if(!u.startsWith(base))return q.abort();if(u.includes('/data/client-numerics/'))requests.push(u);return q.continue()});
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const d=row.locator('details[data-client-build="1.0.0.2"]'),sum=d.locator('summary');
    await sum.waitFor();assert.equal(await sum.innerText(),'From the 1.0.0.2 game files');assert.equal(await d.getAttribute('open'),null);
    assert.equal(requests.length,0);
    const trigger=row.getByRole('button',{name:'Details for '+r.entity,exact:true});
    const triggerEl=await trigger.elementHandle();
    await p.waitForFunction(el=>document.activeElement===el&&el.getAttribute('aria-expanded')==='true',triggerEl);
    await sum.press('Enter');
    await d.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();assert.equal(requests.length,1);
    assert.equal(await d.getByRole('table').count(),r.tables.length);
    const prose=(await d.innerText()).replace(/\s+/g,' ');
    for(const [label,value] of r.notes)assert.ok(prose.includes(label+': '+value),id+' exact note '+label);
    for(const t of r.tables){
      const table=d.getByRole('table',{name:r.entity+': '+t.title+' from the 1.0.0.2 game files',exact:true});
      assert.deepEqual(await table.getByRole('columnheader').allTextContents(),['Gem level',...t.columns]);
      assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>Number(c.textContent)))),t.rows);
    }
    const urls=await d.getByRole('link').evaluateAll(a=>a.map(x=>x.href));
    for(const f of fileMap[r.entity])assert.ok(urls.includes('https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/'+f+'/statdescriptions.bundle.bin'));
    if(r.entity==='Blood Rage')assert.doesNotMatch(prose,/\b(?:5|33) (?:Mana|Life)\b/i,'no guessed cost');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }finally{await c.close();}
  }
  console.log('PASS',engine,width,'five exact introduced gems, 100 numeric rows, English pinned sources and scope.');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
