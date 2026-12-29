'use strict';
const {assertNamedBerekRing}=require('./named_berek_ring_witness.cjs');
const assert=require('node:assert/strict');
const { [process.env.GUIDE_BROWSER||'chromium']:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const data=require('../docs/poe2/data/item-range-observations.json');
const regular=data.current_native_base_implicits;
const variants=data.current_base_implicit_variants.items;
const tested={
 'unique:berek-s-grip:regular':["Berek's Grip",['Required level','42','Count as boosted by Shocked Ground if they can be boosted by Elemental Ground Surfaces.']],
 'unique:berek-s-pass:regular':["Berek's Pass",['Required level','42','Count as boosted by Chilled Ground if they can be boosted by Elemental Ground Surfaces.']],
 'unique:berek-s-respite:regular':["Berek's Respite",['Required level','42','Count as boosted by Ignited Ground if they can be boosted by Elemental Ground Surfaces.']],
 'unique:frostbreath:regular':['Frostbreath',['+5% to Critical Hit Chance','Culling Strike against Frozen Enemies','All Damage from Hits with this Weapon Contributes to Freeze Buildup']],
 'unique:olrovasara:regular':['Olrovasara',["On Hitting an enemy, gains maximum added Lightning damage equal to the enemy's Power for 20 seconds, up to a total of 500"]],
 'unique:the-surrender:regular':['The Surrender',['Recover 4% of maximum Life when you Block']],
 'unique:saffell-s-frame:regular':["Saffell's Frame",['Modifiers to Maximum Block Chance instead apply to Maximum Resistances','Cannot Block']],
 'unique:against-the-darkness:regular':['Against the Darkness',['Spirit per Notable in radius','+6–8','30%']]
};
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const width of [320,390,1920]){
  let total=0;
  async function open(id,name,ready,check){
   const page=await browser.newPage({viewport:{width,height:880},reducedMotion:'reduce'});
   page.setDefaultTimeout(15000);
   page.on('pageerror',error=>console.error('item route pageerror',width,id,page.url(),error.stack||error.message));
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded',timeout:30000});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator(ready).first().waitFor();
    if(id==='base:broad-spear:regular'){
     assert.equal(await page.getByRole('combobox',{name:'Search item catalogue'}).inputValue(),'');
     assert.equal(await page.locator('button[data-item-id="base:broad-spear:regular"][aria-expanded="true"]').count(),1,'blank cold Broad Spear route auto-opens its exact item');
    }
    await check(pane);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
    total++;
   }finally{await page.close();}
  }
  for(const [id,x] of Object.entries(regular.items)){
   if(id==='base:guardian-quarterstaff:regular'){
    await open(id,x.name,'[data-item-retired-quarterstaff]',async pane=>{
     const retired=pane.locator('[data-item-retired-quarterstaff]');
     assert.match(await retired.innerText(),/Removed from the 1\.0 loot filter\. These older stats don’t tell us if the item can still drop\./);
     assert.match(await retired.getByRole('link',{name:'Read GGG filter notice ↗'}).getAttribute('href'),/^https:\/\/pathofexile2\.com\/news\/1420#:~:text=/);
     assert.equal(await pane.locator('[data-item-native-base-implicits]').count(),0);
    });
    continue;
   }
   if(width!==390&&!/austere-garb|grasping-mail|barbed-spear|tawhoan|smithing-hammer|calescent-hammer|molten-hammer|crone-knife|hexed-blade|arsonist-s-trap|brazier-trap|conduit-trap|voltaic-trap|temple-spear|striking-spear/.test(id))continue;
   const sel='[data-item-native-base-implicits]';
   await open(id,x.name,sel,async pane=>{
    const section=pane.locator(sel);
    assert.equal(await section.count(),1,id);
    assert.deepEqual(await section.locator('li').allTextContents(),x.modifiers.map(m=>m.text),id);
    assert.equal(await section.locator('a').getAttribute('href'),regular.source,id);
    if(id==='base:striking-spear:regular'){
     assert.deepEqual(await section.locator('li').allTextContents(),['50% of this weapon’s base damage is Lightning']);
     assert.match(await pane.textContent(),/\+20 Spirit\./,id);
     assert.match(await pane.textContent(),/Existing copies do not gain this new implicit\./,id);
     assert.match(await pane.textContent(),/Spear Throw/,id);
    }
    if(id==='base:temple-spear:regular'){
     assert.deepEqual(await pane.locator('[data-item-current-implicits] li').allTextContents(),['+20 to Spirit.'],id);
     assert.match(await pane.textContent(),/Spear Throw/,id);
    }
    if(id==='base:arsonist-s-trap:regular'||id==='base:brazier-trap:regular'){
     assert.deepEqual(await pane.locator('[data-item-current-implicits] li').allTextContents(),
      ['Ignites you inflict spread to other enemies that stay within 1.5 metres for 0.5 seconds.'],id);
    }
   });
  }
  for(const [id,x] of Object.entries(variants)){
   const sel='[data-item-base-implicit-variants]';
   await open(id,x.name,sel,async pane=>{
    const section=pane.locator(sel);
    assert.equal(await section.count(),1,id);
    assert.deepEqual(await section.locator('dt').allTextContents(),x.variants.map(v=>v.label),id);
    assert.deepEqual(await section.locator('dd').allTextContents(),x.variants.map(v=>v.text),id);
    assert.equal(await section.getByRole('link').getAttribute('href'),x.source,id);
   });
  }
  for(const [id,[name,need]] of Object.entries(tested)){
   await open(id,name,id.includes('berek-')?'[data-named-ring-native]':id.includes('against-the-darkness')?'details':id==='unique:the-surrender:regular'?'[data-surrender-current-recovery]':'[data-unique-verified-modifiers]',async pane=>{
    if(id.includes('against-the-darkness')){
      const button=pane.getByText('Patch changes · 1.0.0',{exact:true});
      if(await button.count())await button.click();
    }
    if(id.includes('berek-')){await assertNamedBerekRing(pane,id);return;}
    const text=await pane.textContent();
    for(const keyword of need)assert.ok(text.includes(keyword),id+' missing '+keyword);
    if(id==='unique:the-surrender:regular'){
      assert.equal(text.split(need[0]).length-1,1,'keep one current Recovery line');
      assert.ok(await pane.locator('[data-current-weapon-tooltip] a[href="https://vaal.tools/uniques/the_surrender/"]').count());
      const note=pane.locator('[data-surrender-block-condition]');
      assert.equal(await note.count(),1);
      assert.equal(await note.innerText(),'You recover Life when you Block a hit, not just when you raise the shield.');
      const raise=pane.locator('[data-current-item-reference] a[href="https://vaal.tools/skills/raise_shield/"]');
      assert.equal(await raise.count(),1);
      assert.match(await raise.locator('xpath=parent::dt/following-sibling::dd[1]').innerText(),/Base skill/);
      assert.equal(await pane.locator('[data-current-weapon-tooltip] [data-item-weapon-granted]').getByText('Raise Shield',{exact:true}).count(),0);
    }
   });
  }
  await open('base:vaal-tower-shield:regular','Vaal Tower Shield','[aria-live="polite"] :is(dl,a)',async pane=>{
   const armour=pane.locator('[data-item-base-observation]').getByText('Armour',{exact:true}).locator('+ dd');
   await armour.waitFor();assert.equal(await armour.innerText(),'244');
   assert.equal(await pane.locator('[data-surrender-block-condition]').count(),0);
   assert.doesNotMatch(await pane.innerText(),/recover Life when you Block a hit/);
  });
  console.log('PASS',width,total,'exact current, historical and implicit controls');
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
