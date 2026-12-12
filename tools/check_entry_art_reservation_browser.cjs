const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const item='p100-uni-2-windripper';
const mapped=Object.keys(require('../docs/poe2/entry-art.json'));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const pixels=(a,b)=>assert.ok(Math.abs(a-b)<1,`detail moved ${b-a}px`);
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850},hasTouch:width<500,reducedMotion:'reduce'});
  const releaseModule=deferred(), releaseImage=deferred(), requestedModule=deferred(), requestedImage=deferred();
  const traffic=[];
  try{
   await c.route('**/*',async r=>{
    const url=r.request().url();
    if(url.startsWith(base)){
     if(url.includes('/assets/entry-art.')){traffic.push('module');requestedModule.resolve();await releaseModule.promise;}
     return r.continue();
    }
    if(url.startsWith('https://web.poecdn.com/')){
     assert.match(url,/\/Windripper\.png(?:\?|$)/);
     traffic.push('image');requestedImage.resolve();await releaseImage.promise;
     return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="94" height="188"><rect width="94" height="188"/></svg>'});
    }
    return r.abort();
   });
   const p=await c.newPage();p.setDefaultTimeout(8000);
   const within=(promise,msg)=>Promise.race([promise,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error(msg)),4000);t.unref();})]);
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.locator('#page-overview.active').waitFor();
   assert.deepEqual(traffic,[]);
   await p.goto(base+'#page=p100');await p.locator('#page-p100.active').waitFor();
   const search=p.locator('#search-p100');
   // Use a currently unmapped visible row; coverage grows between releases.
   const unknown=await p.evaluate(ids=>[...document.querySelectorAll('#page-p100.active .entry-row[data-eid]')].find(row=>!ids.includes(row.dataset.eid))?.dataset.eid,mapped);
   assert.ok(unknown,'fixture requires a visible entry without art');
   const unart=p.locator('#page-p100.active .entry-row[data-eid="'+unknown+'"]');
   const unartToggle=unart.locator('.toggle-label');
   await unartToggle.press('Enter');
   assert.equal(await unartToggle.getAttribute('aria-expanded'),'true');
   assert.equal(await unart.locator('[data-entry-art]').count(),0);
   assert.deepEqual(traffic,[]);
   await search.fill('Windripper');
   const row=p.locator('[data-eid="'+item+'"]');
   const toggle=row.getByRole('button',{name:'Details for Windripper',exact:true});
   const closeRail=row.getByRole('button',{name:'Close details for Windripper',exact:true});
   const figure=row.locator('[data-entry-art]');
   assert.equal(await figure.isVisible(),false);
   assert.deepEqual(traffic,[],'closed mapped Details never load art or manifest');
   await toggle.press('Enter');
   await within(requestedModule.promise,'art shard not requested on mapped open');
   const marker=figure.locator('[data-art-placeholder]');
   assert.ok(await marker.isVisible(),'art footprint reserved while shard is blocked');
   assert.equal(await marker.getAttribute('aria-hidden'),'true');
   const caption=figure.locator('figcaption');
   assert.equal(await caption.isVisible(),false,'pending caption is in layout but not announced or focusable');
   assert.equal(await caption.locator('a[href]').count(),0,'image URL remains in the deferred shard');
   assert.equal(await caption.textContent(),'1.0 announcement artwork · Artwork: Grinding Gear Games · Open announcement image ↗');
   const captionBefore=await caption.boundingBox();
   const before=await marker.boundingBox();
   pixels(before.width,94);pixels(before.height,188);
   const wording=row.locator('.plain-take');
   const position=()=>wording.evaluate(el=>el.getBoundingClientRect().top+window.scrollY);
   const openingY=await position();
   assert.ok(await wording.isVisible(),'item explanation is available while art is pending');
   assert.deepEqual(traffic,['module']);
   releaseModule.resolve();
   const img=figure.locator('img');
   await img.scrollIntoViewIfNeeded();
   await within(requestedImage.promise,'CDN image not requested on mapped open');
   assert.equal(await marker.count(),0);
   const afterModule=await img.boundingBox();
   pixels(before.width,afterModule.width);pixels(before.height,afterModule.height);pixels(openingY,await position());
   assert.deepEqual(traffic,['module','image']);
   const captionLink=caption.getByRole('link',{name:'Open announcement image ↗',exact:true});
   assert.ok(await captionLink.isVisible(),'real source link is visible after module load');
   assert.match(await captionLink.getAttribute('href'),/\/Windripper\.png(?:\?|$)/);
   const captionAfter=await caption.boundingBox();
   pixels(captionBefore.width,captionAfter.width);pixels(captionBefore.height,captionAfter.height);
   releaseImage.resolve();
   await img.evaluate(el=>el.decode());
   pixels(openingY,await position());
   assert.equal(await closeRail.isVisible(),width===1280,'the separate close control is visible only in the desktop rail');
   if(width===1280){
    await closeRail.press('Enter');
    assert.equal(await toggle.evaluate(el=>el===document.activeElement),true,'closing the rail restores focus to the exact trigger');
   }else await toggle.press('Enter');
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   await toggle.press('Enter');
   assert.deepEqual(traffic,['module','image'],'reopen retains its artwork without refetch');
   console.log(`PASS ${engine} ${width}px: art opens at reserved 94×188; 0px text transfer on deferred module/image and no hidden/closed/unmapped art request`);
  }finally{releaseModule.resolve();releaseImage.resolve();await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
