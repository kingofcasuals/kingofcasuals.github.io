const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const input=JSON.parse(fs.readFileSync(new URL('../docs/poe2/data/item-catalogue-unique-art.json','file://'+__filename)));
const fixture=process.env.UNIQUE_ART_BYTE_FIXTURE;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
const id='unique:silks-of-veneration:regular',art=input[id];
assert.equal(art?.version,'0.5.5','Exact archive artwork fixture');
(async()=>{const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});try{
 for(const width of [390,1920])for(const broken of [false,true]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  // Measure expanded-art loading independently of the main-card thumbnail.
  // Preserve its real reserved layout; the main-card fixture checks its own request.
  await p.addInitScript(()=>{
   const observe=IntersectionObserver.prototype.observe;
   IntersectionObserver.prototype.observe=function(el){
    if(el.matches('[data-entry-card-art],[data-item-card-art],[data-standard-item-image-reference][data-standard-parent-id]'))return;
    return observe.call(this,el);
   };
  });
  let outbound=0;
  await p.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(base))return r.continue();
   if(url!==art.image)return r.abort();
   assert.equal(r.request().resourceType(),'image');
   assert.equal(r.request().headers().referer,undefined);
   ++outbound;
   if(broken)return r.fulfill({status:503,body:'simulated source outage'});
   if(fixture)return r.fulfill({path:fixture,contentType:'image/webp'});
   return r.fulfill({status:200,body:png,contentType:'image/png'});
  });
  await p.goto(base);
  assert.equal(outbound,0,'Home must not request Unique artwork');
  await p.goto(base+'#items');
  const evidence=p.getByRole('combobox',{name:'Version'});
  await evidence.selectOption('historic');
  await p.getByText('Showing 1–25 of 26 matching items.',{exact:true}).waitFor();
  const historicalRows=p.locator('#item-catalogue-list button[data-item-id]');
  assert.equal(await historicalRows.count(),25);
  assert.deepEqual(await historicalRows.evaluateAll(rows=>rows.slice(3,6).map(e=>e.dataset.itemId)),
   ['currency:crimson-copper:regular','currency:crimson-leather:regular','currency:crimson-silver:regular']);
  for(const former of await historicalRows.evaluateAll(rows=>rows.slice(3,6).map(e=>({
   meta:e.closest('article').querySelector('.item-result-meta').innerText,
   art:e.closest('article').querySelectorAll('[data-item-card-art],[data-currency-guide-illustration]').length
  })))){
   assert.equal(former.meta,'Currency · Stackable Currency · Older version');
   assert.equal(former.art,0);
  }
  assert.equal(outbound,0,'Listing must not request Unique artwork');
  await p.goto(base+'#item='+encodeURIComponent(id));
  const panel=p.getByRole('region',{name:'Silks of Veneration item details',exact:true});
  await panel.locator('[data-current-silks-regular]').waitFor();
  await panel.getByText(/^0\.5\.5 reference\.$/).waitFor();
  if(broken){
   const quiet=panel.locator('.item-catalogue-art').getByText(/0\.5\.5 artwork · .*Grinding Gear Games/);
   await quiet.waitFor();
   assert.equal(await quiet.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),art.source);
   assert.equal(await panel.locator('.item-catalogue-art img').count(),0);
   assert.equal(await panel.getByText('Exact artwork could not load.',{exact:false}).count(),0);
  }
  else {
   const img=panel.locator('.item-catalogue-art img');
   await img.waitFor();
   await img.evaluate(x=>x.decode());
   assert.equal(await img.evaluate(x=>x.naturalWidth),fixture?art.width:1);
   assert.equal(await panel.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),art.source);
   await panel.getByText(/0.5.5 artwork · .*Grinding Gear Games/).waitFor();
  }
  assert.equal(outbound,1);
  await p.close();
  console.log('PASS',width,broken?'exact artwork fallback':'lazy exact historical artwork and credits');
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
