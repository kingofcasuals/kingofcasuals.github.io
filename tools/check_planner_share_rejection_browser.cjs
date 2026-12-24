'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:driver}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const map=new URL('passive-map/',process.argv[2]).href;
const payload=Buffer.from(JSON.stringify(['1','Witch2',2,[]])).toString('base64url');
const wrong='#build=2.'+'f'.repeat(64)+'.'+payload;
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,font] of [[320,568,16],[568,320,32]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});p.setDefaultTimeout(10000);
  await p.addInitScript(f=>document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize=f+'px'}),font);
  await p.goto(map+wrong);const link=p.locator('#planner-link-status');
  await link.waitFor();a.equal(await link.textContent(),'This link uses a different passive-tree version. No build was loaded.');
  const state=await link.evaluate(el=>{const r=el.getBoundingClientRect();return {
   top:r.top,bottom:r.bottom,firstScreen:visualViewport.height,scroll:scrollY,focus:document.activeElement.tagName,
   painted:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
  }});
  a.ok(state.top>=0&&state.bottom<=state.firstScreen&&state.painted,JSON.stringify(state));
  a.equal(state.scroll,0);a.equal(state.focus,'BODY');
  a.equal(new URL(p.url()).hash,wrong);
  a.equal(await p.locator('#planner-identity').evaluate(x=>x.open),false);
  a.equal(await p.locator('.planner-pick').count(),0);
  a.equal(await p.locator('#planner-build-status').textContent(),'');
  const choose=p.getByRole('button',{name:'Choose class',exact:true});await choose.press('Enter');
  a.equal(await p.locator('#planner-identity').evaluate(x=>x.open),true);
  await p.locator('#planner-choose-cancel').press('Enter');
  a.equal(new URL(p.url()).hash,wrong);
  await p.evaluate(()=>{location.hash='waypoint'});
  await link.waitFor({state:'hidden'});
  a.equal(await link.textContent(),'');a.equal(await p.locator('.planner-pick').count(),0);
  await p.close();console.log('PASS',engine,width,height,font,'rejected share first-screen and keyboard recovery',state);
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
