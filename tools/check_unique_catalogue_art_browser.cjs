const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const input=JSON.parse(fs.readFileSync(new URL('../docs/poe2/data/item-catalogue-unique-art.json','file://'+__filename)));
const fixture=process.env.UNIQUE_ART_BYTE_FIXTURE;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
const sample=Object.entries(input).find(([,art])=>art.version==='0.5.5');
if(!sample)throw Error('No verified historical Unique art in fixture');
const [id,art]=sample;
(async()=>{const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});try{
 for(const width of [390,1920])for(const broken of [false,true]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  let outbound=0;
  await p.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(base))return r.continue();
   if(url!==art.image)return r.abort();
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
  await p.getByText('Showing 1–25 of 195 matching items.').waitFor();
  assert.equal(outbound,0,'Listing must not request Unique artwork');
  await p.goto(base+'#item='+encodeURIComponent(id));
  const panel=p.getByRole('region',{name:/item details/});
  await panel.getByText(/not its 1.0 stats or availability/).waitFor();
  if(broken)await panel.getByText('Exact artwork could not load.').waitFor();
  else {
   const img=panel.locator('img');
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
