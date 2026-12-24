'use strict';
const assert=require('node:assert/strict');
const pins=require('./standard_upgrade_art_reference_101.json');
const ledgerArt=require('../docs/poe2/entry-art.json');
module.exports=async(browser,base)=>{
 const index=await (await fetch(new URL('data/item-catalogue/index.json',base))).json(),byId=new Map(index.items.map(r=>[r.id,r]));
 assert.equal(Object.keys(pins).length,29);
 assert.equal(index.items.filter(r=>r.named_upgrade_of).length,305);
 assert.equal(index.items.filter(r=>r.named_upgrade_of&&r.thumbnail).length,0,'no exact upgrade art invented');
 const approved=new Map();
 for(const x of Object.values(ledgerArt))approved.set(x[0],{width:x[1],height:x[2]});
 for(const r of index.items)if(r.thumbnail?.image)approved.set(r.thumbnail.image,r.thumbnail);
 for(const [id,x] of Object.entries(pins)){
  const r=byId.get(id),p=byId.get(x.parent);
  assert.equal(r.named_upgrade_of,p.id,id);assert.equal(r.detail.sha256,x.upgrade_sha,id);assert.equal(p.detail.sha256,x.parent_sha,id);
  assert.equal(p.thumbnail.image,x.image,id);
 }
 const neg=['unique:caged-mammoth:runemastered','unique:ab-aeterno:runemastered','unique:abyssus:runemastered','unique:agnar:runemastered','unique:ashrend:runemastered','unique:snakebite:regular','base:spined-bracers:regular','base:sturdy-crossbow:runeforged','unique:demigod-s-virtue:regular'];
 for(const width of [320,1920]){
  const p=await browser.newPage({viewport:{width,height:790},reducedMotion:'reduce'});
  try{
   const errors=[],details=[],traffic=[],unexpectedArt=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',async route=>{
    const req=route.request(),u=req.url();
    if(u.startsWith(base)){if(/\/data\/item-catalogue\/(?!index\.)[^/]+\.[a-f0-9]{64}\.json$/.test(u))details.push(u);return route.continue();}
    if(approved.has(u)&&req.resourceType()==='image'){traffic.push(u);assert.equal(req.headers().referer,undefined,u);const {width:w,height:h}=approved.get(u);
     return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#dcae61"/></svg>'});}
    if(req.resourceType()==='image'&&/^https:\/\/(?:cdn\.poe2db\.tw|web\.poecdn\.com)\//.test(u))unexpectedArt.push(u);
    return route.abort();
   });
   await p.goto(base+'#items');
   const query=p.getByRole('textbox',{name:'Search item catalogue',exact:true});
   for(const [id,x] of Object.entries(pins)){
    const name=(x.variant==='runeforged'?'Runeforged ':'Runemastered ')+x.name;
    const before=details.length;await query.fill(name);
    const toggle=p.locator('button[data-item-id='+JSON.stringify(id)+']');await toggle.waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
    const card=toggle.locator('xpath=ancestor::article[1]'),ref=card.locator('[data-standard-item-image-reference='+JSON.stringify(id)+']'),label=card.locator('[data-standard-item-image-label='+JSON.stringify(id)+']');
    assert.equal(await ref.getAttribute('data-standard-parent-id'),x.parent,id);
    assert.equal(await label.innerText(),'Standard item image · '+x.version,id);
    assert.ok(await label.isVisible(),id);assert.equal(await card.locator('[data-item-card-art]').count(),0,id);
    await ref.scrollIntoViewIfNeeded();
    const im=ref.locator('img');await im.waitFor();
    await im.evaluate(async e=>{await e.decode();});assert.equal(await im.getAttribute('src'),x.image,id);assert.equal(await im.getAttribute('referrerpolicy'),'no-referrer',id);
    assert.deepEqual(await im.evaluate(e=>[e.naturalWidth,e.naturalHeight]),[x.width,x.height],id);
    assert.ok(traffic.includes(x.image),id);assert.equal(details.length,before,id+' closed reference must not fetch parent details');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }
   // Representative exact cold routes preserve recipe outcomes and scoped standard source.
   for(const id of ['unique:snakebite:runemastered','unique:gatecrasher:runeforged','unique:hrimnor-s-hymn:runeforged','unique:hrimnor-s-hymn:runemastered']){
    const x=pins[id];await p.goto('about:blank');await p.goto(base+'#item='+encodeURIComponent(id));
    const section=p.locator('[data-current-named-upgrade]');await section.waitFor();
    assert.deepEqual(await section.locator('[data-outcome-id]').evaluateAll(xs=>xs.map(e=>e.dataset.outcomeId)),x.outcomes,id);
    const note=section.locator('[data-standard-item-image-details='+JSON.stringify(id)+']');assert.equal(await note.count(),1,id);
    assert.match(await note.innerText(),/^Standard item image:/);assert.ok((await note.innerText()).includes(x.name+' · '+x.version+' · Artwork: Grinding Gear Games.'),id);
    assert.equal(await note.getByRole('link',{name:'PoE2DB · standard item artwork source ↗',exact:true}).getAttribute('href'),x.source,id);
    assert.equal(await section.getByRole('link',{name:'Standard '+x.name+' →',exact:true}).getAttribute('href'),'#item='+encodeURIComponent(x.parent),id);
    assert.equal(await section.locator('figure[data-catalogue-art]').count(),0,id);
   }
   for(const id of neg){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const toggle=p.locator('button[data-item-id='+JSON.stringify(id)+']');await toggle.waitFor();
    const card=toggle.locator('xpath=ancestor::article[1]');
    assert.equal(await card.locator('[data-standard-item-image-reference],[data-standard-item-image-label]').count(),0,id);
    await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
    assert.equal(await card.locator('[data-standard-item-image-details]').count(),0,id);
   }
   assert.deepEqual(unexpectedArt,[]);assert.deepEqual(errors,[]);
  }finally{await p.close();}
 }
};
