'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
if(!process.argv[2])throw Error('Usage: node tools/check_search_historical_back_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;

function position(target,{afterBack=false}={}){
 return target.evaluate(async (el,afterBack)=>{
  let stable=0,last;
  // Firefox can finish its native animation after the app has restored focus.
  // Sample through the entire window after Back, not only the first good frame.
  for(let i=0;i<75;i++){
   await new Promise(requestAnimationFrame);
   const r=el.getBoundingClientRect();
   const header=Math.max(0,...Array.from(document.querySelectorAll('.top-chrome,.mobile-bar'))
    .filter(h=>h.offsetHeight&&getComputedStyle(h).position==='sticky')
    .map(h=>h.getBoundingClientRect().bottom));
   const now={scroll:scrollY,top:r.top,bottom:r.bottom,header,height:innerHeight,focus:el===document.activeElement,
    hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
   stable=JSON.stringify(last)===JSON.stringify(now)?stable+1:0;
   if(!afterBack&&stable>=5)return now;
   last=now;
  }
  if(stable>=5)return last;
  throw Error('Unsettled Search position '+JSON.stringify(last));
 },afterBack);
}
const visible=s=>s.hit&&s.top>=s.header-1&&s.bottom<=s.height+1;
async function clickVisible(target){
 await target.waitFor();
 let s=await position(target);
 // Scroll in visible increments to let deferred rows acquire their real heights.
 for(let i=0;i<10&&!visible(s);i++){
  await target.evaluate(el=>{
   const r=el.getBoundingClientRect(),dy=(r.top+r.bottom-innerHeight)/2;
   window.scrollBy({top:Math.max(-innerHeight*.65,Math.min(innerHeight*.65,dy)),behavior:'instant'});
  });
  s=await position(target);
 }
 assert(visible(s),'Cannot activate Search control '+JSON.stringify(s));
 await target.click();
 return s;
}

async function check(browser,width,height,reducedMotion){
 const p=await browser.newPage({viewport:{width,height},isMobile:false,hasTouch:false,deviceScaleFactor:1,reducedMotion});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(12000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global');
 const category=search.locator('#cat-global'),source=search.locator('#source-global');
 const query='0.1.0e Withering Touch';
 try{
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('#page-overview.active').waitFor();
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),
   reducedMotion==='reduce'?'auto':'smooth','outside Search reduced-motion preference or smooth scrolling changed');
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  await category.selectOption('Support Gems');
  await source.selectOption('NUMERIC');
  await q.fill(query);
  const row=search.locator('#container-global .entry-row[data-eid="p010e-sup-withering-touch"]');
  const opener=row.locator('.toggle-label');
  const before=await clickVisible(opener);
  const numbers=row.locator('details[data-gem-version="0.1.0e"]');
  await clickVisible(numbers.locator(':scope > summary'));
  await numbers.locator('table').first().waitFor();
  await p.goBack();
  await row.locator('.toggle-label:focus').waitFor();
  const after=await position(opener,{afterBack:true});
  assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
  assert.deepEqual(await Promise.all([q.inputValue(),category.inputValue(),source.inputValue()]),[query,'Support Gems','NUMERIC']);
  assert(after.focus&&visible(after),'Back left the result outside the viewport '+JSON.stringify({before,after}));
  assert(Math.abs(after.scroll-before.scroll)<=1&&Math.abs(after.top-before.top)<=1,
   'Back did not restore the result position '+JSON.stringify({before,after}));
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width+'×'+height,reducedMotion,JSON.stringify({scroll:after.scroll,top:after.top}));
 }finally{await p.close();}
}
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const [width,height] of [[390,844],[1280,932]])for(const motion of ['no-preference','reduce'])await check(b,width,height,motion);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
