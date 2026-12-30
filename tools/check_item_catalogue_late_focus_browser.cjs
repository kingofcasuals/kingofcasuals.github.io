const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;

(async () => {
  const browser = await browserType.launch({
    executablePath: process.env.GUIDE_BROWSER_EXECUTABLE || (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined)
  });
  try {
    for (const width of [390, 1920]) {
      const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
      let releaseRetry;
      const retryReady = new Promise(resolve => { releaseRetry = resolve; });
      let attempts = 0;
      try {
        await page.addInitScript(() => {
          const raf = window.requestAnimationFrame.bind(window);
          window.catalogueFrames = [];
          window.holdCatalogueFocus = false;
          // Delay specifically the catalogue navigation handoff to reproduce the
          // WebKit ordering. Other animations and ordinary pointer input stay real.
          window.requestAnimationFrame = callback => {
            if (window.holdCatalogueFocus && callback.toString().includes('focusRow(focusId)')) {
              window.catalogueFrames.push(callback);
              return 0;
            }
            return raf(callback);
          };
          window.releaseCatalogueFocus = () => {
            window.holdCatalogueFocus = false;
            return new Promise(resolve => raf(time => {
              for (const frame of window.catalogueFrames.splice(0)) frame(time);
              resolve();
            }));
          };
        });
        await page.route('**/*', async route => {
          const url = route.request().url();
          if (!url.startsWith(base)) return route.abort();
          if (url.startsWith(base + 'data/item-catalogue/unique--beetlebite--regular.')) {
            if (++attempts === 1) return route.fulfill({ status: 503, body: 'Test detail interruption' });
            await retryReady;
          }
          return route.continue();
        });
        await page.goto(base + '#items');
        const search = page.getByRole('combobox', { name: 'Search item catalogue', exact: true });
        const outer = page.getByRole('button', { name: 'Details for Beetlebite', exact: true });
        const detail = page.getByRole('region', { name: 'Beetlebite item details', exact: true });
        await search.fill('Beetlebite');
        await page.evaluate(() => { window.holdCatalogueFocus = true; });
        await outer.press('Enter');
        const retry = detail.getByRole('button', { name: 'Retry item details', exact: true });
        await retry.waitFor({ timeout: 5000 });
        assert.equal(await page.title(),'Item catalogue | King of Casuals | PoE 2 Companion');
        await page.waitForFunction(() => window.catalogueFrames.length === 1);
        await retry.press('Enter');
        await detail.getByText('Loading item details…', { exact: true }).waitFor();
        assert.equal(await page.title(),'Item catalogue | King of Casuals | PoE 2 Companion');
        await page.waitForFunction(el => el === document.activeElement, await detail.elementHandle());
        const before = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
        await page.evaluate(() => window.releaseCatalogueFocus());
        assert.equal(await detail.evaluate(el => el === document.activeElement), true, 'late open handoff must not override keyboard Retry focus');
        assert.deepEqual(await page.evaluate(() => ({ x: scrollX, y: scrollY })), before);
        releaseRetry();
        await detail.locator('dl > dt:text-is("Base item") + dd').waitFor();
        assert.equal(await detail.evaluate(el => el === document.activeElement), true);
        assert.equal(attempts, 2);
        assert.equal(await page.title(),'Beetlebite · Item catalogue | King of Casuals | PoE 2 Companion');
        // Without a competing focus move, a normal keyboard Close still
        // returns to the exact catalogue Details trigger.
        const close = detail.getByRole('button', { name: 'Close item details', exact: true });
        await close.press(width === 1920 ? 'Escape' : 'Enter');
        await detail.waitFor({ state: 'detached' });
        assert.equal(await page.title(),'Item catalogue | King of Casuals | PoE 2 Companion');
        await page.waitForFunction(el => el === document.activeElement, await outer.elementHandle());
        await search.fill('');
        assert.equal(await search.evaluate(el => el === document.activeElement), true);
        console.log('PASS', engine, width, 'late callback cannot steal Retry focus; Close and search keep correct focus');
      } finally {
        releaseRetry();
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
