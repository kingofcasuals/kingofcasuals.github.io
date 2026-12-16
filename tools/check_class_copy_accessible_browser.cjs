'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const settings=[{percent:100,args:[]},{percent:200,args:[]}];
 if(e==='chromium')settings.push({percent:200,args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']});
 for(const {percent,args} of settings){
  const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args});
  try{for(const [width,height] of [[320,568],[390,844],[1280,650],[1920,1080]]){
   const p=await b.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500&&e!=='firefox',reducedMotion:'reduce'});
   await p.addInitScript(()=>{window.copies=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copies.push(text);}}});});
   await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
   await p.goto(home+'#page=classes');const card=p.locator('#cls-witch');await card.waitFor();
   await p.evaluate(value=>document.documentElement.style.fontSize=value+'%',percent);
   const button=card.getByRole('button',{name:'Copy link to Witch',exact:true});
   assert.equal(await button.innerText(),'Copy link');
   const rects=await p.locator('#page-classes .class-copy-link').evaluateAll(buttons=>buttons.map(n=>{
    const b=n.getBoundingClientRect(),h=n.closest('.class-top').getBoundingClientRect();
    const t=document.createRange();t.selectNodeContents(n);
    const r=t.getBoundingClientRect();return {fit:b.left>=h.left-1&&b.right<=h.right+1&&b.top>=h.top-1&&b.bottom<=h.bottom+1,one:t.getClientRects().length===1,
      painted:r.width>1&&r.height>1,w:b.width,h:b.height};}));
   assert.equal(rects.length,11);
   assert.ok(rects.every(r=>r.fit&&r.one&&r.painted&&(width>=500||r.w>=44&&r.h>=44)),JSON.stringify(rects));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   const initialHistory=await p.evaluate(()=>history.length);
   if(width<500){await button.scrollIntoViewIfNeeded();await button.tap();}
   else{
    const search=p.getByRole('textbox',{name:'Search classes and ascendancies'});
    await search.fill('Witch');await search.focus();
    for(let i=0;i<40&&!await button.evaluate(n=>document.activeElement===n);i++)await p.keyboard.press('Tab');
    assert.equal(await button.evaluate(n=>document.activeElement===n),true);
    await p.keyboard.press('Enter');
   }
   await p.waitForFunction(()=>window.copies.length===1);
   assert.deepEqual(await p.evaluate(()=>[window.copies[0],location.hash,history.length]),['https://kingofcasuals.github.io/#cls-witch','#cls-witch',initialHistory]);
   await p.close();console.log('PASS',e,width,percent,args.length?'native minimum':'normal browser','exact class name, one-line accessible label, copy, history and 44px phone hit');
  }}finally{await b.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
