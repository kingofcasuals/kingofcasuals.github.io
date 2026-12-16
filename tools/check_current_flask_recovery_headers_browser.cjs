'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',url=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fixtures=[
 ['blood-of-the-warrior','Blood of the Warrior','Gargantuan Life Flask',[
  ['Duration and charges on use','Lasts 6.3–7.5 seconds and consumes 10 of 75 charges. The unmodified duration is 5 seconds.','https://poe2k.com/db/uniques/blood-of-the-warrior'],
  ['Base Life recovery before the flask’s own modifier','710 Life before the 90% less Life Recovered modifier. The item sources disagree on the adjusted amount shown.','https://poe2db.tw/us/Blood_of_the_Warrior'],
 ],/90% less Life Recovered/i,/Recovers (?:710|71) Life|Requires: level/i],
 ['uhtred-s-chalice',"Uhtred's Chalice",'Transcendent Mana Flask',[
  ['Mana recovered after the flask’s own modifiers','855–1,140 Mana over 11.7 seconds. The flask has 200–300% increased recovery amount and 70% reduced recovery rate.','https://poe2k.com/db/uniques/uhtreds-chalice'],
  ['Charges after the flask’s own modifier','Consumes 10 of 30–37 charges. Unmodified capacity is 75; the 50–60% reduced maximum charges roll changes the capacity, not the per-use cost.','https://poe2db.tw/us/Uhtreds_Chalice#:~:text=FlaskNumCharges'],
  ['While the flask effect is active','Mana recovery from flasks can overflow maximum Mana. If you have no Runic Ward during the effect, you lose 5% Life per second.','https://poe2db.tw/us/Uhtreds_Chalice#:~:text=Lose%205%25%20Life'],
 ],/\bRequired level:?\s*50/i,/855–1,140 Mana over 3[.]5|Lose 5% Life per second regardless|Consumes 10 of 75/i],
 ['olroth-s-resolve',"Olroth's Resolve",'Ultimate Life Flask',[
  ['Recovery and charges after the flask’s own modifier','Recovers 920 Life over 3 seconds and consumes 20–25 of 75 charges on use.','https://poe2k.com/db/uniques/olroths-resolve'],
 ],/200% of the Ward lost as Guard for 10 seconds/i,/Instant Recovery|Regenerate.*Runic Ward/i],
 ['melting-maelstrom','Melting Maelstrom','Ultimate Mana Flask',[
  ['Recovery and duration after the flask’s own modifier','Recovers 310 Mana over 9–10.5 seconds and consumes 10 of 75 charges. The unmodified duration is 3 seconds.','https://poe2k.com/db/uniques/melting-maelstrom'],
 ],/Every 3 seconds during Effect[\s\S]*Only one instance/i,/Recovers 310 Mana over 3 seconds|Recover all Mana when Used/i],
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
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   for(const [slug,name,base,lines,retained,wrong] of fixtures){
    const pane=await open('unique:'+slug+':regular',name);
    const profile=pane.locator('[data-current-accessory-base]');
    await profile.waitFor();
    assert.equal(await profile.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),
     'https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/');
    assert.ok((await profile.innerText()).startsWith('Base: '+base));
    assert.deepEqual(await profile.locator('dt').allTextContents(),lines.map(([label])=>label),slug);
    for(const [label,value,href] of lines){
     const row=profile.getByText(label,{exact:true}).locator('+ dd');
     assert.equal(await row.evaluate(el=>el.firstChild.textContent),value,slug);
     assert.equal(await row.locator('a').getAttribute('href'),href,slug);
    }
    assert.match(await pane.innerText(),retained,slug);
    const hold=pane.locator('[data-current-flask-equip-hold]');
    if(slug==='uhtred-s-chalice')assert.equal(await hold.count(),0);
    else{
     await hold.waitFor();
     const display=slug==='blood-of-the-warrior'?40:60;
     assert.match(await hold.innerText(),new RegExp('^Item tooltips show level '+display+'[.] The actual equip level isn’t independently verified[.]'));
     assert.equal(await hold.locator('a').getAttribute('href'),'https://poe2k.com/db/uniques/'+slug.replace('olroth-s','olroths'));
     assert.doesNotMatch(await pane.innerText(),/Required level|Requires: level|no (?:level|equip) requirement/i);
     if(slug==='olroth-s-resolve'){
      const old=pane.locator('[data-item-before-comparison]');
      assert.equal(await old.count(),1);
      assert.equal(await old.locator('a[href^="https://pathofexile2.com/community/post/683"]').count(),1);
     }
    }

    assert.doesNotMatch(await profile.innerText(),wrong,slug);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),slug);
    console.log('PASS',engine,width,slug,'exact current adjusted headers and distinct native mechanics');
   }
   const ordinaryLife=await open('flask:gargantuan-life-flask:regular','Gargantuan Life Flask');
   await ordinaryLife.getByRole('heading',{name:'Gargantuan Life Flask item details',exact:true}).waitFor();
   assert.equal(await ordinaryLife.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinaryLife.innerText(),/6[.]3–7[.]5 seconds|90% less Life Recovered|adjusted amount shown/);
   for(const [slug,name,level] of [['gargantuan-life-flask','Gargantuan Life Flask',40],
      ['ultimate-life-flask','Ultimate Life Flask',60],['ultimate-mana-flask','Ultimate Mana Flask',60]]){
    const pane=await open('flask:'+slug+':regular',name);
    const levelLabel=pane.locator('[data-reviewed-properties]').getByText('Required level',{exact:true});
    await levelLabel.waitFor();
    assert.match(await levelLabel.locator('+ dd').innerText(),new RegExp('^'+level+'(?:\\b|$)'));
    assert.equal(await pane.locator('[data-current-flask-equip-hold]').count(),0);
   }
   const ordinary=await open('flask:transcendent-mana-flask:regular','Transcendent Mana Flask');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/you lose 5% Life per second|30–37 charges|855–1,140 Mana/);
   console.log('PASS',engine,width,'ordinary Transcendent Mana Flask negative');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
