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


 const item=await detail('unique:benevolence:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const context=t.locator('[data-item-benevolence-chaos-incarnate]');
 await context.waitFor();
 assert.match(await context.innerText(),/All attack damage converts to Chaos.*Chaos damage from attacks counts toward Flammability and Ignite magnitude.*Ignites from attacks deal Chaos instead of Fire/);
 assert.equal(await context.locator('a[href="https://vaal.tools/mechanics/chaos_incarnate/"]').count(),1);
 assert.match(await t.locator('[data-item-weapon-native]').innerText(),/200–300.*increased Magnitude of Ignite inflicted with this weapon/);
 assert.match(await item.innerText(),/Tear Through Reality/);
 assert.doesNotMatch(await item.innerText(),/Level (13|20) Tear Through Reality/);
 for(const id of ['base:commander-sword:regular','unique:blackflame:regular']){
  const other=await detail(id);await other.getByText(id.includes('blackflame')?'Fire':'Sword',{exact:false}).filter({visible:true}).first().waitFor();
  assert.equal(await other.locator('[data-item-benevolence-chaos-incarnate]').count(),0);
 }
 console.log('PASS',width,'three exact attack-only effects; item modifier, held level and base/ring controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
