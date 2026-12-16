const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browserName = process.env.BROWSER_ENGINE || 'chromium';

(async () => {
  const browser = await pw[browserName].launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const width of [320, 390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 400 });
      try {
        await page.goto(new URL('passive-map/', process.argv[2]).href);
        const dialog = page.getByRole('dialog', { name: 'Choose your class' });
        await dialog.waitFor();
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        const query = page.locator('#query');
        for (const [id, count, neighbor] of [['635', 17, 'Deadly Current'], ['9988', 13, 'Heatproofing']]) {
          await query.fill(id);
          await query.press('Enter');
          const hit = page.locator('#results [data-node-id="' + id + '"]');
          if (width === 320) await hit.tap();
          else await hit.press('Enter');
          const node = page.locator('#node');
          assert.equal(await node.locator('button.item').count(), count, 'Named neighbors for ' + id);
          const target = node.getByRole('button', { name: neighbor, exact: true });
          if (width === 320) await target.tap();
          else await target.press('Enter');
          assert.equal(await node.locator('h2').textContent(), neighbor);
          assert(await node.locator('h2').evaluate(el => el === document.activeElement));
        }
        console.log('PASS', browserName, width, 'both neighbor lists and traversal');
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
