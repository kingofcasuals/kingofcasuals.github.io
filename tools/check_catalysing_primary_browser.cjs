const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const source = 'https://pathofexile2.com/community/post/683/comment/1831';
const cards = [
  ['Catalysing Elements', 'p100-sup-sys1-catalysing-elements', /triggered skill has a 0.5-second cooldown at all levels and deals 25% more damage at level 1/, false]
];
(async () => {
  const b = await browser.launch({executablePath: process.env.GUIDE_BROWSER_EXECUTABLE});
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({viewport: {width, height: 850}, reducedMotion: 'reduce'});
      await p.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const row = id => p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
      async function check(card, r) {
        const [name,, figure, historical] = card;
        assert.match(await r.locator('.plain-take').innerText(), /GGG 1\.0 patch notes \(partial\):/);
        assert.match(await r.locator('.plain-take').innerText(), figure);
        assert.equal(await r.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'), source+'#:~:text=Catalysing%20Elements%3A%20Triggered%20skill');
        assert.equal(await r.getByRole('link',{name:/Full patch notes/}).getAttribute('href'), source);
        assert.equal(await r.locator('.gem-number-drawer').count(), 0);
        const current = r.locator('details[data-client-build="1.0.0.2"]');
        assert.equal(await current.count(), 1);
        await current.locator('summary').press('Enter');
        await current.getByText(/triggered Elemental Discharge has a 2-metre base radius/).waitFor();
        assert.doesNotMatch(await current.innerText(), /0.5-second cooldown|25% more damage/);
        assert.match(await current.innerText(), /not patch-note changes/);
        assert.match(await current.getByRole('link',{name:'English triggered skill description'}).getAttribute('href'), /1\.0\.0\.2\/Bundles2\/Folders\/data\/58\/statdescriptions\.bundle\.bin$/);
        await r.getByText(/not a damage bonus to the supported skill/).waitFor();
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
        assert.equal(await details.count(),0,'official patch prose does not create a profile');
        await scope.selectOption('ALL_NUMBERS');
        assert.equal(await details.count(),1,'the exact current radius qualifies for Any numbers, not the GGG-only profile filter');
        await scope.selectOption('ALL');
        await details.press('Enter');
        await check(card,row(id));
      }
      console.log('PASS',engine,width,'Catalysing Elements official partial text separate from current-only radius, exact and Search links, no official numerical profile');
      await p.close();
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
