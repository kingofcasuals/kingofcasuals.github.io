const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const id='p100-sup-new-amplification',path=/\/data\/client-numerics\//;
const historicalId='p100-sup-3';
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [320,1280]){
  const p=await b.newPage({viewport:{width,height:840},reducedMotion:'reduce'});
  p.setDefaultTimeout(9000);
  let requests=[],failOnce=true,hold=false,resolveFetch,held,corrupt=false;
  const currentRequests=[];let currentFailOnce=true,currentHold=false,releaseCurrent,currentCorrupt=false;
  await p.route('**/*',async r=>{
   const url=r.request().url();
   if(!url.startsWith(base))return r.abort();
   if(url.includes("/data/current-gems/")){
    currentRequests.push(url);
    if(currentFailOnce){currentFailOnce=false;return r.fulfill({status:503,body:"wait"});}
    if(currentCorrupt)return r.fulfill({status:200,contentType:"application/json",body:"{}"});
    if(currentHold){await new Promise(resolve=>{releaseCurrent=resolve;});}
    return r.continue();
   }
   if(!path.test(url))return r.continue();
   requests.push(url);
   if(failOnce){failOnce=false;return r.fulfill({status:503,body:'wait'});}
   if(corrupt)return r.fulfill({status:200,contentType:'application/json',body:'{"schema_version":1,"build":"1.0.0.2","records":{}}'});
   if(hold){
    held=true;
    await new Promise(resolve=>{resolveFetch=resolve;});
    return r.continue();
   }
   return r.continue();
  });
  const getDrawer=(entry,build='1.0.0.2')=>p.locator('.page-view.active .entry-row.open[data-eid="'+entry+'"] details[data-client-build="'+build+'"]');
  await p.goto(base);await p.locator('#page-overview.active').waitFor();
  assert.equal(requests.length,0);assert.equal(currentRequests.length,0);
  await p.goto(base+'#'+id);
  let d=getDrawer(id);await d.waitFor();
  assert.equal(requests.length,0,'opening ledger Details alone must not fetch client data');
  await d.locator('summary').press('Enter');
  const retry=d.getByRole('button',{name:'Try loading numbers again',exact:true});
  await retry.waitFor();
  await retry.press('Enter');
  await d.getByText('Shocks from supported skills have 30% increased magnitude.').waitFor();
  assert.equal(requests.length,2);
  assert.ok(await d.locator('summary').evaluate(n=>document.activeElement===n),'keyboard Retry returns focus to summary');
  assert.equal(await d.getByRole('link',{name:'English gem descriptions'}).getAttribute('href'),'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/25/statdescriptions.bundle.bin');
  assert.equal(await d.locator('..').locator('.gem-number-drawer').count(),0,'client notes do not turn source coverage into patch numbers');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  await p.goto(base+'#p100-checked-arc');d=getDrawer('p100-checked-arc');await d.waitFor();
  await d.locator('summary').press('Enter');
  const mana=d.getByRole('table',{name:'Arc: Base Mana cost from the 1.0.0.2 game files',exact:true});
  const damage=d.getByRole('table',{name:'Arc: Base Lightning Damage from the 1.0.0.2 game files',exact:true});
  await mana.waitFor();await damage.waitFor();
  assert.equal(await mana.getByRole('row').nth(1).getByRole('cell').innerText(),'8');
  assert.deepEqual(await damage.getByRole('row').last().getByRole('cell').allTextContents(),['31','585']);
  assert.ok(await d.locator('..').locator('.gem-number-drawer').count(),'official profile remains a distinct drawer');
  // Current game-file observation is independent of the older and official drawers.
  const currentDrawer=owner=>p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');
  const arcCurrent=currentDrawer('p100-checked-arc'),arcCurrentSummary=arcCurrent.locator(':scope > summary');
  assert.equal(await arcCurrent.count(),1);assert.equal(await arcCurrent.evaluate(n=>n.open),false);
  assert.equal(await arcCurrentSummary.innerText(),'Current gem stats · 1.0.1');
  assert.equal(currentRequests.length,0,'older and patch Details do not fetch current data');
  await arcCurrentSummary.scrollIntoViewIfNeeded();
  await arcCurrentSummary.press('Enter');
  const currentRetry=arcCurrent.getByRole('button',{name:'Try loading numbers again',exact:true});
  await currentRetry.waitFor();await currentRetry.press('Enter');
  const arcCurrentTable=arcCurrent.getByRole('table',{name:'Arc current gem stats · 1.0.1',exact:true});
  await arcCurrentTable.waitFor();
  assert.equal(await arcCurrentSummary.evaluate(n=>n===document.activeElement),true);
  await p.waitForFunction(n=>{const r=n.getBoundingClientRect(),v=visualViewport,b=v?v.offsetTop+v.height:innerHeight,t=v?v.offsetTop:0;return document.activeElement===n&&r.height>=44&&r.width>=44&&r.top>=t&&r.bottom<=b&&r.left>=0&&r.right<=innerWidth&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},await arcCurrentSummary.elementHandle());
  assert.equal(currentRequests.length,3,'503 then manifest and single exact shard');
  assert.match(currentRequests[0],/\/data\/current-gems\/manifest\.[a-f0-9]{64}\.json$/);
  assert.equal(currentRequests[0],currentRequests[1]);
  assert.match(currentRequests[2],/\/data\/current-gems\/c\.[a-f0-9]{64}\.json$/);
  const level=arcCurrent.getByRole('combobox',{name:'Gem level',exact:true});
  assert.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
  const cell=(table,label)=>table.getByRole('rowheader',{name:label,exact:true}).locator('..').getByRole('cell');
  assert.equal(await cell(arcCurrentTable,'Mana cost').innerText(),'8 Mana');
  const effectRow=(table,title)=>table.getByRole('rowheader',{name:new RegExp('^'+title+'(?: |$)')}).locator('..');
  const infused=effectRow(arcCurrentTable,'Damage');
  assert.equal(await infused.count(),1);
  assert.equal(await infused.locator('th .source-tag').first().innerText(),'When Lightning Infused');
  assert.equal(await infused.locator('td').innerText(),'100% more');
  await level.selectOption('20');
  assert.equal(await cell(arcCurrentTable,'Mana cost').innerText(),'81 Mana');
  assert.equal(await cell(arcCurrentTable,'Minimum base Lightning damage').innerText(),'31 Lightning damage');
  assert.equal(await cell(arcCurrentTable,'Maximum base Lightning damage').innerText(),'585 Lightning damage');
  assert.equal(await infused.locator('td').innerText(),'100% more','Infused effect stays separate from base gem level');
  assert.equal(await arcCurrent.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).getAttribute('href'),'https://github.com/repoe-fork/poe2/tree/2f27d8a1646f35eb5160a4469fecce9e4214fd35');
  assert.equal(await mana.getByRole('row').nth(1).getByRole('cell').innerText(),'8');
  assert.deepEqual(await damage.getByRole('row').last().getByRole('cell').allTextContents(),['31','585']);
  assert.equal(await arcCurrent.locator('th').filter({hasText:/^Previous|^This patch/}).count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  await p.goto(base+'#'+historicalId);d=getDrawer(historicalId,'0.5.5.10');await d.waitFor();
  assert.equal(await currentDrawer(historicalId).count(),0);
  hold=true;await d.locator('summary').press('Enter');
  await d.getByText('Loading numbers…').waitFor();
  while(!held)await new Promise(done=>setTimeout(done,10));
  const detached=await d.elementHandle();
  // Replace the result while the request is pending. A response cannot write into this old card or steal focus.
  await p.goto(base+'#page=archive');await p.locator('#page-archive.active').waitFor();
  // WebKit can activate Archive before it blurs the hidden summary.
  // Keep the response blocked until the browser has actually released focus.
  await p.waitForFunction(n=>!n.getClientRects().length&&document.activeElement===document.body,detached);
  assert.equal(await detached.evaluate(n=>n.dataset.loadState),'loading');
  const settled=await p.evaluateHandle(()=>document.activeElement);
  hold=false;resolveFetch();await detached.evaluate(n=>new Promise(res=>{
   const step=()=>n.dataset.loadState===''?res():setTimeout(step,20);step();
  }));
  assert.equal(await detached.evaluate(n=>n.querySelector('table')||n.querySelector('[data-client-content]').textContent),'');
  assert.equal(await p.evaluate(n=>document.activeElement===n,settled),true);
  await p.goto(base+'#'+historicalId);d=getDrawer(historicalId,'0.5.5.10');await d.locator('summary').press('Enter');
  await d.getByText('Supported skills deal 25% more Physical damage; they deal no Chaos or Elemental damage.').waitFor();
  assert.match(await d.innerText(),/not from 1\.0/);
  assert.match(await d.getByRole('link',{name:'Gem identities'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skill_gems\.json$/);

  // Existing synthetic Steam search owner remains Search-only. Static support cost does not gain a fake level select.
  await p.goto(base+'#page=search-roadmap');await p.locator('#page-search-roadmap.active').waitFor();
  const scope=p.locator('#source-global'),query=p.locator('#search-global');
  await scope.selectOption('ALL_NUMBERS');await query.fill('Rapid Attacks I');
  const rapid=p.locator('#container-global [data-eid="sg-b8f5b742bd8b615a"]'),rapidOpener=rapid.locator('.toggle-label');
  await rapidOpener.waitFor();
  const beforeCurrent={hash:await p.evaluate(()=>location.hash),depth:await p.evaluate(()=>history.length),requests:currentRequests.length};
  await rapidOpener.press('Enter');
  const rapidCurrent=currentDrawer('sg-b8f5b742bd8b615a');
  assert.equal(await rapidCurrent.evaluate(n=>n.open),false);assert.equal(currentRequests.length,beforeCurrent.requests);
  await rapidCurrent.locator('summary').scrollIntoViewIfNeeded();await rapidCurrent.locator('summary').press('Enter');
  const rapidTable=rapidCurrent.getByRole('table',{name:'Rapid Attacks I current gem stats · 1.0.1',exact:true});
  await rapidTable.waitFor();
  assert.match(await rapidTable.innerText(),/Cost multiplier.*100%/s);
  assert.equal(await effectRow(rapidTable,'Supported attack speed').locator('td').innerText(),'15% increased');
  assert.equal(await rapidCurrent.getByRole('combobox').count(),0);
  assert.equal(await rapid.locator('details[data-client-build="27351993"]').count(),1);
  assert.equal(currentRequests.length,beforeCurrent.requests+1,'manifest reused; one static current shard');
  await p.goBack();await rapidOpener.waitFor();
  assert.equal(await query.inputValue(),'Rapid Attacks I');assert.equal(await scope.inputValue(),'ALL_NUMBERS');
  assert.equal(await p.evaluate(()=>location.hash),beforeCurrent.hash);
  await p.waitForFunction(n=>document.activeElement===n,await rapidOpener.elementHandle());
  assert.equal(await p.evaluate(()=>history.length),beforeCurrent.depth+1);
  await p.goForward();await rapidCurrent.waitFor();
  assert.equal(await rapidCurrent.evaluate(n=>n.open),true,'current drawer reopens using existing Search detail history');
  await rapidTable.waitFor();assert.equal(currentRequests.length,beforeCurrent.requests+1);
  await p.goBack();await rapidOpener.waitFor();await p.waitForFunction(n=>document.activeElement===n,await rapidOpener.elementHandle());

  // Current ordinary support joins its existing owner; Lineage and no-field identities still receive no numeric drawer.
  const beforeSupportRequests=currentRequests.length;
  await p.goto(base+'#cs101-lifetap');
  await p.locator('.page-view.active .entry-row.open[data-eid="cs101-lifetap"]').waitFor();
  assert.equal(await currentDrawer('cs101-lifetap').count(),1);
  assert.equal(await currentDrawer('cs101-lifetap').evaluate(n=>!n.open),true);
  assert.equal(currentRequests.length,beforeSupportRequests);
  await p.goto(base+'#cs101-ois-n-s-oath');
  await p.locator('.page-view.active .entry-row.open[data-eid="cs101-ois-n-s-oath"]').waitFor();
  assert.equal(await currentDrawer('cs101-ois-n-s-oath').count(),0);
  await p.goto(base+'#p100-checked-incinerate');
  await p.locator('.page-view.active .entry-row.open[data-eid="p100-checked-incinerate"]').waitFor();
  assert.equal(await currentDrawer('p100-checked-incinerate').count(),1);
  assert.equal(await currentDrawer('p100-checked-incinerate').evaluate(n=>!n.open),true);
  assert.equal(currentRequests.length,beforeSupportRequests);

  // A late current shard must neither fill a detached card nor change focus.
  currentHold=true;
  await p.goto(base+'#p100-sk-lightning-arrow');
  const late=currentDrawer('p100-sk-lightning-arrow');await late.waitFor();
  const lateSummary=late.locator('summary');await lateSummary.scrollIntoViewIfNeeded();
  await Promise.all([p.waitForRequest(r=>/\/data\/current-gems\/4\.[a-f0-9]{64}\.json$/.test(r.url())),lateSummary.press('Enter')]);
  await late.getByText('Loading numbers…').waitFor();
  const lateNode=await late.elementHandle();
  await p.goto(base+'#page=archive');await p.locator('#page-archive.active').waitFor();
  await p.waitForFunction(n=>!n.getClientRects().length&&document.activeElement===document.body,lateNode);
  const focusBeforeCurrent=await p.evaluateHandle(()=>document.activeElement);
  assert.ok(releaseCurrent,'actual current shard intercepted');currentHold=false;releaseCurrent();
  await p.waitForFunction(n=>n.dataset.loadState==='',lateNode);
  assert.equal(await lateNode.evaluate(n=>n.querySelector('[data-current-gem-content]').textContent),'');
  assert.equal(await p.evaluate(n=>document.activeElement===n,focusBeforeCurrent),true);

  // A mismatched fingerprint uses the existing exact-anchor stale recovery, never older fallback.
  currentCorrupt=true;
  await p.goto(base+'#p100-sk-spark');
  const badCurrent=currentDrawer('p100-sk-spark');await badCurrent.waitFor();
  await badCurrent.locator('summary').scrollIntoViewIfNeeded();await badCurrent.locator('summary').press('Enter');
  const refreshCurrent=badCurrent.getByRole('button',{name:'Refresh page',exact:true});await refreshCurrent.waitFor();
  assert.equal(await badCurrent.getByRole('table').count(),0);
  assert.equal(await badCurrent.getByRole('button',{name:'Try loading numbers again',exact:true}).count(),0);
  currentCorrupt=false;await refreshCurrent.press('Enter');
  await p.waitForURL(u=>u.searchParams.has('_guide_refresh')&&u.hash==='#p100-sk-spark');
  await currentDrawer('p100-sk-spark').waitFor();

  corrupt=true;await p.goto(base+'#p100-sup-new-glorious-carnage');
  d=getDrawer('p100-sup-new-glorious-carnage');await d.waitFor();await d.locator('summary').press('Enter');
  await d.getByRole('button',{name:'Refresh page',exact:true}).waitFor();
  await d.getByRole('button',{name:'Refresh page',exact:true}).press('Enter');
  await p.waitForURL(u=>u.searchParams.has('_guide_refresh')&&u.hash==='#p100-sup-new-glorious-carnage');
  await getDrawer('p100-sup-new-glorious-carnage').waitFor();
  // Exact newly bound current owners use the existing direct/ordinary routes, not new aliases.
  corrupt=false;
  const directCurrent=async(id,name)=>{
   await p.goto(base+'#'+id);
   const drawer=currentDrawer(id);await drawer.waitFor();
   assert.equal(await drawer.evaluate(d=>!d.open),true);
   const summary=drawer.locator(':scope > summary');
   await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
   const table=drawer.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
   assert.equal(await drawer.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);
   return {drawer,table};
  };
  const staticValue=async(id,name,amount)=>{
   const {drawer,table}=await directCurrent(id,name);
   assert.equal(await drawer.getByRole('combobox').count(),0);
   assert.match(await table.innerText(),new RegExp('Cost multiplier.*'+amount+'%','s'));
  };
  await staticValue('cs101-lifetap','Lifetap',100);
  assert.match(await currentDrawer('cs101-lifetap').innerText(),/Gem values from 1\.0\.1 game files, not your character’s final cost or damage\. A 100% cost multiplier leaves that part of the cost unchanged\./);
  assert.doesNotMatch(await currentDrawer('cs101-lifetap').innerText(),/Gem levels shown are not unlock requirements/);
  assert.match(await p.locator('.page-view.active [data-eid="cs101-lifetap"] [data-current-support-roster-detail]').innerText(),/Spend Life instead of Mana.*Spirit-reserving/s);
  await staticValue('p101-index-sup-multitrap','Multitrap',150);
  await staticValue('p101-sup-new-toxic-residue','Toxic Residue',120);
  await staticValue('p101-sup-new-scattered-fragments','Scattered Fragments',100);
  await p.goto(base+'#p100-sup-new-multitrap');
  await p.locator('.page-view.active .entry-row.open[data-eid="p100-sup-new-multitrap"]').waitFor();
  assert.equal(await currentDrawer('p100-sup-new-multitrap').count(),0,'older Multitrap source row stays distinct');
  await p.goto(base+'#page=search-roadmap');await p.locator('#page-search-roadmap.active').waitFor();
  // The earlier direct support route deliberately leaves Global Search scoped to Support Gems.
  // Keep that native filter contract: explicitly browse all categories before looking up active gems.
  const category=p.locator('#cat-global');
  assert.equal(await category.inputValue(),'Support Gems');
  await category.selectOption('ALL');
  await scope.selectOption('ALL_NUMBERS');
  assert.equal(await category.inputValue(),'ALL');assert.equal(await scope.inputValue(),'ALL_NUMBERS');
  for(const [id,name,amount,lowest] of [['sg-917b46be8f9b3936','Archmage',100,1],['sg-4f581206453e88dd','Grim Feast',30,2]]){
   await query.fill(name);const card=p.locator('#container-global [data-eid="'+id+'"]'),opener=card.locator('.toggle-label');
   await opener.waitFor();await opener.press('Enter');
   const drawer=currentDrawer(id);await drawer.waitFor();await drawer.locator('summary').scrollIntoViewIfNeeded();await drawer.locator('summary').press('Enter');
   const table=drawer.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
   assert.match(await table.innerText(),new RegExp('Spirit reservation.*'+amount+' Spirit','s'));
   assert.doesNotMatch(await drawer.innerText(),/A 100% cost multiplier/);
   const select=drawer.getByRole('combobox',{name:'Gem level',exact:true});
   if(lowest===null)assert.equal(await select.count(),0);
   else assert.deepEqual(await select.locator('option').allTextContents(),Array.from({length:21-lowest},(_,i)=>String(i+lowest)));
   if(name==='Archmage'){
    const added=effectRow(table,'Additional Mana cost as % of maximum Mana'),light=effectRow(table,'Damage gained as extra Lightning damage');assert.equal(await added.count(),1);assert.equal(await light.count(),1);
    assert.equal(await added.locator('td').innerText(),'8%');await select.selectOption('8');assert.equal(await added.locator('td').innerText(),'7.3%');await select.selectOption('20');assert.equal(await added.locator('td').innerText(),'6.1%');assert.equal(await light.locator('td').innerText(),'4%');
    assert.match(await table.innerText(),/Spirit reservation.*100 Spirit/s);
   }
   assert.equal(await card.locator('details[data-client-build="27351993"]').count(),1);
   await p.goBack();await opener.waitFor();await p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());
   assert.equal(await query.inputValue(),name);assert.equal(await scope.inputValue(),'ALL_NUMBERS');
   assert.equal(await category.inputValue(),'ALL');
  }
  for(const [id,name,mana1,mana20,attack1,attack20] of [
   ['p100-sk-pounce','Pounce',15,102,'Not supplied','312%'],
   ['p100-sk-hand-of-chayula','Hand of Chayula',11,79,'67%','209%']
  ]){
   const {drawer,table}=await directCurrent(id,name),level=drawer.getByRole('combobox',{name:'Gem level',exact:true});
   const attack=table.getByRole('rowheader',{name:/^Attack damage multiplier/}).locator('..').getByRole('cell');
   assert.equal(await cell(table,'Mana cost').innerText(),mana1+' Mana');assert.equal(await attack.innerText(),attack1);
   assert.equal(await table.getByRole('rowheader',{name:'Spirit reservation',exact:true}).count(),0);
   assert.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
   assert.match(await drawer.innerText(),/Gem levels shown are not unlock requirements\./);
   if(name==='Pounce')assert.equal(await effectRow(table,'Base cooldown').locator('td').innerText(),'6 s');
   await level.selectOption('20');assert.equal(await cell(table,'Mana cost').innerText(),mana20+' Mana');assert.equal(await attack.innerText(),attack20);
   if(name==='Pounce'){assert.equal(await effectRow(table,'Base cooldown').locator('td').innerText(),'5.1 s');assert.equal(await effectRow(table,'Minimum use time').locator('td').innerText(),'0.5 s');assert.equal(await effectRow(table,'Impact radius').locator('td').innerText(),'2 metres');}
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  // Additional current static effects use exact existing owners and the same drawer.
  const exactEffects=async(table,witnesses)=>{
   for(const [title,value,condition] of witnesses){
    const row=effectRow(table,title);assert.equal(await row.count(),1);
    assert.equal(await row.locator('td').innerText(),value);
    if(condition)assert.equal(await row.locator('th .source-tag').first().innerText(),condition);
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  for(const [id,name,witnesses] of [
   ['p100-support-review-supercritical','Supercritical',[['Supported critical damage bonus','75% increased'],['Supported critical hit chance','20% less']]],
   ['p100-sk-spark','Spark',[['Minimum interval between hits on the same target','1 s','Projectiles fired at the same time']]],
   ['p100-sk-frozen-locus','Frozen Locus',[['Ice Crystal duration','10 s'],['Maximum Ice Crystals','1']]]
  ]){
   const {table}=await directCurrent(id,name);await exactEffects(table,witnesses);
   if(name==='Spark')assert.equal(await effectRow(table,'Base projectile duration').count(),0,'unreviewed duration stays absent');
  }
  for(const [id,name,witnesses] of [
   ['sg-d860a3098a917314','Feeding Frenzy I',[['Damage dealt by minions from supported skills','30% more'],['Damage taken by minions from supported skills','20% more']]],
   ['sg-4c91b594599598a1','Multishot I',[['Supported skill damage','35% less'],['Supported skill speed','20% less']]],
   ['sg-9b8a6ca1443f28ef','Multishot II',[['Supported skill damage','25% less'],['Supported skill speed','20% less']]],
   ['sg-fc8a48d2beda8d05','Lightning Rod',[['Maximum arrow duration','20 s'],['Maximum active arrows','10'],['Chains to arrow before it disappears','8']]]
  ]){
   await p.goto(base+'#page=search-roadmap');await p.locator('#page-search-roadmap.active').waitFor();
   assert.equal(await category.inputValue(),'ALL');
   await scope.selectOption('ALL_NUMBERS');await query.fill(name);
   const card=p.locator('#container-global [data-eid="'+id+'"]'),opener=card.locator('.toggle-label');await opener.waitFor();
   await opener.press('Enter');const drawer=currentDrawer(id);await drawer.waitFor();
   assert.equal(await drawer.evaluate(n=>!n.open),true);
   const summary=drawer.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
   const table=drawer.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
   await exactEffects(table,witnesses);
   if(name.startsWith('Multishot'))assert.equal(await effectRow(table,'Additional projectiles from supported skills').count(),0,'unreviewed projectile count stays absent');
   if(name!=='Lightning Rod')assert.equal(await drawer.getByRole('combobox',{name:'Gem level',exact:true}).count(),0);
   await p.goBack();await opener.waitFor();await p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());
   assert.equal(await query.inputValue(),name);assert.equal(await scope.inputValue(),'ALL_NUMBERS');
   assert.equal(await category.inputValue(),'ALL');
  }

  // Finite new current fields: same real routes, same existing drawer and source.
  const numericCases=[["p100-checked-flameblast","Flameblast",[{"component":"FlameblastPlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"FlameblastPlayer","label":"Base Mana while channelling","levels":[[1,337],[2,398],[3,467],[4,542],[5,625],[6,716],[7,817],[8,928],[9,1050],[10,1183],[11,1330],[12,1491],[13,1667],[14,1859],[15,2070],[16,2300],[17,2551],[18,2825],[19,3124],[20,3450]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}]],["p100-checked-incinerate","Incinerate",[{"component":"IncineratePlayer","component_label":null,"condition":"Primary burning effect only.","field":"primary_burning_fire_rate","grant":"IncineratePlayer","label":"Base Fire damage per second","levels":[[1,5.9],[2,8],[3,10.9],[4,14.2],[5,18],[6,22.3],[7,27.2],[8,32.7],[9,39],[10,46.1],[11,54.2],[12,63.4],[13,73.9],[14,85.8],[15,99.3],[16,114.7],[17,132.2],[18,152.3],[19,175.2],[20,201.4]],"raw_stat_id":"base_fire_damage_to_deal_per_minute","scope":"effect-level","unit":"Fire damage/s"}]],["p100-sk-gathering-storm","Gathering Storm",[{"component":"GatheringStormPlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"GatheringStormPlayer","label":"Base Mana while channelling","levels":[[1,474],[2,548],[3,628],[4,713],[5,805],[6,903],[7,1008],[8,1120],[9,1239],[10,1367],[11,1503],[12,1648],[13,1803],[14,1968],[15,2143],[16,2330],[17,2529],[18,2740],[19,2964],[20,3203]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}]],["sg-0dbb849083abc289","Mana Tempest",[{"component":"ManaTempestPlayer","component_label":null,"condition":"While in the storm.","field":"mana_life_spent_rate_addition","fixed":30,"grant":"ManaTempestPlayer","label":"Mana and Life spent added to Mana cost per second","raw_stat_id":"mana_tempest_mana_cost_%_to_add_to_cost_per_second","scope":"effect-static","unit":"percent"}]],["sg-1327f100118d6236","Perfect Strike",[{"component":"PerfectStrikePlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"PerfectStrikePlayer","label":"Base Mana while channelling","levels":[[1,372],[2,430],[3,493],[4,560],[5,632],[6,709],[7,791],[8,879],[9,973],[10,1073],[11,1180],[12,1294],[13,1416],[14,1545],[15,1683],[16,1830],[17,1986],[18,2151],[19,2328],[20,2515]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}]],["sg-3402913fa41c5473","Blasphemy",[{"component":"BlasphemyPlayer","component_label":null,"condition":"Each socketed Curse reserves Spirit separately.","field":"base_spirit_per_socketed_curse","fixed":60,"grant":"BlasphemyPlayer","label":"Base Spirit per socketed Curse","raw_stat_id":"blasphemy_base_spirit_reservation_per_socketed_curse","scope":"effect-static","unit":"Spirit"}]],["sg-5fa0dc811a4fffc2","Bonestorm",[{"component":"BonestormPlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"BonestormPlayer","label":"Base Mana while channelling","levels":[[1,355],[2,420],[3,491],[4,571],[5,658],[6,754],[7,861],[8,977],[9,1106],[10,1246],[11,1401],[12,1570],[13,1755],[14,1958],[15,2180],[16,2422],[17,2687],[18,2976],[19,3291],[20,3634]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}]],["sg-cdc9b6b9d3aee5ca","Shield Charge",[{"component":"ShieldChargePlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"ShieldChargePlayer","label":"Base Mana while channelling","levels":[[1,432],[2,500],[3,573],[4,651],[5,734],[6,823],[7,919],[8,1021],[9,1130],[10,1246],[11,1371],[12,1503],[13,1644],[14,1795],[15,1955],[16,2125],[17,2306],[18,2499],[19,2704],[20,2921]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}]],["p100-checked-eye-of-winter","Eye of Winter",[{"field":"base_cast_time","fixed":2,"grant":"EyeOfWinterPlayer","scope":"grant-static","unit":"seconds"}]],["p100-checked-comet","Comet",[{"field":"base_cast_time","fixed":2.4,"grant":"CometPlayer","scope":"grant-static","unit":"seconds"}]],["p100-checked-lightning-conduit","Lightning Conduit",[{"field":"base_cast_time","fixed":2.4,"grant":"LightningConduitPlayer","scope":"grant-static","unit":"seconds"}]],["p100-checked-frost-wall","Frost Wall",[{"field":"base_cooldown","fixed":3,"grant":"FrostWallPlayer","scope":"grant-static","unit":"seconds"}]],["p100-checked-fireball","Fireball",[{"field":"base_cast_time","fixed":1.2,"grant":"FireballPlayer","scope":"grant-static","unit":"seconds"}]],["p100-checked-living-bomb","Living Bomb",[{"field":"base_cast_time","fixed":0.6,"grant":"LivingBombPlayer","scope":"grant-static","unit":"seconds"}]],["sg-504428b12bf3ba1a","Ice Nova",[{"field":"base_cast_time","fixed":1,"grant":"IceNovaPlayer","scope":"grant-static","unit":"seconds"}]],["sg-51cad5526207dfc8","Frostbolt",[{"field":"base_cast_time","fixed":0.8,"grant":"FrostboltPlayer","scope":"grant-static","unit":"seconds"}]],["sg-183f6ae9f9517824","Unearth",[{"field":"base_cast_time","fixed":0.95,"grant":"UnearthPlayer","scope":"grant-static","unit":"seconds"}]],["sg-d8608e7549a2f181","Frost Bomb",[{"field":"base_cast_time","fixed":0.8,"grant":"FrostBombPlayer","scope":"grant-static","unit":"seconds"},{"field":"base_cooldown","fixed":6,"grant":"FrostBombPlayer","scope":"grant-static","unit":"seconds"}]],["sg-667fd7fcc583cd85","Bone Cage",[{"component":"BoneCagePlayer","component_label":null,"field":"base_critical_hit_chance","fixed":15,"grant":"BoneCagePlayer","scope":"statset-static","unit":"percent"}]],["p100-sup-12-crazed-minions","Crazed Minions",[{"component":"SupportCrazedMinionsPlayer","component_label":null,"condition":"Only minions that revived recently","field":"revived_supported_minion_damage_more","fixed":40,"grant":"SupportCrazedMinionsPlayer","label":"Damage dealt by supported minions","raw_stat_id":"support_crazed_minions_minion_damage_+%_final_if_revived_recently","scope":"effect-static","unit":"% more"}]],["p100-sup-4","Combo Finisher I",[{"component":"SupportComboFinisherPlayer","component_label":null,"condition":"Supported skills","field":"combo_required","fixed":6,"grant":"SupportComboFinisherPlayer","label":"Combo required to use skill","raw_stat_id":"support_combo_finisher_required_number_of_combo_stacks","scope":"effect-static","unit":"count"},{"component":"SupportComboFinisherPlayer","component_label":null,"condition":null,"field":"supported_combo_damage_more","fixed":40,"grant":"SupportComboFinisherPlayer","label":"Supported skill damage","raw_stat_id":"support_combo_finisher_damage_+%_final","scope":"effect-static","unit":"% more"}]],["p100-sup-4-combo-finisher-ii","Combo Finisher II",[{"component":"SupportComboFinisherPlayerTwo","component_label":null,"condition":"Supported skills","field":"combo_required","fixed":8,"grant":"SupportComboFinisherPlayerTwo","label":"Combo required to use skill","raw_stat_id":"support_combo_finisher_required_number_of_combo_stacks","scope":"effect-static","unit":"count"},{"component":"SupportComboFinisherPlayerTwo","component_label":null,"condition":null,"field":"supported_combo_damage_more","fixed":50,"grant":"SupportComboFinisherPlayerTwo","label":"Supported skill damage","raw_stat_id":"support_combo_finisher_damage_+%_final","scope":"effect-static","unit":"% more"}]],["p100-sup-5","Controlled Destruction",[{"component":"SupportControlledDestructionPlayer","component_label":null,"condition":"Supported skills cannot critically hit","field":"supported_spell_hit_damage_more","fixed":30,"grant":"SupportControlledDestructionPlayer","label":"Supported spell hit damage","raw_stat_id":"support_controlled_destruction_spell_damage_+%_final","scope":"effect-static","unit":"% more"}]],["p100-sup-delayed-reaction","Delayed Reaction",[{"component":"SupportDelayedReactionPlayer","component_label":null,"condition":"Only Hazards made by supported skills that have no duration","field":"hazard_base_duration_override","fixed":2,"grant":"SupportDelayedReactionPlayer","label":"Base Hazard duration","raw_stat_id":"support_delayed_reaction_base_hazard_duration_override","scope":"effect-static","unit":"seconds"}]],["p100-sup-ricochet-i","Ricochet I",[{"component":"SupportRicochetPlayer","component_label":null,"condition":"Supported projectiles chaining from terrain","field":"terrain_extra_chain_chance","fixed":75,"grant":"SupportRicochetPlayer","label":"One extra chain","raw_stat_id":"projectile_chance_to_chain_1_extra_time_from_terrain_%","scope":"effect-static","unit":"% chance"}]],["p100-sup-ricochet-ii","Ricochet II",[{"component":"SupportRicochetPlayerTwo","component_label":null,"condition":"Supported projectiles chaining from terrain","field":"terrain_extra_chain_chance","fixed":100,"grant":"SupportRicochetPlayerTwo","label":"One extra chain","raw_stat_id":"projectile_chance_to_chain_1_extra_time_from_terrain_%","scope":"effect-static","unit":"% chance"}]],["p100-support-review-behead-i","Behead I",[{"component":"SupportBeheadPlayer","component_label":null,"condition":"Killing blow from a supported Strike against a Rare monster","field":"rare_modifier_duration","fixed":30,"grant":"SupportBeheadPlayer","label":"Time you gain one monster modifier","raw_stat_id":"support_executioner_gain_one_rare_monster_mod_on_kill_ms","scope":"effect-static","unit":"seconds"}]],["p100-support-review-stormfire","Stormfire",[{"component":"SupportStormfirePlayer","component_label":null,"condition":"Targets Shocked by supported skills","field":"ignite_additional_lightning_damage","fixed":25,"grant":"SupportStormfirePlayer","label":"Ignite as additional Lightning damage","raw_stat_id":"support_stormfire_targets_shocked_by_this_take_%_of_damage_from_ignite_as_lightning_damage","scope":"effect-static","unit":"% of Fire damage"}]],["p100-support-review-subjugation","Subjugation",[{"component":"SupportRefractionPlayerThree","component_label":null,"condition":"Enemies within the radius of supported Banners you place","field":"elemental_exposure_per_1000_player_armour","fixed":2,"grant":"SupportRefractionPlayerThree","label":"Elemental Exposure per 1,000 player Armour","raw_stat_id":"support_tempered_valour_banner_applies_%_elemental_exposure_per_1000_armour","scope":"effect-static","unit":"% Exposure"},{"component":"SupportRefractionPlayerThree","component_label":null,"condition":"Enemies within the radius of supported Banners you place","field":"maximum_elemental_exposure","fixed":50,"grant":"SupportRefractionPlayerThree","label":"Maximum Elemental Exposure","raw_stat_id":"support_tempered_valour_banner_applies_%_elemental_exposure_per_1000_armour","scope":"effect-static","unit":"% Exposure"}]],["p100-sk-2","Gas Grenade",[{"component":"ToxicGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use","field":"base_cooldown_seconds","fixed":3,"grant":"ToxicGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["p100-sk-disengage","Disengage",[{"component":"DisengagePlayer","component_label":null,"condition":null,"field":"base_cooldown_seconds","fixed":1.5,"grant":"DisengagePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["p100-sk-sniper-s-mark","Sniper's Mark",[{"component":"SnipersMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown_seconds","fixed":6,"grant":"SnipersMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["p100-sk-thunderstorm","Thunderstorm",[{"component":"ThunderstormPlayer","component_label":null,"field":"base_lightning_damage_min","grant":"ThunderstormPlayer","levels":[[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1],[9,1],[10,1],[11,1],[12,1],[13,2],[14,2],[15,2],[16,3],[17,3],[18,3],[19,4],[20,5]],"scope":"statset-level","unit":"Lightning damage"},{"component":"ThunderstormPlayer","component_label":null,"field":"base_lightning_damage_max","grant":"ThunderstormPlayer","levels":[[1,5],[2,7],[3,10],[4,13],[5,16],[6,20],[7,24],[8,29],[9,35],[10,41],[11,48],[12,56],[13,65],[14,76],[15,88],[16,102],[17,117],[18,135],[19,155],[20,179]],"scope":"statset-level","unit":"Lightning damage"}]],["sg-0dac0bc5440a4194","Frost Darts",[{"component":"FrostDartsPlayer","component_label":"Projectile","field":"base_cold_damage_min","grant":"FrostDartsPlayer","levels":[[1,2],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,9],[9,10],[10,12],[11,14],[12,16],[13,19],[14,21],[15,24],[16,28],[17,31],[18,35],[19,40],[20,45]],"scope":"statset-level","unit":"Cold damage"},{"component":"FrostDartsPlayer","component_label":"Projectile","field":"base_cold_damage_max","grant":"FrostDartsPlayer","levels":[[1,3],[2,3],[3,5],[4,6],[5,8],[6,9],[7,11],[8,13],[9,16],[10,18],[11,21],[12,24],[13,28],[14,32],[15,36],[16,41],[17,47],[18,53],[19,60],[20,68]],"scope":"statset-level","unit":"Cold damage"}]],["sg-430699b1e71b3aec","Oil Grenade",[{"component":"OilGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use","field":"base_cooldown_seconds","fixed":4,"grant":"OilGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-6b8073b9131c27c6","Thrashing Vines",[{"component":"ThrashingVinesPlayer","component_label":null,"field":"base_physical_damage_min","grant":"ThrashingVinesPlayer","levels":[[1,5],[2,7],[3,10],[4,13],[5,16],[6,20],[7,24],[8,29],[9,34],[10,39],[11,46],[12,53],[13,61],[14,70],[15,80],[16,91],[17,103],[18,117],[19,133],[20,151]],"scope":"statset-level","unit":"Physical damage"},{"component":"ThrashingVinesPlayer","component_label":null,"field":"base_physical_damage_max","grant":"ThrashingVinesPlayer","levels":[[1,8],[2,11],[3,15],[4,19],[5,24],[6,30],[7,36],[8,43],[9,51],[10,59],[11,69],[12,79],[13,91],[14,105],[15,120],[16,136],[17,155],[18,176],[19,200],[20,226]],"scope":"statset-level","unit":"Physical damage"}]],["sg-92e170385e2da5af","Emergency Reload",[{"component":"EmergencyReloadPlayer","component_label":null,"condition":null,"field":"base_cooldown_seconds","fixed":45,"grant":"EmergencyReloadPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-f1c1d0a27c7f0be1","Detonate Dead",[{"component":"DetonateDeadPlayer","component_label":null,"field":"base_fire_damage_min","grant":"DetonateDeadPlayer","levels":[[1,19],[2,21],[3,24],[4,28],[5,32],[6,36],[7,41],[8,46],[9,51],[10,57],[11,64],[12,70],[13,78],[14,85],[15,94],[16,103],[17,112],[18,123],[19,134],[20,145]],"scope":"statset-level","unit":"Fire damage"},{"component":"DetonateDeadPlayer","component_label":null,"field":"base_fire_damage_max","grant":"DetonateDeadPlayer","levels":[[1,28],[2,32],[3,37],[4,42],[5,48],[6,55],[7,62],[8,69],[9,77],[10,86],[11,95],[12,106],[13,116],[14,128],[15,141],[16,154],[17,168],[18,184],[19,200],[20,218]],"scope":"statset-level","unit":"Fire damage"}]],["sg-fd81a803e550cce7","Entangle",[{"component":"EntanglePlayer","component_label":"Fissures","field":"base_physical_damage_min","grant":"EntanglePlayer","levels":[[1,4],[2,5],[3,7],[4,9],[5,11],[6,14],[7,17],[8,20],[9,24],[10,28],[11,32],[12,38],[13,44],[14,50],[15,58],[16,66],[17,75],[18,86],[19,98],[20,111]],"scope":"statset-level","unit":"Physical damage"},{"component":"EntanglePlayer","component_label":"Fissures","field":"base_physical_damage_max","grant":"EntanglePlayer","levels":[[1,6],[2,8],[3,10],[4,13],[5,17],[6,21],[7,25],[8,30],[9,36],[10,42],[11,49],[12,57],[13,65],[14,75],[15,86],[16,99],[17,113],[18,129],[19,147],[20,167]],"scope":"statset-level","unit":"Physical damage"}]],["p100-checked-elemental-weakness","Elemental Weakness",[{"component":"ElementalWeaknessPlayer","component_label":null,"condition":null,"field":"base_cast_time","fixed":0.7,"grant":"ElementalWeaknessPlayer","label":"Base cast time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"}]],["sg-28d872fdd6921885","Arctic Howl",[{"component":"WolfArcticHowlPlayer","component_label":null,"condition":null,"field":"base_warcry_time","fixed":0.8,"grant":"WolfArcticHowlPlayer","label":"Base Warcry time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"WolfArcticHowlPlayer","component_label":null,"condition":"Spend one Endurance Charge to bypass the cooldown.","field":"base_cooldown","fixed":8,"grant":"WolfArcticHowlPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-3c998d9634edebe9","Despair",[{"component":"DespairPlayer","component_label":null,"condition":null,"field":"base_cast_time","fixed":0.7,"grant":"DespairPlayer","label":"Base cast time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"}]],["sg-96e78a165c3c7cb7","Flash Grenade",[{"component":"FlashGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use.","field":"base_cooldown","fixed":5,"grant":"FlashGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-9ad228821be86619","Fortifying Cry",[{"component":"FortifyingCryPlayer","component_label":null,"condition":null,"field":"base_warcry_time","fixed":0.8,"grant":"FortifyingCryPlayer","label":"Base Warcry time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"FortifyingCryPlayer","component_label":null,"condition":"Spend one Endurance Charge to bypass the cooldown.","field":"base_cooldown","fixed":8,"grant":"FortifyingCryPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-a8054380aa4fca13","Flame Wall",[{"component":"FlameWallPlayer","component_label":null,"condition":null,"field":"base_cast_time","fixed":1,"grant":"FlameWallPlayer","label":"Base cast time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"}]],["sg-b8da3ae623163f75","Freezing Mark",[{"component":"FreezingMarkPlayer","component_label":null,"condition":null,"field":"base_use_time","fixed":0.5,"grant":"FreezingMarkPlayer","label":"Base use time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"FreezingMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown","fixed":0.5,"grant":"FreezingMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-c62fcf259b504328","Bloodhound's Mark",[{"component":"BloodhoundsMarkPlayer","component_label":null,"condition":null,"field":"base_use_time","fixed":0.5,"grant":"BloodhoundsMarkPlayer","label":"Base use time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"BloodhoundsMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown","fixed":0.5,"grant":"BloodhoundsMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-db2966ef9f9ec08d","Seismic Cry",[{"component":"SeismicCryPlayer","component_label":null,"condition":null,"field":"base_warcry_time","fixed":0.8,"grant":"SeismicCryPlayer","label":"Base Warcry time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"SeismicCryPlayer","component_label":null,"condition":"Spend one Endurance Charge to bypass the cooldown.","field":"base_cooldown","fixed":8,"grant":"SeismicCryPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-e757ca5bca975a63","Voltaic Mark",[{"component":"VoltaicMarkPlayer","component_label":null,"condition":null,"field":"base_use_time","fixed":0.5,"grant":"VoltaicMarkPlayer","label":"Base use time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"VoltaicMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown","fixed":0.5,"grant":"VoltaicMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["sg-f1e6e16e2ed2f0a7","Voltaic Grenade",[{"component":"ShockGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use.","field":"base_cooldown","fixed":4,"grant":"ShockGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}]],["p100-sk-pounce","Pounce",[{"grant":"WolfPouncePlayer","component":"WolfPouncePlayer","component_label":null,"field":"base_cooldown","label":"Base cooldown","condition":"Primary action only","unit":"seconds","scope":"grant-level","raw_stat_id":"grant.per_level.cooldown","levels":[[1,6],[2,6],[3,6],[4,5.9],[5,5.9],[6,5.8],[7,5.8],[8,5.7],[9,5.7],[10,5.6],[11,5.6],[12,5.5],[13,5.5],[14,5.4],[15,5.4],[16,5.3],[17,5.3],[18,5.2],[19,5.2],[20,5.1]]},{"grant":"WolfPouncePlayer","component":"WolfPouncePlayer","component_label":null,"field":"minimum_use_time","label":"Minimum use time","condition":"Pounce primary action","unit":"seconds","scope":"effect-static","raw_stat_id":"skill_minimum_use_time_ms","fixed":0.5},{"grant":"WolfPouncePlayer","component":"WolfPouncePlayer","component_label":null,"field":"impact_radius","label":"Impact radius","condition":"Pounce primary action","unit":"metres","scope":"effect-static","raw_stat_id":"active_skill_base_area_of_effect_radius","fixed":2}]],["sg-28fe63ed53e623dd","Execute III",[{"grant":"SupportExecutePlayerThree","component":"SupportExecutePlayerThree","component_label":null,"field":"execute_more_hit_damage_self_low_life","label":"More Damage with Hits","condition":"Supported Skills; while you are on Low Life","unit":"percent","scope":"effect-static","raw_stat_id":"support_executioner_damage_+%_final_while_on_low_life","fixed":30},{"grant":"SupportExecutePlayerThree","component":"SupportExecutePlayerThree","component_label":null,"field":"execute_more_hit_damage_enemy_low_life","label":"More Damage with Hits","condition":"Supported Skills; against enemies on Low Life","unit":"percent","scope":"effect-static","raw_stat_id":"support_executioner_damage_vs_enemies_on_low_life_+%_final","fixed":30}]],["sg-2d2d7ae9a75556db","Overabundance II",[{"grant":"SupportIncreaseLimitPlayerTwo","component":"SupportIncreaseLimitPlayerTwo","component_label":null,"field":"overabundance_limit","label":"Additional Limit","condition":"Supported Skills","unit":"count","scope":"effect-static","raw_stat_id":"base_limit_+","fixed":1},{"grant":"SupportIncreaseLimitPlayerTwo","component":"SupportIncreaseLimitPlayerTwo","component_label":null,"field":"overabundance_less_skill_effect_duration","label":"Less Skill Effect Duration","condition":"Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_limit_skill_effect_duration_+%_final","fixed":40}]],["sg-806535c0f2d66487","Execute II",[{"grant":"SupportExecutePlayerTwo","component":"SupportExecutePlayerTwo","component_label":null,"field":"execute_more_hit_damage_enemy_low_life","label":"More Damage with Hits","condition":"Supported Skills; against enemies on Low Life","unit":"percent","scope":"effect-static","raw_stat_id":"support_executioner_damage_vs_enemies_on_low_life_+%_final","fixed":50}]],["sg-9080f969fae40867","Heavy Swing",[{"grant":"SupportMeleePhysicalDamagePlayer","component":"SupportMeleePhysicalDamagePlayer","component_label":null,"field":"heavy_swing_more_melee_physical_damage","label":"More Melee Physical Damage","condition":"Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_melee_physical_damage_+%_final","fixed":35},{"grant":"SupportMeleePhysicalDamagePlayer","component":"SupportMeleePhysicalDamagePlayer","component_label":null,"field":"heavy_swing_less_attack_speed","label":"Less Attack Speed","condition":"Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_melee_physical_damage_attack_speed_+%_final","fixed":10}]],["sg-917b46be8f9b3936","Archmage",[{"grant":"ArchmagePlayer","component":"ArchmagePlayer","component_label":null,"field":"archmage_additional_mana_cost","label":"Additional Mana cost as % of maximum Mana","condition":"Non-Channelling Spells","unit":"percent","scope":"effect-level","raw_stat_id":"archmage_max_mana_permyriad_to_add_to_non_channelled_spell_mana_cost","levels":[[1,8],[2,7.9],[3,7.8],[4,7.7],[5,7.6],[6,7.5],[7,7.4],[8,7.3],[9,7.2],[10,7.1],[11,7],[12,6.9],[13,6.8],[14,6.7],[15,6.6],[16,6.5],[17,6.4],[18,6.3],[19,6.2],[20,6.1]]},{"grant":"ArchmagePlayer","component":"ArchmagePlayer","component_label":null,"field":"archmage_extra_lightning_damage","label":"Damage gained as extra Lightning damage","condition":"Non-Channelling Spells; for each 100 maximum Mana you have","unit":"percent","scope":"effect-static","raw_stat_id":"archmage_all_damage_%_to_gain_as_lightning_to_grant_to_non_channelling_spells_per_100_max_mana","fixed":4}]],["sg-aca81492d75f34e5","Heft",[{"grant":"SupportHeftPlayer","component":"SupportHeftPlayer","component_label":null,"field":"heft_more_maximum_physical_hit_damage","label":"More Maximum Physical Hit Damage","condition":"Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_heft_maximum_physical_damage_+%_final","fixed":30}]],["sg-ae3647a0b5f49d48","Overabundance I",[{"grant":"SupportIncreaseLimitPlayer","component":"SupportIncreaseLimitPlayer","component_label":null,"field":"overabundance_limit","label":"Additional Limit","condition":"Supported Skills","unit":"count","scope":"effect-static","raw_stat_id":"base_limit_+","fixed":1},{"grant":"SupportIncreaseLimitPlayer","component":"SupportIncreaseLimitPlayer","component_label":null,"field":"overabundance_less_skill_effect_duration","label":"Less Skill Effect Duration","condition":"Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_limit_skill_effect_duration_+%_final","fixed":50}]],["sg-aeefba7cacb0f168","Deliberation",[{"grant":"SupportDeliberationPlayer","component":"SupportDeliberationPlayer","component_label":null,"field":"deliberation_more_damage","label":"More Damage","condition":"Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_deliberation_damage_+%_final","fixed":20},{"grant":"SupportDeliberationPlayer","component":"SupportDeliberationPlayer","component_label":null,"field":"deliberation_more_movement_speed_penalty","label":"More Movement Speed penalty","condition":"While using Supported Skills","unit":"percent","scope":"effect-static","raw_stat_id":"support_deliberation_movement_speed_penalty_+%_final_while_performing_action","fixed":30}]],["sg-b01c9f594e61ef75","Execute I",[{"grant":"SupportExecutePlayer","component":"SupportExecutePlayer","component_label":null,"field":"execute_more_hit_damage_enemy_low_life","label":"More Damage with Hits","condition":"Supported Skills; against enemies on Low Life","unit":"percent","scope":"effect-static","raw_stat_id":"support_executioner_damage_vs_enemies_on_low_life_+%_final","fixed":40}]],["sg-e0cf3d46e5244987","Elemental Focus",[{"grant":"SupportElementalFocusPlayer","component":"SupportElementalFocusPlayer","component_label":null,"field":"elemental_focus_more_elemental_damage","label":"More Elemental Damage","condition":"Supported Skills cannot inflict Elemental Ailments","unit":"percent","scope":"effect-static","raw_stat_id":"support_gem_elemental_damage_+%_final","fixed":25}]]];
  const exactValue=(f,value)=>String(value)+(f.unit==='percent'?'%':f.unit.startsWith('% ')?f.unit:f.unit==='count'?'':f.unit==='seconds'?' s':' '+f.unit);
  const exactFieldTitle=f=>f.label||({base_cast_time:'Base cast time',base_cooldown:'Base cooldown',base_critical_hit_chance:'Base critical hit chance',base_lightning_damage_min:'Minimum base Lightning damage',base_lightning_damage_max:'Maximum base Lightning damage',base_cold_damage_min:'Minimum base Cold damage',base_cold_damage_max:'Maximum base Cold damage',base_fire_damage_min:'Minimum base Fire damage',base_fire_damage_max:'Maximum base Fire damage',base_physical_damage_min:'Minimum base Physical damage',base_physical_damage_max:'Maximum base Physical damage'})[f.field];
  for(const [id,name,fields] of numericCases){
   let drawer,table,opener;
   if(id.startsWith('sg-')){
    await p.goto(base+'#page=search-roadmap');await p.locator('#page-search-roadmap.active').waitFor();
    await category.selectOption('ALL');await scope.selectOption('ALL_NUMBERS');await query.fill(name);
    const card=p.locator('#container-global [data-eid="'+id+'"]');opener=card.locator('.toggle-label');await opener.waitFor();
    await opener.press('Enter');drawer=currentDrawer(id);await drawer.waitFor();
    assert.equal(await drawer.evaluate(n=>!n.open),true);
    const summary=drawer.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
    table=drawer.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
   }else ({drawer,table}=await directCurrent(id,name));
   const values=drawer.getByRole('combobox',{name:'Gem level',exact:true});
   for(const f of fields){
    let row=effectRow(table,exactFieldTitle(f));
    if(fields.filter(x=>exactFieldTitle(x)===exactFieldTitle(f)).length>1)row=row.filter({hasText:f.condition});
    assert.equal(await row.count(),1);
    if(f.levels&&fields.indexOf(f)>0)await values.selectOption('1');
    if(f.component_label)assert.match(await row.locator('th').innerText(),new RegExp(' · '+f.component_label));
    assert.equal(await row.locator('td').innerText(),exactValue(f,f.levels?f.levels[0][1]:f.fixed));
    if(f.condition)assert.equal(await row.locator('th .source-tag').first().innerText(),f.condition);
    if(f.levels){
     assert.deepEqual(await values.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
     await values.selectOption('10');assert.equal(await row.locator('td').innerText(),exactValue(f,f.levels[9][1]));
     await values.selectOption('20');assert.equal(await row.locator('td').innerText(),exactValue(f,f.levels[19][1]));
    }
   }
   if(id.startsWith('p100-sup')||id==='sg-3402913fa41c5473'||id==='sg-0dbb849083abc289'||["sg-aca81492d75f34e5","sg-aeefba7cacb0f168","sg-28fe63ed53e623dd","sg-806535c0f2d66487","sg-b01c9f594e61ef75","sg-9080f969fae40867","sg-2d2d7ae9a75556db","sg-ae3647a0b5f49d48","sg-e0cf3d46e5244987"].includes(id))assert.equal(await values.count(),0);
   if(id==='sg-0dbb849083abc289')assert.equal(await table.getByRole('row').count(),2,'No unsupported percentage denominator or generic cooldown');
   if(id==='sg-3402913fa41c5473')assert.equal(await table.getByRole('row').count(),2,'Per-curse formula, not fixed total');
   assert.equal(await drawer.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(opener){
    await p.goBack();await opener.waitFor();await p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());
    assert.equal(await query.inputValue(),name);assert.equal(await scope.inputValue(),'ALL_NUMBERS');assert.equal(await category.inputValue(),'ALL');
   }
  }
  for(const id of ['p100-sk-new-blade-vortex','p100-sk-new-soul-extraction','p100-support-review-stoicism-i','p100-support-review-stoicism-ii']){
   await p.goto(base+'#'+id);await p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]').waitFor();
   assert.equal(await currentDrawer(id).count(),0,'Unreviewed current values remain absent');
  }
  console.log('PASS',engine,width,'lazy load, 503 keyboard retry, source links and exact values, historical separation, late response, digest mismatch and exact refresh');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
