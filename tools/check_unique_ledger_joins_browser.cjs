const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const effectRadiusSource='https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20effect%20Radius%20of%20all%20Jewels%20that%20modify%20Passives%20in%20a%20radius';
const cases=[
 ['titanrot-cataphract','Titanrot Cataphract',/cannot be Light Stunned.*Stone Ward.*Guard/i,/Existing copies are unaffected/],
 ['belly-of-the-beast','The Belly of the Beast',/Life recovered from flasks.*Overflow/,/Existing copies do not gain this effect/,'the-belly-of-the-beast'],
 ['blueflame-bracers','Blue Flame Bracers',/Frostflame.*Volatile Ice.*Flammability.*120–160%.*20–30%/,/Divine Orb can update the Fire and Cold Resistance values/,'blue-flame-bracers'],
 ['atziri-s-acuity',"Atziri's Acuity",/mutated modifier.*Bleed on Hit.*30–50%.*Bleeding/],
 ['against-the-darkness','Against the Darkness',/\+6–8 Spirit per Notable Passive Skill in radius.*\+8–12/],
 ['melting-maelstrom','Melting Maelstrom',/Only one instance.*flask.*at a time/],
 ['the-auspex','The Auspex',/Mist Raven.*cull more reliably/],
 ['byrnabas','Byrnabas',/Storm Caster.*Storm Skill limit by 1.*Cold variant.*Lightning variant/]
];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},hasTouch:width===390,reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#items');
   const search=p.getByRole('combobox',{name:'Search item catalogue'});
   for(const [slug,entity,change,policy,ledger=slug] of cases){
    const key='unique:'+slug+':regular',id='p100-gear-unique-'+ledger;
    await search.fill(entity);
    const button=p.locator('[data-item-id="'+key+'"]');
    const link=p.locator('[data-patch-origin="'+key+'"]');
    await button.waitFor();assert.equal(await link.getAttribute('href'),'#'+id);
    if(width===390)await button.tap();else await button.press('Enter');
    await p.waitForURL(base+'#item='+encodeURIComponent(key));
    const panel=p.locator('[id="item-panel-'+key+'"]');
    await panel.getByText('Documented change',{exact:true}).waitFor();
    const update=panel.getByText('Documented change',{exact:true}).locator('+dd');
    assert.match(await update.innerText(),change);
    const fields=panel.getByText('Existing copies and Divine Orbs',{exact:true});
    assert.equal(await fields.count(),policy?1:0);
    const radiusScoped=slug==='against-the-darkness';
    const panelText=await panel.innerText();
    if(policy)assert.match(await fields.locator('+dd').innerText(),policy);
    else if(radiusScoped){
     const radius=panel.getByText('Jewel effect radius',{exact:true}).locator('+dd');
     assert.match(await radius.innerText(),/30% smaller effect radius, including on existing copies.*not the Spirit roll/);
     assert.doesNotMatch(await update.innerText(),/Divine Orb|existing cop(y|ies)/i);
     assert.doesNotMatch(panelText,/Divine Orb/i);
     assert.equal((panelText.match(/existing cop(y|ies)/gi)||[]).length,1,'only the effect radius has a copy claim');
     assert.equal(await radius.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),effectRadiusSource);
    }else assert.doesNotMatch(panelText,/Divine Orb|existing copies/i);
    const citations=await panel.getByRole('link',{name:'Read official source ↗'}).evaluateAll(a=>a.map(n=>n.href));
    assert.equal(citations.length,policy||radiusScoped?2:1);
    if(radiusScoped)assert.equal(citations.filter(u=>u===effectRadiusSource).length,1);
    const section=radiusScoped?'item-changes':'unique-items';
    for(const url of citations.filter(u=>!radiusScoped||u!==effectRadiusSource)){
     assert.ok(url.startsWith('https://pathofexile2.com/community/post/683#'+section+':~:text='));
     assert.ok(decodeURIComponent(url).includes(entity));
    }
    const domainCitations=panel.locator('a[href*="exiledb.com/uniques/"],a[href*="pathofmuffins.com/uniques/"]');
    assert.equal(await domainCitations.count(),slug==='the-auspex'?3:2);
    const archived=panel.locator('[data-item-historical-source-block] a[href*="exiledb.com/uniques/"],[data-item-historical-source-block] a[href*="pathofmuffins.com/uniques/"]');
    const archiveSlug=({'atziri-s-acuity':'atziris-acuity','byrnabas':'brynabas'})[slug]||slug;
    assert.equal(await archived.count(),2);
    assert.deepEqual(await archived.allTextContents(),['Historical item record ↗','Second 0.5.5 item record ↗']);
    assert.deepEqual(await archived.evaluateAll(links=>links.map(a=>a.href)),
     ['https://exiledb.com/uniques/'+archiveSlug,'https://pathofmuffins.com/uniques/'+archiveSlug]);
    const older=panel.locator('details[data-item-older-sources]');
    if(await older.count()){
     assert.equal(await older.count(),1);
     const summary=older.getByText('Older sources (0.5.5)',{exact:true});
     assert.equal(await older.getAttribute('open'),null);
     for(const link of await archived.all())assert.equal(await link.isVisible(),false);
     await summary.press('Enter');
     assert.notEqual(await older.getAttribute('open'),null);
     for(const link of await archived.all())assert.ok(await link.isVisible());
     await summary.press('Enter');
     assert.equal(await older.getAttribute('open'),null);
    }else{
     assert.match(await panel.innerText(),/Older 0\.5\.5 item sources:/);
     for(const link of await archived.all())assert.ok(await link.isVisible());
    }
    assert.equal(await archived.count(),2);
    assert.deepEqual((await archived.evaluateAll(links=>links.map(a=>new URL(a.href).hostname))).sort(),
     ['exiledb.com','pathofmuffins.com']);
    const current=panel.locator('[data-current-regular-armour-base101="1.0.1"]');
    if(slug==='the-auspex'){
     await current.waitFor();
     assert.equal(await current.count(),1);
     assert.equal(await current.locator('h4').innerText(),'1.0.1 base defences');
     const citation=current.getByRole('link',{name:'Path of Muffins 1.0.1 ↗',exact:true});
     assert.equal(await citation.count(),1);
     assert.equal(await citation.getAttribute('href'),'https://pathofmuffins.com/uniques/the-auspex');
     assert.ok(await citation.isVisible());
     assert.equal(await citation.locator('xpath=ancestor::*[@data-item-historical-source-block]').count(),0);
    }else assert.equal(await current.count(),0);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.goBack();
    // Wait for the returned list, not the still-focused opener on the outgoing card.
    await p.waitForFunction(k=>location.hash==='#items'&&document.activeElement.dataset.itemId===k&&
     document.activeElement.getAttribute('aria-expanded')==='false',key);
    await link.press('Enter');
    const patchRow=p.locator('#page-p100.active [data-eid="'+id+'"].open');
    await patchRow.waitFor();
    if(radiusScoped){
     assert.match(await patchRow.innerText(),/30% smaller effect radius.*existing copies.*Spirit roll is a separate change/);
     assert.doesNotMatch(await patchRow.innerText(),/Divine Orb/i);
     assert.equal(await patchRow.getByRole('link',{name:'GGG: Jewel effect radius change',exact:true}).getAttribute('href'),effectRadiusSource);
    }
    await p.goBack();await p.waitForFunction(k=>document.activeElement.dataset.patchOrigin===k,key);
    assert.equal(await search.inputValue(),entity);
   }
   // One published launch note applies to just these three named Runemastered bases.
   const shared='p100-gear-runemastered-ab-aeterno-solus-ipse-sine-aequo';
   const source='https://pathofexile2.com/community/post/683#:~:text=The%20Runemastered%20base%20types%20for%20Ab%20Aeterno%2C%20Solus%20Ipse%2C%20and%20Sine%20Aequo';
   const scope=p.getByRole('combobox',{name:'Version',exact:true});
   const ordinaryChange='p100-gear-unique-ab-aeterno';
   for(const [slug,name,slot,basis,recipe] of [
    ['ab-aeterno','Ab Aeterno','Boots','Runemastered Grand Cuisses','5500'],
    ['solus-ipse','Solus Ipse','Helmet','Runemastered Grand Visage','4840'],
    ['sine-aequo','Sine Aequo','Gloves','Runemastered Grand Manchettes','4420']
   ]){
    const key='unique:'+slug+':runemastered',standard='unique:'+slug+':regular',query='Runemastered '+name;
    await search.fill(query);
    const button=p.locator('button[data-item-id="'+key+'"]'),link=p.locator('a[data-patch-origin="'+key+'"]');
    await button.waitFor();
    assert.deepEqual(await p.locator('[data-item-results] button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),[key]);
    assert.equal(await button.getAttribute('aria-label'),'Details for '+query);
    const card=button.locator('..'),meta=card.locator(':scope > p.item-result-meta:not([data-standard-item-image-label])');
    assert.equal(await meta.count(),1,key);
    assert.equal(await meta.innerText(),slot+' · 1.0.1 · Patch notes');
    const artLabel=card.locator(':scope > p[data-standard-item-image-label='+JSON.stringify(key)+']');
    assert.equal(await artLabel.count(),1,key);
    assert.equal(await artLabel.innerText(),'Standard item image · 1.0.1');
    assert.equal(await card.locator('[data-standard-item-image-reference='+JSON.stringify(key)+']').getAttribute('data-standard-parent-id'),standard);
    assert.equal(await link.getAttribute('href'),'#'+shared);
    await button.press('Enter');
    const panel=p.getByRole('region',{name:query+' item details',exact:true});
    const upgrade=panel.locator('[data-current-named-upgrade]'),patch=panel.locator('[data-item-official-changes]');
    await patch.getByRole('heading',{name:'Patch changes · 1.0',exact:true}).waitFor();
    assert.equal(await patch.count(),1);assert.equal(await upgrade.count(),1);
    const change=patch.getByText('Documented change',{exact:true}).locator('+dd');
    assert.equal(await change.count(),1);
    assert.equal(await change.evaluate(dd=>dd.firstChild.textContent.trim()),'The Runemastered base was improved in 1.0.');
    assert.deepEqual(await patch.locator('dt').allTextContents(),['Documented change']);
    const citation=change.getByRole('link',{name:'Read official source ↗',exact:true});assert.equal(await citation.getAttribute('href'),source);
    assert.equal(await upgrade.getByRole('heading',{name:'Upgrade recipe · 1.0.1',exact:true}).count(),1);
    assert.equal(await upgrade.getByRole('heading',{name:basis,exact:true}).count(),1);
    assert.equal(await upgrade.getByText(recipe+' × Verisium',{exact:true}).count(),1);
    assert.equal(await upgrade.getByRole('link',{name:'Standard '+name+' →',exact:true}).getAttribute('href'),'#item='+encodeURIComponent(standard));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.goBack();
    await p.waitForFunction(k=>location.hash==='#items'&&document.activeElement?.dataset.itemId===k&&document.activeElement.getAttribute('aria-expanded')==='false',key);
    await link.press('Enter');
    const patchRow=p.locator('#page-p100.active [data-eid="'+shared+'"].open');
    await patchRow.waitFor();
    assert.match(await patchRow.innerText(),/Runemastered base types improved for Ab Aeterno, Solus Ipse and Sine Aequo/);
    assert.equal(await patchRow.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'),source);
    await p.goBack();
    await p.waitForFunction(k=>location.hash==='#items'&&document.activeElement?.dataset.patchOrigin===k,key);
    assert.equal(await search.inputValue(),query);assert.equal(await scope.inputValue(),'current');
    await scope.selectOption('historic');
    await p.getByText('No match in the item catalogue.',{exact:true}).waitFor();
    await scope.selectOption('all');await button.waitFor();
    assert.deepEqual(await p.locator('[data-item-results] button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),[key]);
    await scope.selectOption('current');
    await search.fill(name);
    const normal=p.locator('button[data-item-id="'+standard+'"]');await normal.waitFor();
    assert.equal(await p.locator('a[data-patch-origin="'+standard+'"][href="#'+shared+'"]').count(),0);
    if(slug==='ab-aeterno'){
     assert.equal(await p.locator('a[data-patch-origin="'+standard+'"]').getAttribute('href'),'#'+ordinaryChange);
     await normal.press('Enter');
     const oldPanel=p.getByRole('region',{name:name+' item details',exact:true});
     const oldPatch=oldPanel.locator('[data-item-official-changes]');
     await oldPatch.getByText('Documented change',{exact:true}).waitFor();
     assert.match(await oldPatch.innerText(),/30% Movement Speed/);
     assert.doesNotMatch(await oldPatch.innerText(),/The Runemastered base was improved in 1[.]0[.]/);
     assert.equal(await oldPanel.locator('[data-current-named-upgrade]').count(),0);
     await p.goBack();
     await p.waitForFunction(k=>location.hash==='#items'&&document.activeElement?.dataset.itemId===k&&document.activeElement.getAttribute('aria-expanded')==='false',standard);
    }
   }
   assert.deepEqual(errors,[]);await p.close();
   console.log('PASS',engine,width,'eight exact current rows, scoped policy and official links, historical evidence, patch and Back');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
