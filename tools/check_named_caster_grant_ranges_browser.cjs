'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const positives=[
 ['font-of-power','Font of Power','Omen Sceptre','Malice','font_of_power','malice'],
 ['sanguine-diviner','Sanguine Diviner','Bone Wand','Bone Blast','sanguine_diviner','bone_blast'],
 ['the-wicked-quill','The Wicked Quill','Withered Wand','Chaos Bolt','the_wicked_quill','chaos_bolt'],
 ['sire-of-shards','Sire of Shards','Chiming Staff','Sigil of Power','sire_of_shards','sigil_of_power'],
 ['enezun-s-charge',"Enezun's Charge",'Volatile Wand','Volatile Dead','enezun_s_charge','volatile_dead'],
 ['taryn-s-shiver',"Taryn's Shiver",'Gelid Staff','Freezing Shards','taryn_s_shiver','freezing_shards'],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[1920,1080]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const item=async(id,name)=>{
   await p.goto(base+'#item='+encodeURIComponent(id));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   // Wait for the exact panel's full immutable profile, not its loading shell.
   await panel.locator('.entry-detail-inner > [aria-live="polite"] dt').first().waitFor();
   return panel;
  };
  for(const [slug,name,itemBase,skill,itemSlug,skillSlug] of positives){
   const panel=await item('unique:'+slug+':regular',name);
   const current=panel.locator('[data-current-item-reference]');
   const stat=panel.locator('[data-current-weapon-tooltip="1.0.0b"]');
   await stat.waitFor();
   assert.match(await stat.innerText(),new RegExp(itemBase));
   const row=current.locator('dd').filter({has:p.locator('[data-named-caster-grant-range="'+skillSlug+'"]')});
   const note=row.locator('[data-named-caster-grant-range]');
   await note.waitFor();
   assert.equal(await panel.locator('[data-named-caster-grant-range]').count(),1);
   assert.equal(await panel.locator('[data-burden-sigil-range]').count(),0);
   assert.equal(await row.locator('xpath=preceding-sibling::dt[1]').getByRole('link').innerText(),skill+' ↗');
   assert.match(await note.innerText(),/1\.0\.0c item data lists skill levels 1–20, not character level requirements\. Which levels you can find isn’t confirmed\./);
   const source=note.getByRole('link',{name:'1.0.0c grant source ↗'});
   assert.equal(await source.getAttribute('href'),'https://vaal.tools/uniques/'+itemSlug+'/');
   assert.equal(await source.getAttribute('target'),'_blank');
   assert.equal(await stat.locator('[data-named-caster-grant-range]').count(),0);
   assert.equal(await row.locator('xpath=preceding-sibling::dt[1]').getByRole('link').getAttribute('href'),'https://vaal.tools/skills/'+skillSlug+'/');
   if(slug==='font-of-power'){
    assert.match(await stat.innerText(),/Required level\s+16/);
    assert.match(await stat.innerText(),/Party Member in your Presence casts a Spell, sacrifice 20% of Mana/i);
   }
   const common=await item('base:'+itemBase.toLowerCase().replaceAll(' ','-')+':regular',itemBase);
   assert.equal(await common.locator('[data-named-caster-grant-range]').count(),0);
   assert.equal(await common.locator('[data-burden-sigil-range]').count(),0);
   if(slug==='font-of-power'){
    await common.getByText('Base skill level: 5',{exact:false}).waitFor();
    assert.doesNotMatch(await common.innerText(),/sacrifice 20% of Mana/i);
   }
  }
  for(const [slug,name] of [['the-burden-of-shadows','The Burden of Shadows'],['mj-lner','Mjölner'],['the-searing-touch','The Searing Touch']]){
   const panel=await item('unique:'+slug+':regular',name);
   await panel.locator('[data-current-item-reference] dd').first().waitFor();
   assert.equal(await panel.locator('[data-named-caster-grant-range]').count(),0);
   const range=panel.locator('[data-burden-sigil-range]');
   if(slug==='the-burden-of-shadows'){
    await range.waitFor();assert.equal(await range.count(),1);
    assert.match(await range.innerText(),/Levels 1–20 in the 1\.0\.0c item data.*isn’t confirmed/);
    assert.equal(await range.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/the_burden_of_shadows/');
    const sigil=panel.locator('[data-current-item-reference] a[href="https://vaal.tools/skills/sigil_of_power/"]');
    assert.equal(await sigil.count(),1);
    assert.match(await sigil.locator('xpath=parent::dt/following-sibling::dd[1]').innerText(),/^Base skill/);
    assert.equal(await panel.locator('[data-current-weapon-tooltip] [data-burden-sigil-range]').count(),0);
   }else assert.equal(await range.count(),0);
   if(slug==='the-searing-touch'){
    const stat=panel.locator('[data-current-weapon-tooltip="1.0.0b"]');
    const equip=stat.locator('dt').filter({hasText:/^Intelligence required$/}).locator('xpath=following-sibling::dd[1]');
    assert.equal(await equip.innerText(),'31');
    await panel.locator('[data-current-item-reference]').getByRole('link',{name:'Solar Orb ↗',exact:true}).waitFor();
   }
  }
  console.log('PASS',engine,width,'six exact named caster grants, six ordinary bases, and three other Unique controls');
  await p.close();
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
