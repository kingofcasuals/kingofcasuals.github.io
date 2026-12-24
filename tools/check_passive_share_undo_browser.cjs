async function checkVersion(archive){
'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]);
const mapUrl=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',base).href;
const files=path.resolve(__dirname,'../docs/poe2/passive-map');
const {nodes}=JSON.parse(fs.readFileSync(path.join(files,fs.readdirSync(files).find(name=>name.startsWith(archive?'tree.147bf8c':'tree.8c789c53')))));
const core=Object.values(nodes).filter(node=>!node[5]&&node[4]!=='ascendancy');
const spans=[0,1].map(axis=>Math.max(...core.map(n=>n[axis]))-Math.min(...core.map(n=>n[axis]))+1800);
const draftKey=archive?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
const digest=''+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'';
const share=fields=>'#build=2.'+digest+'.'+Buffer.from(JSON.stringify(fields)).toString('base64url');
const prior=share(['4','Shadow1',null,['10364','55342'],[['55342','d']],'d']);
const oldShadow=share(['4','Shadow1',null,['10364','17248','55342'],[['17248','i'],['55342','i']],'i']);
const fields=fragment=>JSON.parse(Buffer.from(fragment.split('.')[2],'base64url'));
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const undoId='planner-undo-route';
const rectEpsilon=0.05; // Firefox can round raw DOMRect values differently by a fraction of a CSS pixel.
function sameRects(before,after,keys){
 for(const key of keys)assert.ok(Math.abs(before[key]-after[key])<=rectEpsilon,key+': '+before[key]+' → '+after[key]);
}

async function open(browser,width,height) {
 const touch=width<670&&engine!=='firefox';
 const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'no-preference'});
 await context.route('**/*',route=>route.request().url().startsWith(base.href)?route.continue():route.abort());
 const page=await context.newPage();
 page.setDefaultTimeout(8000);
 await page.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
 await page.addInitScript(()=>{
  // Exercise both outcomes without using the operating system clipboard.
  window.copied=[];window.denyCopy=false;
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
   if(window.denyCopy)throw Error('permission denied');
   window.copied.push(text);
  }}});
 });
 return {context,page,touch};
}

const picked=page=>page.locator('#planner-summary [data-planner-focus^="node:"]').evaluateAll(
 entries=>entries.map(entry=>entry.dataset.plannerFocus.slice(5)).sort());
const state=page=>page.evaluate(key=>({hash:location.hash,draft:localStorage.getItem(key),visit:history.state?.kocPlannerDraft,
 depth:history.length,scroll:scrollY,focus:document.activeElement.id}),draftKey);
const hideUndo=async page=>assert.equal(await page.locator('#'+undoId).isVisible(),false);
async function visibleClick(page,locator,touch) {
 const rect=await locator.boundingBox();
 assert.ok(rect && rect.y>=-0.5 && rect.y+rect.height<=page.viewportSize().height+0.5, JSON.stringify(rect));
 const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
 assert.equal(await locator.evaluate((el,p)=>el.contains(document.elementFromPoint(...p)),[x,y]),true);
 if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
 await settle(page);
}

async function chooseNode(page,id) {
 await page.locator('#query').fill(id);
 await page.locator('#query').press('Enter');
 await page.locator('#results [data-node-id="'+id+'"]').press('Enter');
}
async function showRoute(page,id,near) {
 await chooseNode(page,id);
 await page.locator('#'+(near?'planner-map-preview':'planner-preview-route')).press('Enter');
 await page.locator('#'+(near?'planner-map-confirm':'planner-confirm-route')).waitFor();
}

async function basic(browser,width,height,focusMode,startWidth=width,copyOutcome='fallback') {
 const {context,page,touch}=await open(browser,startWidth,height);
 try {
  const near=width<670,q=id=>page.locator('#'+id),map=q('map'),copy=q('planner-copy-build');
  await page.goto(mapUrl);
  await q('planner-class').selectOption({label:'Shadow'});
  await q('planner-apply').press('Enter');
  await hideUndo(page);
  if(focusMode){await q('planner-focus').press('Enter');assert.equal(await q('planner-focus').getAttribute('aria-pressed'),'true');}
  if(near){
   await map.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await page.waitForFunction(()=>{const e=document.getElementById('map'),r=e.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);return e.width===Math.floor(r.width*d)&&e.height===Math.floor(r.height*d)});
   const r=await map.boundingBox(),start=nodes['44683'],node=nodes['17248'];
   const scale=Math.max(.037,Math.min(r.width/spans[0],r.height/spans[1]));
   const x=r.x+r.width/2+(node[0]-start[0])*scale,y=r.y+r.height/2+(node[1]-start[1])*scale;
   assert.equal(await page.evaluate(p=>document.elementFromPoint(...p)?.id,[x,y]),'map');
   if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
   await q('planner-map-confirm').waitFor();
  }else await showRoute(page,'17248',false);
  assert.deepEqual(await picked(page),[]);
  const beforeAdd=await state(page);
  await hideUndo(page);
  if(near)await visibleClick(page,q('planner-map-confirm'),touch);else await q('planner-confirm-route').press('Enter');
  await settle(page);
  assert.deepEqual(await picked(page),['10364','17248','55342']);
  if(startWidth!==width){
   await copy.focus();
   await page.setViewportSize({width,height});
   // Place the same active map in view before testing the next keyboard activation.
   await map.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await settle(page);
   assert.equal(await copy.evaluate(el=>el===document.activeElement),true);
  }
  const initial=await state(page), rect=await copy.boundingBox(), canvas=await map.boundingBox();
  const placement=await copy.evaluate(element=>({
   parent:element.parentElement.id||element.parentElement.className,
   total:document.querySelectorAll('#planner-copy-build').length,
  }));
  console.log(JSON.stringify({case:'layout',engine,width,focusMode,copy:rect,map:canvas,placement,initial,undo:await q(undoId).isVisible()}));
  if(process.env.PLAN_SHARE_SHOTS&&width===320&&!focusMode)await page.screenshot({path:path.join(process.env.PLAN_SHARE_SHOTS,engine+'-320.png')});
  assert.equal(placement.total,1);
  assert.equal(await q(undoId).isVisible(),true);
  if(!near){
   await map.evaluate(el=>el.focus({preventScroll:true}));
   await page.keyboard.press('Shift+Tab');
   assert.equal(await q(undoId).evaluate(el=>el===document.activeElement),true,'Undo remains the first native reverse Tab');
   await page.keyboard.press('Shift+Tab');
   assert.equal(await copy.evaluate(el=>el===document.activeElement),true,'wide Copy must be the second native reverse Tab from the map');
   const nearby=await copy.boundingBox(),at=await map.boundingBox();
   assert.ok(nearby.y>=0&&at.y-nearby.y-nearby.height<=24,'Copy must be visible beside the map without retargeting focus');
  }
  assert.equal(placement.parent,near?'planner-map-sharing':'toolbar');
  const capture=()=>map.evaluate(el=>{
   const rect=el.getBoundingClientRect(),copy=document.getElementById('planner-copy-build').getBoundingClientRect();
   const status=document.getElementById('planner-build-status').getBoundingClientRect();
   const row=id=>{
    const node=document.getElementById(id),box=node.getBoundingClientRect(),style=getComputedStyle(node);
    return {height:box.height,marginStart:style.marginBlockStart,marginEnd:style.marginBlockEnd};
   };
   return {scroll:scrollY,canvasTop:rect.top,canvasLeft:rect.left,canvasWidth:rect.width,canvasHeight:rect.height,
    canvasDocumentTop:rect.top+scrollY,backing:[el.width,el.height],
    share:row('planner-map-sharing'),route:row('planner-map-route'),
    copyTop:copy.top,copyBottom:copy.bottom,focus:document.activeElement.id,
    feedbackTop:status.top,feedbackBottom:status.bottom,feedbackHeight:status.height};
  });
  // Copy itself must keep its keyboard focus and view, including after a narrow resize.
  const keyboardCopy=startWidth!==width||(width===320&&focusMode)||!near;
  if(keyboardCopy)await copy.focus();
  await settle(page);
  const beforeCopy=await capture();
  if(keyboardCopy)await page.keyboard.press('Enter');else await visibleClick(page,copy,touch);
  await q('planner-build-status').getByText((archive?'Build link copied · GGG 1.0 preview.':'Build link copied · GGG 1.0.1 tree export.'),{exact:true}).waitFor();
  await settle(page);
  const afterCopy=await capture();
  console.log(JSON.stringify({case:'copy-layout',engine,width,startWidth,focusMode,beforeCopy,afterCopy}));
  const recorded=await page.evaluate(()=>window.copied[0]);
  assert.equal(new URL(recorded).hash,initial.draft);
  assert.equal(afterCopy.scroll,beforeCopy.scroll);
  if(near){
   sameRects(beforeCopy,afterCopy,['canvasTop','canvasLeft','canvasWidth','canvasHeight','copyTop','copyBottom']);
   assert.deepEqual(afterCopy.backing,beforeCopy.backing);
   assert.ok(afterCopy.copyTop>=0&&afterCopy.copyBottom<=height);
   assert.ok(afterCopy.feedbackHeight>0&&afterCopy.feedbackTop>=0&&afterCopy.feedbackBottom<=height);
   if(keyboardCopy)assert.equal(afterCopy.focus,'planner-copy-build');
  }
  if(copyOutcome==='fallback'){
   await page.evaluate(()=>{window.denyCopy=true});
   const beforeFallback=await capture();
   if(near)await visibleClick(page,copy,touch);else await copy.press('Enter');
   const fallback=q('planner-build-url');
   await fallback.waitFor();
   await settle(page);
   const afterFallback=await capture();
   console.log(JSON.stringify({case:'fallback-layout',engine,width,startWidth,focusMode,beforeFallback,afterFallback}));
   assert.equal(await fallback.inputValue(),recorded);
   assert.equal(await fallback.evaluate(input=>input===document.activeElement&&input.selectionStart===0&&input.selectionEnd===input.value.length),true);
   assert.equal(afterFallback.scroll,beforeFallback.scroll);
   const box=await fallback.boundingBox();
   assert.ok(box.y>=0&&box.y+box.height<=height,JSON.stringify(box));
   if(near){
    sameRects(beforeFallback,afterFallback,['canvasTop','canvasLeft','canvasWidth','canvasHeight']);
    assert.deepEqual(afterFallback.backing,beforeFallback.backing);
    assert.ok(afterFallback.feedbackHeight>0&&afterFallback.feedbackTop>=0&&afterFallback.feedbackBottom<=height);
    assert.equal(await map.evaluate(n=>n.nextElementSibling.id),'planner-map-attribute');
   }
  }
  sameRects(canvas,await map.boundingBox(),['width','height']);
  if(startWidth!==width){
   const resized=await state(page);
   for(const key of ['hash','draft','visit','depth'])assert.equal(resized[key],initial[key],key);
   assert.deepEqual(await picked(page),['10364','17248','55342']);
   assert.equal(await q(undoId).isVisible(),true);
  }
  const touchUndo=near&&touch&&copyOutcome==='fallback';
  if(!touchUndo){
   // Native Tab can bring the button into view. Measure from the actual key activation.
   for(let key=0;key<20&&!(await q(undoId).evaluate(el=>el===document.activeElement));key++)await page.keyboard.press('Tab');
   assert.equal(await q(undoId).evaluate(el=>el===document.activeElement),true);
   await settle(page);
  }
  const preUndo=await state(page), beforeUndo=await capture();
  // Firefox protocol quads may round an exact 44 CSS px DOM box slightly down.
  if(near)assert.ok(await q(undoId).evaluate(el=>el.getBoundingClientRect().height)>=44);
  if(touchUndo)await visibleClick(page,q(undoId),true);else await page.keyboard.press('Enter');
  await settle(page);
  const undone=await state(page), afterUndo=await capture();
  console.log(JSON.stringify({case:'undo-layout',engine,width,startWidth,focusMode,copyOutcome,
   input:touchUndo?'touch':'keyboard',beforeUndo,afterUndo,preUndo,undone}));
  assert.deepEqual(await picked(page),[]);
  await hideUndo(page);
  assert.equal(undone.draft,beforeAdd.draft);
  assert.equal(undone.visit,beforeAdd.visit);
  assert.equal(undone.hash,preUndo.hash);
  assert.equal(undone.depth,preUndo.depth);
  assert.equal(undone.scroll,preUndo.scroll);
  assert.equal(undone.focus,'map');
  sameRects(beforeUndo,afterUndo,['canvasWidth','canvasHeight']);
  assert.deepEqual(afterUndo.backing,beforeUndo.backing);
  if(near){
   sameRects(beforeUndo,afterUndo,['canvasLeft','canvasTop']);
   assert.ok(await q('planner-map-preview').isVisible());
   sameRects(beforeUndo.share,afterUndo.route,['height']);
  }else{
   await page.keyboard.press('Shift+Tab');
   assert.equal(await copy.evaluate(el=>el===document.activeElement),true,'wide Copy is one reverse Tab when there is no Undo');
  }
  await page.goto(recorded);
  await q('planner-build-status').getByText((archive?'Linked build loaded · GGG 1.0 preview.':'Linked build loaded · GGG 1.0.1 tree export.'),{exact:true}).waitFor();
  assert.deepEqual(await picked(page),['10364','17248','55342']);
  assert.equal(new URL(page.url()).hash,initial.draft);
  await hideUndo(page);
 }finally{await context.close();}
}

async function mutation(browser,change) {
 const {context,page}=await open(browser,390,844);
 try {
  const q=id=>page.locator('#'+id);
  const load=async hash=>{
   await page.goto(mapUrl+hash);
   await q('planner-build-status').getByText((archive?'Linked build loaded · GGG 1.0 preview.':'Linked build loaded · GGG 1.0.1 tree export.'),{exact:true}).waitFor();
  };
  await load(prior);
  await hideUndo(page);
  assert.deepEqual(await picked(page),['10364','55342']);
  await showRoute(page,change==='refund'?'20024':'53960',true);
  assert.deepEqual(await picked(page),['10364','55342']);
  await q('planner-map-confirm').press('Enter');
  assert.equal(await q(undoId).isVisible(),true);
  const committed=await state(page);
  assert.equal(fields(committed.draft)[1],'Shadow1');
  if(change==='undo'){
   assert.deepEqual(fields(committed.draft)[4],[['17248','d'],['53960','d'],['55342','d']]);
   await q(undoId).press('Enter');
   const restored=await state(page);
   assert.equal(restored.draft,prior);
   assert.equal(restored.visit,prior);
   assert.equal(restored.hash,committed.hash);
   assert.equal(restored.depth,committed.depth);
   assert.deepEqual(await picked(page),['10364','55342']);
  }else if(change==='attribute'){
   await page.locator('[data-attribute-pick="i"]').press('Enter');
   assert.ok(fields((await state(page)).draft)[4].some(([id,attr])=>id==='53960'&&attr==='i'));
  }else if(change==='refund'){
   await q('planner-refund').press('Enter');
   assert.ok(!(await picked(page)).includes('20024'));
  }else if(change==='ascendancy'||change==='class'){
   await q('planner-choose').press('Enter');
   if(change==='ascendancy')await q('planner-ascendancy').selectOption('Shadow2');
   else await q('planner-class').selectOption({label:'Witch'});
   await q('planner-apply').press('Enter');
   const now=fields((await state(page)).draft);
   assert.equal(change==='ascendancy'?now[1]:now[0],change==='ascendancy'?'Shadow2':'1');
  }else if(change==='reload'){
   await page.reload();
   await q('planner-class-start').waitFor();
   assert.equal((await state(page)).draft,committed.draft);
  }else if(change==='shared'){
   await load(oldShadow);
   assert.equal(new URL(page.url()).hash,oldShadow);
   assert.deepEqual(await picked(page),['10364','17248','55342']);
  }else {
   await chooseNode(page,'52980');
   await q('planner-allocate').press('Enter');
   assert.ok((await picked(page)).includes('52980'));
  }
  await hideUndo(page);
  console.log(JSON.stringify({case:'mutation',change,engine,result:'pass'}));
 }finally{await context.close();}
}

return (async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 const failures=[];
 try{
  const sizes=[[320,568],[390,844],[430,932],[1920,1080]].filter(([w])=>
   !process.env.PLAN_SHARE_WIDTHS||process.env.PLAN_SHARE_WIDTHS.split(',').includes(String(w)));
  for(const [width,height] of sizes)for(const focusMode of [false,true]){
   try{await basic(browser,width,height,focusMode);}
   catch(error){failures.push({width,focusMode,message:error.message});}
  }
  if(!process.env.PLAN_SHARE_WIDTHS||process.env.PLAN_SHARE_WIDTHS.split(',').includes('320')){
   for(const [startWidth,copyOutcome] of [[320,'success'],[390,'fallback']]){
    try{await basic(browser,320,568,true,startWidth,copyOutcome);}
    catch(error){failures.push({width:320,startWidth,focusMode:true,copyOutcome,message:error.message});}
   }
  }
  if(!process.env.PLAN_SHARE_WIDTHS){
   for(const change of ['undo','attribute','refund','ascendancy','class','reload','shared','allocate']){
    try{await mutation(browser,change);}
    catch(error){failures.push({change,message:error.message});}
   }
  }
 }finally{await browser.close();}
 assert.deepEqual(failures,[]);
})().catch(error=>{console.error(error);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
