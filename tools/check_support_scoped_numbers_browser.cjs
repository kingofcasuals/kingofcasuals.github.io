const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const cases = [
  ['p100-sup-new-inner-rage', ['100% of the Darkness they consume', '110% is the multiplier stored'], 'English stat descriptions'],
  ['p100-sup-new-wasting-hex', ['Wasting Torment', 'base duration of 8 seconds', '130% is the multiplier stored'], 'English Wasting Torment debuff description'],
  ['p100-sup-new-volatile-shades', ['Shade Explosion triggered on death', 'base radius of 1.6 metres', 'not the supported skill’s own area', 'Modifiers to Shade damage also apply to the explosion’s damage', '120% is the multiplier stored'], 'English Shade Explosion description'],
  ['p100-sup-2', ['Fiery Explosion damage conversion', '100% of its Physical Damage to Fire'], 'English triggered skill description'],
  ['p100-sup-11-long-fuse', ['Long Fuse I: Detonations from supported skills deal 30% more damage. Supported skills have 50% increased detonation time.', 'Long Fuse II: Detonations from supported skills deal 35% more damage. Supported skills have 70% increased detonation time.'], 'English gem descriptions'],
  ['p100-sup-3-brutality-iii-brute-force', ['formerly Brutality III', '30% more Physical Damage'], 'English gem descriptions'],
  ['p100-checked-nova-projectiles-ii-burst-nova', ['formerly Nova Projectiles II', '6 additional projectiles in a circle', '50% less damage'], 'English gem descriptions'],
  ['p100-sk-10', ['Corrupting Cry I only', 'Warcries have 30% less Area of Effect', 'not a Corrupting Cry II value'], 'English gem descriptions'],
  ['p100-support-review-armour-demolish-i', ['Armour Demolisher I', '50% more Armour'], 'English gem descriptions'],
  ['p100-support-review-armour-demolish-ii', ['Armour Demolisher II', '70% more Armour'], 'English gem descriptions']
];
const stale = {
  'p100-sup-2': /1\.4 metre|1\.6 metre|30% of default|145% attack/i,
  'p100-sk-10': /21[–-]|1033|50% more Corrupted Blood|50% less Corrupted Blood/i,
  'p100-sup-new-wasting-hex': /per second|damage per|cooldown/i,
  'p100-sup-new-volatile-shades': /per second|damage per|cooldown|chance to|damage multiplier/i,
  'p100-sup-3-brutality-iii-brute-force': /ignore physical damage reduction/i
};
(async () => {
  const b = await browser.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE || process.env.CHROMIUM_EXECUTABLE });
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
      p.setDefaultTimeout(30000);
      await p.route('**/*', r => r.request().url().startsWith(base) && !['image','font','media'].includes(r.request().resourceType()) ? r.continue() : r.abort());
      for (const [id, phrases, sourceLabel] of cases) {
        const requests = [];
        const watch = req => { if (req.url().includes('/data/client-numerics/')) requests.push(req.url()); };
        p.on('request', watch);
        await p.goto(base+'#'+id, { waitUntil: 'domcontentloaded' });
        const row = p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
        const current = row.locator('details[data-client-build="1.0.0.2"]');
        const summary = current.locator('summary');
        await summary.waitFor();
        assert.equal(await current.count(), 1, id);
        assert.equal(await current.getAttribute('open'), null, id);
        assert.equal(requests.length, 0, id+' fetched numbers before the drawer opened');
        await summary.press('Enter');
        await current.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
        const text = (await current.innerText()).replace(/\s+/g, ' ');
        for (const phrase of phrases) assert.ok(text.includes(phrase), id+' missing '+phrase+' in '+text);
        assert.equal(await current.getByRole('table').count(), 0, id);
        const href = await current.getByRole('link', { name: sourceLabel, exact: true }).getAttribute('href');
        assert.match(href, /^https:\/\/patch-poe2\.poecdn\.com\/1\.0\.0\.2\/Bundles2\//, id);
        if (id === 'p100-sup-new-volatile-shades') assert.equal(href, 'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/1F/statdescriptions.bundle.bin');
        if (stale[id]) assert.doesNotMatch(text, stale[id], id);
        if (id === 'p100-sup-2') {
          const history = row.locator('details[data-client-build="0.5.5.10"]');
          assert.equal(await history.count(), 1);
          await history.locator('summary').press('Enter');
          await history.getByText(/These numbers are from the 0\.5\.5\.10 game files/).waitFor();
          assert.match(await history.innerText(), /1\.4[- ]metres?/);
        }
        p.off('request', watch);
      }
      await p.goto(base+'#p100-sup-new-shattering-parry', { waitUntil: 'domcontentloaded' });
      const hold = p.locator('.page-view.active .entry-row.open[data-eid="p100-sup-new-shattering-parry"]');
      await hold.waitFor();
      assert.equal(await hold.locator('details[data-client-build="1.0.0.2"]').count(), 0, 'Shattering Parry internal level mapping is held');
      await p.close();
      console.log('PASS', engine, width, 'ten scoped Support records, historical independence, and no new Shattering Parry table');
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
