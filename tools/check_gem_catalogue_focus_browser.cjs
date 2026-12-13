const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await browserType.launch({executablePath});
 try{
  for(const width of [360,390,412]){
   const ctx=await b.newContext({viewport:{width,height:700},reducedMotion:'reduce'});
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(10000);
   await p.goto(base+'#page=p100',{waitUntil:'domcontentloaded'});
   const view=p.locator('#page-p100.active'), box=view.getByRole('checkbox',{name:'Only gems with numbers from patch notes',exact:true});
   await box.waitFor();
   const search=view.getByRole('textbox',{name:'Search patch changes'});
   await search.fill('feeding frenzy ii');
   await box.focus();await p.keyboard.press('Space');
   assert.equal(await box.isChecked(),true);
   assert.ok(await box.evaluate(el=>document.activeElement===el));
   assert.equal(await search.inputValue(),'feeding frenzy ii');
   const entry=view.locator('[data-eid="p100-sup-12-feeding-frenzy-ii"] .toggle-label');
   await entry.focus();await p.keyboard.press('Enter');
   assert.equal(await entry.getAttribute('aria-expanded'),'true');
   assert.ok(await entry.evaluate(el=>document.activeElement===el));
   await p.evaluate(()=>location.hash='#gem-catalogue=0.5.0');
   await p.locator('#page-archive.active #checked-gems-archive:checked').waitFor();
   await p.goBack();await view.waitFor();
   assert.equal(await search.inputValue(),'feeding frenzy ii');
   assert.equal(await box.isChecked(),true);
   await p.goForward();
   await p.locator('#page-archive.active #checked-gems-archive:checked').waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS '+engine+' '+width+'px: keyboard focus, retained query and native Back/Forward');
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
