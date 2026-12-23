const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE ||
  (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
const nativeFont = process.env.GUIDE_HISTORY_NATIVE_FONT === '25';
const opener = '#page-p100.active a[href="#gem-reshaping-tip"]';
const tip = '#page-tips.active #gem-reshaping-details';

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function details(page) {
  await page.locator(tip + '[open]').waitFor();
  const state = await page.locator(tip).evaluate(element => {
    const summary = element.querySelector('summary');
    return { focus: document.activeElement === summary, length: history.length, hash: location.hash };
  });
  assert.equal(state.hash, '#gem-reshaping-tip');
  assert.equal(state.focus, true, 'the existing Tips summary is focused on arrival');
  return state;
}

async function origin(page) {
  return page.locator(opener).evaluate(link => {
    const rect = link.getBoundingClientRect();
    const hittable = Array.from(link.getClientRects()).some(box => link.contains(
      document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    ));
    return {
      hash: location.hash, length: history.length, y: scrollY, top: rect.top,
      focus: document.activeElement === link, hit: hittable,
      filters: Object.fromEntries(['search', 'ver', 'cat', 'source'].map(name => [
        name, document.getElementById(name + '-p100').value
      ])),
      resultIds: Array.from(document.querySelectorAll('#container-p100 .entry-row[data-eid]'), row => row.dataset.eid)
    };
  });
}

async function activate(page, route, useTouch) {
  const link = page.locator(opener);
  if (route === '#patch=1.0.0' && engine === 'chromium' && !useTouch) {
    for (let key = 0; key < 70; key++) {
      if (await link.evaluate(a => document.activeElement === a)) return 'keyboard';
      await page.keyboard.press('Shift+Tab');
    }
    assert.fail('the History shortcut was unreachable with native reverse Tab');
  }
  await link.scrollIntoViewIfNeeded();
  return useTouch ? 'touch' : 'pointer';
}

async function testRoute(page, route, useTouch, jitter = false) {
  await page.goto(base + route);
  const historyOpener = page.locator(opener);
  await historyOpener.waitFor();
  const field = page.locator('#search-p100');
  if (nativeFont) assert.equal(await field.evaluate(input => parseFloat(getComputedStyle(input).fontSize)), 25);
  await page.locator('#ver-p100').selectOption('1.0.0');
  await page.locator('#cat-p100').selectOption('Skills');
  await page.locator('#source-p100').selectOption('CHECKED');
  if (useTouch) await field.tap();
  else await field.click();
  await field.pressSequentially('Arc');
  const gesture = await activate(page, route, useTouch);
  await settle(page);
  const before = await origin(page);
  assert.deepEqual(before.filters, {
    search: 'Arc', ver: '1.0.0', cat: 'Skills', source: 'CHECKED'
  }, 'the departure was genuinely filtered');
  assert.ok(before.y > 350 && before.hit, JSON.stringify(before));
  assert.ok(before.resultIds.includes('p100-checked-arc'), 'the filtered Arc row is present');

  if (jitter) {
    // Observe the actual departure state before the browser follows the fragment.
    await historyOpener.evaluate(link => link.addEventListener('click', () => {
      window.historyTipRegressionVisit = history.state?.historyGemTipOrigin?.visit;
    }, {once: true}));
  }
  if (gesture === 'keyboard') await page.keyboard.press('Enter');
  else if (gesture === 'touch') await historyOpener.tap();
  else await historyOpener.click();
  const first = await details(page);
  assert.equal(first.length, before.length + 1, 'normal link opens a single native history entry');

  if (jitter) {
    // WebKit can jitter timestamp reads by a few milliseconds within the same
    // document. Vary only this getter after the trusted click, leaving Back real.
    await page.evaluate(() => {
      const visit = window.historyTipRegressionVisit;
      if (!Number.isFinite(visit)) throw new Error('opening the tip should store the History visit');
      Object.defineProperty(performance, 'timeOrigin', {configurable: true, get: () => visit + 3});
    });
  }

  for (let cycle = 0; cycle < 2; cycle++) {
    await page.goBack();
    await page.locator(opener).waitFor();
    await settle(page);
    const back = await origin(page);
    console.log(JSON.stringify({engine, width: page.viewportSize().width, nativeFont, route, gesture, cycle, before, back}));
    assert.equal(back.hash, before.hash);
    assert.equal(back.length, first.length, 'Back did not alter the history stack');
    assert.equal(back.focus, true, 'Back focused the original History shortcut');
    assert.equal(back.hit, true, 'the returned History shortcut is visible and hit-testable');
    assert.ok(Math.abs(back.y - before.y) <= 1, 'Back restored the departure scroll');
    assert.ok(Math.abs(back.top - before.top) <= 1, 'Back restored the opener position');
    assert.deepEqual(back.filters, before.filters, 'History filters did not reset');
    assert.deepEqual(back.resultIds, before.resultIds);
    if (cycle === 0) {
      await page.goForward();
      const forward = await details(page);
      assert.equal(forward.length, first.length, 'Forward reused the existing Tips entry');
    }
  }
}

async function reloadHistory(context) {
  const page = await context.newPage();
  try {
    await page.goto(base + '#patch=1.0.0');
    const link = page.locator(opener);
    await link.tap();
    await details(page);
    await page.goBack();
    await link.waitFor();
    await settle(page);
    const visit = await page.evaluate(() => history.state?.historyGemTipOrigin);
    assert.ok(Number.isFinite(visit?.visit), 'the original document has a History return record');
    await page.evaluate(() => { window.historyTipPriorDocument = true; });
    await page.reload();
    await link.waitFor();
    assert.equal(await page.evaluate(() => window.historyTipPriorDocument), undefined, 'Reload creates a new document');
    assert.deepEqual(await page.evaluate(() => history.state?.historyGemTipOrigin), visit, 'Reload retains the older History marker');
    await page.locator('#search-p100').fill('Arc');
    // Follow the bookmark without the History shortcut; the only available
    // return marker belongs to the prior document and must not steal focus.
    await page.goto(base + '#gem-reshaping-tip');
    await details(page);
    await page.goBack();
    await link.waitFor();
    await settle(page);
    const back = await origin(page);
    assert.equal(back.filters.search, '');
    assert.equal(back.focus, false, 'an earlier document cannot take focus after reload');
  } finally {
    await page.close();
  }
}

// Firefox makes a second native fragment jump when loading finishes. Hold
// the portrait until the tip is open, including when the reader has moved on.
async function latePortrait(context, action, errors) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => errors.push(err.message));
  let release;
  const portrait = new Promise(resolve => { release = resolve; });
  await page.route(base + 'emp1241-face.webp', async route => { await portrait; await route.continue(); });
  try {
    await page.goto(base + '#gem-reshaping-tip', { waitUntil: 'domcontentloaded' });
    await details(page);
    let target = page.locator(tip + ' > summary');
    if (action === 'keyboard') {
      await page.keyboard.press('Tab');
      target = page.locator(tip + ' .roll-body a').first();
    } else if (action === 'pointer') {
      target = page.locator('#quick-1-0-tips > details > summary').last();
      await target.click();
    }
    await settle(page);
    const measure = () => target.evaluate(el => {
      const r = el.getBoundingClientRect();
      return {
        focus: document.activeElement === el,
        hit: el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
        y: scrollY, hash: location.hash, length: history.length
      };
    });
    const before = await measure();
    assert.ok(before.focus && before.hit, action + ': control was focused and visible before load');
    assert.notEqual(await page.evaluate(() => document.readyState), 'complete');
    release();
    await page.waitForLoadState('load');
    await settle(page);
    if (action === 'stay') await details(page);
    assert.deepEqual(await measure(), before, action + ': load preserved the reader’s focus and position');
  } finally {
    release();
    await page.close();
  }
}

async function run() {
  assert.ok(browserType, 'unsupported browser engine');
  assert.ok(!nativeFont || engine === 'chromium', 'Chrome native minimum font requires Chromium');
  const launchOptions = executablePath ? { executablePath } : {};
  const browser = nativeFont ? null : await browserType.launch(launchOptions);
  if (nativeFont && !executablePath) launchOptions.channel = process.env.GUIDE_REQUIRED_FULL==='1'?'chromium':'chrome';
  try {
    for (const [width, height] of (nativeFont ? [[320, 568], [390, 844]] : [
      [320, 568], [390, 844], [430, 932], [1920, 1080]
    ])) {
      const phone = width < 500;
      const options = { viewport: {width, height}, hasTouch: phone, isMobile: phone && engine !== 'firefox', reducedMotion: 'reduce' };
      let profile;
      let context;
      try {
        if (nativeFont) {
          profile = fs.mkdtempSync(path.join(os.tmpdir(), 'koc-history-return-'));
          const directory = path.join(profile, 'Default');
          fs.mkdirSync(directory);
          fs.writeFileSync(path.join(directory, 'Preferences'), JSON.stringify({
            webkit: { webprefs: { minimum_font_size: 25, minimum_logical_font_size: 25 } }
          }));
          context = await browserType.launchPersistentContext(profile, {...launchOptions, ...options});
        } else context = await browser.newContext(options);

        await context.route('**/*', route =>
          route.request().url().startsWith(base) ? route.continue() : route.abort());
        const errors = [];
        for (const input of ['#patch=1.0.0', '#page=p100']) {
          const page = await context.newPage();
          page.setDefaultTimeout(10000);
          page.on('pageerror', err => errors.push(err.message));
          await testRoute(page, input, phone);
          await page.close();
        }
        if (width === 430) {
          const jitter = await context.newPage();
          jitter.setDefaultTimeout(10000);
          jitter.on('pageerror', err => errors.push(err.message));
          await testRoute(jitter, '#patch=1.0.0', true, true);
          await jitter.close();
          await reloadHistory(context);
        }
        if (engine === 'firefox' && !phone) {
          for (const action of ['stay', 'keyboard', 'pointer']) await latePortrait(context, action, errors);
        }
        const cold = await context.newPage();
        await cold.goto(base + '#gem-reshaping-tip');
        await details(cold);
        await cold.close();
        const direct = await context.newPage();
        await direct.goto(base);
        await direct.locator('#page-overview.active h2').first().waitFor();
        await direct.goto(base + '#gem-reshaping-tip');
        await details(direct);
        await direct.goBack();
        await direct.locator('#page-overview.active h2').first().waitFor();
        assert.equal(new URL(direct.url()).hash, '', 'a bare Tips bookmark does not invent a History origin');
        assert.deepEqual(errors, []);
      } finally {
        await context?.close();
        if (profile) fs.rmSync(profile, {recursive: true, force: true, maxRetries: 3});
      }
    }
  } finally {
    await browser?.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
