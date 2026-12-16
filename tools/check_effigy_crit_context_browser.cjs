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
 const item=await detail('unique:effigy-of-cruelty:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const context=t.locator('[data-item-effigy-critical-weakness]');
 await context.waitFor();
 assert.match(await context.innerText(),/Hits against that target gain \+1 percentage point.*per stack, up to 10 stacks.*8 seconds by default/);
 assert.equal(await context.locator('a[href="https://vaal.tools/mechanics/critical_weakness/"]').count(),1);
 assert.match(await item.innerText(),/Critical Hits with Spells apply \(1–3\) Stack of Critical Weakness/);
 assert.doesNotMatch(await context.innerText(),/3–5|your Critical Hit Chance/);
 for(const id of ['unique:carrion-call:regular','base:antler-focus:regular']){
  const other=await detail(id);await other.getByText('Energy Shield',{exact:false}).first().waitFor();
  assert.doesNotMatch(await other.innerText(),/How Critical Weakness works/);
 }
 console.log('PASS',width,'Effigy’s target debuff stack amount/cap/default duration; distinct native roll and neighboring controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
