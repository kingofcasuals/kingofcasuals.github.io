'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const caveat=/not tested in-game|no in-game testing|haven[’']t been tested in-game|not builds in-game/i;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const ctx=await browser.newContext({viewport:{width,height:width>680?1080:844},reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);assert.match(await page.title(),/Path of Exile 2 Archive/);
  for(const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]']){
   const d=await page.locator(selector).getAttribute('content');
   assert.match(d,/skills, items, patch notes/);assert.doesNotMatch(d,/launch guide|guide hub/i);
  }
  for(const id of ['overview','classes','p100','analytics','tips','archive','search-roadmap','media']){
   await page.goto(base+'#page='+id);
   const panel=page.locator('#page-'+id+'.active');await panel.waitFor();
   if(id==='p100'){
    const picker=panel.locator('#skill-synergy-picker');
    await picker.waitFor();
    if(await picker.getAttribute('open')===null)await picker.locator(':scope > summary').click();
    await panel.locator('#skill-synergy-picker[open]').waitFor();
   }
   const hits=(await panel.innerText()).split(/[.!?]+\s*|\n+/).filter(t=>caveat.test(t)).length;
   assert.equal(hits,id==='classes'||id==='p100'?1:0,'page-level note count '+id+' at '+width);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' must fit');
  }
  await page.goto(base);await page.getByRole('searchbox',{name:'Search skills, items, and patch notes.',exact:true}).waitFor();
  assert.deepEqual(errors,[]);console.log('PASS exact archive metadata and all eight page note counts at',width);await ctx.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
