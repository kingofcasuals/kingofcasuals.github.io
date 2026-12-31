async function checkVersion(archive){
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]);
const treePath=path.resolve(__dirname,'../docs/poe2/passive-map');
const {nodes}=JSON.parse(fs.readFileSync(path.join(treePath,fs.readdirSync(treePath).find(name=>name.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
const core=Object.values(nodes).filter(node=>!node[5]&&node[4]!=='ascendancy');
const spans=[0,1].map(axis=>Math.max(...core.map(node=>node[axis]))-Math.min(...core.map(node=>node[axis]))+1800);
const routeNodes=['10364','17248','55342'];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
// Observe the scoped desktop blocked-refund placement through its bounded
// native correction window, then require three stable frames without test scrolling.
// All other journeys still use the original two-frame checkpoint.
const settleKeyboardAction=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
 const start=performance.now(),heading=document.activeElement;
 let previous=null,stable=0;
 const frame=()=>{
  const status=document.getElementById('planner-action-status'),summary=document.getElementById('planner-summary');
  if(document.activeElement!==heading||!heading.matches('#node > h2')||!heading.isConnected){
   reject(new Error('Blocked refund lost its exact focused heading'));return;
  }
  const h=heading.getBoundingClientRect(),s=status.getBoundingClientRect(),cover=summary.getBoundingClientRect();
  const geometry=[scrollY,h.top,h.bottom,s.top,s.bottom,cover.bottom].join(',');
  const fits=heading.getClientRects().length&&status.getClientRects().length&&
   status.textContent==='Remove the passives farther along this path first.'&&
   h.top>=0&&h.bottom<=innerHeight&&h.top>=cover.bottom&&s.top>=0&&s.bottom<=innerHeight;
  stable=fits&&geometry===previous?stable+1:0;previous=geometry;
  if(performance.now()-start>=350&&stable>=3){resolve();return;}
  if(performance.now()-start>=800){reject(new Error('Blocked refund geometry did not settle: '+geometry+'; '+JSON.stringify({
   maxScroll:document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight,viewport:innerHeight,
   actualScroll:document.scrollingElement.scrollTop,visualHeight:visualViewport?.height,
   headingDocumentY:h.top+scrollY,statusDocumentBottom:s.bottom+scrollY,
   summaryPosition:getComputedStyle(summary).position,keyboardAction:heading.hasAttribute('data-keyboard-action'),
   performance:performance.now(),nativeFrames:!String(requestAnimationFrame).includes('install/globalObject')
  })));return;}
  requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);
}));

async function snapshot(page){
 return page.evaluate(()=>{
  const get=id=>document.getElementById(id);
  const read=id=>readNode(get(id));
  const readNode=node=>{
   if(!node)return null;
   const r=node.getBoundingClientRect();
   return {text:node.textContent.trim(),x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,
    visible:r.width>0&&r.height>0&&r.y>=0&&r.bottom<=innerHeight,
    pointer:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id||'',font:getComputedStyle(node).fontSize};
  };
  const canvas=read('map');delete canvas.pointer;
  return {picks:[...get('planner-summary').querySelectorAll('[data-planner-focus^="node:"]')].map(node=>node.dataset.plannerFocus.slice(5)).sort(),
   hash:location.hash,draft:localStorage.getItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'),history:history.length,
   focusedHeading:document.activeElement.matches('#node > h2')?readNode(document.activeElement):null,focus:document.activeElement.id,scroll:scrollY,keyboardAction:document.activeElement.hasAttribute('data-keyboard-action'),summaryPosition:getComputedStyle(get('planner-summary')).position,canvas,bitmap:[get('map').width,get('map').height],
   points:read('planner-map-points'),status:read('planner-map-feedback-status'),detail:read('planner-action-status'),summary:read('planner-summary'),
   feedbackActions:get('planner-map-feedback')?.querySelectorAll('a,button,input,select,textarea,[tabindex]').length??0,
   focusStops:[...get('planner-map-route').querySelectorAll('button')].filter(node=>node.getClientRects().length>0).map(node=>node.id),
   docWidth:document.documentElement.scrollWidth};
 });
}
function keepPlan(old,next){
 for(const key of ['hash','draft','history','picks'])assert.deepEqual(next[key],old[key],key);
}
function keepGeometry(old,next){
 for(const key of ['scroll','canvas','bitmap'])assert.deepEqual(next[key],old[key],key);
}

async function journey(page,width,height,touch,shot){
 const q=id=>page.locator('#'+id);
 // Keep the promo's wall clock fixed without replacing native RAF/performance.
 // The keyboard geometry assertions must observe Firefox's actual paint frames.
 await page.addInitScript(now=>{
  const NativeDate=Date;
  window.Date=new Proxy(NativeDate,{
   apply(){return new NativeDate(now).toString();},
   construct(target,args,newTarget){return Reflect.construct(target,args.length?args:[now],newTarget);},
   get(target,key,receiver){return key==='now'?()=>now:Reflect.get(target,key,receiver);}
  });
 },Date.parse('2026-12-11T17:59:59Z'));
 await page.route('**/*',r=>r.request().url().startsWith(base.origin+'/')?r.continue():r.abort());
 await page.goto(base.href);await q('planner-class').selectOption({label:'Shadow'});await q('planner-apply').press('Enter');await settle(page);
 const before=await snapshot(page);
 assert.deepEqual(before.picks,[]);
 const tap=async id=>{
  const r=await q('map').boundingBox(),start=nodes['44683'],node=nodes[id];
  const scale=Math.max(.037,Math.min(r.width/spans[0],r.height/spans[1]));
  const x=r.x+r.width/2+(node[0]-start[0])*scale,y=r.y+r.height/2+(node[1]-start[1])*scale;
  assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),'map');
  await page.touchscreen.tap(x,y);await settle(page);
 };
 const open=async id=>{
  await q('query').fill(id);await q('query').press('Enter');await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.nodeId),id);
  await page.keyboard.press('Enter');
 };
 const mapAction=touch?'planner-map':'planner';
 if(touch)await tap('17248');else{await open('17248');await q('planner-preview-route').press('Enter');}
 await q(mapAction+'-confirm'+(touch?'':'-route')).waitFor();
 const preview=await snapshot(page);keepPlan(before,preview);
 if(touch){
  assert.deepEqual(preview.focusStops,['planner-map-confirm','planner-map-cancel']);
  await q('planner-map-cancel').tap();await settle(page);
  const canceled=await snapshot(page);keepPlan(before,canceled);keepGeometry(preview,canceled);
  assert.deepEqual(canceled.focusStops,['planner-map-preview']);
  await q('planner-map-preview').press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'planner-map-confirm');
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'planner-map-cancel');
  await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'planner-map-confirm');
  await q('planner-map-confirm').tap();
 }else await q('planner-confirm-route').press('Enter');
 await settle(page);const added=await snapshot(page);
 assert.deepEqual(added.picks,routeNodes);assert.notEqual(added.draft,before.draft);
 assert.equal(added.hash,before.hash);assert.equal(added.history,before.history);
 if(shot)await shot('after-add');
 if(touch)await tap('10364');else await open('10364');
 await (!touch&&width>=841?settleKeyboardAction:settle)(page);const blocked=await snapshot(page);
 keepPlan(added,blocked);
 assert.match(blocked.detail.text,/Remove the passives farther along this path first/);
 if(shot)await shot('blocked-refund');
 let restored;
 if(!touch){
  await page.reload();await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();await settle(page);
  await open('10364');await (width>=841?settleKeyboardAction:settle)(page);restored=await snapshot(page);keepPlan(added,restored);
  assert.equal(restored.detail.text,blocked.detail.text);
 }
 console.log(JSON.stringify({engine,width,height,touch,before,preview,added,blocked,restored}));
 if(touch){
  keepGeometry(before,added);keepGeometry(added,blocked);
  assert.equal(added.docWidth,width);assert.equal(blocked.docWidth,width);
  assert.equal(added.focus,'map');assert.equal(blocked.focus,'map');
  assert.deepEqual(added.focusStops,[]);assert.deepEqual(blocked.focusStops,[]);
  assert.ok(added.points?.visible&&added.points.text==='3 points used','exact post-Add points must stay visible beside the map');
  assert.ok(added.status.visible&&added.status.text==='Route added.');
  assert.ok(blocked.status.visible&&blocked.status.text==='Remove the passives farther along this path first.','the protected refund reason must be visible beside the unchanged map');
  assert.equal(before.points?.text,'0 points used');
  assert.ok(added.points.y>=added.canvas.bottom&&blocked.status.y>=blocked.canvas.bottom,'feedback must never cover the canvas');
  assert.equal(added.feedbackActions,0);assert.equal(blocked.feedbackActions,0);
  assert.ok(preview.points?.visible,'the point count must stay visible during Preview');
 }else{
  if(width<=390){
   assert.equal(preview.points.text,'0 points used');
   assert.equal(added.points.text,'3 points used');
   assert.equal(blocked.points.text,'3 points used');
  }else{
   assert.equal(added.points?.visible??false,false);assert.equal(blocked.status?.visible??false,false);
  }
  assert.equal(added.detail.text,'Added 3 connected passives to your plan.');
  for(const step of [added,blocked,restored]){
   assert.ok(step.focusedHeading?.visible,'Selected passive heading must keep visible keyboard focus');
   assert.ok(step.focusedHeading.y>=step.summary.bottom,'Sticky stats must not cover the selected heading');
   assert.ok(step.detail.visible,'Selected passive action status should fit with the heading');
  }
 }
}

// The optional archived comparison reads real decoded old plans. No test-only allocations,
// graph swaps, or fake report DOM. Existing native feedback journeys run before these.
async function archivedReview(browser,width,height){
 const oldDigest='367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5';
 const newDigest='e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
 const reviewDigest='b52fbf63b408e159c20632f05a656c164b447f0d545cf381bd6afda7d99fc03f';
 const reviewPath='/passive-map/archived-pick-review.'+reviewDigest+'.json';
 const oldKey='kingofcasuals.passive-planner.draft.v1',newKey=oldKey+'.'+newDigest;
 const reviewURL=new URL(reviewPath,base).href;
 const preview=process.env.GUIDE_PREVIEW_DIR;
 assert.ok(preview,'actual independently built preview directory');
 const payload=fs.readFileSync(path.join(preview,reviewPath.slice(1)));
 assert.equal(require('node:crypto').createHash('sha256').update(payload).digest('hex'),reviewDigest);
 const w=['44871','56216','9485','60685','1826','39037','57710','8616','46819','14543','49512','21560'];
 const s=['8644','8975','10364','11604','16387','17088','17248','27417','31765','34912','51741','53960','55342','56045','57821','59538','61196','62496'];
 const planCases=[
  {name:'Witch',fields:['1',null,null,w,w.filter(id=>!['44871','21560'].includes(id)).map(id=>[id,'i']),'i'],rows:[["21560","record"],["57710","connections uncertainty"]],status:"2 of 12 selected picks have recorded differences. 10 selected picks need separate rule or effect checking. No raw record or connection differences listed for the other selected picks. This is not a migration or mechanics check."},
  {name:'Shadow',fields:['4',null,null,s,['8975','11604','16387','17088','17248','31765','51741','53960','55342','56045','57821','59538','61196'].map(id=>[id,'s']),'s'],rows:[["27417","record"]],status:"1 of 18 selected picks have recorded differences. 14 selected picks need separate rule or effect checking. No raw record or connection differences listed for the other selected picks. This is not a migration or mechanics check."},
  {name:'Stormweaver',fields:['7','Sorceress1',null,['2857','7998','13673','18849','29398','39640','49759','61985'],[],'s'],rows:[["18849","removed"],["29398","connections"],["39640","record connections"]],status:"3 of 8 selected picks have recorded differences. 0 selected picks need separate rule or effect checking. No raw record or connection differences listed for the other selected picks. This is not a migration or mechanics check."},
  {name:'Huntress',fields:['8',null,null,['4313','6789','22795','28992','35234','42781','56651'],[],'s'],rows:[["42781","record uncertainty"]],status:"1 of 7 selected picks have recorded differences. 7 selected picks need separate rule or effect checking. No raw record or connection differences listed for the other selected picks. This is not a migration or mechanics check."}
 ];
 const compare=archive?(width===390?planCases.slice(0,1):planCases.slice(1)): [{name:'current',fields:['4','Shadow1',null,['10364','17248','55342'],[['17248','i'],['55342','i']],'i']}];
 const share=(fields,digest)=>'#build=2.'+digest+'.'+Buffer.from(JSON.stringify(fields)).toString('base64url');
 for(const item of compare){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  let mode='normal',held=null,unblock=null,ackHeld=null,doneHeld=null,heldError=null;
  const paths=[],failed=[];
  const q=id=>page.locator('#'+id),review=q('archived-pick-review'),toggle=q('archived-pick-review-toggle'),status=q('archived-pick-review-status'),list=q('archived-pick-review-list');
  const count=()=>paths.filter(p=>p.startsWith('/passive-map/archived-pick-review')).length;
  const expectPaths=n=>assert.deepEqual(paths.filter(p=>p.startsWith('/passive-map/archived-pick-review')),Array(n).fill(reviewPath));
  const noWrongGraph=()=>assert.ok(!paths.includes('/passive-map/planner-graph.'+(archive?newDigest:oldDigest)+'.json'));
  try{
   await page.addInitScript(({keys,now})=>{
    const NativeDate=Date;
    window.Date=new Proxy(NativeDate,{apply(){return new NativeDate(now).toString();},construct(target,args,newTarget){return Reflect.construct(target,args.length?args:[now],newTarget);},get(target,key,receiver){return key==='now'?()=>now:Reflect.get(target,key,receiver);}});
    window.__reviewStorageOps=[];
    for(const method of ['setItem','removeItem','clear']){
     const original=Storage.prototype[method];
     Storage.prototype[method]=function(...args){
      if(this===localStorage&&(method==='clear'||keys.includes(String(args[0]))))window.__reviewStorageOps.push(method);
      return Reflect.apply(original,this,args);
     };
    }
   },{keys:[oldKey,newKey],now:Date.parse('2026-12-11T17:59:59Z')});
   page.on('request',request=>{const u=new URL(request.url());if(u.origin===base.origin)paths.push(u.pathname);});
   page.on('requestfailed',request=>{if(request.url()===reviewURL)failed.push(request.url());});
   await page.route('**/*',r=>r.request().url().startsWith(base.origin+'/')?r.continue():r.abort());
   await page.route(reviewURL,async route=>{
    if(mode==='503')return route.fulfill({status:503,contentType:'application/json',body:'{}'});
    if(mode==='tamper')return route.fulfill({status:200,contentType:'application/json',body:Buffer.concat([payload,Buffer.from(' ')])});
    if(mode==='hold'){
     held=route;
     await new Promise(resolve=>{unblock=resolve;ackHeld();});
     try{await route.fulfill({status:200,contentType:'application/json',body:payload});}catch(error){heldError=error;}
     finally{doneHeld();}
     return;
    }
    return route.continue();
   });
   const snap=()=>page.evaluate(({oldKey,newKey})=>({
    picks:[...document.querySelectorAll('#planner-summary [data-planner-focus^="node:"]')].map(el=>el.dataset.plannerFocus.slice(5)).sort(),
    points:document.getElementById('planner-map-points').textContent,hash:location.hash,depth:history.length,entry:history.state,
    old:localStorage.getItem(oldKey),current:localStorage.getItem(newKey),writes:window.__reviewStorageOps.slice()
   }),{oldKey,newKey});
   const waitPicks=ids=>page.waitForFunction(expected=>{
    const actual=[...document.querySelectorAll('#planner-summary [data-planner-focus^="node:"]')].map(el=>el.dataset.plannerFocus.slice(5)).sort();
    return JSON.stringify(actual)===JSON.stringify(expected);
   },ids.slice().sort());
   const reviewPoints=(expectedOpen,frames=0)=>toggle.evaluate(async(el,{expectedOpen,frames})=>{
    const details=el.parentElement;
    const sample=()=>{
     const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
     const root=document.scrollingElement,v=window.visualViewport,active=document.activeElement;
     const hitEl=document.elementFromPoint(x,y);
     const hit=r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&el.contains(hitEl);
     return {x,y,focus:active===el,hit,
      rect:[r.left,r.top,r.right,r.bottom,r.width,r.height],docTop:r.top+scrollY,yScroll:scrollY,
      viewport:[innerWidth,innerHeight],visual:v?[v.offsetLeft,v.offsetTop,v.width,v.height,v.scale]:null,
      maxScroll:root.scrollHeight-root.clientHeight,docWidth:root.scrollWidth,
      connected:el.isConnected&&document.getElementById('archived-pick-review-toggle')===el&&el.parentElement===details&&details===document.getElementById('archived-pick-review'),
      open:details.open,hidden:details.hidden,state:details.open===expectedOpen&&!details.hidden,
      active:active===el?'summary':active===document.body?'body':active===document.getElementById('query')?'query':active===document.getElementById('planner-refund')?'refund':active===document.getElementById('map')?'map':'other',
      hitTarget:hitEl&&el.contains(hitEl)?'summary':hitEl?.closest('#planner-summary')?'sticky-summary':hitEl?.closest('#archived-pick-review')?'review':hitEl?'other':'none'};
    };
    const points=[];
    if(!frames)points.push(sample());
    else for(let i=0;i<frames;i++){await new Promise(requestAnimationFrame);points.push(sample());}
    return points;
   },{expectedOpen,frames});
   const openChoice=async(stage,pointer=false,expectedOpen=false)=>{
    const before=(await reviewPoints(expectedOpen))[0];
    // A nearest reveal can leave a fractional edge clipped (actual Chrome390 bottom 844.421875).
    // Arrange the same summary once in the available viewport, then keep the exact native witness.
    await toggle.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
    const arranged=(await reviewPoints(expectedOpen))[0];
    if(!pointer)await toggle.evaluate(el=>el.focus({preventScroll:true}));
    await settle(page);
    // Observe a bounded three native-frame window without another scroll, focus,
    // retry, widened viewport threshold or additional action.
    const frames=await reviewPoints(expectedOpen,3),point=frames.at(-1);
    const key=p=>JSON.stringify([p.rect,p.yScroll,p.viewport,p.visual]);
    const stable=frames.length===3&&frames.every(p=>p.connected&&p.state&&p.hit&&(pointer||p.focus)&&key(p)===key(point));
    assert.ok(point.hit&&(pointer||point.focus)&&stable,'actual review summary hit/focus: '+JSON.stringify({stage,pointer,expectedOpen,before,arranged,frames}));
    if(pointer)await page.mouse.click(point.x,point.y);else await page.keyboard.press('Enter');
    await settle(page);
   };
   const clear=async()=>{assert.equal(await review.getAttribute('open'),null);assert.equal(await list.locator('[data-review-node]').count(),0);assert.equal(await status.textContent(),'');};
   const exactReport=async(expected=item)=>{
    await status.getByText(expected.status,{exact:true}).waitFor();
    assert.equal(await status.getAttribute('role'),'status');
    assert.deepEqual(await list.locator('[data-review-node]').evaluateAll(rows=>rows.map(row=>[row.dataset.reviewNode,row.dataset.reviewCategories])),expected.rows);
    assert.equal(await list.locator('[data-review-node] a[href], [data-review-node] button, [data-review-node] input').count(),0,'no migration or action in review rows');
    const text=await review.innerText();
    assert.match(text,/1\.0 preview/);assert.match(text,/1\.0\.1 export/);
    const details={
     '21560':['1.0 preview: Cold and Lightning Damage (node 21560)','1.0.1 export: Cold and Lightning Damage','Record changed: Stat lines.','1.0 preview: 8% increased Cold Damage · 8% increased Lightning Damage','1.0.1 export: 10% increased Cold Damage · 10% increased Lightning Damage'],
     '57710':['1.0 preview: Attribute (node 57710)','1.0.1 export: Attribute','Connections changed.','Special choice/effect — not compared.'],
     '27417':["1.0 preview: Prospero's Pact (node 27417)",'1.0.1 export: Explosives Expert','Record changed: Name, Stat lines.','The name Prospero’s Pact appears at current node 9609. No migration is inferred.'],
     '18849':['1.0 preview: Shaper of Winter (node 18849)','Not in current export','This old node ID is absent from the current export.','Shaper of Storms at node 39640 has a changed record and connections. No replacement or migration is inferred.'],
     '29398':['1.0 preview: Chill Duration (node 29398)','1.0.1 export: Chill Duration','Connections changed.'],
     '39640':['1.0 preview: Shaper of Storms (node 39640)','1.0.1 export: Shaper of Storms','Record changed: Stat lines.','Connections changed.','Shaper of Storms at node 39640 has a changed record and connections. No replacement or migration is inferred.'],
     '42781':['1.0 preview: Clean Shot (node 42781)','1.0.1 export: Clean Shot','Record changed: Stat lines.','Special choice/effect — not compared.','Your saved pick uses a class-specific effect. This is a difference in the raw base record only.']
    };
    for(const [id] of expected.rows){
     const row=list.locator('[data-review-node="'+id+'"]');
     assert.equal(await row.count(),1);
     const rendered=await row.innerText();
     for(const phrase of details[id])assert.ok(rendered.includes(phrase),id+' expected exact source-backed text: '+phrase);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   };
   if(archive&&width===390){
    await page.goto(base.href);await q('planner-class').waitFor();
    assert.ok(!(await review.isVisible()));expectPaths(0);noWrongGraph();
    // An invalid unsupported share cannot manufacture a selected allocation.
    const unsupported=share(['2','Ranger3',null,['16433'],[],'s'],oldDigest);
    await page.goto(base.href+unsupported);
    await q('planner-link-status').getByText('This link is invalid or the plan does not fit the current preview rules. No build was loaded.',{exact:true}).waitFor();
    assert.ok(!(await review.isVisible()));expectPaths(0);noWrongGraph();
    // Inspect the actual named source node, never click allocation.
    if(await q('planner-identity').evaluate(el=>el.open))await q('planner-choose-cancel').press('Enter');
    await q('query').fill('16433');await q('query').press('Enter');
    const hit=q('results').locator('[data-node-id="16433"]');await hit.press('Enter');
    await q('node').getByText('Path Seeker',{exact:true}).waitFor();
    assert.ok(!(await review.isVisible()));expectPaths(0);
   }
   const hash=share(item.fields,archive?oldDigest:newDigest);
   await page.goto(base.href+hash);await waitPicks(item.fields[3]);await settle(page);
   const original=await snap();
   assert.equal(original.hash,hash);assert.equal(original.picks.length,item.fields[3].length);expectPaths(0);noWrongGraph();
   if(!archive){assert.equal(await review.count(),0);continue;}
   await toggle.waitFor();assert.equal(await toggle.innerText(),'Review selected picks against 1.0.1');
   await clear();
   if(width===390){
    // Fail closed twice using the exact immutable URL; no auto retry.
    for(const failure of ['503','tamper']){
     mode=failure;const before=count();await openChoice(failure+'-open',failure==='503');
     await status.getByText('Couldn’t load the comparison. Close and reopen to try again.',{exact:true}).waitFor();
     expectPaths(before+1);assert.equal(await list.locator('[data-review-node]').count(),0);
     assert.deepEqual(await snap(),original);
     await openChoice(failure+'-close',false,true);await clear();expectPaths(before+1);
    }
    // An actual refund changes the plan while the request is pending; never paint the old owner.
    mode='hold';let before=count();const pending=page.waitForRequest(reviewURL);
    const heldReady=new Promise(resolve=>{ackHeld=resolve;}),heldDone=new Promise(resolve=>{doneHeld=resolve;});
    await openChoice('held-open');await Promise.all([pending,heldReady]);
    assert.ok(held&&unblock);expectPaths(before+1);
    await q('query').fill('21560');await q('query').press('Enter');await q('results').locator('[data-node-id="21560"]').press('Enter');
    const aborted=page.waitForEvent('requestfailed',{predicate:request=>request.url()===reviewURL});
    await q('planner-refund').press('Enter');
    await waitPicks(item.fields[3].filter(id=>id!=='21560'));await clear();
    unblock();unblock=null;mode='normal';await heldDone;await aborted;await settle(page);
    assert.equal(failed.filter(url=>url===reviewURL).length,1,'the held comparison request is aborted by real plan edit');
    if(heldError)assert.ok(failed.includes(reviewURL),'fulfill error only on the observed canceled request');
    const edited=await snap();
    assert.equal(edited.hash,'');assert.equal(edited.depth,original.depth+1);
    assert.notEqual(edited.old,original.old);assert.equal(edited.current,original.current);assert.equal(edited.picks.length,11);
    await clear();expectPaths(before+1);
    // The existing real bare draft and native hash history remain independent.
    await page.goBack();await waitPicks(item.fields[3]);assert.equal((await snap()).hash,hash);await clear();expectPaths(before+1);
    await page.goForward();await waitPicks(item.fields[3].filter(id=>id!=='21560'));assert.equal((await snap()).hash,'');await clear();expectPaths(before+1);
    await page.reload();await waitPicks(item.fields[3].filter(id=>id!=='21560'));await clear();expectPaths(before+1);
    const draft=await snap();assert.equal(draft.old,edited.old);assert.equal(draft.current,edited.current);
    const draftRequests=count();await openChoice('draft-open');await exactReport({rows:[['57710','connections uncertainty']],status:'1 of 11 selected picks have recorded differences. 10 selected picks need separate rule or effect checking. No raw record or connection differences listed for the other selected picks. This is not a migration or mechanics check.'});expectPaths(draftRequests+1);assert.deepEqual(await snap(),draft);await openChoice('draft-close',false,true);await clear();expectPaths(draftRequests+1);
    // Return to exact old share, then test the successful report on that old plan.
    await page.goto(base.href+hash);await waitPicks(item.fields[3]);await clear();await settle(page);
   }
   const before=await snap(),priorRequests=count();
   await openChoice('share-open',width===390);await exactReport();expectPaths(priorRequests+1);noWrongGraph();
   assert.deepEqual(await snap(),before);
   await openChoice('share-close',false,true);await clear();expectPaths(priorRequests+1);assert.deepEqual(await snap(),before);
   await q('planner-inspect').press('Enter');await settle(page);
   assert.ok(!(await review.isVisible()));expectPaths(priorRequests+1);noWrongGraph();
   console.log(JSON.stringify({case:'archived-pick-review',engine,width,plan:item.name,result:'pass'}));
  }finally{if(unblock)unblock();await page.close();}
 }
}

return (async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 const failures=[];
 try{for(const [width,height,touch] of [[320,568,false],[390,844,false],[320,568,true],[390,844,true],[430,932,true],[1280,720,false],[1363,936,false],[1920,1080,false]]){
  if(touch&&engine==='firefox')continue;
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{await journey(page,width,height,touch,process.env.KOC_FEEDBACK_SHOTS?name=>page.screenshot({path:path.join(process.env.KOC_FEEDBACK_SHOTS,`${engine}-${width}-${name}.png`)}):null);}
  catch(error){failures.push(`${width}×${height} touch=${touch}: ${error.message}`);}
  finally{await page.close();}
 }
  if(!failures.length){for(const [width,height] of [[390,844],[1363,936]]){
   try{await archivedReview(browser,width,height);}
   catch(error){failures.push(`archived review ${width}×${height}: ${error.message}`);}
  }}
 }finally{await browser.close();}
 assert.deepEqual(failures,[]);
})().catch(error=>{console.error(error);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
