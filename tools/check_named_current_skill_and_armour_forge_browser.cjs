'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});
 await p.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
 const open=async(id,name,kind='unique',variant='regular')=>{
  await p.goto('about:blank');
  await p.goto(root+'#item='+encodeURIComponent(kind+':'+id+':'+variant),{waitUntil:'domcontentloaded'});
  const pane=p.getByRole('region',{name:name+' item details',exact:true});
  await pane.getByRole('heading',{name:name+' item details',exact:true}).waitFor({timeout:30000});
  return pane;
 };
 for(const [id,n,attr,value,negative,count] of [
  ['nightwalker','Nightwalker','data-named-nightwalker-shadowstep',/active.*replaces your dodge roll.*teleport.*Shade/,/Level \d+|seconds? cooldown/,2],
  ['fidelio','Fidelio','data-named-fidelio-curtain-call',/Marks activate.*blinds nearby enemies.*Stealth.*Shade/,/on applying|on casting|Level \d+/,2],
  ['kaom-s-roots',"Kaom's Roots",'data-named-mountain-wake',/triggered physical slam.*2 m impact radius/,/Level \d+/,2],
  ['dusk-vigil','Dusk Vigil','data-named-practical-weapon-grant',/triggered Ember hovers for 1.3 seconds at base.*area Fire damage.*last enemy you targeted/,/reset.*Ember/,2],
  ['hysseg-s-claw',"Hysseg's Claw",'data-named-practical-weapon-grant',/Hinder.*when they appear.*Maim on hit.*one toward Companion limits/,/counts as one for all effects/,3],
  ['the-whispering-ice','The Whispering Ice','data-named-practical-weapon-grant',/consumes Chill and Freeze.*one bolt per Chill.*one bolt per point of enemy Power.*6 seconds at base.*three storms/,/1.0 changed/,2],
 ]){
  const pane=await open(id,n),line=pane.locator('['+attr+']');await line.waitFor({timeout:30000});
  a.equal(await line.count(),1);a.match(await line.innerText(),value);
  a.doesNotMatch(await line.innerText(),negative);a.equal(await line.locator('a').count(),count);
 }
 for(const [id,n,variantIds,table,patterns] of [
  ['the-unleashed','The Unleashed',[5458,5459,5460],'Runemastered_Revered_Vestments',[/30–50%.*effect of Arcane Surge/,/10–15%.*Energy Shield Recharge Rate/,/No additional built-in/]],
  ['keeper-of-the-arc','Keeper of the Arc',[5513,5514,5515],'Runemastered_Spiritbone_Crown',[/3 Sockets/,/25–50%.*\+250 to the Intelligence requirement.*100% reduced duration/,/Verisium Infusion every 5 seconds/]],
 ]){
  const pane=await open(id,n),box=pane.locator('[data-named-armour-forge-outcomes]');await box.waitFor({timeout:30000});
  a.equal(await box.getAttribute('open'),null);
  await box.locator('summary').press('Enter');
  a.equal(await box.locator('ol li').count(),3);
  a.equal(await box.locator('a').first().getAttribute('href'),'https://poe2db.tw/us/'+table);
  for(let i=0;i<3;i++){
   const line=box.locator('ol li').nth(i);a.match(await line.innerText(),patterns[i]);
   a.match(await line.locator('a').getAttribute('href'),new RegExp('_'+variantIds[i]+'/$'));
  }
  if(id==='the-unleashed')a.match(await box.innerText(),/All three share.*Immune to Curses/);
  else a.doesNotMatch(await box.innerText(),/Immune to Curses/);
 }
 for(const [id,name] of [['the-whispering-ice','The Whispering Ice'],['the-pandemonius','The Pandemonius']]){
  const pane=await open(id,name),patch=pane.locator('[data-item-patch101]'),heart=patch.locator('[data-named-heart-of-ice101]');
  await heart.waitFor({timeout:30000});a.equal(await pane.locator('[data-named-heart-of-ice101]').count(),1);
  a.match(await patch.innerText(),/Heart of Ice accepts damage-modifying supports again/);
  const copy=await heart.innerText();
  a.match(copy,/At skill level 1: 10% less Freeze Threshold, Chill as though dealing 75–112 Cold damage/);
  a.match(copy,/At skill level 20: 20% less Freeze Threshold, Chill as though dealing 3,606–5,409 Cold damage/);
  a.match(copy,/skill-level examples, not actual hit damage or item grant levels/);
  a.deepEqual(await heart.locator('a').evaluateAll(es=>es.map(e=>e.href)),['https://vaal.tools/skills/heart_of_ice/','https://poe2db.tw/us/Heart_of_Ice']);
  a.equal(await pane.locator('[data-item-historical-source-block] [data-named-heart-of-ice101]').count(),0);
  if(id==='the-whispering-ice')a.match(await pane.locator('[data-named-practical-weapon-grant="Icestorm"]').innerText(),/consumes Chill and Freeze/);
  else a.match(await pane.textContent(),/Existing copies are unaffected by the rework/);
 }
 for(const [id,name,kind,variant,settled] of [
  ['lapis-amulet','Lapis Amulet','base','regular','[data-item-patch101]'],
  ['clasped-sceptre','Clasped Sceptre','base','regular','[data-item-patch101]'],
  ['eventide-petals','Runemastered Eventide Petals','unique','runemastered','[data-current-named-upgrade]'],
 ]){
  const pane=await open(id,name,kind,variant);await pane.locator(settled).waitFor({timeout:30000});
  a.equal(await pane.locator('[data-named-heart-of-ice101]').count(),0);
 }
 for(const [id,name,slug,db,patterns,old] of [
  ['blueflame-bracers','Blueflame Bracers','frostflame','Frostflame',[
   /Igniting an enemy triggers Volatile Ice.*hits every 0.5 seconds until that Ignite expires.*cannot be Ignited again/,
   /5% more Freeze Buildup for each 1% of the enemy’s Ailment Threshold dealt by that Ignite per second/,
   /2–3 at skill level 1, 81–122 at skill level 20; base critical chance 12%/,
   /Quality gives up to 15% more Freeze Duration/],/Volatile Ice skill-bar display fixed/],
  ['keelhaul','Keelhaul','geyser','Geyser',[
   /flask use pulses every 0.15 seconds for 6 seconds at base, in a 1.2 m radius/,
   /100% more Chill magnitude and 100% more Freeze Buildup/,
   /1 at skill level 1, 40–60 at skill level 20; base critical chance 13%/,
   /Quality gives up to 40% more Chill magnitude and 40% more Freeze Buildup/],/Geyser skill-bar display fixed/],
  ['gloomform','Gloomform','shadow_illusion','Shadow_Illusion',[
   /requires a Martial Weapon or Unarmed/,
   /Shade lasts 2 seconds, and the explosion has a 3 m base radius/,
   /Modifiers to Shade damage apply to the explosion/,
   /Quality adds up to 0.4 m to the explosion radius/],/Sprint-hit trigger: no cooldown. Tooltip corrected/],
 ]){
  const pane=await open(id,name),patch=pane.locator('[data-item-patch101]'),note=patch.locator('[data-named-granted-effect101="'+slug+'"]');
  await note.waitFor({timeout:30000});a.equal(await pane.locator('[data-named-granted-effect101]').count(),1);
  a.match(await patch.innerText(),old);
  for(const pattern of patterns)a.match(await note.innerText(),pattern,id);
  a.doesNotMatch(await note.innerText(),/cooldown|grants Level|requires Level|damage over time/i);
  if(slug!=='shadow_illusion')a.match(await note.innerText(),/skill values, not item grant levels/);
  a.deepEqual(await note.locator('a').evaluateAll(es=>es.map(e=>e.href)),['https://vaal.tools/skills/'+slug+'/','https://poe2db.tw/us/'+db]);
  a.equal(await pane.locator('[data-item-historical-source-block] [data-named-granted-effect101]').count(),0);
  if(slug==='frostflame')a.match(await pane.textContent(),/Volatile Ice, which deals Cold damage over the Ignite’s duration/);
  else if(slug==='geyser')a.match(await pane.textContent(),/Geyser — levels 1–20 in the 1.0.0c item data/);
  else a.match(await patch.locator('[data-gloomform-hotfix101]').innerText(),/skill still works the same/);
 }
 for(const [id,name,kind,variant,settled] of [
  ['goldcast-cuffs','Goldcast Cuffs','base','regular','[data-base-reference]'],
  ['linen-belt','Linen Belt','base','regular','[data-base-reference]'],
  ['waxed-jacket','Waxed Jacket','base','regular','[data-item-base-movement-penalty]'],
  ['blueflame-bracers','Runemastered Blueflame Bracers','unique','runemastered','[data-current-named-upgrade]'],
  ['gloomform','Runemastered Gloomform','unique','runemastered','[data-current-named-upgrade]'],
 ]){
  const pane=await open(id,name,kind,variant);await pane.locator(settled).first().waitFor({timeout:30000});
  a.equal(await pane.locator('[data-named-granted-effect101]').count(),0);
 }
 console.log('PASS',engine,'six exact named skill descriptions, two current Heart of Ice grants, three current named granted effects and two scoped Runemastered families');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
