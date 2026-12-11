const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function main() {
  if (!process.argv[2]) throw new Error('Usage: node tools/check_passive_focus_browser.cjs BASE_URL');
  const target = new URL('passive-map/', process.argv[2]);
  const browser = await chromium.launch({
    executablePath: process.env.GUIDE_BROWSER_EXECUTABLE || process.env.CHROMIUM_EXECUTABLE
  });
  try {
    for (const touch of [false, true]) {
      const width = touch ? 390 : 1280;
      const page = await browser.newPage({viewport:{width,height:900}, hasTouch:touch, isMobile:touch});
      const q = id => page.locator('#' + id);
      const activate = control => touch ? control.tap() : control.press('Enter');
      await page.goto(target.href);
      await q('planner-class').selectOption({label:'Shadow'});
      await activate(q('planner-apply'));
      await q('planner-summary').waitFor();
      const screen = page.locator('.body > .screen');
      const background = () => screen.evaluate(e => getComputedStyle(e).backgroundImage);
      const chooseNode = async id => {
        await q('query').fill(id);
        await q('query').press('Enter');
        await q('results').locator('button').first().press('Enter');
      };
      const focused = () => page.evaluate(() => document.activeElement.id);
      await chooseNode('52980');
      await activate(q('planner-allocate'));
      const before = await q('planner-summary').innerText();
      const original = await q('map').boundingBox();
      assert.match(await background(), /ggg-shadow/);
      await activate(q('planner-focus'));
      assert.equal(await background(), 'none');
      assert.equal(await q('planner-focus').getAttribute('aria-pressed'), 'true');
      assert.ok((await q('map').boundingBox()).height > original.height);
      // Move attention below the map on phones and into the sticky sidebar
      // on desktop; the same keyboard map controls must work after that.
      await activate(q('planner-focus-stats'));
      assert.equal(await focused(), 'planner-summary');
      assert.equal(await q('planner-summary').innerText(), before);
      assert.equal(await q('planner-summary').evaluate(e=>getComputedStyle(e).position), touch?'static':'sticky');
      const zoom = await q('zoom-level').innerText();
      await q('map').press('=');
      await page.waitForFunction(before => document.querySelector('#zoom-level').textContent !== before, zoom);
      await activate(q('planner-focus-tools'));
      assert.equal(await focused(), 'query');
      await activate(q('planner-choose'));
      await page.keyboard.press('Escape');
      assert.equal(await q('planner-focus').getAttribute('aria-pressed'), 'true');
      await q('map').press('Escape');
      assert.equal(await q('planner-focus').getAttribute('aria-pressed'), 'false');
      assert.equal(await focused(), 'planner-focus');
      assert.match(await background(), /ggg-shadow/);
      assert.equal(await q('planner-summary').innerText(), before);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.close();
      console.log('PASS', width, 'Focus canvas/stats, keyboard after scroll, Escape and return focus');
    }
  } finally { await browser.close(); }
}
main().catch(err => { console.error(err); process.exitCode = 1; });
