const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const authoredArt=require("../docs/poe2/entry-art.json");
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
    if(url.origin!=='https://web.poecdn.com')return r.abort();
    requests.push({url,headers:request.headers()});
    const spec=cases.find(row=>url.pathname.endsWith(row[5]));
    assert.ok(spec,'only art for the five opened fixtures is requested');
    assert.equal(request.url(),authoredArt[spec[0]][0],'request must match the exact reviewed artwork URL, not merely the filename');
    if(block)await block;
    if(fail){reportAssetFailure?.();return r.abort('failed');}
    return r.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${spec[3]}" height="${spec[4]}"><rect width="100%" height="100%" fill="#ffaa33"/></svg>`});
   });
   const p=await c.newPage();p.setDefaultTimeout(8000);
   await p.goto(base); await p.locator('#page-overview.active').waitFor();
   assert.equal(await p.locator('[data-entry-art]').count(),0);
   assert.equal(requests.length,0,'homepage never requests game art');
   assert.equal(modules.length,0,'homepage never requests an art shard');
   await p.goto(base+'#page=p100'); await p.locator('#page-p100.active').waitFor();
   assert.equal(await p.locator('[data-entry-art] img').count(),0,'collapsed ledger rows never schedule image requests');
   const [firstId,firstName,firstLink,firstWidth,firstHeight]=cases[0];
   const search=p.locator('#search-p100');
   await search.fill(firstName);
   const first=p.locator('[data-eid="'+firstId+'"]');
   await first.waitFor();
   assert.equal(requests.length,0);
   assert.equal(modules.length,0,'collapsed or searched ledger records never request a shard');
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
   assert.equal(requests.length,1);
   assert.equal(modules.length,1,'first exact disclosure requests one self-hosted art shard');
   assert.equal(requests[0].headers.referer,undefined);
   assert.ok(await first.locator('a[href="'+firstLink+'"]:visible').count()>0);
   const caption=first.locator('figcaption');
   assert.match(await caption.innerText(),/1\.0 preview artwork.*Artwork: Grinding Gear Games/);
   assert.equal(await caption.getByRole('link',{name:/Open preview image/}).getAttribute('href'),authoredArt[firstId][0]);
   await toggle.press('Enter');await toggle.press('Enter');
   assert.equal(requests.length,1,'reopening does not retry or duplicate the asset');
   assert.equal(modules.length,1,'reopening the same disclosure never loads a second shard');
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
    assert.equal(modules.length,2,'the first unique opens one new shard; later uniques reuse it');
    assert.notEqual(modules[0],modules[1],'skill and unique artwork use distinct shard URLs');
   }
   assert.equal(requests.length,cases.length,'exactly the disclosed assets were requested');
   assert.equal(new Set(modules).size,2,'only the two opened artwork groups were fetched');
   // Bladed Spear is deliberately unlisted until its exact artwork is verified.
   const unlisted='p100-checked-bladed-spear';
   assert.ok(!Object.hasOwn(authoredArt,unlisted),'unlisted fixture should not have an approved art mapping');
   await p.goto(base+'#'+unlisted);
   const notApproved=p.locator('[data-eid="'+unlisted+'"].highlight');
   await notApproved.waitFor();
   assert.equal(await notApproved.locator('[data-entry-art]').count(),0,'an unlisted row cannot request artwork');
   assert.equal(modules.length,2,'an unlisted record does not fetch another shard');
   assert.equal(requests.length,cases.length,'an unlisted record does not fetch an image');
   fail=true;
   const assetFailed=new Promise(resolve=>{reportAssetFailure=resolve;});
   const q=await c.newPage();q.setDefaultTimeout(8000);
   await q.goto(base+'#'+firstId);const failure=q.locator('[data-eid="'+firstId+'"].highlight');
   const fallback=failure.locator('[data-entry-art]');
   await failure.waitFor();
   await failure.scrollIntoViewIfNeeded();
   await Promise.race([assetFailed,new Promise((_,reject)=>{const timeout=setTimeout(()=>reject(Error('Image failure was not exercised')),5000);timeout.unref();})]);
   await fallback.waitFor({state:'hidden'});
   assert.equal(requests.length,cases.length+1,'failure path really requested the artwork');
   assert.ok(await failure.locator('a[href="'+firstLink+'"]:visible').count()>0,'art failure leaves exact reference accessible');
   assert.equal(await failure.getByRole('button',{name:'Details for '+firstName}).getAttribute('aria-expanded'),'true');
   const moduleFailed=new Promise(resolve=>{reportModuleFailure=resolve;});
   const offline=await c.newPage();offline.setDefaultTimeout(8000);
   await offline.goto(base+'#'+firstId);
   const stillUseful=offline.locator('[data-eid="'+firstId+'"].highlight');
   await stillUseful.waitFor();
   await Promise.race([moduleFailed,new Promise((_,reject)=>{const timeout=setTimeout(()=>reject(Error('Module failure was not exercised')),5000);timeout.unref();})]);
   assert.equal(modules.length,4,'fresh failed shard request reached the handler');
   assert.equal(modules.at(-1),modules[0],'failed module is the requested skill shard');
   assert.equal(new URL(offline.url()).hash,'#'+firstId);
   assert.equal(await stillUseful.getByRole('button',{name:'Details for '+firstName}).getAttribute('aria-expanded'),'true');
   assert.equal(await stillUseful.locator('[data-entry-art] img').count(),0,'module errors stay out of the UI');
   assert.ok(await stillUseful.locator('a[href="'+firstLink+'"]:visible').count()>0);
   console.log('PASS '+engine+' '+width+'px: exact art allowlist, zero Home/collapsed requests, shard reuse, decorative dimensions, no referrer, graceful failure, retained exact links');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
