'use strict';
const assert=require('node:assert/strict'),{fixtures,assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),home=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
   const open=async(id)=>{
    await page.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.locator('[id="item-panel-'+id+'"]');await pane.waitFor();return pane;
   };
   for(const [id,[,,base]] of Object.entries(fixtures)){
    await assertNamedBeltProfile(await open(id),id);
    const ordinary=await open('base:'+base.toLowerCase().replace(' ','-')+':regular');
    await ordinary.getByText(/12\.5|2 × 1|2 × 1 cells|Armour|Flask|Inventory size/).first().waitFor();
    assert.equal(await ordinary.locator('[data-current-named-belt-profile],[data-accessory-earlier-patch]').count(),0,base);
    assert.doesNotMatch(await ordinary.innerText(),/Maximum Physical Damage Reduction|When each flask counts as low|Enemies in your Presence gain|What the Flask recovers/i,base);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }
   const other=await open('unique:bijouborne:regular');
   await other.locator('[data-current-projected-tooltip]').waitFor();
   assert.equal(await other.locator('[data-current-named-belt-profile]').count(),0);
   assert.match(await other.locator('[data-item-weapon-native]').innerText(),/\+2 Charm Slots/);
   await page.close();
   console.log('PASS',e,width,'four typed Belts, current slots vs earlier modifier range, exact equip/hold, ordinary and competing Belt controls');
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
