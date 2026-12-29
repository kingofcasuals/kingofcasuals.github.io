const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['molten-tenet','Molten Tenet','p100-gear-unique-infernoclasp',/obtainable again as Molten Tenet[\s\S]*Existing Infernoclasp copies do not receive the rework[\s\S]*Listed in 0\.5\.5 as Infernoclasp/],
 ['the-fallen-formation','The Fallen Formation','p100-rev1210-fallen-formation',/re-enabled and reworked[\s\S]*Existing copies are unchanged[\s\S]*0\.5\.5 source listed this item as no longer obtainable/],
 ['thunderstep','Thunderstep','p100-gear-unique-thunderstep',/Existing copies are unaffected by this rework/],
 ['redblade-banner','Redblade Banner','p100-rev1210-redblade-banner',/0[.]5[.]5 reference[.][\s\S]*Older 0[.]5[.]5 item sources/]
];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(8000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [id,name,patch,expected] of cases){
   await p.goto(base+'#item='+encodeURIComponent('unique:'+id+':regular'));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   await panel.getByText('Documented change',{exact:true}).waitFor();
   assert.match(await panel.innerText(),expected);
   if(id==='thunderstep'){
    const upcoming=panel.getByRole('link',{name:'GGG’s Dec. 15 update ↗',exact:true});
    assert.equal(await upcoming.getAttribute('href'),'https://pathofexile2.com/news/11223');
    const reworked=panel.locator('[data-thunderous-impact-preview]');
    assert.equal(await reworked.locator('h5').innerText(),'Thunderous Impact');
    assert.match(await reworked.innerText(),/2\.2 m impact radius and leaves Shocked Ground for 8 seconds/);
    assert.deepEqual(await reworked.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
      'https://vaal.tools/skills/thunderous_impact/#:~:text=Impact%20radius','https://poe2db.tw/us/Thunderous_Impact#:~:text=Impact%20radius',
      new URL('#gear-recipe-thunderstep',base).href]);
    const setup=reworked.locator('a[data-thunderstep-setup-link]');
    assert.equal(await setup.count(),1);
    assert.equal(await setup.getAttribute('href'),'#gear-recipe-thunderstep');
    assert.equal(await setup.innerText(),'Try the Leap Slam setup →');
    assert.equal(await setup.getAttribute('target'),null);
    assert.equal(await setup.getAttribute('rel'),null);

    assert.match(await upcoming.locator('..').innerText(),/^The 1[.]0[.]0c patch fixed the bug that prevented Thunderstep from dropping[.]/);
    assert.doesNotMatch(await panel.innerText(),/return pending|return hasn’t been confirmed yet/);
    const launch=panel.getByText('Availability in the patch notes',{exact:true}).locator('xpath=following-sibling::dd[1]');
    assert.match(await launch.innerText(),/^The 1[.]0 launch notes listed Thunderstep as obtainable again, without naming a drop source[.]/);
    assert.match(await launch.getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),/^https:\/\/pathofexile2[.]com\/community\/post\/683/);
   }
   if(id==='redblade-banner'){
    const itemSkills=panel.locator('[data-current-item-reference]');
    assert.equal(await itemSkills.getByRole('link',{name:'Raise Shield ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/raise_shield/');
    assert.equal(await itemSkills.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/redblade_banner/');
    assert.match(await itemSkills.innerText(),/1[.]0 item skills · Heraldric Tower Shield[\s\S]*Raise Shield[\s\S]*Base skill/);
    const oldSources=panel.getByText('Older 0.5.5 item sources:',{exact:true}).locator('..');
    assert.match(await oldSources.getByRole('link',{name:'Historical item record ↗',exact:true}).getAttribute('href'),
     /^https:\/\/exiledb[.]com\/uniques\/redblade-banner$/);
    assert.match(await oldSources.getByRole('link',{name:'Second 0.5.5 item record ↗',exact:true}).getAttribute('href'),
     /^https:\/\/pathofmuffins[.]com\/uniques\/redblade-banner$/);
    const field=label=>panel.getByText(label,{exact:true}).locator('xpath=following-sibling::dd[1]');
    const change=field('Documented change');
    assert.match(await change.innerText(),/^1[.]0 patch notes: 20–30% increased Block Chance[.] A Warcry that counts at least 20 Power grants Redblade Ferocity for 8 seconds: Shield attacks always critically hit while the buff lasts, and it cannot refresh while active[.]/);
    assert.equal(await change.getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),
     'https://pathofexile2.com/community/post/683#updated-patch-notes:~:text=Redblade%20Banner');
    const native=panel.locator('[data-current-weapon-tooltip="1.0.0b"]');
    assert.equal(await native.count(),1);
    assert.match(await native.innerText(),/1[.]0[.]0b · Heraldric Tower Shield/);
    assert.equal(await native.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/redblade_banner/');
    assert.deepEqual(await native.locator('[data-item-weapon-equip] dt,[data-item-weapon-equip] dd').allTextContents(),['Required level','33','Strength required','48']);
    assert.deepEqual(await native.locator('[data-item-weapon-base] dt,[data-item-weapon-base] dd').allTextContents(),['Armour','111','Block Chance','26%','Movement speed modifier','-3%']);
    for(const label of ['Base item','Required level','Strength required','Strength requirement','Dexterity requirement','Intelligence requirement',
     'Armour','Evasion','Energy Shield','Runic Ward','Implicit modifiers','Explicit modifiers','Roll ranges']){
     const outside=await field(label).evaluateAll(els=>els.filter(e=>!e.closest('[data-current-weapon-tooltip="1.0.0b"]')).length);
     assert.equal(outside,0,label+' outside exact source-labeled current section');
    }
    assert.equal(await panel.locator('[data-item-base-observation], [data-item-current-implicits]').count(),0);
    const before=panel.locator('details[data-item-before-comparison]');
    assert.equal(await before.locator('summary').innerText(),'Older stats named in the 1.0 patch notes');
    assert.equal(await before.getAttribute('open'),null);
    await before.locator('summary').press('Enter');
    assert.match(await before.innerText(),/Increased block chance[\s\S]*10–15%/);
    assert.doesNotMatch(await before.innerText(),/20–30%/);
   }
   assert.equal(await panel.getByText('Availability in the patch notes',{exact:true}).count(),id==='redblade-banner'?0:1);
   const source=panel.getByRole('link',{name:'Read official source ↗'}).first();
   assert.match(await source.getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683/);
   assert.equal(await p.locator('article').filter({has:p.getByRole('button',{name:'Details for '+name,exact:true})}).getByText('Patch notes',{exact:false}).first().isVisible(),true);
   assert.ok(await p.locator('a[href="#'+patch+'"]').first().isVisible());
  }
  const q=p.getByRole('combobox',{name:'Search item catalogue'});await q.fill('Infernoclasp');
  await p.getByRole('button',{name:'Details for Molten Tenet',exact:true}).waitFor();
  console.log('PASS '+width+'px four exact current/detail/source/Archive cases and preserved old-name search');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
