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
   const query=p.getByRole('textbox',{name:'Search item catalogue'});
   const opener=p.getByRole('button',{name:'Details for Original Sin',exact:true});
   const panel=p.getByRole('region',{name:'Original Sin item details'});
   const close=panel.getByRole('button',{name:'Close item details'});
   await query.fill('Original Sin');
   await opener.waitFor();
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
   if(!opened.hit||!opened.focused||(!touch&&(Math.abs(opened.y-before.y)>2||Math.abs(opened.top-before.top)>2))||(touch&&opened.top>100))
    failures.push({width,before,opened});
   await p.keyboard.press('Tab');
   const onClose=await position(close);
   assert.ok(onClose.focused&&onClose.hit,JSON.stringify({width,onClose}));
   if(!touch){
    assert.equal(before.y,0);
    assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().left>=document.querySelector('.item-catalogue-open').getBoundingClientRect().right));
    await p.evaluate(()=>scrollBy({top:160,behavior:'instant'}));
    const scrolled=await position(close);
    assert.ok(scrolled.y>0&&scrolled.hit&&scrolled.focused,JSON.stringify({width,scrolled}));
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
