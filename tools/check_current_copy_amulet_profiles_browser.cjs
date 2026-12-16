'use strict';
const assert=require('node:assert/strict'),{fixtures,assertCurrentCopyAmulet}=require('./named_current_copy_amulet_witness.cjs');
const e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),home=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
   const open=async(id)=>{
    await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=p.locator('[id="item-panel-'+id+'"]');await pane.waitFor();
    await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});return pane;
   };
   for(const [id,[name,base]] of Object.entries(fixtures)){
    await assertCurrentCopyAmulet(await open(id),id);
    const ordinary=await open('base:'+base.toLowerCase().replace(' ','-')+':regular');
    assert.equal(await ordinary.locator('[data-named-amulet-native],[data-current-named-amulet-keyword]').count(),0,base);
    assert.doesNotMatch(await ordinary.innerText(),/Self Sacrifice|Inevitable Attack Critical Hits|metre to Dodge Roll|Physical Attack Damage as Life|Equip requirements: level 35/,base);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name);
   }
   await p.close();console.log('PASS',e,width,'four current-copy amulets, effective equip proof, older comparisons and ordinary bases');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
