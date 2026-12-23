const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE ||
  (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
if (!process.argv[2]) throw Error('Usage: node tools/check_entry_details_rail_browser.cjs PREVIEW_URL');
const preview = new URL('/', process.argv[2]).href;
const previewDir = process.env.GUIDE_PREVIEW_DIR && path.resolve(process.env.GUIDE_PREVIEW_DIR);
// The production Twitch embed is deliberately disabled on other origins. Serve the
// local artifact under its browser origin and stub Twitch; never load the live site.
const base = 'https://kingofcasuals.github.io/';
const art = require('../docs/poe2/entry-art.json');
const first = 'p100-uni-2-windripper';
const second = 'p100-uni-3-alpha-s-howl';
const corvus = 'p100-gear-base-corvus-mantle';
const robe = 'p100-gear-base-enlightened-robe';
const lorrata = 'p100-gear-unique-splinter-of-lorrata';
const heroic = 'p100-gear-base-heroic-armour';
const arc = 'p100-checked-arc';
const approved = new Map(Object.values(art).map(spec=>[spec[0],spec]));

function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}

(async () => {
  const browser = await browserType.launch({ executablePath });
  try {
    for (const width of [320, 390, 820, 960, 1366, 1440, 1920]) {
      const hasRail = width >= 900;
      const wide = width >= 1440;
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
      const release = deferred();
      const arcRequested = deferred(), failArc = deferred();
      let proveArcPointer = false;
      const imageRequests = [];
      let moduleRequests = 0, sharedRequests = 0, sharedModule = null;
      try {
        await context.route('**/*', async route => {
          const url = route.request().url();
          if (url.startsWith(base)) {
            if (url.includes('/assets/entry-art.')) {
              moduleRequests++;
              if(url===sharedModule){sharedRequests++;await release.promise;}
            }
            // CI already has the immutable build on disk. Avoid a second
            // HTTP hop via a request context that can close during teardown.
            if (previewDir) {
              const pathname = decodeURIComponent(new URL(url).pathname);
              const file = path.resolve(previewDir, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
              if (!file.startsWith(previewDir + path.sep) || !fs.existsSync(file))
                return route.fulfill({ status: 404, body: 'Missing preview asset' });
              return route.fulfill({ path: file });
            }
            const response = await context.request.get(new URL(url.slice(base.length), preview).href);
            return route.fulfill({ response });
          }
          for (const id of [first, second]) {
            const [exact, w, h] = art[id];
            if (url === exact) {
              assert.equal(route.request().headers().referer,undefined);
              imageRequests.push(id);
              return route.fulfill({
                contentType: 'image/svg+xml',
                body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#636"/></svg>`,
              });
            }
          }
          if (proveArcPointer && url === art[arc][0]) {
            arcRequested.resolve();
            await failArc.promise;
            return route.abort('failed');
          }
          if (approved.has(url)){
            const [,w,h]=approved.get(url);
            assert.equal(route.request().headers().referer,undefined);
            return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%"/></svg>`});
          }
          if (new URL(url).origin === 'https://player.twitch.tv') {
            return route.fulfill({ contentType: 'text/html', body: '<p>Simulated Twitch player</p>' });
          }
          return route.abort();
        });
        await context.addInitScript(id=>{
          const observe=IntersectionObserver.prototype.observe;
          IntersectionObserver.prototype.observe=function(el){
            if(el.dataset.entryCardArt===id)return; // Arc's independent expanded-art pointer race only.
            return observe.call(this,el);
          };
        },arc);
        const page = await context.newPage();
        page.setDefaultTimeout(10000);
        const row = id => page.locator('.page-view.active .entry-row[data-eid="' + id + '"]');
        const toggle = id => row(id).locator('.toggle-label');
        const panel = id => row(id).locator('.entry-detail');
        const close = id => row(id).locator('.entry-rail-close');
        const focusIs = async (locator) =>
          page.waitForFunction(el => document.activeElement === el, await locator.elementHandle());
        const fullyInViewport = async locator => {
          await page.waitForFunction(el => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
          }, await locator.elementHandle());
        };
        await page.goto(base, { waitUntil: 'domcontentloaded' });
        await page.locator('#page-overview.active #home-build-query').waitFor();
        assert.equal(moduleRequests, 0, 'Home has no entry-art request');
        sharedModule=await page.evaluate(id=>new URL('./assets/entry-art.'+GUIDE_ENTRY_ART_ASSET[GUIDE_ENTRY_ART_IDS[id]]+'.js',document.baseURI).href,first);
        await page.evaluate(id => { location.hash = id; }, first);
        await page.locator('.entry-row.highlight[data-eid="' + first + '"]').waitFor();
        await focusIs(toggle(first));
        assert.equal(await toggle(first).getAttribute('aria-expanded'), 'true', 'exact links open outer Details');
        assert.equal(await panel(first).locator('a[href="https://poe2db.tw/us/Windripper"]').first().getAttribute('href'),
          'https://poe2db.tw/us/Windripper');
        await panel(first).locator('[data-art-placeholder]').waitFor();
        assert.deepEqual(imageRequests, []);
        assert.equal(await close(first).isVisible(), hasRail);

        if (hasRail) {
          const list = await row(first).boundingBox();
          const rail = await panel(first).boundingBox();
          assert.ok(list.width >= (wide ? 660 : 500) && rail.width >= 300, 'listing and rail remain readable');
          assert.equal(await panel(first).evaluate(e => getComputedStyle(e).position), 'fixed');
          assert.ok(rail.x >= list.x + list.width - 1 && rail.x + rail.width <= width, 'rail must not cover the listing');
        } else {
          assert.notEqual(await panel(first).evaluate(e => getComputedStyle(e).position), 'fixed');
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

        // Open a second card in the same rendered list before the shared art arrives.
        await toggle(second).press('Enter');
        assert.equal(page.url(), base + '#' + first, 'same-list Detail changes do not rewrite history');
        assert.equal(await toggle(first).getAttribute('aria-expanded'), 'false', 'only the explicitly selected eligible detail remains open at any width');
        assert.equal(await toggle(second).getAttribute('aria-expanded'), 'true');
        if (hasRail) assert.equal(await page.locator('.entry-rail-selected.open').count(), 1);
        const panelId = await panel(second).getAttribute('id');
        assert.equal(await page.locator('[id="' + panelId + '"]').count(), 1, 'no duplicate control subtree');
        release.resolve();
        const image = panel(second).locator('.entry-art img');
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(img => img.decode());
        assert.equal(await image.getAttribute('src'), art[second][0]);
        assert.equal(sharedRequests, 1, 'same-family module fetched exactly once');
        assert.ok(imageRequests.includes(second), 'second exact image fetched');
        assert.equal(await panel(first).locator('[data-entry-art] img').count(),0,'closed detail cannot mount late expanded art');

        if (hasRail) {
          await toggle(second).press('Escape');
          assert.equal(await toggle(second).getAttribute('aria-expanded'), 'true', 'Escape outside panel does nothing');
          await close(second).press(width === 1440 ? 'Escape' : 'Enter');
          await focusIs(toggle(second));
          assert.equal(await toggle(second).getAttribute('aria-expanded'), 'false');
          await toggle(second).press('Enter');
          await close(second).focus();
          await page.setViewportSize({ width: 820, height: 850 });
          await focusIs(toggle(second));
          assert.equal(await close(second).isVisible(), false);
          assert.equal(await panel(second).isVisible(), true);
          await fullyInViewport(toggle(second));

          // Retain an ordinary link, not just the identity of the focused element.
          await page.setViewportSize({ width, height: 850 });
          const source = panel(second).locator('a[href="https://poe2db.tw/us/Alphas_Howl"]').first();
          await source.focus();
          await fullyInViewport(source);
          await page.setViewportSize({ width: 390, height: 850 });
          await focusIs(source);
          await fullyInViewport(source);

          if (width === 1366) {
            // A real pointer retarget must win over the rail's resize handling.
            await page.setViewportSize({ width, height: 850 });
            await page.waitForFunction(el => getComputedStyle(el).position === 'fixed',
              await panel(second).elementHandle());
            await source.focus();
            await fullyInViewport(source);
            const search = page.locator('#search-p100');
            await search.click();
            await focusIs(search);
            await page.evaluate(el => {
              window.railSourceScrollsAfterSearch = 0;
              const scrollIntoView = Element.prototype.scrollIntoView;
              Element.prototype.scrollIntoView = function (...args) {
                if (this === el) window.railSourceScrollsAfterSearch++;
                return scrollIntoView.apply(this, args);
              };
            }, await source.elementHandle());
            await page.setViewportSize({ width: 390, height: 850 });
            await page.waitForFunction(el => getComputedStyle(el).position !== 'fixed',
              await panel(second).elementHandle());
            await page.evaluate(() => new Promise(resolve =>
              requestAnimationFrame(() => requestAnimationFrame(resolve))));
            await focusIs(search);
            assert.equal(await page.evaluate(() => window.railSourceScrollsAfterSearch), 0,
              'resize must not scroll the previously focused source after a Search click');
          }
        }

        await page.goBack();
        await page.locator('#page-overview.active #home-build-query').waitFor();
        await page.goForward();
        await page.locator('.entry-row.highlight[data-eid="' + first + '"]').waitFor();
        assert.equal(await toggle(first).getAttribute('aria-expanded'), 'true');
        await focusIs(toggle(first));
        await page.setViewportSize({ width, height: 850 });

        // Gear bases are checked records, even though the ledger category is not Unique Items.
        const checkGearLayout = async id => {
          const detail = panel(id);
          await detail.waitFor();
          const pos = await detail.evaluate(e => getComputedStyle(e).position);
          assert.equal(pos === 'fixed', hasRail, 'gear details use the same desktop/phone layout');
          assert.equal(await close(id).isVisible(), hasRail);
          if (hasRail) {
            const result = await row(id).boundingBox();
            const dock = await detail.boundingBox();
            assert.ok(result && dock && dock.x >= result.x + result.width - 1 &&
              dock.x + dock.width <= width, 'gear details must not cover results or run off-screen');
          }
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        };
        for (const [id, title] of [[corvus, 'Corvus Mantle'], [robe, 'Enlightened Robe']]) {
          await page.goto(base + '#' + id, { waitUntil: 'domcontentloaded' });
          await page.locator('#page-p100.active').waitFor();
          await page.locator('.entry-row.highlight[data-eid="' + id + '"]').waitFor();
          assert.match(await row(id).locator('.e-ent').innerText(), new RegExp(title));
          await checkGearLayout(id);
        }
        await page.goto(base + '#page=search-roadmap', { waitUntil: 'domcontentloaded' });
        await page.locator('#page-search-roadmap.active #search-global').fill('Corvus Mantle');
        await toggle(corvus).press('Enter');
        await checkGearLayout(corvus);
        if (hasRail) {
          await close(corvus).press('Escape');
          await focusIs(toggle(corvus));
          assert.equal(await toggle(corvus).getAttribute('aria-expanded'), 'false');
          await toggle(corvus).press('Enter');
        }
        if (width === 1920) {
          await page.locator('#twitch-watch-launch').press('Enter');
          const video = page.frameLocator('#twitch-watch-video iframe').getByText('Simulated Twitch player');
          await video.waitFor();
          await checkGearLayout(corvus);
          const item = await panel(corvus).boundingBox();
          const twitch = await page.locator('#twitch-watch-panel').boundingBox();
          assert.ok(item && twitch && Math.abs(item.x - twitch.x) <= 1 &&
            Math.abs(item.width - twitch.width) <= 1 && item.y + item.height <= twitch.y - 8,
          'wide Details and simulated Twitch share one nonoverlapping column');
          await page.locator('#twitch-watch-close').press('Enter');
          assert.equal(await panel(corvus).isVisible(), true, 'closing Twitch must not close Details');

          // Reproduce a narrow window being restored/maximized twice, then selecting a gear base.
          await page.setViewportSize({ width: 820, height: 850 });
          await page.goto(base + '#' + lorrata, { waitUntil: 'domcontentloaded' });
          await page.locator('#page-p100.active .entry-row.highlight[data-eid="' + lorrata + '"]').waitFor();
          const openAs = async (id, position) => {
            await page.waitForFunction(({ id, position }) => {
              const row = document.querySelector('.page-view.active [data-eid="' + id + '"].open');
              return row && getComputedStyle(row.querySelector(':scope > .entry-detail')).position === position;
            }, { id, position });
          };
          await openAs(lorrata, 'static');
          for (const size of [1920, 820, 1920]) {
            await page.setViewportSize({ width: size, height: 850 });
            await openAs(lorrata, size === 820 ? 'static' : 'fixed');
          }
          await toggle(heroic).press('Enter');
          await openAs(heroic, 'fixed');
          assert.equal(await toggle(lorrata).getAttribute('aria-expanded'), 'false',
            'Heroic Armour replaces Lorrata rather than staying inline beside it');
          assert.equal(await page.locator('.page-view.active .entry-rail-selected.open').count(), 1);

          // Below the breakpoint the chosen detail is inline, but cannot leave a stale item open.
          await page.setViewportSize({ width: 820, height: 850 });
          await openAs(heroic, 'static');
          await toggle(lorrata).press('Enter');
          await openAs(lorrata, 'static');
          assert.equal(await toggle(heroic).getAttribute('aria-expanded'), 'false',
            'selecting Lorrata in the narrow view closes inline Heroic immediately');
          assert.equal(await page.locator('.page-view.active .entry-row[data-entry-rail].open').count(), 1);
          await page.setViewportSize({ width: 1920, height: 850 });
          await openAs(lorrata, 'fixed');
          await page.waitForFunction(id => document.querySelector('.page-view.active [data-eid="' + id +
            '"] .toggle-label')?.getAttribute('aria-expanded') === 'false', heroic);
          assert.equal(await page.locator('.page-view.active .entry-rail-selected.open').count(), 1,
            'only the newest selected eligible disclosure survives in the desktop rail');
          let capturedOpener;
          try {
            await close(lorrata).press('Escape');
            capturedOpener = await toggle(lorrata).elementHandle();
            await page.waitForFunction(el => document.activeElement === el, capturedOpener);
          } catch (error) {
            // Only inspect after failure; layout reads before Escape can change timing.
            const state = await page.evaluate(({id,captured}) => {
              const active=document.activeElement;
              const row=document.querySelector('.page-view.active [data-eid="' + id + '"]');
              const opener=row?.querySelector('.toggle-label');
              const detail=row?.querySelector('.entry-detail');
              const close=row?.querySelector('.entry-rail-close');
              return {width:innerWidth, active:active?.tagName, activeId:active?.id,
                activeClass:active?.className, activeRow:active?.closest('[data-eid]')?.dataset.eid,
                rowClass:row?.className, expanded:opener?.getAttribute('aria-expanded'),
                capturedConnected:captured?.isConnected, capturedIsCurrent:captured===opener,
                currentIsFocused:active===opener, closeFocused:active===close,
                closeVisible:Boolean(close?.getClientRects().length),
                panelPosition:detail&&getComputedStyle(detail).position};
            }, {id:lorrata,captured:capturedOpener??null});
            console.error('Rail Escape focus state:', JSON.stringify(state));
            throw error;
          }
          // Keyboard return must reveal the exact toggle, not focus it offscreen.
          await page.waitForFunction(el => {
            const rect = el.getBoundingClientRect();
            const edge = Math.max(0, ...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
              .filter(node => node.offsetHeight && getComputedStyle(node).position === 'sticky')
              .map(node => node.getBoundingClientRect().bottom));
            return rect.top >= edge + 7 && rect.bottom <= (window.visualViewport?.height || innerHeight) - 7;
          }, await toggle(lorrata).elementHandle(), { timeout: 5000 });

          // Reserve the click point while the real Arc asset is pending. After
          // failure, click that physical point, not a locator that can follow
          // the moved disclosure. The older layout landed on a nearby link.
          proveArcPointer = true;
          await page.goto(base + '#' + arc, { waitUntil: 'domcontentloaded' });
          const arcDetail = panel(arc);
          const arcImage = arcDetail.locator('[data-entry-art] img');
          await arcImage.waitFor({ state: 'attached' });
          await arcImage.evaluate(img => { img.loading = 'eager'; });
          await Promise.race([arcRequested.promise, new Promise((_, reject) => {
            const timer = setTimeout(() => reject(new Error('Arc artwork request was not intercepted')), 5000);
            timer.unref();
          })]);
          const numerical = arcDetail.locator('details.gem-number-drawer > summary');
          await numerical.scrollIntoViewIfNeeded();
          const point = await numerical.evaluate(el => {
            const b = el.getBoundingClientRect();
            const x = b.left + Math.min(24, b.width / 2), y = b.top + b.height / 2;
            return { x, y, hits: el.contains(document.elementFromPoint(x, y)) };
          });
          assert.ok(point.hits, 'the exact pre-failure point must hit the disclosure');
          await page.mouse.move(point.x, point.y);
          failArc.resolve();
          const fallback = arcDetail.locator('[data-entry-art-fallback]');
          await fallback.waitFor();
          assert.match(await fallback.innerText(), /Exact artwork could not load.*Artwork: Grinding Gear Games/s);
          assert.ok(await numerical.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), point),
            'the same pointer coordinates must still target the numerical disclosure after artwork fails');
          await page.mouse.click(point.x, point.y);
          await numerical.locator('..').evaluate(el => {
            if (!el.open) throw new Error('the physical pointer click did not open numerical details');
          });

        }
        console.log(`PASS ${engine} ${width}px: Details layout, exact links, pending art, keyboard and history`);
      } finally {
        release.resolve();
        failArc.resolve();
        // Ignore interception errors only during teardown so they cannot mask
        // the real assertion or a navigation error.
        await context.unrouteAll({ behavior: 'ignoreErrors' });
        await context.close();
      }
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
