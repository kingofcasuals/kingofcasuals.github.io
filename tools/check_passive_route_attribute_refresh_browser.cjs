'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('passive-map/',process.argv[2]).href;
(async()=>{const b=await browserType.launch({executablePath});try{
 for(const [width,height] of [[320,568],[390,844],[1280,850]]){
  const phone=width<670,touch=phone&&engine!=='firefox';
  const ctx=await b.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(new URL('/',base).href)?r.continue():r.abort());
   const p=await ctx.newPage(),q=id=>p.locator('#'+id),errors=[];
   p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.copiedPlan=s;}}}));
   const tapVisible=async el=>{
    const pt=await el.evaluate(n=>{
     const d=n.getBoundingClientRect(),x=d.x+d.width/2,y=d.y+d.height/2;
     return {x,y,hit:n.contains(document.elementFromPoint(x,y)),top:d.top,bottom:d.bottom};
    });
    A.ok(pt.hit&&pt.top>=0&&pt.bottom<=height,JSON.stringify(pt));
    if(touch)await p.touchscreen.tap(pt.x,pt.y);else await p.mouse.click(pt.x,pt.y);
   };
   const selected=()=>q('node').locator('.planner-attribute-choice');
   const choices=()=>q('node').locator('[data-attribute-pick]').evaluateAll(es=>es.map(e=>[e.dataset.attributePick,e.getAttribute('aria-pressed')]));
   const picked=()=>q('planner-summary').locator('[data-planner-focus^="node:"]').evaluateAll(es=>es.map(e=>e.dataset.plannerFocus.slice(5)).sort());
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.goto(base);await q('planner-identity').waitFor();
   await q('planner-class').selectOption('4');
   if(touch)await q('planner-apply').tap();else await q('planner-apply').click();
   await q('query').fill('17248');await q('query').press('Enter');
   await q('results').locator('[data-node-id="17248"]').press('Enter');
   A.equal(await selected().getAttribute('data-attribute'),'');
   A.deepEqual(await picked(),[]);
   if(phone){
    await q('map').evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await settle();
    await tapVisible(q('map'));await q('planner-map-confirm').waitFor();await settle();
   }else await q('planner-preview-route').press('Enter');
   const confirm=q(phone?'planner-map-confirm':'planner-confirm-route');
   A.match(await confirm.innerText(),/Add route · 3 passive points/);
   const position=await p.evaluate(()=>scrollY);
   if(phone)await tapVisible(confirm);else await confirm.press('Enter');
   await settle();
   A.deepEqual(await picked(),['10364','17248','55342']);
   A.match(await q('planner-action-status').innerText(),/Added 3 connected passives/);
   A.equal(await p.evaluate(()=>document.activeElement.id||document.activeElement.tagName),phone?'map':'H2');
   if(phone)A.ok(Math.abs(await p.evaluate(()=>scrollY)-position)<=2,'adding a route cannot scroll the map away');
   const caption=await selected().innerText(), pressed=await choices(), attr=await selected().getAttribute('data-attribute');
   const status=await q('planner-allocate').innerText();
   await q('planner-copy-build').press('Enter');
   const url=await p.evaluate(()=>window.copiedPlan), encoded=JSON.parse(Buffer.from(new URL(url).hash.split('.')[2],'base64url').toString());
   A.deepEqual(encoded[4],[['17248','s'],['55342','s']],'allocation and build link already agree on +5 Strength at each attribute');
   A.equal(attr,'s','selected Attribute must reflect the committed route; caption='+caption+', action='+status);
   A.equal(caption,'Selected: Strength');
   A.deepEqual(pressed,[['s','true'],['d','false'],['i','false']]);
   A.equal(status,'Change to Dexterity');
   const pick=q('node').locator('[data-attribute-pick="d"]');
   if(touch)await pick.tap();else await pick.press('Enter');
   A.equal(await selected().innerText(),'Selected: Dexterity');
   A.deepEqual(await picked(),['10364','17248','55342']);
   A.deepEqual(errors,[]);
   console.log('PASS',engine,width,phone?'near-map':'details-panel','route: 3 points, Strength caption/pressed/status/share agree; focus preserved; direct Dexterity choice works');
  }finally{await ctx.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
