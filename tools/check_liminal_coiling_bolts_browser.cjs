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


 const item=await detail('unique:liminal-coil:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const note=t.locator('[data-item-liminal-coiling-bolts]');
 await note.waitFor();
 assert.match(await note.innerText(),/one Physical projectile and one Chaos projectile together.*Both can chain through any number of cursed targets/);
 assert.equal(await note.locator('a[href="https://vaal.tools/skills/coiling_bolts/"]').count(),1);
 assert.deepEqual(await t.locator('[data-item-weapon-granted] li').allTextContents(),['Coiling Bolts']);
 assert.match(await item.textContent(),/9% base Critical Hit Chance for Coiling Bolts/);
 assert.doesNotMatch(await note.innerText(),/all targets|Level|71–113|43–53/);
 for(const id of ['base:siphoning-wand:regular','unique:cursecarver:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-liminal-coiling-bolts]').count(),0);
 }
 console.log('PASS',width,'two exact projectile types and curse-only chain context; official crit and neighboring controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
