'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
// Isolate this expanded-art suite; the separate main-card suite covers thumbnails.
async function isolateExpandedArtwork(page){
 await page.addInitScript(()=>{
  // Keep the real card layout and reserved footprint, but isolate the
  // expanded image's request lifecycle from the independent thumbnail.
  const observe=IntersectionObserver.prototype.observe;
  IntersectionObserver.prototype.observe=function(el){
   if(el.matches('[data-entry-card-art],[data-item-card-art],[data-standard-item-image-reference][data-standard-parent-id]'))return;
   return observe.call(this,el);
  };
 });
}
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const props=require('../docs/poe2/data/item-properties-1.0.json');
const inline=['base:grasping-ring:regular','base:absent-amulet:regular','base:corona-amulet:regular','base:lament-amulet:regular','base:portent-amulet:regular','base:ruby-ring:regular','base:lazuli-ring:regular','base:sapphire-ring:regular','base:topaz-ring:regular','base:amethyst-ring:regular','base:emerald-ring:regular','base:pearl-ring:regular','base:prismatic-ring:regular','base:gold-ring:regular','base:unset-ring:regular','base:crimson-amulet:regular','base:azure-amulet:regular','base:amber-amulet:regular','base:jade-amulet:regular','base:lapis-amulet:regular','base:lunar-amulet:regular','base:stellar-amulet:regular','base:solar-amulet:regular','base:gold-amulet:regular','base:pearlescent-amulet:regular'];
const forged=['cold-skill-levels','increased-maximum-runic-ward','maximum-cold-resistance'].map(x=>'base:veridical-chain-'+x+':runemastered');
// The two 1.0.1 amulets now have exact artwork and independent native facts.
const enriched={
 'base:enriched-crimson-amulet:regular':['Enriched Crimson Amulet','https://vaal.tools/items/amulet_enriched_crimson_amulet/','Regenerates 1.5–3% of maximum Life every second.'],
 'base:enriched-bloodstone-amulet:regular':['Enriched Bloodstone Amulet','https://vaal.tools/items/amulet_enriched_bloodstone_amulet/','5–7% increased maximum Life.']
};
const enrichedArt={
 'base:enriched-crimson-amulet:regular':'https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet1.webp',
 'base:enriched-bloodstone-amulet:regular':'https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet2.webp'
};
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
for(const [id,[name]] of Object.entries(enriched)){
 assert.deepEqual(exactArt[id],{height:108,image:enrichedArt[id],shared_with:[],source:'https://poe2db.tw/us/'+name.replaceAll(' ','_'),version:'1.0.1',width:108},id);
}
inline.push(...Object.keys(enriched));
for(const [id,[name]] of Object.entries(enriched)){
 const r=seeds[id];
 assert.deepEqual([r.name,r.kind,r.slot,r.variant,r.change_evidence],[name,'base','Amulet','regular','documented_change']);
 assert.equal(r.item_card_reference,undefined,id);
}
const rows=Object.entries(seeds).filter(([id,r])=>r.kind==='base'&&r.variant==='regular'&&
 ['Amulet','Ring'].includes(r.slot)&&!r.identity_evidence&&!inline.includes(id));
assert.equal(rows.filter(([,r])=>r.slot==='Ring').length,15);
assert.equal(rows.filter(([,r])=>r.slot==='Amulet').length,9);
const newCurrentArt={"base:biostatic-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Tul.webp","source":"https://poe2db.tw/us/Biostatic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"base:bloodstone-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","source":"https://poe2db.tw/us/Bloodstone_Amulet","version":"1.0.1","width":108,"height":108,"shared_with":["base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"]},"base:breach-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/BreachRing.webp","source":"https://poe2db.tw/us/Breach_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:refined-breach-ring:regular"]},"base:distorted-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/DistortedAmulet.webp","source":"https://poe2db.tw/us/Distorted_Amulet","version":"1.0.1","width":108,"height":108,"shared_with":[]},"base:dusk-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet1.webp","source":"https://poe2db.tw/us/Dusk_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:gloam-amulet:regular"]},"base:dusk-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing1.webp","source":"https://poe2db.tw/us/Dusk_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"base:gloam-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet1.webp","source":"https://poe2db.tw/us/Gloam_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:dusk-amulet:regular"]},"base:gloam-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing2.webp","source":"https://poe2db.tw/us/Gloam_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"base:iron-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Iron_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-cold-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]},"base:kinetic-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_UulNetol.webp","source":"https://poe2db.tw/us/Kinetic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"base:mnemonic-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Esh.webp","source":"https://poe2db.tw/us/Mnemonic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"base:oneiric-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Chayula.webp","source":"https://poe2db.tw/us/Oneiric_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"base:penumbra-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet2.webp","source":"https://poe2db.tw/us/Penumbra_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:tenebrous-amulet:regular"]},"base:penumbra-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing3.webp","source":"https://poe2db.tw/us/Penumbra_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"base:refined-breach-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/BreachRing.webp","source":"https://poe2db.tw/us/Refined_Breach_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:breach-ring:regular"]},"base:scarlet-pendant:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","source":"https://poe2db.tw/us/Scarlet_Pendant","version":"1.0.1","width":108,"height":108,"shared_with":["base:bloodstone-amulet:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"]},"base:tenebrous-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet2.webp","source":"https://poe2db.tw/us/Tenebrous_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:penumbra-amulet:regular"]},"base:tenebrous-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing4.webp","source":"https://poe2db.tw/us/Tenebrous_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"base:twisted-amulet:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/TwistedAmulet.webp","source":"https://poe2db.tw/us/Twisted_Amulet","version":"1.0.1","width":108,"height":108,"shared_with":[]},"base:two-stone-ring-cold-and-lightning-resistance:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Two-Stone_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:iron-ring:regular","base:two-stone-ring-fire-and-cold-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]},"base:two-stone-ring-fire-and-cold-resistance:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Two-Stone_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:iron-ring:regular","base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]},"base:two-stone-ring-fire-and-lightning-resistance:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Two-Stone_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:iron-ring:regular","base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-cold-resistance:regular"]},"base:veridical-chain:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","source":"https://poe2db.tw/us/Veridical_Chain","version":"1.0.1","width":108,"height":108,"shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered"]},"base:vitalic-ring:regular":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Xoph.webp","source":"https://poe2db.tw/us/Vitalic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]}};
assert.deepEqual(rows.map(([id])=>id).sort(),Object.keys(newCurrentArt).sort());
// Exact standard-parent refs legitimately share the generic browse page with the
// three forged Veridical Chain variants. Their closed-image lifecycle is tested
// separately; this fixture still requires ONLY the exact expanded image traffic.
const adjacentStandardRefs=[
 ['unique:vestige-of-darkness:runemastered','unique:vestige-of-darkness:regular','https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/CrownOfTheWendigo.webp','https://poe2db.tw/us/Vestige_of_Darkness'],
 ['unique:vis-mortis:runemastered','unique:vis-mortis:regular','https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/VisMortis.webp','https://poe2db.tw/us/Vis_Mortis'],
 ['unique:visage-of-ayah:runemastered','unique:visage-of-ayah:regular','https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/VisageOfAyah.webp','https://poe2db.tw/us/Visage_of_Ayah']
];
const currentStandardProof=require('./standard_upgrade_art_reference_101_current.json');
for(const [id,parent,image,source] of adjacentStandardRefs){
 const witness=currentStandardProof.find(x=>x.parent===parent&&x.references.some(r=>r.id===id));
 assert.ok(witness,id);assert.deepEqual([witness.image,witness.source,witness.version],[image,source,'1.0.1'],id);
}
const witnesses=new Set(['base:scarlet-pendant:regular','base:dusk-amulet:regular',
 'base:veridical-chain:regular','base:two-stone-ring-fire-and-cold-resistance:regular']);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await isolateExpandedArtwork(p);
 p.setDefaultTimeout(12000);
   const offsite=[],offsiteReferrers=[];
   await p.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base))return r.continue();
    offsite.push(url);
    if(r.request().headers().referer)offsiteReferrers.push(url);
    return r.abort();
   });
   async function open(id){
    // Fresh document in WebKit: its same-document navigation can race a late panel render.
    if(engine==='webkit')await p.goto('about:blank');
    await p.goto(base+'#item='+encodeURIComponent(id));
    return p.locator('[id="item-panel-'+id+'"]');
   }
   for(const [id,r] of rows.filter(([id])=>width===390||witnesses.has(id))){
    const name=r.name+(r.archive_variant_qualifier?' ('+r.archive_variant_qualifier+')':'');
    const detail=await open(id);
    assert.deepEqual(exactArt[id],newCurrentArt[id],id);
    await detail.getByText(/Exact artwork could not load.*Artwork matched to 1.0.1 item.*Artwork: Grinding Gear Games/).waitFor();
    const link=detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    assert.equal(await detail.locator('[data-item-icon-links]').count(),0,id);
    assert.equal(await detail.getAttribute('aria-label'),name+' item details',id);
    const href='https://poe2db.tw/us/'+r.name.replaceAll(' ','_');
    assert.equal(await link.getAttribute('href'),href,id);
    assert.equal(await detail.locator('a[href="'+href+'"]').count(),1,id);
    assert.equal(await link.getAttribute('target'),'_blank',id);
    assert.equal(await detail.locator('img').count(),0,id);
    if(id==='base:scarlet-pendant:regular')assert.equal(await detail.locator('[data-item-card-reference]').count(),0,id);
    const route=(props[id]||[]).find(([label])=>label==='How to get it');
    const acquisition=detail.locator('[data-item-acquisition]');
    assert.equal(await acquisition.count(),route?1:0,id);
    if(route){
     assert.equal(await acquisition.innerText(),route[1]+' PoE2DB ↗',id);
     assert.equal(await acquisition.getByRole('link').getAttribute('href'),route[2],id);
     assert.notEqual(route[2],href,id);
    }
   }
   if(width===390){
    for(const id of forged){
     const detail=await open(id);
     await detail.locator('[data-reviewed-properties]').waitFor();
     await detail.getByText(/Exact artwork could not load.*Artwork matched to 1.0.1 item.*Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Runemastered_Veridical_Chain',id);
     assert.equal(await detail.locator('a[href="https://poe2db.tw/us/Runemastered_Veridical_Chain"]').count(),1,id);
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0,id);
     assert.equal(await detail.locator('a[href="https://poe2db.tw/us/Veridical_Chain"]').count(),0,id);
     for(const [refId,parent] of adjacentStandardRefs){
      const toggle=p.locator('button[data-item-id='+JSON.stringify(refId)+']');await toggle.waitFor();
      assert.equal(await toggle.getAttribute('aria-expanded'),'false',refId);
      const card=toggle.locator('xpath=ancestor::article[1]');
      const ref=card.locator('[data-standard-item-image-reference='+JSON.stringify(refId)+']');
      assert.equal(await ref.getAttribute('data-standard-parent-id'),parent,refId);
      assert.equal(await card.locator('[data-standard-item-image-label='+JSON.stringify(refId)+']').innerText(),'Standard item image · 1.0.1',refId);
      assert.equal(await card.locator('[data-item-card-art]').count(),0,refId);
      assert.equal(await ref.locator('img').count(),0,refId+' closed reference deliberately isolated from expanded traffic');
     }
    }
   }
   const currentExpected=rows.filter(([id])=>width===390||witnesses.has(id)).map(([id])=>newCurrentArt[id].image);
   if(width===390)currentExpected.push(...Array(3).fill('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp'));
   assert.deepEqual([...offsite].sort(),currentExpected.sort(),width+' exact current accessory and variant image requests');
   offsite.length=0;
   {
    for(const id of width===390?inline:['base:grasping-ring:regular',...Object.keys(enriched)]){
     const detail=await open(id);
     await detail.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/).waitFor();
     assert.equal(await detail.locator('[data-item-icon-links]').count(),0,id);
     if(id in enriched){
      const [name,url,line]=enriched[id],native=detail.locator('[data-item-current-native101]');
      await native.waitFor();
      assert.equal(await native.count(),1,id);
      assert.equal(await detail.getAttribute('aria-label'),name+' item details',id);
      assert.equal(await native.getByText(line,{exact:true}).count(),1,id);
      assert.equal(await native.getByRole('link',{name:'Vaal Tools · 1.0.1 base data ↗',exact:true}).getAttribute('href'),url,id);
      assert.equal(await detail.locator('[data-item-acquisition]').count(),0,id);
      const exact=detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
      assert.equal(await exact.getAttribute('href'),exactArt[id].source,id);
      assert.equal(await exact.getAttribute('target'),'_blank',id);
     }
     if(id.endsWith('-ring:regular')){
      const exact=detail.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
      assert.equal(await exact.getAttribute('href'),'https://poe2db.tw/us/'+seeds[id].name.replaceAll(' ','_'));
      assert.equal(await exact.getAttribute('target'),'_blank');
      if(id==='base:grasping-ring:regular'){
       const source='https://poe2db.tw/us/Grasping_Ring',stats=detail.locator('[data-reviewed-properties]');
       assert.equal(await stats.locator('a[href="'+source+'"]').count(),1,'one independent implicit source');
       assert.equal(await detail.locator('a[href="'+source+'"]').count(),2,'one implicit source and one artwork link');
       const route=props[id].find(([label])=>label==='How to get it');
       const acquisition=detail.locator('[data-item-acquisition]');
       assert.equal(await acquisition.count(),1);
       assert.equal(await acquisition.innerText(),route[1]+' PoE2DB ↗');
       assert.equal(await acquisition.getByRole('link').getAttribute('href'),route[2]);
       assert.notEqual(route[2],source);
      }
     }
    }
    assert.equal(offsite.length,width===390?27:3);
    assert.deepEqual([...offsite].sort(),(width===390?[...['Absent','Corona','Lament','Portent','Crimson','Azure','Amber','Jade','Lapis','Lunar','Stellar','Solar','Gold','Pearlescent'].map(name=>
     'https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/'+name+'Amulet.webp'),'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/RubyRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/AmethystRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/EmeraldRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/GoldRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/LazuliRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/PearlRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/PrismaticRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/SapphireRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/TopazRing.webp','https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/UnsetRing.webp']:[]).concat('https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Formless.webp',...Object.values(enrichedArt)).sort());
    assert.deepEqual(offsiteReferrers,[],'expanded inline art must not send a referrer');
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,width===390?'24 exact regular jewellery artwork fallbacks, 3 exact current Runemastered artwork fallbacks, 27 inline including two current amulet facts, acquisitions unchanged':'4 exact current regular jewellery artwork fallbacks, Grasping and two current amulet artwork fallbacks');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
