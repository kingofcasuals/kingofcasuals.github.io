'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE};
const base=new URL('passive-map/',process.argv[2]).href;
(async()=>{const b=await browserType.launch(options);try{
 for(const [width,height,wideStatus,focusMode,font,pointLabel] of [
  [320,640,false,false,'Arial'],
  [320,640,false,false],[390,640,true,false],[390,640,true,true],
  [320,640,false,false,'Arial','Add route · 1 passive point'],
  [320,640,false,false,'Noto Sans','Add route · 3 passive points'],
  [320,640,false,false,'Noto Sans','Add route · 123 passive points'],
  [320,640,false,false,'DejaVu Sans','Add route · 123 passive points'],
  [320,640,false,true,'DejaVu Sans','Add route · 123 Ascendancy points'],
  [390,640,false,true,'Arial','Add route · 123 Ascendancy points']
 ]){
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
   // Arial matches the Ubuntu runner’s 320px wrap. Wider fonts and large rendered
   // point labels also stress the layout without changing the saved plan or route cost.
   if(font)await p.addStyleTag({content:'#planner-map-route{font-family:'+JSON.stringify(font)+',sans-serif}'});
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const measure=()=>p.evaluate(()=>{
    const box=e=>{const d=e.getBoundingClientRect();return {x:d.x,y:d.y,right:d.right,bottom:d.bottom,h:d.height,w:d.width};};
    const id=x=>document.getElementById(x);
    const text=e=>{const r=document.createRange();r.selectNodeContents(e);return box(r);};
    const map=id('map'),rail=id('planner-map-route'),confirm=id('planner-map-confirm'),status=id('planner-map-route-status');
    const caption=text(status),cancel=id('planner-map-cancel');
    const words=Array.from(confirm.children,text);
    return {scroll:scrollY,canvas:box(map),rail:box(rail),confirm:box(confirm),label:text(confirm),words,caption,
      cancel:box(cancel),cancelLabel:text(cancel),preview:box(id('planner-map-preview')),docWidth:document.documentElement.scrollWidth,
      captionHit:document.elementFromPoint(caption.x+caption.w/2,caption.y+caption.h/2)?.id,
      status:status.textContent,focus:document.activeElement.id,draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'),
      picks:document.querySelectorAll('#planner-summary .planner-pick').length};
   });
   await q('planner-map-preview').press('Enter');await q('planner-map-confirm').waitFor();
   if(pointLabel)await q('planner-map-confirm-cost').evaluate((label,cost)=>{label.textContent=cost;},pointLabel.slice('Add route · '.length));
   await settle();
   const expected=pointLabel||'Add route · 2 passive points';
   A.equal(await q('planner-map-route').getByRole('button',{name:expected,exact:true}).count(),1);
   A.equal((await q('planner-map-confirm').textContent()).trim(),expected);
   const before=await measure();
   await p.keyboard.press('Tab');
   const forward=await measure();
   await p.keyboard.press('Shift+Tab');
   const backward=await measure();
   A.equal(forward.focus,'planner-map-cancel');A.equal(backward.focus,'planner-map-confirm');
   for(const adjacent of [forward,backward]){
    A.equal(adjacent.scroll,before.scroll);A.deepEqual(adjacent.canvas,before.canvas);A.equal(adjacent.picks,before.picks);
   }
   await p.keyboard.press('Escape');await settle();
   const after=await measure();
   A.equal(before.status,'Preview only');A.equal(before.focus,'planner-map-confirm');
   A.equal(after.status,'');A.equal(after.focus,'planner-map-preview');
   A.equal(await q('planner-map-confirm').isVisible(),false);
   A.equal(after.scroll,before.scroll,'cancelling the preview must preserve exact document scroll: '+JSON.stringify({before,after}));
   A.equal(after.rail.h,before.rail.h);A.deepEqual(after.canvas,before.canvas);
   A.equal(before.rail.h,44);A.equal(after.preview.h,44);
   A.equal(before.confirm.y,before.cancel.y,'Confirm and Cancel must stay on one row');
   A.equal(before.confirm.h,before.cancel.h);
   A.ok([before.confirm,before.cancel].every(x=>x.h>=44&&x.w>=44));
   A.ok(before.confirm.right<before.cancel.x&&before.cancel.right<=before.rail.right&&before.docWidth===width);
   for(const [label,button] of [[before.label,before.confirm],[before.cancelLabel,before.cancel]]){
    A.ok(label.x>=button.x&&label.right<=button.right&&label.y>=button.y&&label.bottom<=button.bottom,
     'complete button label must fit: '+JSON.stringify({font,pointLabel,label,button}));
   }
   A.equal(after.draft,before.draft);A.equal(after.picks,before.picks);A.equal(after.picks,0);
   const inside=(text,box)=>text.x>=box.x&&text.right<=box.right&&text.y>=box.y&&text.bottom<=box.bottom;
   const separate=(a,b)=>a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y;
   A.equal(before.words.length,2);
   A.ok([before.caption,...before.words].every(word=>inside(word,before.confirm))&&
      before.words.every(word=>separate(word,before.caption)),
    'the complete title, cost and caption must be readable and separate inside the same button: '+JSON.stringify(before));
   A.equal(before.captionHit,'planner-map-confirm','the caption must not block the existing control');
   console.log(JSON.stringify({engine,width,height,wideStatus,focusMode,font:font||'default',pointLabel:pointLabel||'actual',scroll:after.scroll,rail:after.rail.h,canvas:after.canvas,label:before.label,words:before.words,caption:before.caption,captionHit:before.captionHit,confirm:before.confirm,cancel:before.cancel}));
  }finally{await ctx.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
