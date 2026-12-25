'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['abyssal-cuirass','Abyssal Cuirass',[['Base movement penalty','5%','poe2db.tw/us/Body_Armours#:~:text=Abyssal%20Cuirass']]],
 ['knight-armour','Knight Armour',[['Base movement penalty','4%','poe2db.tw/us/Body_Armours#:~:text=Knight%20Armour']]],
 ['scholar-s-raiment',"Scholar's Raiment",[['Base movement penalty','3%','poe2db.tw/us/Body_Armours#:~:text=Scholar%27s%20Raiment']]],
 ['exquisite-vest','Exquisite Vest',[['Base movement penalty','3% (ignored by this vest)','poe2db.tw/us/Body_Armours#:~:text=Exquisite%20Vest']]],
 ['montante','Montante',[
  ['Weapon range (both variants)','1.6 metres','poe2db.tw/us/Montante'],
  ['Plain Montante','15–20% increased Area of Effect for Attacks','poe2db.tw/us/Two_Hand_Swords'],
  ['Bejewelled Montante','Has Jewel Sockets and cannot gain Augment Sockets','vaal.tools/items/two_hand_sword_montante_2007/']]],
 ['tournament-mail','Tournament Mail',[
  ['Movement speed (all three variants)','4% reduced','vaal.tools/items/body_armour_tournament_mail_2349/'],
  ['Fire variant','+20–25% Fire Resistance','vaal.tools/items/body_armour_tournament_mail_2349/'],
  ['Cold variant','+20–25% Cold Resistance','vaal.tools/items/body_armour_tournament_mail_2350/'],
  ['Lightning variant','+20–25% Lightning Resistance','vaal.tools/items/body_armour_tournament_mail_2351/']]],
 ['ornate-buckler','Ornate Buckler',[
  ['Ornate Buckler variant 1','124 Evasion · 77 Dexterity required · Grants Parry','vaal.tools/items/buckler_ornate_buckler_2575/'],
  ['Ornate Buckler variant 2','148 Evasion · 91 Dexterity required · Grants Parry','vaal.tools/items/buckler_ornate_buckler_3079/']]]
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await b.newPage({viewport:{width,height:width===390?844:1080}});
   page.setDefaultTimeout(8000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   for(const [slug,name,rows] of cases){
    await page.goto(base+'#item='+encodeURIComponent('base:'+slug+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    const reviewed=pane.locator('[data-reviewed-properties]');
    const refs=reviewed.getByRole('heading',{name:'1.0 item references',exact:true});
    await refs.waitFor();
    assert.equal(await reviewed.getByRole('heading',{name:'From the 1.0 game files',exact:true}).count(),1);
    const list=refs.locator('xpath=following-sibling::dl[1]');
    assert.equal(await list.locator('dt').count(),rows.length);
    for(const [label,value,url] of rows){
     const row=list.getByText(label,{exact:true}).locator('xpath=following-sibling::dd[1]');
     assert.ok((await row.innerText()).startsWith(value),label);
     assert.ok((await row.getByRole('link').getAttribute('href')).startsWith('https://'+url),label);
     if(slug==='ornate-buckler')assert.equal(await row.getByRole('link').getAttribute('href'),'https://'+url,label);
    }
    assert.equal(await list.getByText(/Requires Level|obtainable|Drop Location/).count(),0);
    if(slug==='ornate-buckler'){assert.equal(await pane.locator('a[href*="buckler_ornate_buckler_2572"] ,a[href*="buckler_ornate_buckler_3074"]').count(),0);const card=pane.locator('xpath=ancestor::article[1]');assert.equal(await card.locator('[data-item-card-art],[data-standard-item-image-reference]').count(),0);}
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await page.goto(base+'#item='+encodeURIComponent('base:featherweight-boots:regular'));
   const boots=page.getByRole('region',{name:'Featherweight Boots item details',exact:true});
   await boots.getByText('Inventory size',{exact:true}).waitFor();
   assert.equal(await boots.getByText(/Base movement penalty|40% increased Movement Speed/i).count(),0);
   await page.goto(base+'#item='+encodeURIComponent('base:shrine-sceptre:regular'));
   const shrine=page.getByRole('region',{name:'Shrine Sceptre item details',exact:true});
   await shrine.getByText('Requires level 26',{exact:false}).first().waitFor();
   assert.equal(await shrine.getByRole('heading',{name:'1.0 item references'}).count(),0);
   console.log('PASS',engine,width,'body movement, three variant families, unchanged Featherweight Boots, Shrine and separate game-file numbers');
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
