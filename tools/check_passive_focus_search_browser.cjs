const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL('/passive-map/', process.argv[2]).href;

(async () => {
  const browser = await pw[engine].launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    const clipped = [];
    for (const [width, height] of [[320, 568], [390, 844], [1280, 720], [1920, 1080]]) {
      const touch = width < 500;
      for (const activation of touch ? ['keyboard', 'touch'] : ['keyboard', 'mouse']) {
        const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch && engine !== "firefox" });
        const press = key => page.keyboard.press(key);
        const active = () => page.evaluate(() => document.activeElement.id);
        const painted = () => page.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.goto(url);
        await page.locator('#planner-class').selectOption({ label: 'Shadow' });
        await page.locator('#planner-apply').press('Enter');
        await page.waitForFunction(() => document.activeElement.id === 'map');
        await painted();
        const q = id => page.locator('#'+id), activate = id => activation === 'touch' ? q(id).tap() : q(id).click();
        const snapshot = () => page.evaluate(() => ({
          x:scrollX,y:scrollY, hash:location.hash, length:history.length,
          draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1'),
          picks:[...document.querySelectorAll('#planner-summary [data-planner-focus^="node:"]')].map(node => node.dataset.plannerFocus),
          zoom:document.getElementById('zoom-level').textContent,
          canvas:document.getElementById('map').height
        }));
        if (activation === 'keyboard') {
          await press('Shift+Tab');
          assert.equal(await active(), 'planner-copy-build', 'Copy is the first reverse Tab from a fresh plan on the map');
          await press('Shift+Tab');
          assert.equal(await active(), 'planner-focus', 'Focus follows Copy in reverse keyboard order');
        } else {
          await q('planner-focus').scrollIntoViewIfNeeded();
        }
        await painted();
        const before = await snapshot();
        if (activation === 'keyboard') {
          await press('Enter');
          await painted();
          await press('Tab');
          assert.equal(await active(), 'planner-focus-tools');
          await press('Enter');
        } else {
          await activate('planner-focus');
          await activate('planner-focus-tools');
        }
        assert.equal(await active(), 'query');
        for (const phase of ['arrival', 'typing']) {
          if (phase === 'typing') await page.keyboard.type('Avatar of Fire');
          const position = await page.locator('#query').evaluate(async input => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const label = input.labels[0].getBoundingClientRect(), box = input.getBoundingClientRect();
            return { top: label.top, inputTop: box.top, bottom: box.bottom,
              hit: document.elementFromPoint(box.x + box.width / 2, box.y + 5) === input };
          });
          assert.equal(await active(), 'query');
          console.log(engine, width, activation, phase, position);
          if (position.top < 0 || position.inputTop < 0 || position.bottom > height || !position.hit)
            clipped.push([width, activation, phase]);
        }
        assert.equal(await page.locator('#query').inputValue(), 'Avatar of Fire');
        await press('Tab');
        assert.ok(await page.evaluate(() => document.activeElement.matches('#search button')), 'Tab advances to the Search button');
        await press('Escape');
        await painted();
        assert.equal(await active(), 'planner-focus');
        assert.equal(await q('planner-focus').getAttribute('aria-pressed'), 'false');
        const after = await snapshot();
        assert.ok(Math.abs(before.y - after.y) < 2, JSON.stringify({width, activation, before, after}));
        assert.deepEqual({...after,y:before.y},before,'Focus/search/exit preserves the plan, camera, history and map size');
        if ((width === 390 && activation === 'touch') || (width === 1280 && activation === 'keyboard')) {
          const results = q('results'), query = q('query'), heading = results.locator('h3');
          const next = results.getByRole('button', {name:'Next results', exact:true});
          const prev = results.getByRole('button', {name:'Previous results', exact:true});
          const ids = () => results.locator('[data-node-id]').evaluateAll(rows => rows.map(row => row.dataset.nodeId));
          const turn = button => activation === 'touch' ? button.tap() : button.press('Enter');
          await query.fill('Attribute'); await query.press('Enter');
          await turn(next);
          const submittedPage2 = await ids();
          assert.equal(submittedPage2.length, 10);
          assert.match(await heading.textContent(), /Showing 11–20$/);
          await turn(prev);
          assert.match(await heading.textContent(), /Showing 1–10$/);
          await query.fill('damage'); await turn(next);
          assert.equal(await query.inputValue(), 'damage');
          assert.deepEqual(await ids(), submittedPage2, 'Next must page the submitted query, not the unsubmitted draft');
          assert.match(await heading.textContent(), /Showing 11–20$/);
          await query.press('Enter');
          assert.match(await heading.textContent(), /Showing 1–10$/);
          assert.ok((await results.locator('[data-node-id]').allTextContents()).every(row => /damage/i.test(row)));
          await query.fill('');
          assert.deepEqual(await ids(), []);
          assert.equal(await heading.textContent(), 'Type a name or effect to find a node.');
          const activatePagerFocus = id => activation === 'touch' ? q(id).tap() : q(id).press('Enter');
          await activatePagerFocus('planner-focus');
          await activatePagerFocus('planner-focus-tools');
          assert.equal(await active(), 'query');
          const beforePaging = await snapshot();
          await query.fill('Attribute');
          await query.press('Enter');
          await turn(next);
          assert.match(await heading.textContent(), /Showing 11–20$/);
          assert.ok(await heading.evaluate(e => document.activeElement === e), 'Next returns focus to the results heading');
          await press('Escape');
          await painted();
          assert.equal(await active(), 'planner-focus', 'Escape from results returns to the Focus toggle');
          assert.equal(await q('planner-focus').getAttribute('aria-pressed'), 'false');
          const afterPaging = await snapshot();
          for (const key of ['hash', 'length', 'draft', 'picks']) assert.deepEqual(afterPaging[key], beforePaging[key], key);
          if (activation === 'touch') {
            await activatePagerFocus('planner-focus');
            await activatePagerFocus('planner-focus-tools');
            assert.equal(await active(), 'query');
            assert.ok(await query.evaluate(e => { const r=e.getBoundingClientRect(); return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e; }));
            await query.fill('');
            assert.deepEqual(await ids(), []);
            assert.equal(await heading.textContent(), 'Type a name or effect to find a node.');
          }
          console.log('PASS', engine, width, activation, 'planner paging keeps submitted search separate from draft');
        }
        await page.close();
      }
    }
    assert.deepEqual(clipped, [], 'Go to search must reveal the full label and input');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
