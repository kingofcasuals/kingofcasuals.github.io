const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
if(!process.argv[2])throw Error('Usage: node tools/check_artwork_provenance_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
// This suite measures Details art in isolation. A visible main-card thumbnail
// can fetch the very same URL first; the separate main-card suite tests that path.
async function isolateExpandedArtwork(context){
 await context.addInitScript(()=>{
  // Keep the real card layout and reserved footprint, but isolate the
  // expanded image's request lifecycle from the independent thumbnail.
  const observe=IntersectionObserver.prototype.observe;
  IntersectionObserver.prototype.observe=function(el){
   if(el.matches('[data-entry-card-art],[data-item-card-art],[data-standard-item-image-reference][data-standard-parent-id]'))return;
   return observe.call(this,el);
  };
 });
}
const E=require('../docs/poe2/entry-art.json'),N=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const U=require('../docs/poe2/data/item-catalogue-unique-art.json');
const editions={conquerors:['1.0 announcement artwork','Open announcement image'],'the-third-edict':['0.3.0 reveal artwork','Open original reveal image'],'the-last-druids':['0.4.0 reveal artwork','Open original reveal image']};
const revealRows=Object.entries(E).flatMap(([id,[url]])=>{
 const m=/^https:\/\/web\.poecdn\.com\/protected\/image\/poe2\/announcements\/(conquerors|the-third-edict|the-last-druids)\/items\//.exec(url);
 return m&&!(m[1]==='conquerors'&&/^p100-(sk|sup)-new-/.test(id))?[[id,...editions[m[1]]]]:[];
});
a.deepEqual(Object.fromEntries(Object.values(editions).map(([label])=>[label,revealRows.filter(x=>x[1]===label).length])),{'1.0 announcement artwork':19,'0.3.0 reveal artwork':14,'0.4.0 reveal artwork':2});
const ledger=[
 ...revealRows,
 ['p100-gear-unique-infernoclasp','0.5.5 artwork (as Infernoclasp)','Open credited image'],
 ['p100-gear-unique-blood-price','0.5.5 artwork','Open credited image'],
 ['p100-uni-2-fidelio','1.0 teaser artwork','Open credited image'],
 ['p100-uni-2-nightwalker','1.0 teaser artwork','Open credited image'],
 ['p100-uni-2-hiltless','1.0 showcase artwork','Open credited image'],
 ['p100-sk-new-blade-plunge','1.0 preview artwork','Open preview image'],
 ['p100-sup-new-infernal-empowerment','1.0 preview artwork','Open preview image'],
 ['p100-sup-new-glorious-carnage','Artwork from the exact support card','PoE2DB item/skill card'],
 ['p100-uni-2-ashcaller','Artwork: Grinding Gear Games','PoE2DB item/skill card']
];
const catalogue=[
 ['currency:bloodvial-of-eldra:regular','Bloodvial of Eldra','1.0 announcement artwork',false],
 ['currency:crimson-iron:regular','Crimson Iron','1.0 announcement artwork',true],
 ['base:aegis-quarterstaff:regular','Aegis Quarterstaff','Shared base artwork'],
 ['base:barrier-quarterstaff:regular','Barrier Quarterstaff','Shared base artwork'],
 ['base:chronal-sceptre:regular','Chronal Sceptre','Artwork: Grinding Gear Games']
];
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>';
(async()=>{let b;try{
 b=await browser.launch({executablePath});
 const assetUrls=new Set([...ledger.map(([id])=>E[id][0]),...catalogue.map(([id])=>N[id].image)]);
 for(const width of [390,1920]){
  const ctx=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   let broken=null,hit=0;
   await isolateExpandedArtwork(ctx);
   await ctx.route('**/*',r=>{
    const u=r.request().url();
    if(u.startsWith(base))return r.continue();
    if(assetUrls.has(u)){if(u===broken)hit++;return r.fulfill({status:200,contentType:'image/svg+xml',headers:{'cache-control':'no-store'},body:u===broken?'not image bytes':svg});}
    return r.abort();
   });
   const p=await ctx.newPage();p.setDefaultTimeout(10000);
   const capOf=async(figure,url,label)=>{
    const im=figure.locator('img');await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());
    a.equal(await im.getAttribute('src'),url);
    const c=figure.locator('figcaption');a.ok((await c.innerText()).includes(label),label);
    a.match(await c.innerText(),/Artwork: Grinding Gear Games/);return c;
   };
   for(const [id,label,link] of ledger){
    await p.goto(base+'#'+id);
    const row=p.locator('[data-eid="'+id+'"].highlight');
    const [url,,,prov]=E[id];const c=await capOf(row.locator('[data-entry-art]'),url,label);
    const action=c.getByRole('link',{name:new RegExp(link)});
    a.equal(await action.getAttribute('href'),link.startsWith('Open')?url:prov.card,id);
    if(link.startsWith('Open'))a.doesNotMatch(await c.innerText(),/Image source/);
   }
   for(const [id,name,label,official] of catalogue){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const figure=p.getByRole('region',{name:name+' item details'}).locator('[data-catalogue-art]');
    const {image,source}=N[id];const c=await capOf(figure,image,label);
    a.equal(await c.getByRole('link',{name:'Exact item on PoE2DB'}).getAttribute('href'),source);
    if(official!==undefined){
     a.equal(await c.getByRole('link',{name:/Open announcement image/}).getAttribute('href'),image);
     a.equal(await c.getByRole('link',{name:/item filter notice/}).count(),Number(official));
    }
    if(name==='Chronal Sceptre')a.doesNotMatch(await c.innerText(),/Shared base artwork/);
   }
   a.equal(N[catalogue[2][0]].image,N[catalogue[3][0]].image);
   a.notEqual(N[catalogue[2][0]].source,N[catalogue[3][0]].source);
   for(const [id,label,catalogueName] of [['p100-uni-2','1.0 announcement artwork'],['p100-sk-18','0.3.0 reveal artwork'],['p100-sk-19-ferocious-roar','0.4.0 reveal artwork'],['p100-sk-new-blade-plunge','1.0 preview artwork'],['p100-gear-unique-infernoclasp','0.5.5 artwork (as Infernoclasp)'],['currency:bloodvial-of-eldra:regular','1.0 announcement artwork','Bloodvial of Eldra'],
     ['unique:molten-tenet:regular','0.5.5 artwork (as Infernoclasp)','Molten Tenet'],
     ['unique:fidelio:regular','1.0 teaser artwork','Fidelio']]){
    const f=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});broken=catalogueName?(N[id]||U[id]).image:E[id][0];
    try{
     await isolateExpandedArtwork(f);
     const before=hit;
     await f.route('**/*',r=>{if(r.request().url().startsWith(base))return r.continue();if(r.request().url()===broken){hit++;return r.fulfill({status:200,contentType:'image/svg+xml',headers:{'cache-control':'no-store'},body:'not an image'})}return r.abort()});
     const page=await f.newPage();page.setDefaultTimeout(10000);
     const within=catalogueName?page.getByRole('region',{name:catalogueName+' item details'}):page.locator('[data-eid="'+id+'"].highlight');
     const [response]=await Promise.all([
      page.waitForResponse(r=>r.url()===broken&&r.ok(),{timeout:30000}),
      (async()=>{
       await page.goto(base+(catalogueName?'#item='+encodeURIComponent(id):'#'+id),{waitUntil:'domcontentloaded',timeout:30000});
       await (catalogueName?within.locator('.item-catalogue-art'):within).scrollIntoViewIfNeeded();
      })(),
     ]);
     a.equal(response.url(),broken,id+' exact injected image response');
     const quiet=id==='unique:molten-tenet:regular'||id==='unique:fidelio:regular';
     const msg=within.getByText('Exact artwork could not load.',{exact:false}).last();
     if(quiet){
      const slot=within.locator('.item-catalogue-art');
      await slot.locator('figure').waitFor({state:'detached'});
      const status=slot.locator('.starter-note');
      await status.filter({hasText:label}).waitFor({state:'visible'});
      a.equal(await msg.count(),0,id+' quiet optional artwork fallback');
     }else await msg.waitFor();
     a.ok((await within.innerText()).includes(label));
     if(U[id]){
      const status=within.locator('.item-catalogue-art .starter-note');
      a.match(await status.innerText(),/© Grinding Gear Games/);
      a.ok((await status.innerText()).includes(label));
      const art=U[id],links=[['PoE2DB',art.source]];
      if(art.edition==='teaser')links.push(['Official GGG teaser',art.teaser_source],['vaal.tools cutout',art.cutout_source]);
      a.equal(await status.getByRole('link').count(),links.length);
      for(const [name,href] of links){
       const link=status.getByRole('link',{name,exact:true});
       a.equal(await link.getAttribute('href'),href);
       a.ok(await link.isVisible());
       await link.focus();
       a.ok(await link.evaluate(el=>el===document.activeElement&&el.tabIndex>=0));
      }
     }else {
      const action=within.getByRole('link',{name:/Open (preview|credited|announcement|original reveal) image/});
      a.equal(await action.getAttribute('href'),broken);
      a.ok(await action.isVisible());
      await action.focus();a.ok(await action.evaluate(el=>el===document.activeElement&&el.tabIndex>=0));
     }
     a.equal(hit-before,1,id+' exact broken response occurs once');
    }finally{await f.close()}
   }
   a.equal(hit,8);
   console.log('PASS',width,ledger.length,'ledger and',catalogue.length,'catalogue captions, eight real decode error paths');
  }finally{await ctx.close()}
 }
 }finally{if(b)await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
