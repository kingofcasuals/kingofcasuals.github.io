const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const destination = '#item=base%3Avaal-crest-shield%3Aregular';
(async () => {
  const ui = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const width of [390, 1440]) {
      for (const userMoves of [false, true]) {
        const page = await ui.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
        try {
          await page.addInitScript(({ destination, userMoves }) => {
            const native = Element.prototype.scrollIntoView;
            window.filterBackReveals = 0;
            window.lateFilterScroll = false;
            Element.prototype.scrollIntoView = function(options) {
              const result = native.call(this, options);
              if (location.hash === '#filter-records' && this.getAttribute('href') === destination &&
                  this === document.activeElement && options?.behavior === 'instant') {
                window.filterBackReveals++;
                if (window.filterBackReveals === 1 && !userMoves) {
                  // Replay the observed native scroll restore after the app
                  // already put the exact link into view, without changing focus.
                  requestAnimationFrame(() => requestAnimationFrame(() => {
                    window.scrollTo({ top: 0, behavior: 'instant' });
                    window.lateFilterScroll = true;
                  }));
                }
              }
              return result;
            };
          }, { destination, userMoves });
          await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
          await page.goto(base + '#filter-records');
          const rows = page.locator('[data-filter-records] ul > li');
          await rows.first().waitFor();
          await page.locator('[data-filter-more]').press('Enter');
          await rows.nth(69).waitFor();
          const origin = rows.nth(45).getByRole('link');
          assert.equal(await origin.getAttribute('href'), destination);
          await origin.press('Enter');
          await page.getByRole('textbox', { name: 'Search item catalogue' }).waitFor();
          await page.goBack();
          await rows.nth(69).waitFor();
          assert.equal(await origin.getAttribute('href'), destination);
          if (userMoves) {
            await page.waitForFunction(() => window.filterBackReveals === 1 && scrollY > 0);
            // A real input moves the same focused link offscreen; do not yank it back.
            await page.mouse.move(width / 2, 250);
            await page.mouse.wheel(0, -7000);
            await page.waitForFunction(() => scrollY < 100 && window.filterBackReveals === 1);
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
            assert.equal(await page.evaluate(() => window.filterBackReveals), 1);
            assert.equal(await origin.evaluate(node => node === document.activeElement), true);
          } else {
            await page.waitForFunction(() => window.lateFilterScroll && window.filterBackReveals === 2);
            await page.waitForFunction(node => {
              const box = node.getBoundingClientRect();
              return node === document.activeElement && box.top >= 0 && box.bottom <= innerHeight;
            }, await origin.elementHandle());
          }
          console.log('PASS', engine, width, userMoves ? 'new wheel intent is not overridden' : 'late restore corrected with exact link focused');
        } finally {
          await page.close();
        }
      }
    }
  } finally {
    await ui.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
