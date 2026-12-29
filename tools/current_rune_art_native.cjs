'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const manifest=require('./current_rune_art_native_manifest.json');
const map=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const ledgerArt=require('../docs/poe2/entry-art.json');
async function run(part,baseArgument){
 const base=new URL('/',baseArgument).href;
 assert.equal(manifest.schema,1);
 assert.deepEqual(manifest.partitions.map(x=>x.length),[50,49,49]);
 const ids=manifest.partitions.flat();
 assert.equal(new Set(ids).size,148);
 assert.deepEqual([...ids].sort(),Object.keys(manifest.rows).sort());
 assert.ok(Number.isInteger(part)&&part>=0&&part<3);
 const selected=manifest.partitions[part];
 const index=await (await fetch(new URL('data/item-catalogue/index.json',base))).json();
 const byId=new Map(index.items.map(row=>[row.id,row]));
 const legacyImage='https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp';
 assert.equal(manifest.legacy_ids.length,60);
 assert.deepEqual(Object.keys(map).filter(k=>map[k].image===legacyImage).sort(),manifest.legacy_ids);
 for(const id of manifest.legacy_ids)assert.deepEqual(map[id].shared_with,manifest.legacy_ids.filter(k=>k!==id),id);
 const allowed=new Map();
 for(const v of Object.values(ledgerArt))allowed.set(v[0],{width:v[1],height:v[2]});
 for(const row of index.items)if(row.thumbnail?.image)allowed.set(row.thumbnail.image,row.thumbnail);
 for(const id of ids){
  const {name,art}=manifest.rows[id],row=byId.get(id);
  assert.deepEqual(map[id],art,id);
  assert.equal(row.kind,'socketable',id);assert.equal(row.slot,'Rune',id);assert.equal(row.variant,'regular',id);
  assert.equal(row.name,name,id);assert.equal(row.historical_identity,undefined,id);assert.equal(row.reviewed_properties,true,id);
  assert.deepEqual(row.thumbnail,{image:art.image,width:108,height:108,badge:art.shared_with.length?'Shared art':''},id);
 }
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await browser.newPage({viewport:{width,height:790},hasTouch:width<600,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  const images=[],details=[],unapproved=[];
  const pageErrors=[];p.on('pageerror',e=>pageErrors.push(e.message));
  await p.route('**/*',async route=>{
   const req=route.request(),url=req.url();
   if(url.startsWith(base)){
    if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(url))details.push(url);
    return route.continue();
   }
   if(allowed.has(url)&&req.resourceType()==='image'){
    images.push([url,req.headers().referer]);
    assert.equal(req.headers().referer,undefined,url);
    const {width:w,height:h}=allowed.get(url);
    return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#dcae61"/></svg>'});
   }
   if(req.resourceType()==='image')unapproved.push(url);return route.abort();
  });
  const loadedArt=async(selector,url)=>{
   const loc=p.locator(selector),{width:w,height:h}=allowed.get(url);
   const expected={selector,url,w,h};
   await loc.waitFor();await loc.scrollIntoViewIfNeeded();
   try{
    await p.waitForFunction(async ({selector,url,w,h})=>{
     const image=document.querySelector(selector);
     const ready=im=>im?.isConnected&&im.getAttribute('src')===url&&im.currentSrc===new URL(url,document.baseURI).href&&im.complete&&im.naturalWidth===w&&im.naturalHeight===h;
     if(!ready(image))return false;
     await new Promise(requestAnimationFrame);
     return ready(image)&&document.querySelector(selector)===image;
    },expected,{timeout:15000});
    await loc.evaluate(async(im,{url,w,h})=>{
     await im.decode();
     if(!im.isConnected||im.getAttribute('src')!==url||im.currentSrc!==new URL(url,document.baseURI).href||!im.complete||im.naturalWidth!==w||im.naturalHeight!==h)
      throw Error('Exact loaded image changed during decode');
    },expected);
   }catch(error){
    console.error('Main-card image readiness/decode',engine,width,expected,
     await p.evaluate(selector=>{const im=document.querySelector(selector);return im&&{connected:im.isConnected,src:im.getAttribute('src'),currentSrc:im.currentSrc,complete:im.complete,w:im.naturalWidth,h:im.naturalHeight}},selector),images);
    throw error;
   }
  };

  const status=p.locator('#page-search-roadmap.active [data-item-status]');
  const query=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
  const version=p.getByRole('combobox',{name:'Version',exact:true});
  const cold=async()=>{
   await p.goto('about:blank');await p.goto(base+'#items');
   await status.filter({hasText:/^(?:Showing 1–25 of )?[1-9]\d* matching items\.$/}).waitFor();
   await p.locator('#page-search-roadmap.active [data-item-list] button[data-item-id]').first().waitFor({state:'attached'});
   await version.selectOption('current');
  };
  let closed=0,expanded=0;
  for(const id of selected){
   if(closed%25===0){const before=details.length;await cold();assert.equal(details.length,before,'cold item list must not fetch details');}
   const {name,art}=manifest.rows[id],before=details.length;
   await query.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});
   await toggle.waitFor();assert.equal(await toggle.getAttribute('data-item-id'),id);
   const selector='#page-search-roadmap.active [data-item-card-art='+JSON.stringify(id)+'] img';
   await loadedArt(selector,art.image);
   assert.equal(await p.locator(selector).getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal((await p.locator(selector).locator('..').getAttribute('data-art-era'))||'',art.shared_with.length?'Shared art':'',id);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
   assert.equal(details.length,before,id+' closed details fanout');
   closed++;
  }
  if(width===390)for(const id of selected){
   if(expanded%15===0){const before=details.length;await cold();assert.equal(details.length,before,'cold item list must not fetch details');}
   const {name,art,proof}=manifest.rows[id],before=details.length;
   await query.fill(name);
   const toggle=p.getByRole('button',{name:'Details for '+name,exact:true});await toggle.waitFor();assert.equal(await toggle.getAttribute('data-item-id'),id);await toggle.press('Enter');
   const panel=p.getByRole('region',{name:name+' item details',exact:true}),figure=panel.locator('figure[data-catalogue-art]');
   await figure.waitFor();await loadedArt('#page-search-roadmap.active [id='+JSON.stringify('item-panel-'+id)+'] figure[data-catalogue-art] img',art.image);
   assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer',id);
   assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),art.source,id);
   assert.equal(await figure.locator('figcaption').innerText(),'Artwork matched to 1.0.1 item · Artwork: Grinding Gear Games · Exact item on PoE2DB',id);
   const historical=panel.locator('[data-item-historical-ranges]');await historical.waitFor();
   assert.equal(await historical.locator('summary').innerText(),'Older socket effects (0.5.5.10)',id);
   assert.match(await historical.textContent(),/These records don’t establish 1\.0 stats or availability\./,id);
   assert.equal(details.length,before+1,id+' only opened exact detail');
   assert.ok(details.at(-1).includes(id.replaceAll(':','--')+'.'),id);
   // Check exact immutable detail witness independently, outside the browser request counter.
   const detail=await(await fetch(details.at(-1))).json();
   assert.deepEqual(detail.current_socketable_art_101,proof,id);
   const {shared_with,...expectedArt}=art;
   assert.deepEqual(detail.nonunique_art,{...expectedArt,...(shared_with.length?{shared_art:true}:{})},id);
   assert.equal(detail.range_observations.historical_build,'0.5.5.10',id);
   assert.equal(detail.range_observations.historical_only_socketable,true,id);
   await query.fill('');expanded++;
  }
  assert.equal(closed,selected.length);assert.equal(expanded,width===390?selected.length:0);
  assert.ok(images.length>0);assert.ok(images.every(([,ref])=>ref===undefined));
  assert.deepEqual(unapproved,[],'no unapproved external artwork requests');
  assert.deepEqual(pageErrors,[]);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('Current exact Rune artwork cohort',JSON.stringify({engine,width,part,selected:selected.length,closed,expanded}));
  await p.close();
 }}finally{await browser.close();}
}
module.exports=run;
