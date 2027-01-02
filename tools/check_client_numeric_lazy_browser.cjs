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
  assert.equal(await currentDrawer('p100-checked-incinerate').count(),0);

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
  for(const [id,name,amount,lowest] of [['sg-917b46be8f9b3936','Archmage',100,null],['sg-4f581206453e88dd','Grim Feast',30,2]]){
   await query.fill(name);const card=p.locator('#container-global [data-eid="'+id+'"]'),opener=card.locator('.toggle-label');
   await opener.waitFor();await opener.press('Enter');
   const drawer=currentDrawer(id);await drawer.waitFor();await drawer.locator('summary').scrollIntoViewIfNeeded();await drawer.locator('summary').press('Enter');
   const table=drawer.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
   assert.match(await table.innerText(),new RegExp('Spirit reservation.*'+amount+' Spirit','s'));
   const select=drawer.getByRole('combobox',{name:'Gem level',exact:true});
   if(lowest===null)assert.equal(await select.count(),0);
   else assert.deepEqual(await select.locator('option').allTextContents(),Array.from({length:19},(_,i)=>String(i+2)));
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
   await level.selectOption('20');assert.equal(await cell(table,'Mana cost').innerText(),mana20+' Mana');assert.equal(await attack.innerText(),attack20);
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
  console.log('PASS',engine,width,'lazy load, 503 keyboard retry, source links and exact values, historical separation, late response, digest mismatch and exact refresh');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
