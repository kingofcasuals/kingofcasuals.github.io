const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const stamp = {
  before: '2026-12-11T17:59:59Z', start: '2026-12-11T18:00:00Z',
  eligible: '2026-12-11T19:00:00Z', last: '2026-12-26T10:58:59Z', end: '2026-12-26T10:59:00Z', after: '2026-12-26T10:59:01Z'
};
const setTime = async (page, date) => {
  await page.clock.setFixedTime(new Date(date));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
};
(async () => {
  const browser = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const [width, keyboardAndVideo] of [[320, false], [390, true], [1920, true]]) {
      for (const path of ['/','/passive-map/','/passive-map/preview-1.0.0.html']) {
        const context = await browser.newContext({
          viewport: {width, height: 1080}, reducedMotion: keyboardAndVideo ? 'no-preference' : 'reduce'
        });
        const page = await context.newPage();
        const promoRequests = [];
        page.on('request', req => { if (/\/assets\/promos\/support-a-streamer\.[0-9a-f]{64}\.(?:png|webm)$/.test(new URL(req.url()).pathname)) promoRequests.push(req.url()); });
        try {
          page.setDefaultTimeout(7000);
          await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
          await setTime(page, stamp.before);
          await page.goto(new URL(path, base).href);
          const promo = page.locator('#release-streamer-promo-template,.release-streamer-promo');
          const isGuide = path === '/';
          if (!isGuide) {
            const chooser=page.getByRole('dialog',{name:'Choose your class'});
            await chooser.waitFor({timeout:20000});
            await chooser.getByRole('button',{name:'Cancel',exact:true}).click();
            await chooser.waitFor({state:'hidden'});
          }
          const absent = async label => {
            assert.equal(await promo.count(),0,label+' no paid promo template or card');
            assert.deepEqual(promoRequests,[],label+' no paid poster or WebM request');
          };
          await absent('before display');
          await setTime(page,stamp.start);await absent('display start');
          await setTime(page,stamp.eligible);await absent('eligibility start');
          if (isGuide) {
            for (const route of ['overview','p100','archive','classes','tips','analytics','search-roadmap','media']) {
              await page.evaluate(route => { location.hash='page='+route; }, route);
              await page.locator('#page-'+route+'.active').waitFor();
              await absent(route);
            }
            if(width===1920){
              await page.setViewportSize({width:390,height:844});await absent('desktop to mobile');
              await page.setViewportSize({width:1920,height:1080});await absent('mobile to desktop');
            }
            if(width!==1920) {
              const pages=page.locator('#mobile-pages-toggle');
              await pages.press('Enter');
              await page.waitForFunction(()=>document.activeElement?.matches('#sidebar .nav-link.active'));
              await page.locator('#sidebar .nav-link.active').press('Escape');
              await page.waitForFunction(()=>document.activeElement?.id==='mobile-pages-toggle');
              await absent('mobile Pages keyboard');
            }
          } else if(width===390) {
            await page.setViewportSize({width:840,height:390});await absent('planner landscape');
          }
          await setTime(page,stamp.last);await absent('last second');
          await setTime(page,stamp.end);await absent('cutoff');
          await setTime(page,stamp.after);await absent('after cutoff');
          await page.reload();
          if(isGuide)await page.locator('#page-media.active').waitFor();
          else{
            const chooser=page.getByRole('dialog',{name:'Choose your class'});
            await chooser.waitFor({timeout:20000});
            await chooser.getByRole('button',{name:'Cancel',exact:true}).click();
            await chooser.waitFor({state:'hidden'});
          }
          await absent('reload after cutoff');
          console.log('PASS',engine,width,path,'paid promo permanently absent across historical clocks, routes and reload; no assets');
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
