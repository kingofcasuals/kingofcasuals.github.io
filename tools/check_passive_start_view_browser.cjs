const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const [width,height] of [[320,568],[390,844],[667,375],[1280,900]]){
 const narrow=width<=670,p=await browser.newPage({viewport:{width,height},reducedMotion:width===320?'reduce':'no-preference'});
 try{
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 const q=id=>p.locator('#'+id);
 await q('planner-class').selectOption('1');await q('planner-ascendancy').selectOption('Witch2');
 for(const [button,title] of [['planner-apply','Witch'],['planner-asc-start','Blood Mage'],['planner-class-start','Witch']]){
 if(button==='planner-class-start')await q(button).click();else await q(button).press('Enter');
 await p.waitForFunction(s=>document.querySelector('#node h2')?.textContent===s+' starting point',title);
 const v=await p.evaluate(()=>{const c=document.querySelector('#map'),r=c.getBoundingClientRect(),y=r.top+r.height/2,x=r.left+r.width/2;return {target:document.activeElement===c?'map':document.activeElement.tagName,hit:document.elementFromPoint(x,y)===c,y,h:innerHeight,scroll:scrollY}});
 if(narrow){assert.equal(v.target,'map');assert.ok(v.hit&&v.scroll>0&&v.y>0&&v.y<v.h,JSON.stringify(v));}
 else assert.equal(v.target,button==='planner-apply'?'map':'H2');
 assert.equal(await q('planner-summary').locator('.planner-pick').count(),0);
 }
 console.log('PASS',width,height);
 }finally{await p.close();}
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
