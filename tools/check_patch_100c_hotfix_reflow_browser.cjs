const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const extra=engine==='chromium'?{args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']}:
 engine==='firefox'?{firefoxUserPrefs:{'font.minimum-size.x-western':25}}:{};
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...extra});
try{for(const [width,height] of [[320,568],[568,320],[1920,900]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(15000);
 try{
 await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
 await p.goto(base);
 const opener=p.locator('#page-overview.active [data-patch-100c-hotfix-link]');
 await opener.press('Enter');
 const h='history-hotfix-100c-13080';
 await p.waitForFunction(id=>document.activeElement?.id===id,h);
 const v=p.locator('#page-p100.active'),n=v.locator('section[aria-labelledby="'+h+'"]');
 a.match(await n.innerText(),/instance crash introduced in 1\.0\.0c/);
 a.equal(await v.locator('section[aria-labelledby="history-patch-100c-12865"] a[href="https://pathofexile2.com/community/post/12865"]').count(),1);
 a.equal(await v.locator('section[aria-labelledby="history-patch-100c-12865"] code').innerText(),'/recheck_achievements');
 a.equal(await v.locator('section[aria-labelledby="history-patch-100c-12865"] code').evaluate(e=>getComputedStyle(e).overflowWrap),'anywhere');
 await p.keyboard.press('Tab');
 a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/13080');
 a.ok(await p.evaluate(()=>{const l=document.activeElement,b=l.getBoundingClientRect(),y=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return b.top>=y-.5&&b.bottom<=innerHeight+.5&&l.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));}),'official link visible');
 a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no History overflow');
 await p.goBack();await p.waitForFunction(()=>document.activeElement?.hasAttribute('data-patch-100c-hotfix-link'));
 await p.goForward();await p.waitForFunction(id=>document.activeElement?.id===id,h);
 a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no History overflow after Forward');
 console.log('PASS',engine,width,height,'exact crash-only note/no overflow, source visible, Back/Forward and dated patch separation');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
