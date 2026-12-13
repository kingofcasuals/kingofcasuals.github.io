'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE};
const base=new URL('passive-map/',process.argv[2]).href;
(async()=>{const b=await browserType.launch(options);try{
 for(const [width,height,wideStatus,focusMode] of [[320,640,false,false],[390,640,true,false],[390,640,true,true]]){
  const touch=engine!=='firefox',ctx=await b.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(new URL('/',base).href)?r.continue():r.abort());
   const p=await ctx.newPage(),q=id=>p.locator('#'+id);
   p.setDefaultTimeout(20000);
   await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
   await p.goto(base);await q('planner-class').selectOption({label:'Ranger'});await q('planner-apply').press('Enter');
   if(focusMode)await q('planner-focus').press('Enter');
   await q('query').fill('35234');await q('query').press('Enter');await q('results').locator('[data-node-id="35234"]').press('Enter');
   // A wider status line emulates the runner’s font metrics; it must not add height to the route rail.
   if(wideStatus)await p.addStyleTag({content:'#planner-map-route-status:not(:empty){min-inline-size:98px}'});
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const measure=()=>p.evaluate(()=>{
    const box=e=>{const d=e.getBoundingClientRect();return {x:d.x,y:d.y,right:d.right,bottom:d.bottom,h:d.height,w:d.width};};
    const id=x=>document.getElementById(x);
    const text=e=>{const r=document.createRange();r.selectNodeContents(e);return box(r);};
    const map=id('map'),rail=id('planner-map-route'),confirm=id('planner-map-confirm'),status=id('planner-map-route-status');
    const caption=text(status);
    return {scroll:scrollY,canvas:box(map),rail:box(rail),confirm:box(confirm),label:text(confirm),caption,
      captionHit:document.elementFromPoint(caption.x+caption.w/2,caption.y+caption.h/2)?.id,
      status:status.textContent,focus:document.activeElement.id,draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1'),
      picks:document.querySelectorAll('#planner-summary .planner-pick').length};
   });
   await q('planner-map-preview').press('Enter');await q('planner-map-confirm').waitFor();await settle();
   const before=await measure();
   await p.keyboard.press('Escape');await settle();
   const after=await measure();
   A.equal(before.status,'Preview only');A.equal(before.focus,'planner-map-confirm');
   A.equal(after.status,'');A.equal(after.focus,'planner-map-preview');
   A.equal(await q('planner-map-confirm').isVisible(),false);
   A.equal(after.scroll,before.scroll,'cancelling the preview must preserve exact document scroll: '+JSON.stringify({before,after}));
   A.equal(after.rail.h,before.rail.h);A.deepEqual(after.canvas,before.canvas);
   A.equal(after.draft,before.draft);A.equal(after.picks,before.picks);A.equal(after.picks,0);
   A.ok(before.caption.y>=before.label.bottom&&before.caption.bottom<=before.confirm.bottom&&before.caption.x>=before.confirm.x&&before.caption.right<=before.confirm.right,
    'status is fully readable below the main label inside the same button: '+JSON.stringify(before));
   A.equal(before.captionHit,'planner-map-confirm','the caption must not block the existing control');
   console.log(JSON.stringify({engine,width,height,wideStatus,focusMode,scroll:after.scroll,rail:after.rail.h,canvas:after.canvas,label:before.label,caption:before.caption,captionHit:before.captionHit}));
  }finally{await ctx.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
