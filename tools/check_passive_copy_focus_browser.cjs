'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]);
const done=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height] of [[390,844],[960,540],[1024,768],[1280,720],[1920,1080]]){
   for(const moves of [false,true]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    try{
     await page.route('**/*',route=>route.request().url().startsWith(base.href)?route.continue():route.abort());
     await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText(text){return new Promise((resolve,reject)=>{
       window.clipText=text;window.rejectClipboard=()=>reject(Error('Permission denied'));
      });}
     }}));
     await page.goto(new URL('passive-map/',base).href);
     await page.locator('#planner-class').selectOption({label:'Shadow'});
     await page.locator('#planner-apply').press('Enter');
     const copy=page.locator('#planner-copy-build'),input=page.getByRole('textbox',{name:'Build link',exact:true});
     await copy.press('Enter');
     await page.waitForFunction(()=>typeof window.rejectClipboard==='function');
     if(moves){
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'map');
     }
     await done(page);
     await page.evaluate(()=>window.rejectClipboard());
     await input.waitFor();
     await done(page);
     assert.equal(await input.inputValue(),await page.evaluate(()=>window.clipText));
     assert.match(new URL(await input.inputValue()).hash,/^#build=/);
     assert.equal(await page.locator('#planner-build-status').innerText(),'Copy this link manually.');
     if(moves){
      assert.equal(await page.evaluate(()=>document.activeElement.id),'map','Delayed failure must leave focus where the user moved it');
      const mapHittable=await page.locator('#map').evaluate(node=>{
       const b=node.getBoundingClientRect();
       const top=Math.max(0,b.top),bottom=Math.min(innerHeight,b.bottom);
       return bottom>top&&document.elementFromPoint(b.left+b.width/2,(top+bottom)/2)===node;
      });
      assert.equal(mapHittable,true,'Map remains usable while retaining keyboard focus');
      for(let i=0;i<6&&!(await input.evaluate(el=>el===document.activeElement));i++)await page.keyboard.press('Shift+Tab');
      assert.equal(await input.evaluate(el=>el===document.activeElement),true,'Manual link remains reachable from the map');
     }else{
      assert.equal(await input.evaluate(el=>el===document.activeElement&&el.selectionStart===0&&el.selectionEnd===el.value.length),true,
       'If focus has not moved, the manual fallback is focused and selected as before');
     }
     console.log('PASS',engine,width,moves?'later focus respected':'fallback focused and selected');
    }finally{await page.close();}
   }
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
