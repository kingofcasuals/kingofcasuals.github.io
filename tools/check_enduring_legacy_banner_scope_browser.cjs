'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const id='unique:the-fallen-formation:regular',name='The Fallen Formation';
  await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
  const item=page.getByRole('region',{name:name+' item details',exact:true});
  const stats=item.locator('[data-current-armour-variant="armour-and-evasion"]');
  const payoff=stats.locator('[data-named-fallen-enduring-legacy]');
  await payoff.waitFor();
  assert.equal(await stats.getByText('Enduring Legacy',{exact:true}).count(),1);
  assert.equal(await payoff.evaluate(el=>el.firstChild.textContent.trim()),
    'Enduring Legacy keeps socketed Banner auras active on you and nearby allies without placing the banners. Each socketed Banner skill reserves 60 Spirit before modifiers. The auras are weaker and cover less area.');
  assert.deepEqual(await payoff.locator('a').evaluateAll(a=>a.map(el=>el.getAttribute('href'))),[
   'https://vaal.tools/skills/enduring_legacy/#:~:text=Applies%20the%20Auras','https://poe2db.tw/us/Enduring_Legacy#:~:text=Applies%20the%20Auras']);
  const current=await stats.innerText();
  assert.match(current,/\+60 to Spirit/);
  assert.doesNotMatch(current,/Enduring Legacy.{0,20}Level 13|69–50|60–41/i);
  assert.match(await item.innerText(),/older cop|patch/i);
  assert.equal(await item.locator('[data-named-fallen-enduring-legacy]').count(),1);
  await stats.getByText('Other identified variants',{exact:true}).click();
  assert.equal(await item.locator('[data-named-fallen-enduring-legacy]').count(),1);
  await page.goto('about:blank');
  await page.goto(base+'#item='+encodeURIComponent('base:lamellar-mail:regular'),{waitUntil:'commit'});
  const ordinary=page.getByRole('region',{name:'Lamellar Mail item details',exact:true});
  await ordinary.getByRole('heading',{name:'Lamellar Mail item details'}).waitFor();
  assert.equal(await ordinary.locator('[data-named-fallen-enduring-legacy]').count(),0);
  assert.doesNotMatch(await ordinary.innerText(),/Enduring Legacy/);
  await page.close();
  console.log('PASS',engine,width,'exact Enduring Legacy reservation and copy guard');
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
