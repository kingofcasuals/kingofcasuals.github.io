'use strict';
const {fixtures:conditionals,assertConditionalAmulet}=require('./named_conditional_amulet_witness.cjs');
const {fixtures:copyAmulets,assertCurrentCopyAmulet}=require('./named_current_copy_amulet_witness.cjs');
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',url=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const cases=[
 ['fixation-of-yix','Fixation of Yix','fixation_of_yix',true,'Who gets the ally bonuses',
  'Your minions and party allies can benefit while they are in your Presence. You do not count as your own ally, so the four listed ally bonuses do not apply to you.',
  'https://vaal.tools/mechanics/allies/',/\+100 to maximum Life[\s\S]*50% reduced Presence Area of Effect/,
  /Allies in your Presence have 30–50% increased Critical Hit Chance/i,null],
 ['surefooted-sigil','Surefooted Sigil','surefooted_sigil',true,'Dodge Roll bonus duration',
  'Recently means the last 4 seconds here. That is the Evasion bonus window after a Dodge Roll, not a duration for Agility.',
  'https://poe2db.tw/us/Recently',/\+1 metre to Dodge Roll distance[\s\S]*50% increased/,
  /Skills that leap into the air grant Agility on landing/i,['Dexterity','5–15 points','https://pathofexile2.com/community/post/683#:~:text=Surefooted%20Sigil']],
 ['immaculate-adherence','Immaculate Adherence','immaculate_adherence',true,'Divinity regeneration timing',
  'The listed base-Divinity regeneration rate is per second. Divinity pays skill costs, but damage still drains Mana before Life.',
  'https://poe2db.tw/us/Divinity',/Cannot have Energy Shield[\s\S]*8% of Base Divinity/,
  /50% reduced Maximum Divinity per equipped Corrupted item/i,['Divinity regeneration rate','25% of base Divinity','https://pathofexile2.com/community/post/683#:~:text=Immaculate%20Adherence']],
 ['icefang-s-orbit',"Icefang's Orbit",'icefang_orbit',true,'You still need a way to Poison',
  'The current ring does not grant a chance to Poison on Hit. If you want the Poisoned-target Chill effect, bring a separate way to Poison the target.',
  'https://vaal.tools/uniques/icefang_orbit/#:~:text=No%20longer%20has',/25–35% increased Magnitude of Poison you inflict/,
  /All damage taken from Hits while Poisoned contributes to Magnitude of Chill on you[\s\S]*All damage from Hits against Poisoned targets contributes to Chill magnitude/i,
  ['Poison chance on hit','10–20% chance','https://pathofexile2.com/community/post/683#:~:text=Icefang%27s%20Orbit']],
];
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.waitFor();
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   for(const [slug,name,sourceSlug,reuse,label,text,href,first,second,older] of cases){
    const pane=await open('unique:'+slug+':regular',name);
    const current=pane.locator('[data-current-accessory-base]');
    await current.waitFor();
    assert.deepEqual(await current.locator('dt').allTextContents(),[label]);
    const dd=current.locator('dd');
    assert.equal(await dd.evaluate(e=>e.firstChild.textContent),text);
    assert.equal(await dd.locator('a').getAttribute('href'),href);
    const source='https://vaal.tools/uniques/'+sourceSlug+'/';
    assert.equal(await pane.locator('a[href="'+source+'"]').count(),1,slug);
    if(reuse){
     assert.equal(await current.locator('p').count(),0,slug);
     if(Object.hasOwn(copyAmulets,'unique:'+slug+':regular')){
      const profile=await assertCurrentCopyAmulet(pane,'unique:'+slug+':regular');
      assert.equal(await profile.locator('a[href="'+source+'"]').count(),1,slug);
     }else if(Object.hasOwn(conditionals,'unique:'+slug+':regular')){
      const profile=await assertConditionalAmulet(pane,'unique:'+slug+':regular');
      assert.equal(await profile.locator('a[href="'+source+'"]').count(),1,slug);
     }else if(slug==='icefang-s-orbit'){
      const profile=pane.locator('[data-named-ring-native]');
      assert.equal(await profile.locator('a[href="'+source+'"]').count(),1,slug);
      assert.equal(await profile.locator('.item-detail-requirements').textContent(),'Equip requirements: level 36');
      assert.equal(await profile.getByRole('link',{name:'Equip requirement source ↗',exact:true}).getAttribute('href'),
       'https://poe2db.tw/us/Icefang_Orbit#:~:text=ChilledWhilePoisoned');
      assert.deepEqual(await profile.locator('ul').first().locator('li').allTextContents(),['Adds 1 to 4 Physical Damage to Attacks']);
      assert.deepEqual(await profile.locator('ul').last().locator('li').allTextContents(),[
       'Adds (5–7) to (9–13) Physical Damage to Attacks','+20–30 to Dexterity','25–35% increased Magnitude of Poison you inflict',
       'All Damage taken from Hits while Poisoned Contributes to Magnitude of Chill on you',
       'All Damage from Hits against Poisoned targets Contributes to Chill Magnitude'
      ]);
      assert.doesNotMatch(await profile.innerText(),/chance to Poison|Shatter|while Bleeding/i,slug);
     }else assert.equal(await pane.locator('[data-unique-verified-facts] a[href="'+source+'"]').count(),1,slug);
    }else assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),source);
    const rendered=await pane.innerText();
    assert.match(rendered,first,slug);
    assert.match(rendered,second,slug);
    if(older){
     const past=pane.locator('[data-item-before-comparison]');
     assert.equal(await past.getAttribute('open'),null,slug);
     await past.locator('summary').focus(); await page.keyboard.press('Enter');
     const value=past.getByText(older[0],{exact:true}).locator('+ dd');
     assert.equal((await value.evaluate(x=>x.firstChild.textContent)).trim(),older[1],slug);
     assert.equal(await past.getByRole('link',{name:'GGG patch comparison ↗'}).getAttribute('href'),older[2],slug);
     assert.doesNotMatch(await current.innerText(),/25% of base Divinity|10–20% chance|Agility lasts/i,slug);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),slug);
   }
   const ordinary=await open('base:stellar-amulet:regular','Stellar Amulet');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/Who gets the ally bonuses/);
   console.log('PASS',engine,width,'four exact active-role details, one named reference per item, three distinct older disclosures, and an ordinary base negative');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
