const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{let b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const width of [390,1440]){const p=await b.newPage({viewport:{width,height:840},reducedMotion:width===390?'reduce':'no-preference'});let guideTemplate;for(const path of ['/','/passive-map/']){
 await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));await p.goto(new URL(path,process.argv[2]).href);const promo=p.locator('.release-streamer-promo');const hasTemplate=Boolean(await p.locator('#release-streamer-promo-template').count());
  if(path==='/')guideTemplate=hasTemplate;else a.equal(hasTemplate,guideTemplate);
  a.equal(await promo.count(),0);if(!hasTemplate){console.log('PASS retired promo absent',width,path);continue;}
 await p.clock.setFixedTime(new Date('2026-12-11T18:00:00Z'));await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await promo.waitFor();
 const starts=promo.locator('[data-promo-start]');await starts.waitFor();a.match(await starts.innerText(),/1 p\.m\. Central.*Earlier subscriptions do not count/);await promo.scrollIntoViewIfNeeded();const med=promo.locator(width===390?'img':'video');await med.waitFor();a.equal(await med.evaluate(x=>getComputedStyle(x.closest('.release-streamer-promo')).position),'static');
 const mediaBox=await med.boundingBox();a.ok(mediaBox.width>=(width===390?320:390),JSON.stringify(mediaBox));a.ok(Math.abs(mediaBox.height/mediaBox.width-.75)<.02);a.equal(await promo.getByText(/Corruption Harvester Pet:/).count(),0);a.ok(await promo.getByRole('link',{name:/Official GGG promo terms/}).isVisible());
 const r=await promo.boundingBox();a.ok(r.x>=0&&r.x+r.width<=width);a.equal(await promo.count(),1);
 if(path==='/')for(const route of ['overview','p100','archive','classes','tips','analytics','search-roadmap','media']){
   const body=await p.evaluate(route=>{location.hash='page='+route;return document.querySelector('main')?.id},route);
   await p.locator('#page-'+route+'.active').waitFor();a.equal(await promo.count(),1,route);
 }
 a.ok(await starts.isVisible());
 await p.clock.setFixedTime(new Date('2026-12-11T19:00:00Z'));await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await starts.waitFor({state:'hidden'});a.equal(await promo.count(),1);
 await p.clock.setFixedTime(new Date('2026-12-26T10:59:00Z'));await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await promo.waitFor({state:'detached'});a.equal(await promo.count(),0);
 console.log('PASS',width,path);
}await p.close()}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
