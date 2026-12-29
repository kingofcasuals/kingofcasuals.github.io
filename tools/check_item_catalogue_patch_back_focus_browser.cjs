const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const itemId = 'base:conqueror-plate:regular';
const patchId = 'p100-gear-base-conqueror-plate';

(async () => {
  const browser = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const width of [390, 1920]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      try {
        await page.addInitScript(() => {
          const raf = window.requestAnimationFrame.bind(window);
          window.holdPatchReturn = false;
          window.patchReturn = null;
          window.requestAnimationFrame = callback => {
            if (window.holdPatchReturn && callback.toString().includes('focusRow(focusId)')) {
              window.holdPatchReturn = false;
              const active = document.activeElement;
              window.patchReturn = { callback, oldPatchToggle: active?.closest('#page-p100') !== null && active !== document.body };
              return 0;
            }
            return raf(callback);
          };
          window.releasePatchReturn = () => new Promise(resolve => raf(time => {
            const pending = window.patchReturn;
            window.patchReturn = null;
            pending.callback(time);
            resolve();
          }));
        });
        await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
        await page.goto(base + '#items');
        const search = page.getByRole('combobox', { name: 'Search item catalogue', exact: true });
        const link = page.locator('[data-patch-origin="' + itemId + '"]');
        const old = page.locator('#page-p100 [data-eid="' + patchId + '"] .toggle-label');
        await search.fill('Conqueror Plate');
        assert.equal(await link.getAttribute('href'), '#' + patchId);
        for (const keepUserFocus of [false, true]) {
          await link.press('Enter');
          // Wait for the actual Patch Details button to receive keyboard focus,
          // not just for its asynchronously loaded view to attach.
          await page.waitForFunction(id => document.activeElement?.closest('[data-eid]')?.dataset.eid === id, patchId);
          await page.evaluate(() => { window.holdPatchReturn = true; });
          await page.goBack();
          await page.waitForFunction(() => !!window.patchReturn);
          assert.equal(await old.isVisible(), false);
          // Hold the presentation callback until the browser has cleared the
          // hidden old control. This makes the native blur outrun the handoff.
          await page.waitForFunction(() => document.activeElement === document.body);
          const capturedHidden = await page.evaluate(() => window.patchReturn.oldPatchToggle);
          if (keepUserFocus) await search.press('ArrowRight');
          await page.evaluate(() => window.releasePatchReturn());
          assert.equal(await (keepUserFocus ? search : link).evaluate(n => n === document.activeElement), true,
            keepUserFocus ? 'a newly focused visible catalogue input must win' : 'exact patch-source link must regain focus after native blur');
          assert.equal(await search.inputValue(), 'Conqueror Plate');
          console.log('PASS', engine, width, keepUserFocus ? 'new visible user focus wins' : 'Back restores exact link after native blur', { capturedHidden });
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
