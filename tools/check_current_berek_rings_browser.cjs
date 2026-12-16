'use strict';
const assert=require('node:assert/strict'),{cases,assertNamedBerekRing}=require('./named_berek_ring_witness.cjs');
const e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),home=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    return page.getByRole('region',{name:name+' item details',exact:true});
   };
   for(const [id,[name,,pair]] of Object.entries(cases)){
    await assertNamedBerekRing(await open(id,name),id);
    const ordinary='base:two-stone-ring-'+pair.toLowerCase().replaceAll(' ','-')+'-resistance:regular';
    await page.goto(home+'#item='+encodeURIComponent(ordinary),{waitUntil:'commit'});
    const pane=page.locator('[id="item-panel-'+ordinary+'"]');
    await pane.getByText('+12–16% to '+pair+' Resistances',{exact:false}).first().waitFor();
    assert.equal(await pane.locator('[data-named-ring-native]').count(),0,ordinary);
    assert.doesNotMatch(await pane.innerText(),/Equip requirements: level 42|\+10–20|Wind Skills|while you are (Chilled|Ignited|Shocked)/,ordinary);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }
   await page.close();
   console.log('PASS',e,width,'three exact Berek rings, effective equip, older sources and three independent ordinary variants');
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
