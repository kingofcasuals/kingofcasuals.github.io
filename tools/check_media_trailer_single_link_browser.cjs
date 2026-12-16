'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const trailer='https://www.youtube.com/watch?v=NpK-q2hoazc',announcement='https://pathofexile2.com/news/1488';
const image='https://i.ytimg.com/vi/NpK-q2hoazc/hqdefault.jpg';
const sample=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X+8S8AAAAASUVORK5CYII=','base64');
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,568]){
  for(const loaded of [true,false]){
   const ctx=await b.newContext({viewport:{width,height:width===568?320:640},hasTouch:true,isMobile:engine!=='firefox',reducedMotion:'reduce'});
   const p=await ctx.newPage();
   await ctx.route('**/*',r=>{
    const url=r.request().url();
    if(url===image)return loaded?r.fulfill({status:200,contentType:'image/png',body:sample}):r.abort();
    if(url===trailer||url===announcement)return r.fulfill({status:200,contentType:'text/html',body:'<title>Offline test destination</title>'});
    return url.startsWith(base)?r.continue():r.abort();
   });
   await p.goto(base+'#page=media');
   await p.evaluate(()=>document.documentElement.style.fontSize='200%');
   const card=p.locator('#page-media.active #media-full-release-trailer');
   await card.waitFor();
   const coverage=await p.locator('#page-media.active .media-card').evaluateAll(cards=>cards.flatMap(card=>{
    const headline=card.querySelector('a.media-title-link[href^="https://www.youtube.com/watch?v="]');
    if(!headline)return [];
    return [[headline.matches('.media-unified-video'),[...card.querySelectorAll('a')].filter(a=>a.href===headline.href).length,
      !!headline.querySelector('.media-img-link[aria-hidden="true"] img'),headline.target,headline.querySelector('.media-video-title')?.textContent.length>0]];
   }));
   a.equal(coverage.length,27);
   for(const result of coverage)a.deepEqual(result,[true,1,true,'_blank',true]);
   const link=card.getByRole('link',{name:/Path of Exile 2 Full Release Trailer/});
   const official=card.getByRole('link',{name:/Official GGG announcement/});
   a.equal(await link.count(),1);
   a.equal(await card.locator('a[href="'+trailer+'"]').count(),1);
   a.equal(await official.getAttribute('href'),announcement);
   const media=card.locator('..');
   await media.focus();await p.keyboard.press('Tab');
   a.ok(await link.evaluate(el=>el===document.activeElement));
   await p.keyboard.press('Tab');
   a.ok(await official.evaluate(el=>el===document.activeElement));
   const thumb=link.locator('.media-img-link'),caption=link.locator('.media-video-title');
   for(const target of [thumb,caption]){
    const popupPromise=p.waitForEvent('popup');
    await target.tap();
    const popup=await popupPromise;
    await popup.waitForURL(trailer);
    await popup.close();
   }
   const footer=p.waitForEvent('popup');
   await official.tap();
   const news=await footer;
   await news.waitForURL(announcement);await news.close();
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,loaded?'art loaded':'art denied','one trailer link, two hit areas and independent news source');
   await ctx.close();
  }
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
