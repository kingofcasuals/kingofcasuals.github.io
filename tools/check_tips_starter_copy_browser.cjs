'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]);
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height,touch] of [[320,568,false],[390,844,true],[1280,900,false],[1920,1080,false]]){
   for(const succeeds of [false,true]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
    try{
     await page.route('**/*',route=>route.request().url().startsWith(base.href)?route.continue():route.abort());
     await page.addInitScript(()=>{
      window.starterAttempts=[];
      Object.defineProperty(navigator,'clipboard',{value:{writeText(text){
       return new Promise((resolve,reject)=>window.starterAttempts.push({text,resolve,reject:()=>reject(Error('Denied'))}));
      }}});
     });
     await page.goto(base.href+'#launch-plan');
     const choose=page.locator('#starter-choice'),copy=page.locator('#starter-copy'),manual=page.locator('#starter-share-fallback'),status=page.locator('#plan-status');
     await choose.selectOption('cls-shadow'); // Setup; the class change below uses the real native keyboard.
     if(touch)await copy.tap();else await copy.press('Enter');
     await page.waitForFunction(()=>window.starterAttempts.length===1);
     assert.match(await page.evaluate(()=>window.starterAttempts[0].text),/starter: Shadow.+\n.+#cls-shadow$/);
     await choose.press('ArrowDown');
     await page.keyboard.press('Enter');
     assert.equal(await choose.inputValue(),'cls-witch','native class selector changed to Witch');
     assert.equal(await choose.evaluate(node=>node===document.activeElement),true);
     await page.evaluate(ok=>window.starterAttempts[0][ok?'resolve':'reject'](),succeeds);
     await settle(page);
     assert.equal(await manual.isVisible(),false,'old Shadow request must not expose a stale fallback');
     assert.equal(await status.innerText(),'','old Shadow request must not announce a completed copy for Witch');
     assert.equal(await choose.evaluate(node=>node===document.activeElement),true,'late copy must not steal focus from the current class');
     if(touch)await copy.tap();else await copy.press('Enter');
     await page.waitForFunction(()=>window.starterAttempts.length===2);
     await page.evaluate(ok=>window.starterAttempts[1][ok?'resolve':'reject'](),succeeds);
     const expected=await page.evaluate(()=>window.starterAttempts[1].text);
     assert.match(expected,/starter: Witch.+\n.+#cls-witch$/);
     if(succeeds){
      await status.getByText('Copied. Paste it in Discord!',{exact:true}).waitFor();
      // A genuine later class change also clears the old success confirmation.
      await choose.press('ArrowDown');await page.keyboard.press('Enter');
      assert.equal(await choose.inputValue(),'cls-monk');
      assert.equal(await status.innerText(),'');
     }else{
      await manual.waitFor();
      assert.equal(await manual.inputValue(),expected);
      assert.equal(await manual.evaluate(node=>node===document.activeElement&&node.selectionStart===0&&node.selectionEnd===node.value.length),true);
     }
     console.log('PASS',engine,width,touch?'touch copy':'keyboard copy',succeeds?'stale/current success':'stale/current fallback');
    }finally{await page.close();}
   }
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
