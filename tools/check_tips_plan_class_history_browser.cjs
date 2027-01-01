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
  assert.equal(await plan.locator(':scope > summary span').first().innerText(),'My starter plan & checklist');
  assert.equal(await plan.locator('#launch-plan-title').innerText(),'My starter plan');
  assert.equal(await plan.locator('.check-top strong').innerText(),'First-night checklist');
  assert.deepEqual(await plan.locator('#launch-checklist input').evaluateAll(es=>es.map(e=>e.value)),['space','account','league','class','gear','drops']);
  assert.equal(await plan.locator('#launch-checklist label').first().innerText(),'Check your disk space and make sure the game is up to date before you play.');
  assert.equal(await plan.locator('#launch-checklist label').last().innerText(),'If you want Twitch Drops, check for an active campaign and link the correct account.');
  const leagueLabel=plan.locator('#launch-checklist label').filter({has:p.locator('input[value="league"]')});
  assert.equal(await leagueLabel.count(),1);
  assert.equal(await leagueLabel.innerText(),"Choose Conquerors of Wraeclast for the fresh league economy, or Standard instead. Want to trade with other players? Don’t choose Solo Self-Found. New to the game? Skip Hardcore for now. If you die in Hardcore Conquerors, your character moves to regular Conquerors.");
  assert.equal(await leagueLabel.getByRole('checkbox',{name:"Choose Conquerors of Wraeclast for the fresh league economy, or Standard instead. Want to trade with other players? Don’t choose Solo Self-Found. New to the game? Skip Hardcore for now. If you die in Hardcore Conquerors, your character moves to regular Conquerors.",exact:true}).getAttribute('value'),'league');
  const hcSource=p.locator('#page-tips.active #original-launch-reference .release-notes a[href="https://pathofexile2.com/ladder/HC%20Conquerors%20of%20Wraeclast"]');
  assert.equal(await hcSource.count(),1);
  assert.deepEqual(await hcSource.evaluate(e=>[e.textContent,e.getAttribute('href'),e.target,e.rel]),["GGG: Hardcore Conquerors rules ↗","https://pathofexile2.com/ladder/HC%20Conquerors%20of%20Wraeclast",'_blank','noopener noreferrer']);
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
  assert.equal(await plan.locator('#check-progress').innerText(),'1 / 6');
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
  // The optional randomizer stays a native button, in the original Tab order.
  assert.equal(await starter.inputValue(),'cls-witch');
  assert.equal(await checkbox.isChecked(),true);
  assert.equal(await plan.locator('#check-progress').innerText(),'1 / 6');
  const random=plan.getByRole('button',{name:'Random class (just for fun)',exact:true});
  assert.equal(await random.getAttribute('id'),'starter-surprise');
  await classLink.focus();
  await p.keyboard.press('Tab');
  await random.scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>{
   const el=document.querySelector('#page-tips.active #launch-plan[open] #starter-surprise');
   if(!el||document.activeElement!==el)return false;
   const r=el.getBoundingClientRect(),s=getComputedStyle(el),copy=getComputedStyle(document.getElementById('starter-copy'));
   const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
   return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=top&&r.bottom<=innerHeight&&
    el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))&&
    s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.borderTopColor==='rgba(0, 0, 0, 0)'&&
    s.textDecorationLine.includes('underline')&&Number(s.fontWeight)<Number(copy.fontWeight)&&
    s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2;
  });
  const allowed=await starter.locator('option').evaluateAll(es=>es.map(e=>e.value).filter(v=>v&&v!=='cls-witch'));
  await random.press('Enter');
  assert.ok(allowed.includes(await starter.inputValue()),'Random class selects another existing class');
  assert.equal(await plan.locator('#plan-status').innerText(),'Random pick — not a power ranking.');
  assert.equal(await checkbox.isChecked(),true);
  assert.equal(await plan.locator('#check-progress').innerText(),'1 / 6');
  assert.equal(new URL(p.url()).hash,'#launch-plan');
  console.log('PASS',engine,width,'Tips launch plan native Back, Forward, saved choice and checkbox, modifier click');
  await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
