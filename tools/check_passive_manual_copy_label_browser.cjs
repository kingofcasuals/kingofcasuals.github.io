'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
(async()=>{
 for(const minFont of (engine==='chromium'?[25,0]:[0])){
  const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,
   args:minFont?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});
  try{
   for(const [width,height,touch] of [[320,568,false],[390,844,true],[1920,1080,false]])for(const focusMode of [false,true]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<600,isMobile:width<600&&engine!=='firefox',reducedMotion:'reduce'});
    try{
     const engage=locator=>touch?locator.tap():locator.press('Enter');
     await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
     await page.addInitScript(()=>{
      window.denyManual=true;
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
       if(window.denyManual)throw Error('Permission denied');
       window.confirmedCopy=text;
      }}});
     });
     await page.goto(base+'passive-map/');
     await page.locator('#planner-class').selectOption({label:'Shadow'});
     await engage(page.locator('#planner-apply'));
     if(focusMode)await engage(page.locator('#planner-focus'));
     const copy=page.locator('#planner-copy-build'),field=page.getByRole('textbox',{name:'Build link',exact:true});
     const label=page.locator('#planner-build-fallback > span');
     await copy.scrollIntoViewIfNeeded();
     await settle(page);
     const geometry=()=>page.evaluate(()=>{
      const map=document.querySelector('#map'),r=map.getBoundingClientRect();
      return {root:document.documentElement.scrollWidth,view:[innerWidth,innerHeight],scroll:scrollY,
       map:[r.x,r.y,r.width,r.height,map.width,map.height]};
     });
     const before=await geometry();
     await engage(copy);await field.waitFor();await settle(page);
     const after=await geometry();
     const boxes=await page.evaluate(()=>{
      const measure=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,
       width:r.width,height:r.height,font:getComputedStyle(el).fontSize,
       hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};};
      return {label:measure(document.querySelector('#planner-build-fallback > span')),field:measure(document.querySelector('#planner-build-url'))};
     });
     if(minFont)assert.equal(boxes.field.font,'25px');
     assert.equal(after.root,width);
     assert.deepEqual(after.view,before.view);
     assert.equal(after.scroll,before.scroll);
     for(let i=0;i<6;i++)assert.ok(Math.abs(after.map[i]-before.map[i])<.1,JSON.stringify({before,after}));
     assert.ok(boxes.field.hit&&(width>=600||(boxes.field.width>=44&&boxes.field.height>=44)),JSON.stringify(boxes));
     const literal=await field.inputValue();
     assert.match(new URL(literal).hash,/^#build=/);
     assert.ok(await field.evaluate(el=>el===document.activeElement&&el.selectionStart===0&&el.selectionEnd===el.value.length));
     if(width<600){
      assert.equal(await label.innerText(),'Manual:');
      assert.ok(boxes.label.hit&&boxes.label.bottom<=height&&boxes.label.right<boxes.field.left,JSON.stringify(boxes));
     }else assert.equal(await label.isVisible(),false);
     await page.evaluate(()=>window.denyManual=false);
     await engage(copy);await field.waitFor({state:'hidden'});
     assert.equal(await label.isVisible(),false);
     assert.equal(await page.evaluate(()=>window.confirmedCopy),literal);
     console.log('PASS',engine,minFont||'normal',width,focusMode?'focus':'ordinary','manual label/selection, unchanged canvas, successful copy control');
    }finally{await page.close();}
   }
  }finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
