const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_artwork_source_links_browser.cjs PREVIEW_URL');
const host=new URL('/',process.argv[2]).href;
const approvedMappedArt=new Set([
 ...Object.values(require('../docs/poe2/data/item-catalogue-unique-art.json')).map(row=>row.image),
 ...Object.values(require('../docs/poe2/data/item-catalogue-nonunique-art.json')).map(row=>row.image),
 ...Object.values(require('../docs/poe2/entry-art.json')).map(row=>row[0]),
].filter(url=>typeof url==='string'&&/^https:\/\//.test(url)));

const classLinks=[
 [
  "shadow",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/shadow.webp?key=sFHzsBmXY9YEiYf6_sIDLg"
 ],
 [
  "duelist",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/duelist.webp?key=L2UA-Q3ZnE33gzYjb4hE9Q"
 ],
 [
  "warrior",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/warrior.webp?key=yC2XpzONCPEYBBnHaRJHUQ"
 ],
 [
  "sorceress",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/sorceress.webp?key=S5pA5V8D1DKOPJObAmy5Ow"
 ],
 [
  "ranger",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/ranger.webp?key=xooV4yBK-TYq4gSSgKcBLg"
 ],
 [
  "huntress",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/huntress.webp?key=GbnGgfxjQd_dwFlau38yag"
 ],
 [
  "druid",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/druid.webp?key=sHRb0lN7jTAP_3Eg9gNxXA"
 ],
 [
  "monk",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/monk.webp?key=QBuqRBbfLW_VxqL5Iq2F-A"
 ],
 [
  "mercenary",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/mercenary.webp?key=ZymvHOqsJFGIP04r5t73JA"
 ],
 [
  "witch",
  "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/witch.webp?key=ktHnDsnTlidOnJCVHnFyyA"
 ]
];
const stableBootArt=[
 ['bold-sabatons','Bold Sabatons','BootsStrDex06'],
 ['totemic-greaves','Totemic Greaves','BootsStr08']
];
const stableBootUrl=file=>'https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/'+file+'.webp';
const correctedBoots=[
 ["base:bladed-shoes:regular", "Bladed Shoes", "https://poe2db.tw/us/Bladed_Shoes"],
 ["base:elaborate-sandals:regular", "Elaborate Sandals", "https://poe2db.tw/us/Elaborate_Sandals"],
 ["base:embroidered-boots:regular", "Embroidered Boots", "https://poe2db.tw/us/Embroidered_Boots"],
 ["base:flexile-sabatons:regular", "Flexile Sabatons", "https://poe2db.tw/us/Flexile_Sabatons"],
 ["base:gilt-leggings:regular", "Gilt Leggings", "https://poe2db.tw/us/Gilt_Leggings"],
 ["base:leatherplate-boots:regular", "Leatherplate Boots", "https://poe2db.tw/us/Leatherplate_Boots"],
 ["base:monument-greaves:regular", "Monument Greaves", "https://poe2db.tw/us/Monument_Greaves"],
 ["base:pious-leggings:regular", "Pious Leggings", "https://poe2db.tw/us/Pious_Leggings"],
 ["base:studded-sandals:regular", "Studded Sandals", "https://poe2db.tw/us/Studded_Sandals"],
 ["base:velour-shoes:regular", "Velour Shoes", "https://poe2db.tw/us/Velour_Shoes"],
];
const itemLinks=[
 ...correctedBoots,
 ["flask:anemic-flask:regular", "Anemic Flask", "https://poe2db.tw/us/Anemic_Flask"],
 ["base:hallowed-sceptre:regular", "Hallowed Sceptre", "https://poe2db.tw/us/Hallowed_Sceptre"],
 ["unclassified:legacy-of-eyes-of-the-runefather:regular", "Legacy of Eyes of the Runefather", "https://poe2db.tw/us/Legacy_of_Eyes_of_the_Runefather"],
 ["socketable:legacy-of-horns-of-brynden:regular", "Legacy of Horns of Brynden", "https://poe2db.tw/us/Legacy_of_Horns_of_Brynden"],
 ["base:rattling-sceptre:regular", "Rattling Sceptre", "https://poe2db.tw/us/Rattling_Sceptre"],
 ["currency:sovereign-iron:regular", "Sovereign Iron", "https://poe2db.tw/us/Sovereign_Iron"],
 ['unclassified:chieftain-sword:regular','Chieftain Sword','https://poe2db.tw/us/Chieftain_Sword'],
 [
  "base:scarlet-pendant:regular",
  "Scarlet Pendant",
  "https://poe2db.tw/us/Scarlet_Pendant"
 ],
 [
  "base:plumed-cap:regular",
  "Plumed Cap",
  "https://poe2db.tw/us/Plumed_Cap"
 ],
 [
  "base:featherweight-boots:regular",
  "Featherweight Boots",
  "https://poe2db.tw/us/Featherweight_Boots"
 ],
 ["base:threaded-shoes:regular", "Threaded Shoes", "https://poe2db.tw/us/Threaded_Shoes"],
 [
  "base:destroyer-mitts:regular",
  "Destroyer Mitts",
  "https://poe2db.tw/us/Destroyer_Mitts"
 ],
 [
  "base:maji-platemail:regular",
  "Maji Platemail",
  "https://poe2db.tw/us/Maji_Platemail"
 ],
 [
  "base:belted-coat:regular",
  "Belted Coat",
  "https://poe2db.tw/us/Belted_Coat"
 ],
 [
  "base:adorned-coat:regular",
  "Adorned Coat",
  "https://poe2db.tw/us/Adorned_Coat"
 ],
 [
  "base:scholar-s-raiment:regular",
  "Scholar's Raiment",
  "https://poe2db.tw/us/Scholars_Raiment"
 ],
 [
  "base:overclad-armour:regular",
  "Overclad Armour",
  "https://poe2db.tw/us/Overclad_Armour"
 ],
 [
  "base:reckoner-jacket:regular",
  "Reckoner Jacket",
  "https://poe2db.tw/us/Reckoner_Jacket"
 ],
 [
  "base:umbral-garb:regular",
  "Umbral Garb",
  "https://poe2db.tw/us/Umbral_Garb"
 ]
];
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2"/></svg>';
async function classSources(b,width){
 const context=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  const expected=new Set(classLinks.map(([,url])=>url)), requests=new Set();
  const folder='https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/';
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(host))return route.request().resourceType()==='image'?route.abort():route.continue();
   if(url.startsWith(folder)){
    requests.add(url);
    return expected.has(url)?route.fulfill({contentType:'image/svg+xml',body:svg}):route.abort();
   }
   return route.abort();
  });
  const p=await context.newPage();p.setDefaultTimeout(10000);
  await p.goto(host+'#page=classes');
  const root=p.locator('#page-classes.active');
  await root.locator('.class-top--illustrated').first().waitFor();
  assert.equal(await root.locator('.class-top--illustrated').count(),classLinks.length);
  for(const [slug,src] of classLinks){
   const name=slug[0].toUpperCase()+slug.slice(1), card=root.locator('#cls-'+slug);
   await card.getByRole('heading',{name,exact:true}).waitFor();
   const img=card.locator('img.class-background'), link=card.getByRole('link',{name:'Image source for '+name,exact:true});
   assert.equal(await img.getAttribute('src'),src);
   assert.equal(await img.getAttribute('alt'),'');
   assert.equal(await link.getAttribute('href'),src);
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
   assert.equal(await link.getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(await card.getByRole('link',{name:'Class artwork: Grinding Gear Games',exact:true}).getAttribute('href'),'https://pathofexile2.com/about');
   await link.focus();assert.ok(await link.evaluate(el=>el===document.activeElement&&el.tabIndex>=0));
  }
  // The decorative background may start outside the viewport in WPE. Prime one
  // existing intercepted fixture, never modify the production lazy-loading policy.
  await root.locator('img.class-background').first().evaluate(el=>el.loading='eager');
  await p.waitForFunction(()=>document.querySelector('#page-classes.active img.class-background')?.naturalWidth>0);
  assert.ok(requests.size>0);for(const url of requests)assert.ok(expected.has(url),url);
 }finally{await context.close()}
}
async function itemSources(b,width){
 const context=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  const external=[], exactCards=new Set(itemLinks.map(([, ,url])=>url));
  await context.route('**/*',route=>{
   if(route.request().url().startsWith(host))return route.request().resourceType()==='image'?route.abort():route.continue();
   const request=route.request(), url=request.url();
   if(request.resourceType()==='image'&&(approvedMappedArt.has(url)||stableBootArt.some(([, ,file])=>stableBootUrl(file)===url))){
    if(request.headers().referer)external.push('Unexpected referrer: '+url);
    return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'});
   }
   if(request.resourceType()==='image'||exactCards.has(url))external.push(url);
   return route.abort();
  });
  // Embedded WPE has no browser popup manager; capture the trusted keyboard
  // activation at the DOM boundary without loading a remote document or image.
  await context.addInitScript(()=>document.addEventListener('click',event=>{
   const link=event.target.closest?.('[data-item-card-reference], [data-item-icon-links] a, figure[data-catalogue-art] a');
   if(!link)return;
   document.body.dataset.activatedCard=link.href;
   document.body.dataset.trustedCard=String(event.isTrusted);
   event.preventDefault();
  }));
  const p=await context.newPage();p.setDefaultTimeout(10000);
  await p.goto(host);await p.locator('#page-overview.active').waitFor();
  assert.equal(await p.locator('[data-item-card-reference]').count(),0);
  for(const [id,name,url] of itemLinks){
   if(engine==='webkit'&&width===1920)await p.goto('about:blank');
   const hash='#item='+encodeURIComponent(id);
   await p.goto(host+hash);
   const region=p.getByRole('region',{name:name+' item details',exact:true});
   const bodyArt=["base:adorned-coat:regular", "base:belted-coat:regular", "base:maji-platemail:regular", "base:overclad-armour:regular", "base:reckoner-jacket:regular", "base:scholar-s-raiment:regular", "base:umbral-garb:regular"].includes(id);
   const helmetArt=id==='base:plumed-cap:regular';
   const gloveArt=id==='base:destroyer-mitts:regular';
   const bootArt=['base:featherweight-boots:regular','base:threaded-shoes:regular'].includes(id)||
    correctedBoots.some(([key])=>key===id);
   const launchArt=id==='currency:sovereign-iron:regular'||id==='flask:anemic-flask:regular';
   const existingArt=id==='base:scarlet-pendant:regular';
   const featherweight=id==='base:featherweight-boots:regular';
   const inlineNew={"base:monument-greaves:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStr07.webp", "base:leatherplate-boots:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex07.webp", "base:studded-sandals:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt07.webp", "base:elaborate-sandals:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsInt08.webp", "base:flexile-sabatons:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsStrDex05.webp", "base:destroyer-mitts:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStr08.webp", "base:adorned-coat:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDex15.webp", "base:belted-coat:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDex14.webp", "base:overclad-armour:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyStrDex13.webp", "base:reckoner-jacket:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDexInt11.webp", "base:scholar-s-raiment:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyInt12.webp", "base:umbral-garb:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDexInt12.webp", "base:plumed-cap:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Basetypes/HelmetDex11.webp"};
   Object.assign(inlineNew,{'base:rattling-sceptre:regular':'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre01.webp','base:hallowed-sceptre:regular':'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Basetypes/Sceptre13.webp'});
   inlineNew['base:maji-platemail:regular']="https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyStrDex02.webp";
   const newBootArt={"base:bladed-shoes:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDexInt06.webp", "base:embroidered-boots:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex08.webp", "base:gilt-leggings:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr05.webp", "base:pious-leggings:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsIntStr06.webp", "base:threaded-shoes:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDexInt02.webp", "base:velour-shoes:regular": "https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDexInt05.webp"};
   Object.assign(inlineNew,newBootArt);
   Object.assign(inlineNew,{"currency:sovereign-iron:regular":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/PerfectCrimsonIron.webp","flask:anemic-flask:regular":"https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Basetypes/FlaskMana09.webp"});
   if(id==='socketable:legacy-of-horns-of-brynden:regular')inlineNew[id]="https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp";
   if(existingArt)inlineNew[id]='https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp';
   const inlineMapped=featherweight||Object.hasOwn(inlineNew,id);
   const link=region.getByRole('link',{name:inlineMapped?'Exact item on PoE2DB':(launchArt||existingArt)?name+' artwork on PoE2DB':bootArt?name+' artwork on PoE2DB ↗':
    (bodyArt||helmetArt||gloveArt)?name+' stats and artwork on PoE2DB ↗':'View '+name+' on PoE2DB ↗',exact:true});
   await link.waitFor();assert.equal(await link.getAttribute('href'),url);
   if(name==='Chieftain Sword'){
    await region.getByText(/Former filter name: Ancient Greatblade/).waitFor();
    assert.equal(await region.locator('a[href*="Ancient_Greatblade"]').count(),0);
    assert.deepEqual(await region.locator('a[href*="cdn.poe2db.tw"]').evaluateAll(as=>as.map(a=>a.href)),
     ['https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Basetypes/2HSword10.webp']);
   }
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
   if(inlineMapped){
    const art=region.locator('figure[data-catalogue-art]');await art.waitFor();
    assert.equal(await art.locator('img').getAttribute('src'),featherweight?'https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Basetypes/BootsDex08.webp':inlineNew[id]);
    assert.match(await art.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    if(id==='base:maji-platemail:regular')assert.match(await art.locator('figcaption').innerText(),/Shared base artwork.*Artwork: Grinding Gear Games/s);
    if(id==='flask:anemic-flask:regular')assert.match(await art.locator('figcaption').innerText(),/Shared base artwork.*Artwork: Grinding Gear Games/s);
    if(id==='socketable:legacy-of-horns-of-brynden:regular')assert.match(await art.locator('figcaption').innerText(),/Shared base artwork.*Artwork: Grinding Gear Games/s);
    if(featherweight||Object.hasOwn(newBootArt,id)){
     const expectedShared=["base:embroidered-boots:regular", "base:pious-leggings:regular", "base:threaded-shoes:regular", "base:featherweight-boots:regular"];
     const caption=await art.locator('figcaption').innerText();assert.equal(caption.includes('Shared base artwork'),expectedShared.includes(id),id);
    }
    assert.equal(await art.locator('img').getAttribute('referrerpolicy'),'no-referrer');
    assert.equal(await region.locator('[data-boot-art-source],[data-glove-art-source],[data-body-armour-art-source],[data-helmet-art-source]').count(),0);
   }else{
   assert.equal(await region.locator('.item-catalogue-art img, .item-catalogue-art picture, .item-catalogue-art iframe').count(),0);
   }
   const icon={
    'Chieftain Sword':'Weapons/TwoHandWeapons/TwoHandSwords/Basetypes/2HSword10'
   }[name];
   if(icon){
    const refs=region.locator('[data-item-icon-links]');
    await refs.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await refs.getByRole('link').getAttribute('href'),'https://cdn.poe2db.tw/image/Art/2DItems/'+icon+'.webp');
   }else if(bodyArt&&!inlineMapped)await region.locator('[data-body-armour-art-source]').getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
   else if(inlineMapped){
    assert.equal(await region.locator('a[href="'+url+'"]').count(),1);
   }else if(helmetArt||gloveArt||bootArt){
    await region.locator(bootArt?'[data-boot-art-source]':gloveArt?'[data-glove-art-source]':'[data-helmet-art-source]').getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await region.locator('a[href="'+url+'"]').count(),1);
   }
   else if(launchArt||existingArt){
    await region.locator('[data-item-icon-links]').getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await region.locator('a[href="'+url+'"]').count(),1);
   }else await region.getByText('Item card reference; no artwork embedded.',{exact:true}).waitFor();
   assert.equal(await p.locator('[data-item-card-reference]').count(),launchArt||inlineMapped?0:1);
   await link.focus();assert.ok(await link.evaluate(el=>el===document.activeElement&&el.tabIndex>=0));
   if(width===390){
    await p.evaluate(()=>{delete document.body.dataset.activatedCard;delete document.body.dataset.trustedCard;});
    await link.press('Enter');
    assert.equal(await p.locator('body').getAttribute('data-activated-card'),url);
    assert.equal(await p.locator('body').getAttribute('data-trusted-card'),'true');
    assert.equal(new URL(p.url()).hash,hash);
   }
  }
  for(const [slug,name,file] of stableBootArt){
   if(engine==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent('base:'+slug+':regular'));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   const image=panel.locator('.item-catalogue-art img');
   await image.waitFor({state:'attached'});
   await image.scrollIntoViewIfNeeded();
   assert.equal(await image.getAttribute('src'),stableBootUrl(file));
   assert.equal(await panel.getByRole('link',{name:'Exact item on PoE2DB'}).getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
   assert.equal(await panel.locator('[data-boot-art-source]').count(),0,name);
  }
  if(engine==='webkit'&&width===1920)await p.goto('about:blank');
  for(const [slug,name,path,expected] of [
   ['ornate-buckler','Ornate Buckler','Offhand/Shields/',['Buckler11','Buckler03']],
   ['shrine-sceptre','Shrine Sceptre','Weapons/OneHandWeapons/Scepters/Basetypes/',['Sceptre06a','Sceptre06b','Sceptre06c']]
  ]){
   await p.goto(host+'#item='+encodeURIComponent('base:'+slug+':regular'));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   const refs=panel.locator('[data-item-icon-links]');
   await refs.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
   assert.deepEqual(await refs.locator('a').evaluateAll(as=>as.map(a=>a.href)),
    expected.map(file=>'https://cdn.poe2db.tw/image/Art/2DItems/'+path+file+'.webp'));
   assert.equal(await panel.locator('[data-item-card-reference]').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
   assert.equal(await panel.locator('.item-catalogue-art img').count(),0);
  }
  for(const [id,name,slug] of [
    ['fragment:sevira-s-first-signet:regular',"Sevira's First Signet",'Seviras_First_Signet'],
    ['currency:crimson-copper:regular','Crimson Copper','Crimson_Copper']]){
   if(engine==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent(id));
   const held=p.getByRole('region',{name:name+' item details',exact:true});
   const loaded=held.getByRole('link',{name:'Read GGG filter notice ↗',exact:true});
   await loaded.waitFor();
   if(id==='fragment:sevira-s-first-signet:regular'){
    const art=held.locator('figure[data-catalogue-art]');
    await art.waitFor();
    assert.equal(await art.locator('img').getAttribute('src'),"https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/SevirasFirstSignet.webp");
    assert.equal(await art.locator('img').getAttribute('referrerpolicy'),'no-referrer');
    assert.equal(await art.getByRole('link',{name:'Exact item on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.match(await art.locator('figcaption').innerText(),/Artwork: Grinding Gear Games/);
    assert.equal(await held.locator('[data-item-card-reference],[data-item-icon-links]').count(),0,id);
    assert.equal(await held.locator('a[href="https://poe2db.tw/us/'+slug+'"]').count(),1,id);
   }else{
    const art=held.locator('[data-item-icon-links]');
    await art.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
    assert.equal(await art.getByRole('link',{name:name+' artwork on PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.equal(await held.locator('[data-item-card-reference], .item-catalogue-art img').count(),0,id);
   }
  }
  for(const [slug,name,version,file] of [
   ["echo-of-kalandra","Echo of Kalandra","1.0","https://vaal.tools/uniques/echo_of_kalandra/"],
   ["graveturn-bell","Graveturn Bell","1.0","https://vaal.tools/uniques/graveturn_bell/"],
   ["hinekora-s-will","Hinekora's Will","1.0","https://vaal.tools/uniques/hinekora_s_will/"],
   ["penance","Penance","1.0","https://vaal.tools/uniques/penance/"],
   ["requiem","Requiem","1.0","https://vaal.tools/uniques/requiem/"],
   ["seven-league-step","Seven-League Step","1.0","https://vaal.tools/uniques/seven_league_step/"],
   ["silver-wolves-heirloom","Silver Wolves Heirloom","1.0","https://vaal.tools/uniques/silver_wolves_heirloom/"],
   ["the-honoured-dead","The Honoured Dead","1.0","https://vaal.tools/uniques/the_honoured_dead/"],
   ['blue-tongue','Blue Tongue','1.0','https://vaal.tools/uniques/bluetongue/'],
   ['ervig-s-ruin',"Ervig's Ruin",'1.0','https://vaal.tools/uniques/ervig_s_cane/'],
   ['kalandra-s-touch',"Kalandra's Touch",'1.0','https://vaal.tools/uniques/kalandra_s_touch/'],
   ['megalomaniac','Megalomaniac','1.0','https://vaal.tools/uniques/megalomaniac/']
  ]){
   await p.goto(host+'#item='+encodeURIComponent('unique:'+slug+':regular'));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   const promoted={
    'hinekora-s-will':['Hinekoras_Will','Amulets/Uniques/HinekorasFarsight.webp'],
    'seven-league-step':['Seven-League_Step','Armours/Boots/Uniques/SevenLeagueStep.webp'],
    'the-honoured-dead':['The_Honoured_Dead','Armours/Helmets/Uniques/DevotionHelm.webp'],
    'blue-tongue':['Bluetongue','Weapons/OneHandWeapons/OneHandSwords/Uniques/Bluetongue.webp'],
    'ervig-s-ruin':['Ervigs_Cane','Weapons/TwoHandWeapons/Staves/Uniques/ErvigsRuin.webp'],
    'penance':['Penance','Weapons/TwoHandWeapons/Crossbows/Uniques/VampiricCrossbow.webp'],
    'kalandra-s-touch':['Kalandras_Touch','Rings/MirrorRing.webp'],
    'megalomaniac':['Megalomaniac','Jewels/DeliriumJewel.webp']
   }[slug];
   if(promoted){
    const fig=panel.locator('.item-catalogue-art figure.entry-art'),img=fig.locator('img');
    await img.waitFor();
    assert.equal(await img.getAttribute('src'),'https://cdn.poe2db.tw/image/Art/2DItems/'+promoted[1],slug);
    assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer',slug);
    assert.equal(await img.count(),1,slug);
    assert.equal(await fig.locator('figcaption a').getAttribute('href'),'https://poe2db.tw/us/'+promoted[0],slug);
    assert.match(await fig.locator('figcaption').innerText(),/Grinding Gear Games/);
    const thumb=p.locator('[data-item-card-art="unique:'+slug+':regular"]');
    assert.equal(await thumb.count(),1,slug);
    assert.equal(await panel.locator('.item-catalogue-art [data-item-icon-links]').count(),0,slug);
    const sourceLinks=panel.locator('[aria-live="polite"]').getByRole('link',{name:'Vaal item data ↗',exact:true});
    if(['blue-tongue','ervig-s-ruin'].includes(slug)){
     assert.deepEqual(await sourceLinks.evaluateAll(links=>links.map(link=>link.href)),[file,file],slug);
     assert.equal(await panel.locator('[data-item-icon-links],a[data-unique-artwork-reference]').count(),0,slug);
    }else if(slug==='kalandra-s-touch'||slug==='megalomaniac'){
     const witness=panel.locator(slug==='kalandra-s-touch'?'[data-current-named-ring-copies]':'[data-current-accessory-base]');
     if(slug==='kalandra-s-touch'){
      assert.equal(await witness.getByRole('link',{name:'Documented copy ↗',exact:true}).getAttribute('href'),'https://www.poebuilds.cc/poe2/build/yct_OimNa_g');
      assert.match(await witness.innerText(),/Current documented copy state.*Mirrored/s);
     }else assert.equal(await witness.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),file);
     assert.equal(await panel.locator('[data-item-icon-links],a[data-unique-artwork-reference]').count(),0,slug);
    }else {
     assert.equal(await sourceLinks.getAttribute('href'),file);
     if(slug==='penance'){
      const range=panel.locator('[data-item-projected-grant-range="graven_stakes"]');
      assert.equal(await range.count(),1);
      assert.match(await range.innerText(),/Load Graven Stakes.*Which levels you can find isn’t confirmed/);
      const rangeLink=range.getByRole('link',{name:'1.0.0c item data ↗',exact:true});
      assert.equal(await rangeLink.count(),1);
      assert.equal(await rangeLink.getAttribute('href'),file);
      assert.equal(await panel.locator('a[href="'+file+'"]').count(),2,slug);
     }
    }
    continue;
   }
   const refs=panel.locator('.item-catalogue-art [data-item-icon-links]');
   await refs.getByText(version+' artwork',{exact:true}).waitFor();
   await refs.getByText('Artwork: Grinding Gear Games',{exact:true}).waitFor();
   assert.deepEqual(await refs.evaluate(el=>[getComputedStyle(el).display,getComputedStyle(el).columnGap]),['flex','12px']);
   assert.ok(await refs.getByRole('link').evaluate(a=>a.offsetHeight>=44&&a.offsetWidth>=44&&getComputedStyle(a).minHeight==='44px'));
   const href=file.startsWith('https:')?file:'https://github.com/repoe-fork/poe2/blob/'+file;
   assert.equal(await refs.getByRole('link').getAttribute('href'),href);
   const exactTypedSourceReuse=['hinekora-s-will','penance','seven-league-step','the-honoured-dead'].includes(slug);
   assert.equal(await refs.locator('a[href="'+href+'"]').count(),1,slug+' exactly one credited art link');
   const exactPenanceRange=slug==='penance';
   assert.equal(await panel.locator('a[href="'+href+'"]').count(),1+Number(exactTypedSourceReuse)+Number(exactPenanceRange),slug);
   if(exactPenanceRange){
    const range=panel.locator('[data-item-projected-grant-range="graven_stakes"]');
    assert.equal(await range.count(),1);
    assert.match(await range.innerText(),/Load Graven Stakes.*Which levels you can find isn’t confirmed/);
    const rangeLink=range.getByRole('link',{name:'1.0.0c item data ↗',exact:true});
    assert.equal(await rangeLink.count(),1);
    assert.equal(await rangeLink.getAttribute('href'),href);
   }
   if(exactTypedSourceReuse){
    assert.equal(await panel.locator('[aria-live="polite"]').getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),href);
   }
   assert.equal(await panel.locator('.item-catalogue-art img, .item-catalogue-art iframe').count(),0);
  }
  await p.goto(host+'#item='+encodeURIComponent('unique:rise-of-the-phoenix:regular'));
  const shield=p.getByRole('region',{name:'Rise of the Phoenix item details',exact:true});
  const figure=shield.locator('.item-catalogue-art figure.entry-art');
  await figure.waitFor();
  const image=figure.locator('img');
  await image.evaluate(x=>x.decode());
  assert.equal(await image.getAttribute('src'),'https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/RisenPhoenix.webp');
  assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer');
  assert.equal(await figure.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Rise_of_the_Phoenix');
  assert.match(await figure.locator('figcaption').innerText(),/Artwork matched to 1[.]0[.]1 item · PoE2DB · © Grinding Gear Games/);
  const source=shield.locator('[data-shield-rolls] a[href="https://poe2db.tw/us/Rise_of_the_Phoenix"]');
  assert.equal(await source.count(),1);
  assert.ok(await source.evaluate(a=>a.offsetHeight>=44&&a.offsetWidth>=44));
  assert.equal(await source.innerText(),'Selected 1.0 rolls · PoE2DB ↗');
  assert.equal(await shield.locator('a[href="https://poe2db.tw/us/Rise_of_the_Phoenix"]').count(),2);
  assert.equal(await shield.locator('[data-item-icon-links]').count(),0);
  await p.locator('[data-item-card-art="unique:rise-of-the-phoenix:regular"]').waitFor({state:'attached'});
  assert.equal(await shield.locator('.item-catalogue-art img').count(),1);
  assert.equal(await shield.locator('.item-catalogue-art iframe').count(),0);
  assert.deepEqual(external,[],'no unapproved images, image referrers, or externally fetched reference cards');
 }finally{await context.close()}
}
async function supportSources(b,width){
 const items=[
  ['p100-sup-sys1-fan-the-flames-i','Fan the Flames I','Fan_The_Flames','FantheFlamesSupportGem.webp'],
  ['p100-sup-sys1-living-lightning-i','Living Lightning I','Living_Lightning','LivingLightningSupportGem.webp'],
  ['p100-support-review-mark-for-death','Mark for Death I','Mark_for_Death','SingleOutSupportGem.webp']
 ];
 const prefix='https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/';
 const expected=new Set(items.map(([, , ,file])=>prefix+file)), seen=new Set(), unexpected=[];
 const context=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  await context.route('**/*',route=>{
   const req=route.request(),url=req.url();
   if(url.startsWith(host))return req.resourceType()==='image'?route.abort():route.continue();
   if(req.resourceType()==='image'&&(expected.has(url)||approvedMappedArt.has(url))){
    if(req.headers().referer)unexpected.push('Unexpected referrer: '+url);
    if(expected.has(url))seen.add(url);
    return route.fulfill({contentType:'image/svg+xml',body:svg});
   }
   if(req.resourceType()==='image')unexpected.push(url);
   return route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);
  for(const [id,name,slug,file] of items){
   await page.goto(host+'#'+id);
   const selector='.entry-row.highlight[data-eid="'+id+'"]';
   const row=page.locator(selector),fig=row.locator('[data-entry-art]');
   const img=fig.locator('img'),caption=fig.locator('figcaption');
   const old='https://poe2db.tw/us/'+slug,correct=old+'_I';
   await img.waitFor({state:'attached'});await img.evaluate(el=>el.loading='eager');
   await page.waitForFunction(s=>document.querySelector(s+' [data-entry-art] img')?.naturalWidth>0,selector);
   assert.equal(await img.getAttribute('src'),prefix+file);
   assert.match(await caption.innerText(),/Artwork: Grinding Gear Games/);
   assert.equal(await caption.locator('a').getAttribute('href'),correct);
   assert.equal(await row.getByRole('link',{name:name+' (card may predate 1.0) on PoE2DB',exact:true}).getAttribute('href'),correct);
   assert.equal(await row.locator('a[href="'+old+'"]').count(),0);
   assert.doesNotMatch(await caption.innerText(),/1.0 preview artwork|1.0 skill-card artwork/);
  }
  assert.deepEqual(seen,expected);
  assert.deepEqual(unexpected,[],'no unapproved support/card images or image referrers');
 }finally{await context.close()}
}
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of (process.env.WIDTHS||'390,1920').split(',').map(Number)){
  await classSources(b,width);await itemSources(b,width);await supportSources(b,width);
  console.log('PASS',engine,width,'class sources, exact item and variant links, zero artwork downloads, corrected support art');
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
