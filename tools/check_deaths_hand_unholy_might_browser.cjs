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


 const item=await detail('unique:death-s-hand:regular'), t=item.locator('[data-current-projected-tooltip]');
 const note=t.locator('[data-item-deaths-hand-unholy-might]');
 await note.waitFor();
 assert.match(await note.innerText(),/While active.*30% of all damage as extra Chaos Damage to whoever has it/);
 assert.equal(await note.locator('a[href="https://vaal.tools/mechanics/unholy_might/"]').count(),1);
 assert.match(await t.locator('[data-item-weapon-native]').innerText(),/Gain Unholy Might for 10 seconds when your Minions Revive/);
 assert.match(await t.locator('[data-item-weapon-native]').innerText(),/Your Minions Gain Unholy Might for 10 seconds when they Revive/);
 assert.match(await item.locator('[data-current-item-reference]').innerText(),/Heart of Ice/);
 assert.doesNotMatch(await note.innerText(),/always|permanent|Chance|Level/);
 for(const id of ['base:clasped-sceptre:regular','unique:the-dark-defiler:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-deaths-hand-unholy-might]').count(),0);
 }
 console.log('PASS',width,'exact revive buff payoff; both durations and base skill unchanged, ordinary and named controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
