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
  for (const width of [320, 390, 1080, 1081, 1280, 2048]) {
   const context = await b.newContext({viewport:{width,height:width<1081?600:850},hasTouch:width<600,reducedMotion:'reduce'});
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
     await p.waitForFunction(() => {
      const nav=document.querySelector('#container-p100 .result-pager');
      const r=nav.getBoundingClientRect();
      const sticky=document.querySelector('.top-chrome');
      const mobile=document.querySelector('.mobile-bar');
      const bar=getComputedStyle(sticky).position==='sticky'?sticky:mobile;
      const bottom=bar.offsetHeight?bar.getBoundingClientRect().bottom:0;
      if(Math.ceil(r.top)<Math.floor(bottom)||r.bottom>innerHeight)return false;
      return [...nav.querySelectorAll('button')].every(button=>{
       const b=button.getBoundingClientRect();
       return button.contains(document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2));
      });
     });
     assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto','reduced motion remains active');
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
    if(width<600)await bottomNext.tap();else await bottomNext.press('Enter');
    await checkPage(2);
    const search = p.getByRole('textbox',{name:'Search patch changes'});
    await search.fill('qzk no matched result 933931 zqx'); await search.press('End');
    assert.equal(await active(search),true,'typing must never move focus to the pager');
    await result.getByRole('button',{name:'Reset',exact:true}).press('Enter');
    assert.equal(await active(search),true,'empty-results Reset returns to the search input');
    const quick=p.getByRole('group',{name:'Quick patch category',exact:true});
    const category=p.getByRole('combobox',{name:'Patch category',exact:true});
    const selected=async(expected,value)=>{
     const pressed=quick.locator('button[aria-pressed="true"]');
     assert.equal(await pressed.count(),1);
     assert.equal(await pressed.innerText(),expected);
     assert.equal(await quick.locator('button.active[aria-pressed="true"]').count(),1);
     assert.equal(await category.inputValue(),value);
    };
    await selected('All','ALL');
    const weapons=quick.getByRole('button',{name:'Weapons',exact:true});
    await weapons.press('Space');await selected('Weapons','Weapons');assert.equal(await active(weapons),true);
    await category.selectOption('Unique Items');await selected('Uniques','Unique Items');
    await search.fill('qzk no matched result 933931 zqx');
    await result.getByRole('button',{name:'Reset',exact:true}).press('Enter');
    await selected('All','ALL');
    assert.equal(await active(search),true);
    assert.equal(p.url(),base+'#patch=1.0.0','pagination does not create history');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'px: pager focus and hit-testing, keyboard/touch order, sticky offset, synchronized quick categories and Reset.');
   } finally {await context.close();}
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
