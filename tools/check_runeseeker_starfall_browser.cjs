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


 const item=await detail('unique:runeseeker-s-call:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const note=t.locator('[data-item-runeseeker-starfall]');
 await note.waitFor();
 assert.match(await note.innerText(),/enemy, or a random nearby spot if none can be targeted.*Every 15th trigger creates a large star.*at most once every 2 seconds/);
 assert.equal(await note.locator('a[href="https://vaal.tools/skills/the_stars_answer/"]').count(),1);
 assert.deepEqual(await t.locator('[data-item-weapon-granted] li').allTextContents(),['The Stars Answer']);
 const rank=t.locator('[data-item-runeseeker-grant-range]');
 await rank.waitFor();
 assert.equal(await item.locator('[data-item-runeseeker-grant-range]').count(),1);
 assert.match(await rank.innerText(),/^The Stars Answer: Levels 1–20 in the 1\.0\.0c item data\. Which levels you can find isn’t confirmed\./);
 assert.equal(await rank.getByRole('link',{name:'1.0.0c item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/runeseeker_s_call/');
 assert.match(await t.innerText(),/Required level\s+65/);
 const forged=item.locator('details[data-runeseeker-forge-outcomes]');
 await forged.locator(':scope > summary').press('Enter');
 for(const id of [2194,2195,2196]){
  const outcome=forged.getByRole('link',{name:'Exact outcome '+id+' ↗',exact:true});
  await outcome.waitFor();
  assert.equal(await outcome.getAttribute('href'),'https://vaal.tools/items/wand_runemastered_runic_fork_'+id+'/');
 }
 assert.equal(await forged.locator('[data-item-runeseeker-grant-range]').count(),0);
 assert.doesNotMatch(await forged.innerText(),/Levels 1–20/);
 assert.ok(!index.some(r=>r.id==='base:runic-fork:regular'),'ordinary Runic Fork is not a published card in this build');
 const text=await item.textContent();
 assert.match(text,/11% base Critical Hit Chance/);
 assert.match(text,/14% base Critical Hit Chance/);
 assert.doesNotMatch(await note.innerText(),/Rune|Level|cast every/);
 for(const id of ['socketable:legacy-of-runeseeker-s-call:regular','unique:adonia-s-ego:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-runeseeker-starfall]').count(),0);
  assert.equal(await other.locator('[data-item-runeseeker-grant-range]').count(),0);
 }
 console.log('PASS',width,'exact Starfall target fallback and large-star cadence; official patch and independent Rune/Wand controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
