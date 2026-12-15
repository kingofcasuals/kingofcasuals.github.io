const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL('/passive-map/', process.argv[2]).href;

(async () => {
  const browser = await pw[engine].launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    const clipped = [];
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      const press = key => page.keyboard.press(key);
      const active = () => page.evaluate(() => document.activeElement.id);
      const painted = () => page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.goto(url);
      await page.locator('#planner-class').selectOption({ label: 'Shadow' });
      await page.locator('#planner-apply').press('Enter');
      await page.waitForFunction(() => document.activeElement.id === 'map');
      await painted();
      await press('Shift+Tab');
      assert.equal(await active(), 'planner-copy-build');
      await press('Shift+Tab');
      assert.equal(await active(), 'planner-focus');
      await press('Enter');
      await painted();
      await press('Tab');
      assert.equal(await active(), 'planner-focus-tools');
      await painted();
      await press('Enter');
      assert.equal(await active(), 'query');
      for (const phase of ['arrival', 'typing']) {
        if (phase === 'typing') await page.keyboard.type('Avatar of Fire');
        const position = await page.locator('#query').evaluate(async input => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const label = input.labels[0].getBoundingClientRect(), box = input.getBoundingClientRect();
          return { top: label.top, inputTop: box.top, bottom: box.bottom,
            hit: document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === input };
        });
        assert.equal(await active(), 'query');
        console.log(engine, width, phase, position);
        if (position.top < 0 || position.inputTop < 0 || position.bottom > height || !position.hit)
          clipped.push([width, phase]);
      }
      assert.equal(await page.locator('#query').inputValue(), 'Avatar of Fire');
      await page.close();
    }
    assert.deepEqual(clipped, [], 'Go to search must reveal the full label and input');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
