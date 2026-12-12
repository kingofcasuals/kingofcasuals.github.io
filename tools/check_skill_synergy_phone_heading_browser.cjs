const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browserType } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
if (!process.argv[2]) throw Error('Usage: node tools/check_skill_synergy_phone_heading.cjs PREVIEW_URL');
const base = new URL('/', process.argv[2]).href;

(async () => {
  const browser = await browserType.launch({ executablePath: process.env.GUIDE_BROWSER_EXECUTABLE });
  try {
    for (const width of [320, 390, 430]) {
      const page = await browser.newPage({
        viewport: { width, height: 660 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce'
      });
      try {
        await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        await page.goto(base + '#skill-synergy');
        const primary = page.locator('#synergy-weapon');
        const secondary = page.locator('#synergy-swap');
        const skill = page.locator('#synergy-skill');
        const heading = page.locator('#synergy-result h3');
        await primary.selectOption('fury-of-the-king');
        await skill.selectOption({ label: 'Molten Crash' });
        await secondary.selectOption('mace');
        for (const [buttonName, expected, useKeyboard] of [
          ['See Volcanic Fissure + Earthshatter', /Volcanic Fissure/, false],
          ['See Molten Crash', /Molten Crash/, true],
        ]) {
          const button = page.getByRole('button', { name: buttonName, exact: true });
          if (useKeyboard) await button.press('Space');
          else await button.tap();
          assert.match(await heading.innerText(), expected);
          assert.equal(await primary.inputValue(), 'fury-of-the-king');
          assert.equal(await secondary.inputValue(), 'mace');
          assert.ok(await heading.evaluate(node => document.activeElement === node && document.documentElement.scrollWidth <= innerWidth));
          await page.waitForFunction(() => {
            const heading = document.querySelector('#synergy-result h3').getBoundingClientRect();
            const top = Math.max(0, ...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
              .filter(node => node.offsetHeight && getComputedStyle(node).position === 'sticky')
              .map(node => node.getBoundingClientRect().bottom));
            return heading.top >= top + 7 && heading.bottom <= (window.visualViewport?.height || innerHeight) - 7;
          }, null, { timeout: 5000 });
        }
        console.log('PASS', engine, width, 'tap + Space reverse, heading below sticky header, selections intact, no overflow');
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
