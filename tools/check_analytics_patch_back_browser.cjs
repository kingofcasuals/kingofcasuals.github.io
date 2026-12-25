'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const kind=process.env.GUIDE_BROWSER||'chromium',origin=new URL('/',process.argv[2]).href;
// Observe only; never intercept input, change focus/scroll, or retry a failed action.
function installAnalyticsPatchTrace(){
 const ring=[],limit=96;
 const add=value=>{ring.push({ms:Math.round(performance.now()),...value});if(ring.length>limit)ring.shift();};
 const node=el=>el instanceof Element?{tag:el.tagName,id:el.id||null,class:el.getAttribute('class'),patch:el.getAttribute('data-patch-plot'),href:el.getAttribute('href')}:null;
 const box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
 const chartState=()=>{
  const chart=document.querySelector('#page-analytics #chart-volatility');
  const link=chart?.querySelector('.patch-plot-open'),popup=chart?.querySelector('.patch-plot-popup');
  const rect=box(link),hit=rect&&rect[2]>0&&rect[3]>0?document.elementFromPoint(rect[0]+rect[2]/2,rect[1]+rect[3]/2):null;
  return {hash:location.hash,page:document.querySelector('.page-view.active')?.id||null,
   y:scrollY,viewport:[innerWidth,innerHeight],visual:[window.visualViewport?.width,window.visualViewport?.height],
   focus:node(document.activeElement),link:node(link),linkHidden:link?.hidden??null,popupHidden:popup?.hidden??null,
   pinned:[...(chart?.querySelectorAll('.patch-plot-hit[aria-pressed="true"]')||[])].map(x=>x.dataset.patchPlot),
   active:[...(chart?.querySelectorAll('.patch-plot-hit.active')||[])].map(x=>x.dataset.patchPlot),
   rect,hit:node(hit),hitOwnsLink:!!(link&&hit&&link.contains(hit)),returnMarker:document.documentElement?.dataset.analyticsPatchReturn??null,
   origin:history.state?.analyticsPatchOrigin??null};
 };
 const eventRecord=(phase,e)=>{
  const target=e.target instanceof Element?e.target:null;
  if(['pointermove','pointerenter','pointerleave'].includes(e.type)&&!target?.closest('#chart-volatility')&&!document.activeElement?.closest?.('#chart-volatility'))return;
  // Coordinates are read from the actual event, not a synthesized hit test.
  add({type:e.type,phase,trusted:e.isTrusted,defaultPrevented:e.defaultPrevented,
   target:node(target),related:node(e.relatedTarget),current:node(e.currentTarget),
   x:e.clientX??null,y:e.clientY??null,button:e.button??null,detail:e.detail??null,
   pointerType:e.pointerType??null,key:e.key??null,
   oldURL:e.oldURL??null,newURL:e.newURL??null,chart:chartState()});
 };
 for(const type of ['keydown','keyup','pointermove','pointerenter','pointerleave','pointerdown','pointerup','click','focusin','focusout','hashchange','popstate']){
  window.addEventListener(type,e=>eventRecord('capture',e),{capture:true,passive:true});
  window.addEventListener(type,e=>eventRecord('bubble',e),{passive:true});
 }
 window.addEventListener('error',e=>add({type:'error',message:e.message,source:e.filename,line:e.lineno}),{passive:true});
 window.addEventListener('unhandledrejection',e=>add({type:'unhandledrejection',message:String(e.reason)}),{passive:true});
 window.__kocAnalyticsPatchTrace=()=>({current:chartState(),events:ring.slice()});
}
async function run(name,exe){let b=await pw[name].launch({executablePath:exe});try{for(let width of [320,390,1920]){let p=await b.newPage({viewport:{width,height:width===320?568:900}});p.setDefaultTimeout(12000);const messages=[];const log=(type,text)=>{messages.push({type,text:String(text).slice(0,800)});if(messages.length>24)messages.shift();};p.on('pageerror',e=>log('pageerror',String(e)));p.on('console',msg=>{if(['error','warning'].includes(msg.type()))log(msg.type(),msg.text());});await p.addInitScript(installAnalyticsPatchTrace);try{await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());await p.goto(origin+'#page=analytics');let bar=p.locator('.patch-plot-hit[data-patch-plot="1.0.0"]'),a=p.locator('.patch-plot-open');await bar.press('Enter');await a.press('Enter');await p.waitForURL('**/#patch=1.0.0');assert.equal(await p.evaluate(()=>document.documentElement.dataset.analyticsPatchReturn),'#patch=1.0.0');await p.goBack();await bar.waitFor();if(width===1920)await a.evaluate(e=>new Promise(resolve=>setTimeout(()=>{const r=e.getBoundingClientRect();window.scrollBy({top:r.bottom-innerHeight-25,behavior:'instant'});resolve();},330)));await p.evaluate(async()=>{const start=performance.now();while(performance.now()-start<820)await new Promise(requestAnimationFrame);});assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute('data-analytics-patch-return')),false);let result=await a.evaluate(e=>{let r=e.getBoundingClientRect();return [e===document.activeElement,r.top,r.bottom,innerHeight,JSON.stringify(history.state)]});assert.ok(result[0]&&result[1]>=0&&result[2]<=result[3],JSON.stringify([name,width,result]));await p.keyboard.press('Tab');assert.notEqual(await a.evaluate(e=>e===document.activeElement),true);await bar.press('Escape');await bar.press('Enter');await a.click();await p.waitForURL('**/#patch=1.0.0');await p.goBack();await bar.waitFor();assert.equal(await p.evaluate(()=>history.state?.analyticsPatchOrigin),undefined);console.log('PASS',name,width);await p.close()}catch(error){let trace;try{trace=await p.evaluate(()=>window.__kocAnalyticsPatchTrace?.()??null)}catch(e){trace={diagnosticError:String(e)}}console.error('ANALYTICS_PATCH_BACK_FAILURE '+JSON.stringify({engine:name,width,error:String(error),trace,messages}));throw error}}}finally{await b.close()}}
run(kind,process.env.GUIDE_BROWSER_EXECUTABLE).catch(e=>{console.error(e);process.exitCode=1});
