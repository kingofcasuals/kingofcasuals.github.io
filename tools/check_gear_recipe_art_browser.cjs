const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine)||!process.argv[2])throw Error('Supply a browser engine and preview URL');
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href,manifest=require('../docs/poe2/entry-art.json');
const bindings={
 'twisted-empyrean':'p100-gear-unique-twisted-empyrean',
 'blue-flame-bracers':'p100-gear-unique-blue-flame-bracers',
 'thunderstep':'p100-gear-unique-thunderstep',
 'tidebreaker':'p100-gear-unique-tidebreaker',
 'lifesprig':'p100-gear-unique-lifesprig',
 'corona-red-sun':'p100-gear-unique-corona-of-the-red-sun',
 'candlemaker-living-bomb':'p100-rev1208-candlemaker',
 'idle-hands':'p100-gear-unique-idle-hands',
 'everlasting-gaze':'p100-gear-unique-everlasting-gaze',
 'radiant-grief':'p100-gear-unique-radiant-grief',
 'ashrend':'p100-uni-3-ashrend',
 'keelhaul-snap':'p100-gear-unique-keelhaul',
 'byrnabas-thunderstorm':'p100-gear-unique-byrnabas',
};
(async()=>{
const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
try{
 for(const width of [320,1280]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
  const errors=[],requests=[],shards=[],unknownArt=[];
  let release, started;
  const gate=new Promise(r=>{release=r}), shardStarted=new Promise(r=>{started=r});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
   const url=route.request().url();
   if(url.startsWith(base)){
    if(/\/assets\/entry-art\.[a-f0-9]{64}\.js$/.test(new URL(url).pathname)){
     shards.push(url);
     if(shards.length===1){started(url);await gate;}
    }
    return route.continue();
   }
   const record=Object.values(bindings).map(id=>manifest[id]).find(x=>x?.[0]===url);
   if(record){
    requests.push([url,route.request().headers().referer]);
    if(width===320&&url===manifest[bindings['radiant-grief']][0])return route.abort();
    const [,w,h]=record;
    return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#636"/></svg>`});
   }
   if(/(?:web\.poecdn\.com|cdn\.poe2db\.tw)/.test(url))unknownArt.push(url);
   return route.abort();
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('#page-overview.active').waitFor();
  a.deepEqual(shards,[]);a.deepEqual(requests,[]);
  await p.locator('#home-skill-synergy').click();
  const section=p.locator('#advanced-gear-setups'),summary=section.locator(':scope > summary');
  await summary.waitFor();
  a.equal(await section.locator('article').count(),15);
  a.equal(await section.locator('img').count(),0);a.deepEqual(shards,[]);a.deepEqual(requests,[]);
  await summary.press('Enter');
  let timeout;
  const shardUrl=await Promise.race([shardStarted,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('no art shard requested after opening')),5000);})]);
  clearTimeout(timeout);
  const sharedContext=section.locator('#gear-recipe-byrnabas-thunderstorm [data-entry-art-context]');
  a.match(await sharedContext.textContent(),/both belt variants/,'empty deferred art does not erase recipe context');
  await summary.press('Enter');
  a.equal(await section.evaluate(el=>el.open),false);
  release();
  await p.evaluate(async url=>{await import(url);},shardUrl);
  a.deepEqual(requests,[]);a.equal(await section.locator('img').count(),0);
  await summary.press('Enter');
  for(const [recipe,id] of Object.entries(bindings)){
   const article=section.locator('#gear-recipe-'+recipe),picture=article.locator('[data-gear-art] img'),record=manifest[id];
   a.match(await article.locator('.gear-recipe-equipment>p').innerText(),/^Requires:/);
   if(!record){a.equal(await picture.count(),0);continue;}
   await picture.waitFor({state:'attached'});
   const [url,w,h,prov]=record;
   a.equal(await picture.getAttribute('src'),url);
   a.equal(await picture.getAttribute('alt'),'');
   a.equal(await picture.getAttribute('loading'),'lazy');
   a.equal(await picture.getAttribute('referrerpolicy'),'no-referrer');
   if(width===320&&recipe==='radiant-grief'){
    await article.scrollIntoViewIfNeeded();
    await picture.waitFor({state:'hidden'});
    a.ok(await article.getByRole('link',{name:/Radiant Grief/}).isVisible());
    continue;
   }
   await picture.scrollIntoViewIfNeeded();
   a.deepEqual(await picture.evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight];}),[w,h]);
   const credit=article.locator('figcaption');
   a.match(await credit.innerText(),/Artwork: Grinding Gear Games/);
   if(prov)a.equal(await credit.locator('a').getAttribute('href'),prov.card);
   if(recipe==='byrnabas-thunderstorm'){
    a.match(await credit.innerText(),/both belt variants/);
    a.equal(await credit.locator('[data-entry-art-context]').count(),1);
   }else a.equal(await credit.locator('[data-entry-art-context]').count(),0);
   a.ok(await article.locator('.gear-recipe-equipment').evaluate(el=>{
    const p=el.firstElementChild.getBoundingClientRect(), art=el.lastElementChild.getBoundingClientRect();
    return p.width>90&&p.right<=art.left&&art.right<=innerWidth;
   }));
  }
  for(const recipe of ['bloodbarrier','pandemonius']){
   const article=section.locator('#gear-recipe-'+recipe);
   a.ok(await article.getByRole('link',{name:/GGG 1.0 notes/}).isVisible());
   a.equal(await article.locator('[data-gear-art],img').count(),0);
  }
  a.deepEqual(unknownArt,[]);
  a.ok(requests.every(([,referrer])=>referrer===undefined));
  a.equal(shards.length,1,'reuse exactly one 1.0 unique-art shard');
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  a.deepEqual(errors,[]);
  await p.close();
 }
}finally{await b.close();}
console.log('PASS: 320/1280, 15 recipes, exact shared shard, closed disclosure/no async leak, decoded card artwork, intact text if missing or failed.');
})().catch(e=>{console.error(e);process.exitCode=1});
