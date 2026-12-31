'use strict';
const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE ||
  (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);

const examples = [
  ['skill', '1.0.0 Living Bomb', ['p100-checked-living-bomb']],
  ['support', '1.0.0 Feeding Frenzy II', ['p100-sup-12-feeding-frenzy-ii']],
  ['gear', '1.0.0 The Splinter of Lorrata', ['p100-gear-unique-splinter-of-lorrata']],
  ['multiple', 'Fireball', ['p100-checked-fireball', 'p030-sk-fireball']],
  ['close-name', 'Lorrata', ['p100-gear-unique-splinter-of-lorrata']],
  ['possible-typo', 'Splintr of Lorrata', ['p100-gear-unique-splinter-of-lorrata']],
  ['empty', 'zzkocnoexactprobe', []],
];
const state = page => page.evaluate(async () => {
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
  const chrome = ['.mobile-bar', '.top-chrome'].map(s => document.querySelector(s));
  const edge = Math.max(0, ...chrome.filter(el => el.offsetHeight && getComputedStyle(el).position === 'sticky')
    .map(el => el.getBoundingClientRect().bottom));
  const height = window.visualViewport?.height || innerHeight;
  const box = el => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { top: r.top, bottom: r.bottom, x, y,
      hit: r.top >= edge - .5 && r.bottom <= height + .5 && el.contains(document.elementFromPoint(x, y)) };
  };
  const results = document.getElementById('container-global');
  return {
    input: box(document.getElementById('search-global')),
    opener: box(results.querySelector('.toggle-label')),
    empty: box(results.querySelector('.search-miss [data-search-items]')),
    focus: document.activeElement.id, scroll: scrollY, history: history.length, hash: location.hash,
    rows: Array.from(results.querySelectorAll('[data-eid]'), e => e.dataset.eid),
    labels: document.getElementById('count-global').innerText,
    moved: Boolean(results.closest('.toolbar')),
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  };
});

async function check(browser, width, height, example) {
  const [type, query, ids] = example;
  const phone = width < 700;
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: phone && engine !== 'firefox', hasTouch: phone, reducedMotion: 'reduce',
  });
  try {
    const numbers = [];
    const errors = [];
    await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('request', req => {
      if (/\/data\/(client-numerics|gem-profile-assets)\//.test(req.url())) numbers.push(req.url());
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    const home = page.locator('#page-overview.active #home-build-query');
    const homeHistory = await page.evaluate(() => history.length);
    await home.fill(query);
    assert.deepEqual(numbers, []);
    if (phone) await page.locator('#home-build-search button[type="submit"]').tap();
    else await home.press('Enter');
    await page.waitForURL(base + '#page=search-roadmap');
    await page.waitForFunction(() => document.activeElement.id === 'search-global');
    const initial = await state(page);
    assert.deepEqual(initial.rows, ids, type + ' result identities');
    assert.equal(initial.focus, 'search-global');
    assert.equal(initial.history, homeHistory + 1);
    assert.equal(initial.overflow, false);
    assert(initial.input.hit, type + ' leaves the focused search field hittable: '+JSON.stringify({input:initial.input,action:initial.empty,scroll:initial.scroll,width,height}));
    const exact = ['skill', 'support', 'gear'].includes(type);

    if (!exact) {
      assert(!initial.moved, type + ' retains the ordinary result layout');
      if (type === 'empty') assert(initial.empty?.hit, 'empty search still exposes Search all items');
      else assert(initial.scroll <= 12, type + ' stays at the ordinary top of search');
    }
    if (type === 'possible-typo') assert.match(initial.labels, /possible typo/i);

    // Record all three exact failures on the original before rejecting the viewport.
    if (exact && !initial.opener.hit) {
      return { type, initial, failed: 'The exact Details opener is outside the viewport' };
    }
    if (exact && type === 'skill') {
      // Edit the already focused field with the keyboard. Its visual position must stay usable.
      await page.keyboard.press('End');
      await page.keyboard.press('Backspace');
      const edited = await state(page);
      assert.equal(await page.locator('#search-global').inputValue(), query.slice(0, -1));
      assert.equal(edited.focus, 'search-global');
      assert(edited.input.hit);
      assert(Math.abs(edited.input.top - initial.input.top) <= 2, 'editing must leave the field where the player was typing');
      await page.keyboard.insertText(query.at(-1));
      const restored = await state(page);
      assert.deepEqual(restored.rows, ids);
      assert.equal(restored.history, initial.history);
      assert.equal(restored.focus, 'search-global');
      assert(restored.opener.hit && restored.input.hit, 'returning to the exact query retains the field and result');
    }

    if (exact) {
      const beforeOpen = await state(page);
      // The pointer is sent to the measured onscreen control. There is no automatic test scroll.
      const { x, y } = beforeOpen.opener;
      if (phone) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      const row = page.locator('#container-global [data-eid="' + ids[0] + '"]');
      await row.locator('.entry-detail').waitFor();
      assert.equal(await page.locator('#container-global .entry-row.open').count(), 1);
      assert.equal(await page.evaluate(() => history.length), homeHistory + 2);
      const opened = await state(page);
      assert(Math.abs(opened.scroll - beforeOpen.scroll) <= 2, 'the first tap opens Details without jumping');
      await page.goBack();
      await page.waitForFunction(el => document.activeElement === el, await row.locator('.toggle-label').elementHandle());
      const back = await state(page);
      assert(back.opener.hit && back.input.hit, 'Back restores the same visible opener and search field');
      assert.equal(await row.locator('.toggle-label').getAttribute('aria-expanded'), 'false');
    }

    await page.goBack();
    await page.waitForURL(base);
    await page.waitForFunction(() => document.activeElement.id === 'home-build-query');
    assert.equal(await home.inputValue(), query);
    assert.deepEqual(numbers, [], 'search and row Details do not load unopened gem numbers');
    assert.deepEqual(errors, []);
    return { type, initial };
  } finally {
    await context.close();
  }
}

async function checkNormalHomeReturn(browser, width, height) {
  const phone=width<700,query='Cobra Lash';
  const ids=['p101-index-sk-cobra-lash','p100-sk-new-cobra-lash'];
  const context=await browser.newContext({viewport:{width,height},isMobile:phone&&engine!=='firefox',hasTouch:phone,reducedMotion:'no-preference'});
  try{
    const errors=[];
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base);
    const home=page.locator('#page-overview.active #home-build-query');
    await home.fill(query);
    await page.waitForFunction(()=>document.activeElement.id==='home-build-query');
    const origin=await page.evaluate(()=>({query:document.activeElement.value,scroll:scrollY,history:history.length,hash:location.hash}));
    assert.equal(origin.query,query);
    assert.equal(origin.hash,'');
    await page.keyboard.press('Enter');
    await page.waitForURL(base+'#page=search-roadmap');
    await page.waitForFunction(()=>document.activeElement.id==='search-global');
    const before=await state(page);
    assert.deepEqual(before.rows,ids);
    assert.equal(before.history,origin.history+1);
    // The first 1.0.1 patch-only result is inline; the second is the
    // checked 1.0 detail rail which owns the separate native history visit.
    const first=page.locator('#container-global [data-eid="'+ids[0]+'"]');
    const row=page.locator('#container-global [data-eid="'+ids[1]+'"]'),opener=row.locator('.toggle-label');
    assert.equal(await first.count(),1);
    assert.equal(await row.count(),1);
    assert.equal(await first.getAttribute('data-entry-rail'),null);
    assert.equal(await row.getAttribute('data-entry-rail'),'');
    assert.equal(await first.locator('.source-tag.checked').count(),1);
    assert.equal(await row.locator('.source-tag.checked').count(),1);
    assert.equal(await opener.getAttribute('aria-expanded'),'false');
    await opener.press('Enter');
    await row.locator('.entry-detail').waitFor();
    assert.equal(await opener.getAttribute('aria-expanded'),'true');
    assert.equal(await page.evaluate(()=>history.length),origin.history+2);
    await page.goBack();
    await page.waitForURL(base+'#page=search-roadmap');
    await page.waitForFunction(el=>document.activeElement===el,await opener.elementHandle());
    const back=await state(page);
    assert.deepEqual(back.rows,ids);
    assert.equal(await page.locator('#search-global').inputValue(),query);
    assert.equal(await opener.getAttribute('aria-expanded'),'false');
    await page.goBack();
    await page.waitForURL(base);
    await page.waitForFunction(async()=>{
      const home=document.querySelector('#page-overview.active #home-build-query');
      if(!home||document.activeElement!==home||home.value!=='Cobra Lash')return false;
      if(home.closest('.page-view.active').getAnimations().some(a=>a.pending||a.playState==='running'))return false;
      const measure=()=>{
        const r=home.getBoundingClientRect(),v=window.visualViewport;
        const edge=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
          .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
        const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
        const left=v?.offsetLeft||0,right=left+(v?.width||innerWidth);
        return {y:scrollY,top:r.top,bottom:r.bottom,left:r.left,right:r.right,hit:document.activeElement===home&&r.height>0&&r.width>0&&
          r.top>=edge&&r.bottom<=bottom&&r.left>=left&&r.right<=right&&
          document.documentElement.scrollWidth<=document.documentElement.clientWidth+1&&
          home.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
      };
      const first=measure();
      if(!first.hit)return false;
      for(let i=0;i<4;i++){
        await new Promise(requestAnimationFrame);
        const next=measure();
        if(!next.hit||next.y!==first.y||next.top!==first.top||next.bottom!==first.bottom||next.left!==first.left||next.right!==first.right)return false;
      }
      return true;
    });
    assert.equal(await home.inputValue(),query);
    assert.equal(await page.evaluate(()=>history.length),origin.history+2);
    await page.goForward();
    await page.waitForURL(base+'#page=search-roadmap');
    const forward=await state(page);
    assert.deepEqual(forward.rows,ids);
    assert.equal(await page.locator('#search-global').inputValue(),query);
    assert.equal(await opener.getAttribute('aria-expanded'),'false');
    assert.equal(forward.history,origin.history+2);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({engine,width,height,normalHomeReturn:true,origin,rows:ids}));
  }finally{await context.close();}
}

(async () => {
  const browser = await browserType.launch({ executablePath });
  let failed = false;
  try {
    for (const [width, height] of [[320, 568], [390, 844], [1920, 1080]]) {
      const layouts = [];
      for (const example of examples) {
        try {
          const { type, initial, failed: reason } = await check(browser, width, height, example);
          layouts.push({ type, input: initial.input, opener: initial.opener, scroll: initial.scroll, reason });
          if (reason) failed = true;
        } catch (error) {
          console.error('FAIL', engine, width, example[0], error);
          failed = true;
        }
      }
      console.log(JSON.stringify({ engine, version: browser.version(), width, height, layouts }));
    }
    for(const [width,height] of [[320,568],[390,844],[1363,936]]){
      try{await checkNormalHomeReturn(browser,width,height);}
      catch(error){console.error('FAIL',engine,width,'normal Home return',error);failed=true;}
    }
  } finally {
    await browser.close();
  }
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
