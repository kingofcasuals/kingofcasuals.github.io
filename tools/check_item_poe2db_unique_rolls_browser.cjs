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
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS',engine,'selected 1.0 Unique rolls, separate official evidence and exact identity holds');
})().catch(e=>{console.error(e);process.exitCode=1;});
