'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',url=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {fixtures,assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   for(const [id,[name,base,,,,,seconds,cost,trigger,builtIn]] of Object.entries(fixtures)){
    await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await assertNamedCharmProfile(pane,id);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.goto(url+'#item='+encodeURIComponent('charm:'+base.toLowerCase().replaceAll(' ','-')+':regular'),{waitUntil:'commit'});
    const regular=page.getByRole('region',{name:base+' item details',exact:true});
    await regular.waitFor();
    await regular.getByText(trigger,{exact:false}).first().waitFor();
    assert.equal(await regular.locator('[data-current-named-charm-profile],[data-accessory-earlier-patch],[data-named-charm-wildwood-choice]').count(),0);
    assert.doesNotMatch(await regular.innerText(),/Wildwood Empowerment with Pragmatism|Defend with 200%|500% of your maximum Life|Frenzy Charge|Energy Shield Recharge starts|Spirit possession|maximum Rage on use|Life Flask’s recovery amount/);
    console.log('PASS',engine,width,id,'full exact item profile and ordinary Charm negative');
   }
   // Neither the armour nor its upgrade recipe is a named Charm mode.
   for(const [id,name] of [['unique:pragmatism:regular','Pragmatism'],['unique:pragmatism:runemastered','Runemastered Pragmatism']]){
    await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    if(id.endsWith(':regular')){
     await pane.getByText('Charms cannot be Used',{exact:true}).waitFor();
     assert.match(await pane.innerText(),/Equipped Charms grant Wildwood Empowerment bonuses instead of activating/);
    }else {
     await pane.getByRole('heading',{name:'Upgrade recipe · 1.0.1',exact:true}).waitFor();
     assert.equal(await pane.getByRole('link',{name:'Standard Pragmatism →',exact:true}).getAttribute('href'),'#item='+encodeURIComponent('unique:pragmatism:regular'));
    }
    assert.equal(await pane.locator('[data-named-charm-wildwood-choice]').count(),0,id);
   }
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
