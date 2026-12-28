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
    const category=p.getByRole('combobox',{name:'Patch category',exact:true});
    assert.equal(await category.count(),1);
    assert.equal(await p.getByRole('group',{name:'Quick patch category',exact:true}).count(),0);
    const rows=require('../docs/poe2/ledger.json').entries;
    const matches=(e,value)=>value==='ALL'||(value==='Weapons'?(e.cat==='Weapons'||(e.cat==='Unique Items'&&Array.isArray(e.weapon_family)&&e.weapon_family.length>0)):(e.cat===value||(e.related_cats||[]).includes(value)));
    const selected=async value=>{
     assert.equal(await category.inputValue(),value);
     const source=await p.locator('#source-p100').inputValue();
     assert.ok(['ALL','CHECKED'].includes(source));
     const version=await p.locator('#ver-p100').inputValue();
     const expected=rows.filter(e=>(version==='ALL'?/^1\.\d+\.\d+(?:[a-z]+(?:\d+)?)?$/i.test(e.ver):e.ver===version)&&(source==='ALL'||/^(Checked|Confirmed)/.test(e.source_status))&&matches(e,value));
     assert.equal(await p.locator('#count-p100').innerText(),expected.length?'Showing 1–'+Math.min(25,expected.length)+' of '+expected.length+' matches':'0 matches');
     const actual=await result.locator('.entry-row').evaluateAll(els=>els.map(el=>el.dataset.eid));
     assert.equal(actual.length,Math.min(25,expected.length));
     assert.ok(actual.every(id=>expected.some(e=>e.id===id)));
    };
    assert.equal(await p.locator('#ver-p100').inputValue(),'ALL');
    await selected('ALL');
    await category.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await category.press('Tab');await p.keyboard.press('Shift+Tab');
    assert.equal(await active(category),true);
    assert.ok(await category.evaluate(el=>{
     const r=el.getBoundingClientRect();
     return r.width>=44&&r.height>=44&&el.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2));
    }));
    await category.selectOption('Weapons');await selected('Weapons');assert.equal(await active(category),true);
    assert.ok(await p.locator('#weapon-family-p100').isVisible());
    await category.selectOption('Unique Items');await selected('Unique Items');
    assert.equal(await p.locator('#weapon-family-p100').isVisible(),false);
    await search.fill('qzk no matched result 933931 zqx');
    await result.getByRole('button',{name:'Reset',exact:true}).press('Enter');
    assert.equal(await p.locator('#ver-p100').inputValue(),'ALL');
    await selected('ALL');
    assert.equal(await active(search),true);
    assert.equal(p.url(),base+'#patch=1.0.0','pagination does not create history');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS '+engine+' '+width+'px: pager focus and hit-testing, keyboard/touch order, sticky offset, single category control and Reset.');
   } finally {await context.close();}
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
