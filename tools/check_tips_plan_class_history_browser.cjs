'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]);
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,700],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  if(width===320){
   await p.goto(base.href);
   await p.getByRole('link',{name:'Pick a playstyle →'}).click();
   await p.locator('#page-classes.active #starter-grid').getByRole('button',{name:'Save as my starter'}).first().click();
  }else await p.goto(new URL('#launch-plan',base).href);
  await p.waitForURL('**/#launch-plan');
  const plan=p.locator('#page-tips.active #launch-plan');
  await plan.waitFor();
  const starter=p.locator('#starter-choice');
  await starter.selectOption('cls-witch');
  const checkbox=plan.locator('#launch-checklist input').first();
  const classLink=plan.getByRole('link',{name:'Class guide ↗'});
  await checkbox.check();
  await classLink.press('Enter');
  await p.waitForURL('**/#cls-witch');
  const witch=p.locator('#page-classes.active #cls-witch');
  await witch.waitFor();
  await witch.getByRole('button').first().focus();
  await p.goBack();
  await p.waitForURL('**/#launch-plan');
  await classLink.waitFor();
  assert.equal(await starter.inputValue(),'cls-witch');
  assert.equal(await checkbox.isChecked(),true);
  assert.ok(await classLink.evaluate(el=>{
   const box=el.getBoundingClientRect();
   return el===document.activeElement&&box.top>=0&&box.bottom<=innerHeight&&el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
  }),'keyboard Back restores the exact visible Class guide link');
  await p.keyboard.press('Tab');
  assert.equal(await plan.locator('#starter-surprise').evaluate(el=>el===document.activeElement),true);
  await p.goForward();
  await p.waitForURL('**/#cls-witch');
  await witch.waitFor();
  await p.goBack();
  await classLink.waitFor();
  const nativeTabPromise=p.context().waitForEvent('page');
  await classLink.click({modifiers:['ControlOrMeta']});
  const nativeTab=await nativeTabPromise;
  await nativeTab.waitForURL('**/#cls-witch');
  await nativeTab.locator('#page-classes.active #cls-witch').waitFor();
  assert.equal(new URL(p.url()).hash,'#launch-plan');
  await nativeTab.close();
  await classLink.click();
  await witch.waitFor();
  await witch.getByRole('button').first().focus();
  await p.goBack();await classLink.waitFor();
  assert.notEqual(await classLink.evaluate(el=>el===document.activeElement),true,'pointer route cannot restore keyboard focus');
  console.log('PASS',engine,width,'Tips launch plan native Back, Forward, saved choice and checkbox, modifier click');
  await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
