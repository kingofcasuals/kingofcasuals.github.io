'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const query='1.0.0 Feeding Frenzy II';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,844],[568,320],[667,375],[1920,1080]]){
  const touch=width<1000;
  const ctx=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base);
  const overview=p.locator('#page-overview.active'),input=overview.locator('#home-build-query');
  const submit=overview.locator('#home-build-search button[type=submit]');
  await input.waitFor();
  const size=await input.evaluate(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height}));
  const btnHeight=await submit.evaluate(x=>x.getBoundingClientRect().height);
  if(touch){
   a.ok(size.font>=16&&size.height>=44&&btnHeight>=44,JSON.stringify({engine,width,size,btnHeight}));
   await input.tap();
   a.ok(await input.evaluate(x=>x===document.activeElement));
  }else a.ok(size.font<16,'desktop retains compact input type size');
  await input.fill(query);
  if(touch)await submit.tap();else await input.press('Enter');
  await p.waitForURL(base+'#page=search-roadmap');
  const search=p.locator('#page-search-roadmap.active #search-global');
  await search.waitFor();
  a.equal(await search.inputValue(),query);
  await p.locator('#container-global [data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
  await p.goBack();await input.waitFor();
  await p.waitForFunction(()=>document.activeElement?.id==='home-build-query');
  a.equal(await input.inputValue(),query);
  await p.evaluate(()=>document.documentElement.style.zoom='2');
  a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await overview.getByRole('heading',{name:'What should I play?'}).waitFor();
  await overview.getByRole('heading',{name:'What changed for my build?'}).waitFor();
  console.log('PASS',engine,width,'Home search controls, exact submit/Back and 200% page reflow');
  await ctx.close();
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
