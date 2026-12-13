'use strict';

const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;

const bannerRadii = Array.from({length: 20}, (_, index) =>
  'Base Aura radius ' + (45 + Math.max(0, index - 3)) / 10 + ' m');
const repeat = line => Array(20).fill(line);
const cards = [
  {
    id: 'sg-972fa6bb432b1b81', name: 'Attrition', fields: {
      'effect.524.19471.19472': Array.from({length: 20}, (_, i) =>
        '1% more Hit damage for every 2 seconds total in your Presence, up to ' + (40 + i) + '%'),
    },
    component: 'Rare or Unique enemy in your Presence', keep: 'effect.19473',
  },
  {
    id: 'sg-01cbeb7fc451b7b5', name: 'War Banner', component: 'Placed Banner Aura', fields: {
      'effect.512.19417': repeat('25% more Attack damage'),
      'effect.512.19548': repeat('50% increased Accuracy Rating'),
      'effect.512.23577': repeat('25% increased Attack Speed'),
      'effect.512.17076': bannerRadii,
    },
  },
  {
    id: 'sg-480769d9ccbaa713', name: 'Defiance Banner', component: 'Placed Banner Aura', fields: {
      'effect.513.19422': repeat('30% more Armour and Evasion Rating'),
      'effect.513.19550': repeat('30% increased Movement Speed'),
      'effect.513.17076': bannerRadii,
    },
  },
  {
    id: 'sg-cae14e6102ac47af', name: 'Dread Banner', component: 'Placed Banner Aura', fields: {
      'effect.514.19560': repeat('0.5 Flask charges per second'),
      'effect.514.23579': repeat('+4% to all Maximum Elemental Resistances'),
      'effect.514.23581': repeat('60% more Elemental Ailment Threshold'),
      'effect.514.17076': bannerRadii,
    },
  },
];

async function verify(browser, width) {
  const phone = width === 390;
  const context = await browser.newContext({
    viewport: {width, height: phone ? 844 : 960},
    hasTouch: phone, isMobile: phone && engine !== 'firefox', reducedMotion: 'reduce',
  });
  try {
    await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(base + '#page=search-roadmap');
    const query = page.locator('#search-global');
    const source = page.locator('#source-global');
    const category = page.locator('#cat-global');
    await category.selectOption('Skills');
    const activate = locator => phone ? locator.tap() : locator.click();
    for (const {id, name, fields, component, keep} of cards) {
      const q = '1.0.0 ' + name;
      await source.selectOption('ALL');
      await query.fill(q);
      const row = page.locator('#container-global .entry-row[data-eid="' + id + '"]');
      await row.waitFor();
      assert.equal(await row.count(), 1);
      await source.selectOption('NUMERIC');
      assert.equal(await row.count(), 0, name + ' is not an official patch-note numeric profile');
      await source.selectOption('ALL_NUMBERS');
      const open = row.locator('.toggle-label');
      await activate(open);
      const drawer = row.locator('details[data-client-build="27351993"]');
      const summary = drawer.locator(':scope > summary');
      assert.equal(await summary.innerText(), 'From the 1.0 game files', name);
      assert.equal(await drawer.getAttribute('data-client-build'), '27351993', name);
      await activate(summary);
      await drawer.locator('[data-client-content]').waitFor();
      assert.equal(await drawer.getByText(
        'Some stats only. The listed levels don’t tell you whether you can get the gem.',
        {exact: true},
      ).count(), 1, name);
      assert.doesNotMatch(await drawer.innerText(), /27351993/, name + ' keeps the exact build in provenance');

      const bannerSummary = row.getByText('Shared Banner rules · GGG 1.0', {exact: true});
      assert.equal(await bannerSummary.count(), Number(name.endsWith(' Banner')), name);
      if (name.endsWith(' Banner')) {
        await activate(bannerSummary);
        const group = bannerSummary.locator('..');
        assert.match(await group.innerText(),
          /The shared aura radius is 4\.5 m at gem level 4 and 6\.1 m at level 20/);
        assert.equal(await group.getByRole('link', {name: 'Official 1.0 Banner rules ↗'}).getAttribute('href'),
          'https://pathofexile2.com/community/post/683#spirit-skill-changes:~:text=Banner%20Skills%20no%20longer%20have%20a%20shared%20global%20limit');
        assert.equal(await group.locator('[data-steam-field], [data-level]').count(), 0);
        await activate(bannerSummary);
      }
      const keys = await drawer.locator('[data-steam-field]').evaluateAll(nodes =>
        nodes.map(node => node.dataset.steamField).sort());
      assert.deepEqual(keys, ['spirit', ...(keep ? [keep] : []), ...Object.keys(fields)].sort(), name);
      for (const [key, facts] of Object.entries(fields)) {
        const field = drawer.locator('[data-steam-field="' + key + '"]');
        assert.match(await field.innerText(), new RegExp(component, 'i'), key);
        await activate(field.locator('summary'));
        assert.deepEqual(await field.locator('li[data-level]').allTextContents(),
          facts.map((fact, index) => 'Lv ' + (index + 1) + ' — ' + fact), key);
      }
      assert.equal(await row.locator('details[data-client-build="0.5.5.10"] [data-steam-field]').count(), 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      await page.goBack();
      await page.waitForFunction(control =>
        document.querySelector(control)?.getAttribute('aria-expanded') === 'false',
        '#container-global .entry-row[data-eid="' + id + '"] .toggle-label');
      assert.equal(await query.inputValue(), q);
      assert.deepEqual(errors, []);
      console.log(engine, browser.version(), width, id, Object.keys(fields).length, 'all levels and Back passed');
    }
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await browserType.launch();
  try {
    for (const width of [390, 1280]) await verify(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
