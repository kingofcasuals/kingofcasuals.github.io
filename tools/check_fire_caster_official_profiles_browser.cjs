const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const source='https://pathofexile2.com/community/post/683/comment/1831#:~:text=';
const cite=fragment=>source+encodeURIComponent(fragment);
const cases=[
 ['p100-checked-fireball','Fireball',['Fireball: Now deals'],[3,20],[
  ['Fire damage','15–22 Fire damage','16–24 Fire damage'],['Fire damage','224–336 Fire damage','266–399 Fire damage']
 ],/not a full level table/,/chance to fire 2 additional projectiles/],
 ['p100-checked-incinerate','Incinerate',['Incinerate: Now Deals'],[9,20],[
  ['Fire damage per second','11.2 Fire damage/sec','39 Fire damage/sec'],['Fire damage per second','57.6 Fire damage/sec','201.4 Fire damage/sec'],
  ['Movement speed penalty','70%','50%']
 ],/During use of Incinerate/,/20% more Ignite duration/],
 ['p100-checked-flameblast','Flameblast',['The following skills have had their Cooldown removed','Flameblast: Now has 10%'],[],[
  ['Extra per-stage damaging ailment magnitude','40% more','10% more']
 ],/only for the extra effect granted by Advanced Thaumaturgy/i,/20% more cast speed/],
 ['p100-checked-elemental-weakness','Elemental Weakness',['Elemental Weakness: Now has a Duration'],[7,20],[
  ['Curse duration','6.4 s','8.4 s'],['Curse duration','7.4 s','9 s']
 ],/not its cast time or the delay before it takes effect/,/base delay of 1.5 seconds/]
];
const living='p100-checked-living-bomb';

(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  p.setDefaultTimeout(14000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
   const loads=[];
   const row=id=>p.locator('.page-view.active .entry-row[data-eid="'+id+'"]');
   p.on('request',r=>{if(/\/data\/(?:gem-profile-assets\/|gem-details-|client-numerics\/)/.test(r.url()))loads.push(r.url());});
   for(const [id,name,fragments,levels,stats,scope,clientNote] of cases){
    const since=loads.length;
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const r=row(id);await r.getByRole('button',{name:'Details for '+name,exact:true,expanded:true}).waitFor();
    const official=r.locator('details[data-gem-version="1.0.0"]'),client=r.locator('details[data-client-build="1.0.0.2"]');
    const summary=official.locator('summary');
    assert.equal(await summary.innerText(),'From the 1.0 patch notes (partial)');
    assert.equal(loads.length,since,id+' no automatic numeric load');
    assert.equal(await client.evaluate(el=>el.open),false);
    await summary.press('Enter');
    assert.equal(await summary.evaluate(el=>el===document.activeElement),true);
    const table=official.getByRole('table',{name:'Gem stat comparison for '+name+' in patch 1.0.0',exact:true});
    await table.waitFor();
    assert.equal(loads.length,since+1);
    assert.match(loads.at(-1),new RegExp('/1\\.0\\.0/r[0-9]+/'+id+'\\.[a-f0-9]{64}\\.json$'));
    assert.deepEqual(await table.locator('tbody tr').evaluateAll(rs=>rs.map(el=>[
     el.querySelector('th').firstChild.textContent,...[...el.querySelectorAll('td')].slice(0,2).map(c=>c.textContent)
    ])),stats,id);
    assert.match(await official.innerText(),scope);
    assert.deepEqual(await official.locator('.gem-number-source a').evaluateAll(es=>es.map(e=>[e.getAttribute('href'),e.getAttribute('aria-label').includes('Official · ')])),fragments.map(f=>[cite(f),true]));
    const publishedLevel=official.getByLabel('Published gem level'),quality=official.getByLabel('Gem quality');
    if(levels.length){
     assert.deepEqual(await publishedLevel.locator('option').evaluateAll(es=>es.map(e=>e.value)),['all',...levels.map(String)]);
     await publishedLevel.selectOption('20');
     assert.doesNotMatch(await table.innerText(),new RegExp('Gem level '+levels[0]+'(?:\\D|$)'));
     assert.match(await table.innerText(),/Gem level 20/);
    }else await assert.equal(await publishedLevel.count(),0);
    if(name==='Flameblast'){
     assert.deepEqual(await quality.locator('option').evaluateAll(es=>es.map(e=>e.value)),['all','20']);
     await quality.selectOption('20');
     const scoped=await table.innerText();
     assert.match(scoped,/20% quality · Only the additional Advanced Thaumaturgy effect/i);
     assert.doesNotMatch(scoped,/Cast Speed|cooldown/i);
     assert.match(await official.innerText(),/no longer has a cooldown\. GGG did not give its previous duration/i);
    }else assert.equal(await quality.count(),0);
    await client.locator('summary').press('Enter');
    await client.locator('[data-client-content]').getByText(clientNote).first().waitFor();
    assert.match(await client.innerText(),/Selected stats from the 1\.0\.0\.2 game files\./);
    if(name==='Flameblast')assert.doesNotMatch(await client.innerText(),/10% more Magnitude of Damaging Ailments|Advanced Thaumaturgy/i);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }

   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const g=p.locator('#page-search-roadmap.active'),q=g.locator('#search-global'),filter=g.locator('#source-global');
   await q.waitFor();
   const coverage=g.locator('#global-coverage-details'),coverageTitle=coverage.locator(':scope > summary'),scopeStats=coverage.locator('#global-scope-copy');
   assert.equal(await coverage.evaluate(e=>e.open),false);assert.equal(await scopeStats.isVisible(),false);
   await coverageTitle.press('Enter');assert.ok(await scopeStats.isVisible());
   const totals=(await scopeStats.innerText()).match(/(\d+) gem records with GGG patch-note values · (\d+) gem records with numbers from any version/);
   await coverageTitle.press('Space');assert.equal(await coverage.evaluate(e=>e.open),false);
   assert.ok(totals);
   await filter.selectOption('NUMERIC');
   for(const [id,name] of [...cases,['p100-sk-firestorm','Firestorm'],['p100-sup-sys1','Accelerated Growth I']]){
    await q.fill(name);await row(id).waitFor();
   }
   await q.fill('Living Bomb');
   assert.equal(await row(living).count(),0,'prose-backed Living Bomb is not an official numerical dossier');
   await filter.selectOption('ALL_NUMBERS');
   const bomb=row(living);
   await bomb.getByRole('button',{name:'Details for Living Bomb',exact:true}).press('Enter');
   assert.equal(await bomb.locator('details[data-gem-version="1.0.0"]').count(),0,'no invented cap data type or numerical row');
   assert.equal(await bomb.locator('details[data-client-build="1.0.0.2"]').count(),1);
   assert.match(await bomb.innerText(),/one seed on each enemy.*Infusions come to you automatically/i);
   assert.equal(await bomb.getByRole('link',{name:'Living Bomb in the official 1.0 patch notes',exact:true}).getAttribute('href'),cite('Living Bomb: The Limit'));
   assert.equal(await bomb.getByRole('link',{name:'Living Bomb’s automatic Infusion pickup',exact:true}).getAttribute('href'),cite('Infusions generated with Living Bomb'));
   // The five ordinary primary current spell ranges are separate from the old published profiles.
   const currentLoads=[];
   p.on('request',r=>{if(r.url().includes('/data/current-gems/'))currentLoads.push(r.url());});
   const requestedBuckets=new Set();
   for(const [id,name,element,component,first,firstRange,lastRange,bucket] of [
    ['p100-checked-ball-lightning','Ball Lightning','Lightning','',11,[2,35],[6,119],'9'],
    ['p100-checked-eye-of-winter','Eye of Winter','Cold','',13,[9,13],[22,32],'9'],
    ['p100-checked-fireball','Fireball','Fire','Projectile',3,[16,24],[266,399],'41'],
    ['p100-checked-lightning-conduit','Lightning Conduit','Lightning','',13,[49,146],[133,398],'8'],
    ['p100-sk-firestorm','Firestorm','Fire','Firestorm',11,[37,56],[133,200],'40']
   ]){
    const since=currentLoads.length;
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});const r=row(id);
    const drawer=r.locator('details[data-current-gem-owner="'+id+'"]');await drawer.waitFor();
    assert.equal(await drawer.evaluate(n=>!n.open),true);assert.equal(currentLoads.length,since);
    const summary=drawer.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
    const table=drawer.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
    const level=drawer.getByRole('combobox',{name:'Gem level',exact:true});
    assert.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
    const label=prefix=>prefix+' base '+element+' damage'+(component?' · '+component:'');
    const value=async(prefix)=>table.getByRole('rowheader',{name:label(prefix),exact:true}).locator('..').getByRole('cell').innerText();
    for(const [lv,range] of [[first,firstRange],[20,lastRange]]){
     await level.selectOption(String(lv));assert.equal(await value('Minimum'),range[0]+' '+element+' damage');assert.equal(await value('Maximum'),range[1]+' '+element+' damage');
    }
    assert.equal(await table.locator('th').filter({hasText:/^Minimum base .* damage/}).count(),1);
    assert.equal(await table.locator('th').filter({hasText:/^Maximum base .* damage/}).count(),1);
    assert.equal(await r.locator('details[data-gem-version="1.0.0"]').count(),1);
    const expected=(!requestedBuckets.size?1:0)+(requestedBuckets.has(bucket)?0:1);
    assert.equal(currentLoads.length,since+expected,'only first manifest and exact new bucket requested');
    if(!requestedBuckets.size)assert.match(currentLoads[since],/\/data\/current-gems\/manifest\.[a-f0-9]{64}\.json$/);
    if(!requestedBuckets.has(bucket)){
     assert.match(currentLoads.at(-1),/\/data\/current-gems\/(?:[0-3]|[45][01]|[6-9a-f])\.[a-f0-9]{64}\.json$/);
     assert.equal(new URL(currentLoads.at(-1)).pathname.split('/').at(-1).split('.')[0],bucket);
    }
    requestedBuckets.add(bucket);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   console.log('PASS',engine,width,'GGG',totals[1],'any',totals[2],
    'exact four official profiles, separate client values, conditional Flameblast, retained official controls, and Living Bomb prose only');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
