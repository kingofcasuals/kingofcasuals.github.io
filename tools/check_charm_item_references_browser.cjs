'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const authoredArt=require('../docs/poe2/entry-art.json');
const charmArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const mappedNames=new Set(['Amethyst Charm','Cleansing Charm','Antidote Charm','Dousing Charm','Golden Charm','Grounding Charm','Ruby Charm','Sapphire Charm','Silver Charm','Staunching Charm','Stone Charm','Thawing Charm','Topaz Charm']);
async function approvedThumbnails(){
 const r=await fetch(new URL('data/item-catalogue/index.json',base));assert.ok(r.ok);
 const index=await r.json();
 return {allowed:new Set(index.items.flatMap(({thumbnail:t})=>t?.image?[t.image]:t?.entry_id&&authoredArt[t.entry_id]?[authoredArt[t.entry_id][0]]:[])),byId:new Map(index.items.map(row=>[row.id,row]))};
}
const thumbnailRequest=(r,allowed)=>r.resourceType()==='image'&&r.headers().referer===undefined&&allowed.has(r.url());
const expected=require('../docs/poe2/data/item-consumable-charge-observations-1.0.0.2.json').items;
const expectedCharms=Object.entries(expected).filter(([id])=>id.startsWith('charm:'));
assert.equal(expectedCharms.length,13);
const equip={"Amethyst Charm":40,"Antidote Charm":24,"Cleansing Charm":40,"Dousing Charm":32,"Golden Charm":50,"Grounding Charm":32,"Ruby Charm":5,"Sapphire Charm":5,"Silver Charm":10,"Staunching Charm":18,"Stone Charm":8,"Thawing Charm":12,"Topaz Charm":5};
(async()=>{
 const {allowed,byId}=await approvedThumbnails();
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   const attempts=[],approvedAttempts=[];
   await p.route('**/*',r=>{
     if(r.request().url().startsWith(base))return r.continue();
     if(!thumbnailRequest(r.request(),allowed))attempts.push(r.request().url());
     else approvedAttempts.push(r.request().url());
     return r.abort();
   });
   for(const [id,{name,charges_max,charges_per_use}] of expectedCharms){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const detail=p.getByRole('region',{name:name+' item details',exact:true});
    const href='https://poe2db.tw/us/'+name.replaceAll(' ','_');
    const thumb=p.locator('[data-item-card-art='+JSON.stringify(id)+']');
    const linkOnly=detail.locator('[data-item-icon-links]');
    let link;
    if(mappedNames.has(name)){
     const shared=name==='Amethyst Charm'||name==='Cleansing Charm';
     const image='https://cdn.poe2db.tw/image/Art/2DItems/Charms/Basetypes/'+(shared?'AmethystCharm':name.replaceAll(' ',''))+'.webp';
     const peers=shared?[name==='Amethyst Charm'?'charm:cleansing-charm:regular':'charm:amethyst-charm:regular']:[];
     assert.deepEqual(charmArt[id],{height:108,width:108,image,source:href,version:'1.0.0',shared_with:peers},id);
     assert.deepEqual(byId.get(id).thumbnail,{image,width:108,height:108,badge:shared?'Shared art':''},id);
     const fallback=detail.locator('.item-catalogue-art');
     await fallback.getByText(/Exact artwork could not load.*Artwork: Grinding Gear Games/).waitFor();
     assert.equal((await fallback.innerText()).includes('Shared base artwork'),shared,id);
     assert.ok(approvedAttempts.includes(image),id+' exact artwork request was exercised');
     assert.equal(await linkOnly.count(),0,id);
     await thumb.waitFor({state:'attached'});
     link=fallback.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
    }else throw Error('Unreviewed Charm identity: '+id);
    assert.equal(await link.count(),1,id);
    assert.equal(await link.getAttribute('href'),href,id);
    assert.equal(await detail.locator('a[href="'+href+'"]').count(),1,id);
    assert.equal(await detail.locator('[data-reviewed-properties] a[href="'+href+'"]').count(),0,id+' exact source is already credited on the artwork');
    assert.equal(await detail.locator('img,iframe').count(),0,id);
    assert.equal(await link.getAttribute('target'),'_blank',id);
    assert.deepEqual(await detail.locator('[data-item-charge-observation] dd').allTextContents(),
     [String(charges_max),String(charges_per_use)]);
    for(const label of ['While active','Trigger','Base duration']){
     assert.equal(await detail.locator('[data-reviewed-properties] dt').getByText(label,{exact:true}).count(),1);
    }
    const facts=detail.locator('[data-reviewed-properties]');
    await facts.getByRole('heading',{name:'1.0 item references',exact:true}).waitFor();
    const level=facts.locator('dt').getByText('Required level',{exact:true});
    assert.equal(await level.count(),1);
    assert.equal(await level.evaluate(el=>el.nextElementSibling.textContent),String(equip[name]));
    assert.equal(await detail.locator('dt').getByText(/^(Drop level)$/i).count(),0);
   }
   assert.deepEqual(attempts,[]);
   await p.goto(base+'#item='+encodeURIComponent('unique:headhunter:regular'));
   const unique=p.getByRole('region',{name:'Headhunter item details',exact:true});
   await unique.locator('[data-current-unique-patch] > summary').press('Enter');
   await unique.getByText(/^Corrupting Headhunter/).waitFor();
   assert.equal(await unique.getByText(/^A Divine Orb can apply the new, lower rolls to older copies\./).count(),1);
   assert.equal(await unique.locator('[data-item-card-reference]').count(),0);
   assert.deepEqual(attempts,[]);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'13 exact mapped Charm artwork fallbacks including reciprocal Amethyst/Cleansing, exact equip levels and artwork credit, current charges and effects, no unapproved remote fetch, unchanged Headhunter');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
