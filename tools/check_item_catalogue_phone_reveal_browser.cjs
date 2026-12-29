'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Redemption','unique:redemption:regular'],['Original Sin','unique:original-sin:regular'],
 ['Rathpith Globe','unique:rathpith-globe:regular'],['Darkray Vectors','unique:darkray-vectors:regular']
];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
const state=opener=>opener.evaluate(el=>{
 const profile=document.getElementById(el.getAttribute('aria-controls'));
 const body=profile?.querySelector('[aria-live]');
 const heading=body?.querySelector('h4');
 const shape=node=>{
  if(!node)return null;
  const r=node.getBoundingClientRect();
  return {top:r.top,bottom:r.bottom,hit:node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
 };
 const lead=heading?[...heading.parentElement.children].slice([...heading.parentElement.children].indexOf(heading)+1)
  .find(node=>/^(DL|UL|DETAILS)$/.test(node.tagName)):null;
 const fact=lead?.tagName==='UL'?lead.children[lead.matches('[data-item-weapon-implicit]')&&lead.children.length>1?1:0]:
  lead?.tagName==='DL'?lead.querySelector('dd'):lead?.querySelector('summary');
 const edge=Math.max(0,...Array.from(document.querySelectorAll('.mobile-bar,.top-chrome'))
  .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 return {y:scrollY,edge,limit:window.visualViewport?.height||innerHeight,focus:document.activeElement===el,open:el.getAttribute('aria-expanded')==='true',
  opener:shape(el),title:shape(heading),fact:shape(fact),calls:[...window.explicitScrolls]};
});
async function register(page){
 await page.addInitScript(()=>{
  window.explicitScrolls=[];
  const scroll=window.scrollBy.bind(window);
  window.scrollBy=function(options,...rest){
   window.explicitScrolls.push(typeof options==='object'?options.top:rest[0]);
   return scroll(options,...rest);
  };
 });
}
async function openCatalogue(page,name,touch){
 await page.goto(base+'#items');
 const query=page.getByRole('combobox',{name:'Search item catalogue',exact:true});
 await query.focus();await page.keyboard.insertText(name);
 const opener=page.getByRole('button',{name:'Details for '+name,exact:true});
 await opener.waitFor();
 if(touch)await opener.scrollIntoViewIfNeeded();
 else{
  for(let i=0;i<10&&!await opener.evaluate(n=>n===document.activeElement);i++)await page.keyboard.press('Tab');
  assert.equal(await opener.evaluate(n=>n===document.activeElement),true);
 }
 return {query,opener};
}
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height,touch] of [[320,568,false],[390,844,false],[390,844,true],[1920,1080,false]]){
   for(const [name,id] of cases){
    const page=await browser.newPage({viewport:{width,height},isMobile:width<600&&engine!=='firefox',hasTouch:width<600,reducedMotion:'reduce'});
    try{
     await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
     await register(page);
     const {query,opener}=await openCatalogue(page,name,touch),before=await state(opener);
     if(touch)await opener.tap();else await page.keyboard.press('Enter');
     const region=page.getByRole('region',{name:name+' item details',exact:true});
     await region.locator('h4').first().waitFor();
     await page.waitForFunction(()=>{
      const art=document.querySelector('.item-catalogue-open .item-catalogue-art');
      return !art||art.nextElementSibling?.getAttribute('aria-live')!=='polite'||!art.hasAttribute('data-item-art-pending');
     });
     await settle(page);
     const after=await state(opener);
     assert.ok(after.focus&&after.open&&after.opener.hit,JSON.stringify(after));
     assert.ok(after.title.hit&&(!after.fact||after.fact.hit),JSON.stringify(after));
     const calls=after.calls.slice(before.calls.length);
     assert.ok(calls.length<=1,JSON.stringify(calls));
     if(width<600){
      const applied=calls[0]||0;
      const bodyBottom=Math.max(after.title.bottom,after.fact?.bottom||0);
      const movement=Math.ceil(Math.max(0,bodyBottom+applied-after.limit+8));
      // A single move reveals the minimum slice of useful content, never aligns it to the top.
      assert.ok(Math.abs(applied-movement)<=1,JSON.stringify({before,after,applied,movement}));
      assert.ok(after.opener.top>=after.edge-.5&&after.opener.bottom<=after.limit+.5);
      assert.ok(bodyBottom<=after.limit+.5,JSON.stringify(after));
     }else assert.deepEqual(calls,[]);
     await page.goBack();await opener.waitFor();await settle(page);
     const back=await state(opener);
     assert.ok(back.focus&&!back.open&&Math.abs(back.y-before.y)<=1,JSON.stringify({before,back}));
     assert.equal(await query.inputValue(),name);
     assert.equal(new URL(page.url()).hash,'#items');
     assert.deepEqual(back.calls,after.calls,'Back must not own a new explicit reveal');
     await page.goForward();await region.locator('h4').first().waitFor();await settle(page);
     const forward=await state(opener);
     assert.equal(new URL(page.url()).hash,'#item='+encodeURIComponent(id));
     assert.ok(forward.focus&&forward.open);
     assert.deepEqual(forward.calls,after.calls,'Forward must not own a new explicit reveal');
     console.log('PASS',engine,width,touch?'touch':'keyboard',name,'scroll',calls[0]||0);
    }finally{await page.close();}
   }
  }
  const page=await browser.newPage({viewport:{width:320,height:568},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  try{
   let unblock,intercept;
   const started=new Promise(resolve=>intercept=resolve),held=new Promise(resolve=>unblock=resolve);
   await page.route('**/*',async route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    if(url.includes('/unique--redemption--regular.')){intercept();await held;}
    await route.continue();
   });
   await register(page);
   const {opener}=await openCatalogue(page,'Redemption',false);
   await page.keyboard.press('Enter');await started;
   await page.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:redemption:regular'&&document.activeElement.getAttribute('aria-expanded')==='true');
   const atOpen=await page.evaluate(()=>scrollY);
   if(engine==='webkit')await page.keyboard.press('PageDown'); // Mobile WebKit has no wheel API.
   else{
    await page.mouse.move(160,360);
    await page.mouse.wheel(0,180);
   }
   await page.waitForFunction(y=>scrollY>y+20,atOpen);
   unblock();
   await page.getByRole('region',{name:'Redemption item details',exact:true}).getByText('Cannot load or fire Ammunition',{exact:true}).waitFor();
   await settle(page);
   assert.deepEqual((await state(opener)).calls,[],'A newer user scroll cancels the pending reveal');
   console.log('PASS',engine,'trusted scrolling cancels delayed details reveal');
  }finally{await page.close();}
  const scope=await browser.newPage({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  try{
   await scope.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await register(scope);
   await scope.goto(base+'#items');
   await scope.getByRole('button',{name:'1.0 loot-filter changes',exact:true}).tap();
   await scope.waitForURL('**/#filter-records');
   await scope.getByRole('button',{name:'Item catalogue',exact:true}).tap();
   await scope.waitForURL('**/#items');
   await scope.getByRole('combobox',{name:'Search item catalogue',exact:true}).tap();
   await settle(scope);
   assert.deepEqual(await scope.evaluate(()=>window.explicitScrolls),[],'Unrelated scope and input taps never arm the reveal');
   console.log('PASS',engine,'unrelated scope/input taps never reveal');
  }finally{await scope.close();}
  for(const mode of ['slow success','bounded timeout']){
   const cover=await browser.newPage({viewport:{width:320,height:568},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'});
   try{
    let unblock,intercept;
    let exactArtRequests=0;
    const seen=new Promise(resolve=>intercept=resolve),pending=new Promise(resolve=>unblock=resolve);
    const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X+8S8AAAAASUVORK5CYII=','base64');
    await cover.route('**/*',async route=>{
     const url=route.request().url();
     if(url==='https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/DarkrayVectors.webp'){
      exactArtRequests++;intercept();await pending;return route.fulfill({status:200,contentType:'image/png',body:pixel});
     }
     return url.startsWith(base)?route.continue():route.abort();
    });
    await cover.addInitScript(()=>{
     const observe=IntersectionObserver.prototype.observe;
     IntersectionObserver.prototype.observe=function(el){
      if(el.dataset.itemCardArt==='unique:darkray-vectors:regular'||
         el.dataset.standardItemImageReference==='unique:darkray-vectors:runemastered'&&
         el.dataset.standardParentId==='unique:darkray-vectors:regular')return;
      return observe.call(this,el);
     };
    }); // Isolate expanded-art timing; separate main-card fixture covers the thumbnail.
    await register(cover);
    const {opener}=await openCatalogue(cover,'Darkray Vectors',false);
    const reference=cover.locator('[data-standard-item-image-reference="unique:darkray-vectors:runemastered"]');
    assert.equal(await reference.getAttribute('data-standard-parent-id'),'unique:darkray-vectors:regular');
    assert.equal(await reference.locator('img').count(),0);
    assert.equal(await cover.locator('[data-standard-item-image-label="unique:darkray-vectors:runemastered"]').innerText(),'Standard item image · 1.0.1');
    assert.equal(exactArtRequests,0,'closed standard/regular thumbnails cannot trigger the expanded-art timing probe');
    await cover.keyboard.press('Enter');
    await seen;
    const panel=cover.getByRole('region',{name:'Darkray Vectors item details',exact:true});
    await panel.locator('.item-catalogue-art[data-item-art-pending]').waitFor();
    await settle(cover);
    assert.deepEqual((await state(opener)).calls,[],'The optional image placeholder cannot drive a reveal');
    if(mode==='bounded timeout')await cover.waitForTimeout(1700);
    unblock();
    await panel.locator('img').waitFor();
    await cover.waitForFunction(()=>!document.querySelector('.item-catalogue-open [data-item-art-pending]'));
    await settle(cover);
    const after=await state(opener);
    assert.ok(after.focus&&after.opener.hit);
    assert.equal(exactArtRequests,1,'only the native opened Details image drives this probe');
    if(mode==='slow success'){
     assert.equal(after.calls.length,1,JSON.stringify(after));
     assert.ok(after.title.hit&&after.fact.hit&&after.fact.bottom<=after.limit+.5,JSON.stringify(after));
    }else assert.deepEqual(after.calls,[],'A later optional image cannot trigger an expired reveal');
    console.log('PASS',engine,mode,'settled artwork geometry and one-shot bound');
   }finally{await cover.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
