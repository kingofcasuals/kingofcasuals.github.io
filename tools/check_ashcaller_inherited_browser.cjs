'use strict';
const assert=require('node:assert/strict'), key=process.env.GUIDE_BROWSER||'chromium';
const { [key]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const p=await b.newPage({viewport:{width,height:width<400?730:1080}});
 p.setDefaultTimeout(15000);
 await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const index=await (await p.request.get(origin+'data/item-catalogue/index.json')).json();
 const detail=async id=>{
   const item=index.items.find(row=>row.id===id);assert.ok(item,id);
   await p.goto(origin+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   return p.getByRole('region',{name:item.name+' item details',exact:true});
 };
 const item=await detail('unique:ashcaller:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const base=t.locator('[data-item-ashcaller-inherited]');
 await base.waitFor();
 assert.match(await base.innerText(),/^Built-in base skill: Burning Effigy/);
 for(const href of ['https://vaal.tools/items/wand_searing_wand/','https://mobalytics.gg/poe-2/database/weapons/ashcaller'])
  assert.equal(await base.locator('a[href="'+href+'"]').count(),1);
 assert.equal(await t.locator('[data-item-weapon-granted]').count(),0);
 const ref=item.locator('[data-current-item-reference]');
 assert.match(await ref.innerText(),/Spirit of Ngamahu[\s\S]*Triggered effect.*12 seconds/);
 assert.doesNotMatch(await item.innerText(),/Spirits of Ngamahu|Level 11 Spirit of Ngamahu/);
 const rank=item.locator('[data-ashcaller-spirit-rank]');await rank.waitFor();
 assert.match(await rank.innerText(),/Spirit of Ngamahu \(Level 11 shown on named tooltips\)/);
 assert.equal(await rank.locator('a').count(),2);
 assert.deepEqual(await rank.locator('a').evaluateAll(as=>as.map(a=>a.href)),['https://mobalytics.gg/poe-2/database/weapons/ashcaller','https://exilenexus.com/poe2/uniques/ashcaller']);
 const range=item.locator('[data-ashcaller-spirit-range]');
 assert.equal(await range.count(),1);
 assert.match(await range.innerText(),/Spirit of Ngamahu — levels 1–20 in the 1\.0\.0c item data.*isn’t confirmed/);
 assert.equal(await range.locator('a').getAttribute('href'),'https://vaal.tools/uniques/ashcaller/');
 const ordinary=await detail('base:searing-wand:regular');
 await ordinary.getByText('Burning Effigy',{exact:false}).first().waitFor();
 assert.equal(await ordinary.locator('[data-item-ashcaller-inherited]').count(),0);
 assert.doesNotMatch(await ordinary.innerText(),/Spirit of Ngamahu/);
 assert.equal(await ordinary.locator('[data-ashcaller-spirit-rank],[data-ashcaller-spirit-range]').count(),0);
 const other=await detail('unique:shattered-moon:regular');
 await other.getByText('Built-in base skill: Shard of Winter',{exact:false}).first().waitFor();
 assert.equal(await other.locator('[data-item-ashcaller-inherited],[data-ashcaller-spirit-rank],[data-ashcaller-spirit-range]').count(),0);
 console.log('PASS',width,'Ashcaller Burning Effigy inherited and one correctly scoped Spirit trigger, ordinary and Shattered Moon controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
