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
   await p.addInitScript(()=>{window.copies=[];window.rejectClassCopy=false;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(window.rejectClassCopy)throw Error('test clipboard denied');window.copies.push(text);}}});});
   await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
   await p.goto(home+'#page=classes');const card=p.locator('#cls-witch');await card.waitFor();
   const visual=p.locator('#toast'),status=p.locator('#guide-toast-announcement');
   assert.equal(await visual.getAttribute('aria-hidden'),'true');
   assert.equal(await visual.textContent(),'');
   assert.equal(await status.getAttribute('role'),'status');
   assert.equal(await status.getAttribute('aria-atomic'),'true');
   assert.equal(await status.textContent(),'');
   if(width===1920&&percent===100)assert.doesNotMatch(await p.locator('body').ariaSnapshot(),/Link copied to clipboard!|Direct link copied:/);
   await p.evaluate(value=>document.documentElement.style.fontSize=value+'%',percent);
   const button=card.getByRole('button',{name:'Copy link to Witch',exact:true});
   assert.equal(await button.innerText(),'Copy link');
   const allCopies=p.locator('#page-classes .class-copy-link');
   const playableCopies=p.locator('#class-grid-container > .class-card .class-copy-link');
   const roadmap=p.locator('#class-future-roadmap'),summary=roadmap.locator(':scope > summary');
   const future=roadmap.locator('#cls-unreleased .class-copy-link');
   const futureName='Copy link to Marauder & Templar (Roadmap)';
   assert.equal(await allCopies.count(),11);
   assert.equal(await playableCopies.count(),10);
   assert.equal(await future.count(),1);
   assert.equal(await future.getAttribute('aria-label'),futureName);
   assert.equal(await roadmap.getAttribute('open'),null);
   assert.equal(await roadmap.getByRole('button',{name:futureName,exact:true}).count(),0,'closed roadmap copy is not exposed as a button');
   const checkCopyGeometry=async (copies,count)=>{
    const rects=await copies.evaluateAll(buttons=>buttons.map(n=>{
     const b=n.getBoundingClientRect(),h=n.closest('.class-top').getBoundingClientRect();
     const t=document.createRange();t.selectNodeContents(n);
     const r=t.getBoundingClientRect();return {fit:b.left>=h.left-1&&b.right<=h.right+1&&b.top>=h.top-1&&b.bottom<=h.bottom+1,one:t.getClientRects().length===1,
       painted:r.width>1&&r.height>1,w:b.width,h:b.height};}));
    assert.equal(rects.length,count);
    assert.ok(rects.every(r=>r.fit&&r.one&&r.painted&&(width>=500||r.w>=44&&r.h>=44)),JSON.stringify(rects));
   };
   await checkCopyGeometry(playableCopies,10);
   await summary.press('Enter');
   await p.waitForFunction(()=>document.querySelector('#page-classes.active #class-future-roadmap')?.open===true);
   await future.waitFor({state:'visible'});
   assert.equal(await roadmap.getByRole('button',{name:futureName,exact:true}).count(),1);
   assert.equal(await future.innerText(),'Copy link');
   await checkCopyGeometry(allCopies,11);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await summary.press('Enter');
   await p.waitForFunction(()=>{const disclosure=document.querySelector('#page-classes.active #class-future-roadmap');return disclosure?.isConnected&&disclosure.open===false&&!!disclosure.querySelector('#cls-unreleased .class-copy-link');});
   assert.equal(await future.count(),1);
   assert.equal(await roadmap.getByRole('button',{name:futureName,exact:true}).count(),0);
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
   const feedback='Direct link copied: #cls-witch';
   await p.waitForFunction(msg=>document.querySelector('#guide-toast-announcement').textContent===msg&&document.querySelector('#toast.show')?.textContent===msg,feedback);
   assert.match(await status.ariaSnapshot(),/^- status: "?Direct link copied: #cls-witch"?$/);
   if(width>=500)assert.equal(await button.evaluate(x=>x===document.activeElement),true);
   // Exercise a second successful copy and a denied copy in the ordinary desktop case.
   if(width===1920&&percent===100){
    await button.press('Enter');
    await p.waitForFunction(()=>window.copies.length===2);
    assert.equal(await status.textContent(),feedback);
    await p.waitForFunction(()=>!document.querySelector('#toast.show')&&document.querySelector('#toast').textContent===''&&document.querySelector('#guide-toast-announcement').textContent==='');
    assert.doesNotMatch(await p.locator('body').ariaSnapshot(),/Link copied to clipboard!|Direct link copied:/);
    await p.evaluate(()=>{window.rejectClassCopy=true;});
    const fallback=p.waitForEvent('dialog',{timeout:12000}).then(async dialog=>{
     try{assert.equal(dialog.type(),'prompt');assert.equal(dialog.message(),'Copy this direct link:');assert.equal(dialog.defaultValue(),'https://kingofcasuals.github.io/#cls-witch');}finally{await dialog.dismiss();}
    });
    await Promise.all([fallback,button.press('Enter')]);
    assert.equal(await p.evaluate(()=>window.copies.length),2);
    assert.equal(await visual.textContent(),'');
    assert.equal(await status.textContent(),'');
    assert.equal(await visual.evaluate(el=>el.classList.contains('show')),false);
    // The optional future card uses exactly the same accessible copy and fallback.
    const search=p.getByRole('textbox',{name:'Search classes and ascendancies'});
    await search.fill('');
    await roadmap.waitFor({state:'visible'});
    assert.equal(await allCopies.count(),11);
    assert.equal(await roadmap.getAttribute('open'),null);
    await summary.press('Enter');
    await p.waitForFunction(()=>document.querySelector('#page-classes.active #class-future-roadmap')?.open===true);
    await future.waitFor({state:'visible'});
    await checkCopyGeometry(future,1);
    await p.evaluate(()=>{window.rejectClassCopy=false;});
    await future.press('Enter');
    await p.waitForFunction(()=>window.copies.length===3);
    const futureFeedback='Direct link copied: #cls-unreleased';
    const futureURL='https://kingofcasuals.github.io/#cls-unreleased';
    assert.deepEqual(await p.evaluate(()=>[window.copies[2],location.hash,history.length]),[futureURL,'#cls-unreleased',initialHistory]);
    await p.waitForFunction(msg=>document.querySelector('#guide-toast-announcement').textContent===msg&&document.querySelector('#toast.show')?.textContent===msg,futureFeedback);
    assert.match(await status.ariaSnapshot(),/^- status: "?Direct link copied: #cls-unreleased"?$/);
    assert.equal(await future.evaluate(el=>el===document.activeElement),true);
    await p.waitForFunction(()=>!document.querySelector('#toast.show')&&document.querySelector('#toast').textContent===''&&document.querySelector('#guide-toast-announcement').textContent==='');
    assert.doesNotMatch(await p.locator('body').ariaSnapshot(),/Link copied to clipboard!|Direct link copied:/);
    await p.evaluate(()=>{window.rejectClassCopy=true;});
    const futureFallback=p.waitForEvent('dialog',{timeout:12000}).then(async dialog=>{
     try{assert.equal(dialog.type(),'prompt');assert.equal(dialog.message(),'Copy this direct link:');assert.equal(dialog.defaultValue(),futureURL);}finally{await dialog.dismiss();}
    });
    await Promise.all([futureFallback,future.press('Enter')]);
    assert.equal(await p.evaluate(()=>window.copies.length),3);
    assert.equal(await visual.textContent(),'');
    assert.equal(await status.textContent(),'');
    assert.equal(await visual.evaluate(el=>el.classList.contains('show')),false);
   }

   // The exact Witch mechanics note remains a native, initially closed disclosure.
   const witchKit=card.locator('details[data-class-core-kit]'),witchSummary=witchKit.locator(':scope > summary');
   assert.equal(await witchKit.count(),1);
   assert.equal(await witchKit.getAttribute('open'),null);
   const witchOrigin=await p.evaluate(()=>[location.hash,history.length]);
   await witchSummary.press('Enter');
   assert.equal(await witchKit.getAttribute('open'),'');
   const note=witchKit.locator(':scope > p');
   assert.ok(await note.isVisible());
   assert.equal(await note.innerText(),'In 1.0.0, Witch also gains Soul Extraction, and Minion Gem Quality now scales Command Skills. Muster Support ↗ now benefits only Undead Minions.');
   assert.doesNotMatch(await note.innerText(),/traditional Witch necromancy|non-undead abuse/);
   const muster=note.getByRole('link',{name:'Muster Support',exact:true});
   assert.equal(await muster.count(),1);
   assert.equal(await muster.innerText(),'Muster Support ↗');
   assert.deepEqual(await muster.evaluate(el=>[el.getAttribute('href'),el.target,el.rel]),['https://poe2db.tw/us/Muster','_blank','noopener noreferrer']);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await witchSummary.press('Space');
   assert.equal(await witchKit.getAttribute('open'),null);
   assert.equal(await note.count(),1);
   assert.equal(await muster.count(),0,'closed mechanics source link is not exposed');
   assert.ok(await witchSummary.evaluate(el=>el===document.activeElement));
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),witchOrigin);
   await p.close();console.log('PASS',e,width,percent,args.length?'native minimum':'normal browser','exact class name, one-line accessible label, copy, history and 44px phone hit');
  }}finally{await b.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
