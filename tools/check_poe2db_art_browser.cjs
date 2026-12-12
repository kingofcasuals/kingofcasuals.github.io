const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browserType}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const art=require('../docs/poe2/entry-art.json');
const base=new URL('/',process.argv[2]).href;
const real=process.argv.includes('--real-cdn');
const fixtures=['p100-sk-sys3','p100-sk-19-shockwave-totem','p100-sk-14-infernal-cry','p100-support-review-chain-i','p100-sup-3-brutality-ii','p100-gear-unique-ezomyte-peak','p040-sk-spark','p100-sup-10-eonyr-s-thunder','p100-support-review-fortress-ii','p100-sup-9-acrimony','p100-sup-2-crater','p100-sup-2-bramble-ground','p100-sup-2-caltrops','p100-sup-1','p100-sup-12','p100-sup-12-crazed-minions','p100-support-review-arcane-surge-support','p100-support-review-expanse','p100-support-review-perfection','p100-support-review-poison-spores','p100-sup-7','p100-sup-7-mysticism-i','p100-sup-7-mysticism-ii','p100-sup-9','p100-sup-9-decaying-hex','p100-p1-break-endurance','p100-support-review-frenzied-riposte','p100-gear-weapon-long-quarterstaff','p100-gear-weapon-striking-quarterstaff','p100-gear-weapon-runeforged-dyad-crossbow','p100-gear-weapon-sanctified-staff','p100-gear-weapon-paralysing-staff','p100-gear-weapon-voltfang-talisman','p100-gear-weapon-rending-staff','p100-gear-weapon-blacksteel-tower-shield','p100-gear-weapon-toxic-quiver','p100-uni-3-bloodbarrier','p100-gear-unique-the-knight-errant','p100-gear-unique-surefooted-sigil','p100-gear-unique-cadiro-s-gambit','p100-gear-unique-guiding-palm-of-the-heart','p100-gear-unique-guiding-palm-of-the-mind','p100-gear-unique-immaculate-adherence','p100-gear-unique-the-auspex','p100-checked-hrimnors-hymn-aftershocks','p100-gear-unique-the-belly-of-the-beast','p100-uni-2-ashcaller','p100-uni-2-hiltless','p100-uni-2-siegebreaker','p100-uni-2-winter-s-bite','p100-gear-base-conqueror-plate','p100-gear-base-corvus-mantle','p100-gear-base-enlightened-robe','p100-gear-base-exquisite-vest','p100-gear-base-havoc-raiment','p100-gear-base-heroic-armour','p100-gear-base-revered-vestments','p100-gear-base-death-mask','p100-gear-base-magus-tiara','p100-gear-base-engraved-bracers','p100-gear-base-ornate-gauntlets','p100-gear-base-utility-wraps','p100-sk-7-siege-ballista','p100-sk-8','p100-sk-11','p100-sk-15-herald-of-ash','p100-sk-16','p100-sk-17','p100-sk-19-ice-shot','p100-sk-19-detonating-arrow','p100-sk-19-mountain-s-fury','p100-checked-elemental-weakness','p100-checked-fireball','p100-checked-frost-wall','p100-checked-incinerate','p100-checked-lightning-warp','p100-checked-orb-of-storms','p100-checked-fine-belt','p100-checked-rawhide-belt','p100-checked-linen-belt','p100-gear-unique-tangletongue','p100-gear-unique-melting-maelstrom','p100-gear-unique-the-taming','p100-gear-unique-the-adorned','p100-gear-unique-midnight-braid','p100-gear-unique-pragmatism','p100-gear-unique-venopuncture','p100-gear-unique-irongrasp','p100-gear-unique-fury-of-the-king','p100-gear-unique-sacred-flame','p100-gear-unique-the-ordained','p100-gear-unique-infernoclasp','p100-gear-unique-kingsguard','p100-gear-unique-killjoy','p100-gear-unique-revered-resin','p100-gear-unique-glowswarm','p100-gear-unique-seed-of-cataclysm','p100-gear-unique-zerphi-s-serape','p100-gear-weapon-aegis-quarterstaff','p100-gear-weapon-felled-greatclub','p100-uni-2-fidelio','p100-uni-2-nightwalker'].concat(["p100-gear-unique-strugglescream","p100-gear-unique-splinter-of-lorrata","p100-gear-unique-pandemonius","p100-sup-sys1","p100-sup-sys1-fan-the-flames-i","p100-sup-sys1-living-lightning-i" ,"p100-sup-new-infernal-empowerment"]);
const exactCreditedArtwork={
 'p040-sk-spark':'0.4.0 reveal artwork',
 'p100-gear-unique-the-knight-errant':'0.5.5 artwork',
 'p100-gear-unique-infernoclasp':'0.5.5 artwork (as Infernoclasp)',
 'p100-gear-unique-kingsguard':'0.5.5 artwork (as Kingsguard)',
 'p100-gear-unique-revered-resin':'0.5.5 artwork',
 'p100-gear-unique-strugglescream':'0.5.5 artwork',
 'p100-uni-2-fidelio':'1.0 teaser artwork',
 'p100-uni-2-nightwalker':'1.0 teaser artwork',
 'p100-uni-2-hiltless':'1.0 showcase artwork',
};
const previewId='p100-sup-new-infernal-empowerment';
(async()=>{
 const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)};
 if(real&&process.env.HTTPS_PROXY) options.proxy={server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'};
 const browser=await browserType.launch(options);
 try{
  const c=await browser.newContext({viewport:{width:390,height:850},ignoreHTTPSErrors:real});
  const visits=[],artShards=[],bad=[];
  const allowed=new Map(fixtures.map(id=>[art[id][0],art[id]]));
  await c.route('**/*',async route=>{
   const request=route.request(),url=request.url();
   if(url.startsWith(base)){
    if(new URL(url).pathname.includes('/assets/entry-art.'))artShards.push(url);
    return route.continue();
   }
   if(!allowed.has(url)||request.resourceType()!=='image'){bad.push(url);return route.abort();}
   const [,w,h]=allowed.get(url);
   visits.push({url,headers:request.headers()});
   if(real)return route.continue();
   return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#595"/></svg>`});
  });
  const p=await c.newPage();p.setDefaultTimeout(10000);const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);await p.locator('#page-overview.active').waitFor();
  assert.equal(visits.length,0);assert.equal(artShards.length,0);
  await p.goto(base+'#page=p100');await p.locator('#page-p100.active').waitFor();
  assert.equal(visits.length,0);assert.equal(artShards.length,0);
  for(const id of fixtures){
   const [url,w,h,provenance]=art[id];
   const previous=visits.length;
   const alreadyFetched=visits.some(item=>item.url===url);
   await p.goto(base+'#'+id);
   const row=p.locator('[data-eid="'+id+'"].highlight');
   const image=row.locator('[data-entry-art] img');
   await image.scrollIntoViewIfNeeded();
   await image.evaluate(n=>n.decode());
   assert.equal(await image.getAttribute('src'),url);
   assert.deepEqual(await image.evaluate(n=>[n.naturalWidth,n.naturalHeight]),[w,h]);
   assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer');
   // Rows sharing a proven icon may reuse the browser's decoded image.
   const newRequests=visits.slice(previous);
   if(alreadyFetched)assert.ok(newRequests.length<=1,'shared icon must not duplicate requests');
   else assert.equal(newRequests.length,1,'first use must fetch the selected icon');
   for(const hit of newRequests){
    assert.equal(hit.url,url);
    assert.equal(hit.headers.referer,undefined);
   }
   const credit=row.locator('[data-entry-art] figcaption');
   assert.match(await credit.innerText(),/Artwork: Grinding Gear Games/);
   const label=exactCreditedArtwork[id]||(id===previewId?'1.0 preview artwork':null);
   if(label){
    const name=id===previewId?'Open preview image ↗':id==='p040-sk-spark'?'Open original reveal image ↗':'Open credited image ↗';
    assert.equal((await credit.innerText()).trim(),label+' · Artwork: Grinding Gear Games · '+name,id);
    assert.equal(await credit.getByRole('link').count(),1,id);
    assert.equal(await credit.getByRole('link',{name,exact:true}).getAttribute('href'),url,id);
    if(id===previewId){
     assert.match(url,/^https:\/\/web\.poecdn\.com\/protected\/image\/poe2\/announcements\/conquerors\/items\/InfernalEmpowerment\.png\?/);
    }
   }else if(provenance){
    const source=credit.getByRole('link',{name:'PoE2DB item/skill card ↗',exact:true});
    const href=await source.getAttribute('href');
    assert.equal(href,provenance.card,id);
    if(id==='p100-sk-sys3')assert.equal(href,'https://poe2db.tw/us/Armour_Breaker');
   }else assert.equal(await credit.getByRole('link').count(),0);
   if(provenance)assert.match(await row.locator('.database-version-note').innerText(),/stats may not match this patch/,id);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.equal(bad.filter(u=>/poecdn|cdn\.poe2db/.test(u)).length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS '+engine+' '+fixtures.length+' exact images, proper credits and caveats, no referrer or closed-art requests ('+(real?'real CDN':'controlled asset responses')+')');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
