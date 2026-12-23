'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['nightfall','nightfall','Nightfall','armour','Armour','223','1204–1472','1204–1471','(350–450)% increased Armour'],
 ['svalinn','svalinn','Svalinn','armour','Armour','145','522–696',null,'(200–300)% increased Armour'],
 ['rathpith-globe','rathpith_globe','Rathpith_Globe','energyShield','Energy Shield','81','156–194',null,'(60–100)% increased Energy Shield'],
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
   for(const [key,vaal,db,field,label,bare,first,second,mod] of cases){
    const item=await open('unique:'+key+':regular');
    const current=item.locator('[data-current-weapon-tooltip="1.0.0b"]');
    const note=current.locator('[data-item-named-quality-defence="'+field+'"]');
    await note.waitFor();
    assert.equal(await note.count(),1);
    const old=second?' '+second+' shown by PoE2DB tooltip ↗.':key==='svalinn'?' PoE2DB item modifier ↗':'';
    assert.equal(await note.innerText(),label+' at 20% quality: '+first+' shown by Vaal.'+old);
    const vaalUrl='https://vaal.tools/uniques/'+vaal+'/';
    const dbUrl='https://poe2db.tw/us/'+db;
    const primary=current.getByRole('link',{name:'Vaal item data ↗',exact:true});
    assert.equal(await primary.count(),1,key+' exact profile source');
    assert.equal(await primary.getAttribute('href'),vaalUrl);
    const rank=current.locator('[data-item-nightfall-soaring-midnight-range]');
    assert.equal(await rank.count(),key==='nightfall'?1:0,key+' exclusive Nightfall rank witness');
    if(key==='nightfall'){
     const itemData=rank.getByRole('link',{name:'1.0.0c item data ↗',exact:true});
     const example=rank.getByRole('link',{name:'Level 16 example ↗',exact:true});
     assert.equal(await itemData.count(),1);
     assert.equal(await itemData.getAttribute('href'),vaalUrl);
     assert.equal(await example.count(),1);
     assert.equal(await example.getAttribute('href'),dbUrl);
    }
    const exactSourceCount=key==='nightfall'?2:1;
    assert.equal(await current.locator('a[href="'+vaalUrl+'"]').count(),exactSourceCount,key+' no extra Vaal links');
    assert.equal(await current.locator('a[href="'+dbUrl+'"]').count(),exactSourceCount,key+' no extra PoE2DB links');
    const baseRow=current.locator('[data-item-weapon-base]').getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await baseRow.innerText(),bare);
    assert.equal(await current.locator('[data-item-weapon-native]').getByText(mod,{exact:true}).count(),1);
    assert.equal(await item.locator('[data-item-historical-ranges] [data-item-named-quality-defence],[data-item-before-comparison] [data-item-named-quality-defence]').count(),0);
    if(key==='svalinn')assert.doesNotMatch(await note.innerText(),/Runic Ward|250|100%/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const id of ['base:crucible-tower-shield:regular','base:sacred-focus:regular','unique:the-surrender:regular']){
    const pane=await open(id);await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-named-quality-defence]').count(),0,id);
    assert.equal(await pane.locator('[data-item-nightfall-soaring-midnight-range]').count(),0,id);
   }
   await page.close();
   console.log('PASS',engine,width,'named current quality preview, base/native ranges and ordinary/old exclusions');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
