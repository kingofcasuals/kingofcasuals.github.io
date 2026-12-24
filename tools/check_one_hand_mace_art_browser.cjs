'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const site=new URL('/',process.argv[2]).href;
const linked=['Wooden Club','Kalguuran Forgehammer','Lumen Mace','Execratus Hammer','Torment Club'];
const controls={'Smithing Hammer':'1HMace02','Flanged Mace':'1HMace03'};
const artBase='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Basetypes/';
const source=name=>'https://poe2db.tw/us/'+name.replaceAll(' ','_');
const slug=name=>name.toLowerCase().replaceAll(' ','-');
const authored=require('../docs/poe2/entry-art.json');
const approved=new Set(Object.values(authored).map(v=>v[0]));
const controlURLs=new Set(Object.values(controls).map(stem=>artBase+stem+'.webp'));
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const promotedURLs=new Map(linked.map(n=>{const a=exactArt['base:'+slug(n)+':regular'];return [a.image,a]}));

(async()=>{
 const index=await fetch(new URL('data/item-catalogue/index.json',site));assert.ok(index.ok);
 for(const {thumbnail:t} of (await index.json()).items){if(t?.image)approved.add(t.image);else if(t?.entry_id&&authored[t.entry_id])approved.add(authored[t.entry_id][0]);}
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),remote=[],controlRequests=new Set();
  page.setDefaultTimeout(10000);
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(site))return route.continue();
   const valid=route.request().resourceType()==='image'&&route.request().headers().referer===undefined;
   if(!valid||(!approved.has(url)&&!controlURLs.has(url)))remote.push(url);
   if(valid&&controlURLs.has(url)){controlRequests.add(url);return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="212" height="316"><rect width="212" height="316"/></svg>'});}
   const art=promotedURLs.get(url);
   if(valid&&approved.has(url)&&art)return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
   return route.abort();
  });
  const go=async hash=>{if(engine==='webkit')await page.goto('about:blank');await page.goto(site+hash);};
  for(const [i,name] of linked.entries()){
   await go('#item='+encodeURIComponent('base:'+slug(name)+':regular'));
   const panel=page.getByRole('region',{name:name+' item details',exact:true});
   const id='base:'+slug(name)+':regular',art=exactArt[id],fig=panel.locator('figure[data-catalogue-art]');
   const img=fig.locator('img'),link=fig.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
   await fig.waitFor();await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
   assert.equal(await link.getAttribute('href'),source(name));
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
   assert.equal(await panel.locator('a[href="'+source(name)+'"]').count(),i<2?2:1,name);
   if(i<2)assert.equal(await panel.locator('[data-reviewed-properties] h4 a').getAttribute('href'),source(name),name);
   assert.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
   assert.equal(await img.getAttribute('src'),art.image,name);
   assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer',name);
   assert.equal(await panel.locator('[data-item-icon-links]').count(),0);
   assert.equal(await panel.locator('.item-catalogue-art img,iframe').count(),1);
   // Direct-item Details may scroll its large picture ahead of the background
   // card's lazy IntersectionObserver. Check the actual closed card in view.
   const toggle=page.locator('[data-item-id='+JSON.stringify(id)+']');
   assert.equal(await toggle.count(),1,id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'true',id);
   await toggle.press('Enter');
   await page.locator('[data-item-id='+JSON.stringify(id)+'][aria-expanded="false"]').waitFor();
   const slot=page.locator('[data-item-card-art='+JSON.stringify(id)+']');
   assert.equal(await slot.count(),1,id);
   await slot.scrollIntoViewIfNeeded();
   const thumb=slot.locator('img');await thumb.waitFor({state:'visible'});await thumb.evaluate(i=>i.decode());
   assert.equal(await thumb.getAttribute('src'),art.image,id);
   assert.equal(await thumb.getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await thumb.evaluate(i=>i.naturalWidth+'x'+i.naturalHeight),art.width+'x'+art.height,id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
  }
  assert.deepEqual(remote,[],'the corrected cards do not fetch replacement artwork');
  for(const name of ['Torment Club','Execratus Hammer']){
   const id='p100-gear-weapon-'+slug(name);
   await go('#'+id);
   const row=page.locator('[data-eid="'+id+'"]').filter({visible:true});
   await row.locator('[data-verified-artwork-credit]').waitFor();
   assert.equal(await row.locator('[data-verified-artwork-credit]').innerText(),'Artwork: Grinding Gear Games');
   assert.equal(await row.locator('.entity-refs a[href="'+source(name)+'"]').count(),1);
   assert.match(await row.locator('.entity-refs a[href="'+source(name)+'"]').innerText(),/artwork on PoE2DB/);
   assert.equal(await row.locator('[data-entry-art] img,[data-entry-card-art]').count(),0);
  }
  assert.deepEqual(remote,[],'the corrected patch entries do not fetch replacement artwork');
  for(const [name,stem] of Object.entries(controls)){
   await go('#item='+encodeURIComponent('base:'+slug(name)+':regular'));
   const panel=page.getByRole('region',{name:name+' item details',exact:true});
   const figure=panel.locator('.item-catalogue-art figure');
   await figure.waitFor();
   const img=figure.locator('img');await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
   assert.equal(await img.getAttribute('src'),artBase+stem+'.webp');
   assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
   assert.equal(await figure.getByRole('link').getAttribute('href'),source(name));
  }
  assert.deepEqual(remote,[]);assert.deepEqual([...controlRequests].sort(),[...controlURLs].sort());
  await page.close();
  console.log('PASS',engine,width,'five exact current mace links, two corrected patch cards, two preserved inline controls');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
