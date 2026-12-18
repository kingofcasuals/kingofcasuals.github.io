'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const pwt=require(process.env.PLAYWRIGHT_MODULE||'playwright'),url=new URL('/',process.argv[2]).href;
(async()=>{const b=await pwt[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:e==='chromium'?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});try{
for(const [width,height] of [[320,568],[390,700],[568,320]]){
 const p=await b.newPage({viewport:{width,height},isMobile:e!=='firefox',hasTouch:true,reducedMotion:'reduce'});
 await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.goto(url+'#page=overview');const home=p.locator('#home-build-query');await home.fill('zzkocnomatch');await home.press('Enter');
 const miss=p.locator('#container-global .search-miss'),label=miss.locator('strong');await label.waitFor();
 a.match(await label.innerText(),/No matching patch changes/);
 a.equal(await miss.locator('[data-search-coverage-note]').innerText(),'This guide may not cover every change.');
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const snap=await label.evaluate(n=>{const b=n.getBoundingClientRect();const header=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;return {f:document.activeElement===n,active:document.activeElement.id,y:b.top,b:b.bottom,header,h:visualViewport.height,hit:n.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))};});
 a.ok(snap.f&&snap.y>=snap.header-1&&snap.b<=snap.h+1&&snap.hit,JSON.stringify(snap));
 await p.keyboard.press('Tab');a.ok(await miss.getByRole('button',{name:'Search all items',exact:true}).evaluate(n=>n===document.activeElement));
 await p.goBack({waitUntil:'commit'});await home.waitFor();a.equal(await home.inputValue(),'zzkocnomatch');
 a.ok(await home.evaluate(n=>document.activeElement===n));
 const submit=p.locator('#home-build-search button[type=submit]');
 for(const key of ['Enter','Space']){
  await home.fill('zzkocnomatch');
  await home.focus();
  await p.keyboard.press('Tab');
  a.ok(await submit.evaluate(n=>n===document.activeElement));
  await p.keyboard.press(key);
  await label.waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const viaButton=await label.evaluate(n=>{
   const r=n.getBoundingClientRect(),edge=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;
   return {focused:document.activeElement===n,top:r.top,bottom:r.bottom,edge,height:visualViewport.height,
    hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
  a.ok(viaButton.focused&&viaButton.hit&&viaButton.top>=viaButton.edge-1&&viaButton.bottom<=viaButton.height+1,JSON.stringify({key,viaButton}));
  await p.keyboard.press('Tab');
  a.ok(await miss.getByRole('button',{name:'Search all items',exact:true}).evaluate(n=>n===document.activeElement));
  await p.goBack({waitUntil:'commit'});
  await home.waitFor();
  a.equal(await home.inputValue(),'zzkocnomatch');
  a.ok(await home.evaluate(n=>document.activeElement===n));
 }
 // Normal successful query still uses the editable field, not an unrelated result.
 await home.fill('Arc');await home.press('Enter');const search=p.locator('#search-global');
 await search.waitFor();a.equal(await search.inputValue(),'Arc');a.ok(await search.evaluate(n=>n===document.activeElement));
 a.equal(await p.locator('#container-global [data-search-coverage-note]').count(),0);
 // Pointer submission keeps its existing focus behavior.
 await p.goBack({waitUntil:'commit'});await home.waitFor();await home.fill('zzkocnomatch');
 await p.locator('#home-build-search button[type=submit]').tap();
 await label.waitFor();a.ok(await search.evaluate(n=>n===document.activeElement));
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const tapField=await search.evaluate(n=>{
  const r=n.getBoundingClientRect(),edge=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;
  return {top:r.top,bottom:r.bottom,edge,height:visualViewport.height,
   hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
 });
 a.ok(tapField.hit&&tapField.top>=tapField.edge-.5&&tapField.bottom<=tapField.height+.5,JSON.stringify(tapField));
 await p.close();console.log('PASS',e,width,height,'empty keyboard target + next action, Back, working query and pointer controls');
}
}finally{await b.close()}})().catch(err=>{console.error(err);process.exitCode=1});
