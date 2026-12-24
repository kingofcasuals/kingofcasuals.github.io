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
   if(el.matches('[data-entry-card-art],[data-item-card-art]'))return;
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
    const detail=await open(id),art=detail.locator('[data-item-icon-links]');
    const link=art.getByRole('link',{name:name+' artwork on PoE2DB',exact:true});
    await art.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await detail.getAttribute('aria-label'),name+' item details',id);
    const href='https://poe2db.tw/us/'+r.name.replaceAll(' ','_');
    assert.equal(await link.getAttribute('href'),href,id);
    assert.equal(await detail.locator('a[href="'+href+'"]').count(),1,id);
    assert.equal(await link.getAttribute('target'),'_blank',id);
    assert.equal(await detail.locator('img').count(),0,id);
    if(id==='base:scarlet-pendant:regular')assert.equal(await link.getAttribute('data-item-card-reference'),'',id);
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
    }
   }
   assert.deepEqual(offsite,width===390?Array(3).fill('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp'):[],width+' only exact current variant image requests');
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
   console.log('PASS',engine,width,width===390?'24 exact regular jewellery links, 3 exact current Runemastered artwork fallbacks, 27 inline including two current amulet facts, acquisitions unchanged':'4 held regular jewellery links, Grasping and two current amulet artwork fallbacks');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
