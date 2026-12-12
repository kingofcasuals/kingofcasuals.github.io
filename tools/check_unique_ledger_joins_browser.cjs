const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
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
   const search=p.getByRole('textbox',{name:'Search item catalogue'});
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
    if(policy)assert.match(await fields.locator('+dd').innerText(),policy);
    else assert.doesNotMatch(await panel.innerText(),/Divine Orb|existing copies/i);
    const citations=await panel.getByRole('link',{name:'Read official source ↗'}).evaluateAll(a=>a.map(n=>n.href));
    assert.equal(citations.length,policy?2:1);
    const section=slug==='against-the-darkness'?'item-changes':'unique-items';
    for(const url of citations){
     assert.ok(url.startsWith('https://pathofexile2.com/community/post/683#'+section+':~:text='));
     assert.ok(decodeURIComponent(url).includes(entity));
    }
    assert.match(await panel.innerText(),/0\.5\.5 game data/);
    assert.equal(await panel.locator('a[href*="exiledb.com/uniques/"],a[href*="pathofmuffins.com/uniques/"]').count(),2);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.goBack();
    // Wait for the returned list, not the still-focused opener on the outgoing card.
    await p.waitForFunction(k=>location.hash==='#items'&&document.activeElement.dataset.itemId===k&&
     document.activeElement.getAttribute('aria-expanded')==='false',key);
    await link.press('Enter');
    await p.locator('#page-p100.active [data-eid="'+id+'"].open').waitFor();
    await p.goBack();await p.waitForFunction(k=>document.activeElement.dataset.patchOrigin===k,key);
    assert.equal(await search.inputValue(),entity);
   }
   assert.deepEqual(errors,[]);await p.close();
   console.log('PASS',engine,width,'eight exact current rows, scoped policy and official links, historical evidence, patch and Back');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
