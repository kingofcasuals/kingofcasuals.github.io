'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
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
   const a=await card('arakaali-s-gift',"Arakaali's Gift");
   await assertNamedCharmProfile(a,'unique:arakaali-s-gift:regular');
   const old=a.locator('[data-item-before-comparison]');
   await old.locator('summary').focus();await p.keyboard.press('Enter');
   assert.equal(await old.evaluate(x=>x.open),true);
   assert.equal(await old.locator('dd').evaluate(x=>x.firstChild.textContent),'15–20%');
   const u=await card('undying-hate','Undying Hate'),uBase=u.locator('[data-current-accessory-base]');
   await uBase.waitFor();
   assert.match(await uBase.innerText(),/Base: Timeless Jewel/);
   assert.equal(await uBase.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/undying_hate/');
   const lineage=uBase.getByText('Tribute lineage (one per copy)',{exact:true});
   assert.equal(await lineage.locator('+ dd').innerText(),'Amanamu, Kulemak, Kurgal, Tecrod, or Ulaman');
   const keystones=uBase.getByText('Keystone by tribute lineage',{exact:true}).locator('+ dd');
   assert.equal(await keystones.evaluate(el=>el.firstChild.textContent),'Amanamu: Sacrifice of Flesh; Kulemak: Sacrifice of Loyalty; Kurgal: Sacrifice of Mind; Tecrod: Sacrifice of Blood; Ulaman: Sacrifice of Sight.');
   assert.equal(await keystones.getByRole('link',{name:'Named Keystone mappings ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Undying_Hate#:~:text=Sacrifice%20of%20Flesh');
   const tribute=uBase.getByText('Souls in tribute (displayed range)',{exact:true}).locator('+ dd');
   assert.equal(await tribute.evaluate(el=>el.firstChild.textContent),'79–30,977 souls for the lineage shown on the jewel.');
   assert.equal(await tribute.getByRole('link').getAttribute('href'),'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/mods.json#L452670-L452719');
   assert.doesNotMatch(await u.innerText(),/30977|8,?000|Required level|does not require a level/);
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
