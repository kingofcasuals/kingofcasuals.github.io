const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(engine)) throw Error('Unknown browser engine: ' + engine);
if (!process.argv[2]) throw Error('Usage: node tools/check_result_pager_focus_browser.cjs PREVIEW_URL');
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
const base = new URL('/', process.argv[2]).href;

(async () => {
 const b = await browser.launch({executablePath});
 try {
  for (const width of [360, 390, 412]) {
   const context = await b.newContext({viewport:{width,height:600},hasTouch:true,reducedMotion:'reduce'});
   try {
    await context.route('**/*', req => req.request().url().startsWith(base) ? req.continue() : req.abort());
    const p = await context.newPage(); p.setDefaultTimeout(10000);
    await p.goto(base+'#patch=1.0.0',{waitUntil:'domcontentloaded'});
    const result = p.getByRole('region',{name:'Patch search results'});
    const navs = result.locator('.result-pager');
    const top = navs.first(), bottom = navs.last();
    const next = top.getByRole('button',{name:/Next/}), previous = top.getByRole('button',{name:/Previous/});
    const active = locator => locator.evaluate(el => el === document.activeElement);
    const checkPage = async page => {
     await p.waitForFunction(expected => document.querySelector('#container-p100 .result-pager')?.getAttribute('aria-label')?.startsWith(expected), 'Result pages: Page '+page+' of ');
     const current = new RegExp('^Result pages: Page '+page+' of ');
     const end = new RegExp('^Result pages at end: Page '+page+' of ');
     assert.match(await top.getAttribute('aria-label'), current);
     assert.match(await bottom.getAttribute('aria-label'), end);
     assert.equal(await active(top), true);
     assert.equal(await p.evaluate(() => {
      const target=document.querySelector('#container-p100 .result-pager'), m=document.querySelector('.mobile-bar');
      return Math.ceil(target.getBoundingClientRect().top) >= Math.floor(m.offsetHeight ? m.getBoundingClientRect().bottom : 0);
     }),true,'focused controls must not be behind the phone bar');
    };
    await next.press('Enter'); await checkPage(2);
    await p.keyboard.press('Tab'); assert.equal(await active(previous),true);
    await previous.press('Space'); await checkPage(1);
    await p.keyboard.press('Tab'); assert.equal(await active(next),true,'skip the disabled Previous button on first page');
    // Complete the user's long scroll before a touch; Chromium can otherwise
    // synthesize click on a different row while the viewport is still moving.
    const bottomNext = bottom.getByRole('button',{name:/Next/});
    await bottomNext.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => {
     const btn=document.querySelector('#container-p100 .result-pager:last-child button:last-child');
     const r=btn?.getBoundingClientRect();
     return r&&r.top>=0&&r.bottom<=innerHeight;
    });
    await bottomNext.tap(); await checkPage(2);
    const search = p.getByRole('textbox',{name:'Search patch changes'});
    await search.fill('qzk no matched result 933931 zqx'); await search.press('End');
    assert.equal(await active(search),true,'typing must never move focus to the pager');
    await result.getByRole('button',{name:'Reset',exact:true}).press('Enter');
    assert.equal(await active(search),true,'empty-results Reset returns to the search input');
    assert.equal(p.url(),base+'#patch=1.0.0','pagination does not create history');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'px: pager focus, keyboard order, touch, empty reset and sticky-bar offset.');
   } finally {await context.close();}
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
