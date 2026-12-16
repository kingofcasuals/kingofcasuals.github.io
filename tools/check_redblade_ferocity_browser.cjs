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


 const item=await detail('unique:redblade-banner:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const note=t.locator('[data-item-redblade-ferocity]');
 await note.waitFor();
 assert.match(await note.innerText(),/Your Shield Skills always critically hit while the buff is active/);
 assert.equal(await note.locator('a[href="https://vaal.tools/mechanics/redblade_ferocity/"]').count(),1);
 assert.match(await t.locator('[data-item-weapon-native]').innerText(),/Warcry counts at least 20 Power/);
 assert.match(await t.locator('[data-item-weapon-native]').innerText(),/Gain Redblade Ferocity for 8 seconds/);
 assert.match(await item.locator('[data-current-item-reference]').innerText(),/Raise Shield/);
 assert.doesNotMatch(await note.innerText(),/all attacks|all spells|10 Power/);
 for(const id of ['base:heraldric-tower-shield:regular','unique:chernobog-s-pillar:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-redblade-ferocity]').count(),0);
 }
 console.log('PASS',width,'exact current Buff payoff, retained trigger and separate Raise Shield; base and named controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
