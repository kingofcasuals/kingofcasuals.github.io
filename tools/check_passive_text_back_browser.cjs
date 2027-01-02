async function checkVersion(archive){
const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium';
const sourceLink='#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.WyI0IixudWxsLG51bGwsWyI1MzUiLCI0MzQ2IiwiNDUxOSIsIjg5NzUiLCIxMDM2NCIsIjExNjA0IiwiMTM3MjQiLCIxNjM4NyIsIjE2NzA1IiwiMTcwODgiLCIxNzI0OCIsIjIwNjc3IiwiMzQ2MjEiLCI1Mzk2MCIsIjU1MzQyIiwiNTYwNDUiLCI2MTE5NiJdLFtbIjg5NzUiLCJzIl0sWyIxMTYwNCIsInMiXSxbIjE2Mzg3IiwicyJdLFsiMTY3MDUiLCJzIl0sWyIxNzA4OCIsInMiXSxbIjE3MjQ4IiwicyJdLFsiNTM5NjAiLCJzIl0sWyI1NTM0MiIsInMiXSxbIjU2MDQ1IiwicyJdLFsiNjExOTYiLCJzIl1dLCJzIl0';
return (async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,proxy:process.env.GUIDE_PROXY?{server:process.env.GUIDE_PROXY}:undefined});try{
for(const w of [390,1440]){
const phone=w===390,p=await b.newPage({viewport:{width:w,height:phone?640:900},isMobile:phone&&engine!=='firefox',hasTouch:phone,ignoreHTTPSErrors:!!process.env.GUIDE_PROXY});
const url=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href,prefix=archive?'#passive-node=':'#passive-node-101=',hash=prefix+'8975',q=id=>p.locator('#'+id),picked=q('planner-summary').locator('[data-key="picked"]');
const count=()=>picked.locator('.planner-pick').count(),getLink=()=>q('node').locator('a[href*="'+prefix+'"]'),selected=async()=>a.equal(await getLink().getAttribute('href'),'../'+hash);
await p.goto(url+sourceLink);await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();
await picked.locator('summary').click();a.equal(await count(),17);
await picked.locator('[data-planner-focus="node:13724"]').click();await q('planner-refund').click();a.equal(await count(),16);a.equal(p.url(),url);
await p.evaluate(()=>history.replaceState({...history.state,sentinel:'keep'},''));
await picked.locator('[data-planner-focus="node:8975"]').click();await selected();
const draft=await p.evaluate(()=>localStorage.getItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
const leave=async()=>{const link=getLink();a.equal(await link.getAttribute('target'),null);if(phone)await link.tap();else await link.click();await p.waitForURL('**/'+hash);await p.getByRole('link',{name:archive?'Link to this preview record':'Link to this 1.0.1 passive',includeHidden:true}).waitFor({state:'attached'});a.equal(await p.getByRole('link',{name:archive?'Link to this preview record':'Link to this 1.0.1 passive',includeHidden:true}).getAttribute('href'),hash);};
const back=async()=>{await p.goBack({waitUntil:'domcontentloaded'});await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();a.equal(p.url(),url);await selected();a.equal(await count(),16);a.ok(await picked.evaluate(el=>el.open));a.equal(await p.evaluate(()=>history.state.sentinel),'keep');a.equal(await p.evaluate(()=>localStorage.getItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')),draft);a.equal(await p.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'back_forward');};
await leave();await back();await p.goForward({waitUntil:'domcontentloaded'});a.equal(new URL(p.url()).hash,hash);await back();await leave();await back();
await p.reload();await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();a.equal(await q('node').locator('h2').textContent(),'Shadow starting point');a.ok(!await picked.evaluate(el=>el.open));a.equal(await count(),16);
await p.goto(url);await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();a.equal(await q('node').locator('h2').textContent(),'Shadow starting point');a.equal(await count(),16);
if(!archive){
 // Open exact current map inspections from the real text viewer in ordinary
 // new tabs, retaining the already-verified saved 16-point plan untouched.
 const base=new URL('/',url).href,context=p.context();
 const key='kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
 const current=p.locator('#passive-export-viewer-101'),detail=current.locator('[data-export-detail]');
 await p.goto(base+'#passive-node-101=38105');await detail.getByRole('heading',{name:'Energy Shield',exact:true}).waitFor();
 for(const [id,mode,stat] of [['38105','core','15% increased maximum Energy Shield'],['64223','whole','20% increased maximum Energy Shield']]){
  if(id==='64223'){
   await current.locator('[data-export-query]').fill(id);
   await current.locator('[data-export-choice="'+id+'"]').press('Enter');
  }
  const mapLink=detail.getByRole('link',{name:'Show this passive on map (opens in a new tab)',exact:true});
  const dest=url+'?inspect='+id;
  await detail.locator('a[href="./passive-map/?inspect='+id+'"]').waitFor();
  a.deepEqual(await mapLink.evaluate(el=>[el.href,el.target,el.rel,el.textContent]),[dest,'_blank','noopener','Show this passive on map ↗']);
  await p.bringToFront();await mapLink.scrollIntoViewIfNeeded();await mapLink.focus();
  // Keep the original state read and assertion. Extra observations share its
  // existing evaluation, and are reported only if the exact scroll check fails.
  const sourceState=nodeId=>{
   const d=document.querySelector('#passive-export-viewer-101');
   const state={hash:location.hash,length:history.length,y:scrollY,query:d.querySelector('[data-export-query]').value,
    category:d.querySelector('[data-export-category]').value,count:d.querySelector('[data-export-count]').textContent,
    selected:d.querySelector('[aria-current="true"]')?.dataset.exportChoice??null,detail:d.querySelector('[data-export-detail]').innerText,
    active:document.activeElement.getAttribute('href')};
   const link=d.querySelector('[data-export-detail] a[href="./passive-map/?inspect='+nodeId+'"]');
   const r=link?.getBoundingClientRect(),root=document.scrollingElement,v=window.visualViewport;
   const target=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),observedY=scrollY;
   const diagnostic={hash:state.hash,y:state.y,observedY,rect:r?[r.left,r.top,r.right,r.bottom,r.width,r.height]:null,
    docTop:r?r.top+observedY:null,focused:document.activeElement===link,activeTag:document.activeElement?.tagName??null,activeExactHref:state.active==='./passive-map/?inspect='+nodeId,
    linkHit:!!(link&&target&&link.contains(target)),hitTag:target?.tagName??null,
    visible:!!(r&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth),
    visibilityState:document.visibilityState,hasFocus:document.hasFocus(),
    viewport:[innerWidth,innerHeight,document.documentElement.clientWidth,document.documentElement.clientHeight,devicePixelRatio,
     v?.width??null,v?.height??null,v?.scale??null,v?.offsetLeft??null,v?.offsetTop??null],
    root:root?{tag:root.tagName,top:root.scrollTop,span:root.scrollHeight-root.clientHeight}:null};
   return {state,diagnostic};
  };
  const {state:before,diagnostic:beforeDiagnostic}=await p.evaluate(sourceState,id);
  a.equal(before.active,'./passive-map/?inspect='+id);
  const requests=[];const note=r=>{if(/\/passive-map\/planner-(?:graph|engine|loader|summary)[.]/.test(new URL(r.url()).pathname))requests.push(r.url());};
  context.on('request',note);let child;
  try{
   [child]=await Promise.all([context.waitForEvent('page'),mapLink.press('Enter')]);
   await child.waitForURL(dest);await child.bringToFront();
   const h=child.locator('#node h2');await child.locator('#node').getByRole('heading',{name:'Energy Shield',exact:true}).waitFor();
   const exact=()=>child.locator('#node > p').first().textContent();
   a.match(await exact(),new RegExp('GGG 1[.]0[.]1 tree export · Node '+id+'$'));
   a.equal(await child.locator('#node ul').first().innerText(),stat);
   a.equal(await child.locator('#node a[title="1.0.1 text export"]').getAttribute('href'),'../#passive-node-101='+id);
   a.equal(await child.locator('#view').inputValue(),mode);
   a.deepEqual(await child.evaluate(()=>[window.opener===null,document.querySelector('#map').dataset.mode,document.querySelector('#planner-identity').open]),[true,'inspect',false]);
   a.ok(!await child.locator('#planner-summary').isVisible());a.ok(!await child.locator('#planner-actions').isVisible());
   a.equal(await child.locator('#planner-summary .planner-pick').count(),0);
   await child.waitForFunction(()=>{const e=document.querySelector('#node h2'),r=e.getBoundingClientRect();return document.activeElement===e&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight+.5&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
   a.equal(await child.locator('#enable-planner').innerText(),'Enable planner');
   a.deepEqual(requests,[],'inspection does not load planner modules/data');
   a.equal(await child.evaluate(k=>localStorage.getItem(k),key),draft);
   // Reveal the canvas without recentering the camera, then hit the unique
   // exact node at its original centre using actual native pointer/touch.
   await child.locator('#planner-go-tree').press('Enter');
   const canvas=child.locator('#map'),box=await canvas.boundingBox();
   a.ok(box&&box.width>0&&box.height>0);
   const options={position:{x:box.width/2,y:box.height/2}};
   if(phone)await canvas.tap(options);else await canvas.click(options);
   a.match(await exact(),new RegExp('GGG 1[.]0[.]1 tree export · Node '+id+'$'));
   a.equal(await child.locator('#planner-summary .planner-pick').count(),0);
   a.equal(await child.evaluate(k=>localStorage.getItem(k),key),draft);
   a.deepEqual(requests,[]);
   a.equal(await child.locator('#planner-current-mode').innerText(),'Inspect only');
   await child.locator('#planner-focus').press('Enter');
   await child.keyboard.press('Shift+Tab');
   await child.waitForFunction(()=>{
    const el=document.querySelector('.tree-focus .screen .toolbar #enable-planner'),r=el?.getBoundingClientRect();
    return !!r&&el===document.activeElement&&r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   });
   a.equal(await child.locator('#planner-current-mode').innerText(),'Inspect only');
   a.deepEqual(requests,[]);a.equal(await child.evaluate(k=>localStorage.getItem(k),key),draft);
   await child.keyboard.press('Escape');
   a.equal(await child.locator('#planner-focus').getAttribute('aria-pressed'),'false');
   a.equal(await child.locator('#enable-planner').evaluate(el=>el.parentElement===document.getElementById('planner-go-tree').parentElement),true);
   await child.locator('#enable-planner').press('Enter');
   await child.locator('#planner-summary').getByText('Shadow',{exact:true}).waitFor();
   a.equal(await child.locator('#planner-summary .planner-pick').count(),16);
   a.equal(await child.evaluate(k=>localStorage.getItem(k),key),draft);
  }finally{context.off('request',note);if(child)await child.close();}
  await p.bringToFront();
  const {state:after,diagnostic:afterDiagnostic}=await p.evaluate(sourceState,id);
  a.ok(Math.abs(before.y-after.y)<=1,'Passive text source scroll after inspection tab close: '+JSON.stringify({w,nodeId:id,before:beforeDiagnostic,after:afterDiagnostic}));
  a.deepEqual({...after,y:before.y},before);
 }
}
console.log('PASS',w,'cold text detail Back/Forward, repeated link, exact view and draft preservation, reload/fresh URL');
await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
