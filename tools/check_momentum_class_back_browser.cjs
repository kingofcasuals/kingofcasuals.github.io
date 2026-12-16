'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const acolyte='#chart-ascendancy a[href="#cls-monk"][aria-label^="Acolyte of Chayula patch history;"]';
const analytics='#page-analytics.active',monk='#page-classes.active #cls-monk';
const summary='#momentum-lab > summary',lab='#momentum-lab[open]';
const members=async p=>p.locator(acolyte).evaluate(e=>{
 const r=e.getBoundingClientRect();
 return {focus:e===document.activeElement,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),y:scrollY};
});
async function follow(p,selector){
 await p.locator(selector).press('Enter');
 await p.locator(monk).waitFor();
}
async function main(){
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await browser.newPage({viewport:{width,height:width===390?844:1080},reducedMotion:'reduce'});
   p.setDefaultTimeout(14000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   try{
    await p.goto(base+'#cls-monk');
    await p.locator(monk).waitFor();
    assert.equal(await p.evaluate(()=>history.state?.momentumClassOrigin||null),null);
    await p.goto(base+'#page=analytics');
    await p.locator(summary).focus();await p.keyboard.press('Enter');await p.locator(lab).waitFor();
    for(let tab=0;tab<38&&!(await members(p)).focus;tab++)await p.keyboard.press('Tab');
    const initial=await members(p);
    assert.ok(initial.focus,'real Tab reached exact Acolyte row');
    await p.keyboard.press('Enter');
    await p.locator(monk).waitFor();
    const gift=p.getByRole('link',{name:'Chayula’s Gift',exact:true});
    await gift.first().waitFor();assert.equal(await gift.first().getAttribute('href'),'#p100-new-chayulas-gift');
    await p.goBack({waitUntil:'domcontentloaded'});
    await p.locator(analytics).waitFor();
    await p.waitForFunction(s=>{
     const e=document.querySelector(s);const r=e?.getBoundingClientRect();
     return r&&document.activeElement===e&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },acolyte);
    assert.ok(await p.locator(lab).isVisible());
    const restored=await members(p);
    if(initial.hit)assert.ok(Math.abs(restored.y-initial.y)<=2,JSON.stringify({initial,restored}));
    else assert.ok(restored.y>initial.y,JSON.stringify({initial,restored}));
    assert.ok(await p.evaluate(()=>history.state?.momentumClassOrigin), 'successful keyboard trip leaves scoped token only on Analytics');
    // A keyboard activation of a different exact link to the same hash must clear previous ownership.
    const alternate=p.locator('.momentum-change-group li')
      .filter({has:p.locator('strong').filter({hasText:/^Acolyte of Chayula$/})})
      .locator('a[href="#cls-monk"]');
    assert.equal(await alternate.count(),1);
    const group=alternate.locator('xpath=ancestor::details[contains(@class,"momentum-change-group")]');
    if(await group.getAttribute('open')===null)await group.locator(':scope > summary').press('Enter');
    await alternate.press('Enter');
    await p.locator(monk).waitFor();
    await p.goBack({waitUntil:'domcontentloaded'});await p.locator(analytics).waitFor();
    assert.equal(await p.evaluate(()=>history.state?.momentumClassOrigin||null),null,'alternate Monk origin never reuses Acolyte state');
    await p.locator(acolyte).scrollIntoViewIfNeeded();await p.locator(acolyte).click();
    await p.locator(monk).waitFor();await p.goBack({waitUntil:'domcontentloaded'});await p.locator(analytics).waitFor();
    assert.equal(await p.evaluate(()=>history.state?.momentumClassOrigin||null),null,'pointer never forces detached focus');
    await follow(p,acolyte);
    const exactGift=p.locator(monk).getByRole('link',{name:'Chayula’s Gift',exact:true});
    await exactGift.first().waitFor();
    assert.equal(await exactGift.first().getAttribute('href'),'#p100-new-chayulas-gift');
    await exactGift.first().focus();
    await p.keyboard.press('Enter');
    try{
     await p.waitForURL(u=>u.hash==='#p100-new-chayulas-gift');
     await p.locator('#page-p100.active').waitFor();
    }catch(err){console.error(engine,width,'patch arrival',p.url(),(await p.locator('main').innerText()).slice(0,300));throw err;}
    console.log('PASS',engine,width,'cold and shared href negative, exact existing score row focus/Back, exact patch destination');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
