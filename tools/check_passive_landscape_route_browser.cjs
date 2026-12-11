const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const a=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [w,h] of [[667,375],[844,390]])for(const focus of [false,true]){
 const p=await b.newPage({viewport:{width:390,height:640},isMobile:true,hasTouch:true});const q=id=>p.locator('#'+id);
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 await q('planner-class').selectOption({label:'Ranger'});await q('planner-apply').tap();
 if(focus)await q('planner-focus').tap();
 await q('query').fill('35234');await q('query').press('Enter');await q('results').locator('button').first().tap();
 await q('map').scrollIntoViewIfNeeded();let r=await q('map').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await q('planner-map-confirm').waitFor();
 await p.setViewportSize({width:w,height:h});await p.waitForFunction(expected=>innerWidth===expected,w);await q('map').scrollIntoViewIfNeeded();
 const tapWithoutScroll=async id=>{
  const r=await q(id).boundingBox(),map=await q('map').boundingBox();
  a.ok(r&&r.y>=0&&r.y+r.height<=h&&r.y+r.height<=map.y,JSON.stringify({id,r,map,w,h,focus}));
  a.ok(map.height>=180&&map.y+map.height/2<h);
  const y=await p.evaluate(()=>scrollY);await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
  a.ok(Math.abs(await p.evaluate(()=>scrollY)-y)<=2,'tap should not jump document');
 };
 await tapWithoutScroll('planner-map-cancel');a.equal(await q('planner-summary').locator('.planner-pick').count(),0);
 await tapWithoutScroll('planner-map-preview');await tapWithoutScroll('planner-map-confirm');a.equal(await q('planner-summary').locator('.planner-pick').count(),2);
 await p.setViewportSize({width:390,height:640});a.equal(await q('planner-summary').locator('.planner-pick').count(),2);
 console.log('PASS rotate 390×640 ⇄ '+w+'×'+h+' '+(focus?'Focus':'standard')+' with unobscured map, cancel, preview and Add in reach');await p.close();
 }
 const d=await b.newPage({viewport:{width:844,height:390}});await d.goto(new URL('passive-map/',process.argv[2]).href);a.ok((await d.locator('#map').boundingBox()).height>=550,'fine-pointer desktop dimensions unchanged');await d.close();
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
