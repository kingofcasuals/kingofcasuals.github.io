'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const card=async (slug,name)=>{
    await p.goto(base+'#item='+encodeURIComponent('unique:'+slug+':regular'),{waitUntil:'commit'});
    return p.getByRole('region',{name:name+' item details',exact:true});
   };
   const a=await card('arakaali-s-gift',"Arakaali's Gift"),use=a.locator('[data-unique-use]');
   await use.waitFor({timeout:18000});
   assert.deepEqual(await use.locator('dt').allTextContents(),['Trigger','On use','Also on use']);
   assert.deepEqual(await use.locator('dd').evaluateAll(nodes=>nodes.map(x=>x.firstChild.textContent)),[
    'You become Poisoned.','Recover Mana equal to 15–20% of your Life Flask’s recovery amount.',
    'Recover Life equal to 40–60% of your Mana Flask’s recovery amount.',
   ]);
   assert.equal(await use.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Arakaalis_Gift');
   assert.equal(await use.locator('[data-arakaali-current-life] a').getAttribute('href'),'https://vaal.tools/uniques/arakaali_s_gift/');
   assert.doesNotMatch(await use.innerText(),/Divine Orb|Pragmatism|Recover Life equal to 15–20|Requires level|Charges consumed/);
   const old=a.locator('[data-item-before-comparison]');
   assert.equal(await old.evaluate(x=>x.open),false);
   await old.locator('summary').focus();await p.keyboard.press('Enter');
   assert.deepEqual(await old.locator('dt').allTextContents(),['Life recovered relative to mana flask']);
   assert.equal(await old.locator('dd').evaluate(x=>x.firstChild.textContent),'15–20%');
   assert.equal(await old.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Arakaali%27s%20Gift');
   assert.equal(await a.locator('[data-item-official-changes]').getByText(/A Divine Orb can update the roll on older copies/).count(),1);
   const u=await card('undying-hate','Undying Hate'),uBase=u.locator('[data-current-accessory-base]');
   await uBase.waitFor();
   assert.match(await uBase.innerText(),/Base: Timeless Jewel/);
   assert.equal(await uBase.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/undying_hate/');
   const lineage=uBase.getByText('Tribute lineage (one per copy)',{exact:true});
   assert.equal(await lineage.locator('+ dd').innerText(),'Amanamu, Kulemak, Kurgal, Tecrod, or Ulaman');
   const keystones=uBase.getByText('Keystone by tribute lineage',{exact:true}).locator('+ dd');
   assert.equal(await keystones.evaluate(el=>el.firstChild.textContent),'Amanamu: Sacrifice of Flesh; Kulemak: Sacrifice of Loyalty; Kurgal: Sacrifice of Mind; Tecrod: Sacrifice of Blood; Ulaman: Sacrifice of Sight.');
   assert.equal(await keystones.getByRole('link',{name:'Named Keystone mappings ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Undying_Hate#:~:text=Sacrifice%20of%20Flesh');
   assert.doesNotMatch(await u.innerText(),/30977|8000|Required level|does not require a level/);
   assert.equal(await u.locator('[data-item-acquisition] a').getAttribute('href'),'https://poe2db.tw/us/Vessel_of_Kulemak#:~:text=Undying%20Hate');
   assert.match(await u.locator('[data-reviewed-properties]').innerText(),/Historic jewel limit[\s\S]*Very Large/);
   const g=await card('grand-spectrum','Grand Spectrum'),earlier=g.locator('[data-accessory-earlier-patch]');
   await earlier.waitFor();
   const refs=g.getByRole('heading',{name:'1.0 item references',exact:true}).locator('xpath=following-sibling::dl[1]');
   assert.deepEqual(await refs.locator('dt').evaluateAll(nodes=>nodes.map(x=>[x.textContent,x.nextElementSibling.firstChild.textContent.trim(),x.nextElementSibling.querySelector('a').href])),[
    ['Ruby variant','2% increased Maximum Life per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_ruby/'],
    ['Emerald variant','2% increased Spirit per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_emerald/'],
    ['Sapphire variant','+6% to all Elemental Resistances per socketed Grand Spectrum','https://vaal.tools/uniques/grand_spectrum_sapphire/'],
   ]);
   assert.equal(await earlier.evaluate(x=>x.open),false);
   await earlier.locator('summary').focus();await p.keyboard.press('Enter');
   assert.match(await earlier.innerText(),/Sapphire only:.*\+4% to \+6%/);
   assert.equal(await earlier.getByRole('link').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Grand%20Spectrums%20now%20roll');
   assert.doesNotMatch(await refs.innerText(),/\+4%|Requirements|0\.4\.0/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',e,width,'three exact named cases');await p.close();
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
