'use strict';
const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href, item='#item=unique%3Aliminal-coil%3Aregular';
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,zoom] of [[320,700,1],[568,380,2],[1920,1000,1]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  await p.addInitScript(z=>document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.zoom=String(z)}),zoom);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base);
  await p.locator('#home-skill-synergy').press('Enter');
  const picker=p.locator('#skill-synergy-picker[open]'),main=picker.locator('#synergy-weapon'),swap=picker.locator('#synergy-swap'),skill=picker.locator('#synergy-skill');
  await main.selectOption('liminal-coil');await swap.selectOption('whispering-ice');await skill.selectOption('picker-coiling-bolts');
  const link=picker.getByRole('link',{name:'Liminal Coil details',exact:true});
  await link.scrollIntoViewIfNeeded();await link.focus();a.equal(await link.getAttribute('href'),item);
  a.deepEqual(await picker.locator('#synergy-result a[target="_blank"]').evaluateAll(xs=>xs.map(x=>x.href)),[
   'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20Item%3A%20Liminal%20Coil',
   'https://poe2db.tw/us/Liminal_Coil','https://poe2db.tw/us/Coiling_Bolts',
  ]);
  a.equal(await picker.locator('#synergy-result [data-weapon-result]').innerText(),'Set 1: use this skill with Liminal Coil (Twisted Wand) equipped.');
  await link.press('Enter');await p.waitForURL(url=>url.hash===item);
  const card=p.getByRole('region',{name:'Liminal Coil item details',exact:true});
  await card.getByText(/Coiling Bolts/).first().waitFor();
  a.equal(await card.locator('a[href="https://vaal.tools/uniques/liminal_coil/"]').count()>0,true);
  await p.goBack();await p.waitForURL(url=>url.hash==='#skill-synergy');
  await p.waitForFunction(()=>document.activeElement?.id==='synergy-current-item');
  const display=await link.evaluate(async el=>{
   // Check after native fragment restoration and the guide's two paint callbacks.
   for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
   await new Promise(resolve=>setTimeout(resolve,220));
   const lines=[...el.getClientRects()].map(r=>({top:r.top,bottom:r.bottom,left:r.left,right:r.right,
    hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
    label:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.className||''}));
   return {lines,scrollY,height:visualViewport.height,width:visualViewport.width,active:document.activeElement===el};
  });
  a.ok(display.active&&display.lines.length>0&&display.lines.every(r=>
   r.top>=0&&r.bottom<=display.height&&r.left>=0&&r.right<=display.width&&r.hit),JSON.stringify(display));
  a.deepEqual(await Promise.all([main,swap,skill].map(x=>x.inputValue())),['liminal-coil','whispering-ice','picker-coiling-bolts']);
  await p.goForward();await p.waitForURL(url=>url.hash===item);
  await card.getByText(/Coiling Bolts/).first().waitFor();
  await p.goBack();await link.waitFor();
  await main.selectOption('runeseeker-s-call');await skill.selectOption('picker-the-stars-answer');
  a.equal(await picker.locator('#synergy-current-item').count(),0);
  await p.close();console.log('PASS',engine,width,height,zoom,'exact Liminal item and native Back/Forward');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
