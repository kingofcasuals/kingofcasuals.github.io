'use strict';
const assert=require('node:assert/strict');
const pins=require('./standard_upgrade_art_reference_101.json');
const ledgerArt=require('../docs/poe2/entry-art.json');
const currentProof=require('./standard_upgrade_art_reference_101_current.json');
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
 const currentPins=Object.create(null);
 for(const p of currentProof)for(const f of p.references)currentPins[f.id]={...p,...f};
 assert.equal(currentProof.length,249);assert.equal(Object.keys(currentPins).length,259);
 const allPins={...pins,...currentPins};
 assert.equal(Object.keys(allPins).length,288);
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const product=fs.readFileSync(path.join(__dirname,'../docs/poe2/item-catalogue.mjs'),'utf8');
 const start=product.indexOf(' const standardUpgradeArtPins='),end=product.indexOf('\nfunction renderNamedUpgrade(',start);
 assert.ok(start>=0&&end>start);
 const guard=vm.runInNewContext(product.slice(start,end)+'\nstandardUpgradeArtReference;', {index:index.items});
 for(const r of index.items)assert.equal(Boolean(guard(r)),Object.hasOwn(allPins,r.id),r.id);
 const hold=index.items.filter(r=>r.named_upgrade_of&&!allPins[r.id]);assert.equal(hold.length,17);
 for(const [id,x] of Object.entries(currentPins)){
  const r=byId.get(id),p=byId.get(x.parent);
  assert.equal(r.detail.sha256,x.upgrade_sha,id);assert.equal(p.detail.sha256,x.parent_sha,id);
  assert.equal(guard(r).pin.version,'1.0.1',id);
  assert.equal(guard(r).pin.image,x.image,id);
  assert.equal(x.db_image.alpha_sha,x.vaal_image.alpha_sha,id);
  if(['unique:quill-rain:runeforged','unique:skysliver:runeforged'].includes(id)){assert.match(x.raw_named_page_sha256,/^[a-f0-9]{64}$/,id);for(const y of [x.db_image,x.vaal_image])for(const key of ['byte_sha','rgba_sha','alpha_sha'])assert.match(y[key],/^[a-f0-9]{64}$/,id);}
  if(x.mode==='approved_ggg_ledger_standalone'){
   assert.deepEqual(x.db_image.dim,x.vaal_image.dim,id);assert.deepEqual(x.ggg_image.dim,[x.width,x.height],id);
   assert.match(x.raw_named_page_sha256,/^[a-f0-9]{64}$/);for(const y of [x.db_image,x.vaal_image,x.ggg_image])for(const key of ['byte_sha','rgba_sha','alpha_sha'])assert.match(y[key],/^[a-f0-9]{64}$/,id);assert.equal(x.source,x.image,id);
   assert.equal(x.db_image_url,'https://cdn.poe2db.tw/image/Art/'+x.ggg_art_path+'.webp',id);
  }else{assert.deepEqual(x.db_image.dim,[x.width,x.height],id);assert.deepEqual(x.vaal_image.dim,[x.width,x.height],id);}
  assert.equal(guard({...r,thumbnail:{image:x.image}}),null,id);
  assert.equal(guard({...r,detail:{...r.detail,sha256:'0'.repeat(64)}}),null,id);
  assert.equal(guard({...r,named_upgrade_of:'wrong-parent'}),null,id);
  if(['approved_ledger_standalone','approved_ggg_ledger_standalone'].includes(x.mode)){
   assert.deepEqual(p.thumbnail,{entry_id:x.ledger_entry},id);
   assert.deepEqual(ledgerArt[x.ledger_entry].slice(0,3),[x.image,x.width,x.height],id);
   approved.set(x.image,{width:x.width,height:x.height});
  }else{
   assert.deepEqual(p.thumbnail,{image:x.image,width:x.width,height:x.height,badge:'0.5.5 art'},id);
   assert.equal(x.legacyArt.pixels_sha256,x.db_image.rgba_sha,id);
  }
 }
 const neg=['unique:caged-mammoth:runemastered','unique:abyssus:runemastered','unique:agnar:runemastered','unique:snakebite:regular','base:spined-bracers:regular','base:sturdy-crossbow:runeforged','unique:demigod-s-virtue:regular'];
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
   const query=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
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
   const freshIds=width===320?[
    'unique:ab-aeterno:runemastered','unique:ashrend:runemastered','unique:the-sentry:runeforged',
    'unique:double-vision:runeforged','unique:idle-hands:runemastered','unique:bloodbarrier:runemastered','unique:chainsting:runeforged','unique:darkray-vectors:runemastered',
    'unique:doedre-s-tenure:runemastered','unique:foxshade:runemastered','unique:nightfall:runemastered','unique:quill-rain:runeforged'
   ]:[
    'unique:ab-aeterno:runemastered','unique:ashrend:runemastered','unique:the-sentry:runemastered',
    'unique:double-vision:runemastered','unique:tangletongue:runeforged','unique:decree-of-loyalty:runemastered','unique:carrion-call:runemastered',
    'unique:vestige-of-darkness:runemastered','unique:vis-mortis:runemastered','unique:visage-of-ayah:runemastered',
    'unique:rathpith-globe:runemastered','unique:redflare-conduit:runemastered','unique:runeseeker-s-call:runemastered','unique:skysliver:runeforged'
   ];
   for(const id of freshIds){
    const x=currentPins[id];assert.ok(x,id);
    const before=details.length,name=(x.variant==='runeforged'?'Runeforged ':'Runemastered ')+x.name;
    await query.fill(name);
    const toggle=p.locator('button[data-item-id='+JSON.stringify(id)+']');await toggle.waitFor();
    const card=toggle.locator('xpath=ancestor::article[1]'),ref=card.locator('[data-standard-item-image-reference='+JSON.stringify(id)+']'),label=card.locator('[data-standard-item-image-label='+JSON.stringify(id)+']');
    assert.equal(await toggle.getAttribute('aria-expanded'),'false',id);
    assert.equal(await ref.getAttribute('data-standard-parent-id'),x.parent,id);
    assert.equal(await label.innerText(),'Standard item image · 1.0.1',id);assert.ok(await label.isVisible(),id);
    assert.equal(await card.locator('[data-item-card-art]').count(),0,id);
    await ref.scrollIntoViewIfNeeded();
    // The thumbnail can be remounted by lazy artwork scheduling; wait for one stable decoded node.
    const selector='[data-standard-item-image-reference='+JSON.stringify(id)+'] img';
    await p.waitForFunction(({selector,x})=>new Promise(resolve=>requestAnimationFrame(()=>{
     const n=document.querySelector(selector);
     if(!n||!n.complete||n.naturalWidth!==x.width||n.naturalHeight!==x.height||n.currentSrc!==x.image)return resolve(false);
     requestAnimationFrame(()=>resolve(n===document.querySelector(selector)&&n.complete&&n.currentSrc===x.image&&n.naturalWidth===x.width&&n.naturalHeight===x.height));
    })),{selector,x});
    const im=ref.locator('img');assert.equal(await im.getAttribute('src'),x.image,id);
    await im.evaluate(async e=>{await e.decode();});
    assert.equal(await im.getAttribute('referrerpolicy'),'no-referrer',id);
    assert.deepEqual(await im.evaluate(e=>[e.naturalWidth,e.naturalHeight]),[x.width,x.height],id);
    assert.ok(traffic.includes(x.image),id);assert.equal(details.length,before,id);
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
   for(const id of ['unique:ab-aeterno:runemastered','unique:ashrend:runemastered',width===320?'unique:the-sentry:runeforged':'unique:the-sentry:runemastered',width===320?'unique:chainsting:runeforged':'unique:carrion-call:runemastered',...(width===320?['unique:doedre-s-tenure:runemastered','unique:foxshade:runemastered','unique:nightfall:runemastered','unique:quill-rain:runeforged']:['unique:rathpith-globe:runemastered','unique:redflare-conduit:runemastered','unique:runeseeker-s-call:runemastered','unique:skysliver:runeforged'])]){
    const x=currentPins[id];await p.goto('about:blank');await p.goto(base+'#item='+encodeURIComponent(id));
    const section=p.locator('[data-current-named-upgrade]');await section.waitFor();
    assert.deepEqual(await section.locator('[data-outcome-id]').evaluateAll(xs=>xs.map(e=>e.dataset.outcomeId)),x.outcomes,id);
    const note=section.locator('[data-standard-item-image-details='+JSON.stringify(id)+']');assert.equal(await note.count(),1,id);
    assert.ok((await note.innerText()).includes(x.name+' · 1.0.1 · Artwork: Grinding Gear Games.'),id);
    assert.equal(await note.getByRole('link',{name:x.mode==='approved_ggg_ledger_standalone'?'GGG · standard item artwork source ↗':'PoE2DB · standard item artwork source ↗',exact:true}).getAttribute('href'),x.source,id);
    assert.equal(await note.getByRole('link',{name:'Vaal Tools · current standard item ↗',exact:true}).getAttribute('href'),x.vaal_source,id);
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
