const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
(async () => {
 const b = await browser.launch({executablePath: process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of [390,1440]) {
   const p = await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base);
   const banner = p.locator('#page-overview.active #home-launch-stability');
   await banner.waitFor();
   const copy=(await banner.innerText()).replace(/\s+/g,' ');
   assert.match(copy,/Launch stability: GGG’s 1\.0\.0 Hotfix 2.*fixed 6 instance crashes and 2 client crashes/);
   assert.match(copy,/stray Conquerors New Recruit notifications in Standard and Early Access/);
   assert.match(copy,/unusable third Weapon Set appearing when locking weapons/);
   assert.doesNotMatch(copy,/Orb of Storms?|Earthquake|1\.0\.0\.2/);
   assert.equal(await banner.getByRole('link',{name:/^1\.0\.0 Hotfix 2/}).getAttribute('href'),'https://pathofexile2.com/community/post/2301');
   assert.equal(await banner.locator('time').innerText(),'Dec 11, 6:40 p.m. Central');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal(await banner.locator('time').getAttribute('datetime'),'2026-12-12T00:40:00Z');
   assert.equal(await banner.getByRole('link',{name:/Official launch updates/}).getAttribute('href'),'https://pathofexile2.com/news/1758');
   assert.equal(await p.locator('#home-latest-amendments').getAttribute('href'),'#updates=1.0.0');
   await p.locator('#home-latest-amendments').press('Enter');
   await p.locator('#page-p100.active').waitFor();
   assert.equal(await p.locator('.page-view.active').getByText('Launch stability:',{exact:true}).count(),0);
   console.log('PASS',engine,width,'cold Home stability update; primary link; Latest amendments remains separate');
   await p.close();
  }
 } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
