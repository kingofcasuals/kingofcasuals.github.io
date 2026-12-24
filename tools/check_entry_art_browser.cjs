const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const authoredArt=require("../docs/poe2/entry-art.json");
const approved=new Map(Object.values(authoredArt).map(entry=>[entry[0],entry]));
const cases=[
 ['p100-sk-new-perforate','Perforate','https://pathofexile2.com/community/post/683/comment/1831#new-class-the-duelist:~:text=New%20Skill%3A%20Perforate.',64,64,'/GemSkill_DuelistPerforate.png'],
 ['p100-uni-2-hand-of-weeping-black','Hand of Weeping Black','https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Unique%20item%3A%20Hand%20of%20Weeping%20Black',94,141,'/HandofWeepingBlack.png'],
 ['p100-gear-unique-headhunter','Headhunter','https://poe2db.tw/us/Headhunter',94,47,'/Headhunter.png'],
 ['p100-gear-unique-lifesprig','Lifesprig','https://poe2db.tw/us/Lifesprig',47,141,'/Lifesprig.png'],
 ['p100-gear-unique-enfolding-dawn','Enfolding Dawn','https://poe2db.tw/us/Version_1.0.0#:~:text=Rebalanced%20Unique%20item%3A%20Enfolding%20Dawn',94,141,'/EnfoldingDawn.png']
];
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height] of [[320,568],[390,600]]){
  const c=await b.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
  try{
   let fail=false,block=null,reportModuleFailure=null,reportAssetFailure=null;
   const modules=[];
   const requests=[];
   await c.route('**/*',async r=>{
    const request=r.request(),url=new URL(request.url());
    if(request.url().startsWith(base)){
     if(url.pathname.includes('/assets/entry-art.')){
      assert.match(url.pathname,/^\/assets\/entry-art\.[a-f0-9]{64}\.js$/);
      modules.push(url.pathname);
      if(reportModuleFailure){reportModuleFailure();return r.abort('failed');}
     }
     return r.continue();
    }
    if(request.resourceType()!=='image')return r.abort();
    const spec=approved.get(request.url());
    if(!spec){
     assert.ok(!/poecdn|cdn\.poe2db/.test(url.hostname),'unexpected artwork URL: '+request.url());
     return r.abort();
    }
    requests.push({url,headers:request.headers()});
    assert.equal(request.headers().referer,undefined);
    if(block)await block;
    if(fail&&request.url()===authoredArt[cases[0][0]][0]){reportAssetFailure?.();return r.abort('failed');}
    return r.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${spec[1]}" height="${spec[2]}"><rect width="100%" height="100%" fill="#ffaa33"/></svg>`});
   });
   const p=await c.newPage();p.setDefaultTimeout(8000);
   await p.goto(base); await p.locator('#page-overview.active').waitFor();
   assert.equal(await p.locator('[data-entry-card-art] img').count(),0);
   assert.equal(await p.locator('[data-entry-art]').count(),0);
   assert.equal(requests.length,0,'homepage never requests game art');
   assert.equal(modules.length,0,'homepage never requests an art shard');
   await p.goto(base+'#page=p100'); await p.locator('#page-p100.active').waitFor();
   assert.equal(await p.locator('[data-entry-art] img').count(),0,'expanded artwork is not mounted in collapsed rows');
   const [firstId,firstName,firstLink,firstWidth,firstHeight]=cases[0];
   const search=p.locator('#search-p100');
   await search.fill(firstName);
   const first=p.locator('[data-eid="'+firstId+'"]');
   await first.waitFor();
   const thumb=first.locator('[data-entry-card-art="'+firstId+'"] img');
   await first.scrollIntoViewIfNeeded();await thumb.waitFor();
   const lazyProof={selector:'[data-eid="'+firstId+'"] [data-entry-card-art="'+firstId+'"] img',url:authoredArt[firstId][0],w:firstWidth,h:firstHeight,real:false};
   await p.waitForFunction(async ({selector,url,w,h,real})=>{
    const im=document.querySelector(selector);
    const ready=i=>i?.isConnected&&i.getAttribute('src')===url&&i.currentSrc===new URL(url,document.baseURI).href&&i.complete&&(real?(i.naturalWidth>0&&i.naturalHeight>0):(i.naturalWidth===w&&i.naturalHeight===h));
    if(!ready(im))return false;
    await new Promise(requestAnimationFrame);
    return ready(im)&&document.querySelector(selector)===im;
   },lazyProof,{timeout:8000});
   await thumb.evaluate(async (im,{url,w,h,real})=>{
    await im.decode();
    if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||!(real?(im.naturalWidth>0&&im.naturalHeight>0):(im.naturalWidth===w&&im.naturalHeight===h)))
     throw Error('Exact closed artwork changed during decode');
   },lazyProof);
   assert.equal(await thumb.getAttribute('src'),authoredArt[firstId][0]);
   assert.equal(await thumb.getAttribute('alt'),'');
   assert.equal(await thumb.getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(await first.locator('[data-entry-art] img').count(),0);
   const toggle=first.getByRole('button',{name:'Details for '+firstName});
   const image=first.locator('[data-entry-art] img');
   let release;
   block=new Promise(r=>{release=r;});
   try {
    await toggle.press('Enter');
    await image.scrollIntoViewIfNeeded();
    assert.equal(await image.getAttribute('width'),String(firstWidth));
    assert.equal(await image.getAttribute('height'),String(firstHeight));
    assert.equal(await image.getAttribute('alt'),'');
    assert.equal(await image.getAttribute('loading'),'lazy');
    assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer');
    const reserved=await image.boundingBox();
    assert.ok(reserved?.width>0&&reserved.height>0,'image reserves a box before the response');
   }finally{release();block=null;}
   await image.evaluate(n=>n.decode());
   assert.ok(await first.locator('a[href="'+firstLink+'"]:visible').count()>0);
   const caption=first.locator('figcaption');
   assert.match(await caption.innerText(),/1\.0 preview artwork.*Artwork: Grinding Gear Games/);
   assert.equal(await caption.getByRole('link',{name:/Open preview image/}).getAttribute('href'),authoredArt[firstId][0]);
   await toggle.press('Enter');await toggle.press('Enter');
   assert.equal(await first.locator('[data-entry-card-art="'+firstId+'"] img').count(),1);
   assert.equal(await image.count(),1);
   assert.equal(await image.getAttribute('src'),authoredArt[firstId][0]);
   for(const [id,name,link,w,h,suffix] of cases.slice(1)){
    await p.goto(base+'#'+id);
    const row=p.locator('[data-eid="'+id+'"].highlight');
    await row.waitFor();
    const art=row.locator('[data-entry-art] img');
    await art.scrollIntoViewIfNeeded();await art.evaluate(n=>n.decode());
    assert.equal(await art.getAttribute('alt'),'');
    assert.deepEqual(await art.evaluate(n=>[n.naturalWidth,n.naturalHeight]),[w,h]);
    assert.ok(requests.some(x=>x.url.pathname.endsWith(suffix)&&!x.headers.referer));
    assert.ok(await row.locator('a[href="'+link+'"]:visible').count()>0,name+' exact link retained');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   // Bladed Spear is deliberately unlisted until its exact artwork is verified.
   const unlisted='p100-checked-bladed-spear';
   assert.ok(!Object.hasOwn(authoredArt,unlisted),'unlisted fixture should not have an approved art mapping');
   await p.goto(base+'#'+unlisted);
   const notApproved=p.locator('[data-eid="'+unlisted+'"].highlight');
   await notApproved.waitFor();
   assert.equal(await notApproved.locator('[data-entry-art]').count(),0,'an unlisted row cannot request artwork');
   assert.equal(await notApproved.locator('[data-entry-card-art]').count(),0);
   fail=true;
   const assetFailed=new Promise(resolve=>{reportAssetFailure=resolve;});
   const q=await c.newPage();q.setDefaultTimeout(8000);
   await q.goto(base+'#'+firstId);const failure=q.locator('[data-eid="'+firstId+'"].highlight');
   const fallback=failure.locator('[data-entry-art-fallback]');
   await failure.waitFor();
   await failure.scrollIntoViewIfNeeded();
   await Promise.race([assetFailed,new Promise((_,reject)=>{const timeout=setTimeout(()=>reject(Error('Image failure was not exercised')),5000);timeout.unref();})]);
   await fallback.waitFor();
   assert.match(await fallback.innerText(),/Exact artwork could not load/);
   assert.equal(await failure.locator('[data-entry-art] img:visible').count(),0);
   assert.ok(await failure.locator('a[href="'+firstLink+'"]:visible').count()>0,'art failure leaves exact reference accessible');
   assert.equal(await failure.getByRole('button',{name:'Details for '+firstName}).getAttribute('aria-expanded'),'true');
   const moduleFailed=new Promise(resolve=>{reportModuleFailure=resolve;});
   const offline=await c.newPage();offline.setDefaultTimeout(8000);
   await offline.goto(base+'#'+firstId);
   const stillUseful=offline.locator('[data-eid="'+firstId+'"].highlight');
   await stillUseful.waitFor();
   await Promise.race([moduleFailed,new Promise((_,reject)=>{const timeout=setTimeout(()=>reject(Error('Module failure was not exercised')),5000);timeout.unref();})]);
   assert.equal(new URL(offline.url()).hash,'#'+firstId);
   assert.equal(await stillUseful.getByRole('button',{name:'Details for '+firstName}).getAttribute('aria-expanded'),'true');
   assert.equal(await stillUseful.locator('[data-entry-art] img').count(),0,'module errors stay out of the UI');
   assert.ok(await stillUseful.locator('a[href="'+firstLink+'"]:visible').count()>0);
   console.log('PASS '+engine+' '+width+'px: exact art allowlist, zero Home artwork requests, exact collapsed thumbnail, decorative dimensions, no referrer, graceful failure, retained exact links');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
