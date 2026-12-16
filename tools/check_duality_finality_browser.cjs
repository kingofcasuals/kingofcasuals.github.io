'use strict';
const assert=require('node:assert/strict');
const kind=process.env.GUIDE_BROWSER||'chromium';
const {[kind]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL('/',process.argv[2]).href;
async function run(e,path,width){
 const b=await e.launch({executablePath:path});
 try{
 const p=await b.newPage({viewport:{width,height:width<400?730:1080}});
 p.setDefaultTimeout(9000);
 await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const index=(await (await p.request.get(origin+'data/item-catalogue/index.json')).json()).items;
 const detail=async id=>{
   const item=index.find(row=>row.id===id);assert.ok(item);
   await p.goto(origin+'#item='+encodeURIComponent(id));
   return p.getByRole('region',{name:item.name+' item details',exact:true});
 };


 const item=await detail('unique:duality:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const note=t.locator('[data-item-duality-finality]');
 await note.waitFor();
 assert.match(await note.innerText(),/Final Strikes get 100% increased Critical Hit Chance.*skip to their Final Strike if they have one.*cannot gain Combo/);
 assert.equal(await note.locator('a[href="https://vaal.tools/mechanics/finality/"]').count(),1);
 const native=await t.locator('[data-item-weapon-native]').innerText();
 assert.match(native,/Gain Finality for 0.5 seconds per Combo expended/);
 assert.match(native,/Gain 500–1000 Guard for 0.5 seconds per Combo expended/);
 assert.doesNotMatch(await note.innerText(),/guaranteed|always critically|Guard/);
 for(const id of ['socketable:legacy-of-duality:regular','unique:matsya:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-duality-finality]').count(),0);
 }
 console.log('PASS',width,'Finality benefits and Combo trade-off; separate native duration, Guard and negative controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
