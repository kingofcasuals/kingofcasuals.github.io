'use strict';
const assert=require('node:assert/strict'), key=process.env.GUIDE_BROWSER||'chromium';
const { [key]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const p=await b.newPage({viewport:{width,height:width<400?730:1080}});
 p.setDefaultTimeout(15000);
 await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const index=await (await p.request.get(origin+'data/item-catalogue/index.json')).json();
 const detail=async id=>{
   const item=index.items.find(row=>row.id===id);assert.ok(item,id);
   await p.goto(origin+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   return p.getByRole('region',{name:item.name+' item details',exact:true});
 };
 const item=await detail('unique:cadiro-s-gambit:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const group=t.locator('[data-item-cadiro-arrow-modes]'), exp=group.locator('summary');
 await exp.waitFor();assert.equal(await group.getAttribute('open'),null);
 await exp.press('Enter');assert.notEqual(await group.getAttribute('open'),null);
 const expected=[
 ['splinter','Splits toward 6 targets.'],['reversing','Pierces all targets and returns to you.'],
 ['covetous','Enemies killed by this arrow drop items with 600% increased rarity.'],['blunt','Causes 600% increased Stun Buildup.']];
 assert.deepEqual(await group.locator('dd').allTextContents(),expected.map(x=>x[1]));
 for(const [slug] of expected)assert.equal(await group.locator('a[href="https://vaal.tools/mechanics/'+slug+'_arrows/"]').count(),1);
 assert.doesNotMatch(await group.innerText(),/chance|equally|Crescendo|Diamond/);
 assert.match(await item.textContent(),/Crescendo Arrows still chain six additional times/);
 assert.match(await item.textContent(),/Diamond Arrows now have Lucky critical hit chance/);
 for(const id of ['unique:rearguard:regular','base:primed-quiver:regular']){
  const other=await detail(id);await other.getByText('Quiver',{exact:false}).first().waitFor();
  assert.equal(await other.locator('[data-item-cadiro-arrow-modes]').count(),0);
 }
 console.log('PASS',width,'four exact current modes and linked definitions; official two explanations unchanged and neighboring routes clean');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
