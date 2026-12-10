const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const png='https://web.poecdn.com/public/news/';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="563"><rect width="1000" height="563" fill="#4321aa"/></svg>';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:840},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
  try{
   const calls=[],errors=[];p.on('pageerror',e=>errors.push(e.message));let historical=0;
   await p.route('**/*',r=>{
    const u=r.request().url();
    if(u.startsWith(base)){if(u.includes('ascendancy-trees-0.5.5.'))historical++;return r.continue();}
    if(u.startsWith(png)){calls.push(u);return r.fulfill({status:200,contentType:'image/svg+xml',body:u.endsWith('Master5.png')?'invalid image bytes':svg});}
    return r.abort();
   });
   await p.goto(base);const home=p.locator('#page-overview.active');await home.waitFor();
   await home.locator('a[href="#home-playstyle-paths"]').first().press('Enter');
   const view=p.locator('#page-classes.active'),roster=view.locator('#classes-ascendancy-roster');await roster.waitFor();
   assert.equal(await roster.locator('li > strong').count(),26);
   assert.equal(await view.locator('#starter-playstyles details[data-starter-lane]').count(),7);
   const gallery=view.locator('#ascendancy-preview-list');
   assert.equal(await gallery.locator('section[data-preview-tree]').count(),4);
   assert.equal(await gallery.locator('details').count(),0,'no disclosure before viewing official images');
   assert.equal(await gallery.locator('img[loading=lazy]').count(),11);
   assert.equal(historical,0);
   const maa=view.locator('#asc-preview-master-at-arms');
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
   assert.equal(new Set(calls).size,11);
   // Old roster preview fragment still jumps to the visible gallery heading.
   await roster.getByRole('link',{name:'Master at Arms: official 1.0 preview',exact:true}).press('Enter');
   assert.equal(new URL(p.url()).hash,'#asc-preview-master-at-arms');
   await p.waitForFunction(()=>document.activeElement?.id==='asc-preview-master-at-arms-title');
   await roster.getByRole('link',{name:'Titan: checked 1.0 changes',exact:true}).press('Enter');
   const current=view.locator('#asc-history-cls-warrior-Titan .asc-current-note');
   await current.getByText('1.0 changes we’ve checked').waitFor();
   assert.match(await current.innerText(),/Earthbreaker/);
   assert.equal(await current.locator('img,svg,table').count(),0);
   const archive=view.locator('#historical-ascendancy-trees');
   assert.equal(await archive.getAttribute('open'),null);assert.equal(historical,0);
   assert.equal(await current.getByRole('link',{name:'Open the 0.5.5 historical tree and node table',exact:true}).getAttribute('href'),'#asc-historical-titan');
   assert.equal(await roster.getByRole('link',{name:/: 0\.5\.5 historical tree$/}).count(),22);
   await roster.getByRole('link',{name:'Titan: 0.5.5 historical tree',exact:true}).press('Enter');
   const old=archive.locator('#asc-historical-titan[open]');await old.locator('svg').waitFor();
   assert.equal(await archive.locator('details[data-historical-tree]').count(),22);
   await old.getByText('Read node names and stats',{exact:true}).press('Enter');await old.locator('table tbody tr').first().waitFor();
   assert.equal(historical,1);assert.equal(await view.locator('svg.asc-tree-map').count(),1);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
   await p.goto(base+'#cls-witch');await view.locator('#cls-witch.highlight').waitFor();
   console.log('PASS '+width+': real Home Classes entry, roster/playstyle, all 11 visible on scroll with exact optional links, credit and error fallback, checked Titan notes, historical map+table, legacy class hash');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
