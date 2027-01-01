const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const patchSource='https://pathofexile2.com/community/post/683/comment/1831#:~:text=';
const cases=[
 ['p100-sup-sys1','Accelerated Growth I','Accelerated Growth I:',[1,20],[
  ['Physical damage','4–6 Physical damage','3–5 Physical damage'],['Physical damage','111–167 Physical damage','150–225 Physical damage']
 ],/only the level 1 and level 20 damage bounds/i,null],
 ['p100-sup-sys1-accelerated-growth-ii','Malignant Growth','Accelerated Growth II: Has been renamed to Malignant Growth',[1,20],[
  ['Physical damage','4–6 Physical damage','5–7 Physical damage'],['Physical damage','111–167 Physical damage','225–338 Physical damage'],
  ['Explosion radius','1.8 m','2.5 m'],['Delay before the explosion','1.2 seconds','3 seconds']
 ],/renamed Accelerated Growth II, not Accelerated Growth I/i,/both the Attack and Spell versions/i],
 ['p100-sup-sys1-catalysing-elements','Catalysing Elements','Catalysing Elements: Triggered skill',[1],[
  ['Cooldown','1 seconds','0.5 seconds'],['Damage increase from the previous patch','Not established','25%']
 ],/not a damage bonus to the supported skill/i,/2-metre base radius/i],
 ['p100-support-review-battershout','Battershout','Battershout:',[20],[
  ['Added flat Physical damage','Not established','215–322 Physical damage'],['Base critical hit chance','0%','5%']
 ],/not the total explosion damage/i,/40% of the triggering target’s Broken Armour/],
 ['p100-support-review-poison-spores','Poison Spores','Poison Spores: The Pustule Explosion',[1,20],[
  ['Damage as a percentage of Attack Damage','38%','38%'],['Damage as a percentage of Attack Damage','119%','110%'],['Cooldown','0.1 seconds','1 seconds']
 ],/not for your Poison skill/i,/Up to 1 Pustule can attach to an enemy/],
 ["p100-sup-10-eonyr-s-thunder","Eonyr's Thunder","Eonyr's Thunder: The triggered Explosion",[],[
  ['Lightning damage as a percentage of the corpse’s maximum Life','5–14%','15%'],['Explosion radius','1.5–2.1 m','2 m']
 ],/did not state its previous cooldown duration/i,/15% of the corpse’s maximum Life/],
 ['p100-sup-12-fan-the-flames','Fan the Flames — cooldown charges','Fan the Flames: Now has 10 cooldown charges',[],[
  ['Stored cooldown charges','5','10'],['Time to regain one cooldown charge','0.5 seconds','0.2 seconds']
 ],/GGG does not specify rank I or II.*not the separately labeled base cooldown/s,null]
];

(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  p.setDefaultTimeout(14000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   const loads=[];
   p.on('request',r=>{if(/\/data\/(?:gem-profile-assets\/|gem-details-|client-numerics\/)/.test(r.url()))loads.push(r.url());});
   const ledger=p.locator('#page-p100.active');
   await p.goto(base+'#gem-catalogue=1.0.0',{waitUntil:'domcontentloaded'});
   const pager=ledger.getByRole('navigation',{name:/^Result pages:/});
   await pager.waitFor();
   const suffix=(await pager.innerText()).match(/Page 1 of (\d+) · (\d+) matches/);
   assert.ok(suffix);
   const [pages,count]=suffix.slice(1).map(Number),seen=new Set();
   for(let page=1;page<=pages;page++){
    const ids=await ledger.locator('.entry-row[data-eid]').evaluateAll(nodes=>nodes.map(n=>n.dataset.eid));
    for(const id of ids){assert.ok(!seen.has(id),id+' repeated in catalogue');seen.add(id);}
    if(page<pages){
     await pager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
     await pager.getByText(new RegExp('^Page '+(page+1)+' of ')).waitFor();
    }
   }
   assert.equal(seen.size,count);
   assert.ok(cases.every(([id])=>seen.has(id)));
   assert.equal(loads.length,0,'listing profiles must not eagerly fetch details');

   for(const [id,name,fragment,levels,stats,scope,clientNote] of cases){
    const since=loads.length;
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const row=ledger.locator('.entry-row.open[data-eid="'+id+'"]');
    await row.waitFor();
    assert.equal(loads.length,since,id+' must not eagerly fetch details');
    const d=row.locator('details[data-gem-version="1.0.0"]');
    const summary=d.locator('summary');
    assert.equal(await summary.innerText(),'From the 1.0 patch notes (partial)');
    await summary.press('Enter');
    assert.equal(await summary.evaluate(el=>el===document.activeElement),true);
    const table=d.getByRole('table',{name:'Gem stat comparison for '+name+' in patch 1.0.0',exact:true});
    await table.waitFor();
    const actual=await table.locator('tbody tr').evaluateAll(rs=>rs.map(r=>[
     r.querySelector('th').firstChild.textContent,...[...r.querySelectorAll('td')].slice(0,2).map(c=>c.textContent)
    ]));
    assert.deepEqual(actual,stats,id);
    assert.match(await d.innerText(),scope);
    const source=d.getByRole('link',{name:/Read source.*Official.*patch 1\.0\.0.*Support Gem Changes/i});
    assert.equal(await source.getAttribute('href'),patchSource+encodeURIComponent(fragment).replaceAll("'",'%27'));
    assert.equal(loads.length,since+1);
    assert.match(loads.at(-1),new RegExp('/1\\.0\\.0/r[0-9]+/'+id+'\\.[a-f0-9]{64}\\.json$'));
    const publishedLevel=d.getByLabel('Published gem level');
    assert.equal(await d.getByLabel('Gem quality').count(),0);
    if(levels.length){
     assert.deepEqual(await publishedLevel.locator('option').evaluateAll(es=>es.map(e=>e.value)),['all',...levels.map(String)]);
     if(levels.length===2){
      await publishedLevel.selectOption('20');
      assert.doesNotMatch(await table.innerText(),/Gem level 1(?:\D|$)/);
      assert.match(await table.innerText(),/Gem level 20/);
     }
    }else assert.equal(await publishedLevel.count(),0);
    const observed=row.locator('details[data-client-build="1.0.0.2"]');
    assert.equal(await observed.count(),Number(Boolean(clientNote)));
    if(clientNote){
     assert.equal(await observed.evaluate(el=>el.open),false);
     assert.equal(await observed.locator('summary').innerText(),'From the 1.0.0.2 game files');
     await observed.locator('summary').press('Enter');
     await observed.locator('[data-client-content]').getByText(clientNote).first().waitFor();
     assert.match(await observed.innerText(),/Selected stats from the 1\.0\.0\.2 game files\./);
     assert.equal(await observed.getByRole('table').count(),0);
     for(const extra of loads.slice(since+1))assert.match(extra,/\/client-numerics\//);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' horizontal overflow');
   }

   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const search=p.locator('#page-search-roadmap.active'),source=search.locator('#source-global'),query=search.locator('#search-global');
   await query.waitFor();
   const coverage=search.locator('#global-coverage-details'),coverageTitle=coverage.locator(':scope > summary'),scopeStats=coverage.locator('#global-scope-copy');
   assert.equal(await coverage.evaluate(e=>e.open),false);assert.equal(await scopeStats.isVisible(),false);
   await coverageTitle.press('Enter');assert.ok(await scopeStats.isVisible());
   const totals=(await scopeStats.innerText()).match(/(\d+) gem records with GGG patch-note values · (\d+) gem records with numbers from any version/);
   await coverageTitle.press('Space');assert.equal(await coverage.evaluate(e=>e.open),false);
   assert.ok(totals);
   await source.selectOption('NUMERIC');
   for(const [id,name] of cases){
    await query.fill(name);
    await search.locator('.entry-row[data-eid="'+id+'"]').waitFor();
   }
   await query.fill('Fan the Flames');
   const fan=search.locator('[data-eid="p100-sup-12-fan-the-flames"]');
   await fan.waitFor();
   const ranked=['p100-sup-sys1-fan-the-flames-i','p100-sup-sys1-fan-the-flames-ii'];
   for(const id of ranked)assert.equal(await search.locator('[data-eid="'+id+'"]').count(),0,'no official rank assignment: '+id);
   await source.selectOption('ALL_NUMBERS');
   await fan.waitFor();
   for(const id of ranked){
    const row=search.locator('[data-eid="'+id+'"]');
    await row.waitFor();await row.locator('.toggle-label').press('Enter');
    assert.equal(await row.locator('.gem-number-drawer').count(),0,'ranked client record is not an official note');
    const observed=row.locator('details[data-client-build="1.0.0.2"]');
    await observed.locator('summary').press('Enter');
    await observed.getByText(/3\.5-metre base radius/).waitFor();
    assert.match(await observed.innerText(),/Selected stats from the 1\.0\.0\.2 game files\./);
    const steam=row.locator('details[data-reviewed-properties]');
    const steamSummary=steam.locator(':scope > summary');
    assert.match(await steamSummary.innerText(),/From the 1.0 game files/);
    await steamSummary.press('Enter');
    const shown=await steam.innerText();
    for(const kind of ['Attack','Spell']){
     assert.ok(shown.includes('Fan the Flames ('+kind+') · Base cooldown — Effect Lv 1–20 · 0.1 s'));
     assert.ok(shown.includes('Fan the Flames ('+kind+') · Stored uses — Effect Lv 1–20 · 5'));
    }
    assert.doesNotMatch(shown,/Time to regain one cooldown charge|0\.2 seconds/);
   }
   await fan.locator('.toggle-label').press('Enter');
   assert.equal(await fan.locator('.gem-number-drawer').count(),1);
   assert.equal(await fan.locator('.client-observation').count(),0);
   assert.match(await fan.innerText(),/Cooldown charges 5 → 10; charge recovery 0.5s → 0.2s/i);
   console.log('PASS',engine,width,count+' current','global '+totals[1]+' GGG / '+totals[2]+' any',
    '17 exact values, seven official citations, and unassigned Fan the Flames note separate from ranked client data');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
