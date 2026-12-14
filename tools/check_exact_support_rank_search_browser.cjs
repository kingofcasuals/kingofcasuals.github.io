'use strict';
const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE ||
  (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);

const fist = {
  I: 'sg-91a2e7a6d92a87ef',
  II: 'sg-7efe3519accef46b',
  III: 'p100-support-review-fist-of-war-iii',
};
const ranks = [
  ['Chain I', 'p100-support-review-chain-i'],
  ['Chain II', 'p100-support-review-chain-ii'],
  ['Chain III', 'p100-support-review-chain-iii'],
  ['Overabundance I', 'sg-ae3647a0b5f49d48'],
  ['Overabundance II', 'sg-2d2d7ae9a75556db'],
  ['Fist of War III', fist.III],
];

async function checkProfile(browser, width, height) {
  const touch = width === 390;
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: touch && engine !== 'firefox',
    hasTouch: touch,
    reducedMotion: 'reduce',
  });
  try {
    await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '#page=search-roadmap');
    const search = page.locator('#page-search-roadmap.active #search-global');
    const rows = page.locator('#container-global .entry-row[data-eid]');
    const source = page.locator('#source-global');
    const category = page.locator('#cat-global');
    const query = async text => {
      await search.fill(text);
      return rows.evaluateAll(entries => entries.map(row => row.dataset.eid).sort());
    };
    const activate = locator => touch ? locator.tap() : locator.click();
    await search.waitFor();
    assert.equal(await source.inputValue(), 'ALL');
    assert.equal(await category.inputValue(), 'ALL');

    for (const [text, id] of ranks) {
      assert.deepEqual(await query(text), [id], text + ' stays locked to its own rank');
    }
    assert.deepEqual(await query('Fist of War IV'), [], 'an unavailable rank must not fall back to another rank');
    assert.deepEqual(await query('Fist of War'), [...Object.values(fist), 'p020-sup-fist-of-war'].sort(),
      'the family query keeps all three current ranks and the earlier patch record');

    for (const filter of ['CHECKED', 'NUMERIC']) {
      await source.selectOption(filter);
      assert.deepEqual(await query('Fist of War I'), [], filter + ' excludes the game-file-only rank I');
      assert.deepEqual(await query('Fist of War II'), [], filter + ' excludes the game-file-only rank II');
    }
    await source.selectOption('ALL');
    await category.selectOption('Skills');
    assert.deepEqual(await query('Fist of War I'), [], 'the Skills category excludes rank I');
    assert.deepEqual(await query('Fist of War II'), [], 'the Skills category excludes rank II');
    await category.selectOption('ALL');

    const ordinary = {
      I: await query('Fist of War I'),
      II: await query('Fist of War II'),
    };
    assert.deepEqual(ordinary, { I: [fist.I], II: [fist.II] }, 'ordinary search finds both exact game-file ranks');

    await category.selectOption('Support Gems');
    await source.selectOption('ALL_NUMBERS');
    for (const [rank, seconds] of [['I', 6], ['II', 4]]) {
      const text = '1.0.0 Fist of War ' + rank;
      assert.deepEqual(await query(text), [fist[rank]], text + ' stays exact with numbers and Support Gems selected');
      const row = rows.filter({ has: page.getByRole('button', { name: 'Details for Fist of War ' + rank, exact: true }) });
      assert.equal(await row.getAttribute('data-eid'), fist[rank]);
      const opener = row.locator('.toggle-label');
      await activate(opener);
      const drawer = row.locator('details[data-client-build="27351993"]');
      const summary = drawer.locator(':scope > summary');
      assert.equal(await summary.innerText(), 'From the 1.0 game files');
      await activate(summary);
      const field = drawer.getByText(
        'Attacks with Supported Skill are Ancestrally Boosted, no more than once every ' + seconds + ' seconds',
        { exact: true },
      );
      await field.waitFor();
      assert.equal(await field.count(), 1, text + ' opens its own game-file effect');
      const close = row.getByRole('button', { name: 'Close details for Fist of War ' + rank, exact: true });
      await activate(await close.isVisible() ? close : opener);
      await drawer.waitFor({ state: 'hidden' });
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await browserType.launch({ executablePath });
  const failures = [];
  try {
    for (const [width, height] of [[390, 844], [1920, 1080]]) {
      try {
        await checkProfile(browser, width, height);
        console.log('PASS', engine, browser.version(), width + '×' + height,
          'exact ranks, filtered exclusions, and rank-specific game-file effects');
      } catch (error) {
        failures.push(error);
        console.error('FAIL', engine, browser.version(), width + '×' + height, error);
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length) process.exitCode = 1;
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
