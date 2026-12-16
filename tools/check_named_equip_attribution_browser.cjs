'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['sacred-flame','sacred_flame','55','26','Shrine Sceptre','GGG 0.5.4 equip requirement ↗', /^https:\/\/www\.pathofexile\.com\/forum\/view-thread\/3975218#:/],
 ['the-burden-of-shadows','the_burden_of_shadows','56','25','Chiming Staff','Path of Building named requirement ↗',/bad4982d1ea62cfdaab8c7ddc50628cd16ce2f81\/src\/Data\/Uniques\/staff\.lua#L18-L25$/],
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
   for(const [key,vaal,level,baseLevel,baseName,label,url] of cases){
    const pane=await open('unique:'+key+':regular');
    const profile=pane.locator('[data-current-weapon-tooltip="1.0.0b"],[data-current-projected-tooltip="1.0.0b"]');
    const note=profile.locator('[data-item-named-equip-override]');
    await note.waitFor();
    assert.equal(await note.count(),1);
    assert.match(await note.innerText(),new RegExp('level '+level+' requirement is for this Unique, not the level '+baseLevel+' '+baseName+' base'));
    assert.equal(await profile.locator('[data-item-weapon-equip] dd').first().innerText(),level);
    assert.equal(await profile.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+vaal+'/');
    assert.match(await note.getByRole('link',{name:label,exact:true}).getAttribute('href'),url);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-named-equip-override]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const id of ['base:shrine-sceptre:regular','base:chiming-staff:regular','unique:sire-of-shards:regular']){
    const pane=await open(id);
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-named-equip-override]').count(),0);
   }
   console.log('PASS',engine,width,'exact named equip sources, ordinary & nearby control');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
