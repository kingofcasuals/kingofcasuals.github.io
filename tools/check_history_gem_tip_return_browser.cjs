const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createHash} = require('node:crypto');

const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE ||
  (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
const nativeFont = process.env.GUIDE_HISTORY_NATIVE_FONT === '25';
const opener = '#page-p100.active a[href="#gem-reshaping-tip"]';
const tip = '#page-tips.active #gem-reshaping-details';

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function details(page) {
  await page.locator(tip + '[open]').waitFor();
  const state = await page.locator(tip).evaluate(element => {
    const summary = element.querySelector('summary');
    return { focus: document.activeElement === summary, length: history.length, hash: location.hash };
  });
  assert.equal(state.hash, '#gem-reshaping-tip');
  assert.equal(state.focus, true, 'the existing Tips summary is focused on arrival');
  return state;
}

async function origin(page) {
  return page.locator(opener).evaluate(link => {
    const rect = link.getBoundingClientRect();
    const hittable = Array.from(link.getClientRects()).some(box => link.contains(
      document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    ));
    return {
      hash: location.hash, length: history.length, y: scrollY, top: rect.top,
      focus: document.activeElement === link, hit: hittable,
      filters: Object.fromEntries(['search', 'ver', 'cat', 'source'].map(name => [
        name, document.getElementById(name + '-p100').value
      ])),
      resultIds: Array.from(document.querySelectorAll('#container-p100 .entry-row[data-eid]'), row => row.dataset.eid)
    };
  });
}

// Use actual computed colors and composite translucent ancestor backgrounds.
async function assertProseContrast(page, selector, count) {
  const records=await page.locator(selector).evaluateAll(links=>links.map(link=>{
    const parse=color=>(color.match(/[0-9.]+/g)||[]).map(Number);
    const composite=(fg,bg)=>fg.slice(0,3).map((v,i)=>v*(fg[3]??1)+bg[i]*(1-(fg[3]??1)));
    const lum=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;})
      .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const stack=[];let node=link;
    while(node){const bg=parse(getComputedStyle(node).backgroundColor);stack.push(bg);if((bg[3]??1)===1)break;node=node.parentElement;}
    let bg=[255,255,255];for(const layer of stack.reverse())bg=composite(layer,bg);
    const css=getComputedStyle(link),fg=composite(parse(css.color),bg);
    return {href:link.getAttribute('href'),color:css.color,background:bg,ratio:(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05),
      underline:css.textDecorationLine.includes('underline'),focus:document.activeElement===link,hover:link.matches(':hover'),
      authoredGroup:link.closest('article,aside')?.id||null,artSlot:link.closest('[data-gear-art]')?.dataset.gearArt||null,
      artKind:link.closest('[data-entry-art-fallback]')?'fallback':link.closest('[data-entry-art] figcaption')?'credit':null};
  }));
  if(count!==null)assert.equal(records.length,count,selector);
  for(const record of records)assert.ok(record.href&&record.ratio>=4.5&&record.underline,JSON.stringify({selector,record}));
  return records;
}

// Opening this existing disclosure also starts asynchronous entry-art modules.
// Keep the exact authored inventory separate from optional credit/fallback
// copies, and contrast-test every actual matching href from the same sample.
const gearCreditHrefs=Object.freeze({
 'p100-gear-unique-twisted-empyrean':'https://poe2db.tw/us/Twisted_Empyrean',
 'p100-gear-unique-blue-flame-bracers':'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/BlueflameBracers.png?key=QbbRWkFbLlrPCgDZh74Q7Q&scale=1',
 'p100-gear-unique-thunderstep':'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Thunderstep.png?key=SupqY7EyJpCQTTjkvMXuKg',
 'p100-gear-unique-tidebreaker':'https://poe2db.tw/us/Tidebreaker',
 'p100-gear-unique-corona-of-the-red-sun':'https://poe2db.tw/us/Corona_of_the_Red_Sun',
 'p100-rev1208-candlemaker':'https://poe2db.tw/us/Candlemaker',
 'p100-gear-unique-idle-hands':'https://poe2db.tw/us/Idle_Hands',
 'p100-gear-unique-everlasting-gaze':'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheEverlastingGaze.png?key=2yUJV6Zb4vu6HocWLW_liQ&scale=1',
 'p100-gear-unique-radiant-grief':'https://poe2db.tw/us/Radiant_Grief',
 'p100-uni-3-ashrend':'https://poe2db.tw/us/Ashrend',
 'p100-gear-unique-keelhaul':'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Keelhaul.png?key=eUBihtilP3SKDEOKrJBKbQ',
 'p100-gear-unique-byrnabas':'https://poe2db.tw/us/Byrnabas'
});
async function assertGearProseInventory(page,panel,selector){
  const records=await assertProseContrast(page,selector,null);
  const authored=records.filter(r=>!r.artSlot);
  assert.equal(authored.length,57,'all authored classless gear prose links');
  assert.ok(authored.every(r=>r.authoredGroup&&!r.artKind));
  const identities=authored.map(r=>r.authoredGroup+'|'+r.href).sort();
  assert.equal(createHash('sha256').update(identities.join('\n')).digest('hex'),
    '02df8f49098c8924f2a5b87a2f267670531ff39c60c0f4490bdeb786903e0f7a','exact authored group and href inventory');
  const slots=await panel.locator('[data-gear-art]').evaluateAll(es=>es.map(e=>e.dataset.gearArt).sort());
  assert.deepEqual(slots,[...Object.keys(gearCreditHrefs),'p100-gear-unique-lifesprig'].sort());
  const extras=records.filter(r=>r.artSlot),seen=new Set();
  for(const r of extras){
   const key=r.artSlot+'|'+r.artKind;
   assert.ok(Object.hasOwn(gearCreditHrefs,r.artSlot)&&r.href===gearCreditHrefs[r.artSlot]&&
    ['credit','fallback'].includes(r.artKind)&&!seen.has(key),JSON.stringify(r));
   seen.add(key);
  }
  // The source credit remains in its hidden figure if the native image fails;
  // the fallback may then contain one clone. Do not require a particular
  // asynchronous completion count, but never omit any present href from contrast.
  for(const r of extras.filter(r=>r.artKind==='fallback'))assert.ok(seen.has(r.artSlot+'|credit'),JSON.stringify(r));
  console.log('Gear prose contrast:',authored.length,'authored,',extras.length,'credit/fallback copies');
}

async function testHistoryProseColors(page, useTouch) {
  // A real previous journey has already visited the internal Tips fragment and
  // returned by native Back. The same CSS rule covers :link and :visited; browsers
  // intentionally conceal their visited-color difference from getComputedStyle.
  const returned=await assertProseContrast(page,opener,1);
  assert.equal(returned[0].focus,true,'the visited internal opener retains focus');
  if(!useTouch){
    await page.locator(opener).hover();
    const hovered=await assertProseContrast(page,opener,1);
    assert.equal(hovered[0].hover,true);
  }
  // Open the same authored disclosures using their actual summary controls,
  // after all existing History/Back assertions have finished.
  for(const [id,count] of [['caster-modifiers-1-0',2],['item-filter-1-0',6],['build-guide-information-1-0',1],['advanced-gear-setups',57],['skill-synergy-picker',1]]){
    const panel=page.locator('#page-p100.active #'+id);
    if(!await panel.evaluate(n=>n.open))await panel.locator(':scope > summary').press('Enter');
    assert.equal(await panel.evaluate(n=>n.open),true);
    const selector=id==='skill-synergy-picker'?'#page-p100.active #synergy-poe-vault-planner':'#page-p100.active #'+id+' a[href]:not([class])';
    if(id==='advanced-gear-setups'){
      const sources=panel.locator('#gear-recipe-twisted-empyrean > details[data-gear-recipe-sources]');
      assert.equal(await sources.count(),1);
      if(!await sources.evaluate(e=>e.open))await sources.locator(':scope > summary').press('Enter');
      assert.equal(await sources.evaluate(e=>e.open),true);
      await assertGearProseInventory(page,panel,selector);
    }
    else await assertProseContrast(page,selector,count);
  }
}

async function activate(page, route, useTouch) {
  const link = page.locator(opener);
  if (route === '#patch=1.0.0' && engine === 'chromium' && !useTouch) {
    for (let key = 0; key < 70; key++) {
      if (await link.evaluate(a => document.activeElement === a)) return 'keyboard';
      await page.keyboard.press('Shift+Tab');
    }
    assert.fail('the History shortcut was unreachable with native reverse Tab');
  }
  await link.scrollIntoViewIfNeeded();
  return useTouch ? 'touch' : 'pointer';
}

async function testRoute(page, route, useTouch, jitter = false) {
  await page.goto(base + route);
  const historyOpener = page.locator(opener);
  await historyOpener.waitFor();
  await assertProseContrast(page,opener,1);
  const field = page.locator('#search-p100');
  if (nativeFont) assert.equal(await field.evaluate(input => parseFloat(getComputedStyle(input).fontSize)), 25);
  await page.locator('#ver-p100').selectOption('1.0.0');
  await page.locator('#cat-p100').selectOption('Skills');
  await page.locator('#source-p100').selectOption('CHECKED');
  if (useTouch) await field.tap();
  else await field.click();
  await field.pressSequentially('Arc');
  const gesture = await activate(page, route, useTouch);
  await settle(page);
  const before = await origin(page);
  assert.deepEqual(before.filters, {
    search: 'Arc', ver: '1.0.0', cat: 'Skills', source: 'CHECKED'
  }, 'the departure was genuinely filtered');
  assert.ok(before.y > 350 && before.hit, JSON.stringify(before));
  assert.ok(before.resultIds.includes('p100-checked-arc'), 'the filtered Arc row is present');

  if (jitter) {
    // Observe the actual departure state before the browser follows the fragment.
    await historyOpener.evaluate(link => link.addEventListener('click', () => {
      window.historyTipRegressionVisit = history.state?.historyGemTipOrigin?.visit;
    }, {once: true}));
  }
  if (gesture === 'keyboard') await page.keyboard.press('Enter');
  else if (gesture === 'touch') await historyOpener.tap();
  else await historyOpener.click();
  const first = await details(page);
  assert.equal(first.length, before.length + 1, 'normal link opens a single native history entry');

  if (jitter) {
    // WebKit can jitter timestamp reads by a few milliseconds within the same
    // document. Vary only this getter after the trusted click, leaving Back real.
    await page.evaluate(() => {
      const visit = window.historyTipRegressionVisit;
      if (!Number.isFinite(visit)) throw new Error('opening the tip should store the History visit');
      Object.defineProperty(performance, 'timeOrigin', {configurable: true, get: () => visit + 3});
    });
  }

  for (let cycle = 0; cycle < 2; cycle++) {
    await page.goBack();
    await page.locator(opener).waitFor();
    await settle(page);
    const back = await origin(page);
    console.log(JSON.stringify({engine, width: page.viewportSize().width, nativeFont, route, gesture, cycle, before, back}));
    assert.equal(back.hash, before.hash);
    assert.equal(back.length, first.length, 'Back did not alter the history stack');
    assert.equal(back.focus, true, 'Back focused the original History shortcut');
    assert.equal(back.hit, true, 'the returned History shortcut is visible and hit-testable');
    assert.ok(Math.abs(back.y - before.y) <= 1, 'Back restored the departure scroll');
    assert.ok(Math.abs(back.top - before.top) <= 1, 'Back restored the opener position');
    assert.deepEqual(back.filters, before.filters, 'History filters did not reset');
    assert.deepEqual(back.resultIds, before.resultIds);
    if (cycle === 0) {
      await page.goForward();
      const forward = await details(page);
      assert.equal(forward.length, first.length, 'Forward reused the existing Tips entry');
    }
  }
}

async function reloadHistory(context) {
  const page = await context.newPage();
  try {
    await page.goto(base + '#patch=1.0.0');
    const link = page.locator(opener);
    await link.tap();
    await details(page);
    await page.goBack();
    await link.waitFor();
    await settle(page);
    const visit = await page.evaluate(() => history.state?.historyGemTipOrigin);
    assert.ok(Number.isFinite(visit?.visit), 'the original document has a History return record');
    await page.evaluate(() => { window.historyTipPriorDocument = true; });
    await page.reload();
    await link.waitFor();
    assert.equal(await page.evaluate(() => window.historyTipPriorDocument), undefined, 'Reload creates a new document');
    assert.deepEqual(await page.evaluate(() => history.state?.historyGemTipOrigin), visit, 'Reload retains the older History marker');
    await page.locator('#search-p100').fill('Arc');
    // Follow the bookmark without the History shortcut; the only available
    // return marker belongs to the prior document and must not steal focus.
    await page.goto(base + '#gem-reshaping-tip');
    await details(page);
    await page.goBack();
    await link.waitFor();
    await settle(page);
    const back = await origin(page);
    assert.equal(back.filters.search, '');
    assert.equal(back.focus, false, 'an earlier document cannot take focus after reload');
  } finally {
    await page.close();
  }
}

// Firefox makes a second native fragment jump when loading finishes. Hold
// the portrait until the tip is open, including when the reader has moved on.
async function latePortrait(context, action, errors) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => errors.push(err.message));
  let release;
  const portrait = new Promise(resolve => { release = resolve; });
  await page.route(base + 'emp1241-face.webp', async route => { await portrait; await route.continue(); });
  try {
    await page.goto(base + '#gem-reshaping-tip', { waitUntil: 'domcontentloaded' });
    await details(page);
    let target = page.locator(tip + ' > summary');
    if (action === 'keyboard') {
      await page.keyboard.press('Tab');
      target = page.locator(tip + ' .roll-body a').first();
    } else if (action === 'pointer') {
      target = page.locator('#quick-1-0-tips #tips-first-session > summary');
      await target.click();
    }
    await settle(page);
    const measure = () => target.evaluate(el => {
      const r = el.getBoundingClientRect();
      return {
        focus: document.activeElement === el,
        hit: el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
        y: scrollY, hash: location.hash, length: history.length
      };
    });
    const before = await measure();
    assert.ok(before.focus && before.hit, action + ': control was focused and visible before load');
    assert.notEqual(await page.evaluate(() => document.readyState), 'complete');
    release();
    await page.waitForLoadState('load');
    await settle(page);
    if (action === 'stay') await details(page);
    assert.deepEqual(await measure(), before, action + ': load preserved the reader’s focus and position');
  } finally {
    release();
    await page.close();
  }
}

async function run() {
  assert.ok(browserType, 'unsupported browser engine');
  assert.ok(!nativeFont || engine === 'chromium', 'Chrome native minimum font requires Chromium');
  const launchOptions = executablePath ? { executablePath } : {};
  const browser = nativeFont ? null : await browserType.launch(launchOptions);
  if (nativeFont && !executablePath) launchOptions.channel = process.env.GUIDE_REQUIRED_FULL==='1'?'chromium':'chrome';
  try {
    for (const [width, height] of (nativeFont ? [[320, 568], [390, 844]] : [
      [320, 568], [390, 844], [430, 932], [1920, 1080]
    ])) {
      const phone = width < 500;
      const options = { viewport: {width, height}, hasTouch: phone, isMobile: phone && engine !== 'firefox', reducedMotion: 'reduce' };
      let profile;
      let context;
      try {
        if (nativeFont) {
          profile = fs.mkdtempSync(path.join(os.tmpdir(), 'koc-history-return-'));
          const directory = path.join(profile, 'Default');
          fs.mkdirSync(directory);
          fs.writeFileSync(path.join(directory, 'Preferences'), JSON.stringify({
            webkit: { webprefs: { minimum_font_size: 25, minimum_logical_font_size: 25 } }
          }));
          context = await browserType.launchPersistentContext(profile, {...launchOptions, ...options});
        } else context = await browser.newContext(options);

        await context.route('**/*', route =>
          route.request().url().startsWith(base) ? route.continue() : route.abort());
        const errors = [];
        for (const input of ['#patch=1.0.0', '#page=p100']) {
          const page = await context.newPage();
          page.setDefaultTimeout(10000);
          page.on('pageerror', err => errors.push(err.message));
          await testRoute(page, input, phone);
          if(input==="#page=p100")await testHistoryProseColors(page,phone);
          await page.close();
        }
        if (width === 430) {
          const jitter = await context.newPage();
          jitter.setDefaultTimeout(10000);
          jitter.on('pageerror', err => errors.push(err.message));
          await testRoute(jitter, '#patch=1.0.0', true, true);
          await jitter.close();
          await reloadHistory(context);
        }
        if (engine === 'firefox' && !phone) {
          for (const action of ['stay', 'keyboard', 'pointer']) await latePortrait(context, action, errors);
        }
        const cold = await context.newPage();
        await cold.goto(base + '#gem-reshaping-tip');
        await details(cold);
        await cold.close();
        const direct = await context.newPage();
        await direct.goto(base);
        await direct.locator('#page-overview.active h2').first().waitFor();
        await direct.goto(base + '#gem-reshaping-tip');
        await details(direct);
        await direct.goBack();
        await direct.locator('#page-overview.active h2').first().waitFor();
        assert.equal(new URL(direct.url()).hash, '', 'a bare Tips bookmark does not invent a History origin');
        assert.deepEqual(errors, []);
      } finally {
        await context?.close();
        if (profile) fs.rmSync(profile, {recursive: true, force: true, maxRetries: 3});
      }
    }
  } finally {
    await browser?.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
