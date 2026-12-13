const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const base = new URL('/', process.argv[2]).href;

async function run(b, width) {
 const phone = width < 760;
 const c = await b.newContext({
  viewport:{width, height:({320:720,390:844,430:932,1920:1080})[width]},
  isMobile:phone && engine === 'chromium', hasTouch:phone, reducedMotion:'reduce'
 });
 try {
  await c.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const p = await c.newPage();
  await p.goto(base);
  await p.locator('#hero-patch-action').press('Enter');
  const group = p.getByRole('group',{name:'Quick patch category',exact:true});
  const buttons = group.getByRole('button');
  await group.waitFor();
  await group.evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  const layout = () => group.evaluate(async el => {
   await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
   return [...el.querySelectorAll('button')].map(button => {
    const box = button.getBoundingClientRect();
    const x = box.left + box.width/2, y = box.top + box.height/2;
    return {key:button.dataset.category, x, y, docY:y+scrollY, hit:button.contains(document.elementFromPoint(x,y))};
   });
  });
  const start = await layout();
  assert.equal(start.length,10);
  assert.ok(start.every(t=>t.hit),'all initial category centers reachable');
  // Use the initial coordinates. Locator clicks could scroll a displaced button back into view.
  for (const key of ['Skills','Support Gems','Weapons','Unique Items','ALL']) {
   const target = start.find(t=>t.key===key);
   if (phone) await p.touchscreen.tap(target.x,target.y);
   else await p.mouse.click(target.x,target.y);
   const current = await layout();
   assert.equal(await p.locator('#cat-p100').inputValue(),key);
   assert.equal(await group.locator('[aria-pressed=true]').getAttribute('data-category'),key);
   for (const [i,t] of current.entries()) {
    const dy=t.y-start[i].y, docDelta=t.docY-start[i].docY;
    assert.ok(Math.abs(dy)<=1 && Math.abs(docDelta)<=1 && t.hit,
     key+' moved '+t.key+' by '+dy+' screen px and '+docDelta+' document px');
   }
  }
  await buttons.first().focus();
  for (const [i,t] of start.entries()) {
   if (i) await p.keyboard.press('Tab');
   await p.keyboard.press(i%2?'Space':'Enter');
   const current=await layout();
   assert.equal(await p.locator('#cat-p100').inputValue(),t.key);
   assert.ok(await buttons.nth(i).evaluate(el=>el===document.activeElement && el.matches('[aria-pressed=true]')));
   assert.ok(current[i].hit && Math.abs(current[i].y-t.y)<=1 && Math.abs(current[i].docY-t.docY)<=1);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 } finally { await c.close(); }
}

(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE || (engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try {
  for(const w of [390,320,430,1920]){
   try {await run(b,w); console.log('PASS',engine,w);}
   catch(e){console.error('FAIL',engine,w,e.message);process.exitCode=1;}
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
