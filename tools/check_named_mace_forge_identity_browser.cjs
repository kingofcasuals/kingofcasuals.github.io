'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const [slug,name,key,word,matcher] of [
  ['trenchtimbre','Trenchtimbre','one_hand_mace_runeforged_spiked_club','Spiked Club',/same Melee Strike Range/],
  ['tidebreaker','Tidebreaker','two_hand_mace_runeforged_pointed_maul','Pointed Maul',/Strikes deal Splash Damage.*isn’t on the regular Tidebreaker/],
  ['quecholli','Quecholli','two_hand_mace_runeforged_crumbling_maul','Crumbling Maul',/critical-kill explosion.*10%.*Physical Damage/],
 ]){
  await p.goto(base+'#item='+encodeURIComponent('unique:'+slug+':regular'));
  const item=p.getByRole('region',{name:name+' item details',exact:true});
  const panel=item.locator('[data-named-mace-forge-outcome="'+slug+'"]');
  await panel.waitFor();a.equal(await panel.getAttribute('open'),null);
  await panel.locator('summary').press('Enter');
  a.match(await panel.innerText(),matcher);
  a.equal(await panel.getByRole('link',{name:'Exact outcome ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/'+key+'/');
  a.equal(await panel.getByRole('link',{name:'Recipe record ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Runeforged_'+word.replaceAll(' ','_'));
  if(slug==='trenchtimbre'){
   const linked=panel.getByRole('link',{name:/Guide’s Runeforged Spiked Club/});await linked.press('Enter');
   await p.getByRole('region',{name:'Runeforged Spiked Club item details',exact:true}).waitFor();
  }
 }
 await p.close();
 const w=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});w.setDefaultTimeout(12000);
 await w.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const paneFor=async id=>{
  await w.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
  const pane=w.locator('[id="item-panel-'+id+'"]');await pane.waitFor();
  await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return pane;
 };
 for(const [id,uid,bid,labels,values,urls] of [["unique:quecholli:regular", 201, 2092, ["Physical Damage", "Critical Hit Chance", "Attacks per Second"], ["56–69", "8.00%", "1.10"], ["https://vaal.tools/uniques/quecholli/", "https://pathofmuffins.com/uniques/quecholli"]], ["unique:shyaba:regular", 333, 2090, ["Physical Damage", "Critical Hit Chance", "Attacks per Second"], ["32–66", "5.00%", "1.20"], ["https://vaal.tools/uniques/shyaba/", "https://pathofmuffins.com/uniques/shyaba"]]]){
  const pane=await paneFor(id),stats=pane.locator('[data-current-regular-weapon-base101="1.0.1"]');
  await stats.waitFor();a.equal(await stats.count(),1,id);
  a.equal(await stats.getAttribute('data-unique-id'),String(uid),id);
  a.equal(await stats.getAttribute('data-base-id'),String(bid),id);
  a.equal(await stats.locator('h4').innerText(),'1.0.1 base weapon stats',id);
  a.equal(await stats.locator(':scope > p').first().innerText(),'Before quality and modifiers.',id);
  a.deepEqual(await stats.locator('dt').allTextContents(),labels,id);
  a.deepEqual(await stats.locator('dd').allTextContents(),values,id);
  a.deepEqual(await stats.locator('a').evaluateAll(es=>es.map(x=>[x.href,x.innerText,x.target,x.rel])),
   [[urls[1],'Path of Muffins 1.0.1 ↗','_blank','noopener noreferrer']],id);
  const mods=pane.locator('[data-current-unique-profile]');await mods.waitFor();
  if(id==='unique:quecholli:regular'){
   a.match(await stats.innerText(),/Quecholli’s own modifier sets its weapon Critical Hit Chance to 100%; 8% is the underlying base\./);
   a.match(await mods.innerText(),/This Weapon's Critical Hit Chance is 100%/i);
   a.match(await mods.innerText(),/Hits with this Weapon have no Critical Damage Bonus/i);
  }else{
   a.match(await mods.innerText(),/Equip requirements: level 28, 37 Strength, 50 Dexterity · Bare base requirement: 52 Strength before the item’s modifiers/);
   a.match(await mods.innerText(),/Always Hits/i);
   a.match(await mods.innerText(),/50% increased Attack Speed/i);
  }
  a.equal(await pane.locator('[data-item-historical-source-block] [data-current-regular-weapon-base101]').count(),0,id);
 }
 for(const [id,selector,facts] of [
  ['base:crumbling-maul:regular','[data-reviewed-properties]',['56–69','8%','1.1']],
  ['base:temple-maul:regular','[data-reviewed-properties]',['32–66','5%','1.2']],
  ['unique:quecholli:runeforged','[data-current-named-upgrade]',['Base weapon damage: 96–117']],
  ['unique:shyaba:runeforged','[data-current-named-upgrade]',['Base weapon damage: 59–122']],
 ]){
  const pane=await paneFor(id),section=pane.locator(selector);await section.waitFor();a.equal(await section.count(),1,id);
  for(const f of facts)a.ok((await section.innerText()).includes(f),id+' missing '+f);
  a.equal(await pane.locator('[data-current-regular-weapon-base101]').count(),0,id);
  if(id.endsWith(':runeforged')){
   a.equal(await section.locator('[data-standard-item-image-details]').getAttribute('data-standard-item-image-details'),id);
   const recipe=section.getByRole('link',{name:'Game-file recipe ↗',exact:true});
   a.equal(await recipe.count(),1,id);
   a.equal(await recipe.getAttribute('href'),'https://vaal.tools/uniques/'+id.split(':')[1]+'/',id);
  }
 }
 await w.close();console.log('PASS',e,'three exact mace outcomes and existing forged card link; two exact regular 1.0.1 mace bases');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
