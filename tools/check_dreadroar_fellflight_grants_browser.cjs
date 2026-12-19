'use strict';
const assert=require('node:assert/strict');
const e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const data=require('../docs/poe2/data/item-newly-slotted-current-profiles.json');
const cases=[
 ['dreadroar','Maul','maul','https://poe2db.tw/us/Dreadroar'],
 ['fellflight','Rend','rend','https://poe2db.tw/us/Amulets#:~:text=Fellflight%20Stellar%20Amulet'],
 ['hinekora-s-will','Future-Past',null,null],
];
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   for(const [slug,grant,id,db] of cases){
    const item='unique:'+slug+':regular', proof=data.rows[item];
    const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
    try{
     await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
     await page.goto(base+'#item='+encodeURIComponent(item),{waitUntil:'commit'});
     const panel=page.locator('[role="region"][id^="item-panel-"]');
     const stats=panel.locator('[data-current-projected-tooltip="1.0.0b"]');
     await stats.waitFor({timeout:20000});
     assert.equal(await panel.getAttribute('aria-label'),proof.name+' item details');
     assert.deepEqual(await stats.locator('[data-item-weapon-granted] li').allTextContents(),[grant]);
     assert.deepEqual(await stats.locator('[data-item-weapon-native] li').allTextContents(),proof.native);
     assert.deepEqual(await stats.locator('[data-item-weapon-implicit] li').allTextContents(),proof.implicits);
     assert.equal(await stats.getByText('Required level',{exact:true}).locator('xpath=following-sibling::*[1]').innerText(),String(proof.equip.level));
     const reported=stats.locator('[data-item-reported-grant-level]');
     assert.equal(await reported.count(),id?1:0);
     if(id){
      assert.equal(await reported.getAttribute('data-item-reported-grant-level'),id);
      assert.match(await reported.innerText(),new RegExp('report Level 11 '+grant));
      assert.deepEqual(await reported.getByRole('link').evaluateAll(list=>list.map(a=>a.getAttribute('href'))),
        [db,'https://exilenexus.com/poe2/uniques/'+slug]);
     }
     assert.match(await panel.innerText(),/GGG announced this Unique in 1\.0\./);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     console.log('PASS',e,width,item);
    }finally{await page.close();}
   }
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
