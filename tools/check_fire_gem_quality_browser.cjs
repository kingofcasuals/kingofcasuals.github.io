const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const clientCdn = 'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/';
const cases = [
  [
    "p100-checked-fireball",
    "Fireball",
    "Fireball’s primary cast gains +10% chance to fire 2 additional projectiles. This is not an explosion radius or secondary projectile bonus.",
    2,
    "English Fireball skill description",
    "2C/statdescriptions.bundle.bin",
    12,
    "Base Mana cost"
  ],
  [
    "p100-checked-flameblast",
    "Flameblast",
    "Flameblast gains 20% more cast speed.",
    1,
    "English active skill descriptions",
    "3B/statdescriptions.bundle.bin",
    11,
    "Base Fire damage"
  ],
  [
    "p100-checked-incinerate",
    "Incinerate",
    "Incinerate gains 20% more Ignite duration. This is separate from its Ignited Ground duration.",
    1,
    "English Incinerate primary skill description",
    "BB/statdescriptions.bundle.bin",
    12,
    "Base Fire damage over time"
  ],
  [
    "p100-checked-living-bomb",
    "Living Bomb",
    "Living Bomb inflicts 20% more Flammability Magnitude.",
    2,
    "English Living Bomb primary skill description",
    "66/statdescriptions.bundle.bin",
    12,
    "Base Mana cost"
  ]
];

(async () => {
  const b = await browser.launch({executablePath: process.env.GUIDE_BROWSER_EXECUTABLE || process.env.CHROMIUM_EXECUTABLE});
  try {
    for (const width of [390, 1440]) {
      const ctx = await b.newContext({viewport: {width, height: 850}, reducedMotion: 'reduce'});

      try {
        for (const [id, name, note, tables, englishLabel, englishPath, sourceCount, tableTitle] of cases) {
          const p = await ctx.newPage();
          await p.route("**/*", r => r.request().url().startsWith(base) && !["image", "font", "media"].includes(r.request().resourceType()) ? r.continue() : r.abort());
          const req = [];
          const watch = x => { if (x.url().includes('/data/client-numerics/')) req.push(x.url()); };
          p.on('request', watch);
          await p.goto(base + '#' + id, {waitUntil: 'domcontentloaded'});
          const row = p.locator('.page-view.active .entry-row.open[data-eid="' + id + '"]');
          const d = row.locator('details[data-client-build="1.0.0.2"]');
          const summary = d.locator('summary');
          await summary.waitFor();
          assert.equal(await d.count(), 1, id);
          assert.equal(await d.getAttribute('open'), null, id);
          assert.deepEqual(req, [], id);
          await summary.press('Enter');
          await d.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
          const lines = await d.locator('[data-client-content] > ul > li').allTextContents();
          assert.deepEqual(lines.filter(x => /quality/i.test(x)), ['At 20% gem quality: ' + note], id);
          assert.equal(await d.getByRole('link', {name: 'Gem quality values', exact: true}).getAttribute('href'), clientCdn + '1C/statdescriptions.bundle.bin');
          assert.equal(await d.getByRole('link', {name: englishLabel, exact: true}).getAttribute('href'), clientCdn + englishPath);
          assert.equal(await d.locator('.source-line a').count(), sourceCount, id);
          assert.equal(await d.getByRole('table').count(), tables, id);
          assert.equal(req.length, 1, id);
          assert.match(await d.getByRole('table').first().getAttribute('aria-label'), new RegExp('^' + name + ': ' + tableTitle));
          if (id.endsWith('incinerate')) {
            assert.equal(await d.getByRole('link', {name: 'English Incinerate Ignited Ground description', exact: true}).getAttribute('href'), clientCdn + 'D8/statdescriptions.bundle.bin');
          }
          p.off('request', watch);
          await p.close();
        }
      } finally { await ctx.close(); }
      console.log('PASS', engine, width, 'four exact Fire quality endpoints, current client source links, and unchanged table count');
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
