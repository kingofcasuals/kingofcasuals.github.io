'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  for(const gem of ['Ruby','Emerald','Sapphire','Diamond']){
   const id='base:time-lost-'+gem.toLowerCase()+':regular';
   await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=page.getByRole('region',{name:'Time-Lost '+gem+' item details',exact:true});
   const facts=pane.locator('[data-reviewed-properties]');
   const row=facts.getByText('Radius mechanic',{exact:true}).locator('+ dd');
   await row.waitFor();
   assert.equal(await row.evaluate(el=>el.firstChild.textContent.trim()),'Its rolled modifiers can affect Passive Skills near the allocated Jewel Socket.');
   assert.equal(await row.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Time-Lost_'+gem);
   assert.doesNotMatch(await pane.innerText(),/Radius: Small|Radius: Large|\b1000\b|\b700\b|How to get it|Can drop|required level/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.goto(url+'#item='+encodeURIComponent('crafting:ancient-potent-liquid-melancholy:regular'));
  const craft=page.getByRole('region',{name:/Ancient Potent Liquid Melancholy.*item details/});
  await craft.getByText(/Upgrades a Time-Lost Jewel’s radius to Large/).first().waitFor();
  assert.match(await craft.innerText(),/25% reduced effect of Small Passive Skills in radius/);
  // Current typed observations for exact crafting items, not a replacement for earlier official changes.
  for(const [id,name,slug,dbPage,expected] of [
   ['crafting:ancient-concentrated-liquid-fear:regular','Ancient Concentrated Liquid Fear','ancient_concentrated_liquid_fear','Ancient_Concentrated_Liquid_Fear',[/Rare Time-Lost Jewel.*guaranteed Crafted modifier/,/Notable Passive Skills in Radius also grant/,/Ruby, Sapphire, Emerald: 6–9% increased Critical Damage Bonus/]],
   ['crafting:concentrated-liquid-fear:regular','Concentrated Liquid Fear','concentrated_liquid_fear','Concentrated_Liquid_Fear',[/Rare Basic Ruby, Sapphire or Emerald Jewel.*guaranteed Crafted suffix/,/12–18% increased Critical Damage Bonus/,/Instil Amulets at The Withered Willow/]],
   ['crafting:ancient-liquid-despair:regular','Ancient Liquid Despair','ancient_liquid_despair','Ancient_Liquid_Despair',[/Rare Time-Lost Jewel.*guaranteed Crafted modifier/,/Notable Passive Skills in Radius also grant/,/Ruby: Gain 1 Rage on Melee Hit/,/Sapphire: 3–5% increased Skill Effect Duration/,/Emerald: 4–6% increased Magnitude of Ailments you inflict/]],
   ['crafting:ancient-potent-liquid-melancholy:regular','Ancient Potent Liquid Melancholy','ancient_potent_liquid_melancholy','Ancient_Potent_Liquid_Melancholy',[/Rare Time-Lost Ruby, Sapphire, Emerald or Diamond.*guaranteed Crafted prefix/]],
   ['currency:fracturing-orb:regular','Fracturing Orb','fracturing_orb','Fracturing_Orb',[/Randomly fractures one eligible modifier on a Rare item with at least 4 Fracturable Modifiers, locking it in place/,/Cannot be used on already Fractured items/]],
   ['crafting:essence-of-the-breach:regular','Essence of the Breach','essence_of_the_breach','Essence_of_the_Breach',[/Rare ring or amulet.*guaranteed Fractured Crafted prefix: \+20% to Maximum Quality/]]
  ]){
   if(width!==390&&id!=='crafting:ancient-potent-liquid-melancholy:regular'&&id!=='crafting:concentrated-liquid-fear:regular'&&id!=='currency:fracturing-orb:regular')continue;
   await page.goto(url+'#item='+encodeURIComponent(id));
   const pane=page.getByRole('region',{name:name+' item details',exact:true}),value=pane.locator('[data-item-current-crafting101]');
   await value.waitFor();
   assert.equal(await value.count(),1,id);
   assert.equal(await value.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).count(),1,id);
   const rendered=await value.innerText();
   for(const pattern of expected)assert.match(rendered,pattern,id);
   assert.doesNotMatch(rendered,/Delirious|Runic Splinter|Drop level|Requires level|Very Large|\b300\b/i,id);
   if(id!=='crafting:ancient-potent-liquid-melancholy:regular')assert.doesNotMatch(rendered,/Diamond/,id);
   if(id==='crafting:essence-of-the-breach:regular')assert.doesNotMatch(rendered,/Belt|Martial Weapon/,id);
   for(const [label,source] of [['Vaal Tools · 1.0.1 item data ↗','https://vaal.tools/currency/'+slug+'/'],['PoE2DB · exact item ↗','https://poe2db.tw/us/'+dbPage]]){
    const link=value.getByRole('link',{name:label,exact:true});
    assert.equal(await link.getAttribute('href'),source,id);
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
    await link.focus();assert.equal(await link.evaluate(el=>el===document.activeElement),true,id);
   }
   assert.ok(await pane.locator('a[href^="https://pathofexile2.com/community/post/683"]').count(),id);
   if(id==='crafting:ancient-potent-liquid-melancholy:regular'){
    assert.match(await pane.innerText(),/25% reduced effect of Small Passive Skills in radius/);
    assert.match(await pane.innerText(),/Upgrades a Time-Lost Jewel’s radius to Large/);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
  }
  if(width===390)for(const [id,name] of [['crafting:celestial-alloy:regular','Celestial Alloy'],['crafting:bloodbound-essence:regular','Bloodbound Essence'],['base:time-lost-diamond:regular','Time-Lost Diamond']]){
   await page.goto(url+'#item='+encodeURIComponent(id));
   const pane=page.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();
   await page.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
   assert.equal(await pane.locator('[data-item-current-crafting101]').count(),0,id);
  }
  await page.close(); console.log('PASS',engine,width,'four exact Time-Lost identities and native radius scope; default size/units held; Large crafting separate');
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
