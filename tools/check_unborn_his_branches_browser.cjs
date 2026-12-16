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
 const item=await detail('unique:the-unborn-lich:regular'), t=item.locator('[data-current-weapon-tooltip]');
 const group=t.locator('[data-item-unborn-skill-branches]'), exp=group.locator('summary');
 await exp.waitFor();assert.equal(await group.getAttribute('open'),null);
 await exp.press('Enter');assert.notEqual(await group.getAttribute('open'),null);
 const expected=['Dark Horizon','Foul Emergence','Grave Command','Scattering Calamity','Vile Intrusion','Winnowing Flame'].map(x=>'His '+x);
 assert.deepEqual(await group.locator('li').allTextContents(),expected);
 for(const url of ['https://vaal.tools/uniques/the_unborn_lich/','https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/staff.lua#L204-L234'])
  assert.equal(await group.locator('a[href="'+url+'"]').count(),1);
 assert.deepEqual(await t.locator('[data-item-weapon-granted] li').allTextContents(),['Feast of Flesh']);
 assert.match(await t.locator('[data-item-weapon-by-copy]').innerText(),/One of six/);
 assert.doesNotMatch(await group.innerText(),/Level|chance|always/);
 assert.match(await item.textContent(),/2\.4-second base cast time/);
 assert.match(await item.textContent(),/bound minion more damage/);
 for(const id of ['base:ravenous-staff:regular','unique:the-raven-s-flock:regular']){
  const other=await detail(id);await other.getByText('Staff',{exact:false}).first().waitFor();
  assert.equal(await other.locator('[data-item-unborn-skill-branches]').count(),0);
 }
 console.log('PASS',width,'exact six by-copy names, separate Feast and date, neighboring named and ordinary controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
