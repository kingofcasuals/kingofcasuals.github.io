'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['dionadair','dionadair','dionadair','Splintered Tower Shield','Raise Shield'],
 ['arvil-s-wheel','arvil_s_wheel','arvils-wheel','Hardwood Targe','Parry'],
 ['alkem-eira','alkem_eira','alkem-eira','Blazon Crest Shield','Raise Shield'],
 ['dunkelhalt','dunkelhalt','dunkelhalt','Leather Buckler','Parry'],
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
   for(const [id,vaal,moba,bare,skill] of cases){
    const pane=await open('unique:'+id+':regular');
    const current=pane.locator('[data-current-weapon-tooltip="1.0.0b"]');
    const proof=current.locator('[data-item-regular-shield-level-display]');
    await proof.waitFor();
    assert.equal(await proof.count(),1);
    assert.match(await current.innerText(),new RegExp(bare));
    assert.match(await proof.innerText(),/^Displayed equip level: 1.*Both raw 1\.0\.0b records leave the equip level unset/);
    assert.deepEqual(await proof.locator('a').evaluateAll(ls=>ls.map(a=>a.href)),[
     'https://vaal.tools/uniques/'+vaal+'/','https://mobalytics.gg/poe-2/database/armours/'+moba]);
    assert.equal(await current.locator('[data-item-weapon-equip] dt').count(),0);
    assert.equal(await pane.locator('[data-current-item-reference]').getByRole('link',{name:skill+' ↗',exact:true}).count(),1);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-regular-shield-level-display]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const id of ['base:splintered-tower-shield:regular','base:leather-buckler:regular']){
    const pane=await open(id);await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-regular-shield-level-display]').count(),0);
   }
   const unrelated=await open('unique:asphyxia-s-wrath:regular');
   const lvl=unrelated.locator('[data-item-weapon-equip] dd').first();await lvl.waitFor();
   assert.equal(await lvl.innerText(),'1');
   assert.equal(await unrelated.locator('[data-item-regular-shield-level-display]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'4 exact initial Shield base displays, alternate endpoint, ordinary and true raw level one negatives');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
