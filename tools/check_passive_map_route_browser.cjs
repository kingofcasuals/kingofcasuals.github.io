const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1280]){
 const phone=width<670,c=await b.newContext({viewport:{width,height:640},hasTouch:phone,isMobile:phone}),p=await c.newPage(),q=id=>p.locator('#'+id);
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 await q('planner-class').selectOption({label:'Ranger'});await q('planner-apply').click();
 const select=async id=>{await q('query').fill(id);await q('query').press('Enter');await q('results').locator('button').first().press('Enter');};
 await select('35234'); if(!phone){a.ok(!await q('planner-map-route').isVisible());await q('planner-preview-route').press('Enter');a.ok(await q('planner-route').isVisible());console.log('PASS desktop sidebar routes unchanged');await c.close();continue;}
 await q('map').scrollIntoViewIfNeeded();
 const current=await q('map').boundingBox(); await p.touchscreen.tap(current.x+current.width/2,current.y+current.height/2);
 await q('planner-map-confirm').waitFor();
 const where=await q('planner-map-confirm').boundingBox(),map=await q('map').boundingBox();
 a.ok(where.y>=0&&where.y+where.height<=640&&where.y+where.height<=map.y,JSON.stringify({where,map}));
 const tap=async id=>{const r=await q(id).boundingBox();a.ok(r.y>=0&&r.y+r.height<=640);await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);};
 await tap('planner-map-cancel');a.equal(await q('planner-summary').locator('.planner-pick').count(),0);
 a.equal(await p.evaluate(()=>document.activeElement.id),'planner-map-preview');
 await q('planner-map-preview').press('Enter');a.equal(await p.evaluate(()=>document.activeElement.id),'planner-map-confirm');
 await select('56651');a.ok(!await q('planner-map-route').isVisible());
 await select('35234');await q('planner-map-preview').scrollIntoViewIfNeeded();await tap('planner-map-preview');await tap('planner-map-confirm');
 a.equal(await q('planner-summary').locator('.planner-pick').count(),2);
 a.equal(await p.evaluate(()=>document.activeElement.id),'map');
 a.ok(!await q('planner-map-route').isVisible());console.log('PASS',width,'touch preview/cancel/confirm beside unobscured map; keyboard and node-change lifecycle');await c.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
