const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const expected = [
 ['1.0.0 Hotfix 2 ↗','https://pathofexile2.com/community/post/2301','2026-12-12T00:40:00Z','Dec 11, 6:40 p.m. Central',6],
 ['1.0.0 Hotfix ↗','https://pathofexile2.com/community/post/1956','2026-12-11','Dec 11',4]
];
const overflow = p => p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
async function sources(section) {
 const links = section.locator('a[href^="https://pathofexile2.com/community/post/"]');
 const dates = section.locator('time');
 assert.deepEqual(await links.allTextContents(), expected.map(r=>r[0]));
 assert.deepEqual(await dates.allTextContents(), expected.map(r=>r[3]));
 for (const [index,[label,href,datetime,date,crashes]] of expected.entries()) {
  assert.equal(await section.getByRole('link',{name:label,exact:true}).getAttribute('href'), href);
  assert.equal(await dates.nth(index).getAttribute('datetime'), datetime);
  const counts = new RegExp(label.replaceAll('.','\\.')+'[^]*?(?:fixed|Fixed) '+crashes+' instance crashes and 2 client crashes');
  const text = section.locator('ol > li').nth(index);
  assert.match(await (await section.locator('ol > li').count() ? text : section).innerText(), counts);
 }
}
(async () => {
 const b = await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of [390,1440]) {
   const context = await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
   await context.route('**/*', r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p = await context.newPage();
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const banner = p.locator('#page-overview.active #home-launch-stability');
   await banner.waitFor();
   const copy = (await banner.innerText()).replace(/\s+/g,' ');
   assert.match(copy,/^Launch hotfixes:/);
   assert.match(copy,/stray Conquerors New Recruit notifications in Standard and Early Access/);
   assert.match(copy,/unusable third Weapon Set appearing when locking weapons/);
   assert.doesNotMatch(copy,/Orb of Storms?|Earthquake|1\.0\.0\.2/);
   await sources(banner);
   assert.equal(await banner.getByRole('link',{name:/Official launch updates/}).getAttribute('href'),'https://pathofexile2.com/news/1758');
   assert.ok(await overflow(p));
   const historyLink = banner.getByRole('link',{name:/Hotfix details in 1\.x patch history/});
   assert.equal(await historyLink.getAttribute('href'),'#page=p100');
   await historyLink.press('Enter');
   const view = p.locator('#page-p100.active');
   const hotfixes = view.getByRole('region',{name:'1.0.0 hotfixes',exact:true});
   await hotfixes.waitFor();
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.equal(await hotfixes.getAttribute('id'),'launch-hotfixes');
   await sources(hotfixes);
   const changed = hotfixes.locator('ol > li').nth(0);
   const latest = await changed.innerText();
   assert.match(latest,/stray Conquerors New Recruit notifications in Standard and Early Access/);
   assert.match(latest,/unusable third Weapon Set.*display bug, not the extra Weapon Set granted by Master at Arms’ Manifold Master/);
   assert.equal(await hotfixes.locator('[data-eid],[data-amendment-entry]').count(),0);
   assert.ok(await overflow(p));
   await p.goBack({waitUntil:'commit'});
   await banner.waitFor();
   const amendmentLink = p.locator('#home-latest-amendments');
   assert.equal(await amendmentLink.getAttribute('href'),'#updates=1.0.0');
   await amendmentLink.press('Enter');
   const amendments = view.locator('#patch-note-revisions details[id="note-revisions-1.0.0"][open]');
   await amendments.waitFor();
   assert.equal(new URL(p.url()).hash,'#updates=1.0.0');
   assert.ok(await amendments.locator('[data-amendment-entry]').count()>0);
   assert.equal(await amendments.getByRole('link',{name:/1\.0\.0 Hotfix/}).count(),0);
   assert.equal(await amendments.locator('#launch-hotfixes').count(),0);
   assert.equal(await view.locator('#home-launch-stability').count(),0);
   const cold = await context.newPage();
   await cold.goto(base+'#page=p100',{waitUntil:'domcontentloaded'});
   await cold.locator('#page-p100.active #launch-hotfixes').waitFor();
   await sources(cold.locator('#launch-hotfixes'));
   await context.close();
   console.log('PASS',engine,width,'Home links and separate hotfix dates/counts, History direct route, phantom-set scope, distinct amendments, no overflow');
  }
 } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
