'use strict';
const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const base = new URL(process.argv[2]);
const wand = 'unique:lifesprig:regular';
const patch = 'p100-gear-unique-lifesprig';
const rune = 'p100-rev1210-legacy-of-lifesprig';
const runeEffect = /200\s+mana|overgrow|plant skill/i;
const wandEffect = /life regeneration|life regen\/sec|life leech/i;

async function verify(browser, width) {
  const page = await browser.newPage({viewport: {width, height: width === 390 ? 850 : 1080}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(15000);
  await page.route('**/*', r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
  const layout = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow');
  const detailResponse = page.waitForResponse(r => /\/unique--lifesprig--regular\.[a-f0-9]{64}\.json$/.test(new URL(r.url()).pathname));
  await page.goto(new URL('#item=' + encodeURIComponent(wand), base).href);
  const detail = await (await detailResponse).json();
  assert.equal(detail.id, wand);
  assert.equal(detail.record.slot, 'Wand');
  assert.deepEqual(detail.record.ledger_ids, [patch]);
  assert.match(detail.record.fields.overgrown_plant_skill.value, runeEffect);
  assert.match(detail.record.fields.overgrown_plant_skill.value, /200 Mana.*Plant Skill.*Overgrown/);
  const pane = page.getByRole('region', {name: 'Lifesprig item details', exact: true});
  await pane.getByText(/5–10 Life Regeneration per second if you have used a Spell Recently/).waitFor();
  const overgrown=pane.getByText(/After spending 200 Mana, your next Plant Skill is Overgrown/);
  await overgrown.waitFor();
  assert.equal(await overgrown.count(),1);
  assert.equal(await overgrown.getByRole('link').getAttribute('href'),
    'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20Item%3A%20Lifesprig');
  const native=pane.locator('[data-current-weapon-tooltip]');
  assert.equal(await native.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/lifesprig/');
  assert.equal(await native.getByText('Mana Drain',{exact:true}).count(),1);
  const scaling=native.locator('[data-lifesprig-grant-scaling]');await scaling.waitFor();
  assert.match(await scaling.innerText(),/^Mana Drain starts at level 1 and scales as you meet its skill requirements, up to the level on your wand [(]maximum 20[)][.]/);
  assert.deepEqual(await scaling.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
    'https://www.pathofexile.com/forum/view-thread/3975218','https://vaal.tools/uniques/lifesprig/']);
  assert.equal(await pane.locator('[data-lifesprig-grant-scaling]').count(),1);
  assert.doesNotMatch(await native.locator('ul[data-item-weapon-granted]').innerText(),/20|equip/i);
  await layout();
  const setup=pane.locator('a[data-lifesprig-setup-link]');
  const target='#gear-recipe-lifesprig',itemHash='#item='+encodeURIComponent(wand);
  await setup.waitFor();assert.equal(await setup.count(),1);
  assert.equal(await setup.innerText(),'Try the Entangle setup →');
  assert.equal(await setup.getAttribute('href'),target);
  assert.equal(await setup.getAttribute('target'),null);assert.equal(await setup.getAttribute('rel'),null);
  assert.equal(await pane.locator('[data-item-before-comparison] [data-lifesprig-setup-link], [data-item-historical-source-block] [data-lifesprig-setup-link]').count(),0);
  assert.equal(await setup.evaluate(el=>document.activeElement===el),false);
  assert.equal(await page.evaluate(()=>history.state?.itemPatchOrigin??null),null);
  await page.goto(new URL(target,base).href);await page.locator(target+' h3').waitFor();
  await page.goBack();await setup.waitFor();
  for(let i=0;i<6;i++)await page.evaluate(()=>new Promise(requestAnimationFrame));
  assert.equal(await setup.evaluate(el=>document.activeElement===el),false);
  assert.equal(await page.evaluate(()=>history.state?.itemPatchOrigin??null),null);
  await page.goto(new URL('#items',base).href);
  const query=page.getByRole('combobox',{name:'Search item catalogue'}),version=page.getByRole('combobox',{name:'Version'});
  await version.selectOption('current');await query.fill('Lifesprig');
  await page.locator('[data-item-id='+JSON.stringify(wand)+']').press('Enter');
  await setup.waitFor();
  const measure=el=>el.evaluate(async node=>{
    for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);
    const r=node.getBoundingClientRect(),limit=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
      .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    return {hash:location.hash,hops:history.length,top:r.top,bottom:r.bottom,limit,height:innerHeight,
      focus:node===document.activeElement,hit:node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
  const visible=x=>x.focus&&x.hit&&x.top>=x.limit&&x.bottom<=x.height;
  await setup.focus();await setup.scrollIntoViewIfNeeded();
  const before=await measure(setup);
  assert.equal(before.hash,itemHash);assert.ok(visible(before),JSON.stringify(before));
  assert.equal(await query.inputValue(),'Lifesprig');assert.equal(await version.inputValue(),'current');
  await page.keyboard.press('Enter');
  const heading=page.locator(target+' h3');
  await page.waitForFunction(hash=>location.hash===hash&&document.activeElement?.matches('#gear-recipe-lifesprig h3'),target);
  assert.equal(await heading.innerText(),'Spend Mana to Overgrow Entangle');
  assert.notEqual(await page.locator('#advanced-gear-setups').getAttribute('open'),null);
  const reached=await measure(heading);
  assert.ok(visible(reached),JSON.stringify(reached));assert.equal(reached.hops,before.hops+1);
  await page.goBack();
  await page.waitForFunction(hash=>location.hash===hash&&document.activeElement?.matches('[data-lifesprig-setup-link]'),itemHash);
  const after=await measure(setup);
  assert.equal(after.hash,itemHash);assert.equal(after.hops,reached.hops);assert.ok(visible(after),JSON.stringify(after));
  const receipt=await page.evaluate(()=>history.state?.itemPatchOrigin);
  assert.equal(receipt?.id,wand);assert.equal(receipt?.hash,target);assert.ok(Number.isFinite(receipt?.y));
  assert.equal(await query.inputValue(),'Lifesprig');assert.equal(await version.inputValue(),'current');
  assert.equal(await setup.count(),1);
  // A real departure to the other exact recipe does not own this saved opener.
  await page.goto(new URL('#gear-recipe-thunderstep',base).href);
  await page.locator('#gear-recipe-thunderstep h3').waitFor();
  await page.goBack();await setup.waitFor();
  for(let i=0;i<6;i++)await page.evaluate(()=>new Promise(requestAnimationFrame));
  assert.equal(await setup.evaluate(el=>document.activeElement===el),false);
  const link = page.getByRole('button', {name: 'Details for Lifesprig', exact: true}).locator('..')
    .getByRole('link', {name: 'Find this item in the 1.0 patch notes', exact: true});
  assert.equal(await link.getAttribute('href'), '#' + patch);
  assert.equal(await link.innerText(),'1.0 patch notes →');
  await link.click();
  const row = id => page.locator('.page-view.active .entry-row.highlight[data-eid="' + id + '"]');
  await row(patch).getByText(/1% max life leech on spell cast.*5–10 life regen\/sec/).waitFor();
  assert.match(await row(patch).textContent(), /Life Regeneration applies if you have used a Spell Recently/);
  assert.match(await row(patch).textContent(), /After spending 200 Mana, your next Plant Skill is Overgrown/);
  await layout();
  await page.goto(new URL('#' + rune, base).href);
  await row(rune).getByText(/After spending 200 Mana, your next Plant skill becomes Overgrown/).waitFor();
  assert.match(await row(rune).textContent(), /socketable Rune, not the separate Lifesprig unique wand/);
  assert.doesNotMatch(await row(rune).textContent(), wandEffect);
  assert.equal(await row(rune).locator('[data-lifesprig-grant-scaling]').count(),0);
  assert.equal(await row(rune).locator('[data-lifesprig-setup-link]').count(),0);
  for(const [id,name] of [['base:attuned-wand:regular','Attuned Wand'],['unique:the-dark-defiler:regular','The Dark Defiler']]){
    await page.goto(new URL('#item='+encodeURIComponent(id),base).href);
    const other=page.getByRole('region',{name:name+' item details',exact:true});
    await other.locator('h4').first().waitFor();
    assert.equal(await other.locator('[data-lifesprig-grant-scaling]').count(),0,id);
    assert.equal(await other.locator('[data-lifesprig-setup-link]').count(),0,id);
  }
  await layout();
  await page.close();
  console.log(engine, width, 'PASS Lifesprig wand detail, patch link and separate Legacy of Lifesprig Rune');
}

(async () => {
  const browser = await pw[engine].launch({executablePath: process.env.GUIDE_BROWSER_EXECUTABLE});
  try {
    for (const width of [390, 1920]) await verify(browser, width);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
