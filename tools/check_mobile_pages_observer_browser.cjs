'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390]){
  const p=await b.newPage({viewport:{width,height:680},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
    window.mobileBarWitness={deliveries:0,immediateWrites:[]};
    const Base=window.ResizeObserver, set=CSSStyleDeclaration.prototype.setProperty;
    let inside=0;
    window.ResizeObserver=class extends Base{
     constructor(callback){super((entries,ob)=>{
      if(entries.some(en=>en.target.matches('.mobile-bar,#sidebar .nav-group')))window.mobileBarWitness.deliveries++;
      inside++;
      try{return callback(entries,ob);}finally{inside--;}
     });}
    };
    CSSStyleDeclaration.prototype.setProperty=function(key,value,...args){
     if(inside&&key==='--mobile-bar-height')window.mobileBarWitness.immediateWrites.push(String(value));
     return set.call(this,key,value,...args);
    };
   });
   await p.goto(base+'#page=tips');
   const toggle=p.locator('#mobile-pages-toggle'), choice=p.locator('#sidebar .nav-link[data-page="tips"]');
   await p.locator('#page-tips.active').waitFor();
   await toggle.press('Enter');
   await p.waitForFunction(()=>document.activeElement?.dataset.page==='tips');
   const before=await p.evaluate(()=>({height:document.querySelector('.mobile-bar').getBoundingClientRect().height,n:window.mobileBarWitness.deliveries}));
   await p.evaluate(()=>{document.querySelector('.mobile-bar').style.paddingBottom='20px';});
   await p.waitForFunction(before=>{
    const bar=document.querySelector('.mobile-bar').getBoundingClientRect(), menu=document.querySelector('#sidebar').getBoundingClientRect();
    return window.mobileBarWitness.deliveries>before.n&&bar.height!==before.height&&Math.abs(bar.bottom-menu.top)<=1&&
      document.documentElement.style.getPropertyValue('--mobile-bar-height')===bar.height+'px';
   },before);
   a.equal(await choice.evaluate(x=>x===document.activeElement),true);
   const after=await p.evaluate(()=>window.mobileBarWitness);
   a.deepEqual(after.immediateWrites,[],'the resize callback must not write sidebar geometry during delivery');
   a.deepEqual(errors,[]);
   await p.keyboard.press('Escape');
   a.equal(await toggle.getAttribute('aria-expanded'),'false');
   a.equal(await toggle.evaluate(x=>x===document.activeElement),true);
   console.log('PASS',engine,width,'deferred mobile bar measurement, exact geometry, menu focus and no browser errors');
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
