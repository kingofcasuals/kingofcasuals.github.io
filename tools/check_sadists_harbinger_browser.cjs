'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:width<400?730:1080},reducedMotion:'reduce'});
 p.setDefaultTimeout(10000);
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const detail=async(id,name)=>{
  await p.goto(url+'#item='+encodeURIComponent(id));
  return p.getByRole('region',{name:name+' item details',exact:true});
 };
 const item=await detail('unique:sadist-s-mercy:regular',"Sadist's Mercy"), ref=item.locator('[data-current-item-reference]');
 const note=ref.locator('[data-item-sadists-harbinger]');
 await note.waitFor();
 const text=await note.innerText();
 assert.match(text,/hit Rare or Unique enemies, or when you kill an enemy with a melee hit.*kill trigger is limited to once every 0.05 seconds/);
 assert.match(text,/2 m radius.*from kills add unscalable Physical damage equal to 8% of that enemy’s Life.*5% more damage per Power/);
 for(const href of ['https://vaal.tools/skills/harbinger_of_madness/','https://poe2db.tw/us/Harbinger_of_Madness'])assert.equal(await ref.locator('a[href="'+href+'"]').count(),1);
 assert.match(await ref.innerText(),/Persistent item skill/);
 assert.doesNotMatch(await ref.innerText(),/Level 16|Level.*1–20|everyone.*0.05/);
 assert.match(await item.locator('[data-item-weapon-native]').innerText(),/Hits with this Weapon inflict \(2–5\) Gruelling Madness/);
 for(const [id,name] of [['base:flanged-mace:regular','Flanged Mace'],['unique:tidebreaker:regular','Tidebreaker']]){
  const other=await detail(id,name);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-sadists-harbinger]').count(),0);
 }
 console.log('PASS',width,'separate hit/kill apparition conditions, kill-only throttle and damage, native and neighboring controls');
 await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
