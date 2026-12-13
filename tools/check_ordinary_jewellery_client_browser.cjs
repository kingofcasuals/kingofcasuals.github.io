'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(9000);
   const hits=[];
   await page.route('**/*',r=>{
    if(!r.request().url().startsWith(base))return r.abort();
    hits.push(r.request().url().slice(base.length));return r.continue();
   });
   await page.goto(base+'#items');
   const query=page.getByRole('textbox',{name:'Search item catalogue'});
   await query.fill('Crimson Amulet');
   await page.getByRole('button',{name:'Details for Crimson Amulet',exact:true}).press('Enter');
   const verify=async(name,line,archivedLine)=>{
    const panel=page.getByRole('region',{name:name+' item details',exact:true});
    const observed=panel.locator('[data-item-current-implicits]');
    await observed.getByRole('heading',{name:'Built-in modifiers from the 1.0.0.2 game files'}).waitFor();
    await observed.getByText(line,{exact:true}).waitFor();
    assert.match(await observed.innerText(),/Built-in modifiers, not the random rolls/);
    assert.equal(await panel.locator('[data-item-base-observation]').count(),0);
    assert.deepEqual(await observed.getByRole('listitem').allTextContents(),[line]);
    assert.doesNotMatch(await observed.innerText(),/Dropped|Requires level|Availability|0\.5\.5\.10/i);
    const archive=panel.locator('details[data-item-historical-ranges]');
    assert.equal(await archive.count(),1);
    assert.equal(await observed.locator('details[data-item-historical-ranges]').count(),0);
    const summary=archive.getByText('Older built-in modifiers (0.5.5.10)',{exact:true});
    assert.equal(await archive.getAttribute('open'),null);
    assert.equal(await archive.locator('li').filter({hasText:archivedLine}).isVisible(),false);
    await summary.click();
    assert.deepEqual(await archive.getByRole('listitem').allTextContents(),[archivedLine]);
    assert.match(await archive.innerText(),/These numbers are from older game files.*don’t tell you the 1\.0 stats or if you can get the item/);
    assert.equal(await archive.getByRole('link',{name:'Source for the older stats ↗'}).getAttribute('href'),
     'https://github.com/repoe-fork/poe2/commit/1905f2adc28e07848cb925605c24e2c8bbf82197');
    assert.deepEqual(await observed.getByRole('listitem').allTextContents(),[line]);
   };
   await verify('Crimson Amulet','2–4 Life Regeneration per second.','2–4 Life Regeneration per second');
   for(const [id,name,value,archived] of [
    ['ruby-ring','Ruby Ring','+20–30% Fire Resistance.','+20–30% to Fire Resistance'],
    ['ornate-belt','Ornate Belt','10–15% reduced Charm charges used.','10–15% reduced Charm Charges used'],
    ['unset-ring','Unset Ring','Grants 1 additional Skill Slot.','Grants 1 additional Skill Slot'],
   ]){
    await page.goto(base+'#item='+encodeURIComponent('base:'+id+':regular'));
    await verify(name,value,archived);
   }
   assert.ok(hits.some(s=>/^data\/item-catalogue\/base--crimson-amulet--regular\.[a-f0-9]{64}\.json$/.test(s)));
   assert.ok(!hits.some(s=>s.includes('item-range-observations.json')||s==='data/item-catalogue/index.json'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS',engine,'390/1920: ordinary jewellery search, exact 1.0.0.2 implicits separate from folded 0.5.5.10 implicits, no extra ranges or availability claims');
})().catch(e=>{console.error(e);process.exitCode=1;});
