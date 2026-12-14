'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   page.setDefaultTimeout(15000);
   const open=async(key,name)=>{
    await page.goto(base+'#item='+encodeURIComponent('unique:'+key+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('.entry-rail-header h3').waitFor();
    await pane.getByRole('link',{name:/Read official source/}).first().waitFor();
    return pane;
   };
   const show=async(key,name,expected)=>{
    const pane=await open(key,name);
    const rolls=pane.locator('[data-unique-roll-source]');
    assert.equal(await rolls.count(),1,name);
    assert.equal(await rolls.getByRole('link',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name));
    const values=await rolls.locator('li').allTextContents();
    assert.ok(values.some(x=>expected.test(x)),name);
    assert.equal(new Set(values).size,values.length);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   };
   await show('ashcaller','Ashcaller',/After gaining a Fire Infusion, the next 2–3 Fire Spells you cast are Ancestrally Boosted/);
   await show('benevolence','Benevolence',/Rally: 10–12% of weapon damage/);
   const official=await open('headhunter','Headhunter');
   assert.equal(await official.locator('[data-unique-roll-source]').count(),0);
   await official.getByText(/\+10–20 Strength/).first().waitFor();
   const hold=await open('the-sands-of-time','The Sands of Time');
   assert.equal(await hold.locator('[data-unique-roll-source]').count(),0);
   for(const [key,name,slug,line,context] of [
    ['original-sin','Original Sin','Original_Sin','Additional Chaos Resistance +17–23%',/Existing copies are unaffected/],
    ['igniferis','Igniferis','Igniferis','Life regeneration per second: 2–4',/Temporary Hotfix 5: Every 4 seconds, recover 1 Life for every 0\.2/],
    ['irongrasp','Irongrasp','Irongrasp','Stun Threshold +100–150',/The Knight Armour base and level 45 requirement apply to new copies only/],
    ['the-splinter-of-lorrata','The Splinter of Lorrata','Splinter_of_Lorrata','Added Physical damage: (2–3) to (6–8)',/Necrotic Poison/],
    ['liminal-coil','Liminal Coil','Liminal_Coil','Cast Speed: 7–13% increased',/Coiling Bolts/i],
    ['rite-of-passage','Rite of Passage','Rite_of_Passage','Spirit possession on use: 10–20 seconds',/From the 1\.0 game files/],
    ['the-black-insignia','The Black Insignia','The_Black_Insignia','Lightning Resistance +15–25%',/From the 1\.0 patch notes/],
    ['vow-of-noama','Vow of Noama','Vow_of_Noama','Lightning Resistance +20–30%',/Renamed from The Dancing Mirage/]
   ]){
    await page.goto(base+'#item='+encodeURIComponent('unique:'+key+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    const body=pane.locator('[aria-live="polite"]'),rolls=body.locator('[data-unique-roll-source]');
    await rolls.getByText(line,{exact:true}).waitFor();
    assert.equal(await rolls.count(),1);
    assert.equal(await body.locator('a[href="https://poe2db.tw/us/'+slug+'"]').count(),1);
    assert.equal(await rolls.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.match(await body.innerText(),context);
    assert.doesNotMatch(await body.innerText(),/Not verified for 1\.0|Database lookup only/);
    if(key==='original-sin')assert.match(await body.locator('.item-decision').innerText(),/Chaos Resistance of Enemies in your Presence is 0[\s\S]*Existing copies are unaffected/);
    if(key==='liminal-coil')assert.doesNotMatch(await rolls.innerText(),/Spell Damage|43–53|71–113/i);
    if(key==='vow-of-noama')assert.equal(await rolls.locator('[data-item-card-reference]').count(),1);
    if(key==='the-black-insignia'||key==='rite-of-passage'){
     assert.match(await body.innerText(),/From the 1\.0[\s\S]*Selected 1\.0 rolls[\s\S]*Older 0\.5\.5 item sources/);
     assert.equal(await body.locator('a[href*="exiledb.com/uniques/"], a[href*="pathofmuffins.com/uniques/"]').count(),2);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS',engine,'selected 1.0 Unique rolls, separate official evidence and exact identity holds');
})().catch(e=>{console.error(e);process.exitCode=1;});
