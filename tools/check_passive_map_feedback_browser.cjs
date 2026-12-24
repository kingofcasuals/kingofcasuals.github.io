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

return (async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 const failures=[];
 try{for(const [width,height,touch] of [[320,568,false],[390,844,false],[320,568,true],[390,844,true],[430,932,true],[1280,720,false],[1363,936,false],[1920,1080,false]]){
  if(touch&&engine==='firefox')continue;
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{await journey(page,width,height,touch,process.env.KOC_FEEDBACK_SHOTS?name=>page.screenshot({path:path.join(process.env.KOC_FEEDBACK_SHOTS,`${engine}-${width}-${name}.png`)}):null);}
  catch(error){failures.push(`${width}×${height} touch=${touch}: ${error.message}`);}
  finally{await page.close();}
 }}finally{await browser.close();}
 assert.deepEqual(failures,[]);
})().catch(error=>{console.error(error);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
