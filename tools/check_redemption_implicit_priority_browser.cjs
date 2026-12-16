'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]);
const key='unique:redemption:regular';
const href='#item='+encodeURIComponent(key);
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height] of [[320,640],[390,844],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height},isMobile:width<600&&engine!=='firefox',hasTouch:width<600,reducedMotion:'reduce'});
   try{
    await page.route('**/*',route=>route.request().url().startsWith(base.href)?route.continue():route.abort());
    await page.goto(base.href+href);
    const exact=page.getByRole('region',{name:'Redemption item details',exact:true});
    const stats=exact.locator('[data-current-weapon-tooltip]');
    const implicit=stats.locator('[data-item-weapon-implicit]');
    const restriction=implicit.getByText('Cannot load or fire Ammunition',{exact:true});
    await restriction.waitFor();
    await page.waitForFunction(id=>document.activeElement?.dataset.itemId===id,key);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const viewport=await restriction.evaluate(el=>{
     const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
       .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return {top:r.top,bottom:r.bottom,edge,height:innerHeight,
       hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
    });
    assert.ok(viewport.top>=viewport.edge-.5&&viewport.bottom<=viewport.height+.5&&viewport.hit,JSON.stringify(viewport));
    assert.equal(await exact.getByText('Cannot load or fire Ammunition',{exact:true}).count(),1,'restriction remains one native line');
    assert.deepEqual(await implicit.locator('li').allTextContents(),[
     '25–35% increased Cooldown Recovery Rate for Grenade Skills','Cannot load or fire Ammunition']);
    assert.deepEqual(await stats.locator(':scope > h4,:scope > h5').allTextContents(),[
     'Current weapon stats','Implicits (built-in modifiers)','Equip requirements','Base stats before item modifiers','Item modifiers']);
    assert.equal(await stats.getByRole('link',{name:'Vaal item data ↗'}).getAttribute('href'),'https://vaal.tools/uniques/redemption/');
    assert.deepEqual(await stats.locator('[data-item-weapon-equip] dd').allTextContents(),['65','104','52']);
    assert.deepEqual(await stats.locator('[data-item-weapon-base] dd').allTextContents(),['1.4','5%','53–123']);
    await page.getByRole('button',{name:'Details for Redemption',exact:true}).press('Enter');
    await exact.waitFor({state:'hidden'});
    await page.waitForFunction(id=>document.activeElement?.dataset.itemId===id,key);
    const closedHash=new URL(page.url()).hash;
    assert.match(closedHash,/^#items(?:=[1-9]\d*)?$/);
    await page.goBack();
    await restriction.waitFor();
    assert.equal(new URL(page.url()).hash,href);
    assert.equal(await exact.getByText('Cannot load or fire Ammunition',{exact:true}).count(),1);
    await page.goForward();
    await exact.waitFor({state:'hidden'});
    assert.equal(new URL(page.url()).hash,closedHash);
    console.log('PASS',engine,width,'first-viewport exact built-ins, equip/base stats, source, close/focus, Back/Forward');
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
