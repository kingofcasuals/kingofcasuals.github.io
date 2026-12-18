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


 const item=await detail('unique:tidebreaker:regular'), ref=item.locator('[data-current-item-reference]');
 const n=ref.locator('[data-item-anchor-drop-cooldown]');
 await n.waitFor();assert.equal(await n.innerText(),'2-second base cooldown');
 assert.match(await ref.innerText(),/Anchor Drop.*[\s\S]*Triggered effect/);
 const note=ref.locator('[data-item-reported-grant-level="anchor_drop"]');
 assert.equal(await note.count(),1);
 assert.match(await note.innerText(),/^Reported skill level: 11\./);
 assert.equal(await note.evaluate((e)=>e.closest('dd').querySelector('[data-item-anchor-drop-cooldown]')?.textContent),'2-second base cooldown');
 assert.deepEqual(await note.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
  'https://poe2db.tw/us/Tidebreaker','https://mobalytics.gg/poe-2/database/weapons/tidebreaker']);

 for(const href of ['https://vaal.tools/skills/anchor_drop/','https://poe2db.tw/us/Anchor_Drop'])
  assert.equal(await ref.locator('a[href="'+href+'"]').count(),1);
 assert.match(await item.textContent(),/After you Heavy Stun a Rare or Unique enemy.*after a short delay/);
 assert.doesNotMatch(await item.textContent(),/lands after 2 seconds|always triggers every 2 seconds|Level 2 Anchor Drop/);
 for(const id of ['base:pointed-maul:regular','unique:the-hammer-of-faith:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-anchor-drop-cooldown]').count(),0);
  assert.equal(await other.locator('[data-item-reported-grant-level="anchor_drop"]').count(),0);
 }
 console.log('PASS',width,'Tidebreaker’s exact trigger cooldown distinguished from short impact delay and other routes');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
