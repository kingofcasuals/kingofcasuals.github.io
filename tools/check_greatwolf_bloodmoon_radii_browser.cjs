const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const notes = [
  [
    "Charge trigger",
    "Generating an Endurance Charge with a supported skill makes your next 1 Attack trigger Bloodmoon Beams."
  ],
  [
    "Base Bloodmoon Beam impact radius",
    "Each triggered Bloodmoon Beam has a base impact radius of 1.6 metres. This is the area each beam hits, not its target-search radius."
  ],
  [
    "Base Bloodmoon Beam target-search radius",
    "The triggered effect searches within 6 metres of you for its targets. This is not an area around the first target or the radius of the beam hit."
  ]
];
(async () => {
  const b = await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
  try {
    for (const width of [390,1440]) {
      const phone = width < 500;
      const p = await b.newPage({viewport:{width,height:850},hasTouch:phone});
      p.setDefaultTimeout(30000);
      await p.route('**/*',r => r.request().url().startsWith(base) && !['image','media','font'].includes(r.request().resourceType()) ? r.continue() : r.abort());
      await p.goto(base+'#p100-sup-new-greatwolf-s-bane',{waitUntil:'domcontentloaded'});
      const row = p.locator('.page-view.active .entry-row.open[data-eid=p100-sup-new-greatwolf-s-bane]');
      await row.waitFor();
      const observations = row.locator('details[data-client-build="1.0.0.2"]');
      assert.equal(await observations.count(),1);
      const d = observations.first();
      assert.equal(await d.getAttribute('open'),null);
      if (phone && engine==='chromium') await d.locator('summary').tap();
      else await d.locator('summary').press('Enter');
      await d.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
      const text = (await d.innerText()).replace(/\s+/g,' ');
      for (const [label,body] of notes) {
        assert.ok(text.includes(label));
        assert.ok(text.includes(body));
      }
      assert.equal(await d.getByRole('link',{name:'English Bloodmoon Beam description',exact:true}).getAttribute('href'),'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/69/statdescriptions.bundle.bin');
      assert.equal(await d.getByRole('table').count(),0);
      assert.doesNotMatch(text,/950|200 ms|0\.2 seconds|additional targets|Corrupted Blood|Archive|historical/i);
      console.log('PASS',engine,width,'parent charge trigger preserved, separate Bloodmoon Beam radii and exact client evidence');
      await p.close();
    }
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
