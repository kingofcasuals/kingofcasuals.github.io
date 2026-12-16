'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const minimumFont = engine === 'chromium' && process.env.GUIDE_ARCHIVE_NATIVE_FONT !== '0';
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
const screenshots = process.env.GUIDE_VIEWPORT_SHOTS;
const viewports = [[320, 568], [390, 844], [430, 932], [1920, 1080]];
const report = [];

async function settled(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function shot(page, name) {
  if (screenshots) await page.screenshot({ path: path.join(screenshots, name + '.png'), animations: 'disabled' });
}

async function archive(page, width) {
  await page.goto(base + '#page=archive');
  await page.locator('#page-archive.active #source-archive').waitFor();
  await settled(page);
  const measure = () => page.locator('#page-archive.active .toolbar-row').evaluate(bar => {
    const edge = bar.getBoundingClientRect().right;
    return {
      scrollWidth:document.scrollingElement.scrollWidth, x:scrollX, edge,
      controls:[...bar.querySelectorAll('select')].map(select => {
        const r = select.getBoundingClientRect(), style = getComputedStyle(select);
        return {id:select.id, tag:select.tagName, label:select.getAttribute('aria-label'), left:r.left, right:r.right,
          font:style.fontSize, appearance:style.appearance, options:[...select.options].map(o => [o.value,o.text,o.hidden]),
          value:select.value};
      }),
    };
  });
  const before = await measure();
  await shot(page, width + '-Archive');
  const traversed = [];
  await page.locator('#search-archive').focus();
  for (let step = 0; step < 5; step++) {
    await page.keyboard.press('Tab');
    traversed.push(await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim()));
  }
  const source = page.locator('#source-archive');
  assert.deepEqual(traversed, ['ver-archive','cat-archive','Reset','source-archive','checked-gems-archive']);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowDown');
  assert.equal(await source.inputValue(), 'CHECKED');
  assert.equal(await source.evaluate(select => select === document.activeElement), true);
  const after = await measure();
  report.push({case:'archive',width,before,after,traversed});
  assert.deepEqual(before.controls.map(c => c.id), ['ver-archive','cat-archive','source-archive']);
  assert.ok(before.controls.every(c => c.tag === 'SELECT' && c.appearance === 'auto'));
  if (minimumFont) assert.ok(before.controls.every(c => c.font === '25px'));
  for (const state of [before,after]) {
    const selects = state.controls.map(({id,left,right}) => ({id,left,right}));
    assert.ok(state.scrollWidth <= width + 1 && state.x === 0 &&
      selects.every(c => c.left >= -0.5 && c.right <= state.edge + 0.5 && c.right <= width + 0.5),
      JSON.stringify({width,scrollWidth:state.scrollWidth,edge:state.edge,selects}));
    assert.deepEqual(state.controls.map(c => c.options), before.controls.map(c => c.options));
  }
}

async function tip(page, width, anchor) {
  const target = '#page-tips.active #' + (anchor === 'gem-reshaping-tip' ? 'gem-reshaping-details' : anchor);
  const measure = async phase => {
    const details = page.locator(target + '[open]');
    await details.waitFor();
    await settled(page);
    const state = await details.evaluate((element) => {
      const header = Math.max(0, ...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
        .filter(node => node.offsetHeight && getComputedStyle(node).position === 'sticky')
        .map(node => node.getBoundingClientRect().bottom));
      const area = node => {
        const r = node.getBoundingClientRect();
        return {top:r.top,bottom:r.bottom,height:r.height,
          hit:node.contains(document.elementFromPoint(r.left + r.width / 2,r.top + r.height / 2))};
      };
      const summary = element.querySelector('summary');
      const heading = element.querySelector('h2') || summary;
      return {header,summary:area(summary),heading:area(heading),viewport:innerHeight,hash:location.hash,
        focus:summary === document.activeElement,entries:history.length,y:scrollY};
    });
    report.push({case:anchor,phase,width,...state});
    return state;
  };
  await page.goto(base + '#' + anchor);
  const cold = await measure('cold');
  await shot(page, width + '-' + anchor);
  await page.goto(base + '#page=archive');
  await page.locator('#page-archive.active h2').waitFor();
  const archiveDepth = await page.evaluate(() => history.length);
  await page.goto(base + '#' + anchor);
  const warm = await measure('warm');
  assert.equal(warm.entries, archiveDepth + 1);
  await page.goBack();
  await page.locator('#page-archive.active h2').waitFor();
  assert.equal(new URL(page.url()).hash, '#page=archive');
  await page.goForward();
  const forward = await measure('forward');
  assert.equal(forward.entries, warm.entries);
  for (const state of [cold,warm,forward]) {
    assert.equal(state.hash,'#' + anchor);
    if (anchor === 'gem-reshaping-tip') assert.equal(state.focus,true);
    for (const row of [state.summary,state.heading]) {
      assert.ok(row.height > 0 && row.top >= state.header - 0.5 &&
        row.bottom <= state.viewport + 0.5 && row.hit, JSON.stringify({anchor,width,...state}));
    }
  }
}

(async () => {
  assert.ok(!minimumFont || engine === 'chromium');
  const browser = minimumFont ? null : await browserType.launch({ executablePath });
  const failures = [];
  try {
    for (const [width,height] of viewports) {
      const mobile = width < 600 && engine !== 'firefox';
      const options = {viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'};
      let context, profile;
      try {
        if (minimumFont) {
          profile = fs.mkdtempSync(path.join(os.tmpdir(),'koc-archive-'));
          const prefs = path.join(profile,'Default');
          fs.mkdirSync(prefs);
          fs.writeFileSync(path.join(prefs,'Preferences'),JSON.stringify({webkit:{webprefs:{minimum_font_size:25}}}));
          const executable = executablePath || browserType.executablePath();
          // Headless Shell uses Blink settings instead of Chrome's profile preferences.
          const args = /^(?:chrome-)?headless_shell(?:\.exe)?$|^chrome-headless-shell(?:\.exe)?$/i.test(path.basename(executable))
            ? ['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25'] : [];
          context = await browserType.launchPersistentContext(profile,{...options,args,executablePath:executable});
        } else context = await browser.newContext(options);
        await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        const page = context.pages()[0] || await context.newPage();
        page.setDefaultTimeout(9000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        for (const [label,run] of [
          ['archive',()=>archive(page,width)],
          ['gem-reshaping-tip',()=>tip(page,width,'gem-reshaping-tip')],
          ['launch-plan',()=>tip(page,width,'launch-plan')],
        ]) {
          try { await run(); }
          catch (error) { failures.push({width,label,message:error.message}); }
        }
        if (errors.length) failures.push({width,label:'page-error',message:errors.join('\n')});
      } finally {
        await context?.close();
        if (profile) fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});
      }
    }
  } finally {
    await browser?.close();
  }
  console.log(JSON.stringify({engine,minimumFont,report,failures}));
  assert.deepEqual(failures, []);
})().catch(error => { console.error(error); process.exitCode=1; });
