const a = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine = process.env.GUIDE_BROWSER || 'chromium';
(async () => {
 const b = await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  const p = await b.newPage({viewport:{width:667,height:375},hasTouch:true,isMobile:engine==='chromium'});
  await p.goto(new URL('passive-map/', process.argv[2]).href);
  await p.locator('#planner-class').selectOption({label:'Ranger'});
  await p.locator('#planner-apply').tap();
  const view = p.locator('#view');
  for (const option of ['core','whole','core']) {
   await view.selectOption(option);
   a.equal(await view.inputValue(), option);
   await view.scrollIntoViewIfNeeded();
   const result = await view.evaluate(el=>{
    const b=el.getBoundingClientRect();
    return {width:innerWidth,doc:document.documentElement.scrollWidth,
      hit:document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el};
   });
   console.log(engine,option,result);
   a.ok(result.hit && result.doc<=result.width, option+' View must stay hittable without horizontal overflow');
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
