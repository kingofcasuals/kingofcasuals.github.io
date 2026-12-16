'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   async function open(slug,name){
    await page.goto(url+'#item='+encodeURIComponent('unique:'+slug+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    const details=pane.locator('[data-current-accessory-base]');
    await details.waitFor();
    return {pane,details};
   }
   const {pane,details}=await open('undying-hate','Undying Hate');
   assert.ok((await details.innerText()).startsWith('Base: Timeless Jewel'));
   const mapped=await details.getByText('Keystone by tribute lineage',{exact:true}).locator('+ dd').innerText();
   for(const row of ['Amanamu: Sacrifice of Flesh','Kulemak: Sacrifice of Loyalty','Kurgal: Sacrifice of Mind','Tecrod: Sacrifice of Blood','Ulaman: Sacrifice of Sight']) assert.ok(mapped.includes(row),row);
   for(const [label,expected,key] of [
    ['Amanamu’s Sacrifice of Flesh',/a Hit damages you.*20%.*150%.*4 seconds/,'Flesh'],
    ['Kulemak’s Sacrifice of Loyalty',/1% more damage per 2 total Power.*25% less maximum Life/,'Loyalty'],
    ['Kurgal’s Sacrifice of Mind',/regeneration can overflow maximum Mana.*50% less Mana Regeneration Rate/,'Mind'],
    ['Ulaman’s Sacrifice of Sight',/randomly do one.*Fork.*Chain an extra.*Chain from terrain.*cannot collide/,'Sight'],
   ]){
    const effect=details.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await effect.count(),1);
    assert.match(await effect.innerText(),expected);
    assert.equal(await effect.locator('a').getAttribute('href'),'https://poe2db.tw/us/Undying_Hate#:~:text=Sacrifice%20of%20'+key);
   }
   const now=details.getByText('Tecrod’s Sacrifice of Blood',{exact:true}).locator('+ dd');
   assert.match(await now.innerText(),/per 16 Life spent in the past 4 seconds\. Skills cost 20% more Life/);
   const old=details.locator('[data-accessory-earlier-patch]');
   await old.locator('summary').click();
   assert.match(await old.innerText(),/0\.4\.0[\s\S]*per 8 Life spent in the past 8 seconds[\s\S]*50% more Life/);
   assert.doesNotMatch(await now.innerText(),/past 8 seconds|50% more Life/);
   assert.doesNotMatch(await pane.innerText(),/79\s*[-–]\s*30977|100\s*[-–]\s*8000/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const control=await open('heroic-tragedy','Heroic Tragedy');
   assert.match(await control.details.innerText(),/Vorana[\s\S]*Black Scythe Training/);
   assert.doesNotMatch(await control.details.innerText(),/Sacrifice of Blood/);
   await page.close();
   console.log('PASS',engine,width,'Undying Hate exact five lineages, current/historical Tecrod separation, no disputed seed, Heroic Tragedy guard');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
