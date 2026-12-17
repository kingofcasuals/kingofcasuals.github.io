'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,scale] of [[320,700,2],[568,380,2],[1920,1080,1]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=tips');
  if(scale!==1)await p.addStyleTag({content:'html{font-size:200% !important}'});
  const heading=p.locator('#page-tips.active h2').first(),skip=p.getByRole('link',{name:'Skip to content',exact:true});
  await heading.waitFor();
  const history=await p.evaluate(()=>[location.href,window.history.length,window.history.state]);
  const isFocused=x=>x.evaluate(el=>el===document.activeElement);
  await p.keyboard.press('Tab');a.ok(await isFocused(skip),'first Tab targets skip');
  a.ok(await skip.evaluate(el=>{const r=el.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'skip is painted, reachable, and not under sticky controls');
  await p.keyboard.press('Enter');a.ok(await isFocused(heading),'skip focuses active Tips heading');
  a.ok(await heading.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'heading is readable');
  a.deepEqual(await p.evaluate(()=>[location.href,window.history.length,window.history.state]),history,'skip does not change route/history');
  await p.keyboard.press('Tab');a.ok(await isFocused(p.locator('#page-tips.active summary').filter({hasText:'New or returning? Start here'})),'next Tab goes into Tips');
  console.log('PASS skip',e,width,height,scale);await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const open=async v=>{const id=v.includes(':')?v:'unique:'+v+':regular';
  await p.goto(base+'#item='+encodeURIComponent(id));const pane=p.locator('[id="item-panel-'+id+'"]');await pane.getByRole('heading').nth(1).waitFor();return pane;};
 for(const [id,outcome,copy,slug,recipe] of [
  ['the-infinite-pursuit','5561',/Bronze Greaves outcome has 5%/,'the_infinite_pursuit','Bronze_Greaves'],
  ['trampletoe','5562',/Trimmed Greaves outcome has 5%/,'trampletoe','Trimmed_Greaves'],
  ['gamblesprint','5565',/Embossed Boots outcome has 5%/,'gamblesprint','Embossed_Boots'],
  ['luminous-pace','5569',/Straw Sandals outcome has 5%/,'luminous_pace','Straw_Sandals'],
  ['briarpatch','5564',/Laced Boots outcome has 5%/,'briarpatch','Laced_Boots'],
  ['obern-s-bastion','5576',/Stacked Sabatons outcome has 10%/,'obern_s_bastion','Stacked_Sabatons'],
  ['ghostmarch','5580',/Threaded Shoes outcome has 5%/,'ghostmarch','Threaded_Shoes'],
  ['beetlebite','5580',/Threaded Shoes outcome has 5%/,'beetlebite','Threaded_Shoes']]){
  const pane=await open(id), note=pane.locator('[data-named-forged-boot-outcome="'+outcome+'"]');
  await note.waitFor();a.equal(await note.count(),1);a.match(await note.innerText(),copy);
  a.match(await note.innerText(),/not a bonus on the regular Unique/);
  a.deepEqual(await note.locator('a').evaluateAll(x=>x.map(a=>a.href)),['https://vaal.tools/uniques/'+slug+'/','https://poe2db.tw/us/Runemastered_'+recipe]);
 }
 for(const [id,key,copy] of [
  ['the-hollow-mask','hollow-mask-ancient-blooms',/Ancient Blooms within 5 m.*Uncollected blooms fade after 25 seconds/],
  ['sandstorm-visage','sandstorm-critical-weakness',/1 percentage point to the total Critical Hit chance.*up to 10 stacks/],
  ['winter-s-bite','winters-bite-opening-blow',/Life before the hit.*65% for Normal, 80% for Magic, 90% for Rare, or 95% for Unique.*doesn’t have to be the first hit/],
  ['vis-mortis','vis-mortis-unholy-might',/your minions 30% of their damage as extra Chaos Damage.*does not grant the buff to you/],
  ['the-covenant','the-covenant-life-remnants',/hits can create a Remnant at most once every 3 seconds.*kills have a chance.*above your normal maximum Life/],
  ['cospri-s-will','cospri-withering-presence',/active.*periodically inflicts Withered on enemies in your Presence/],
  ['chernobog-s-pillar','chernobog-fire-from-block',/chance to Block sets how much extra Fire Damage.*don’t need to successfully Block first.*doesn’t convert/],
  ['lycosidae','lycosidae-poison-on-block',/200 base Chaos damage.*calculate the Poison.*isn’t an instant hit or the final Poison damage/],
  ['vestige-of-darkness','vestige-blind',/20% less Accuracy Rating and 20% less Evasion Rating by default/],
  ['shankgonne','shankgonne-black-powder',/replaces your dodge roll with a leap.*Blinds and Ignites enemies where you started.*detonates Grenades/],
  ['the-empty-roar','empty-roar-runeforged-3587',/separate Runeforged Cultist Greathammer.*keeps Strike Splash.*20–30% increased Bleeding Duration/],
  ['forgotten-warden','forgotten-warden-spirit-vessel',/Bear, Werewolf, or Wyvern.*companion uses copies.*20% more damage per different skill/],
  ['reverie','reverie-rite-restoration',/Stand inside.*Life regeneration.*Armour, Evasion and Energy Shield.*allies inside.*Spending Mana inside strengthens it/],
  ['lightning-coil','lightning-coil-valako',/taking Lightning Damage builds charge.*spends that charge to trigger a chaining lightning bolt/],
  ['kaltenhalt','kaltenhalt-cold-thorns',/melee attack by default.*don’t add damage to your own attacks or require you to Parry or Block/],
  ['perfidy','perfidy-intimidated',/in your Presence.*take 10% increased damage and deal 10% reduced damage/],
  ['brain-rattler','brain-rattler-electrocution',/stops it from acting for 5 seconds by default/],
  ['rondel-de-ezo','rondel-enfeeble',/When you Block.*Cursed enemies deal less damage/],
  ['bramblejack','bramblejack-surrounded',/at least five enemies are within 3 metres/],
  ['radiant-grief','radiant-grief-radius',/2\.4 m base Ignite radius, before Light Radius and quality/]]){
  const pane=await open(id),note=pane.locator('[data-exact-current-item-note="'+key+'"]');
  await note.waitFor();a.equal(await note.count(),1);a.match(await note.innerText(),copy);a.equal(await note.getByRole('link').count(),2);
 }
 for(const id of ['base:laced-boots:regular','base:threaded-shoes:regular','base:stacked-sabatons:regular','base:rusted-cuirass:regular','base:ancestral-mail:regular','base:ridged-buckler:regular','base:knight-armour:regular','base:bronze-greaves:regular','base:trimmed-greaves:regular','base:embossed-boots:regular','base:straw-sandals:regular','base:cultist-greathammer:regular','base:rampart-tower-shield:regular']){
  const pane=await open(id);a.equal(await pane.locator('[data-named-forged-boot-outcome],[data-exact-current-item-note]').count(),0,id);
 }
 const twisted=await open('twisted-empyrean'),forge=twisted.locator('[data-twisted-empyrean-forge]');
 await forge.waitFor();a.equal(await forge.getAttribute('open'),null);
 await forge.locator('summary').press('Enter');
 a.deepEqual(await forge.locator('li[data-forge-outcome]').evaluateAll(xs=>xs.map(x=>x.dataset.forgeOutcome)),['3644','3645','3646']);
 for(const [id,match] of [['3644',/Fissures have a 50% chance/],['3645',/200–300% increased Freeze Buildup/],['3646',/80% of this weapon’s base damage is Cold/]]){
  a.match(await forge.locator('[data-forge-outcome="'+id+'"]').innerText(),match);
 }
 a.match(await forge.innerText(),/not three bonuses on one weapon/);
 a.equal(await forge.getByRole('link').count(),2);
 const olro=await open('olrovasara'),o=olro.locator('[data-olrovasara-forge]');
 await o.waitFor();a.equal(await o.getAttribute('open'),null);await o.locator('summary').press('Enter');
 a.deepEqual(await o.locator('li[data-forge-outcome]').evaluateAll(xs=>xs.map(x=>x.dataset.forgeOutcome)),['2075','2076','2077']);
 for(const [id,match] of [['2075',/All base weapon damage is Cold.*Separately, 100% of Lightning Damage/],
   ['2076',/4–6% of Damage as Extra Lightning Damage per 50 Runic Ward Cost/],['2077',/1.5–2 m to Melee Strike Range/]]){
  a.match(await o.locator('[data-forge-outcome="'+id+'"]').innerText(),match);
 }
 const ordinary=await open('base:torment-club:regular');
 a.equal(await ordinary.locator('[data-olrovasara-forge]').count(),0);
 for(const width of [320,1920]){
  await p.setViewportSize({width,height:850});
  for(const [modern,old,jewel] of [['eshtera-s-path','cold','Sapphire'],['safrin-s-resolve','fire','Ruby'],['zaida-s-longevity','lightning','Emerald']]){
   const current=await open(modern),disclosure=current.locator('[data-socket-ring-history]');
   await current.getByText('Older 0.5.5 reference, separate from the 1.0 item data above.',{exact:true}).waitFor();
   a.equal(await disclosure.getAttribute('open'),null);
   a.equal(await current.getByText('1 Jewel Socket · '+jewel+' Jewels only',{exact:true}).count(),1);
   a.equal(await disclosure.locator('[data-socket-ring-archive-link]').getAttribute('href'),'#item='+encodeURIComponent('unique:sekhema-s-resolve-'+old+':regular'));
   const archiveId='unique:sekhema-s-resolve-'+old+':regular';
   await p.goto(base+'#item='+encodeURIComponent(archiveId));
   const archive=p.locator('[id="item-panel-'+archiveId+'"]');
   await archive.locator('[data-historical-rename-link]').waitFor();
   await archive.getByText('Historical record. This 0.5.5 source verifies the item identity only, not its 1.0 stats or availability.',{exact:true}).waitFor();
   a.equal(await archive.locator('[data-socket-ring-history]').count(),0);
  }
 }
 console.log('PASS scoped game facts',e);
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
