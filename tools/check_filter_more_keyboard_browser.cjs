const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const browserType = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const base = new URL('/', process.argv[2]).href;
(async () => {
  const browser = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const width of [390, 1920]) {
      const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
      await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await page.goto(base + '#filter-records');
      const search = page.getByRole('combobox', { name: 'Search item filter records' });
      const panel = page.locator('[data-filter-records]');
      const more = panel.locator('[data-filter-more]');
      const rows = panel.locator('ul > li');
      const focused = el => el === document.activeElement;
      async function checkFocus(target) {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const state = await target.evaluate(el => {
          const b = el.getBoundingClientRect();
          return { active: el === document.activeElement, visible: b.top >= 0 && b.bottom <= innerHeight,
            hit: el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) };
        });
        assert.deepEqual(state, { active: true, visible: true, hit: true }, 'keyboard destination');
      }
      async function reachMore(query) {
        await search.fill(query);
        await rows.nth(34).waitFor();
        await more.waitFor();
        for (let i = 0; i < 45 && !await more.evaluate(focused); i++) await page.keyboard.press('Tab');
        assert.ok(await more.evaluate(focused), 'Tab to Show more from the search field');
        return Number((await panel.getByRole('status').innerText()).match(/of (\d+)/)[1]);
      }
      const total = await reachMore('');
      assert.ok(total > 70);
      for (let count = 35; count < total; count += 35) {
        await page.keyboard.press(count % 2 ? 'Enter' : 'Space');
        const next = Math.min(count + 35, total);
        await rows.nth(next - 1).waitFor({ state: 'attached' });
        assert.equal(await rows.count(), next);
        if (next < total) await checkFocus(more);
        else {
          assert.ok(await more.isHidden());
          await checkFocus(rows.nth(count).getByRole('link'));
        }
      }
      // A filtered final batch can consist entirely of records without catalogue links.
      const skills = await reachMore('skill');
      assert.ok(skills > 35 && skills <= 70);
      await page.keyboard.press('Space');
      await rows.nth(skills - 1).waitFor({ state: 'attached' });
      assert.ok(await more.isHidden());
      await checkFocus(rows.nth(35));
      await search.fill('zznomatch987654');
      await panel.getByRole('status').and(panel.getByText('No matches in GGG’s loot-filter changes. To look up an item and its stats, choose Item catalogue.', {exact:true})).waitFor();
      assert.equal(await rows.count(),0,'true miss shows no loot-filter results');
      assert.ok(await more.isHidden() && await search.evaluate(focused));
      // A later click listener moves focus while rendering is pending. Respect that move.
      await reachMore('');
      await more.evaluate(button => button.addEventListener('click', () => {
        const input = document.querySelector('#search-global');
        input.focus({ preventScroll: true });
        input.scrollIntoView({ block: 'center', behavior: 'instant' });
      }, { once: true }));
      await page.keyboard.press('Enter');
      await rows.nth(69).waitFor();
      await checkFocus(search);
      console.log('PASS', engine, width, total, 'Tab, Enter, Space, final linked and text rows, empty query results, focus moved elsewhere');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
