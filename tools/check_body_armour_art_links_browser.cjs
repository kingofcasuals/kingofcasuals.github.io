'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['Adorned Coat','adorned-coat','Adorned_Coat'],['Belted Coat','belted-coat','Belted_Coat'],
 ['Maji Platemail','maji-platemail','Maji_Platemail'],['Overclad Armour','overclad-armour','Overclad_Armour'],
 ['Reckoner Jacket','reckoner-jacket','Reckoner_Jacket'],["Scholar's Raiment",'scholar-s-raiment','Scholars_Raiment'],
 ['Umbral Garb','umbral-garb','Umbral_Garb']
];
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
try{for(const width of [320,390,1920]){
 const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'}),offsite=[],errors=[];
 page.setDefaultTimeout(12000);page.on('pageerror',x=>errors.push(x.message));
 await page.route('**/*',r=>{const url=r.request().url();if(url.startsWith(base))return r.continue();offsite.push(url);return r.abort()});
 const open=async(id,name)=>{await page.goto(base+'#item='+encodeURIComponent(id));const box=page.getByRole('region',{name:name+' item details',exact:true});await box.locator('.entry-rail-header').waitFor();await box.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});return box;};
 for(const [name,id,slug]of rows){
  const box=await open('base:'+id+':regular',name);
  const art=box.locator('.item-catalogue-art[data-body-armour-art-source]');
  const a=art.getByRole('link',{name:name+' stats and artwork on PoE2DB ↗',exact:true});await a.waitFor();
  const url='https://poe2db.tw/us/'+slug;
  assert.equal(await a.getAttribute('href'),url);
  assert.equal(await box.locator('a[href="'+url+'"]').count(),1);
  assert.equal(await art.getByText('Artwork: Grinding Gear Games',{exact:true}).count(),1);
  assert.equal(await box.locator('.item-catalogue-art img, .item-catalogue-art iframe').count(),0);
  assert.equal(await box.getByText(/No exact artwork verified|Item card reference/).count(),0);
  await a.focus();assert.equal(await a.evaluate(x=>x===document.activeElement),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS',e,width,id);
 }
 assert.deepEqual(offsite,[]);assert.deepEqual(errors,[]);
 const knight=await open('base:knight-armour:regular','Knight Armour');
 await knight.getByText('No exact artwork verified for this item.',{exact:true}).waitFor();
 assert.equal(await knight.locator('[data-body-armour-art-source], a[href$="/Knight_Armour"]').count(),0);
 for(const [id,name]of [['unique:husk-of-dreams:regular','Husk of Dreams'],['unique:loreweave:regular','Loreweave']]){
  const box=await open(id,name);assert.equal(await box.locator('[data-body-armour-art-source]').count(),0);
 }
 await page.close();
}}finally{await b.close();}})().catch(x=>{console.error(x);process.exitCode=1});
