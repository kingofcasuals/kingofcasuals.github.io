'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const authoredArt=require('../docs/poe2/entry-art.json');
async function approvedThumbnails(){
 const r=await fetch(new URL('data/item-catalogue/index.json',base));assert.ok(r.ok);
 const index=await r.json();
 return new Set(index.items.flatMap(({thumbnail:t})=>t?.image?[t.image]:t?.entry_id&&authoredArt[t.entry_id]?[authoredArt[t.entry_id][0]]:[]));
}
const thumbnailRequest=(r,allowed)=>r.resourceType()==='image'&&r.headers().referer===undefined&&allowed.has(r.url());
const refs=require('../docs/poe2/data/item-base-references-1.0.json');
const {items}=require('../docs/poe2/data/item-catalogue-1.0.0.json');
const cases=Object.entries(refs).filter(([,r])=>(['Boots','Bow'].includes(r.slot)&&r.equip_attributes)||r.slot==='Talisman'&&r.level&&!r.range&&r.url.startsWith('https://poe2db.tw/us/Talismans#:~:text='));
assert.deepEqual(Object.fromEntries(['Boots','Bow','Talisman'].map(slot=>[slot,cases.filter(([,r])=>r.slot===slot).length])),{Boots:63,Bow:15,Talisman:17});
assert.equal(cases.reduce((n,[,x])=>n+1+Object.keys(x.equip_attributes||{}).length,0),205);
const sample=new Set(['base:wrapped-sandals:regular','base:warmonger-bow:regular','base:wildwood-talisman:regular']);
(async()=>{
 const allowed=await approvedThumbnails();
 for(const width of [320,390,1920]){
  // Isolate native renderer/loader lifetime across viewport cases. The prior WebKit
  // run passed 320/390 then reported allocator corruption in the 1920 context.
  const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
  try{
   const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});page.setDefaultTimeout(14000);
   let activeId='catalogue';
   page.on('pageerror',e=>console.error('equip pageerror',width,activeId,page.url(),e.stack||e.message));
   page.on('crash',()=>console.error('equip page crash',width,activeId,page.url()));
   page.on('requestfailed',r=>{if(r.url().startsWith(base))console.error('equip local request failed',width,activeId,r.url(),r.failure());});
   const outside=[];
   await page.route('**/*',r=>{const q=r.request();if(q.url().startsWith(base))return r.continue();if(!thumbnailRequest(q,allowed))outside.push(q.url());return r.abort();});
   await page.goto(base+'#items');
   // The catalogue view is lazy. Do not interrupt its first local view/index
   // request with a fragment change before it has rendered the matching count.
   // Native WebKit can otherwise cancel the view load and fail inside libsoup.
   const initialStatus=page.locator('#page-search-roadmap.active [data-item-status]');
   await initialStatus.filter({hasText:/^(?:Showing 1–25 of )?[1-9]\d* matching items\.$/}).waitFor();
   await page.locator('#page-search-roadmap.active [data-item-list] button[data-item-id]').first().waitFor({state:'attached'});
   assert.equal(new URL(page.url()).hash,'#items','initial catalogue route is ready before exact item links');
   const detail=name=>page.getByRole('region',{name:name+' item details',exact:true});
   const selected=width===390?cases:cases.filter(([id])=>sample.has(id));
   for(const [id,profile] of selected){
    activeId=id;
    const {name}=items[id];
    await page.goto(base+'#item='+encodeURIComponent(id));
    const pane=detail(name),section=pane.locator('[data-base-reference]').filter({hasText:'Requires level '});
    const attrs=['Strength','Dexterity','Intelligence'].flatMap(k=>profile.equip_attributes?.[k]?[profile.equip_attributes[k]+' '+k]:[]);
    await section.waitFor();
    assert.equal(await section.innerText(),['Requires level '+profile.level,...attrs,'PoE2DB ↗'].join(' · '),id);
    const ref=section.getByRole('link',{name:'PoE2DB ↗',exact:true});
    assert.equal(await ref.getAttribute('href'),profile.url);
    assert.equal(await ref.getAttribute('target'),'_blank');
    assert.equal(await pane.locator('a[href="'+profile.url+'"]').count(),1,id);
    assert.equal(await pane.locator('dt:text-is("Required level")').count(),0,id);
    assert.equal(await ref.evaluate(a=>a.rel.includes('noopener')),true,id);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow at '+width);
   }
   await page.goto(base+'#item='+encodeURIComponent('base:ornate-buckler:regular'));
   const ornate=detail('Ornate Buckler'),proof=ornate.locator('[data-base-reference]');
   await proof.waitFor();
   assert.match(await proof.innerText(),/124 Evasion: level 54 · 148 Evasion: level 65/);
   assert.equal(await proof.count(),1);
   assert.equal(await ornate.locator('dt:text-is("Required level")').count(),0);
   assert.equal(await page.locator('[data-item-card-art="base:ornate-buckler:regular"]').count(),0);
   assert.equal(await ornate.locator('img,iframe').count(),0);
   for(const id of ['base:skulking-mask:regular','base:crude-bow:regular']){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const pane=detail(items[id].name);
    await pane.locator('[data-reviewed-properties]').waitFor();
    const requirement=pane.locator('[data-base-reference]').filter({hasText:'Requires level'});
    if(id==='base:skulking-mask:regular'){
     await requirement.waitFor();
     assert.equal(await requirement.count(),1,id);
     assert.equal(await requirement.innerText(),'Requires level 51 · 40 Dexterity · 40 Intelligence · PoE2DB ↗',id);
     assert.equal(await requirement.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Helmets#:~:text=Skulking%20Mask',id);
    }else assert.equal(await requirement.count(),0,id);
    if(id==='base:skulking-mask:regular'){
     // Exact artwork is now mapped; the request fence still blocks its image.
     assert.equal(await page.locator('[data-item-card-art='+JSON.stringify(id)+']').count(),1,id);
     await pane.getByText(/Exact artwork could not load\. Shared base artwork · Exact item on PoE2DB · Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await pane.locator('.item-catalogue-art').getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Skulking_Mask');
    }else{
     // Crude Bow now has independently verified normal art; the request fence still blocks expanded art.
     assert.equal(await page.locator('[data-item-card-art='+JSON.stringify(id)+']').count(),1,id);
     await pane.getByText(/Exact artwork could not load\. Shared base artwork · Exact item on PoE2DB · Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await pane.locator('.item-catalogue-art').getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Crude_Bow');
    }
    assert.equal(await pane.locator('img,iframe').count(),0,id);
   }
   assert.deepEqual(outside,[]);
   console.log('PASS',engine,width,selected.length,'equip cards with exact source links; existing Ornate Buckler pair and held/starter controls');
   await page.close();
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
