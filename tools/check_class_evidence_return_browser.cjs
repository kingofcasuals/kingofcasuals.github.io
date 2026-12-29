const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const failures=[];
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height] of [[320,568],[390,844]]){
  const c=await b.newContext({viewport:{width,height},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(7000);
   const active=s=>p.waitForFunction(s=>document.activeElement.matches(s),s);
   const visibleFocus=s=>p.locator(s).evaluate(n=>{
    const r=n.getBoundingClientRect(),bar=document.querySelector('.mobile-bar').getBoundingClientRect();
    return n.matches(':focus-visible')&&r.top>=Math.floor(bar.bottom)&&r.bottom<=innerHeight;
   });
   for(const [cls,filterName,target,label,historyName,historyNames] of [
    ['duelist','Explore something new','#asc-preview-knight','Knight · Official 1.0 preview','Knight',['Knight','Master at Arms']],
    ['shadow','Explore something new','#asc-preview-infiltrator','Infiltrator · Official 1.0 preview','Infiltrator',['Assassin','Infiltrator']],
    ['warrior','Heavy melee','#asc-historical-titan','Titan · 0.5.5 historical','Titan',['Titan','Warbringer','Smith of Kitava']]
   ]){
    const origin='#starter-grid [href="#cls-'+cls+'"]';
    const classHeading='#cls-'+cls+' .class-name';
    const opener='#cls-'+cls+' .asc-body a[href="'+target+'"]';
    await p.goto(base);
    await p.locator('#page-overview.active [href="#home-playstyle-paths"]').press('Enter');await active('#home-playstyle-paths');
    const filter=p.getByRole('button',{name:filterName,exact:true});
    await filter.press('Space');
    await p.locator(origin).press('Enter');await active(classHeading);
    // Starter Explore intentionally leaves all histories closed. Unlock only
    // this exact one via native keyboard, then follow the same evidence link.
    const card=p.locator('#cls-'+cls),history='#cls-'+cls+' .asc-head[aria-label="History for '+historyName+'"]';
    const historyState=()=>card.locator('.asc-box').evaluateAll(boxes=>boxes.map(box=>{
     const head=box.querySelector('.asc-head'),body=box.querySelector('.asc-body');
     return [head.getAttribute('aria-label'),box.classList.contains('open'),head.getAttribute('aria-expanded'),
      head.getAttribute('aria-controls')===body.id,getComputedStyle(body).display];
    }));
    const expectedHistories=open=>historyNames.map(name=>['History for '+name,name===open,String(name===open),true,name===open?'block':'none']);
    assert.deepEqual(await historyState(),expectedHistories(null));
    const choices=card.locator('.class-guide > div').filter({hasText:'Which Ascendancy?'});
    assert.equal(await choices.count(),1);
    assert.equal(await choices.isVisible(),true);
    if(cls==='warrior'){
     assert.equal(await choices.innerText(),"Which Ascendancy? Titan: heavy slams and aftershocks. Warbringer: warcries, block and totems. Smith of Kitava: armour and forging. Smith’s Masterwork limits you to Normal (white) body armour; skip that node if you want to use a Rare or Unique chest.");
    }else{
     assert.equal((await choices.innerText()).includes('Smith’s Masterwork'),false);
    }
    assert.equal(await p.locator(opener).count(),1);
    assert.equal(await p.locator(opener).isVisible(),false);
    // Keep the original combined 24-Tab budget across the newly required
    // disclosure and evidence link, with no synthetic focus or direct click.
    let tabs=0;
    for(;tabs<24&&!await p.locator(history).evaluate(a=>a===document.activeElement);tabs++)await p.keyboard.press('Tab');
    await active(history);
    await p.keyboard.press('Enter');
    assert.deepEqual(await historyState(),expectedHistories(historyName));
    assert.equal(await p.locator(opener).isVisible(),true);
    assert.equal(await p.locator(opener).evaluate(a=>a.closest('.asc-body').id),await p.locator(history).getAttribute('aria-controls'));
    for(;tabs<24&&!await p.locator(opener).evaluate(a=>a===document.activeElement);tabs++)await p.keyboard.press('Tab');
    await active(opener);
    const [count,minContrast,allUnderlined]=await p.locator('#class-grid-container .asc-body a[href^="#asc-"]').evaluateAll(links=>{
     const lum=color=>color.match(/[0-9.]+/g).slice(0,3).map(x=>+x/255)
      .reduce((v,x,i)=>v+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),.05);
     const contrasts=links.map(l=>{
      const fg=lum(getComputedStyle(l).color),bg=lum(getComputedStyle(l.closest('.asc-box')).backgroundColor);
      return Math.max(fg,bg)/Math.min(fg,bg);
     });
     return [links.length,Math.min(...contrasts),links.every(l=>getComputedStyle(l).textDecorationLine.includes('underline'))];
    });
    if(!(count&&minContrast>=4.5&&allUnderlined))failures.push(width+' '+cls+' link styling: '+count+' links; '+minContrast.toFixed(2)+':1; underlined '+allUnderlined);
    const depth=await p.evaluate(()=>history.length);
    await p.keyboard.press('Enter');await active(target+' h3');
    assert.equal(await p.locator(target+' h3').innerText(),label);
    assert.equal(await p.evaluate(()=>history.length),depth+1);
    await p.goBack();
    await p.waitForFunction(s=>document.activeElement.matches(s),opener+','+classHeading);
    if(!await visibleFocus(opener))failures.push(width+' '+cls+' Back did not restore visible keyboard focus to the opener');
    await p.goForward();await active(target+' h3');
    await p.goBack();
    await p.waitForFunction(s=>document.activeElement.matches(s),opener+','+classHeading);
    if(!await visibleFocus(opener))failures.push(width+' '+cls+' Forward/Back lost the opener');
    await p.goBack();await active(origin);
    assert.equal(await filter.getAttribute('aria-pressed'),'true');
    assert.equal(await visibleFocus(origin),true);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   }
   console.log(engine+' '+width+'×'+height+': Knight + Infiltrator preview, Titan historical, Back/Forward and outer Home return');
  }finally{await c.close();}
 }
 assert.deepEqual(failures,[]);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
