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
 const current=t.locator('[data-item-unborn-skill-branches101]'),cs=current.locator('summary');
 await cs.waitFor({state:'visible'});await cs.scrollIntoViewIfNeeded();
 assert.equal(await cs.innerText(),'See the five possible His skills in 1.0.1');
 assert.equal(await current.getAttribute('open'),null);
 await cs.press('Enter');assert.notEqual(await current.getAttribute('open'),null);
 assert.equal(await cs.evaluate(x=>document.activeElement===x),true);
 const expectedCurrent=[
  ['His Foul Emergence','his_foul_emergence','His_Foul_Emergence',/2.8 m radius.*8 seconds.*10 seconds.*no Mana.*8-second base cooldown/],
  ['His Grave Command','his_grave_command','His_Grave_Command',/Rare Undead.*Hindered.*Soul Crystal.*8–11.8 seconds at skill levels 1–20.*four monster modifiers/],
  ['His Scattering Calamity','his_scattering_calamity','His_Scattering_Calamity',/0.7 seconds.*1.2 seconds apart at base.*resets their timers.*10% more damage per previously fired Wellsprite.*8–10 at skill levels 1–20/],
  ['His Vile Intrusion','his_vile_intrusion','His_Vile_Intrusion',/Cull threshold.*destroy it.*Physical explosion damage to nearby enemies.*4 seconds.*4 m radius.*100% increased Impale Magnitude/],
  ['His Winnowing Flame','his_winnowing_flame','His_Winnowing_Flame',/Consumes Ignite.*unscalable Fire damage equal to 30% of the highest expected remaining damage.*2 m radius.*cannot be triggered/]
 ];
 assert.deepEqual(await current.locator('li strong').allTextContents(),expectedCurrent.map(x=>x[0]));
 assert.equal(await current.locator('li').count(),5);
 for(const [name,slug,db,copy] of expectedCurrent){
  const li=current.locator('[data-item-unborn-skill101="'+slug+'"]');assert.equal(await li.count(),1,name);
  await li.scrollIntoViewIfNeeded();
  assert.match(await li.locator('p').first().innerText(),copy,name);
  assert.deepEqual(await li.locator('a').evaluateAll(xs=>xs.map(x=>[x.href,x.target,x.rel])),[
   ['https://vaal.tools/skills/'+slug+'/','_blank','noopener noreferrer'],['https://poe2db.tw/us/'+db,'_blank','noopener noreferrer']],name);
 }
 assert.doesNotMatch(await current.innerText(),/His Dark Horizon|2–3 times on Hit|Level 15|level 15/);
 assert.deepEqual(await current.locator(':scope > p a').evaluateAll(xs=>xs.map(x=>[x.href,x.textContent])),[
  ['https://vaal.tools/uniques/the_unborn_lich/','1.0.1 named item data ↗'],['https://poe2db.tw/us/The_Unborn_Lich','PoE2DB item modifiers ↗']]);
 const group=t.locator('[data-item-unborn-skill-branches]'), exp=group.locator('summary');
 await exp.waitFor();assert.equal(await group.getAttribute('open'),null);
 assert.equal(await exp.innerText(),'Earlier six-name reference (1.0.0b)');
 await exp.scrollIntoViewIfNeeded();
 await exp.press('Enter');assert.notEqual(await group.getAttribute('open'),null);
 const expected=['Dark Horizon','Foul Emergence','Grave Command','Scattering Calamity','Vile Intrusion','Winnowing Flame'].map(x=>'His '+x);
 assert.deepEqual(await group.locator('li').allTextContents(),expected);
 for(const url of ['https://vaal.tools/uniques/the_unborn_lich/','https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/staff.lua#L204-L234'])
  assert.equal(await group.locator('a[href="'+url+'"]').count(),1);
 assert.deepEqual(await t.locator('[data-item-weapon-granted] li').allTextContents(),['Feast of Flesh']);
 assert.match(await t.locator('[data-item-weapon-by-copy]').innerText(),/The 1.0.1 item data lists five possible His skills/);
 assert.match(await group.innerText(),/One of six His skills can be granted\. The exact skill and additional modifiers vary by copy\./);
 assert.match(await group.innerText(),/His Dark Horizon appears in this earlier reference, not in the current named grant rows\. Its current skill description is marked unused\./);
 assert.equal(await group.getByRole('link',{name:'Current skill reference ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/his_dark_horizon/');
 assert.equal(await exp.evaluate(x=>document.activeElement===x),true);
 assert.doesNotMatch(await group.innerText(),/Level|chance|always/);
 assert.match(await item.textContent(),/2\.4-second base cast time/);
 assert.match(await item.textContent(),/bound minion more damage/);
 for(const [id,selector,fact] of [
  ['base:ravenous-staff:regular','[data-reviewed-properties]','Feast of Flesh'],
  ['unique:the-raven-s-flock:regular','[data-current-item-reference]','Spiralling Conspiracy'],
  ['unique:the-sentry:runeforged','[data-current-named-upgrade]','Upgrade recipe · 1.0.1'],
  ['unique:the-sentry:runemastered','[data-current-named-upgrade]','Upgrade recipe · 1.0.1']
 ]){
  await p.goto(origin+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
  const other=p.locator('[id="item-panel-'+id+'"]'),proof=other.locator(selector);
  await proof.waitFor({state:'visible'});await proof.scrollIntoViewIfNeeded();
  assert.ok((await proof.innerText()).includes(fact),id);
  assert.equal(await other.locator('[data-item-unborn-skill-branches]').count(),0,id);
  assert.equal(await other.locator('[data-item-unborn-skill-branches101]').count(),0,id);
  if(id.includes('the-sentry'))assert.deepEqual(await proof.locator('[data-outcome-id]').evaluateAll(xs=>xs.map(x=>x.dataset.outcomeId)),
   [id.endsWith(':runeforged')?'FourQuarterstaffVerisium3a':'FourQuarterstaffVerisium3b'],id);
 }
 console.log('PASS',width,'five current choices and preserved earlier six, separate Feast and date, ordinary and upgrade controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
