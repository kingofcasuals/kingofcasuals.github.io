const assert = require('node:assert/strict');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function firstSmallPhoneTap(browser, target) {
  const page = await browser.newPage({viewport:{width:320,height:568}, hasTouch:true, isMobile:true});
  try {
    const q = id => page.locator('#' + id);
    await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort());
    const treeResponse = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.ok() && url.origin === target.origin && /^\/passive-map\/tree\.[0-9a-f]{64}\.json$/.test(url.pathname);
    });
    await page.goto(target.href);
    const {nodes} = await (await treeResponse).json();
    const core = Object.values(nodes).filter(node => !node[5] && node[4] !== 'ascendancy');
    const span = [0,1].map(axis => Math.max(...core.map(node => node[axis])) - Math.min(...core.map(node => node[axis])) + 1800);
    const offset = [0,1].map(axis => nodes[17248][axis] - nodes[44683][axis]);
    await q('planner-class').selectOption('4');
    await q('planner-apply').tap();
    await q('node').locator('a[href$="passive-node-101=44683"]').waitFor();
    await page.waitForFunction(() => {
      const map = document.getElementById('map'), rect = map.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
      return rect.width > 0 && rect.height > 0 && map.width === Math.floor(rect.width * dpr) && map.height === Math.floor(rect.height * dpr);
    });
    const draft = () => page.evaluate(() => ({
      hash:location.hash, history:history.length, entry:history.state?.kocPlannerDraft,
      saved:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'),
      ids:[...document.querySelectorAll('#planner-summary [data-planner-focus^="node:"]')].map(node => node.dataset.plannerFocus.slice(5)).sort()
    }));
    const before = await draft(), original = await q('map').boundingBox();
    assert.match(before.saved, /^#build=/);
    assert.deepEqual(before.ids, []);
    // Read the rendered backing in the same trusted click, after the app's Focus handler.
    // Size and opaque center indicate the selected start was drawn, regardless of palette.
    await q('planner-focus').evaluate((toggle,{span,offset}) => toggle.addEventListener('click', event => {
      const map = document.getElementById('map'), rect = map.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
      const scale = Math.max(.037,Math.min(rect.width / span[0],rect.height / span[1]));
      const point = [rect.x + rect.width / 2 + offset[0] * scale, rect.y + rect.height / 2 + offset[1] * scale];
      window.firstFocusPaint = {
        trusted:event.isTrusted, height:rect.height, point, hit:document.elementFromPoint(...point)?.id,
        actual:[map.width,map.height], expected:[Math.floor(rect.width*dpr),Math.floor(rect.height*dpr)],
        centerAlpha:map.getContext('2d').getImageData(Math.floor(map.width/2), Math.floor(map.height/2), 1, 1).data[3]
      };
    }, {once:true}), {span,offset});
    await q('planner-focus').tap();
    const sample = await page.evaluate(() => window.firstFocusPaint);
    assert.ok(sample.trusted && sample.height > original.height);
    assert.deepEqual(sample.actual,sample.expected,'Focus must update the canvas backing in the activating click');
    assert.ok(sample.centerAlpha > 0,'the selected start must already be painted in the resized canvas');
    assert.equal(sample.hit,'map');
    await page.touchscreen.tap(...sample.point);
    await q('node').locator('a[href$="passive-node-101=17248"]').waitFor();
    assert.equal(await q('planner-map-confirm').innerText(),'Add route · 3 passive points');
    assert.deepEqual(await draft(),before,'preview must not spend points or change draft/history');
    await q('planner-map-confirm').tap();
    const after = await draft();
    assert.deepEqual(after.ids,['10364','17248','55342']);
    assert.equal(after.hash,before.hash);
    assert.equal(after.history,before.history);
    assert.equal(after.entry,after.saved);
    assert.notEqual(after.saved,before.saved);
    assert.equal(await page.evaluate(() => document.activeElement.id),'map');
    console.log('PASS 320 Focus draws in its activating click, first genuine touch previews, only Add spends');
  } finally { await page.close(); }
}

async function main() {
  if (!process.argv[2]) throw new Error('Usage: node tools/check_passive_focus_browser.cjs BASE_URL');
  const target = new URL('passive-map/', process.argv[2]);
  const browserType = process.env.GUIDE_BROWSER === 'webkit' ? webkit : chromium;
  const browser = await browserType.launch({
    executablePath: process.env.GUIDE_BROWSER_EXECUTABLE || process.env.CHROMIUM_EXECUTABLE
  });
  try {
    await firstSmallPhoneTap(browser, target);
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
      const statsHeading = q('planner-summary').getByRole('heading', {name:'Summary of stats', exact:true});
      const statsHeadingFocused = () => statsHeading.evaluate(h => h === document.activeElement);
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
      assert.ok(await statsHeadingFocused(), 'Go to stats focuses the exact Summary of stats heading');
      assert.equal(await q('planner-summary').innerText(), before);
      assert.equal(await q('planner-summary').evaluate(e=>getComputedStyle(e).position), touch?'static':'sticky');
      if(!touch) {
        // Inspect again without leaving Focus; switching to a pointer to jump
        // must restore sticky stats without changing the selection or plan.
        await chooseNode('52980');
        await q('planner-focus-stats').click();
        assert.ok(await statsHeadingFocused(), 'Go to stats focuses the exact Summary of stats heading');
        assert.equal(await q('planner-summary').evaluate(e=>getComputedStyle(e).position),'sticky');
        assert.equal(await q('planner-summary').innerText(), before);
      }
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
