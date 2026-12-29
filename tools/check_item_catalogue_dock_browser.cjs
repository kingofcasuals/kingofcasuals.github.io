'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const failures=[];

async function position(loc){
 return loc.evaluate(async el=>{
  for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
  const r=el.getBoundingClientRect(),x=r.left+r.width/2;
  return {focused:document.activeElement===el,hit:[r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(x,y))),
   top:r.top,y:scrollY};
 });
}

(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height] of [[960,600],[1280,720],[1439,810],[1440,810],[1920,1080],[320,568],[390,844]]){
   const touch=width<500;
   const p=await b.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'});
   p.setDefaultTimeout(12000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#items',{waitUntil:'domcontentloaded'});
   const query=p.getByRole('combobox',{name:'Search item catalogue'});
   const opener=p.getByRole('button',{name:'Details for Original Sin',exact:true});
   const panel=p.getByRole('region',{name:'Original Sin item details'});
   const close=panel.getByRole('button',{name:'Close item details'});
   await query.fill('Original Sin');
   await opener.waitFor();
   const extras=p.locator('#page-search-roadmap.active #search-extras');
   assert.equal(await extras.evaluate(el=>el.open),false,'Search extras stay optional by default');
   const scrollGeometry=()=>p.evaluate(()=>{
    const root=document.scrollingElement;
    return {scrollHeight:root.scrollHeight,clientHeight:root.clientHeight,scrollTop:root.scrollTop,y:scrollY,
     max:root.scrollHeight-root.clientHeight,hash:location.hash,extras:document.querySelector('#search-extras').open};
   });
   if(width===1920){
    // The optional roadmap used to be permanently visible below this one
    // exact item. With it closed, a tall desktop need not have a scroll range.
    // Deliberately open real existing content for this scroll/close proof.
    const collapsed=await scrollGeometry();
    await extras.locator(':scope > summary').press('Enter');
    await p.waitForFunction(()=>document.querySelector('#page-search-roadmap.active #search-extras')?.open===true);
    const expanded=await scrollGeometry();
    assert.ok(!collapsed.extras&&expanded.extras&&expanded.hash==='#items'&&
     expanded.scrollHeight>collapsed.scrollHeight&&expanded.max>0,JSON.stringify({width,collapsed,expanded}));
    assert.equal(await query.inputValue(),'Original Sin');
    console.log('Optional roadmap scroll capacity',width,{collapsed,expanded});
    await query.focus();
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   }
   if(touch){
    await opener.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   }else{
    for(let i=0;i<12&&!await opener.evaluate(el=>document.activeElement===el);i++)await p.keyboard.press('Tab');
   }
   const before=await position(opener);
   assert.ok(before.hit&&(touch||before.focused),JSON.stringify({width,before}));
   if(touch)await opener.tap();else await p.keyboard.press('Enter');
   await panel.locator('.item-decision').waitFor();
   assert.equal(await panel.evaluate(el=>getComputedStyle(el).position==='fixed'),!touch);
   const opened=await position(opener);
   if(!opened.hit||!opened.focused||(!touch&&(Math.abs(opened.y-before.y)>2||Math.abs(opened.top-before.top)>2)))
    failures.push({width,before,opened});
   if(touch){
    const firstFact=await panel.evaluate(el=>{
     const heading=el.querySelector('[aria-live="polite"] h4');
     const lead=heading&&[...heading.parentElement.children].slice([...heading.parentElement.children].indexOf(heading)+1)
       .find(x=>x.matches('dl,ul,details'));
     const fact=lead?.matches('dl')?lead.querySelector('dd'):lead?.matches('ul')?lead.querySelector('li'):lead?.querySelector('summary');
     const bottom=Math.max(heading?.getBoundingClientRect().bottom||0,fact?.getBoundingClientRect().bottom||0);
     const viewport=visualViewport?.height||innerHeight;
     return {bottom,viewport,heading:!!heading,fact:!!fact};
    });
    // Inline phone details reveal the first useful line, not a forced top alignment.
    assert.ok(firstFact.heading&&firstFact.fact&&firstFact.bottom<=firstFact.viewport+.5,JSON.stringify({width,before,opened,firstFact}));
    const beforeBottom=firstFact.bottom+(opened.y-before.y);
    const needed=Math.ceil(Math.max(0,beforeBottom-firstFact.viewport+8));
    assert.ok(opened.y-before.y>=-1&&opened.y-before.y<=needed+1,JSON.stringify({width,before,opened,firstFact,needed}));
   }
   await p.keyboard.press('Tab');
   const onClose=await position(close);
   assert.ok(onClose.focused&&onClose.hit,JSON.stringify({width,onClose}));
   if(!touch){
    // Native Tab may reveal an opener below the viewport on taller cards.
    // Opening the dock itself must not change that established position.
    assert.ok(Math.abs(opened.y-before.y)<=2&&Math.abs(opened.top-before.top)<=2,JSON.stringify({width,before,opened}));
    assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().left>=document.querySelector('.item-catalogue-open').getBoundingClientRect().right));
    const room=await scrollGeometry();
    assert.ok(room.max>room.scrollTop,JSON.stringify({width,onClose,room}));
    await p.evaluate(()=>scrollBy({top:160,behavior:'instant'}));
    const scrolled=await position(close),afterScroll=await scrollGeometry();
    assert.ok(scrolled.y>onClose.y&&scrolled.hit&&scrolled.focused,JSON.stringify({width,onClose,scrolled,room,afterScroll}));
    if(width===1920)console.log('Exact item scroll witness',width,{room,afterScroll});
   }
   await p.keyboard.press('Escape');
   await p.evaluate(()=>new Promise(requestAnimationFrame));
   const stayed=await panel.isVisible();
   if(stayed!==touch)failures.push({width,escapeDidClose:!stayed});
   if(stayed)await p.keyboard.press('Enter');
   await p.waitForFunction(()=>document.activeElement.matches('button[data-item-id][aria-expanded="false"]'));
   const returned=await position(opener);
   if(!returned.hit||!returned.focused)failures.push({width,returned});
   assert.equal(new URL(p.url()).hash,'#items');
   assert.equal(await query.inputValue(),'Original Sin');
   assert.equal(await p.locator('[data-item-scope] [aria-pressed=true]').getAttribute('value'),'items');
   console.log(engine,width,{before,opened,onClose,returned});
   await p.close();
  }
  assert.deepEqual(failures,[],'dock mismatches: '+JSON.stringify(failures));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
