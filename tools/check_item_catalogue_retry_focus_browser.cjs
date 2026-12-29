const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browserType}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_item_catalogue_retry_focus_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
(async()=>{const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
try{for(const width of [390,1920])for(const keyboard of [true,false]){
 const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 let index=0,detail=0;
 const pause=()=>{let resume;const wait=new Promise(r=>{resume=r;});return {resume,wait};};
 const indexHold=pause(),detailHold=pause();
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(!url.startsWith(base))return route.abort();
  if(/^data\/item-catalogue\/index\.[a-f0-9]{64}\.json$/.test(url.slice(base.length))){
   if(++index===1)return process.env.STALE_CATALOGUE_INDEX
    ? route.fulfill({status:200,path:process.env.STALE_CATALOGUE_INDEX,contentType:'application/json'})
    : route.fulfill({status:503,body:'Test index interruption'});
   await indexHold.wait;
  }
  if(url.startsWith(base+'data/item-catalogue/unique--beetlebite--regular.')){
   if(++detail===1)return route.fulfill({status:503,body:'Test detail interruption'});
   await detailHold.wait;
  }
  return route.continue();
 });
 const anchored=async(anchor)=>{
  if(keyboard)await page.waitForFunction(selector=>document.activeElement===document.querySelector(selector),anchor);
  else assert.equal(await page.evaluate(selector=>document.activeElement===document.querySelector(selector),anchor),false,'pointer Retry must not force focus onto the status/region');
 };
 const invoke=loc=>keyboard?loc.press('Enter'):loc.click();
 try {
  await page.goto(base+'#items');
  const retryIndex=page.getByRole('button',{name:'Retry item catalogue',exact:true});
  await retryIndex.waitFor();await invoke(retryIndex);
  const status='[data-item-status]';
  await page.locator(status).getByText('Loading catalogue…',{exact:true}).waitFor();
  await anchored(status);
  indexHold.resume();
  // Index recovery is complete before a user search moves focus. Beetlebite
  // is an exact detail fixture, not a guarantee about page-one ordering.
  await page.locator('[data-item-list]').getByRole('button',{name:/^Details for /}).first().waitFor();
  await anchored(status);
  await page.getByRole('combobox',{name:'Search item catalogue',exact:true}).fill('Beetlebite');
  const item=page.getByRole('button',{name:'Details for Beetlebite',exact:true});
  await item.waitFor();
  await invoke(item);
  const region=page.getByRole('region',{name:'Beetlebite item details'});
  assert.equal(await region.evaluate(x=>getComputedStyle(x).position),width===1920?'fixed':'static');
  const retry=region.getByRole('button',{name:'Retry item details',exact:true});
  await retry.waitFor();await invoke(retry);
  await region.getByText('Loading item details…',{exact:true}).waitFor();
  const regionSelector='[data-item-list] [role="region"]';
  await anchored(regionSelector);
  detailHold.resume();
  const baseItem=region.locator('dl > dt:text-is("Base item") + dd');
  await baseItem.waitFor();
  const itemName=await baseItem.evaluate(node=>[...node.childNodes]
   .filter(child=>child.nodeType===Node.TEXT_NODE).map(child=>child.textContent).join('').trim());
  assert.equal(itemName,'Threaded Shoes','recovered exact base item, not historical comparison prose');
  await anchored(regionSelector);
  assert.equal(index,2);assert.equal(detail,2);
  console.log('PASS',engine,width,keyboard?'keyboard':'pointer','index and exact Beetlebite recover without focus jumping');
 } finally {indexHold.resume();detailHold.resume();await page.close();}
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
