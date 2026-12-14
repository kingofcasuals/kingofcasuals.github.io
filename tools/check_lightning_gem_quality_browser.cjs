const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const clientCdn = 'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/';
const cases = [
  ['p100-checked-arc', 'Arc', 'The primary Arc chains 2 additional times. This is separate from any Lightning Infusion bonus.', 3, 'English skill descriptions', '4C/statdescriptions.bundle.bin'],
  ['p100-checked-ball-lightning', 'Ball Lightning', 'The primary Ball Lightning’s bolts can target enemies 0.4 metres farther away. This does not change the Fire Infusion explosion or Ignited Ground radius.', 3, 'English Ball Lightning primary skill description', '44/statdescriptions.bundle.bin'],
  ['p100-checked-orb-of-storms', 'Orb of Storms', 'Orb of Storms chains 3 additional times.', 3, 'English Orb of Storms skill description', '1F/statdescriptions.bundle.bin']
];

(async () => {
  const b = await browser.launch({executablePath: process.env.GUIDE_BROWSER_EXECUTABLE || process.env.CHROMIUM_EXECUTABLE});
  try {
    for (const width of [390, 1440]) {
      const ctx = await b.newContext({viewport: {width, height: 850}, reducedMotion: 'reduce'});
      const p = await ctx.newPage();
      try {
        await p.route('**/*', r => r.request().url().startsWith(base) && !['image', 'font', 'media'].includes(r.request().resourceType()) ? r.continue() : r.abort());
        for (const [id, name, note, tables, englishLabel, englishPath] of cases) {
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
          assert.equal(await d.locator('.source-line a').count(), 12, id);
          assert.equal(await d.getByRole('table').count(), tables, id);
          assert.equal(req.length, 1, id);
          assert.match(await d.getByRole('table').first().getAttribute('aria-label'), new RegExp('^' + name + ': Base Mana cost'));
          p.off('request', watch);
        }
      } finally { await ctx.close(); }
      console.log('PASS', engine, width, 'three exact quality endpoints, current client source links, and unchanged table count');
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
