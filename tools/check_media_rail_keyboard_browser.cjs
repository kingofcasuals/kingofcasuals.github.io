const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const reducedMotion of ['reduce','no-preference']){
  const p=await b.newPage({viewport:{width:390,height:850},reducedMotion});p.setDefaultTimeout(8000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=media',{waitUntil:'domcontentloaded'});
  const media=p.locator('#page-media.active'),strips=media.locator('.media-strip');
  await strips.first().waitFor();assert.equal(await strips.count(),3);
  const entryNote=media.locator('.media-entry-tools > p.chart-note');
  assert.equal(await entryNote.count(),1);
  assert.equal(await entryNote.innerText(),'Scroll sideways for more, or Tab to a gallery and use the left/right arrow keys.');
  assert.ok(await entryNote.isVisible());
  assert.ok(await entryNote.evaluate(e=>e.tagName==='P'&&e.tabIndex===-1&&!e.hasAttribute('tabindex')&&!e.querySelector('a,button,input,select,[tabindex]')&&
    e.closest('section').querySelector('.media-strip[tabindex="0"]')?.getAttribute('aria-labelledby')==='media-gallery-title media-scrollable-region-label'));
  // The outer section and its keyboard-scrolling inner landmark must have different names.
  for(const [i,name] of ['1.0 gameplay help, league rewards & extras','Original release trailers, reveals & Early Access artwork','Developer panels & reference links'].entries()){
   const outer=media.getByRole('region',{name,exact:true});
   const inner=media.getByRole('region',{name:name+' scrollable gallery',exact:true});
   assert.equal(await outer.count(),1,name);
   assert.equal(await inner.count(),1,name+' scrollable gallery');
   assert.equal(await outer.evaluate((n,label)=>n.tagName==='SECTION'&&n.querySelector('.media-strip')?.getAttribute('aria-labelledby')===label,
    ['media-gallery-title','media-early-access-title','media-resources-title'][i]+' media-scrollable-region-label'),true);
   assert.equal(await inner.evaluate(n=>n.matches('.media-strip[tabindex="0"]')),true);
   assert.equal(await inner.evaluate(n=>n===n.closest('.media-drawer')?.querySelector('.media-strip')),true);
  }
  const warning=media.locator('section[aria-labelledby="media-early-access-title"] > p.chart-note');
  assert.equal(await warning.count(),1);
  assert.equal(await warning.innerText(),'Trailers, cinematics and artwork may contain story spoilers.');
  assert.ok(await warning.isVisible());
  assert.ok(await warning.evaluate(e=>{
   const heading=e.previousElementSibling,rail=e.nextElementSibling,r=e.getBoundingClientRect();
   return e.tagName==='P'&&e.tabIndex===-1&&!e.hasAttribute('tabindex')&&!e.querySelector('a,button,input,select,[tabindex]')&&
    heading?.id==='media-early-access-title'&&rail?.matches('.media-strip[tabindex="0"]')&&
    r.width>0&&r.height>0&&r.bottom<=rail.getBoundingClientRect().top;
  }));
  assert.equal(await strips.nth(1).locator('#media-fall-of-innocence .media-desc').innerText(),'GGG’s official launch cinematic. Story spoilers.');
  const trailer=media.locator('#media-full-release-trailer');
  assert.equal(await trailer.count(),1);
  assert.equal(await strips.first().locator('.media-card').first().getAttribute('id'),'media-death-recap');
  assert.equal(await strips.nth(1).locator('.media-card').first().getAttribute('id'),'media-full-release-trailer');
  assert.equal(await strips.first().locator('#media-death-recap .media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=mqC-WetT0Yo');
  assert.equal(await trailer.locator('.media-title-link').getAttribute('href'),'https://www.youtube.com/watch?v=NpK-q2hoazc');
  assert.equal(await trailer.getByRole('link',{name:/Official GGG announcement/}).getAttribute('href'),'https://pathofexile2.com/news/1488');
  assert.equal(await trailer.locator('img').getAttribute('src'),'https://i.ytimg.com/vi/NpK-q2hoazc/hqdefault.jpg');
  for(const [i,strip] of (await strips.all()).entries()){
   const target=await strip.elementHandle();await strip.focus();
   assert.ok(await strip.evaluate(n=>document.activeElement===n));
   assert.equal(await strip.evaluate(n=>getComputedStyle(n).flexWrap),'nowrap');
   assert.ok(await strip.evaluate(n=>n.scrollWidth>n.clientWidth));
   await p.keyboard.press('ArrowRight');await p.waitForFunction(n=>n.scrollLeft>0,target);
   const right=await strip.evaluate(n=>n.scrollLeft);
   await p.keyboard.press('ArrowLeft');await p.waitForFunction(({n,right})=>n.scrollLeft<right,{n:target,right});
   assert.ok(await strip.evaluate(n=>document.activeElement===n));
   await p.keyboard.press('Tab');assert.ok(await strip.evaluate(n=>n.contains(document.activeElement)&&document.activeElement.tagName==='A'));
   const firstTitle=strip.locator('.media-card').first().locator('a.media-title-link');
   assert.equal(await firstTitle.evaluate(n=>n===document.activeElement),true,'first actual title in rail '+i);
   const prevented=await p.evaluate(()=>{
    const a=document.activeElement, ev=new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true});
    a.dispatchEvent(ev);return ev.defaultPrevented;
   });assert.equal(prevented,false,'a card link owns its keys');
  }
  assert.equal(await media.locator('video[autoplay],iframe').count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS',engine,reducedMotion,'three nowrap Media rails, left/right, next link Tab, no link hijack/autoplay/overflow');
  await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
