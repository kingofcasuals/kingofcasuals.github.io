const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
if (!['chromium','firefox','webkit'].includes(engine)) throw Error('Unknown browser engine: ' + engine);
if (!process.argv[2]) throw Error('Usage: node tools/check_skill_synergy_home_browser.cjs PREVIEW_URL');
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
const base = new URL('/', process.argv[2]).href, href = base + '#skill-synergy';

async function assertOpen(page) {
  const summary = page.locator('#page-p100.active #skill-synergy-picker[open] > summary');
  await summary.waitFor();
  await page.waitForFunction(() => {
    const node = document.querySelector('#page-p100.active #skill-synergy-picker[open] > summary');
    const rect = node?.getBoundingClientRect();
    return rect && rect.top >= 0 && rect.bottom <= innerHeight;
  });
  return summary;
}

(async () => {
  const b = await browser.launch({executablePath});
  try {
    for (const [width,height,hasTouch] of [[320,640,false],[390,850,true]]) {
      const ctx = await b.newContext({viewport:{width,height},hasTouch,reducedMotion:'reduce'});
      try {
        await ctx.route('**/*',route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        const page = await ctx.newPage(); page.setDefaultTimeout(12000);
        const viewRequests=[],errors=[];
        page.on('request', r => { if (r.url().startsWith(base+'views/')) viewRequests.push(r.url()); });
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(base,{waitUntil:'domcontentloaded'});
        const home = page.locator('#page-overview.active');
        const actions = home.locator('.home-entry-box');
        const link = home.getByRole('link',{name:'Check skills for your weapon',exact:true});
        await link.waitFor();
        assert.equal(await link.getAttribute('href'),'#skill-synergy');
        assert.equal(await link.count(),1);
        await home.locator('.home-avatar img').evaluate(img=>img.decode());
        const initial = await actions.evaluateAll(items=>items.map(item=>item.getBoundingClientRect().bottom));
        assert.equal(initial.length,2); assert.ok(initial.every(y=>y<=height),JSON.stringify(initial));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        assert.equal(viewRequests.length,1); assert.match(viewRequests[0], /\/views\/overview\./);
        const startLength = await page.evaluate(()=>history.length);
        if (hasTouch) await link.tap();
        else { await link.focus(); await link.press('Enter'); }
        const summary = await assertOpen(page);
        assert.equal(page.url(),href);
        assert.equal(await page.evaluate(()=>history.length),startLength+1);
        assert.ok(await summary.evaluate(summary=>summary===document.activeElement));
        assert.equal(viewRequests.length,2); assert.match(viewRequests[1], /\/views\/p100\./);
        await page.goBack(); await home.waitFor();
        await page.waitForFunction(()=>document.activeElement?.id==='home-skill-synergy');
        assert.equal(page.url(),base);
        await page.goForward(); await assertOpen(page);
        assert.equal(page.url(),href);
        assert.equal(await page.evaluate(()=>history.length),startLength+1);
        assert.equal(viewRequests.length,2,'Back/Forward should not refetch mounted views');
        assert.deepEqual(errors,[]);

        const direct = await ctx.newPage();direct.setDefaultTimeout(12000);
        const directRequests=[];
        direct.on('request',r=>{if(r.url().startsWith(base+'views/'))directRequests.push(r.url());});
        await direct.goto(href,{waitUntil:'domcontentloaded'});
        const directLength=await direct.evaluate(()=>history.length);
        const directSummary=await assertOpen(direct);
        assert.equal(direct.url(),href);
        assert.equal(await direct.evaluate(()=>history.length),directLength);
        assert.equal(await directSummary.evaluate(summary=>summary===document.activeElement),false);
        assert.equal(directRequests.length,1); assert.match(directRequests[0],/\/views\/p100\./);
        console.log('PASS '+engine+' '+width+'px: Home entry, protected first screen, Back/Forward and cold direct hash.');
      } finally { await ctx.close(); }
    }
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
