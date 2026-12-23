'use strict';
const assert=require('node:assert/strict'), key=process.env.GUIDE_BROWSER||'chromium';
const { [key]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const baseUrl=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const p=await b.newPage({viewport:{width,height:width<400?730:1080}});
 p.setDefaultTimeout(15000);
 await p.route('**/*',r=>r.request().url().startsWith(baseUrl)?r.continue():r.abort());
 const detail=async (id,name)=>{
   await p.goto(baseUrl+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   return p.getByRole('region',{name:name+' item details',exact:true});
 };
 const item=await detail('unique:shattered-moon:regular','Shattered Moon'), body=item.locator('[data-current-projected-tooltip]');
 const base=body.locator('[data-item-weapon-base-skill]');
 await base.waitFor();assert.match(await base.innerText(),/^Built-in base skill: Shard of Winter/);
 assert.equal(await base.locator('a[href="https://vaal.tools/items/wand_frigid_wand/"]').count(),1);
 const ref=item.locator('[data-current-item-reference]');
 await ref.getByText('Bloodmoon Crystals ↗',{exact:true}).waitFor();
 assert.match(await ref.innerText(),/Bloodmoon Crystals ↗ \(Level 11 shown on named tooltips\)/);
 assert.match(await ref.innerText(),/Triggered effect.*Bleeding and Frozen/);
 assert.equal((await item.innerText()).split('Level 11 shown on named tooltips').length,2);
 assert.doesNotMatch(await item.innerText(),/Level 11 Bloodmoon Crystals/);
 for(const url of ['https://poe2db.tw/us/Shattered_Moon','https://mobalytics.gg/poe-2/database/weapons/shattered-moon'])
  assert.equal(await ref.locator('a[href="'+url+'"]').count(),1);
 assert.match(await body.innerText(),/Arohongui.s Bloodmoon/);
 const control=await detail('unique:screamcatcher:regular','Screamcatcher');
 await control.locator('[data-current-projected-tooltip]').waitFor();
 assert.match(await control.innerText(),/Eternal Screams/);
 assert.doesNotMatch(await control.innerText(),/Level 12 Eternal Screams|Shard of Winter/);
 console.log('PASS',width,'Shard of Winter inherited, Bloodmoon Crystals level 11 tooltip example, exact links and no disputed Eternal Screams');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
