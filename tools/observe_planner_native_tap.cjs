'use strict';
// Diagnostic only: preserve real browser gestures, assertions and timings.
async function observePlannerNativeTap(page){
 await page.addInitScript(()=>{
  const trace=[];
  Object.defineProperty(window,'__plannerNativeTapTrace',{value:trace});
  for(const type of ['pointerdown','pointerup','click','pointercancel']){
   document.addEventListener(type,event=>{
    if(!event.isTrusted)return;
    trace.push({type,target:event.target?.id||event.target?.tagName,detail:event.detail,
     pointerType:event.pointerType??null,x:event.clientX,y:event.clientY,
     heading:document.querySelector('#node h2')?.textContent,
     status:document.getElementById('planner-action-status')?.textContent,
     picks:document.querySelectorAll('#planner-summary .planner-pick').length});
    if(trace.length>24)trace.shift();
   },{capture:true,passive:true});
  }
 });
}
async function reportPlannerNativeTap(page,measured){
 try{
  console.error('Native planner gesture measurement',JSON.stringify(measured));
  console.error('Native planner gesture failure evidence',JSON.stringify(await page.evaluate(()=>({
   trace:window.__plannerNativeTapTrace??[],
   active:document.activeElement?.id,scrollY,
   map:document.getElementById('map')?.getBoundingClientRect().toJSON(),
   heading:document.querySelector('#node h2')?.textContent,
   status:document.getElementById('planner-action-status')?.textContent,
   picks:document.querySelectorAll('#planner-summary .planner-pick').length,
   script:[...document.querySelectorAll('script[type=module]')].map(s=>s.src)
  }))));
 }catch(error){console.error('Native planner gesture diagnostic unavailable',String(error));}
}
module.exports={observePlannerNativeTap,reportPlannerNativeTap};
