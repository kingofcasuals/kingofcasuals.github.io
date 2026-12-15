'use strict';
const A=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const corrected=['Messer','Falchion','Dark Blade'];
const stem='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Basetypes/';
const keep={'Kopis':stem+'1HSword11.webp','Machete':stem+'1HSword07.webp','Slaughter Blade':stem+'1HSword07.webp'};
const nameUrl=n=>'https://poe2db.tw/us/'+n.replaceAll(' ','_');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),off=[];
  p.setDefaultTimeout(10000);
  await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base))return r.continue();off.push(u);
   if(Object.values(keep).includes(u))return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="212" height="316"><rect width="212" height="316"/></svg>'});
   return r.abort();});
  const open=async name=>{if(e==='webkit')await p.goto('about:blank');
   await p.goto(base+'#item='+encodeURIComponent('base:'+name.toLowerCase().replaceAll(' ','-')+':regular'));
   return p.getByRole('region',{name:name+' item details',exact:true});};
  for(const name of corrected){
   const card=await open(name),credit=card.locator('[data-item-icon-links]');
   await credit.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
   const link=credit.getByRole('link',{name:name+' artwork on PoE2DB',exact:true});
   A.equal(await link.getAttribute('href'),nameUrl(name),name);
   A.equal(await card.locator('a[href="'+nameUrl(name)+'"]').count(),1,name);
   A.equal(await card.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0,name);
  }
  A.deepEqual(off,[]);
  for(const [name,url] of Object.entries(keep)){
   const card=await open(name),fig=card.locator('.item-catalogue-art [data-catalogue-art]');
   await fig.waitFor();
   A.equal(await fig.locator('img').getAttribute('src'),url,name);
   A.equal(await fig.getByRole('link').getAttribute('href'),nameUrl(name),name);
   A.match(await fig.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
  }
  A.deepEqual([...new Set(off)].sort(),[...new Set(Object.values(keep))].sort());
  await p.close();
  console.log('PASS',e,width,'three corrected sword links, original exact Kopis and paired shared artwork');
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
