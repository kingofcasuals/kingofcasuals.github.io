'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const site=new URL('/',process.argv[2]).href;
const linked=['Wooden Club','Kalguuran Forgehammer','Lumen Mace','Execratus Hammer','Torment Club'];
const controls={'Smithing Hammer':'1HMace02','Flanged Mace':'1HMace03'};
const artBase='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Basetypes/';
const source=name=>'https://poe2db.tw/us/'+name.replaceAll(' ','_');
const slug=name=>name.toLowerCase().replaceAll(' ','-');
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),remote=[];
  page.setDefaultTimeout(10000);
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(site))return route.continue();
   remote.push(url);
   if(Object.values(controls).some(stem=>url===artBase+stem+'.webp'))return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="212" height="316"><rect width="212" height="316"/></svg>'});
   return route.abort();
  });
  const go=async hash=>{if(engine==='webkit')await page.goto('about:blank');await page.goto(site+hash);};
  for(const [i,name] of linked.entries()){
   await go('#item='+encodeURIComponent('base:'+slug(name)+':regular'));
   const panel=page.getByRole('region',{name:name+' item details',exact:true});
   const credit=panel.locator('[data-item-icon-links]');
   const link=credit.getByRole('link',{name:name+(i<2?' stats and artwork on PoE2DB ↗':' artwork on PoE2DB'),exact:true});
   await link.waitFor();
   assert.equal(await link.getAttribute('href'),source(name));
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
   assert.equal(await panel.locator('a[href="'+source(name)+'"]').count(),1,name);
   assert.equal(await credit.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
   assert.equal(await panel.locator('.item-catalogue-art img,iframe').count(),0);
  }
  assert.deepEqual(remote,[],'the corrected cards do not fetch replacement artwork');
  for(const name of ['Torment Club','Execratus Hammer']){
   const id='p100-gear-weapon-'+slug(name);
   await go('#'+id);
   const row=page.locator('[data-eid="'+id+'"]').filter({visible:true});
   await row.locator('[data-verified-artwork-credit]').waitFor();
   assert.equal(await row.locator('[data-verified-artwork-credit]').innerText(),'Artwork: Grinding Gear Games');
   assert.equal(await row.locator('.entity-refs a[href="'+source(name)+'"]').count(),1);
   assert.match(await row.locator('.entity-refs a[href="'+source(name)+'"]').innerText(),/artwork on PoE2DB/);
   assert.equal(await row.locator('[data-entry-art] img').count(),0);
  }
  assert.deepEqual(remote,[],'the corrected patch entries do not fetch replacement artwork');
  for(const [name,stem] of Object.entries(controls)){
   await go('#item='+encodeURIComponent('base:'+slug(name)+':regular'));
   const panel=page.getByRole('region',{name:name+' item details',exact:true});
   const figure=panel.locator('.item-catalogue-art figure');
   await figure.waitFor();
   assert.equal(await figure.locator('img').getAttribute('src'),artBase+stem+'.webp');
   assert.match(await figure.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
   assert.equal(await figure.getByRole('link').getAttribute('href'),source(name));
  }
  assert.deepEqual([...new Set(remote)].sort(),Object.values(controls).map(stem=>artBase+stem+'.webp').sort());
  await page.close();
  console.log('PASS',engine,width,'five exact current mace links, two corrected patch cards, two preserved inline controls');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
