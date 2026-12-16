const e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const h='history-upcoming-11223',origins=[['','overview','#'+h],['#page=tips','tips','#'+h],['#'+h,'p100','#hotfix-100b-3-title']];
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920])for(const [path,page,hash] of origins){
  const p=await b.newPage({viewport:{width,height:width===320?568:width===390?844:1080},reducedMotion:'no-preference',isMobile:width<400&&e!=='firefox',hasTouch:width<400});
  p.setDefaultTimeout(8000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const selector='#page-'+page+'.active a[href="'+hash+'"]';
  await p.goto(base+path,{waitUntil:'domcontentloaded'});
  const a=p.locator(selector).first();await a.waitFor();
  await a.evaluate(n=>{n.scrollIntoView({block:'center',behavior:'instant'});n.focus({preventScroll:true});});
  const snapshot=()=>p.evaluate(s=>{
   const a=document.querySelector(s),r=a?.getBoundingClientRect();
   return {y:Math.round(scrollY),targetY:r?Math.round(r.top):null,actual:document.activeElement?.id||document.activeElement?.tagName,origin:document.activeElement===a};
  },selector);
  const stable=()=>p.evaluate(()=>new Promise(done=>{let count=0,last=null;const tick=()=>{const current=Math.round(scrollY);count=current===last?count+1:0;last=current;if(count>=12)done();else requestAnimationFrame(tick)};tick()}));
  await stable();const before=await snapshot();
  await p.keyboard.press('Enter');
  await p.waitForFunction(hash=>location.hash===hash&&document.activeElement?.id===hash.slice(1),hash);
  await stable();
  await p.keyboard.press('Alt+ArrowLeft');
  try{await p.waitForFunction(path=>location.hash===path,path, {timeout:850});}
  catch{await p.goBack();}
  await a.waitFor();await stable();
  const after=await snapshot();
  if(!after.origin||Math.abs(after.y-before.y)>2)throw Error(JSON.stringify({e,width,page,before,after,marker:await p.evaluate(()=>history.state)})); await p.goForward();await p.waitForFunction(hash=>location.hash===hash&&document.activeElement?.id===hash.slice(1),hash);await p.goBack();await a.waitFor();await stable(); const reopened=await snapshot();if(!reopened.origin||Math.abs(reopened.y-before.y)>2)throw Error(JSON.stringify({e,width,page,before,reopened}));
  console.log(JSON.stringify({e,width,page,before,after,delta:after.y-before.y}));
  await p.close();
 }}finally{await b.close()}
})().catch(x=>{console.error(x);process.exitCode=1});
