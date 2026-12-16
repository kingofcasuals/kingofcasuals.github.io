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


 const item=await detail('unique:palm-of-the-dreamer:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const note=t.locator('[data-item-dreamer-gloom-shrine]');
 await note.waitFor();
 assert.match(await note.innerText(),/Slain enemies explode for Chaos damage equal to 25% of their maximum Life/);
 assert.equal(await note.locator('a[href="https://vaal.tools/mechanics/dreaming_gloom_shrine/"]').count(),1);
 const native=await t.locator('[data-item-weapon-native]').innerText();
 assert.match(native,/Dreaming Gloom Shrine/);assert.match(native,/100% reduced Spirit/);
 assert.match(await item.locator('[data-current-item-reference]').innerText(),/Impurity.*[\s\S]*Chaos Resistance/);
 assert.doesNotMatch(await note.innerText(),/you kill|allies|minions|your maximum Life/);
 for(const id of ['unique:guiding-palm-of-the-eye:regular','unique:sacred-flame:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-dreamer-gloom-shrine]').count(),0);
 }
 console.log('PASS',width,'Dreamer exact slain-enemy explosion, separate Impurity and Spirit, two Shrine Sceptre neighbor controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1;});
