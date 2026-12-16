'use strict';
const assert=require('node:assert/strict');
const name=process.env.GUIDE_BROWSER||'chromium';
const engine=require(process.env.PLAYWRIGHT_MODULE||'playwright')[name];
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||undefined;
(async()=>{
 for(const native of name==='chromium'?[false,true]:[false]){
  const browser=await engine.launch({executablePath,...(native?{args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']}: {})});
  try{
   const page=await browser.newPage({viewport:{width:568,height:320},isMobile:name!=='firefox',hasTouch:true,reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(new URL('passive-map/',base).href,{waitUntil:'domcontentloaded'});
   const dialog=page.locator('#planner-identity[open]'),klass=page.locator('#planner-class'),asc=page.locator('#planner-ascendancy');
   const apply=page.getByRole('button',{name:'Start plan',exact:true}),cancel=dialog.getByRole('button',{name:'Cancel',exact:true});
   await dialog.waitFor();
   if(!native)await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   const geometry=button=>button.evaluate(e=>{
    const d=e.closest('dialog'),a=d.getBoundingClientRect(),r=e.getBoundingClientRect(),v=visualViewport,doc=document.documentElement;
    return {fit:r.top>=a.top&&r.bottom<=a.bottom&&r.bottom<=v.height,
     hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
     width:r.width,height:r.height,dialogScroll:d.scrollTop,documentWidth:doc.scrollWidth,viewportWidth:doc.clientWidth};
   });
   for(const button of [apply,cancel]){
    const g=await geometry(button);
    assert.ok(g.fit&&g.hit&&g.width>=44&&g.height>=44&&g.dialogScroll===0&&g.documentWidth===g.viewportWidth,JSON.stringify(g));
   }
   await klass.selectOption('2');
   await asc.selectOption('Ranger1');
   await apply.tap();
   await dialog.waitFor({state:'hidden'});
   const summary=page.locator('#planner-summary');
   await summary.waitFor();
   const activePlan=await summary.innerText();
   assert.match(activePlan,/Ranger/);
   await page.locator('#planner-choose').tap();
   await dialog.waitFor();
   await klass.selectOption('1');
   await dialog.getByText('Changing class clears all allocated passives and Attribute choices.',{exact:true}).waitFor();
   for(let i=0;i<3;i++)await page.keyboard.press('Tab');
   assert.ok(await cancel.evaluate(e=>e===document.activeElement));
   assert.ok((await geometry(cancel)).hit);
   await page.keyboard.press('Enter');
   await dialog.waitFor({state:'hidden'});
   assert.equal(await summary.innerText(),activePlan);
   assert.equal(new URL(page.url()).hash,'');
   console.log('PASS',name,'568x320',native?'native minimum text':'200% text','visible class controls, touch apply, keyboard Cancel preserves plan');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
