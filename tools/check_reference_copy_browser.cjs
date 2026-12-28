'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const caveat=/not tested in-game|not in-game testing|no in-game testing|haven[’']t been tested in-game|not builds in-game/i;
const caveats=text=>text.split(/[.!?]+\s*|\n+/).filter(t=>caveat.test(t)).length;
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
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
   assert.equal(caveats(await panel.innerText()),id==='p100'?1:0,'default visible note count '+id+' at '+width);
   if(id==='classes'){
    const sources=panel.locator('details.classes-sources');
    const summary=sources.locator(':scope > summary');
    const note=sources.locator(':scope > p').filter({hasText:/^Based on patch notes and game data, not in-game testing\.$/});
    const context=sources.locator(':scope > p').filter({hasText:/^“Mechanics & patch changes” covers basic class mechanics and earlier patch changes, not full builds\.$/});
    assert.equal(await note.count(),1);assert.equal(await context.count(),1);
    assert.equal(await sources.count(),1,'one Classes source disclosure');
    assert.equal(await summary.innerText(),'About these suggestions');
    assert.equal(await sources.getAttribute('open'),null,'Classes source disclosure starts collapsed');
    assert.equal(await note.isVisible(),false,'Classes source note is hidden before disclosure');
    assert.equal(await context.isVisible(),false,'Related core kit context is hidden before disclosure');
    await summary.focus();
    assert.equal(await summary.evaluate(el=>el===document.activeElement),true,'Classes disclosure takes keyboard focus');
    await page.keyboard.press('Enter');
    await panel.locator('details.classes-sources[open]').waitFor();
    await note.waitFor({state:'visible'});
    await context.waitFor({state:'visible'});
    assert.equal(await note.innerText(),'Based on patch notes and game data, not in-game testing.');
    assert.equal(caveats(await panel.innerText()),1,'exactly one visible Classes note after disclosure');
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' must fit');
  }
  await page.goto(base);await page.getByRole('searchbox',{name:'Search skills, items, and patch notes.',exact:true}).waitFor();
  assert.deepEqual(errors,[]);console.log('PASS exact archive metadata and all eight page note counts at',width);await ctx.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
