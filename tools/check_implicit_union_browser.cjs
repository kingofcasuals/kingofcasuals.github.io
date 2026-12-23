'use strict';
const assert=require('node:assert/strict');
const { [process.env.GUIDE_BROWSER||'chromium']: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const allTraits=require('../docs/poe2/data/item-current-base-traits.json');
const traits=Object.entries(allTraits).filter(([,x])=>x.role==='granted_skill');
const profiles=require('../docs/poe2/data/item-current-unique-profiles.json');
const ranges=require('../docs/poe2/data/item-range-observations.json');
const catalogue=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const related=Object.entries(profiles).filter(([,x])=>x.implicit_roles);
const sockets=Object.entries(ranges.current_socket_effects.items);
const norm=s=>s.replace(/(\d)-(\d)/g,'$1–$2');
assert.equal(traits.length,123);
assert.equal(Object.values(allTraits).filter(x=>x.role==='base_movement_penalty').length,99);
const shieldPenalty=Object.entries(allTraits).filter(([,x])=>x.role==='shield_base_movement_penalty');
const addedShields=['aureate-targe','blacksteel-tower-shield','defiant-tower-shield','deified-crest-shield','empyreal-crest-shield','grand-targe','mosaic-targe','phalanx-tower-shield','stoic-crest-shield'];
assert.equal(shieldPenalty.length,18);
assert.ok(addedShields.every(name=>shieldPenalty.some(([id])=>id==='movement:base:'+name+':regular')));
assert.equal(Object.keys(allTraits).length,123+99+18);
assert.equal(related.length,23);
assert.equal(sockets.length,28);
const screens=[320,390,1920];
const only=process.argv[3];
const samples={
 traits:new Set(['base:aegis-buckler:regular','base:parrying-dagger:regular','base:splintered-tower-shield:regular','base:war-spear:runeforged','base:winged-spear:runeforged','base:amphora-trap:regular','base:conduit-trap:regular']),
 profiles:new Set(['unique:choir-of-the-storm:regular','unique:the-covenant:regular','unique:call-of-the-brotherhood:regular','unique:bursting-decay:regular','unique:rampart-raptor:regular']),
 sockets:new Set(['socketable:body-rune:regular','socketable:desert-rune:regular','socketable:iron-rune:regular']),
};
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of screens){
  let page,n=0,activeId='';
  const open=async id=>{
   // Direct #item arrival can still synchronize native history. A new context
   // every 12 cases keeps hash routing below WebKit's per-document write limit.
   if(n%12===0){
    if(page)await page.close();
    page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
    page.setDefaultTimeout(14000);
    page.on('pageerror',error=>console.error('item route pageerror',width,activeId,page.url(),error.stack||error.message));
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   }
   activeId=id;
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded',timeout:30000});
   const item=catalogue[id];
   const prefix=item.variant==='runeforged'?'Runeforged ':item.variant==='runemastered'?'Runemastered ':'';
   const suffix=(item.variant==='legacy'?' (legacy)':'')+(item.archive_variant_qualifier?' ('+item.archive_variant_qualifier+')':'');
   const pane=page.getByRole('region',{name:prefix+item.name+suffix+' item details',exact:true});
   await pane.waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow on '+id);
   n++;return pane;
  };
  const pairs=terms=>terms.evaluateAll(ts=>ts.map(t=>[t.textContent.trim(),t.nextElementSibling.firstChild.textContent.trim()]));
  for(const [id,trait] of traits){
   if(only?id!==only:width!==390&&!samples.traits.has(id)&&!trait.grant_levels)continue;
   const pane=await open(id),group=pane.locator('[data-current-base-trait]');
   await group.waitFor();
   assert.equal(await group.count(),1,id);
   assert.equal(await group.getAttribute('data-current-base-trait'),trait.role,id);
   const label=trait.role==='granted_skill'?'Granted skill':'Built-in modifier';
   const sword=trait.slot==='One Hand Sword'&&trait.variant==='regular'&&trait.value==='Parry';
   const levels=trait.grant_levels, second=trait.aux[0];
   const baseGrant='Shrapnel Trap: level 1'+(second?'; '+second+': level '+levels?.levels[1]:'')+'.';
   const dagger=id==='base:parrying-dagger:regular'&&trait.slot==='Dagger'&&trait.variant==='regular'&&trait.value==='Parry';
   const skill=dagger?'Parry (when equipped in your off hand)':sword?'Parry (off-hand sword when dual-wielding swords)':trait.value;
   const expected=levels?[['Base grant levels',baseGrant]]:[[label,skill]];
   assert.deepEqual(await pairs(group.locator('dt')),expected,id);
   assert.deepEqual(await group.locator('a').evaluateAll(ns=>ns.map(a=>a.href)),
    levels?[levels.source,trait.sources[0]]:sword?[trait.sources[0],'https://poe2db.tw/us/Swords']:[trait.sources[0]],id);
   assert.equal(await group.getAttribute('data-exact-trap-grant-levels'),levels?'':null,id);
   if(levels)assert.equal(await group.locator('a').first().innerText(),levels.build+' game-file extract ↗',id);
   assert.equal(await group.getAttribute('data-sword-parry-condition'),sword?'':null,id);
   assert.equal(await group.getAttribute('data-dagger-parry-condition'),dagger?'':null,id);
   const reviewed=pane.locator('[data-reviewed-properties] dt');
   const rest=await pairs(reviewed);
   for(const aux of trait.aux)assert.equal(rest.some(x=>x[0]==='Granted skill'&&x[1]===aux),!levels,id+' auxiliary grant presentation '+aux);
   assert.ok(!rest.some(x=>x[0]===label&&x[1]===trait.value),id+' duplicate trait');
  }
  for(const [id,p] of related){
   if(only?id!==only:width!==390&&!samples.profiles.has(id))continue;
   const pane=await open(id),section=pane.locator('[data-current-unique-reference]');
   await section.waitFor();
   const roles=new Map(p.implicit_roles);
   const body=await section.locator('[data-unique-modifier-kind]').evaluateAll(ls=>ls.map(x=>[x.dataset.uniqueModifierKind,x.textContent,x.parentElement.dataset.uniqueModifierRole]));
   let sourceRows=p.stats;
   if(id==='unique:rampart-raptor:regular'){
    const pair=sourceRows.slice(-2);
    assert.deepEqual(pair,[['fixed_numeric','Bolts fired by Crossbow Attacks have 100% chance to not',50],
     ['fixed_effect',"expend Ammunition if you've Reloaded Recently",51]]);
    const joined=section.locator('[data-unique-modifier-source-lines="50–51"]');
    assert.equal(await joined.count(),1,id);
    sourceRows=[...sourceRows.slice(0,-2),[pair[0][0],pair.map(x=>x[1]).join(' '),50]];
   }
   assert.deepEqual(body,sourceRows.map(([kind,text,line])=>[kind,norm(text),roles.get(line)||'modifier']),id);
   assert.equal(await pane.locator('[data-current-base-trait],[data-item-current-socket-effects]').count(),0,id);
  }
  for(const [id,doc] of sockets){
   if(only?id!==only:width!==390&&!samples.sockets.has(id))continue;
   const pane=await open(id),section=pane.locator('[data-item-current-socket-effects]');
   await section.waitFor();
   const expected=doc.effects.map(x=>[x.target+(x.mode==='bonded'?' · Bonded':''),x.text]);
   assert.equal(await section.count(),1,id);
   assert.deepEqual(await pairs(section.locator('dt')),expected,id);
   assert.equal(await section.getByRole('link',{name:'Source ↗'}).getAttribute('href'),
    'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/augments.json',id);
   const history=pane.locator('[data-item-historical-ranges]');
   if(await history.count())assert.equal(await history.getAttribute('open'),null,id);
   const existing=await pairs(pane.locator('[data-reviewed-properties] > dl > dt'));
   for(const want of expected)assert.equal(existing.filter(x=>x[0]===want[0]&&x[1]===want[1]).length,0,id+' duplicate in old section');
  }
  for(const [id,selector] of [
   ['base:aeonic-quarterstaff:regular','[data-item-current-implicits]'],
   ['base:wyrm-quarterstaff:regular','[data-item-rename-link]'],
   ['base:ornate-buckler:regular','[data-reviewed-properties]'],
   ['unique:crown-of-the-victor:regular','[data-current-unique-profile]'],
   ['unique:headhunter:regular','[data-current-unique-profile]'],
   ['charm:amethyst-charm:regular','[data-reviewed-properties]'],
   ['socketable:carved-cunning:regular','[data-item-historical-ranges]'],
   ['socketable:soul-core-of-azcapa:regular','[data-item-historical-ranges]'],
  ]){
   if(only&&id!==only)continue;
   const pane=await open(id);await pane.locator(selector).first().waitFor();
   assert.equal(await pane.locator('[data-current-base-trait],[data-unique-modifier-role],[data-item-current-socket-effects]').count(),0,id);
   if(id==='base:aeonic-quarterstaff:regular'){
    assert.equal(await pane.getByText('You can apply one additional Curse.',{exact:true}).count(),1);
   }
   if(id==='base:wyrm-quarterstaff:regular'){
    assert.equal(new URL(await pane.locator(selector).getAttribute('href'),base).hash,
      '#item='+encodeURIComponent('base:aeonic-quarterstaff:regular'));
   }
   if(id.includes('ornate-buckler'))assert.equal((await pane.innerText()).match(/Grants Parry/g)?.length,2);
  }
  for(const [slug,expected,owner] of [
   ['lead-trap',['Traps have 100% Surpassing chance to Rearm.','Trap Rearm time is 4 seconds.'],'rearm'],
   ['heavy-trap',['Traps have 100% Surpassing chance to Rearm.','Trap Rearm time is 4 seconds.'],'rearm'],
   ['clockwork-trap',['Skills that throw Traps have +1 cooldown use.'],'cooldown-use'],
   ['mechanised-trap',['Skills that throw Traps have +1 cooldown use.'],'cooldown-use'],
   ['refined-trap',['+1 to Trap limit.'],null],['masterwork-trap',['+1 to Trap limit.'],null],['clay-trap',[],null]
  ]){
   const id='base:'+slug+':regular';if(only&&id!==only)continue;
   const pane=await open(id),group=pane.locator('[data-item-current-implicits]'),gloss=pane.locator('[data-exact-trap-implicit]');
   if(expected.length){await group.waitFor();assert.deepEqual(await group.locator('li').allTextContents(),expected);}
   else {await pane.locator('.entry-rail-header h3').waitFor();await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});}
   assert.equal(await gloss.count(),owner?1:0,id);
   if(owner){assert.equal(await gloss.getAttribute('data-exact-trap-implicit'),owner);assert.equal(await gloss.innerText(),owner==='rearm'?
    'These traps can rearm after triggering. Rearming takes 4 seconds.':'Your trap-throwing skills can store one extra use. This doesn’t make them recharge faster.');}
  }
  for(const [id,expected,owner] of [
   ...['warpick','battle-pick','strife-pick'].map(slug=>['base:'+slug+':regular','+5–10% to Critical Damage Bonus','crit']),
   ...['rippled-longsword','flamberge'].map(slug=>['base:'+slug+':regular','Hits have a 10–15% chance to refresh Bleeding duration','bleed']),
   ['base:cinquedea:regular','Extracts one additional Impale on hit.','impale-extract'],
   ['base:saw-blade:regular','Skills used while Readied have 20–25% increased area of effect','ready-area'],
   ['base:arming-longsword:regular',null,null],
   ['base:spike-trap:regular','Impaling hits with this weapon Impale one additional time.','impale-apply'],
   ['base:ritual-dagger:regular',null,null],
   ['base:blunt-quiver:regular','25–40% increased Stun Buildup','heavy-stun'],
   ['base:broadhead-quiver:regular',null,null],
   ['base:warpick:runeforged',null,null],['base:morning-star:regular',null,null],['base:clay-trap:regular',null,null],
  ]){
   if(only&&id!==only)continue;
   const pane=await open(id),group=pane.locator('[data-item-current-implicits]'),gloss=pane.locator('[data-exact-weapon-implicit]');
   if(expected){await group.waitFor();assert.deepEqual(await group.locator('li').allTextContents(),[expected]);}
   else{await pane.locator('.entry-rail-header h3').waitFor();await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});}
   assert.equal(await gloss.count(),owner?1:0,id);
   if(owner)assert.equal(await gloss.getAttribute('data-exact-weapon-implicit'),owner,id);
   if(owner==='impale-extract')assert.match(await gloss.innerText(),/use one extra Impale already on the target.*can’t extract/);
   if(owner==='impale-apply')assert.match(await gloss.innerText(),/applies one extra Impale.*doesn’t grant a chance to Impale or extract/);
   if(owner==='ready-area'){
    assert.equal(await gloss.innerText(),'This increases a skill’s area only if you use it from Ready Stance. Blood Stance and Sand Stance count too. Ready Stance ↗');
    assert.equal(await gloss.getByRole('link',{name:'Ready Stance ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Ready_Stance');
   }
   if(owner==='heavy-stun')assert.match(await gloss.innerText(),/Heavy Stun bar faster.*doesn’t add damage.*Light Stun chance/);
  }
  for(const [slug,yes] of [['greatbow',true],['warbow',true],['recurve-bow',false]]){
   const id='base:'+slug+':regular';if(only&&id!==only)continue;
   const pane=await open(id),gloss=pane.locator('[data-exact-bow-quality]');
   if(yes){await pane.locator('[data-item-current-implicits]').waitFor();assert.match(await gloss.innerText(),/20% item Quality cap to 40%.*reduced range.*does not give you Quality/);}
   else{await pane.locator('.entry-rail-header h3').waitFor();await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});}
   assert.equal(await gloss.count(),yes?1:0,id);
  }
  console.log('PASS '+width+'px '+n+' explicit role/no-duplication item checks');
  assert.ok(n, 'No known implicit item matched '+only);
  await page.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
