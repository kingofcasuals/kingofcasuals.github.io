'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise((_,reject)=>{window.rejectStarterCopy=reject;})}}));
  await p.goto(base+'#launch-plan');
  const plan=p.locator('#page-tips.active #launch-plan'),select=plan.locator('#starter-choice');
  const copy=plan.locator('#starter-copy'),manual=plan.locator('#starter-share-fallback'),check=plan.locator('#launch-checklist input').first();
  await select.selectOption('cls-witch');
  for(const leave of [true,false]){
   await copy.press('Enter');await p.waitForFunction(()=>typeof window.rejectStarterCopy==='function');
   if(leave){
    for(let i=0;i<10&&!await check.evaluate(x=>x===document.activeElement);i++)await p.keyboard.press('Tab');
    a.equal(await check.evaluate(x=>x===document.activeElement),true);
   }
   await p.evaluate(()=>{window.rejectStarterCopy(new Error('Test rejection'));delete window.rejectStarterCopy;});
   await plan.locator('#plan-status').getByText('Select and copy the text below.',{exact:true}).waitFor();
   await manual.waitFor();
   a.match(await manual.inputValue(),/My PoE 2 starter: Witch.*\n.*#cls-witch/);
   if(leave)a.equal(await check.evaluate(x=>x===document.activeElement),true,'late copy error must not steal moved focus');
   else a.deepEqual(await manual.evaluate(x=>[document.activeElement===x,x.selectionStart,x.selectionEnd]),[true,0,(await manual.inputValue()).length]);
   await select.selectOption('cls-duelist');await select.selectOption('cls-witch');
  }
  console.log('PASS',e,width,'late copy fallback preserves moved focus and selects text for owned focus');
  await p.close();
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
