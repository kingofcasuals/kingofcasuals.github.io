const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const destination = '#item=base%3Avaal-crest-shield%3Aregular';
(async () => {
  const ui = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const [width,height,touch,motion] of [[320,568,false],[390,844,false],[390,844,true],[1440,900,false],[1363,936,false,true]]) {
      const page = await ui.newPage({ viewport: { width,height }, isMobile:width<600, hasTouch:width<600, reducedMotion:motion?'no-preference':'reduce' });
      try {
        await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        await page.goto(base+'#page=search-roadmap');
        const scope=page.getByRole('button',{name:'1.0 loot-filter changes',exact:true});
        if(touch)await scope.tap();else await scope.press('Enter');
        const query=page.getByRole('combobox',{name:'Search item filter records'});
        const old='Wyrm Quarterstaff',itemId='base:aeonic-quarterstaff:regular';
        const targetHash='#item='+encodeURIComponent(itemId);
        await query.fill(old);
        const records=page.getByRole('region',{name:'Official 1.0 item filter records'});
        const row=records.locator('li').filter({hasText:'Wyrm Quarterstaff → Aeonic Quarterstaff'});
        const origin=row.getByRole('link',{name:'Open exact catalogue entry: Wyrm Quarterstaff → Aeonic Quarterstaff',exact:true});
        assert.equal(await origin.textContent(),'Open exact catalogue entry');
        await origin.waitFor();
        assert.equal(await origin.getAttribute('href'),targetHash);
        if(touch)await origin.scrollIntoViewIfNeeded();
        else {
          await query.focus();
          await page.keyboard.press('Tab'); // GGG source
          await page.keyboard.press('Tab'); // exact item
          assert.ok(await origin.evaluate(n=>document.activeElement===n),'The alias result is reachable with the native keyboard');
        }
        const view=()=>origin.evaluate(n=>{
          const r=n.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
            .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
          return {y:scrollY,top:r.top,width:n.closest('[data-filter-records]').getBoundingClientRect().width,visible:r.top>=edge-.5&&r.bottom<=innerHeight+.5&&
            n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),focus:n===document.activeElement};
        });
        const settleRoute=()=>page.locator('#page-search-roadmap').evaluate(async node=>{
          await Promise.allSettled(node.getAnimations().map(animation=>animation.finished));
        });
        if(motion)await settleRoute();
        const before=await view();
        assert.ok(before.visible);
        if(motion)await page.evaluate(hash=>{
          document.addEventListener('focusin',function capture(event){
            if(location.hash!=='#filter-records'||event.target.getAttribute('href')!==hash)return;
            const style=getComputedStyle(document.querySelector('#page-search-roadmap'));
            window.filterReturnAtFocus={top:event.target.getBoundingClientRect().top,transform:style.transform,opacity:style.opacity};
            document.removeEventListener('focusin',capture);
          });
        },targetHash);
        if(touch)await origin.tap();else await page.keyboard.press('Enter');
        await page.getByRole('region',{name:'Aeonic Quarterstaff item details',exact:true}).waitFor();
        assert.equal(new URL(page.url()).hash,targetHash);
        await page.goBack();
        await page.waitForFunction(hash=>location.hash==='#filter-records'&&document.activeElement?.getAttribute('href')===hash,targetHash);
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
        if(motion){
          const immediate=await page.evaluate(()=>window.filterReturnAtFocus);
          assert.equal(immediate?.transform,'none','Exact Back focuses the record without replaying an entrance animation');
          assert.equal(immediate?.opacity,'1','Exact Back does not temporarily conceal the focused record');
          assert.ok(Math.abs(immediate.top-before.top)<=1,JSON.stringify({immediate,before}));
          await settleRoute();
        }
        const after=await view();
        assert.ok(after.visible&&after.focus);
        assert.equal(await scope.getAttribute('aria-pressed'),'true');
        assert.equal(await query.inputValue(),old);
        assert.equal(after.width,before.width,'A hidden catalogue detail must not reserve the desktop results rail');
        assert.ok(Math.abs(after.y-before.y)<=1&&Math.abs(after.top-before.top)<=1,
          `Back must retain an already visible renamed record: ${JSON.stringify({before,after})}`);
        if(width>=900){
          await page.goForward();
          const detail=page.getByRole('region',{name:'Aeonic Quarterstaff item details',exact:true});
          await detail.waitFor();
          assert.equal(new URL(page.url()).hash,targetHash);
          assert.equal(await detail.evaluate(node=>getComputedStyle(node.closest('.entry-detail')).position),'fixed',
            'Forward must reopen the exact visible desktop details rail');
        }
        if(motion){
          // A later new visit from another page must still use the ordinary entrance fade.
          await page.locator('.nav-link[data-page="classes"]').press('Enter');
          await page.waitForFunction(()=>document.querySelector('#page-classes.active'));
          await page.evaluate(()=>{
            window.freshSearchFade=false;
            document.addEventListener('animationstart',event=>{
              if(event.target.id==='page-search-roadmap'&&event.animationName==='fadeIn')window.freshSearchFade=true;
            });
          });
          await page.locator('.nav-link[data-page="search-roadmap"]').press('Enter');
          await page.waitForFunction(()=>window.freshSearchFade&&location.hash==='#page=search-roadmap');
          assert.equal(await page.locator('#page-search-roadmap').getAttribute('data-filter-record-return'),null);
        }
        console.log('PASS',engine,width,touch?'touch renamed-record viewport':'keyboard renamed-record viewport');
      } finally {await page.close();}
    }
    if(process.env.GUIDE_FILTER_TRUSTED_ONLY==='1')return;
    for (const width of [390, 1440]) {
      for (const userMoves of [false, true]) {
        const page = await ui.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
        try {
          await page.addInitScript(({ destination, userMoves }) => {
            const native = window.scrollTo.bind(window);
            window.filterBackReveals = 0;
            window.lateFilterScroll = false;
            window.scrollTo = function(options) {
              const result = native(options);
              if (location.hash === '#filter-records' && document.activeElement?.getAttribute('href') === destination &&
                  options?.behavior === 'instant' && options.top === history.state?.filterRecordScrollY) {
                window.filterBackReveals++;
                if (window.filterBackReveals === 1 && !userMoves) {
                  // The browser can restore an unrelated scroll position after the
                  // app has brought back the exact filter viewport and focus.
                  requestAnimationFrame(() => requestAnimationFrame(() => {
                    native({ top: 0, behavior: 'instant' });
                    window.lateFilterScroll = true;
                  }));
                }
              }
              return result;
            };
          }, { destination, userMoves });
          await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
          await page.goto(base + '#filter-records');
          const rows = page.locator('[data-filter-records] ul > li');
          await rows.first().waitFor();
          await page.locator('[data-filter-more]').press('Enter');
          await rows.nth(69).waitFor();
          const origin = rows.nth(45).getByRole('link');
          assert.equal(await origin.getAttribute('href'), destination);
          await origin.scrollIntoViewIfNeeded();
          const departureY = await page.evaluate(() => scrollY);
          assert.ok(departureY > 100);
          await origin.press('Enter');
          await page.getByRole('combobox', { name: 'Search item catalogue' }).waitFor();
          await page.goBack();
          await rows.nth(69).waitFor();
          assert.equal(await origin.getAttribute('href'), destination);
          if (userMoves) {
            await page.waitForFunction(() => window.filterBackReveals === 1 && scrollY > 0);
            // A real input moves the same focused link offscreen; do not yank it back.
            await page.mouse.move(width / 2, 250);
            await page.mouse.wheel(0, -7000);
            await page.waitForFunction(() => scrollY < 100 && window.filterBackReveals === 1);
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
            assert.equal(await page.evaluate(() => window.filterBackReveals), 1);
            assert.equal(await origin.evaluate(node => node === document.activeElement), true);
          } else {
            await page.waitForFunction(() => window.lateFilterScroll && window.filterBackReveals === 2);
            await page.waitForFunction(node => {
              const box = node.getBoundingClientRect();
              return node === document.activeElement && box.top >= 0 && box.bottom <= innerHeight;
            }, await origin.elementHandle());
            assert.ok(Math.abs(await page.evaluate(() => scrollY) - departureY) <= 1);
          }
          console.log('PASS', engine, width, userMoves ? 'new wheel intent is not overridden' : 'late restore corrected with exact link focused');
        } finally {
          await page.close();
        }
      }
    }
  } finally {
    await ui.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
