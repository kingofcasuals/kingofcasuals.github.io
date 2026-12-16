'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['Wand','Acrid Attuned Bone Critical Galvanic Offering Primordial Siphoning Torture Volatile Withered'],
 ['Staff','Ashen Chiming Dark Gelid Icicle Pyrophyte Ravenous Reaping Roaring Voltaic'],
].flatMap(([slot,group])=>group.split(' ').map(prefix=>prefix+' '+slot));
const inline=new Map([
 ['Frigid Wand','OneHandWeapons/Wands/Basetypes/Wand10'],
 ['Searing Wand','OneHandWeapons/Wands/Basetypes/Wand10b'],
 ['Dueling Wand','OneHandWeapons/Wands/Basetypes/Wand13'],
 ['Druidic Staff','TwoHandWeapons/Staves/Basetypes/Staff04'],
 ['Rending Staff','TwoHandWeapons/Staves/Basetypes/Staff07'],
 ['Paralysing Staff','TwoHandWeapons/Staves/Basetypes/Staff11'],
 ['Sanctified Staff','TwoHandWeapons/Staves/Basetypes/Staff12'],
].map(([name,stem])=>[name,'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/'+stem+'.webp']));
const knownInline=new Set(inline.values());
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const offsite=[],errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(base))return r.continue();
   offsite.push(url);
   if(knownInline.has(url))return r.fulfill({status:200,contentType:'image/svg+xml',
    body:'<svg xmlns="http://www.w3.org/2000/svg" width="108" height="316"><rect width="108" height="316" fill="#555"/></svg>'});
   return r.abort();
  });
  async function open(name,itemId){
   if(engine==='webkit')await page.goto('about:blank');
   const id=itemId||'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
   await page.goto(base+'#item='+encodeURIComponent(id));
   return page.getByRole('region',{name:name+' item details',exact:true});
  }
  for(const name of width===390?rows:['Withered Wand','Torture Wand','Ashen Staff','Ravenous Staff']){
   const panel=await open(name),head=panel.locator('[data-reviewed-properties] h4[data-item-icon-links]');
   const a=head.getByRole('link',{name:name+' stats and artwork on PoE2DB ↗',exact:true});
   await a.waitFor();
   const href='https://poe2db.tw/us/'+name.replaceAll(' ','_');
   assert.equal(await a.getAttribute('href'),href);
   assert.equal(await panel.locator('a[href="'+href+'"]').count(),1);
   assert.equal(await panel.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
   assert.equal(await panel.locator('img,iframe').count(),0);
   assert.equal(await panel.getByText(/No exact artwork verified|Item card reference/).filter({visible:true}).count(),0,name);
   assert.ok(await panel.getByText('Granted skill',{exact:true}).count());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  const old=await open("Prospero's Coin",'coin:prospero-s-coin:regular');
  // Wait for the exact loaded detail before checking the empty art slot.
  // The compact catalogue intentionally hides the transient no-art placeholder.
  const coinSource=old.locator('[aria-live="polite"] a[href="https://pathofexile2.com/community/post/4505#:~:text=some%20higher%20tier%20modifiers"]');
  await coinSource.waitFor();
  const coinArt=old.locator('.item-catalogue-art[hidden]');
  await coinArt.waitFor({state:'attached'});
  assert.equal(await old.getByText('No exact artwork verified for this item.',{exact:true}).isVisible(),false);
  assert.equal(await old.locator('[data-item-icon-links], img, iframe').count(),0);
  assert.deepEqual(offsite,[]);
  if(width===390){
   for(const [name,href] of inline){
    const panel=await open(name),figure=panel.locator('.item-catalogue-art :is([data-entry-art],[data-catalogue-art])');
    const img=figure.locator('img');
    await img.waitFor();
    await img.scrollIntoViewIfNeeded();
    await page.waitForFunction(href=>[...document.querySelectorAll('.item-catalogue-art :is([data-entry-art],[data-catalogue-art]) img')].some(i=>i.src===href&&i.complete&&i.naturalWidth>0),href);
    assert.equal(await img.getAttribute('src'),href);
    assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    assert.equal(await figure.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
    assert.equal(await panel.locator('[data-item-icon-links]').count(),0);
   }
   assert.deepEqual([...new Set(offsite)].sort(),[...knownInline].sort());
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS',engine,width,'caster artwork references, settled no-art coin, existing inline');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
