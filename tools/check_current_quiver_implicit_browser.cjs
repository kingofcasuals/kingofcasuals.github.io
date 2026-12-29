'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const nameToId=name=>'base:'+name.toLowerCase().replaceAll(' ','-')+':regular';
const exactArt=require('../docs/poe2/data/item-catalogue-nonunique-art.json');
const promoted=new Set(['Penetrating','Broadhead','Fire','Sacral','Two-Point','Blunt','Primed','Visceral','Volant'].map(n=>nameToId(n+' Quiver')));
promoted.add(nameToId('Totemic Greatclub'));
const promotedURLs=new Map([...promoted].map(id=>[exactArt[id].image,exactArt[id]]));
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(12000);
   try {
    await page.route('**/*',r=>{
     const request=r.request(),url=request.url();
     if(url.startsWith(base))return r.continue();
     const art=promotedURLs.get(url);
     if(art&&request.resourceType()==='image'&&request.headers().referer===undefined)
      return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'"><rect width="100%" height="100%"/></svg>'});
     return r.abort();
    });
    await page.goto(base+'#item='+encodeURIComponent(nameToId('Penetrating Quiver')),{waitUntil:'domcontentloaded'});
    const textbox=page.getByRole('combobox',{name:'Search item catalogue'});
    const version=page.getByRole('combobox',{name:'Version'});
    const status=page.locator('[data-item-status]');
    const details=name=>page.getByRole('button',{name:'Details for '+name,exact:true});
    const panel=name=>page.getByRole('region',{name:name+' item details',exact:true});
    const checkLink=async name=>{
     const id=nameToId(name),scope=panel(name),mapped=promoted.has(id);
     const figure=scope.locator('figure[data-catalogue-art]');
     const link=mapped?figure.getByRole('link',{name:'Exact item on PoE2DB',exact:true}):scope.getByRole('link',{name:'View '+name+' on PoE2DB ↗',exact:true});
     await link.waitFor();
     if(mapped){
      const art=exactArt[id],img=figure.locator('img');
      await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
      assert.equal(await figure.count(),1);
      assert.equal(await img.getAttribute('src'),art.image);
      assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer');
      assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
      const thumb=page.locator('[data-item-card-art='+JSON.stringify(id)+'] img');
      assert.equal(await thumb.getAttribute('src'),art.image);
     }
     assert.equal(await link.getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
     assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
     assert.equal(await link.getAttribute('target'),'_blank');
    };
    const validate=async(name,exact)=>{
     await checkLink(name);
     const scope=panel(name), current=scope.locator('[data-item-current-implicits]');
     await current.getByRole('heading',{name:'Built-in modifiers from the 1.0.0.2 game files',exact:true}).waitFor();
     assert.deepEqual(await current.getByRole('listitem').allTextContents(),[exact]);
     assert.equal(await scope.locator('[data-item-historical-ranges],[data-item-charge-observation],[data-entry-art],figure:not([data-catalogue-art]) img').count(),0);
     assert.equal(await scope.locator('figure[data-catalogue-art] img').count(),1);
     assert.equal(await scope.getByRole('link',{name:'Read official source ↗'}).count(),0);
     assert.doesNotMatch(await scope.innerText(),/always pierces|now obtainable|confirmed drop/i);
    };
    await validate('Penetrating Quiver','+100% Surpassing chance to Pierce a target');
    for(const [name,line] of [
      ['Broadhead Quiver','Adds 1 to 3 Physical Damage to Attacks'],
      ['Fire Quiver','Adds 3 to 5 Fire Damage to Attacks'],
      ['Sacral Quiver','Gain 2–3 Life per Enemy Hit with Attacks'],
      ['Two-Point Quiver','20–30% increased Accuracy Rating'],
      ['Blunt Quiver','25–40% increased Stun Buildup'],
      ['Primed Quiver','7–10% increased Attack Speed'],
      ['Visceral Quiver','20–30% increased Critical Hit Chance for Attacks'],
      ['Volant Quiver','20–30% increased Arrow Speed'],
    ]){
      await version.selectOption('current');
      await textbox.fill(name); await details(name).press('Enter'); await validate(name,line);
    }
    await version.selectOption('historic');
    await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
    assert.equal(await details('Volant Quiver').count(),0);
    await version.selectOption('current');
    await textbox.fill('Serrated Quiver'); await details('Serrated Quiver').press('Enter');
    const serrated=panel('Serrated Quiver');
    await serrated.getByText('Attacks have 15–20% chance to Maim on Hit',{exact:false}).waitFor();
    await serrated.getByText('Existing copies do not get this new implicit.',{exact:false}).waitFor();
    assert.equal(await serrated.locator('[data-item-current-implicits]').count(),0);
    await textbox.fill('Toxic Quiver'); await details('Toxic Quiver').press('Enter');
    await panel('Toxic Quiver').getByText('15–25% increased Magnitude of Poisons you Inflict',{exact:false}).waitFor();
    assert.equal(await panel('Toxic Quiver').locator('[data-item-current-implicits]').count(),0);
    await textbox.fill('Totemic Greatclub'); await details('Totemic Greatclub').press('Enter');
    await checkLink('Totemic Greatclub');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log('PASS',engine,width,'exact client-only quiver deep link, fixed/rolled scopes, historical exclusion and preserved official copy policy');
   } finally {await page.close();}
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
