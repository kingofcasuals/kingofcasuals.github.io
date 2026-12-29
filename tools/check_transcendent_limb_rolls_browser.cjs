'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href, pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rows=[
 ['Guarding Arm','8–12% increased Block Chance'],['Combat Arm','6–10% increased Attack Speed'],
 ['Caster Arm','6–10% increased Cast Speed'],['Decrepifying Arm','12–16% increased Curse Magnitudes'],
 ['Deflective Arm','6–10% increased Deflection Rating'],['Commanding Arm','15–25% increased Presence Area of Effect'],
 ['Evasive Leg','20–30% increased Evasion Rating'],['Sprinters Leg','6–10% increased Movement Speed while Sprinting'],
 ['Sturdy Leg','15–25% increased Stun Threshold'],['Surefooted Leg','5–10% reduced Movement Speed Penalty from using Skills while moving'],
 ['Calm Leg','20–30% increased Mana Regeneration Rate while moving'],['Restorative Leg','6–10% of Damage taken Recouped as Life']
];
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  await p.goto(home+'#items');const search=p.getByRole('combobox',{name:'Search item catalogue'});
  const open=p.getByRole('button',{name:'Show items',exact:true});
  if(await open.isVisible())await open.click();
  for(const family of ['Arm','Leg']){
   await search.fill('Transcendent '+family);
   const listed=rows.filter(([name])=>name.endsWith(' '+family));
   for(const [name] of listed)await p.getByRole('button',{name:'Details for '+name,exact:true}).waitFor();
   assert.equal(await p.locator('[data-item-list] button[data-item-id^="limb:"]').count(),listed.length);
   assert.equal(await p.locator('[data-item-list] button[data-item-id^="unique:"]').count(),0);
  }
  for(const [name,value] of rows){
   const id='limb:'+name.toLowerCase().replaceAll(' ','-')+':regular';
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   const fact=pane.getByText('Temporary modifier',{exact:true}).locator('xpath=following-sibling::dd[1]');
   assert.ok((await fact.innerText()).startsWith(value+'.'),name);
   const ctx=pane.getByText('What this is',{exact:true}).locator('xpath=following-sibling::dd[1]');
   assert.match(await ctx.innerText(),/temporary character modifier, not equipment[.] It is lost on death/);
   assert.equal(await ctx.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/Transcendent_limb');
   assert.equal(await fact.getByRole('link').getAttribute('href'),'https://poe2db.tw/us/'+name.replaceAll(' ','_'));
   assert.doesNotMatch(await pane.innerText(),/has incursion limb|guaranteed|Bonded|equip requirement/i);
  }
  await p.goto(home+'#item='+encodeURIComponent('base:knight-armour:regular'),{waitUntil:'commit'});
  const ordinary=p.getByRole('region',{name:'Knight Armour item details',exact:true});await ordinary.waitFor();
  assert.equal(await ordinary.getByText('Temporary modifier',{exact:true}).count(),0);
  await p.close();console.log('PASS',e,width,'two searchable six-entry temporary modifier groups and ordinary gear control');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
