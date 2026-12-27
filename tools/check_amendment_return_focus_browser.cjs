const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href, exact='p100-rev1208-gemling-snap', updates='#updates=1.0.0';
const list='details.note-revision-roll[open]', exactLink=list+' a[href="#'+exact+'"]';
(async()=>{const b=await browser.launch({executablePath});try{
 for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(8000);
   const focusVisible=sel=>p.waitForFunction(s=>{
    const el=document.querySelector(s);
    if(document.activeElement!==el)return false;
    return [...el.getClientRects()].some(r=>r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
   },sel);
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const historyLength=await p.evaluate(()=>history.length);
   const launch=p.getByRole('link',{name:/1\.0\.0 launch-note amendments/});
   await launch.press('Enter');await focusVisible(list+' > summary');
   const origin=p.locator(exactLink);
   await origin.press('Enter');
   const row=p.locator('.page-view.active [data-eid="'+exact+'"].highlight');
   const add=row.getByRole('button',{name:'Add to watchlist',exact:true});
   assert.equal(await add.getAttribute('aria-pressed'),'false');
   await add.press('Enter');
   const saved=row.getByRole('button',{name:'Remove from watchlist',exact:true});
   await saved.waitFor();
   await p.reload({waitUntil:'domcontentloaded'});
   assert.equal(await saved.getAttribute('aria-pressed'),'true');
   await p.goBack();await focusVisible(exactLink);
   assert.equal(new URL(p.url()).hash,updates);
   assert.equal(await p.evaluate(()=>history.length),historyLength+2);
   await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>document.activeElement.matches('details.note-revision-roll a')),true);
   await p.goForward();await saved.waitFor();
   assert.equal(new URL(p.url()).hash,'#'+exact);
   await p.goBack();await focusVisible(exactLink);
   await p.goBack();await p.locator('#page-overview.active').waitFor();
   assert.equal(p.url(),base);
   await p.goForward();await p.locator(list).waitFor();
   assert.equal(await origin.evaluate(el=>document.activeElement===el),false,'Home Forward must not replay entry Back focus');
   await p.reload({waitUntil:'domcontentloaded'});await p.locator(list).waitFor();
   assert.equal(await origin.evaluate(el=>document.activeElement===el),false,'reloaded amendment list must not steal focus');
   const cold=await c.newPage();await cold.goto(base+updates,{waitUntil:'domcontentloaded'});await cold.locator(list).waitFor();
   assert.equal(await cold.locator(list).evaluate(el=>el.contains(document.activeElement)),false,'direct amendment URL does not focus the list');
   assert.equal(new URL(cold.url()).hash,updates);
   console.log('PASS '+engine+' '+width+'px: exact amended Back focus after save/reload, Forward and Home intact, cold amendment hash does not steal focus');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
