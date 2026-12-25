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
 const charge=t.locator('[data-item-adonia-power-charge-roll]');
 await charge.waitFor();
 assert.equal(await item.locator('[data-item-adonia-power-charge-roll]').count(),1);
 assert.equal(await charge.innerText(),'Maximum Power Charges: −1 to +1. 1.0.1 item data ↗');
 assert.equal(await charge.getByRole('link',{name:'1.0.1 item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/adonia_s_ego/');
 const sourceRow=index.items.find(r=>r.id==='unique:adonia-s-ego:regular');
 const sourceEnvelope=await (await p.request.get(origin+sourceRow.detail.url)).json();
 assert.deepEqual(sourceEnvelope.current_adonia_power_charge_roll,{build:'1.0.1',unique_id:371,min:-1,max:1,
  source:'https://vaal.tools/uniques/adonia_s_ego/',corroboration:'https://exilesmith.com/en/uniques/adonias-ego'});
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
 assert.equal(await ordinary.locator('[data-item-adonia-power-charge-roll]').count(),0);
 const legacy=await detail('socketable:legacy-of-adonia-s-ego:regular');
 await legacy.locator('h4').first().waitFor({state:'attached'});
 assert.equal(await legacy.locator('[data-item-adonia-power-charge-roll]').count(),0);
 assert.ok(!index.items.some(r=>r.id.startsWith('unique:adonia-s-ego:')&&r.variant!=='regular'),
  'an independently sourced named alternative must receive its own negative control');
 const other=await detail('unique:ashcaller:regular');
 await other.locator('[data-item-ashcaller-inherited]').waitFor();
 assert.equal(await other.locator('[data-item-adonia-inherited]').count(),0);
 assert.equal(await other.locator('[data-item-adonia-power-charge-roll]').count(),0);
 console.log('PASS',width,'Adonia Power Siphon inherited, Pinnacle separately granted and dated, no levels; ordinary and Ashcaller controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
