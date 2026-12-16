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


 const item=await detail('unique:eyes-of-the-runefather:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const note=t.locator('[data-item-runefather-context]');
 await note.waitFor();
 assert.match(await note.innerText(),/Adds 5 Power to affected enemies/);
 assert.match(await note.innerText(),/\+1 Armour, \+1 Evasion Rating and \+1 Stun Threshold, up to 10,000 stacks.*lost on death or when you change areas/);
 for(const slug of ['challenge','boast'])assert.equal(await note.locator('a[href="https://vaal.tools/mechanics/runefather_s_'+slug+'/"]').count(),1);
 const modifiers=await t.locator('[data-item-weapon-native]').innerText();
 assert.match(modifiers,/6 metres in front of you when Raised, no more than once every 2 seconds/);
 assert.match(modifiers,/Gain 1 Runefather.s Boast per Power/);
 assert.match(await item.locator('[data-current-item-reference]').innerText(),/Parry/);
 for(const id of ['unclassified:legacy-of-eyes-of-the-runefather:regular','unique:redblade-banner:regular']){
  const other=await detail(id);await other.locator('h4').first().waitFor({state:'attached'});
  assert.equal(await other.locator('[data-item-runefather-context]').count(),0);
 }
 console.log('PASS',width,'exact Challenge/Boast mechanics, retained named scope and two neighbor controls');
 }finally{await b.close()}
}
(async()=>{for(const width of [320,390,1920])await run(engine,process.env.GUIDE_BROWSER_EXECUTABLE,width)})().catch(e=>{console.error(e);process.exitCode=1});
