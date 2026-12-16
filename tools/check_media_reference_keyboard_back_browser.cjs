'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[568,320],[667,375],[960,480],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900&&e!=='firefox',reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const ready=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.goto(home+'#page=media');
  const media=p.locator('#page-media.active');await media.waitFor();
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  const trigger=media.getByRole('button',{name:'Jump to reference links'});
  const items=media.getByRole('link',{name:'Browse items →',exact:true}), patch=media.getByRole('link',{name:'1.x Patch History →',exact:true});
  const owns=link=>link.evaluate(x=>x===document.activeElement);
  const hit=link=>link.evaluate(x=>{const r=x.getBoundingClientRect();return x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
  const pos=()=>p.evaluate(()=>[scrollY,...Array.from(document.querySelectorAll('#page-media .media-strip'),r=>r.scrollLeft)]);
  await trigger.press('Enter');
  for(let i=0;i<14&&!await owns(items);i++)await p.keyboard.press('Tab');
  assert.equal(await owns(items),true);
  for(const [link,hash,to] of [[items,'#items','#page-search-roadmap.active'],[patch,'#page=p100','#page-p100.active']]){
   await ready();assert.equal(await owns(link),true,hash);assert.equal(await hit(link),true,hash);
   const before=await pos();
   await p.keyboard.press('Enter');await p.locator(to).waitFor();assert.equal(new URL(p.url()).hash,hash);
   await p.goBack({waitUntil:'commit'});await media.waitFor();await ready();
   assert.equal(await owns(link),true,hash);assert.equal(await hit(link),true,hash);
   const delta=(await pos()).map((value,i)=>value-before[i]);
   assert.ok(delta.every(value=>Math.abs(value)<=1.5),JSON.stringify(delta));await p.keyboard.press('Tab');
  }
  await p.keyboard.press('Shift+Tab');assert.equal(await owns(patch),true);
  if(width<900)await patch.tap();else await patch.click();
  await p.locator('#page-p100.active').waitFor();
  await p.goBack({waitUntil:'commit'});await media.waitFor();await ready();
  assert.equal(await owns(patch),false,'pointer visit must not replay earlier keyboard focus');
  if(width===960){
   await trigger.press('Enter');
   for(let i=0;i<14&&!await owns(items);i++)await p.keyboard.press('Tab');
   await ready();
   const before=await pos();
   await p.keyboard.press('Enter');await p.locator('#page-search-roadmap.active').waitFor();
   // Simulate the late browser rail adjustment seen in Gecko on return.
   await p.evaluate(()=>{
    const el=document.querySelector('#page-media a[href="#items"]');
    el.addEventListener('focus',()=>{
     const rail=el.closest('.media-strip');
     requestAnimationFrame(()=>{
      const left=rail.scrollLeft;
      // Force the adjustment rather than letting scroll snapping absorb it in the fixture.
      rail.style.scrollSnapType='none';
      rail.scrollTo({left:left>=140?left-130:left+130,behavior:'instant'});
      window.mediaReferenceLateShift=rail.scrollLeft-left;
     });
    },{once:true});
   });
   await p.goBack({waitUntil:'commit'});await media.waitFor();
   await p.waitForFunction(()=>Math.abs(window.mediaReferenceLateShift)>1.5);
   await ready();await ready();
   assert.equal(await owns(items),true);assert.equal(await hit(items),true);
   const delta=(await pos()).map((value,i)=>value-before[i]);
   assert.ok(delta.every(value=>Math.abs(value)<=1.5),'late adjustment '+JSON.stringify(delta));
  }
  await p.close();console.log('PASS',e,width,'both exact Media reference links return focused, later pointer visit does not');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
