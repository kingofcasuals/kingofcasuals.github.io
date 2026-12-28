const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const png='https://web.poecdn.com/public/news/';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="563"><rect width="1000" height="563" fill="#4321aa"/></svg>';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:840},hasTouch:width===390,reducedMotion:'reduce'});p.setDefaultTimeout(9000);
  try{
   const calls=[],errors=[];p.on('pageerror',e=>errors.push(e.message));let historical=0;const pictureRequests=new Set();
   await p.route('**/*',r=>{
    const u=r.request().url();
    if(u.startsWith(base)){if(u.includes('ascendancy-trees-0.5.5.'))historical++;if(u.includes('/assets/ascendancy-0.5.5/'))pictureRequests.add(u);return r.continue();}
    if(u.startsWith('https://i.redd.it/')||u.startsWith('https://static.wixstatic.com/media/1ccc58_'))return r.fulfill({status:200,contentType:'image/svg+xml',body:svg});
    if(u.startsWith(png)){calls.push(u);return r.fulfill({status:200,contentType:'image/svg+xml',body:u.endsWith('Master5.png')?'invalid image bytes':svg});}
    return r.abort();
   });
   await p.goto(base);const home=p.locator('#page-overview.active');await home.waitFor();assert.equal(pictureRequests.size,0,'Home does not fetch historical pictures');
   await home.locator('a[href="#home-playstyle-paths"]').first().press('Enter');
   const view=p.locator('#page-classes.active'),roster=view.locator('#classes-ascendancy-roster');await roster.waitFor();
   assert.equal(await roster.locator('li > strong').count(),26);
   const selectors=roster.locator('summary');
   assert.deepEqual((await selectors.allTextContents()).sort(),['Duelist','Shadow','Witch','Monk','Mercenary','Sorceress','Warrior','Ranger','Huntress','Druid'].sort());
   assert.equal(await roster.locator('details[open],li:visible').count(),0);
   const selectClass=name=>selectors.filter({hasText:new RegExp('^'+name+'$')});
   const pointerSelect=name=>width===390?selectClass(name).tap():selectClass(name).click();
   const assertOnlyClass=async name=>{
    assert.deepEqual(await roster.locator('details[open] > summary').allTextContents(),[name]);
    assert.equal(await selectClass(name).evaluate(el=>document.activeElement===el),true);
   };
   await selectClass('Shadow').focus();await p.keyboard.press('Enter');
   await assertOnlyClass('Shadow');
   await selectClass('Witch').focus();await p.keyboard.press('Space');
   await assertOnlyClass('Witch');
   assert.equal(await roster.getByRole('link',{name:'Blood Mage: original reveal and 0.5.5 stats'}).isVisible(),true);
   assert.equal(await roster.locator('details').filter({has:selectClass('Shadow')}).locator('li:visible').count(),0);
   await p.keyboard.press('Space');
   assert.equal(await roster.locator('details[open],li:visible').count(),0);
   assert.equal(await view.locator('#starter-playstyles details[data-starter-lane]').count(),7);
   const gallery=view.locator('#ascendancy-preview-list');
   assert.equal(await gallery.locator('section[data-preview-tree]').count(),4);
   assert.equal(await gallery.locator('details:not(.asc-preview-stats,.asc-preview-stats-current)').count(),0,'legacy disclosures must not hide official images');
   assert.equal(await gallery.locator('section[data-preview-tree] > details.asc-preview-stats').count(),4,'each official image section retains one archived stats disclosure');
   assert.equal(await gallery.locator('section[data-preview-tree] > details.asc-preview-stats-current').count(),4,'each official image section has one current stats disclosure');
   assert.equal(await gallery.locator('details.asc-preview-stats[open],details.asc-preview-stats-current[open]').count(),0,'both preview versions start closed');
   assert.equal(await gallery.locator('img[loading=lazy]').count(),11);
   const checkColumns=async grid=>{
    assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),width===1280?2:1);
   };
   const checkBack=async button=>{
    const hash=new URL(p.url()).hash;
    await button.scrollIntoViewIfNeeded();
    await button.press('Enter');
    await p.waitForFunction(()=>document.activeElement?.id==='classes-ascendancy-roster-title');
    const position=await p.evaluate(async()=>{
     await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
     const title=document.activeElement,r=title.getBoundingClientRect();
     const chrome=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky')
      .map(el=>el.getBoundingClientRect().bottom));
     const offset=(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)
      +(parseFloat(getComputedStyle(title).scrollMarginTop)||0);
     const hit=document.elementFromPoint(r.left+Math.min(16,r.width/2),r.top+r.height/2);
     return {id:title.id,top:r.top,bottom:r.bottom,viewport:window.innerHeight,chrome,offset,hit:!!hit&&title.contains(hit)};
    });
    assert.equal(position.id,'classes-ascendancy-roster-title','focus stays on roster title');
    assert.ok(position.top>=position.chrome&&position.bottom<=position.viewport&&position.hit,
     'focused roster title is visible and unobstructed: '+JSON.stringify(position));
    assert.ok(Math.abs(position.top-position.offset)<=2&&position.top-position.chrome<=110,
     'roster title aligns near the top below active chrome: '+JSON.stringify(position));
    assert.equal(new URL(p.url()).hash,hash,'Back to top does not add a route');
   };
   assert.equal(historical,0);
   const maa=view.locator('#asc-preview-master-at-arms');
   await checkColumns(maa.locator('.asc-art'));
   await checkBack(maa.getByRole('button',{name:/Back to top/}));
   const master=Array.from({length:5},(_,i)=>png+'2026-12-10/Master'+(i+1)+'.png');
   assert.deepEqual(await maa.locator('figure > a').evaluateAll(els=>els.map(e=>e.href)),master);
   assert.deepEqual(await maa.locator('img').evaluateAll(els=>els.map(e=>e.src)),master);
   // Scroll to images, never activate an Ascendancy or image link.
   const before=new URL(p.url()).hash;
   for(const figure of await gallery.locator('figure').all()){
    await figure.scrollIntoViewIfNeeded();
    const img=figure.locator('img'),url=await img.getAttribute('src');
    assert.equal(await figure.locator('a').getAttribute('href'),url);
    assert.equal(await figure.locator('a').getAttribute('target'),'_blank');
    assert.match(await figure.locator('a').innerText(),/Grinding Gear Games/);
    if(url.endsWith('Master5.png')){
     await figure.getByText('Image could not load here. Use the full-size link to try it directly.',{exact:true}).waitFor();
     assert.equal(await figure.locator('a').isVisible(),true);
     assert.equal(await img.isVisible(),false);
    }else{
     await p.waitForFunction(src=>[...document.querySelectorAll('#ascendancy-preview-list img')].some(im=>im.src===src&&im.naturalWidth>0),url);
     const art=await figure.evaluate(el=>({preview:el.getBoundingClientRect().width,img:el.querySelector('img').getBoundingClientRect().width}));
     assert.ok(art.img>art.preview*.8);
    }
   }
   assert.equal(new URL(p.url()).hash,before);
   // Chromium may prefetch lazy historical images just below the gallery.
   // Require every current preview request and allow only mounted historical
   // reveal URLs as additional CDN requests, not an engine-specific count.
   const requested=new Set(calls);
   const previews=new Set(await gallery.locator('img').evaluateAll(imgs=>imgs.map(img=>img.src)));
   const historicalReveals=new Set(await view.locator('#historical-ascendancy-list img')
    .evaluateAll(imgs=>imgs.map(img=>img.src)));
   assert.equal(previews.size,11);
   assert.deepEqual([...requested].filter(url=>previews.has(url)).sort(),[...previews].sort());
   for(const url of requested)assert.ok(previews.has(url)||historicalReveals.has(url),'unexpected CDN request: '+url);
   // Old roster preview fragment still jumps to the visible gallery heading.
   await pointerSelect('Duelist');
   await roster.getByRole('link',{name:'Master at Arms: official 1.0 preview',exact:true}).press('Enter');
   assert.equal(new URL(p.url()).hash,'#asc-preview-master-at-arms');
   await p.waitForFunction(()=>document.activeElement?.id==='asc-preview-master-at-arms-title');
   await pointerSelect('Warrior');
   await roster.getByRole('link',{name:'Titan: patch changes',exact:true}).press('Enter');
   const current=view.locator('#asc-history-cls-warrior-Titan .asc-current-note');
   await current.getByText('Ascendancy changes',{exact:true}).waitFor();
   assert.equal(await current.getByRole('link',{name:'Current 1.0.1 tree',exact:true}).getAttribute('href'),'#passive-ascendancy-101=titan');
   assert.equal(await roster.getByRole('link',{name:/: patch changes$/,includeHidden:true}).count(),26);
   assert.equal(await roster.getByRole('link',{name:'Master at Arms: patch changes',exact:true,includeHidden:true}).getAttribute('href'),'#asc-history-cls-duelist-Master%20at%20Arms');
   assert.match(await current.innerText(),/Earthbreaker/);
   assert.equal(await current.locator('img,svg,table').count(),0);
   const archive=view.locator('#historical-ascendancy-trees');
   assert.equal(await archive.isVisible(),true);assert.equal(historical,0);
   assert.equal(await archive.locator('article.historical-ascendancy-card').count(),22);
   assert.equal(await archive.locator('article img[loading=lazy]').count(),25);
   assert.equal(await archive.locator('img[src*="/ascendancy-0.5.5/"]').count(),0);
   await checkBack(archive.getByRole('button',{name:/Back to top/}).last());
   const hashBeforePictures=new URL(p.url()).hash;
   for(const tile of await archive.locator('article.historical-ascendancy-card:not(#asc-historical-disciple-of-varashta)').filter({has:p.locator('img')}).all()){
    const img=tile.locator('img');await img.scrollIntoViewIfNeeded();
    const path=await img.getAttribute('src');
    await p.waitForFunction(path=>[...document.querySelectorAll('#historical-ascendancy-list img')].some(e=>e.getAttribute('src')===path&&e.complete&&e.naturalWidth>0),path);
    await img.evaluate(e=>e.decode());
    assert.ok(await img.evaluate(e=>e.naturalWidth>0&&e.naturalHeight>0));
    assert.match(path,/^(?:https:\/\/(?:web\.poecdn\.com|i\.redd\.it)\/|\.\/assets\/ascendancy-reveals\/)/);
    assert.match(await tile.locator('h3').innerText(),/0.5.5 historical/);
    if(path==='https://i.redd.it/y387lzbuvwzg1.png'||path==='https://i.redd.it/qw3smrbjowzg1.png'){
     assert.match(await tile.locator('figcaption').innerText(),/Annotations: u\/Eohire.*Artwork: Grinding Gear Games/s);
     const correct=tile.getByText('Verified 0.5.5 corrections',{exact:true});
     assert.equal(await correct.evaluate(e=>e.parentElement.open),false);
     await correct.press('Enter');
     assert.match(await correct.evaluate(e=>e.parentElement.innerText),path.includes('y387')?/Martial Adept.*Martial Master.*100% Surpassing.*Ignore attribute requirements/s:/every 10 metres.*50% more chance to Shock.*4 seconds/s);
     await correct.press('Enter');
    }else assert.match(await tile.locator('figcaption').innerText(),/Grinding Gear Games reveal source/);
    assert.equal(await tile.locator('figure > a').getAttribute('href'),await img.getAttribute('src'));
   }
   assert.equal(new URL(p.url()).hash,hashBeforePictures,'scroll only; no activation needed for historical pictures');
   const varashta=archive.locator('#asc-historical-disciple-of-varashta');
   assert.deepEqual(await varashta.locator('[data-varashta-panel]').evaluateAll(els=>els.map(el=>el.dataset.varashtaPanel)),['Varashta','Ruzhan','Kelari','Navira']);
   assert.equal(await varashta.locator('img[src^="https://static.wixstatic.com/media/1ccc58_"]').count(),4);
   const ruzhan=varashta.locator('[data-varashta-panel="Ruzhan"] details.asc-reveal-corrections');
   assert.equal(await varashta.locator('details.asc-reveal-corrections[open]').count(),0);
   const ruzhanToggle=ruzhan.locator('summary');
   await ruzhanToggle.focus();
   await ruzhanToggle.press('Enter');
   assert.equal(await varashta.locator('details.asc-reveal-corrections[open]').count(),1);
   assert.match(await ruzhan.innerText(),/Ruzhan's Fury/);
   await ruzhanToggle.press('Enter');
   assert.equal(await archive.locator('#asc-historical-spirit-walker a[href="https://www.youtube.com/watch?v=86MS6GHBAOg&t=150s"]').count(),1);
   assert.equal(await archive.locator('#asc-historical-martial-artist a[href="https://www.youtube.com/watch?v=cOZJcWgntiM&t=131s"]').count(),1);
   assert.equal(pictureRequests.size,0,'generated exports must not load');
   assert.equal(await archive.locator('details[open],svg').count(),0);
   const effectsOnly=archive.getByText('Verified 0.5.5 node effects',{exact:true});
   assert.equal(await effectsOnly.count(),11);
   for(const summary of await effectsOnly.all()){
    await summary.press('Enter');
    const details=summary.locator('..');
    assert.ok(await details.locator('dt').count());
    assert.doesNotMatch(await details.innerText(),/No before-and-after comparison verified yet/);
    await summary.press('Enter');
   }
   assert.equal(historical,0,'decoding the 22 pictures does not fetch the separate node table data');
   assert.equal(await current.getByRole('link',{name:'Open the original reveal and 0.5.5 node stats',exact:true}).getAttribute('href'),'#asc-historical-titan');
   assert.equal(await roster.getByRole('link',{name:/: (?:original reveal|annotated card) and 0\.5\.5 stats$/,includeHidden:true}).count(),22);
   await roster.getByRole('link',{name:'Titan: original reveal and 0.5.5 stats',exact:true}).press('Enter');
   const old=archive.locator('#asc-historical-titan');await old.locator('img').waitFor();
   await p.waitForFunction(()=>document.activeElement?.closest('article')?.id==='asc-historical-titan');
   assert.equal(await archive.locator('details[data-historical-tree]').count(),22);
   await old.locator('details[open] .asc-stat-node').first().waitFor();
   assert.ok(await old.locator('details[data-historical-tree] > summary').evaluate(e=>e.getBoundingClientRect().top>e.closest('article').querySelector('img').getBoundingClientRect().top));
   await pointerSelect('Witch');
   const bloodLink=roster.getByRole('link',{name:'Blood Mage: original reveal and 0.5.5 stats',exact:true});
   await bloodLink.press('Enter');
   const blood=archive.locator('#asc-historical-blood-mage');
   await blood.getByText('Grants Skill: Life Remnants',{exact:true}).waitFor();
   assert.match(await blood.locator('details[data-historical-tree] .asc-tree-content').innerText(),/20% of Spell Damage Leeched as Life/);
   assert.ok(!(await blood.locator('details[data-historical-tree] .asc-tree-content').innerText()).includes('<underline>'));
   assert.equal(historical,1);assert.equal(await view.locator('svg.asc-tree-map').count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
   await p.goto(base+'#cls-witch');await view.locator('#cls-witch.highlight').waitFor();
   await p.reload();await view.locator('#cls-witch.highlight').waitFor();
   await p.goto(base+'#asc-preview-master-at-arms');await p.reload();
   await p.waitForFunction(()=>document.activeElement?.id==='asc-preview-master-at-arms-title');
   assert.equal(await roster.locator('details[open]').count(),0);
   await p.goto(base+'#asc-historical-titan');await p.reload();
   await view.locator('#asc-historical-titan details[open] .asc-stat-node').first().waitFor();
   console.log('PASS '+width+': real Home Classes entry, compact keyboard/pointer roster, deep links, all 11 visible on scroll with exact optional links, credit and error fallback, checked Titan notes, original historical reveal cards and four separately credited Varashta panels, no generated pictures, readable historical stats, no Home fetch, legacy class hash');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
