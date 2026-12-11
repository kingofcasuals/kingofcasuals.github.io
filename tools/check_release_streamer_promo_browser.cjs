const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const stamp = {
  before: '2026-12-11T17:59:59Z', start: '2026-12-11T18:00:00Z',
  eligible: '2026-12-11T19:00:00Z', last: '2026-12-26T10:58:59Z', end: '2026-12-26T10:59:00Z'
};
const setTime = async (page, date) => {
  await page.clock.setFixedTime(new Date(date));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
};
(async () => {
  const browser = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const [width, keyboardAndVideo] of [[320, false], [390, true], [1920, true]]) {
      for (const path of ['/','/passive-map/']) {
        const context = await browser.newContext({
          viewport: {width, height: 1080}, reducedMotion: keyboardAndVideo ? 'no-preference' : 'reduce'
        });
        const page = await context.newPage();
        const videos = [];
        page.on('request', req => { if (/support-a-streamer.*\.webm$/.test(req.url())) videos.push(req.url()); });
        try {
          page.setDefaultTimeout(7000);
          await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
          await setTime(page, stamp.before);
          await page.goto(new URL(path, base).href);
          const promo = page.locator('.release-streamer-promo');
          const isGuide = path === '/';
          if (!isGuide) {
            const chooser=page.getByRole('dialog',{name:'Choose your class'});
            await chooser.waitFor({timeout:20000});
            await chooser.getByRole('button',{name:'Cancel',exact:true}).click();
            await chooser.waitFor({state:'hidden'});
          }
          const hasTemplate = Boolean(await page.locator('#release-streamer-promo-template').count());
          assert.equal(await promo.count(), 0);
          if (!hasTemplate) { console.log('PASS retired promo absent', engine, width, path); continue; }
          await setTime(page, stamp.start);
          await promo.waitFor();
          const terms=promo.getByRole('link',{name:/Official GGG promo terms/});
          assert.equal(await terms.getAttribute('href'),'https://pathofexile2.com/community/post/995');
          assert.equal(await promo.locator('[data-promo-start]').isVisible(), true);
          assert.match(await promo.locator('[data-promo-start]').innerText(),/1 p\.m\. Central.*Earlier subscriptions do not count/);
          const expectedParent = isGuide && width === 1920 ? 'sidebar' : '';
          assert.equal(await promo.evaluate(node=>node.parentElement.id), expectedParent);
          if(expectedParent) assert.equal(await promo.evaluate(node=>node===node.parentElement.lastElementChild),true);
          const media=promo.locator(keyboardAndVideo?'video':'img');
          await promo.scrollIntoViewIfNeeded();
          await media.waitFor();
          const style=await promo.evaluate(node=>({bg:getComputedStyle(node).backgroundColor,border:getComputedStyle(node).borderTopWidth,position:getComputedStyle(node).position}));
          assert.deepEqual(style,{bg:'rgba(0, 0, 0, 0)',border:'0px',position:'static'});
          const r=await media.boundingBox();
          assert.ok(r.width >= (expectedParent?240:width===320?255:320) && Math.abs(r.height/r.width-.75)<.02,JSON.stringify(r));
          assert.ok(r.x>=0&&r.x+r.width<=width);
          if (keyboardAndVideo) {
            await page.waitForFunction(()=>{const v=document.querySelector('.release-streamer-promo video');return v?.currentTime>0.05&&!v.paused;});
            const toggle=promo.getByRole('button',{name:'Pause animation',exact:true});
            await toggle.press('Space');
            await promo.getByRole('button',{name:'Play animation',exact:true}).waitFor();
            assert.equal(await media.evaluate(v=>v.paused),true);
          } else {
            await page.waitForFunction(()=>{const img=document.querySelector('.release-streamer-promo img');return img?.complete&&img.naturalWidth>0;});
            assert.equal(await promo.locator('video,button:not([hidden])').count(),0);
            assert.equal(videos.length,0);
          }
          await setTime(page,stamp.eligible);
          await promo.locator('[data-promo-start]').waitFor({state:'hidden'});
          await page.evaluate(()=>{window.__promoRef=document.querySelector('.release-streamer-promo');window.__artRef=window.__promoRef?.querySelector('video,img');});
          const downloads=videos.length;
          const sameNodes=()=>page.evaluate(()=>window.__promoRef===document.querySelector('.release-streamer-promo')&&window.__artRef===window.__promoRef.querySelector('video,img')&&document.querySelectorAll('#release-streamer-promo-title').length===1);
          if (isGuide) {
            for (const route of ['overview','p100','archive','classes','tips','analytics','search-roadmap','media']) {
              await page.evaluate(route => { location.hash='page='+route; }, route);
              await page.locator('#page-'+route+'.active').waitFor();
              assert.equal(await sameNodes(),true,route);
            }
            if(width===1920){
              const play=promo.getByRole('button',{name:'Play animation',exact:true});
              await play.focus();
              await page.setViewportSize({width:390,height:844});
              await page.waitForFunction(()=>document.querySelector('.release-streamer-promo').parentElement!==document.querySelector('#sidebar'));
              await page.waitForFunction(()=>document.activeElement?.classList.contains('release-streamer-promo-toggle'));
              assert.equal(await sameNodes(),true);
              await page.setViewportSize({width:1920,height:1080});
              await page.waitForFunction(()=>document.querySelector('#sidebar > .release-streamer-promo'));
              assert.equal(await sameNodes(),true);
              assert.equal(await media.evaluate(v=>v.paused),true);
              assert.equal(await play.evaluate(el=>el===document.activeElement),true);
            }
            if(width!==1920) {
              const pages=page.locator('#mobile-pages-toggle');
              await pages.press('Enter');
              await page.waitForFunction(()=>document.activeElement?.matches('#sidebar .nav-link.active'));
              await page.locator('#sidebar .nav-link.active').press('Escape');
              await page.waitForFunction(()=>document.activeElement?.id==='mobile-pages-toggle');
            }
          } else if(width===390) {
            await page.setViewportSize({width:840,height:390});
            assert.equal(await sameNodes(),true);
            assert.equal(await media.evaluate(v=>v.paused),true);
          }
          assert.equal(videos.length,downloads,'resize and navigation must not request another WebM');
          if (keyboardAndVideo){
            await promo.getByRole('button',{name:'Play animation',exact:true}).click();
            await page.waitForFunction(()=>!document.querySelector('.release-streamer-promo video')?.paused);
          }
          await setTime(page,stamp.last);
          assert.equal(await promo.count(),1);
          await terms.focus();
          await setTime(page,stamp.end);
          await promo.waitFor({state:'detached'});
          assert.equal(await promo.count(),0);
          if(expectedParent){
            const nav=page.locator('#sidebar .nav-link.active');
            assert.equal(await nav.evaluate(el=>el===document.activeElement),true);
            const rect=await nav.boundingBox();
            assert.ok(rect.y>=0 && rect.y+rect.height<=1080,JSON.stringify(rect));
          }
          console.log('PASS',engine,width,path,'unframed placement, terms, motion/controls, single node, expiry');
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
