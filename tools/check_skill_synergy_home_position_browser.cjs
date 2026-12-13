const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const frames=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height] of [[320,640],[390,844],[430,932]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base);
   const home=p.locator('#home-skill-synergy'),summary=p.locator('#skill-synergy-picker[open] > summary');
   await home.waitFor();await p.locator('.home-avatar img').first().evaluate(img=>img.decode());
   for(const keyboard of [false,true]){
    await home.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await frames(p);
    const origin=await p.evaluate(()=>scrollY);
    if(keyboard)await home.press('Enter');else await home.tap();
    await summary.waitFor();await frames(p);
    assert.ok(await summary.evaluate(el=>el===document.activeElement));
    const landing=await p.evaluate(()=>scrollY);
    await p.locator('#synergy-weapon').selectOption('fury-of-the-king');
    await p.locator('#synergy-swap').selectOption('mace');
    await p.locator('#synergy-skill').selectOption('picker-molten-crash');
    await frames(p);
    const boxes=await p.locator('#skill-synergy-picker > summary,.synergy-controls select,#synergy-alternate-choices button').evaluateAll(nodes=>{
     const edge=document.querySelector('.mobile-bar').getBoundingClientRect().bottom;
     return nodes.map(el=>{
      const b=el.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      return {top:b.top,bottom:b.bottom,ok:b.top>=edge&&b.bottom<=innerHeight&&el.contains(hit)};
     });
    });
    assert.equal(boxes.length,6);assert.ok(boxes.every(x=>x.ok),JSON.stringify({width,boxes}));
    assert.equal(await p.evaluate(()=>scrollY),landing);
    await p.goBack();await home.waitFor();await frames(p);
    assert.equal(p.url(),base);assert.ok(await home.evaluate(el=>el===document.activeElement));
    assert.ok(Math.abs(origin-await p.evaluate(()=>scrollY))<=1,'return to original Home position');
    console.log('PASS',engine,width,keyboard?'keyboard':'touch','heading, three selectors, both choices, Back');
   }
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
