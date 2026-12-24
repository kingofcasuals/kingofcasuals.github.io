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
          draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'),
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
    for (const [width, height] of [[1363, 936], [1920, 1080]]) {
      const p = await browser.newPage({viewport:{width,height}});
      await p.goto(url);
      await p.locator('#planner-class').selectOption({label:'Shadow'});
      await p.locator('#planner-apply').press('Enter');
      await p.waitForFunction(() => document.activeElement.id === 'map');
      const unchanged = () => p.evaluate(() => ({
        hash:location.hash, length:history.length,
        picks:[...document.querySelectorAll('#planner-summary [data-planner-focus^="node:"]')].map(x=>x.dataset.plannerFocus),
        draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')
      }));
      const before=await unchanged(), query=p.locator('#query'), results=p.locator('#results');
      const match=results.getByRole('button',{name:/^Avatar of Fire/}).first();
      await query.fill('Avatar of Fire');
      assert.equal(await match.count(),0,'typing never submits the query');
      await query.press('Enter');
      await match.waitFor();
      assert.ok(await results.locator('h3').evaluate(e=>e===document.activeElement));
      assert.equal(await p.locator('.body > aside > #results').count(),1);
      await p.keyboard.press('Tab');
      assert.ok(await match.evaluate(e=>e===document.activeElement),'Tab advances from the result heading to the first result');
      const layout=await match.evaluate(el=>{
        const map=document.getElementById('map').getBoundingClientRect(), hit=el.getBoundingClientRect();
        const reachable=id=>{
          const b=document.getElementById(id),r=b.getBoundingClientRect();
          return r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        };
        return { mapHeight:Math.min(map.bottom,innerHeight)-Math.max(0,map.top),
          hitVisible:hit.top>=0&&hit.bottom<=innerHeight&&hit.left>=map.right,
          tools:['zoom-in','planner-focus','planner-copy-build'].every(reachable), y:scrollY };
      });
      assert.ok(layout.mapHeight>=Math.min(280,height/3)&&layout.hitVisible&&layout.tools,
        JSON.stringify({width,height,layout})+' results with map and controls still reachable');
      assert.deepEqual(await unchanged(),before,'submit does not spend or rewrite the share route');
      if(width===1363){
        const id=await match.getAttribute('data-node-id');
        const focusedAndVisible=el=>{
          const r=el.getBoundingClientRect();
          return el===document.activeElement&&r.top>=0&&r.bottom<=innerHeight&&
            el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        };
        await match.focus();
        await p.setViewportSize({width:390,height:844});
        await p.waitForFunction(()=>document.getElementById('results')===document.querySelector('.body > aside').lastElementChild);
        assert.ok(await match.evaluate(focusedAndVisible),'resize preserves the focused result and keeps it visible');
        assert.equal(await match.getAttribute('data-node-id'),id);
        await p.setViewportSize({width,height});
        await p.waitForFunction(()=>document.getElementById('results')===document.querySelector('.body > aside').firstElementChild);
        assert.ok(await match.evaluate(focusedAndVisible),'resize preserves the focused result and keeps it visible');
        assert.equal(await p.locator('#results[aria-live]').count(),1);
        assert.deepEqual(await unchanged(),before);
      }
      await match.press('Enter');
      await p.locator('#node').getByRole('heading',{name:'Avatar of Fire',exact:true}).waitFor();
      assert.deepEqual(await unchanged(),before,'reading a result does not spend or overwrite the copied build');
      await p.close();
    }
    assert.deepEqual(clipped, [], 'Go to search must reveal the full label and input');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
