const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const source = 'https://pathofexile2.com/community/post/683/comment/1831';
const officialProfile = 'p100-sup-10-eonyr-s-thunder';
const cards = [
  ["Dreamer's Knell", 'p100-sup-2-dreamer-s-toll', /40–125% of weapon damage at level 20/, true],
  ["Eonyr's Thunder", 'p100-sup-10-eonyr-s-thunder', /15% of corpse maximum Life as Lightning Damage; 2-metre radius/, false]
];
(async () => {
  const b = await browser.launch({executablePath: process.env.GUIDE_BROWSER_EXECUTABLE});
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({viewport: {width, height: 850}, reducedMotion: 'reduce'});
      await p.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const row = id => p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
      async function check(card, r) {
        const [name,id,figure,historical] = card;
        assert.match(await r.locator('.plain-take').innerText(), /GGG 1\.0 patch notes \(partial\):/);
        assert.match(await r.locator('.plain-take').innerText(), figure);
        assert.equal(await r.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'), source+'#:~:text='+encodeURIComponent(name).replaceAll("'",'%27'));
        assert.equal(await r.getByRole('link',{name:/Full patch notes/}).getAttribute('href'), source);
        assert.equal(await r.locator('details[data-client-build="1.0.0.2"]').count(), 1);
        const numeric = r.locator('details[data-gem-version="1.0.0"]');
        assert.equal(await numeric.count(), Number(id === officialProfile));
        if (id === officialProfile) {
          assert.equal(await numeric.evaluate(el => el.open), false);
          await numeric.locator('summary').press('Enter');
          await numeric.getByRole('table', {name: "Gem stat comparison for Eonyr's Thunder in patch 1.0.0"}).waitFor();
          assert.equal(await numeric.locator('.gem-number-source a').getAttribute('href'), source+'#:~:text=Eonyr%27s%20Thunder%3A%20The%20triggered%20Explosion');
          assert.equal(await r.locator('details[data-client-build="1.0.0.2"]').evaluate(el => el.open), false);
        }
        const h = r.locator('details[data-client-build="0.5.5.10"]');
        assert.equal(await h.count(), Number(historical));
        if (historical) {
          await h.locator('summary').press('Enter');
          await h.getByText(/Bell lasts 8 seconds.*1-metre radius/).waitFor();
          assert.match(await h.innerText(), /not 1\.0 values/);
        }
      }
      for (const card of cards) {
        const [name,id,,historical] = card;
        await p.goto(base+'#'+id);
        await row(id).waitFor();
        await check(card,row(id));
        await p.goto(base+'#page=search-roadmap');
        const g = p.locator('#page-search-roadmap.active');
        await g.locator('#search-global').fill(name);
        const scope = g.locator('#source-global');
        await scope.selectOption('NUMERIC');
        const details = g.locator('.entry-row[data-eid="'+id+'"]').getByRole('button',{name:'Details for '+name,exact:true});
        assert.equal(await details.count(),Number(id===officialProfile),'GGG filter requires a structured official profile, not patch prose');
        await scope.selectOption('ALL_NUMBERS');
        assert.equal(await details.count(),1,'Any numbers includes both exact sources and client observations');
        await scope.selectOption('ALL');
        await details.press('Enter');
        await check(card,row(id));
      }
      console.log('PASS',engine,width,'both exact and Search primary links, patch prose, current and historical separation');
      await p.close();
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
