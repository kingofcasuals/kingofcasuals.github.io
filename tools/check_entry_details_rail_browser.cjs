const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE ||
  (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
if (!process.argv[2]) throw Error('Usage: node tools/check_entry_details_rail_browser.cjs PREVIEW_URL');
const base = new URL('/', process.argv[2]).href;
const art = require('../docs/poe2/entry-art.json');
const first = 'p100-uni-2-windripper';
const second = 'p100-uni-3-alpha-s-howl';

function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}

(async () => {
  const browser = await browserType.launch({ executablePath });
  try {
    for (const width of [390, 1366, 1440, 1920]) {
      const wide = width >= 1440;
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
      const release = deferred();
      const imageRequests = [];
      let moduleRequests = 0;
      try {
        await context.route('**/*', async route => {
          const url = route.request().url();
          if (url.startsWith(base)) {
            if (url.includes('/assets/entry-art.')) {
              moduleRequests++;
              await release.promise;
            }
            return route.continue();
          }
          for (const id of [first, second]) {
            const [exact, w, h] = art[id];
            if (url === exact) {
              imageRequests.push(id);
              return route.fulfill({
                contentType: 'image/svg+xml',
                body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#636"/></svg>`,
              });
            }
          }
          return route.abort();
        });
        const page = await context.newPage();
        page.setDefaultTimeout(10000);
        const row = id => page.locator('.entry-row[data-eid="' + id + '"]');
        const toggle = id => row(id).locator('.toggle-label');
        const panel = id => row(id).locator('.entry-detail');
        const close = id => row(id).locator('.entry-rail-close');
        const focusIs = async (locator) =>
          page.waitForFunction(el => document.activeElement === el, await locator.elementHandle());
        const fullyInViewport = async locator => {
          await page.waitForFunction(el => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
          }, await locator.elementHandle());
        };
        await page.goto(base, { waitUntil: 'domcontentloaded' });
        await page.locator('#page-overview.active #home-build-query').waitFor();
        assert.equal(moduleRequests, 0, 'Home has no entry-art request');
        await page.evaluate(id => { location.hash = id; }, first);
        await page.locator('.entry-row.highlight[data-eid="' + first + '"]').waitFor();
        await focusIs(toggle(first));
        assert.equal(await toggle(first).getAttribute('aria-expanded'), 'true', 'exact links open outer Details');
        assert.equal(await panel(first).locator('a[href="https://poe2db.tw/us/Windripper"]').first().getAttribute('href'),
          'https://poe2db.tw/us/Windripper');
        await panel(first).locator('[data-art-placeholder]').waitFor();
        assert.deepEqual(imageRequests, []);
        assert.equal(await close(first).isVisible(), wide);

        if (wide) {
          const list = await row(first).boundingBox();
          const rail = await panel(first).boundingBox();
          assert.ok(list.width >= 660 && rail.width >= 300, 'listing and rail remain readable');
          assert.ok(rail.x >= list.x + list.width - 1 && rail.x + rail.width <= width, 'rail must not cover the listing');
        } else {
          assert.notEqual(await panel(first).evaluate(e => getComputedStyle(e).position), 'fixed');
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

        // Open a second card in the same rendered list before the shared art arrives.
        await toggle(second).press('Enter');
        assert.equal(page.url(), base + '#' + first, 'same-list Detail changes do not rewrite history');
        assert.equal(await toggle(first).getAttribute('aria-expanded'), wide ? 'false' : 'true');
        assert.equal(await toggle(second).getAttribute('aria-expanded'), 'true');
        if (wide) assert.equal(await page.locator('.entry-rail-selected.open').count(), 1);
        const panelId = await panel(second).getAttribute('id');
        assert.equal(await page.locator('[id="' + panelId + '"]').count(), 1, 'no duplicate control subtree');
        release.resolve();
        const image = panel(second).locator('.entry-art img');
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(img => img.decode());
        assert.equal(await image.getAttribute('src'), art[second][0]);
        assert.equal(moduleRequests, 1, 'same-family module fetched at most once');
        assert.equal(imageRequests.filter(id => id === second).length, 1, 'second image fetched once');
        if (wide) assert.ok(!imageRequests.includes(first), 'closed row cannot request late art');

        if (wide) {
          await toggle(second).press('Escape');
          assert.equal(await toggle(second).getAttribute('aria-expanded'), 'true', 'Escape outside panel does nothing');
          await close(second).press(width === 1440 ? 'Escape' : 'Enter');
          await focusIs(toggle(second));
          assert.equal(await toggle(second).getAttribute('aria-expanded'), 'false');
          await toggle(second).press('Enter');
          await close(second).focus();
          await page.setViewportSize({ width: 1366, height: 850 });
          await focusIs(toggle(second));
          assert.equal(await close(second).isVisible(), false);
          assert.equal(await panel(second).isVisible(), true);
          await fullyInViewport(toggle(second));

          // Retain an ordinary link, not just the identity of the focused element.
          await page.setViewportSize({ width, height: 850 });
          const source = panel(second).locator('a[href="https://poe2db.tw/us/Alphas_Howl"]').first();
          await source.focus();
          await fullyInViewport(source);
          await page.setViewportSize({ width: 390, height: 850 });
          await focusIs(source);
          await fullyInViewport(source);
        }

        await page.goBack();
        await page.locator('#page-overview.active #home-build-query').waitFor();
        await page.goForward();
        await page.locator('.entry-row.highlight[data-eid="' + first + '"]').waitFor();
        assert.equal(await toggle(first).getAttribute('aria-expanded'), 'true');
        await focusIs(toggle(first));
        console.log(`PASS ${engine} ${width}px: Details layout, exact links, pending art, keyboard and history`);
      } finally {
        release.resolve();
        await context.close();
      }
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
