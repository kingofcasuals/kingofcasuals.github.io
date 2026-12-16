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
 const item=await detail('unique:adonia-s-ego:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const base=t.locator('[data-item-adonia-inherited]');
 await base.waitFor();assert.match(await base.innerText(),/^Built-in base skill: Power Siphon/);
 for(const href of ['https://vaal.tools/items/wand_siphoning_wand/','https://mobalytics.gg/poe-2/database/weapons/adonias-ego'])
  assert.equal(await base.locator('a[href="'+href+'"]').count(),1);
 const grants=t.locator('[data-item-weapon-granted]');
 assert.equal(await grants.getByText('Pinnacle of Power',{exact:true}).count(),1);
 assert.equal(await grants.getByText('Power Siphon',{exact:true}).count(),0);
 const text=await item.innerText();
 assert.doesNotMatch(text,/Level (4|\(1–20\)) Power Siphon|Level 15 Pinnacle of Power/);
 assert.match(text,/12.second|12 seconds/);
 const ordinary=await detail('base:siphoning-wand:regular');
 await ordinary.getByText('Power Siphon',{exact:false}).first().waitFor();
 assert.equal(await ordinary.locator('[data-item-adonia-inherited]').count(),0);
 assert.doesNotMatch(await ordinary.innerText(),/Pinnacle of Power/);
 const other=await detail('unique:ashcaller:regular');
 await other.locator('[data-item-ashcaller-inherited]').waitFor();
 assert.equal(await other.locator('[data-item-adonia-inherited]').count(),0);
 console.log('PASS',width,'Adonia Power Siphon inherited, Pinnacle separately granted and dated, no levels; ordinary and Ashcaller controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
