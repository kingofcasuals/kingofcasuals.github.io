'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['nightfall','nightfall','Soaring Midnight','soaring_midnight','Soaring_Midnight',
  /pierces 3 targets.*all targets on the way back.*in flight.*Embrace the Fall.*Catching.*or destroying an Ice Crystal.*skips/,/base cost|1[.]5 seconds|0[.]6 seconds/,/This cost change does not apply to Embrace the Fall/],
 ['adonia-s-ego','adonia_s_ego','Pinnacle of Power','pinnacle_of_power','Pinnacle_of_Power',
  /only at maximum Power Charges.*spends them all.*15% more Elemental Damage per Power Charge.*Flammability and Ignite magnitude, Shock chance, and Freeze buildup/,/12 seconds|5 seconds|Mana|level/i,/12-second base duration, previously 5 seconds per Power Charge consumed/],
 ['the-last-lament','the_last_lament','Compose Requiem','requiem','Requiem#:~:text=Compose%20Requiem',
  /3[.]33 Anguish per second.*100 Anguish.*Compose Requiem.*into Requiem for 12 seconds.*Requiem shot does not use ammunition/,/Mana|Level|Sword/i,/Requiem no longer has a Mana cost/],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const open=async id=>{
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    return page.locator('[id="item-panel-'+id+'"]');
   };
   for(const [key,item,skill,slug,db,pattern,exclude,keep] of cases){
    const pane=await open('unique:'+key+':regular');
    const profile=pane.locator('[data-current-weapon-tooltip="1.0.0b"]');
    const note=profile.locator('[data-item-manual-weapon-skill="'+slug+'"]');
    await note.waitFor();
    assert.equal(await note.count(),1);
    assert.match(await note.innerText(),pattern);
    assert.doesNotMatch(await note.innerText(),exclude);
    assert.deepEqual(await note.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/skills/'+slug+'/','https://poe2db.tw/us/'+db]);
    assert.equal(await profile.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+item+'/');
    assert.equal(await profile.locator('[data-item-weapon-granted]').getByText(skill,{exact:true}).count(),1);
    const range=profile.locator('[data-item-nightfall-soaring-midnight-range]');
    if(key==='nightfall'){
     assert.equal(await range.count(),1);
     assert.match(await range.innerText(),/^Soaring Midnight — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed./);
     assert.deepEqual(await range.locator('a').evaluateAll(as=>as.map(a=>a.href)),['https://vaal.tools/uniques/nightfall/','https://poe2db.tw/us/Nightfall']);
     assert.equal(await range.getByRole('link',{name:'Level 16 example ↗'}).count(),1);
     assert.deepEqual(await profile.locator('[data-item-weapon-granted] li').allTextContents(),['Soaring Midnight']);
     const inherited=pane.locator('[data-current-item-reference]').getByRole('link',{name:'Raise Shield ↗',exact:true});
     assert.equal(await inherited.count(),1);
     assert.equal(await inherited.getAttribute('href'),'https://vaal.tools/skills/raise_shield/');
     assert.equal(await inherited.locator('xpath=parent::dt/following-sibling::dd[1]').textContent(),'Base skill');
     assert.equal(await pane.locator('[data-item-nightfall-soaring-midnight-range]').count(),1);
    }else assert.equal(await range.count(),0);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill]').count(),0);
    assert.match(await pane.innerText(),keep);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const key of ['requiem','double-vision','svalinn']){
    const pane=await open('unique:'+key+':regular');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-manual-weapon-skill],[data-item-nightfall-soaring-midnight-range]').count(),0);
   }
   await page.close();
   console.log('PASS',engine,width,'three exact manual item grants, separate GGG change notes and same-name Sword exclusions');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
