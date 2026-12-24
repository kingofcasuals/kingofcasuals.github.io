const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_item_catalogue_exact_art_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href, artwork=require('../docs/poe2/entry-art.json');
const baseArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const approved={bladed:baseArt['base:bladed-spear:regular'].image,liberation:baseArt['socketable:rune-of-liberation:regular'].image,bracers:artwork['p100-gear-base-engraved-bracers'][0],beetlebite:artwork['p100-uni-3-beetlebite'][0],killjoy:artwork['p100-gear-unique-killjoy'][0]};
const authoredUnique=require('../docs/poe2/data/item-catalogue-unique-art.json');
const allowed=new Set([...Object.values(artwork).map(v=>v[0]),...Object.values(baseArt).map(v=>v.image),...Object.values(authoredUnique).map(v=>v.image)]);
const image='<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#124578"/></svg>';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const width of [390,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
 const requests=[],moduleRequests=[],detailRequests=[],unapproved=[];
 p.on('request',r=>{if(r.url().includes('assets/entry-art.'))moduleRequests.push(r.url());if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(r.url()))detailRequests.push(r.url());});
 await p.route('**/*',r=>{
  const u=r.request().url();
  if(u.startsWith(base))return r.continue();
  if(allowed.has(u)&&r.request().resourceType()==='image'){
   assert.equal(r.request().headers().referer,undefined);
   requests.push(u);
   return r.fulfill({status:200,contentType:'image/svg+xml',body:image});
  }
  if(r.request().resourceType()==='image')unapproved.push(u);
  return r.abort();
 });
 await p.goto(base);await p.locator('#page-overview.active').waitFor();
 assert.deepEqual(moduleRequests,[]);assert.deepEqual(requests,[]);
 await p.locator('#home-build-query').fill('Engraved Bracers');await p.locator('#home-build-query').press('Enter');
 await p.locator('#container-global [data-eid=p100-gear-base-engraved-bracers]').waitFor();
 const patchThumb=p.locator('#container-global [data-eid=p100-gear-base-engraved-bracers] [data-entry-card-art] img');
 await p.locator('#container-global [data-eid=p100-gear-base-engraved-bracers]').scrollIntoViewIfNeeded();
 await patchThumb.waitFor();
 const patchLazyProof={selector:'#container-global [data-eid=p100-gear-base-engraved-bracers] [data-entry-card-art] img',url:approved.bracers,w:10,h:10,real:false};
 await p.waitForFunction(async ({selector,url,w,h,real})=>{
  const im=document.querySelector(selector);
  const ready=i=>i?.isConnected&&i.getAttribute('src')===url&&i.currentSrc===new URL(url,document.baseURI).href&&i.complete&&(real?(i.naturalWidth>0&&i.naturalHeight>0):(i.naturalWidth===w&&i.naturalHeight===h));
  if(!ready(im))return false;
  await new Promise(requestAnimationFrame);
  return ready(im)&&document.querySelector(selector)===im;
 },patchLazyProof,{timeout:9000});
 await patchThumb.evaluate(async (im,{url,w,h,real})=>{
  await im.decode();
  if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||!(real?(im.naturalWidth>0&&im.naturalHeight>0):(im.naturalWidth===w&&im.naturalHeight===h)))
   throw Error('Exact closed artwork changed during decode');
 },patchLazyProof);
 assert.equal(await patchThumb.getAttribute('src'),approved.bracers);
 assert.deepEqual(detailRequests,[]);
 await p.getByRole('button',{name:'Item catalogue',exact:true}).click();
 const opener=p.getByRole('button',{name:'Details for Engraved Bracers',exact:true});
 await opener.scrollIntoViewIfNeeded();
 const thumb=opener.locator('..').locator('[data-item-card-art] img');
 await thumb.waitFor();
 const lazyProof={selector:'[data-item-card-art="base:engraved-bracers:regular"] img',url:approved.bracers,w:10,h:10,real:false};
 await p.waitForFunction(async ({selector,url,w,h,real})=>{
  const im=document.querySelector(selector);
  const ready=i=>i?.isConnected&&i.getAttribute('src')===url&&i.currentSrc===new URL(url,document.baseURI).href&&i.complete&&(real?(i.naturalWidth>0&&i.naturalHeight>0):(i.naturalWidth===w&&i.naturalHeight===h));
  if(!ready(im))return false;
  await new Promise(requestAnimationFrame);
  return ready(im)&&document.querySelector(selector)===im;
 },lazyProof,{timeout:9000});
 await thumb.evaluate(async (im,{url,w,h,real})=>{
  await im.decode();
  if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||!(real?(im.naturalWidth>0&&im.naturalHeight>0):(im.naturalWidth===w&&im.naturalHeight===h)))
   throw Error('Exact closed artwork changed during decode');
 },lazyProof);
 assert.equal(await thumb.getAttribute('src'),approved.bracers);
 assert.equal(await opener.getAttribute('aria-expanded'),'false');
 assert.ok(moduleRequests.length>=1);
 assert.deepEqual(detailRequests,[]);
 const typedArmour=new Set(['unique:beetlebite:regular','unique:killjoy:regular']);
 const open=async(name,id)=>{
  if(id)await p.goto(base+'#item='+encodeURIComponent(id));
  else await p.getByRole('button',{name:'Details for '+name,exact:true}).click();
  const panel=p.getByRole('region',{name:name+' item details'});await panel.locator(typedArmour.has(id)?'[data-current-armour-coexist]':'.entry-detail-inner [aria-live="polite"] > dl:not([data-current-base-trait])').waitFor();
  return panel;
 };
 const artIn=async(panel,url,selector='figure[data-entry-art]')=>{
  const figure=panel.locator(selector);
  await figure.locator('img').scrollIntoViewIfNeeded();
  await figure.locator('img').evaluate(img=>img.decode());
  assert.equal(await figure.locator('img').getAttribute('src'),url);
  assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
  return figure;
 };
 const bracers=await open('Engraved Bracers');
 assert.match(await bracers.innerText(),/Required level\s+61/);
 const part=await artIn(bracers,approved.bracers);
 assert.equal(await part.getByRole('link',{name:'PoE2DB item/skill card ↗'}).getAttribute('href'),'https://poe2db.tw/us/Engraved_Bracers');
 const beetle=await open('Beetlebite','unique:beetlebite:regular');await artIn(beetle,approved.beetlebite);
 assert.match(await beetle.innerText(),/Required level\s+16/);
 assert.equal(await beetle.evaluate(n=>getComputedStyle(n).position),width===1920?'fixed':'static');
 for(const [name,id,url,source] of [
  ['Bladed Spear','base:bladed-spear:regular',approved.bladed,'https://poe2db.tw/us/Bladed_Spear'],
  ['Rune of Liberation','socketable:rune-of-liberation:regular',approved.liberation,'https://poe2db.tw/us/Rune_of_Liberation']
 ]){
  const panel=await open(name,id);const figure=await artIn(panel,url,'figure[data-catalogue-art]');
  assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB'}).getAttribute('href'),source);
 }
 await p.goto(base+'#item='+encodeURIComponent('base:ornate-buckler:regular'));
 const ornate=p.getByRole('region',{name:'Ornate Buckler item details',exact:true});
 const gameFiles=ornate.locator('[data-reviewed-properties]');
 const block=gameFiles.locator('dt').getByText('Block Chance',{exact:true});
 await block.waitFor();
 assert.equal(await block.locator('xpath=following-sibling::*[1][self::dd]').innerText(),'20%');
 const links=ornate.locator('[data-item-icon-links]');
 await links.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
 assert.deepEqual(await links.locator('a').allTextContents(),['77 Dex ↗','91 Dex ↗']);
 assert.equal(await ornate.locator('[data-item-card-reference]').getAttribute('href'),'https://poe2db.tw/us/Ornate_Buckler');
 assert.equal(await p.getByRole('button',{name:'Details for Ornate Buckler',exact:true}).locator('..').locator('[data-item-card-art]').count(),0);
 assert.equal(await ornate.locator('figure[data-entry-art],figure[data-catalogue-art],.item-catalogue-art img').count(),0);
 const killjoy=await open('Killjoy','unique:killjoy:regular');await artIn(killjoy,approved.killjoy);
 assert.match(await killjoy.innerText(),/Required level\s+45/);
 for(const url of Object.values(approved))assert.ok(requests.includes(url),url+' requested');
 assert.deepEqual(unapproved,[]);
 // A successful image may stay decoded in a same-document navigation even
 // when Playwright routing disables HTTP cache. A fresh context exercises
 // the real decode-error path without reusing the warmed exact image.
 const failureContext=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  const failure=await failureContext.newPage();failure.setDefaultTimeout(9000);
  let corruptRequests=0;
  await failureContext.route('**/*',route=>{
   const u=route.request().url();
   if(u.startsWith(base))return route.continue();
   if(u===approved.beetlebite){
    corruptRequests++;
    return route.fulfill({status:200,contentType:'image/svg+xml',headers:{'cache-control':'no-store'},body:'invalid image bytes'});
   }
   return route.abort();
  });
  await failure.goto(base+'#item='+encodeURIComponent('unique:beetlebite:regular'));
  const broken=failure.getByRole('region',{name:'Beetlebite item details'});
  await broken.locator('[data-current-armour-coexist]').waitFor();
  await broken.scrollIntoViewIfNeeded();
  await broken.getByText('Exact artwork could not load.',{exact:true}).waitFor();
  assert.ok(corruptRequests>=1,'broken artwork case must actually exercise the exact network fixture');
  assert.equal(await broken.locator('figure[data-entry-art]').isVisible(),false);
  assert.match(await broken.innerText(),/Required level\s+16/);
  assert.ok(await failure.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await failureContext.close();}
 console.log('PASS',width,'approved GGG + credited PoE2DB exact main-card and Details artwork, no detail shard before open; exact text survives missing/shared and decode failure');
 await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
