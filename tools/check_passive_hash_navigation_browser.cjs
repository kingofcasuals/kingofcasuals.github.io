const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const currentMap=new URL('passive-map/',process.argv[2]).href;
const map=new URL('passive-map/preview-1.0.0.html',process.argv[2]).href;
const digest='367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5';
const link=arr=>'#build=2.'+digest+'.'+Buffer.from(JSON.stringify(arr)).toString('base64url');
const ranger=link(['2','Ranger1',null,['56651'],[],'s']);
const witch=link(['1','Witch2',null,['44871','56216'],[['56216','i']],'i']);
const shadow=link(['4',null,null,['52980','44343'],[['44343','d']],'d']);
const invalid=link(['4',null,null,['44343'],[['44343','d']],'d']); // exact node is disconnected
const select=async(p,id)=>{const input=p.locator('#query');await input.fill(id);await input.press('Enter');await p.locator('#results button').first().press('Enter');};
const run=async browser=>{
 // The old public shared URL must select the exact archived immutable graph,
 // not reinterpret a reused node ID using the current allocation graph.
 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:900}});
  try{
   await p.goto(currentMap+witch);
   await p.waitForURL(map+witch);
   await p.locator('#planner-build-status').getByText('Linked build loaded · GGG 1.0 preview.',{exact:true}).waitFor();
   a.match(await p.locator('#title').innerText(),/Archived 1\.0 passive tree map/);
   a.equal(await p.locator('#planner-summary .planner-pick').count(),2);
   const legacyKey='kingofcasuals.passive-planner.draft.v1';
   await p.evaluate(({legacyKey,witch})=>localStorage.setItem(legacyKey,witch),{legacyKey,witch});
   const newDigest='e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
   const newFragment='#build=2.'+newDigest+'.'+Buffer.from(JSON.stringify(['1',null,null,['4739'],[],'s'])).toString('base64url');
   await p.goto(currentMap+newFragment);
   await p.locator('#planner-build-status').getByText('Linked build loaded · GGG 1.0.1 tree export.',{exact:true}).waitFor();
   a.equal(new URL(p.url()).pathname,new URL(currentMap).pathname);
   a.match(await p.locator('#title').innerText(),/1\.0\.1 passive tree map/);
   const intro=p.locator('.preview-source');
   a.equal(await intro.innerText(),'Official 1.0.1 tree export. Open archived 1.0 drafts. Read 1.0.1 passive and Ascendancy changes.');
   a.equal(await intro.getByRole('link',{name:'Open archived 1.0 drafts',exact:true}).getAttribute('href'),'./preview-1.0.0.html');
   a.equal(await intro.getByRole('link',{name:'Read 1.0.1 passive and Ascendancy changes',exact:true}).getAttribute('href'),'../#history-patch-101-24252');
   a.doesNotMatch(await intro.innerText(),/eight-point|not a verified 1\.0\.1 limit/);
   a.equal(await p.locator('#planner-summary').getByText('Select an Ascendancy',{exact:true}).count(),1);
   a.equal(await p.locator('#planner-ascendancy-budget-note').count(),0,'linked build has no selected Ascendancy');
   a.equal(await p.locator('#planner-summary .planner-pick').count(),1);
   await select(p,'64037');
   a.match(await p.locator('#node h2').innerText(),/Infinite Incantation/);
   a.equal(await p.locator('#node a[href*="passive-node="]').count(),0);
   a.equal(await p.locator('#node a[href*="passive-node-101="]').getAttribute('href'),'../#passive-node-101=64037');
   await select(p,'27417');
   a.match(await p.locator('#node h2').innerText(),/Explosives Expert/);
   a.match(await p.locator('#node').innerText(),/15% reduced.*Detonation Time/);
   a.equal(await p.locator('#node a[href*="passive-node="]').count(),0);
   a.equal(await p.locator('#node a[href*="passive-node-101="]').getAttribute('href'),'../#passive-node-101=27417');
   await select(p,'9609');a.match(await p.locator('#node h2').innerText(),/Prospero's Pact/);
   a.equal(await p.locator('#node a[href*="passive-node="]').count(),0);
   a.equal(await p.locator('#node a[href*="passive-node-101="]').getAttribute('href'),'../#passive-node-101=9609');
   await select(p,'43250');a.match(await p.locator('#node').innerText(),/\+2% to Maximum Resistances/);
   a.equal(await p.locator('#node a[href*="passive-node="]').count(),0);
   a.equal(await p.locator('#node a[href*="passive-node-101="]').getAttribute('href'),'../#passive-node-101=43250');
   await select(p,'18684');a.equal(await p.locator('#node a[href*="passive-node-101="]').getAttribute('href'),'../#passive-node-101=18684');
   await select(p,'44871');await p.locator('#planner-allocate').press('Enter');
   const key=legacyKey+'.'+newDigest;
   a.equal(await p.evaluate(k=>localStorage.getItem(k),legacyKey),witch);
   a.match(await p.evaluate(k=>localStorage.getItem(k),key),new RegExp('^#build=2\\.'+newDigest));
   await p.goto(map);
   await p.locator('#planner-draft-status').getByText('Restored your draft from this browser.',{exact:true}).waitFor();
   a.equal(await p.locator('#planner-summary .planner-pick').count(),2);
   a.equal(await p.evaluate(k=>localStorage.getItem(k),legacyKey),witch);
   await p.goto(currentMap);
   await p.locator('#planner-draft-status').getByText('Restored your draft from this browser.',{exact:true}).waitFor();
   a.equal(await p.locator('#planner-summary .planner-pick').count(),2);
   a.equal(await p.evaluate(k=>localStorage.getItem(k),legacyKey),witch);
  }finally{await p.close();}
 }

 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:900}});p.setDefaultTimeout(9000);
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__copied=value;}}}));
  const errors=[],mapRequests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.resourceType()==='document')mapRequests.push(r.url());});
  const q=id=>p.locator('#'+id), summary=q('planner-summary');
  const status=q('planner-build-status');
  const expect=async(classId,count,stat)=>{
   await p.waitForFunction(({classId,count,stat})=>document.querySelector('#planner-class').value===classId&&
    document.querySelectorAll('#planner-summary .planner-pick').length===count&&
    (!stat||document.querySelector('#planner-summary').textContent.includes(stat)),{classId,count,stat});
   a.ok(await summary.isVisible());
  };
  let resume, requested;
  const request=new Promise(resolve=>requested=resolve), release=new Promise(resolve=>resume=resolve);
  await p.route('**/planner-graph.*.json',async route=>{requested();await release;return route.continue();});
  await p.goto(map+ranger);await request;
  await p.goto(map+witch);resume();
  await status.getByText('Linked build loaded · GGG 1.0 preview.',{exact:true}).waitFor();
  await expect('1',2,'+5 to Intelligence');
  a.equal(mapRequests.length,1,'valid link while loading is applied after rules without reloading document');
  await q('planner-copy-build').press('Enter');
  await status.getByText('Build link copied · GGG 1.0 preview.',{exact:true}).waitFor();
  a.match(await p.evaluate(()=>window.__copied),/#build=2\./);
  a.equal(new URL(p.url()).hash,witch);await expect('1',2,'+5 to Intelligence');
  await p.goto(map+shadow);await expect('4',2,'+5 to Dexterity');
  a.equal(await q('node').locator('h2').innerText(),'Shadow starting point');
  await p.goBack();await expect('1',2,'+5 to Intelligence');
  await p.goForward();await expect('4',2,'+5 to Dexterity');
  a.equal(mapRequests.length,1,'Back and Forward should restore both same-document links without reloading');
  await q('planner-inspect').press('Enter');a.ok(!await summary.isVisible());
  await p.goto(map+ranger);await expect('2',1,'Projectile Damage');
  await select(p,'35234');await q('planner-allocate').press('Enter');await expect('2',2);
  const exactDraft=await summary.locator('.planner-pick').allTextContents();
  const rejected=p.locator('#planner-link-status[role="status"]');
  const rejectText='This link is invalid or the plan does not fit the current preview rules. No build was loaded.';
  const expectRejected=async()=>{
   await rejected.getByText(rejectText,{exact:true}).waitFor({state:'visible'});
   a.equal(new URL(p.url()).hash,invalid,'rejected hash remains available to copy');
   await expect('2',2,'Projectile Damage');
   a.deepEqual(await summary.locator('.planner-pick').allTextContents(),exactDraft,'rejecting an invalid link keeps the same local allocations');
   a.doesNotMatch(await status.textContent(),/Linked build loaded|No build was loaded/,'success channel does not carry arrival errors');
  };
  await p.goto(map+invalid);await expectRejected();
  await p.goto(map+'#about');await expect('2',2);
  await rejected.waitFor({state:'hidden'});
  await p.goBack();await expectRejected();
  await p.goBack();await expect('2',2,'Projectile Damage');
  a.equal(new URL(p.url()).hash,'','Back first restores the local draft visit');
  await p.goBack();await expect('2',1,'Projectile Damage');
  a.equal(new URL(p.url()).hash,ranger,'Back to valid link restores its exact picks');
  await p.goForward();await expect('2',2,'Projectile Damage');
  a.equal(new URL(p.url()).hash,'','Forward returns to the edited local draft');
  a.equal(mapRequests.length,1);a.deepEqual(errors,[]);
  console.log('PASS '+width+' newest during startup, Copy unchanged, same-tab cross-class imports, Back/Forward, Inspect reopen, unrelated and invalid links retain active state');
  await p.close();
 }
};
(async()=>{const b=await pw[process.env.GUIDE_BROWSER||'chromium'].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{await run(b);}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
